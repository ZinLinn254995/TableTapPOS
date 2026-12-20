import type { Timestamp } from 'firebase/firestore';

export type ThemeMode = 'light' | 'dark' | 'system';
export type CurrencyCode = 'MMK' | 'USD' | 'THB';
export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'served' | 'paid' | 'cancelled';
export type ServiceType = 'call_staff' | 'request_bill' | 'water_tissue' | 'clean_table' | 'custom';
export type ServiceRequestStatus = 'pending' | 'acknowledged' | 'completed';

// Verbatim Blueprint Validation Constants (synchronized with firebase-blueprint.json & firestore.rules)
export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  TABLE_CODE_MAX: 24,
  TABLE_CODE_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ORDER_NUMBER_MAX: 16,
  ORDER_NUMBER_PATTERN: /^[A-Z0-9-]+$/,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  SHOP_NAME_MAX: 80,
  TAGLINE_MAX: 160,
  CUISINE_MAX: 50,
  CITY_MAX: 60,
  IMAGE_URL_MAX: 300,
  ITEM_NAME_MAX: 80,
  ITEM_DESC_MAX: 240,
  CATEGORY_MAX: 40,
  PRICE_MAX: 10000000,
  SORT_ORDER_MAX: 1000,
  TABLE_LABEL_MAX: 40,
  TABLE_ZONE_MAX: 40,
  TABLE_SEATS_MIN: 1,
  TABLE_SEATS_MAX: 30,
  GUEST_LABEL_MAX: 40,
  ORDER_NOTE_MAX: 240,
  ITEM_NOTE_MAX: 120,
  ORDER_ITEMS_MAX: 30,
  ITEM_QTY_MAX: 50,
  TOTAL_AMOUNT_MAX: 50000000,
  SERVICE_NOTE_MAX: 120,
  GALLERY_LABEL_MAX: 80,
  GALLERY_DATA_URL_MAX: 250000,
  GALLERY_DIMENSION_MAX: 2048,
} as const;

export const GALLERY_REF_PREFIX = 'gallery://';

