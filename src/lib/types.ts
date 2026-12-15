export type Role = 'customer' | 'vendor' | 'courier' | 'admin';

export type CategoryId = 'perfume' | 'fashion' | 'restaurant' | 'cafe' | 'mall' | 'mini-market' | 'beauty';

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  color: string;
}

export interface Location {
  id: string;
  label: string;
  address: string;
  lat: number;
  lng: number;
}

export type StoreStatus = 'pending_review' | 'active' | 'suspended' | 'rejected';
export type StorePlan = 'monthly' | 'commission';

export interface Store {
  id: string;
  name: string;
  slug: string;
  categoryId: CategoryId;
  description: string;
  logo: string;
  cover: string;
  location: Location;
  verified: boolean;
  rating: number;
  ordersCount: number;
  status: StoreStatus;
  plan: StorePlan;
  monthlyFee: number; // ILS
  commissionRate: number; // percent, applied after trial
  subscriptionStartedAt?: string;
  commissionStartsAt?: string;
  ownerName?: string;
  ownerPhone?: string;
  whatsapp?: string;
}

export type MediaType = 'image' | 'video';

export interface Product {
  id: string;
  storeId: string;
  categoryId: CategoryId;
  title: string;
  description: string;
  price: number;
  oldPrice?: number;
  currency: 'ILS';
  mediaUrl: string;
  mediaType: MediaType;
  poster?: string;
  stock: number;
  likesCount: number;
  ordersCount: number;
  viewsCount: number;
  createdAt: string; // ISO
  /** منشور مثبّت من المتجر: لا تنتهي مدته ولا يُحذف بعد ٧ أيام. */
  pinned?: boolean;
  tags?: string[];
}

export interface CartItem {
  productId: string;
  storeId: string;
  title: string;
  price: number;
  qty: number;
  mediaUrl: string;
}

export type OrderStatus =
  | 'pending'
  | 'accepted_by_store'
  | 'preparing'
  | 'ready_for_pickup'
  | 'courier_assigned'
  | 'picked_up'
  | 'on_the_way'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  productId: string;
  title: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  storeId: string;
  storeName: string;
  courierId?: string;
  pickup: Location;
  dropoff: Location;
  status: OrderStatus;
  paymentMethod: 'cod' | 'wallet';
  paymentStatus: 'pending' | 'paid';
  subtotal: number;
  deliveryFee: number;
  total: number;
  items: OrderItem[];
  placedAt: string;
  updatedAt: string;
  statusHistory: { status: OrderStatus; at: string; by: string }[];
}

export type KycStatus = 'not_submitted' | 'submitted' | 'under_review' | 'approved' | 'rejected';

export interface CourierProfile {
  id: string;
  userId: string;
  name: string;
  phone: string;
  vehicle: 'دراجة' | 'سيارة' | 'مشياً';
  kycStatus: KycStatus;
  idNumber?: string;
  idFrontName?: string;
  idBackName?: string;
  isAvailable: boolean;
  isOnDelivery: boolean;
  /** أوقفه المدير: لا يمكنه استقبال الطلبات حتى يُعاد تفعيله. */
  isSuspended?: boolean;
  location: Location;
  completedDeliveries: number;
  earnings: number;
}

export interface UserState {
  id: string;
  name: string;
  phone: string;
  role: Role;
  likedProductIds: string[];
  savedProductIds: string[];
  location: Location;
}

export interface Notification {
  id: string;
  message: string;
  at: string;
  read: boolean;
}
