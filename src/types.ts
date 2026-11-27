export interface User {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  username: string | null;
  role: 'customer' | 'admin';
}

export interface Address {
  id: number;
  user_id: number;
  full_name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  is_default: number;
}

export interface Subcategory {
  id: number;
  category_id: number;
  name: string;
  slug: string;
  sort_order: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  sort_order: number;
  subcategories: Subcategory[];
}

export interface SiteSettings {
  store_name: string;
  announcement_text: string;
  whatsapp_number: string;
  whatsapp_greeting: string;
  hero_autoplay_ms: string;
  offer_slider_enabled: string;
  offer_slider_title: string;
  razorpay_enabled: string;
  razorpay_key_id: string;
  stripe_enabled: string;
  cod_enabled: string;
  [key: string]: string;
}

export interface WhatsappQuery {
  id: number;
  customer_name: string;
  customer_phone: string;
  topic: string;
  message: string;
  created_at: string;
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  cta_label: string;
  cta_link: string;
  image_url: string;
  is_active: number;
  sort_order: number;
}

export interface Product {
  id: number;
  title: string;
  slug: string;
  description: string;
  fabricDetails: string;
  sku: string;
  price: number;
  discountPrice: number | null;
  stock: number;
  categoryId: number;
  subcategoryId: number | null;
  categoryName: string;
  categorySlug: string;
  subcategoryName: string;
  subcategorySlug: string;
  images: string[];
  variants: string[];
  featuredCollections: string[];
  isVisible: boolean;
  createdAt: string;
}

export interface CartItem {
  id: number;
  productId: number;
  title: string;
  slug: string;
  image: string;
  variant: string;
  quantity: number;
  unitPrice: number;
  originalPrice: number;
  stock: number;
  categoryName: string;
}

export interface CartState {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  freeShippingThreshold: number;
  discountAmount: number;
  appliedPromo: string;
  promoLabel: string;
  grandTotal: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number | null;
  product_title: string;
  product_image: string;
  variant: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface OrderHistoryEntry {
  id: number;
  order_id: number;
  status: string;
  note: string;
  created_at: string;
}

export interface OrderRecord {
  id: number;
  order_number: string;
  user_id: number | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: {
    name?: string;
    phone?: string;
    street?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  payment_method: string;
  payment_status: string;
  subtotal: number;
  shipping_fee: number;
  discount_amount: number;
  promo_code: string;
  grand_total: number;
  delivery_status: string;
  courier_name: string;
  tracking_number: string;
  delivery_notes: string;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  history: OrderHistoryEntry[];
}

export interface TrackedOrder {
  id: number;
  orderNumber: string;
  customerName: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  grandTotal: number;
  deliveryStatus: string;
  courierName: string;
  trackingNumber: string;
  deliveryNotes: string;
  createdAt: string;
  updatedAt: string;
  destination: string;
  items: OrderItem[];
  history: OrderHistoryEntry[];
}

export interface AdminOverview {
  metrics: {
    totalRevenue: number;
    totalOrders: number;
    pendingDeliveries: number;
    totalProducts: number;
    registeredUsers: number;
  };
  recentOrders: Array<{
    id: number;
    order_number: string;
    customer_name: string;
    grand_total: number;
    payment_status: string;
    delivery_status: string;
    created_at: string;
  }>;
  categoryBreakdown: Array<{
    category: string;
    product_count: number;
    total_stock: number;
  }>;
}

export interface AdminCustomer {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
  orderCount: number;
  totalSpent: number;
  orders: Array<{
    id: number;
    order_number: string;
    grand_total: number;
    delivery_status: string;
    payment_status: string;
    created_at: string;
  }>;
}
