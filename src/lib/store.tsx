import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { categories, defaultCourier, defaultCourier2, defaultUser, products as seedProducts, seedOrders, stores as seedStores } from '../data/seed';
import type {
  CartItem,
  CourierProfile,
  Location,
  Notification,
  Order,
  OrderStatus,
  Product,
  Role,
  Store,
  UserState,
} from './types';
import { distanceKm } from './geo';
import { shouldRemoveProduct } from './expiry';
import { verifyAdminPin } from './adminPin';

interface AppState {
  user: UserState;
  role: Role;
  products: Product[];
  stores: Store[];
  orders: Order[];
  cart: CartItem[];
  courier: CourierProfile;
  couriers: CourierProfile[]; // for admin view
  notifications: Notification[];
  hasEntered: boolean; // passed landing gate
  adminUnlocked: boolean; // local device only
}

interface AppContextValue extends AppState {
  categories: typeof categories;
  setRole: (role: Role) => void;
  toggleLike: (productId: string) => void;
  toggleSave: (productId: string) => void;
  addToCart: (productId: string, qty?: number) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  placeOrder: (payload: { paymentMethod: 'cod' | 'wallet'; address: Location; note?: string }) => Order | null;
  updateOrderStatus: (orderId: string, status: OrderStatus, actor: string) => { ok: boolean; error?: string };
  claimOrder: (orderId: string, courierId: string) => { ok: boolean; error?: string };
  setCourierAvailability: (available: boolean) => void;
  updateCourierLocation: (lat: number, lng: number) => void;
  submitCourierKyc: (payload: { idNumber: string; idFrontName: string; idBackName: string }) => void;
  reviewCourierKyc: (courierId: string, decision: 'approved' | 'rejected') => void;
  addProduct: (p: Omit<Product, 'id' | 'likesCount' | 'ordersCount' | 'viewsCount' | 'createdAt'>) => void;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  getStoreById: (id: string) => Store | undefined;
  getProductById: (id: string) => Product | undefined;
  cartTotal: number;
  cartCount: number;
  activeOrderForCustomer: Order | undefined;
  activeOrderForCourier: Order | undefined;
  markNotificationsRead: () => void;
  enterAsGuest: () => void;
  /** دخول تاجر/سائق بعد التحقق من كلمة المرور (مشفّرة أو عبر Supabase). */
  signInExisting: (role: 'vendor' | 'courier', phone: string) => void;
  unlockAdmin: (pin: string) => Promise<boolean>;
  lockAdmin: () => void;
  registerStore: (payload: { storeName: string; ownerName: string; phone: string; whatsapp?: string; categoryId: Store['categoryId']; address: string; plan: 'monthly' }) => void;
  reviewStore: (storeId: string, decision: 'approved' | 'rejected') => void;
  setStoreSuspended: (storeId: string, suspended: boolean) => void;
  removeStore: (storeId: string) => void;
  registerCourierLocal: (payload: { name: string; phone: string; vehicle: 'دراجة'|'سيارة'|'مشياً'; idNumber: string }) => void;
  setCourierSuspended: (courierId: string, suspended: boolean) => void;
  removeCourier: (courierId: string) => void;
}

const STORAGE_KEY = 'souq-online-state-v2';

const AppContext = createContext<AppContextValue | null>(null);

