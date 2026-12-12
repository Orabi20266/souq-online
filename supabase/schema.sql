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
create policy "public read products" on public.products for select using (true);

-- Owners manage their own rows (simplified; adapt to your needs)
create policy "owner insert store" on public.stores for insert with check (auth.uid() = owner_id);
create policy "owner read own store" on public.stores for select using (auth.uid() = owner_id);
create policy "owner update own store" on public.stores for update using (auth.uid() = owner_id);

create policy "courier insert own" on public.couriers for insert with check (auth.uid() = user_id);
create policy "courier read own" on public.couriers for select using (auth.uid() = user_id);
create policy "courier update own" on public.couriers for update using (auth.uid() = user_id);

create policy "user read own profile" on public.profiles for select using (auth.uid() = id);
create policy "user upsert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "user update own profile" on public.profiles for update using (auth.uid() = id);
