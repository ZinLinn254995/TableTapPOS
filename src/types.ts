import type { Timestamp } from 'firebase/firestore';

export type Lang = 'my' | 'en';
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
} as const;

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
  { id: 'mohinga', labelMy: 'မုန့်ဟင်းခါး', labelEn: 'Mohinga', url: GENERATED_ASSETS.mohinga },
  { id: 'teaLeaf', labelMy: 'လက်ဖက်သုပ်', labelEn: 'Tea Leaf Salad', url: GENERATED_ASSETS.teaLeafSalad },
  { id: 'shan', labelMy: 'ရှမ်းခေါက်ဆွဲ', labelEn: 'Shan Noodles', url: GENERATED_ASSETS.shanNoodles },
  { id: 'porkRice', labelMy: 'ဝက်သားကင်ထမင်း', labelEn: 'Grilled Pork Rice', url: GENERATED_ASSETS.grilledPorkRice },
  { id: 'milkTea', labelMy: 'လက်ဖက်ရည်အေး', labelEn: 'Iced Milk Tea', url: GENERATED_ASSETS.icedBurmeseTea },
  { id: 'hero', labelMy: 'ဆိုင်ခန်းပုံ', labelEn: 'Bistro Table', url: GENERATED_ASSETS.hero },
] as const;

export const DEFAULT_CATEGORIES = [
  'ခေါက်ဆွဲနှင့်မုန့်ဟင်းခါး',
  'ထမင်းနှင့်ဟင်း',
  'အသုပ်နှင့်အမြည်း',
  'လက်ဖက်ရည်နှင့်အအေး',
  'အချိုပွဲ',
] as const;

export const SAMPLE_MENU_ITEMS = [
  {
    name: 'ရန်ကုန်ရှယ် မုန့်ဟင်းခါး',
    nameEn: 'Signature Yangon Mohinga',
    description: 'ငါးခူဟင်းရည်ပျစ်ပျစ်၊ ပဲကြော်၊ ဘဲဥပြုတ်နှင့် နံနံပင်မွှေးမွှေး။',
    category: 'ခေါက်ဆွဲနှင့်မုန့်ဟင်းခါး',
    price: 4500,
    imageUrl: GENERATED_ASSETS.mohinga,
    isAvailable: true,
    isPopular: true,
    sortOrder: 1,
  },
  {
    name: 'အညာလက်ဖက်သုပ် ရှယ်',
    nameEn: 'Artisanal Laphet Thoke',
    description: 'နှပ်ပြီးသားလက်ဖက်ညွန့်၊ မြေပဲလှော်၊ နှမ်းလှော်၊ ကြက်သွန်ဖြူကြော်နှင့် ခရမ်းချဉ်သီး။',
    category: 'အသုပ်နှင့်အမြည်း',
    price: 5500,
    imageUrl: GENERATED_ASSETS.teaLeafSalad,
    isAvailable: true,
    isPopular: true,
    sortOrder: 2,
  },
  {
    name: 'တောင်ကြီး ရှမ်းခေါက်ဆွဲ (ကြက်သား)',
    nameEn: 'Taunggyi Chicken Shan Noodles',
    description: 'ခရမ်းချဉ်သီးကြက်သားနှစ်၊ မြေပဲထောင်း၊ မုန်ညင်းချဉ်နှင့် ငရုတ်သီးဆီချက်။',
    category: 'ခေါက်ဆွဲနှင့်မုန့်ဟင်းခါး',
    price: 5000,
    imageUrl: GENERATED_ASSETS.shanNoodles,
    isAvailable: true,
    isPopular: true,
    sortOrder: 3,
  },
  {
    name: 'မီးသွေးကင် ဝက်သားသုံးထပ်သားထမင်း',
    nameEn: 'Charcoal Grilled Pork Belly Rice',
    description: 'ပျားရည်ဆမ်းဝက်သားကင်၊ ရှမ်းဆန်မွှေးထမင်းနှင့် ချဉ်စပ်ငရုတ်သီးဆော့စ်။',
    category: 'ထမင်းနှင့်ဟင်း',
    price: 8500,
    imageUrl: GENERATED_ASSETS.grilledPorkRice,
    isAvailable: true,
    isPopular: true,
    sortOrder: 4,
  },
  {
    name: 'မြန်မာလက်ဖက်ရည်အေး နှင့် ပလာတာ',
    nameEn: 'Iced Burmese Milk Tea & Pastry',
    description: 'လက်ဖက်ခြောက်နှပ်ရည်အနှစ်၊ နို့ဆီစိမ့်စိမ့်နှင့် ရေခဲအေးအေး။',
    category: 'လက်ဖက်ရည်နှင့်အအေး',
    price: 3500,
    imageUrl: GENERATED_ASSETS.icedBurmeseTea,
    isAvailable: true,
    isPopular: false,
    sortOrder: 5,
  },
] as const;

export const SAMPLE_TABLES = [
  { code: 'T-01', label: 'စားပွဲ ၁', seats: 4, zone: 'Main Hall' },
  { code: 'T-02', label: 'စားပွဲ ၂', seats: 4, zone: 'Main Hall' },
  { code: 'T-03', label: 'ပြတင်းပေါက် စားပွဲ ၃', seats: 2, zone: 'Window' },
  { code: 'VIP-1', label: 'VIP အခန်း ၁', seats: 8, zone: 'VIP Room' },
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