function loadInitial(): AppState {
  const base: AppState = {
    user: defaultUser,
    role: 'customer',
    products: seedProducts,
    stores: seedStores,
    orders: seedOrders,
    cart: [],
    courier: defaultCourier,
    couriers: [defaultCourier, defaultCourier2],
    notifications: [
      { id: 'n1', message: 'مرحباً بك في سوق أونلاين! اكتشف منتجات المتاجر القريبة.', at: new Date().toISOString(), read: false },
    ],
    hasEntered: false,
    adminUnlocked: false,
  };
  let loaded: AppState = base;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        // Merge defensively to tolerate new fields / old cached state.
        const storeDefaults: Pick<Store, 'status' | 'plan' | 'monthlyFee' | 'commissionRate'> = {
          status: 'active',
          plan: 'monthly',
          monthlyFee: 199,
          commissionRate: 5,
        };
        const mergedStores = (parsed.stores && parsed.stores.length ? (parsed.stores as Store[]) : base.stores).map((s) => ({
          ...storeDefaults,
          ...s,
        }));
        const mergedCouriers = (parsed.couriers && parsed.couriers.length ? (parsed.couriers as CourierProfile[]) : base.couriers).map((c) => ({
          ...base.courier,
          ...c,
        }));
        loaded = {
          ...base,
          ...parsed,
          user: { ...base.user, ...(parsed.user || {}) },
          courier: { ...base.courier, ...(parsed.courier || {}) },
          products: parsed.products && parsed.products.length ? (parsed.products as Product[]) : base.products,
          orders: parsed.orders && parsed.orders.length ? (parsed.orders as Order[]) : base.orders,
          stores: mergedStores,
          couriers: mergedCouriers,
          cart: parsed.cart || [],
          notifications: parsed.notifications || base.notifications,
          role: (parsed.role as Role) || base.role,
          hasEntered: Boolean(parsed.hasEntered),
          adminUnlocked: Boolean(parsed.adminUnlocked),
        };
      }
    } catch {
      loaded = base;
    }
  }

  // منشورات انتهت مدتها (٧ أيام) أو نفدت كميتها تُحذف عند التحميل.
  const now = Date.now();
  const products = loaded.products.filter((p) => !shouldRemoveProduct(p, now));
  const productIds = new Set(products.map((p) => p.id));
  return {
    ...loaded,
    products,
    cart: loaded.cart.filter((c) => productIds.has(c.productId)),
  };
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function nowIso() {
  return new Date().toISOString();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(loadInitial);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // فحص دوري: حذف المنشورات التي مرّ عليها ٧ أيام أو نفد مخزونها.
  useEffect(() => {
    const prune = () => {
      const now = Date.now();
      setState((s) => {
        const products = s.products.filter((p) => !shouldRemoveProduct(p, now));
        if (products.length === s.products.length) return s;
        const ids = new Set(products.map((p) => p.id));
        return { ...s, products, cart: s.cart.filter((c) => ids.has(c.productId)) };
      });
    };
    prune();
    const id = window.setInterval(prune, 30_000);
    const onVisible = () => { if (document.visibilityState === 'visible') prune(); };
    window.addEventListener('focus', prune);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', prune);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const pushNotification = (message: string) => {
    setState((s) => ({
      ...s,
      notifications: [{ id: uid('n'), message, at: nowIso(), read: false }, ...s.notifications].slice(0, 30),
    }));
  };

  const setRole = (role: Role) => setState((s) => ({ ...s, role }));

  const toggleLike = (productId: string) => {
    setState((s) => {
      const liked = s.user.likedProductIds.includes(productId);
      const likedProductIds = liked
        ? s.user.likedProductIds.filter((id) => id !== productId)
        : [...s.user.likedProductIds, productId];
      const products = s.products.map((p) => {
        if (p.id !== productId) return p;
        const delta = liked ? -1 : 1;
        return { ...p, likesCount: Math.max(0, p.likesCount + delta) };
      });
      return { ...s, user: { ...s.user, likedProductIds }, products };
    });
  };

  const toggleSave = (productId: string) => {
    setState((s) => {
      const saved = s.user.savedProductIds.includes(productId);
      const savedProductIds = saved
        ? s.user.savedProductIds.filter((id) => id !== productId)
        : [...s.user.savedProductIds, productId];
      return { ...s, user: { ...s.user, savedProductIds } };
    });
  };

  const addToCart = (productId: string, qty = 1) => {
    setState((s) => {
      const product = s.products.find((p) => p.id === productId);
      if (!product || product.stock <= 0) return s;
      const existing = s.cart.find((c) => c.productId === productId);
      let cart: CartItem[];
      if (existing) {
        cart = s.cart.map((c) => (c.productId === productId ? { ...c, qty: c.qty + qty } : c));
      } else {
        cart = [
          ...s.cart,
          { productId, storeId: product.storeId, title: product.title, price: product.price, qty, mediaUrl: product.mediaUrl },
        ];
      }
      return { ...s, cart };
    });
  };

  const updateCartQty = (productId: string, qty: number) => {
    setState((s) => ({
      ...s,
      cart: s.cart
        .map((c) => (c.productId === productId ? { ...c, qty } : c))
        .filter((c) => c.qty > 0),
    }));
  };

  const removeFromCart = (productId: string) => {
    setState((s) => ({ ...s, cart: s.cart.filter((c) => c.productId !== productId) }));
  };

  const clearCart = () => setState((s) => ({ ...s, cart: [] }));

  const placeOrder = (payload: { paymentMethod: 'cod' | 'wallet'; address: Location; note?: string }): Order | null => {
    let created: Order | null = null;
    setState((s) => {
      if (s.cart.length === 0) return s;
      // MVP: single-store checkout (use first item's store). Real system splits by store.
      const storeId = s.cart[0].storeId;
      const store = s.stores.find((st) => st.id === storeId);
      if (!store) return s;
      const items = s.cart.filter((c) => c.storeId === storeId).map((c) => ({
        productId: c.productId,
        title: c.title,
        unitPrice: c.price,
        quantity: c.qty,
      }));
      const subtotal = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
      const deliveryFee = Math.max(10, Math.round(distanceKm(store.location, payload.address) * 2.5));
      const order: Order = {
        id: uid('o'),
        number: `SO-${Math.floor(10000 + Math.random() * 90000)}`,
        customerId: s.user.id,
        customerName: s.user.name,
        storeId: store.id,
        storeName: store.name,
        pickup: store.location,
        dropoff: payload.address,
        status: 'pending',
        paymentMethod: payload.paymentMethod,
        paymentStatus: payload.paymentMethod === 'wallet' ? 'paid' : 'pending',
        subtotal,
        deliveryFee,
        total: subtotal + deliveryFee,
        items,
        placedAt: nowIso(),
        updatedAt: nowIso(),
        statusHistory: [{ status: 'pending', at: nowIso(), by: 'customer' }],
      };
      created = order;
      // Increment ordersCount on products (counted at placement in this MVP).
      // المنتج الذي نفدت كميته يُحذف منشوره تلقائياً (إلا إذا كان مثبّتاً).
      const nowTs = Date.now();
      const products = s.products
        .map((p) => {
          const line = items.find((it) => it.productId === p.id);
          if (!line) return p;
          return { ...p, ordersCount: p.ordersCount + line.quantity, stock: Math.max(0, p.stock - line.quantity) };
        })
        .filter((p) => !shouldRemoveProduct(p, nowTs));
      const remainingCart = s.cart.filter((c) => c.storeId !== storeId);
      const notifications = [
        { id: uid('n'), message: `تم إنشاء الطلب ${order.number} من ${store.name}.`, at: nowIso(), read: false },
        ...s.notifications,
      ].slice(0, 30);
      return { ...s, orders: [order, ...s.orders], products, cart: remainingCart, notifications };
    });
    return created;
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus, actor: string) => {
    let result: { ok: boolean; error?: string } = { ok: false, error: 'الطلب غير موجود' };
    setState((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx === -1) return s;
      const order = s.orders[idx];
      // Guard: courier transitions require assignment.
      if (['picked_up', 'on_the_way', 'delivered'].includes(status) && !order.courierId) {
        result = { ok: false, error: 'لا يمكن تحديث حالة توصيل قبل إسناد سائق' };
        return s;
      }
      const next: Order = {
        ...order,
        status,
        updatedAt: nowIso(),
        statusHistory: [...order.statusHistory, { status, at: nowIso(), by: actor }],
        paymentStatus: status === 'delivered' ? 'paid' : order.paymentStatus,
      };
      const orders = [...s.orders];
      orders[idx] = next;

      // Free courier when delivered.
      let courier = s.courier;
      let couriers = s.couriers;
      if (status === 'delivered' && order.courierId) {
        const release = (c: CourierProfile) =>
          c.id === order.courierId
            ? { ...c, isOnDelivery: false, isAvailable: true, completedDeliveries: c.completedDeliveries + 1, earnings: c.earnings + order.deliveryFee }
            : c;
        courier = release(courier);
        couriers = couriers.map(release);
      }
      result = { ok: true };
      const notifications = [
        { id: uid('n'), message: `تم تحديث حالة الطلب ${order.number} إلى: ${statusLabel(status)}.`, at: nowIso(), read: false },
        ...s.notifications,
      ].slice(0, 30);
      return { ...s, orders, courier, couriers, notifications };
    });
    return result;
  };

  /**
   * Atomic-claim simulation (mirrors the SQL WHERE guard):
   * succeeds only if order is ready_for_pickup and courier_id is null.
   * This prevents double-accept when two couriers race.
   */
  const claimOrder = (orderId: string, courierId: string) => {
    let result: { ok: boolean; error?: string } = { ok: false, error: 'الطلب لم يعد متاحاً' };
    setState((s) => {
      const courier = s.couriers.find((c) => c.id === courierId) || s.courier;
      if (courier.isSuspended) {
        result = { ok: false, error: 'حسابك موقوف من الإدارة. لا يمكن استقبال الطلبات.' };
        return s;
      }
      if (courier.kycStatus !== 'approved') {
        result = { ok: false, error: 'لا يمكن قبول الطلب قبل اعتماد الهوية (KYC).' };
        return s;
      }
      if (!courier.isAvailable || courier.isOnDelivery) {
        result = { ok: false, error: 'أنت غير متاح حالياً أو لديك طلب نشط.' };
        return s;
      }
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx === -1) return s;
      const order = s.orders[idx];
      // THE atomic guard (mirrors: WHERE courier_id IS NULL AND status='ready_for_pickup'):
      if (order.courierId || order.status !== 'ready_for_pickup') {
        result = { ok: false, error: 'الطلب لم يعد متاحاً (تم قبوله من سائق آخر أو تغيّرت حالته).' };
        return s;
      }
      const next: Order = {
        ...order,
        courierId,
        status: 'courier_assigned',
        updatedAt: nowIso(),
        statusHistory: [...order.statusHistory, { status: 'courier_assigned', at: nowIso(), by: 'courier' }],
      };
      const orders = [...s.orders];
      orders[idx] = next;
      const mark = (c: CourierProfile) => (c.id === courierId ? { ...c, isOnDelivery: true, isAvailable: false } : c);
      const notifications = [
        { id: uid('n'), message: `تم إسناد الطلب ${order.number} لك. توجه لاستلامه من ${order.storeName}.`, at: nowIso(), read: false },
        ...s.notifications,
      ].slice(0, 30);
      result = { ok: true };
      return { ...s, orders, courier: mark(s.courier), couriers: s.couriers.map(mark), notifications };
    });
    return result;
  };

  const setCourierAvailability = (available: boolean) => {
    setState((s) => {
      const upd = (c: CourierProfile) => ({ ...c, isAvailable: available && !c.isOnDelivery && !c.isSuspended });
      return { ...s, courier: upd(s.courier), couriers: s.couriers.map((c) => (c.id === s.courier.id ? upd(c) : c)) };
    });
  };

  const updateCourierLocation = (lat: number, lng: number) => {
    setState((s) => {
      const loc = { ...s.courier.location, lat, lng, address: 'موقعي الحالي (محدّث)' };
      const upd = (c: CourierProfile) => (c.id === s.courier.id ? { ...c, location: loc } : c);
      return { ...s, courier: upd(s.courier), couriers: s.couriers.map(upd) };
    });
  };

  const submitCourierKyc = (payload: { idNumber: string; idFrontName: string; idBackName: string }) => {
    setState((s) => {
      const upd = (c: CourierProfile) =>
        c.id === s.courier.id
          ? { ...c, kycStatus: 'submitted' as const, idNumber: payload.idNumber, idFrontName: payload.idFrontName, idBackName: payload.idBackName }
          : c;
      const notifications = [
        { id: uid('n'), message: 'تم إرسال بيانات الهوية للمراجعة. بانتظار اعتماد الإدارة.', at: nowIso(), read: false },
        ...s.notifications,
      ];
      return { ...s, courier: upd(s.courier), couriers: s.couriers.map(upd), notifications };
    });
  };

  const reviewCourierKyc = (courierId: string, decision: 'approved' | 'rejected') => {
    setState((s) => {
      const upd = (c: CourierProfile) =>
        c.id === courierId ? { ...c, kycStatus: decision, isAvailable: decision === 'approved' ? c.isAvailable : false } : c;
      const name = s.couriers.find((c) => c.id === courierId)?.name || 'السائق';
      const notifications = [
        { id: uid('n'), message: decision === 'approved' ? `تم اعتماد هوية ${name}. يمكنه استقبال الطلبات.` : `تم رفض هوية ${name}. يرجى إعادة الرفع.`, at: nowIso(), read: false },
        ...s.notifications,
      ];
      return { ...s, courier: s.courier.id === courierId ? upd(s.courier) : s.courier, couriers: s.couriers.map(upd), notifications };
    });
  };

  const addProduct = (p: Omit<Product, 'id' | 'likesCount' | 'ordersCount' | 'viewsCount' | 'createdAt'>) => {
    setState((s) => ({
      ...s,
      products: [
        { ...p, id: uid('p'), likesCount: 0, ordersCount: 0, viewsCount: 0, createdAt: nowIso() },
        ...s.products,
      ],
    }));
  };

  const updateProduct = (id: string, patch: Partial<Product>) => {
    setState((s) => ({ ...s, products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  };

  const deleteProduct = (id: string) => {
    setState((s) => ({ ...s, products: s.products.filter((p) => p.id !== id) }));
  };

  const getStoreById = (id: string) => state.stores.find((st) => st.id === id);
  const getProductById = (id: string) => state.products.find((p) => p.id === id);

  const cartTotal = state.cart.reduce((sum, c) => sum + c.price * c.qty, 0);
  const cartCount = state.cart.reduce((sum, c) => sum + c.qty, 0);

  const activeOrderForCustomer = state.orders.find(
    (o) => o.customerId === state.user.id && !['delivered', 'cancelled'].includes(o.status),
  );
  const activeOrderForCourier = state.orders.find(
    (o) => o.courierId === state.courier.id && !['delivered', 'cancelled'].includes(o.status),
  );

  const markNotificationsRead = () => {
    setState((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
  };

  const enterAsGuest = () => setState((s) => ({ ...s, hasEntered: true, role: 'customer' }));

  const signInExisting = (role: 'vendor' | 'courier', phone: string) => {
    setState((s) => {
      const user = { ...s.user, phone, role } as UserState;
      if (role === 'courier') {
        const matched = s.couriers.find((c) => c.phone.replace(/\D/g, '') === phone.replace(/\D/g, ''));
        return { ...s, hasEntered: true, role, user, courier: matched || s.courier };
      }
      return { ...s, hasEntered: true, role, user };
    });
  };

  const unlockAdmin = async (pin: string) => {
    const ok = await verifyAdminPin(pin.trim());
    if (ok) setState((s) => ({ ...s, adminUnlocked: true, hasEntered: true, role: 'admin' }));
    return ok;
  };

  const lockAdmin = () => setState((s) => ({ ...s, adminUnlocked: false, role: 'customer', hasEntered: false }));

  const registerStore = (payload: { storeName: string; ownerName: string; phone: string; whatsapp?: string; categoryId: Store['categoryId']; address: string; plan: 'monthly' }) => {
    const now = nowIso();
    const store: Store = {
      id: uid('s'),
      name: payload.storeName,
      slug: payload.storeName.toLowerCase().replace(/\s+/g, '-').slice(0, 40),
      categoryId: payload.categoryId,
      description: 'متجر جديد بانتظار موافقة الإدارة.',
      logo: 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=200&h=200&fit=crop&auto=format',
      cover: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&h=600&fit=crop&auto=format',
      location: { id: uid('ls'), label: 'المتجر', address: payload.address || 'الخليل، فلسطين', lat: 31.5327, lng: 35.0946 },
      verified: false,
      rating: 5,
      ordersCount: 0,
      status: 'pending_review',
      plan: 'monthly',
      monthlyFee: 199,
      commissionRate: 5,
      subscriptionStartedAt: now,
      commissionStartsAt: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
      ownerName: payload.ownerName,
      ownerPhone: payload.phone,
      whatsapp: (payload.whatsapp || payload.phone || '').replace(/[^\d+]/g, ''),
    };
    setState((s) => ({
      ...s,
      stores: [store, ...s.stores],
      hasEntered: true,
      role: 'vendor',
      user: { ...s.user, name: payload.ownerName || s.user.name, phone: payload.phone || s.user.phone, role: 'vendor' },
      notifications: [{ id: uid('n'), message: `تم استلام طلب تسجيل متجر "${store.name}" وهو بانتظار موافقة الإدارة.`, at: now, read: false }, ...s.notifications].slice(0, 30),
    }));
  };

  const reviewStore = (storeId: string, decision: 'approved' | 'rejected') => {
    setState((s) => {
      const stores = s.stores.map((st) => {
        if (st.id !== storeId) return st;
        if (decision === 'approved') {
          return { ...st, status: 'active' as const, verified: true, plan: 'monthly' as const };
        }
        return { ...st, status: 'rejected' as const, verified: false };
      });
      const store = s.stores.find((x) => x.id === storeId);
      const notifications = [{ id: uid('n'), message: decision === 'approved' ? `تم قبول متجر "${store?.name || ''}" وتفعيل الاشتراك الشهري.` : `تم رفض متجر "${store?.name || ''}".`, at: nowIso(), read: false }, ...s.notifications].slice(0,30);
      return { ...s, stores, notifications };
    });
  };

  const setStoreSuspended = (storeId: string, suspended: boolean) => {
    setState((s) => {
      const store = s.stores.find((x) => x.id === storeId);
      if (!store) return s;
      const stores = s.stores.map((st) => st.id !== storeId ? st
        : { ...st, status: suspended ? 'suspended' as const : 'active' as const });
      const notification = {
        id: uid('n'),
        message: suspended
          ? `تم إيقاف متجر "${store.name}" وإخفاء منتجاته من المنصة.`
          : `تمت إعادة تفعيل متجر "${store.name}".`,
        at: nowIso(), read: false,
      };
      return { ...s, stores, notifications: [notification, ...s.notifications].slice(0, 30) };
    });
  };

  const removeStore = (storeId: string) => {
    setState((s) => {
      const store = s.stores.find((x) => x.id === storeId);
      if (!store) return s;
      const stores = s.stores.filter((x) => x.id !== storeId);
      const products = s.products.filter((p) => p.storeId !== storeId);
      const productIds = new Set(products.map((p) => p.id));
      const cart = s.cart.filter((c) => c.storeId !== storeId && productIds.has(c.productId));
      // Keep historical orders, but unassign active ones tied to the removed store.
      const orders = s.orders.map((o) => o.storeId === storeId && !['delivered', 'cancelled'].includes(o.status)
        ? { ...o, status: 'cancelled' as const, updatedAt: nowIso(), statusHistory: [...o.statusHistory, { status: 'cancelled' as const, at: nowIso(), by: 'admin' }] }
        : o);
      const notifications = [{ id: uid('n'), message: `تمت إزالة المتجر "${store.name}" ومنتجاته من المنصة.`, at: nowIso(), read: false }, ...s.notifications].slice(0,30);
      return { ...s, stores, products, cart, orders, notifications };
    });
  };

  const registerCourierLocal = (payload: { name: string; phone: string; vehicle: 'دراجة'|'سيارة'|'مشياً'; idNumber: string }) => {
    setState((s) => {
      const courier: CourierProfile = {
        ...s.courier,
        name: payload.name,
        phone: payload.phone,
        vehicle: payload.vehicle,
        idNumber: payload.idNumber,
        kycStatus: 'submitted',
        isAvailable: false,
        isOnDelivery: false,
      };
      const exists = s.couriers.some(c => c.id === courier.id);
      const couriers = exists ? s.couriers.map(c => c.id === courier.id ? courier : c) : [courier, ...s.couriers];
      return {
        ...s,
        courier,
        couriers,
        role: 'courier',
        hasEntered: true,
        notifications: [{ id: uid('n'), message: `تم استلام طلب تسجيل السائق ${payload.name} وهو بانتظار المراجعة.`, at: nowIso(), read: false }, ...s.notifications].slice(0,30),
      };
    });
  };

  const removeCourier = (courierId: string) => {
    setState((s) => {
      const target = s.couriers.find((c) => c.id === courierId);
      if (!target) return s;
      const couriers = s.couriers.filter((c) => c.id !== courierId);
      // Unassign active orders so they can be reassigned.
      const orders = s.orders.map((o) => {
        if (o.courierId !== courierId || ['delivered', 'cancelled'].includes(o.status)) return o;
        const nextStatus: OrderStatus = ['courier_assigned', 'picked_up', 'on_the_way'].includes(o.status)
          ? 'ready_for_pickup'
          : o.status;
        return {
          ...o,
          courierId: undefined,
          status: nextStatus,
          updatedAt: nowIso(),
          statusHistory: [...o.statusHistory, { status: nextStatus, at: nowIso(), by: 'admin' }],
        };
      });
      const courier = s.courier.id === courierId
        ? { ...s.courier, kycStatus: 'not_submitted' as const, isAvailable: false, isOnDelivery: false }
        : s.courier;
      const notifications = [{ id: uid('n'), message: `تمت إزالة السائق "${target.name}" من المنصة.`, at: nowIso(), read: false }, ...s.notifications].slice(0,30);
      return { ...s, couriers, orders, courier, notifications };
    });
  };

  const setCourierSuspended = (courierId: string, suspended: boolean) => {
    setState((s) => {
      const target = s.couriers.find((c) => c.id === courierId);
      if (!target) return s;
      const mark = (c: CourierProfile) => c.id !== courierId ? c
        : { ...c, isSuspended: suspended, isAvailable: suspended ? false : c.isAvailable };
      const couriers = s.couriers.map(mark);
      // عند الإيقاف تُعاد الطلبات المسندة إليه إلى قائمة الاستلام.
      const orders = suspended ? s.orders.map((o) => {
        if (o.courierId !== courierId || ['delivered', 'cancelled'].includes(o.status)) return o;
        const nextStatus: OrderStatus = ['courier_assigned', 'picked_up', 'on_the_way'].includes(o.status)
          ? 'ready_for_pickup'
          : o.status;
        return {
          ...o,
          courierId: undefined,
          status: nextStatus,
          updatedAt: nowIso(),
          statusHistory: [...o.statusHistory, { status: nextStatus, at: nowIso(), by: 'admin' }],
        };
      }) : s.orders;
      const notification = {
        id: uid('n'),
        message: suspended
          ? `تم إيقاف السائق ${target.name} وإلغاء إسناد طلباته النشطة.`
          : `تمت إعادة تفعيل السائق ${target.name}.`,
        at: nowIso(), read: false,
      };
      return {
        ...s,
        couriers,
        courier: mark(s.courier),
        orders,
        notifications: [notification, ...s.notifications].slice(0, 30),
      };
    });
  };

  const value: AppContextValue = {
    ...state,
    categories,
    setRole,
    toggleLike,
    toggleSave,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    placeOrder,
    updateOrderStatus,
    claimOrder,
    setCourierAvailability,
    updateCourierLocation,
    submitCourierKyc,
    reviewCourierKyc,
    addProduct,
    updateProduct,
    deleteProduct,
    getStoreById,
    getProductById,
    cartTotal,
    cartCount,
    activeOrderForCustomer,
    activeOrderForCourier,
    markNotificationsRead,
    enterAsGuest,
    signInExisting,
    unlockAdmin,
    lockAdmin,
    registerStore,
    reviewStore,
    setStoreSuspended,
    removeStore,
    registerCourierLocal,
    setCourierSuspended,
    removeCourier,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

function statusLabel(status: OrderStatus): string {
  const map: Record<OrderStatus, string> = {
    pending: 'بانتظار القبول',
    accepted_by_store: 'تم القبول',
    preparing: 'قيد التجهيز',
    ready_for_pickup: 'جاهز للاستلام',
    courier_assigned: 'تم إسناد سائق',
    picked_up: 'تم الاستلام',
    on_the_way: 'في الطريق',
    delivered: 'تم التسليم',
    cancelled: 'ملغي',
  };
  return map[status];
}
