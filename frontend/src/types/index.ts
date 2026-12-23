export type Role = 'CUSTOMER' | 'ADMIN';

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'REFUNDED'
  | 'CANCELLED';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: PaginationMeta;
  code?: string;
  errors?: Array<{ field: string; message: string }>;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  role: Role;
  isEmailVerified: boolean;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  streetLine1: string;
  streetLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
}

export interface ProductImage {
  id: string;
  url: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
  cloudinaryPublicId?: string | null;
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  priceOverride: number | null;
  attributes: Record<string, string>;
  stock: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  category: { id: string; name: string; slug: string };
  name: string;
  slug: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  isFeatured: boolean;
  isTrending: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  tags: string[];
  specifications: Record<string, string> | null;
  averageRating: number;
  reviewCount: number;
  salesCount: number;
  totalStock: number;
  lowStockThreshold: number;
  inStock: boolean;
  isLowStock: boolean;
  primaryImage: string | null;
  images: ProductImage[];
  variants: ProductVariant[];
  relatedProducts?: Product[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  brand: string;
  imageUrl: string | null;
  variantId: string | null;
  variantName: string | null;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  availableStock: number;
  isAvailable: boolean;
}

export interface Cart {
  id: string;
  items: CartItem[];
  itemCount: number;
  shippingMethod: 'STANDARD' | 'EXPRESS';
  appliedCoupon: {
    code: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
  } | null;
  couponError: string | null;
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  taxAmount: number;
  totalAmount: number;
  freeShippingThreshold: number;
  amountToFreeShipping: number;
}

export interface WishlistItem {
  id: string;
  productId: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string | null;
  averageRating: number;
  inStock: boolean;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productSlug: string;
  variantLabel: string | null;
  sku: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export interface PaymentRecord {
  id: string;
  provider: string;
  stripePaymentIntentId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethodType?: string | null;
  failureReason?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  user?: { id: string; email: string; firstName: string; lastName: string };
  shippingAddressSnapshot: Record<string, string | null>;
  shippingMethod: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  taxAmount: number;
  totalAmount: number;
  couponCode?: string | null;
  trackingNumber?: string | null;
  customerNotes?: string | null;
  paidAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  items: OrderItem[];
  payments: PaymentRecord[];
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description?: string | null;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usageCount: number;
  perUserLimit: number;
  startsAt: string;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminOverview {
  totalRevenue: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  pendingOrders: number;
  lowStockCount: number;
  lowStockProducts: Array<{
    inventoryId: string;
    productId: string;
    name: string;
    slug: string;
    sku: string;
    variantName: string | null;
    quantity: number;
    threshold: number;
  }>;
}

export interface AdminAnalytics {
  revenueSeries: Array<{ date: string; revenue: number; orders: number }>;
  bestSellingProducts: Array<{
    id: string;
    name: string;
    slug: string;
    category: string;
    price: number;
    salesCount: number;
    revenue: number;
    imageUrl: string | null;
  }>;
  categoryPerformance: Array<{ category: string; revenue: number; units: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    totalAmount: number;
    createdAt: string;
  }>;
}

export interface AdminUserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  role: Role;
  isActive: boolean;
  isEmailVerified: boolean;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}