export interface OwnerProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  tagline: string;
  cuisine: string;
  city: string;
  currency: CurrencyCode;
  coverImage: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  ownerId: string;
  name: string;
  nameEn: string;
  description: string;
  category: string;
  price: number;
  promoPrice?: number | null;
  imageUrl: string;
  isAvailable: boolean;
  isPopular: boolean;
  sortOrder: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DiningTable {
  id: string;
  restaurantId: string;
  ownerId: string;
  code: string;
  label: string;
  seats: number;
  zone: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OrderItem {
  itemId: string;
  name: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  note: string;
}

export interface Order {
  id: string;
  restaurantId: string;
  orderNumber: string;
  tableCode: string;
  guestLabel: string;
  note: string;
  items: OrderItem[];
  totalAmount: number;
  currency: CurrencyCode;
  status: OrderStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ServiceRequest {
  id: string;
  restaurantId: string;
  tableCode: string;
  serviceType: ServiceType;
  note: string;
  status: ServiceRequestStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GalleryImage {
  id: string;
  restaurantId: string;
  ownerId: string;
  label: string;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  dataUrl: string;
  width: number;
  height: number;
  isSample?: boolean;
  sampleId?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CartEntry {
  item: MenuItem;
  quantity: number;
  note: string;
}

export const GENERATED_ASSETS = {
  hero: '/src/assets/images/hero_restaurant_qr_1797378042910.jpg',
  mohinga: '/src/assets/images/dish_mohinga_bowl_1797378043681.jpg',
  teaLeafSalad: '/src/assets/images/dish_tea_leaf_salad_1797378042372.jpg',
  shanNoodles: '/src/assets/images/dish_shan_noodles_1797378045784.jpg',
  grilledPorkRice: '/src/assets/images/dish_grilled_pork_rice_1797378043051.jpg',
  icedBurmeseTea: '/src/assets/images/dish_iced_burmese_tea_1797378044177.jpg',
} as const;

export const IMAGE_PRESETS = [
  { id: 'mohinga', label: 'Mohinga', url: GENERATED_ASSETS.mohinga },
  { id: 'teaLeaf', label: 'Tea Leaf Salad', url: GENERATED_ASSETS.teaLeafSalad },
  { id: 'shan', label: 'Shan Noodles', url: GENERATED_ASSETS.shanNoodles },
  { id: 'porkRice', label: 'Grilled Pork Rice', url: GENERATED_ASSETS.grilledPorkRice },
  { id: 'milkTea', label: 'Iced Milk Tea', url: GENERATED_ASSETS.icedBurmeseTea },
  { id: 'hero', label: 'Bistro Table', url: GENERATED_ASSETS.hero },
] as const;

export const DEFAULT_CATEGORIES = [
  'Noodles & Soups',
  'Rice & Mains',
  'Salads & Starters',
  'Drinks & Tea',
  'Desserts',
] as const;

export const SAMPLE_MENU_ITEMS = [
  {
    name: 'Signature Yangon Mohinga',
    nameEn: 'Traditional Fish Noodle Soup',
    description: 'Rich catfish & lemongrass broth with rice noodles, crispy lentil fritter, boiled duck egg, and fresh cilantro.',
    category: 'Noodles & Soups',
    price: 4500,
    imageUrl: GENERATED_ASSETS.mohinga,
    isAvailable: true,
    isPopular: true,
    sortOrder: 1,
  },
  {
    name: 'Artisanal Laphet Thoke',
    nameEn: 'Fermented Tea Leaf Salad',
    description: 'Hand-pressed fermented tea leaves tossed with roasted peanuts, toasted sesame, garlic crisps, and vine tomatoes.',
    category: 'Salads & Starters',
    price: 5500,
    imageUrl: GENERATED_ASSETS.teaLeafSalad,
    isAvailable: true,
    isPopular: true,
    sortOrder: 2,
  },
  {
    name: 'Taunggyi Chicken Shan Noodles',
    nameEn: 'Shan Rice Noodles',
    description: 'Silky Shan noodles glazed in spiced tomato-chicken ragu with crushed peanuts, pickled mustard greens, and chili oil.',
    category: 'Noodles & Soups',
    price: 5000,
    imageUrl: GENERATED_ASSETS.shanNoodles,
    isAvailable: true,
    isPopular: true,
    sortOrder: 3,
  },
  {
    name: 'Charcoal Grilled Pork Belly Rice',
    nameEn: 'Honey-Glazed Pork Belly',
    description: 'Smoky honey-glazed pork belly served with fragrant Shan jasmine rice and tangy house chili dipping sauce.',
    category: 'Rice & Mains',
    price: 8500,
    imageUrl: GENERATED_ASSETS.grilledPorkRice,
    isAvailable: true,
    isPopular: true,
    sortOrder: 4,
  },
  {
    name: 'Iced Burmese Milk Tea & Pastry',
    nameEn: 'Sweet Black Tea & Flaky Paratha',
    description: 'Strong-brewed black tea swirled with creamy condensed milk over crushed ice, paired with warm flaky paratha.',
    category: 'Drinks & Tea',
    price: 3500,
    imageUrl: GENERATED_ASSETS.icedBurmeseTea,
    isAvailable: true,
    isPopular: false,
    sortOrder: 5,
  },
] as const;

export const SAMPLE_TABLES = [
  { code: 'T-01', label: 'Table 1', seats: 4, zone: 'Main Hall' },
  { code: 'T-02', label: 'Table 2', seats: 4, zone: 'Main Hall' },
  { code: 'T-03', label: 'Window Table 3', seats: 2, zone: 'Window' },
  { code: 'VIP-1', label: 'VIP Room 1', seats: 8, zone: 'VIP Room' },
] as const;

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (currency === 'MMK') {
    return `${safeAmount.toLocaleString('en-US')} Ks`;
  }
  if (currency === 'THB') {
    return `฿${safeAmount.toLocaleString('en-US')}`;
  }
  return `$${safeAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function hasValidPromoPrice(
  price: number,
  promoPrice?: number | null
): promoPrice is number {
  return (
    typeof promoPrice === 'number' &&
    Number.isFinite(promoPrice) &&
    promoPrice >= 0 &&
    Number.isFinite(price) &&
    promoPrice < price
  );
}

export function getEffectiveItemPrice(
  item: Pick<MenuItem, 'price' | 'promoPrice'>
): number {
  return hasValidPromoPrice(item.price, item.promoPrice) ? item.promoPrice : item.price;
}

export function getItemDiscountPercent(
  originalPrice: number,
  effectivePrice?: number | null
): number {
  if (
    typeof effectivePrice !== 'number' ||
    !Number.isFinite(effectivePrice) ||
    !Number.isFinite(originalPrice) ||
    originalPrice <= 0 ||
    effectivePrice < 0 ||
    effectivePrice >= originalPrice
  ) {
    return 0;
  }
  const pct = Math.round(((originalPrice - effectivePrice) / originalPrice) * 100);
  return Math.max(1, Math.min(99, pct));
}

export function getOrderDiscountSummary(
  order: Pick<Order, 'items' | 'totalAmount'>
): {
  originalSubtotal: number;
  discountTotal: number;
  hasDiscount: boolean;
} {
  let discountTotal = 0;
  for (const item of order.items) {
    if (
      typeof item.originalPrice === 'number' &&
      Number.isFinite(item.originalPrice) &&
      item.originalPrice > item.price
    ) {
      discountTotal += (item.originalPrice - item.price) * item.quantity;
    }
  }
  const roundedDiscount = Math.max(0, Math.round(discountTotal * 100) / 100);
  const netTotal = Number.isFinite(order.totalAmount) ? order.totalAmount : 0;
  const originalSubtotal = Math.round((netTotal + roundedDiscount) * 100) / 100;
  return {
    originalSubtotal,
    discountTotal: roundedDiscount,
    hasDiscount: roundedDiscount > 0,
  };
}

// --- SaaS 2-Plan System (Strictly Free Plan & Pro Plan, dynamically adjustable by Admin) ---

export type PlanKey = 'free' | 'pro';
export type UserAccountStatus = 'active' | 'suspended';

export interface PlanFeatures {
  allowCustomGalleryUpload: boolean;
  allowLiveServiceCalls: boolean;
  allowQrPosterDownload: boolean;
  allowFullAnalytics: boolean;
  hidePoweredByBadge: boolean;
}

export interface PlanConfig {
  key: PlanKey;
  name: string;
  tagline: string;
  badgeText: string;
  monthlyPriceMmk: number;
  yearlyPriceMmk: number;
  lifetimePriceMmk: number;
  /** -1 means Unlimited */
  maxShops: number;
  /** -1 means Unlimited */
  maxTablesPerShop: number;
  /** -1 means Unlimited */
  maxMenuItemsPerShop: number;
  /** -1 means Unlimited (counts custom uploaded photos) */
  maxGalleryPhotos: number;
  features: PlanFeatures;
}

export type PaymentChannelMethod = 'kpay' | 'wave';

export interface PaymentChannelConfig {
  enabled: boolean;
  accountName: string;
  phoneNumber: string;
  note: string;
}

export interface PlatformPaymentChannels {
  kpay: PaymentChannelConfig;
  wave: PaymentChannelConfig;
  supportHoursNote: string;
  verificationSlaNote: string;
}

export interface PlatformPlansConfig {
  free: PlanConfig;
  pro: PlanConfig;
  paymentChannels?: PlatformPaymentChannels;
  updatedAtMs: number;
  updatedBy: string;
}

export interface UserSubscription {
  uid: string;
  email: string;
  displayName: string;
  plan: PlanKey;
  status: UserAccountStatus;
  expiresAtMs: number | null;
  adminNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export const CURRENT_POLICY_VERSION = '2026-12';

export type PolicyLanguage = 'my' | 'en' | 'th';
export type PolicyAcceptanceSource = 'pre_auth_landing' | 'post_auth_gate' | 'reconsent_update';
export type PolicyConsentId = 'privacy' | 'terms' | 'billing' | 'acceptableUse';

export interface UserPolicyAgreement {
  uid: string;
  version: string;
  acceptedAtMs: number;
  policies: PolicyConsentId[];
  acceptedLanguage?: PolicyLanguage;
  acceptanceSource?: PolicyAcceptanceSource;
  userAgent?: string;
}

export interface AdminGrantRecord {
  docId: string;
  uid: string;
  email: string;
  displayName: string;
  grantedBy: string;
  grantedAtMs: number;
}

export interface AdminUserSummary {
  uid: string;
  email: string;
  displayName: string;
  plan: PlanKey;
  effectivePlan: PlanKey;
  isExpired: boolean;
  status: UserAccountStatus;
  expiresAtMs: number | null;
  adminNote: string;
  createdAtMs: number;
  updatedAtMs: number;
  hasRegisteredSub: boolean;
  isPrimaryAdmin: boolean;
  hasAdminAccess: boolean;
  adminGrantedBy?: string;
  adminGrantDocId?: string;
  policyAcceptedAtMs?: number | null;
  policyVersion?: string | null;
  policyLanguage?: PolicyLanguage | null;
  policyAcceptanceSource?: PolicyAcceptanceSource | null;
  shops: Restaurant[];
}

export const PLATFORM_CONFIG_SHOP_ID = 'sys-sarpwe-platform';
export const PLATFORM_PLAN_DOC_ID = 'plan-config-v1';

export const ADMIN_EMAILS: readonly string[] = ['zla264995@gmail.com'];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((admin) => admin.toLowerCase() === normalized);
}

export const DEFAULT_PAYMENT_CHANNELS: PlatformPaymentChannels = {
  kpay: {
    enabled: true,
    accountName: '',
    phoneNumber: '',
    note: 'Include your Shop Name or Gmail in the transfer note.',
  },
  wave: {
    enabled: true,
    accountName: '',
    phoneNumber: '',
    note: 'Include your Shop Name or Gmail in the transfer note.',
  },
  supportHoursNote: 'Daily 9:00 AM – 9:00 PM (MMT)',
  verificationSlaNote: 'Usually verified within 15–30 minutes',
};

export const DEFAULT_PLATFORM_PLANS: PlatformPlansConfig = {
  free: {
    key: 'free',
    name: 'Free Plan',
    tagline: 'Starter digital QR menu for small cafes & single stalls',
    badgeText: 'FREE',
    monthlyPriceMmk: 0,
    yearlyPriceMmk: 0,
    lifetimePriceMmk: 0,
    maxShops: 1,
    maxTablesPerShop: 4,
    maxMenuItemsPerShop: 12,
    maxGalleryPhotos: 5,
    features: {
      allowCustomGalleryUpload: true,
      allowLiveServiceCalls: true,
      allowQrPosterDownload: true,
      allowFullAnalytics: false,
      hidePoweredByBadge: false,
    },
  },
  pro: {
    key: 'pro',
    name: 'Pro Plan',
    tagline: 'Unlimited tables & dishes, multi-day analytics + CSV & multi-branch control',
    badgeText: 'PRO',
    monthlyPriceMmk: 15000,
    yearlyPriceMmk: 150000,
    lifetimePriceMmk: 450000,
    maxShops: 5,
    maxTablesPerShop: -1,
    maxMenuItemsPerShop: -1,
    maxGalleryPhotos: -1,
    features: {
      allowCustomGalleryUpload: true,
      allowLiveServiceCalls: true,
      allowQrPosterDownload: true,
      allowFullAnalytics: true,
      hidePoweredByBadge: true,
    },
  },
  paymentChannels: {
    kpay: { ...DEFAULT_PAYMENT_CHANNELS.kpay },
    wave: { ...DEFAULT_PAYMENT_CHANNELS.wave },
    supportHoursNote: DEFAULT_PAYMENT_CHANNELS.supportHoursNote,
    verificationSlaNote: DEFAULT_PAYMENT_CHANNELS.verificationSlaNote,
  },
  updatedAtMs: 0,
  updatedBy: 'system',
};

export function resolveEffectivePlanKey(
  sub: Pick<UserSubscription, 'plan' | 'expiresAtMs'> | null | undefined,
  nowMs: number = Date.now()
): { effectivePlan: PlanKey; isExpired: boolean } {
  if (!sub || sub.plan !== 'pro') {
    return { effectivePlan: 'free', isExpired: false };
  }
  if (sub.expiresAtMs !== null && sub.expiresAtMs <= nowMs) {
    return { effectivePlan: 'free', isExpired: true };
  }
  return { effectivePlan: 'pro', isExpired: false };
}

export function isWithinPlanLimit(currentCount: number, maxLimit: number): boolean {
  if (maxLimit < 0) return true;
  return currentCount < maxLimit;
}

function safeTimestampMillis(ts: { toMillis?: () => number } | null | undefined): number {
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return Number.MAX_SAFE_INTEGER;
}

export function getAllowedShopIdsByPlan(
  shops: ReadonlyArray<Pick<Restaurant, 'id' | 'isActive' | 'createdAt'>>,
  maxShops: number
): Set<string> | null {
  if (maxShops < 0) return null;
  if (maxShops === 0) return new Set();
  const activeOldestFirst = shops
    .filter((s) => s.isActive)
    .sort((a, b) => {
      const diff = safeTimestampMillis(a.createdAt) - safeTimestampMillis(b.createdAt);
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });
  return new Set(activeOldestFirst.slice(0, maxShops).map((s) => s.id));
}

export function getAllowedTableIdsByPlan(
  tables: ReadonlyArray<Pick<DiningTable, 'id' | 'code' | 'isActive' | 'createdAt'>>,
  maxTables: number
): Set<string> | null {
  if (maxTables < 0) return null;
  if (maxTables === 0) return new Set();
  const activeOldestFirst = tables
    .filter((t) => t.isActive)
    .sort((a, b) => {
      const diff = safeTimestampMillis(a.createdAt) - safeTimestampMillis(b.createdAt);
      if (diff !== 0) return diff;
      const codeDiff = a.code.localeCompare(b.code);
      return codeDiff !== 0 ? codeDiff : a.id.localeCompare(b.id);
    });
  return new Set(activeOldestFirst.slice(0, maxTables).map((t) => t.id));
}

export function getAllowedMenuItemIdsByPlan(
  items: ReadonlyArray<Pick<MenuItem, 'id' | 'sortOrder' | 'createdAt'>>,
  maxDishes: number
): Set<string> | null {
  if (maxDishes < 0) return null;
  if (maxDishes === 0) return new Set();
  const ordered = [...items].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    const diff = safeTimestampMillis(a.createdAt) - safeTimestampMillis(b.createdAt);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });
  return new Set(ordered.slice(0, maxDishes).map((i) => i.id));
}

// --- Multi-Admin Support & Pro Upgrade Live Chat + History Management ---

export type SupportChatSenderRole = 'owner' | 'admin';
export type SupportChatStatus = 'open' | 'pending_upgrade' | 'resolved' | 'archived';
export type SupportChatPriority = 'normal' | 'high' | 'urgent';

export const SUPPORT_CHAT_TAG_OPTIONS = [
  'Pro Upgrade',
  'Payment Checking',
  'Setup Help',
  'Technical Support',
  'VIP',
] as const;

export type SupportChatEventType =
  | 'status_change'
  | 'priority_change'
  | 'tag_toggle'
  | 'claim_ticket'
  | 'delete_message'
  | 'restore_message'
  | 'clear_history'
  | 'pin_message'
  | 'unpin_message';

export interface SupportChatMessage {
  id: string;
  roomId: string;
  customerUid: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  senderRole: SupportChatSenderRole;
  isPrimaryAdmin: boolean;
  text: string;
  createdAtMs: number;
  imageDataUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageMimeType?: 'image/webp' | 'image/jpeg' | 'image/png';
  replyToId?: string;
  replyToSnippet?: string;
  replyToSender?: string;
}

export interface SupportChatHistoryEvent {
  id: string;
  roomId: string;
  customerUid: string;
  eventType: SupportChatEventType;
  actorUid: string;
  actorName: string;
  actorRole: SupportChatSenderRole;
  createdAtMs: number;
  status?: SupportChatStatus;
  priority?: SupportChatPriority;
  tag?: string;
  assignedAdminUid?: string | null;
  assignedAdminName?: string | null;
  targetMessageId?: string;
  clearedBeforeMs?: number;
}

export interface SupportChatRoomMeta {
  status: SupportChatStatus;
  priority: SupportChatPriority;
  tags: string[];
  assignedAdminUid: string | null;
  assignedAdminName: string | null;
  pinnedMessageId: string | null;
  clearedBeforeMs: number;
  deletedMessages: Record<string, { deletedByName: string; deletedAtMs: number }>;
  eventLog: SupportChatHistoryEvent[];
}

export interface SupportChatAdminParticipant {
  uid: string;
  name: string;
  email: string;
  isPrimaryAdmin: boolean;
}

export interface SupportChatRoomSummary {
  roomId: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  lastMessageText: string;
  lastMessageHasImage?: boolean;
  lastSenderRole: SupportChatSenderRole | null;
  lastSenderName: string;
  lastMessageAtMs: number;
  totalMessageCount: number;
  activeMessageCount: number;
  archivedMessageCount: number;
  adminParticipants: SupportChatAdminParticipant[];
  meta: SupportChatRoomMeta;
}


