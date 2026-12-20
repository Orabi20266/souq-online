-- Souq Online (Supabase) schema - MVP
-- Run in Supabase SQL editor.

create extension if not exists pgcrypto;

-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text,
  full_name text,
  role text check (role in ('customer','vendor','courier','admin')) default 'customer',
  created_at timestamptz default now()
);

-- Stores
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  name text not null,
  category text,
  description text,
  logo_url text,
  cover_url text,
  address text,
  whatsapp text,
  lat double precision,
  lng double precision,
  status text not null default 'pending_review' check (status in ('pending_review','active','suspended','rejected')),
  plan text not null default 'monthly' check (plan in ('monthly','commission')),
  commission_rate numeric(5,2) default 5.00,
  monthly_fee numeric(10,2) default 199.00,
  approved_at timestamptz,
  created_at timestamptz default now()
);

-- Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete cascade,
  title text not null,
  description text,
  price numeric(10,2) not null default 0,
  old_price numeric(10,2),
  media_url text,
  media_type text default 'image',
  stock int default 0,
  likes_count int default 0,
  orders_count int default 0,
  -- المنشور يبقى ٧ أيام ثم يُحذف، إلا إذا ثبّته صاحب المتجر.
  pinned boolean not null default false,
  created_at timestamptz default now()
);

-- Couriers
create table if not exists public.couriers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  vehicle text,
  id_number text,
  id_front_url text,
  id_back_url text,
  kyc_status text not null default 'submitted' check (kyc_status in ('submitted','under_review','approved','rejected')),
  is_available boolean default false,
  is_suspended boolean default false,
  lat double precision,
  lng double precision,
  created_at timestamptz default now()
);

-- Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique,
  customer_id uuid references auth.users(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  courier_id uuid references public.couriers(id) on delete set null,
  status text not null default 'pending',
  payment_method text default 'cod',
  subtotal numeric(10,2) default 0,
  delivery_fee numeric(10,2) default 0,
  total numeric(10,2) default 0,
  dropoff_address text,
  dropoff_lat double precision,
  dropoff_lng double precision,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  title_snapshot text,
  unit_price numeric(10,2) default 0,
  quantity int default 1
);

-- RLS (basic - tighten for production)
alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.couriers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Public read for storefront
create policy "public read active stores" on public.stores for select using (status = 'active');
-- يرى الزبون المنشورات النشطة فقط: غير منتهية (٧ أيام) ومتوفر مخزونها.
create policy "public read active products" on public.products for select using (
  pinned = true
  or (stock > 0 and created_at > now() - interval '7 days')
);

-- Owners manage their own rows (simplified; adapt to your needs)
create policy "owner insert store" on public.stores for insert with check (auth.uid() = owner_id);
create policy "owner read own store" on public.stores for select using (auth.uid() = owner_id);
create policy "owner update own store" on public.stores for update using (auth.uid() = owner_id);

-- أصحاب المتاجر يديرون منشورات متاجرهم (بما فيها التثبيت).
create policy "owner read own products" on public.products for select using (
  exists (select 1 from public.stores s where s.id = products.store_id and s.owner_id = auth.uid())
);
create policy "owner insert own products" on public.products for insert with check (
  exists (select 1 from public.stores s where s.id = products.store_id and s.owner_id = auth.uid())
);
create policy "owner update own products" on public.products for update using (
  exists (select 1 from public.stores s where s.id = products.store_id and s.owner_id = auth.uid())
);
create policy "owner delete own products" on public.products for delete using (
  exists (select 1 from public.stores s where s.id = products.store_id and s.owner_id = auth.uid())
);

create policy "courier insert own" on public.couriers for insert with check (auth.uid() = user_id);
create policy "courier read own" on public.couriers for select using (auth.uid() = user_id);
create policy "courier update own" on public.couriers for update using (auth.uid() = user_id);

create policy "user read own profile" on public.profiles for select using (auth.uid() = id);
create policy "user upsert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "user update own profile" on public.profiles for update using (auth.uid() = id);

-- ============================================================
-- 7-day post expiry cleanup
-- Run hourly via pg_cron (or a scheduled edge function).
-- Deletes posts older than 7 days or sold out, unless pinned.
-- ============================================================
create or replace function public.cleanup_expired_products()
returns integer
language plpgsql
security definer
as $$
declare
  removed integer;
begin
  delete from public.products
   where pinned = false
     and (stock <= 0 or created_at < now() - interval '7 days');
  get diagnostics removed = row_count;
  return removed;
end;
$$;

-- Enable once (requires the pg_cron extension on Supabase):
-- create extension if not exists pg_cron;
-- select cron.schedule('cleanup-expired-products', '0 * * * *', $$select public.cleanup_expired_products()$$);

-- ============================================================
-- Security hardening: prevent self-approval / self-suspension bypass.
-- Owners and couriers may edit their profile but NOT privileged fields.
-- Only service_role (admin backend) may set status / kyc_status / is_suspended.
-- ============================================================
create or replace function public.guard_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('request.jwt.claim.role', true) = 'service_role' then
    return new;
  end if;

  if tg_table_name = 'stores' then
    new.status := old.status;
    new.plan := old.plan;
    new.monthly_fee := old.monthly_fee;
    new.commission_rate := old.commission_rate;
    new.approved_at := old.approved_at;
  elsif tg_table_name = 'couriers' then
    new.kyc_status := old.kyc_status;
    new.is_suspended := old.is_suspended;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_stores_privileged on public.stores;
create trigger guard_stores_privileged
before update on public.stores
for each row execute function public.guard_privileged_fields();

drop trigger if exists guard_couriers_privileged on public.couriers;
create trigger guard_couriers_privileged
before update on public.couriers
for each row execute function public.guard_privileged_fields();

-- Orders: customers can read their own; couriers can read ready + assigned.
create policy "customer read own orders" on public.orders for select using (auth.uid() = customer_id);
create policy "courier read ready or own orders" on public.orders for select using (
  status = 'ready_for_pickup' or auth.uid() = courier_id
);
create policy "customer insert own orders" on public.orders for insert with check (auth.uid() = customer_id);
create policy "order items read via own order" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
);
