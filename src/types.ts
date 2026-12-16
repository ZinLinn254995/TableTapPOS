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
