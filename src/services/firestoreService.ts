import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  SAMPLE_MENU_ITEMS,
  SAMPLE_TABLES,
  type CurrencyCode,
  type DiningTable,
  type MenuItem,
  type Order,
  type OrderItem,
  type OrderStatus,
  type Restaurant,
  type ServiceRequest,
  type ServiceRequestStatus,
  type ServiceType,
} from '../types';

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function sanitizeCode(raw: string, fallback: string, max: number = BLUEPRINT_LIMITS.TABLE_CODE_MAX): string {
  const cleaned = raw
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, max);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${randomPart}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

function generateOrderNumber(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${digits}`;
}

function getTimestampMillis(ts: { toMillis?: () => number } | null | undefined): number {
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return 0;
}

// --- 1. Owner Profile ---

const pendingOwnerProfiles = new Map<string, Promise<void>>();

export function ensureOwnerProfile(user: User): Promise<void> {
  const existingPromise = pendingOwnerProfiles.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const path = `owners/${user.uid}`;
    const ref = doc(db, 'owners', user.uid);
    let exists = false;
    try {
      const snap = await getDoc(ref);
      exists = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (!exists) {
      const displayName =
        clampString(user.displayName || 'Shop Owner', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
        'Shop Owner';
      const email = clampString(user.email || 'owner@sarpwe.app', BLUEPRINT_LIMITS.EMAIL_MAX);
      try {
        await setDoc(ref, {
          uid: user.uid,
          displayName,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  })().finally(() => {
    pendingOwnerProfiles.delete(user.uid);
  });

  pendingOwnerProfiles.set(user.uid, task);
  return task;
}

// --- 1b. In-Memory Session Cache (Zero-Spinner Page Transitions) ---

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const SHOP_CACHE_FRESH_MS = 60_000;
const restaurantCache = new Map<string, CacheEntry<Restaurant>>();
const menuItemsCache = new Map<string, CacheEntry<MenuItem[]>>();
const ownerTablesCache = new Map<string, CacheEntry<DiningTable[]>>();
const publicTablesCache = new Map<string, CacheEntry<DiningTable[]>>();

export function getCachedShopBundle(restaurantId: string): {
  restaurant: Restaurant | null;
  menuItems: MenuItem[] | null;
  tables: DiningTable[] | null;
  isFresh: boolean;
} {
  const now = Date.now();
  const rEntry = restaurantCache.get(restaurantId);
  const mEntry = menuItemsCache.get(restaurantId);
  const pubTEntry = publicTablesCache.get(restaurantId);
  const ownTEntry = ownerTablesCache.get(restaurantId);

  const tables = pubTEntry
    ? pubTEntry.data
    : ownTEntry
      ? ownTEntry.data.filter((t) => t.isActive)
      : null;

  const tablesFetchedAt = pubTEntry?.fetchedAt ?? ownTEntry?.fetchedAt ?? 0;

  const isFresh = Boolean(
    rEntry &&
      now - rEntry.fetchedAt < SHOP_CACHE_FRESH_MS &&
      (!rEntry.data.isActive ||
        (mEntry &&
          now - mEntry.fetchedAt < SHOP_CACHE_FRESH_MS &&
          tables !== null &&
          now - tablesFetchedAt < SHOP_CACHE_FRESH_MS))
  );

  return {
    restaurant: rEntry?.data ?? null,
    menuItems: mEntry?.data ?? null,
    tables,
    isFresh,
  };
}

// --- 2. Restaurants ---

export async function fetchPublicRestaurants(): Promise<Restaurant[]> {
  const path = 'restaurants';
  try {
    const q = query(collection(db, 'restaurants'), where('isActive', '==', true), limit(24));
    const snap = await getDocs(q);
    const list: Restaurant[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Restaurant, 'id'>),
    }));
    return list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOwnerRestaurants(ownerId: string): Promise<Restaurant[]> {
  const path = 'restaurants';
  try {
    const q = query(collection(db, 'restaurants'), where('ownerId', '==', ownerId), limit(10));
    const snap = await getDocs(q);
    const now = Date.now();
    const list: Restaurant[] = snap.docs.map((d) => {
      const shop: Restaurant = {
        id: d.id,
        ...(d.data() as Omit<Restaurant, 'id'>),
      };
      restaurantCache.set(shop.id, { data: shop, fetchedAt: now });
      return shop;
    });
    return list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getRestaurantById(restaurantId: string): Promise<Restaurant | null> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId)) {
    return null;
  }
  const path = `restaurants/${restaurantId}`;
  try {
    const snap = await getDoc(doc(db, 'restaurants', restaurantId));
    if (!snap.exists()) {
      restaurantCache.delete(restaurantId);
      return null;
    }
    const shop: Restaurant = {
      id: snap.id,
      ...(snap.data() as Omit<Restaurant, 'id'>),
    };
    restaurantCache.set(shop.id, { data: shop, fetchedAt: Date.now() });
    return shop;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToRestaurant(
  restaurantId: string,
  onChange: (restaurant: Restaurant | null) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId)) {
    onChange(null);
    return () => {};
  }
  const ref = doc(db, 'restaurants', restaurantId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        restaurantCache.delete(restaurantId);
        onChange(null);
        return;
      }
      const shop: Restaurant = {
        id: snap.id,
        ...(snap.data() as Omit<Restaurant, 'id'>),
      };
      restaurantCache.set(shop.id, { data: shop, fetchedAt: Date.now() });
      onChange(shop);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export interface CreateRestaurantInput {
  ownerId: string;
  name: string;
  tagline: string;
  cuisine: string;
  city: string;
  currency: CurrencyCode;
  coverImage: string;
  seedStarterData?: boolean;
}

export async function createRestaurant(input: CreateRestaurantInput): Promise<Restaurant> {
  const restaurantId = generateSafeId('shop');
  const path = `restaurants/${restaurantId}`;
  const payload = {
    ownerId: input.ownerId,
    name: clampString(input.name, BLUEPRINT_LIMITS.SHOP_NAME_MAX) || 'My Restaurant',
    tagline: clampString(input.tagline, BLUEPRINT_LIMITS.TAGLINE_MAX),
    cuisine: clampString(input.cuisine, BLUEPRINT_LIMITS.CUISINE_MAX) || 'Restaurant',
    city: clampString(input.city, BLUEPRINT_LIMITS.CITY_MAX),
    currency: input.currency,
    coverImage: clampString(input.coverImage, BLUEPRINT_LIMITS.IMAGE_URL_MAX),
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'restaurants', restaurantId), payload);
    if (input.seedStarterData) {
      await seedSampleMenuItems(restaurantId, input.ownerId);
      await seedSampleTables(restaurantId, input.ownerId);
    }
    const created = await getDoc(doc(db, 'restaurants', restaurantId));
    const createdShop: Restaurant = {
      id: restaurantId,
      ...(created.data() as Omit<Restaurant, 'id'>),
    };
    restaurantCache.set(restaurantId, { data: createdShop, fetchedAt: Date.now() });
    return createdShop;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRestaurantDetails(
  restaurantId: string,
  updates: {
    name: string;
    tagline: string;
    cuisine: string;
    city: string;
    currency: CurrencyCode;
    coverImage: string;
    isActive: boolean;
  }
): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      name: clampString(updates.name, BLUEPRINT_LIMITS.SHOP_NAME_MAX) || 'Restaurant',
      tagline: clampString(updates.tagline, BLUEPRINT_LIMITS.TAGLINE_MAX),
      cuisine: clampString(updates.cuisine, BLUEPRINT_LIMITS.CUISINE_MAX) || 'Restaurant',
      city: clampString(updates.city, BLUEPRINT_LIMITS.CITY_MAX),
      currency: updates.currency,
      coverImage: clampString(updates.coverImage, BLUEPRINT_LIMITS.IMAGE_URL_MAX),
      isActive: Boolean(updates.isActive),
      updatedAt: serverTimestamp(),
    });
    restaurantCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleRestaurantActive(restaurantId: string, isActive: boolean): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      isActive: Boolean(isActive),
      updatedAt: serverTimestamp(),
    });
    restaurantCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- 3. Menu Items ---

export async function fetchPublicMenuItems(restaurantId: string): Promise<MenuItem[]> {
  const path = `restaurants/${restaurantId}/menuItems`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'menuItems'),
      where('restaurantId', '==', restaurantId),
      limit(100)
    );
    const snap = await getDocs(q);
    const sorted = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MenuItem, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    menuItemsCache.set(restaurantId, { data: sorted, fetchedAt: Date.now() });
    return sorted;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOwnerMenuItems(restaurantId: string, ownerId: string): Promise<MenuItem[]> {
  const path = `restaurants/${restaurantId}/menuItems`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'menuItems'),
      where('ownerId', '==', ownerId),
      limit(100)
    );
    const snap = await getDocs(q);
    const sorted = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MenuItem, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    menuItemsCache.set(restaurantId, { data: sorted, fetchedAt: Date.now() });
    return sorted;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface MenuItemFormInput {
  name: string;
  nameEn: string;
  description: string;
  category: string;
  price: number;
  imageUrl: string;
  isAvailable: boolean;
  isPopular: boolean;
  sortOrder: number;
}

export async function createMenuItem(
  restaurantId: string,
  ownerId: string,
  input: MenuItemFormInput
): Promise<MenuItem> {
  const itemId = generateSafeId('item');
  const path = `restaurants/${restaurantId}/menuItems/${itemId}`;
  const safePrice = Math.max(0, Math.min(BLUEPRINT_LIMITS.PRICE_MAX, Number(input.price) || 0));
  const safeSort = Math.max(0, Math.min(BLUEPRINT_LIMITS.SORT_ORDER_MAX, Math.round(Number(input.sortOrder) || 0)));

  const payload = {
    restaurantId,
    ownerId,
    name: clampString(input.name, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Dish',
    nameEn: clampString(input.nameEn, BLUEPRINT_LIMITS.ITEM_NAME_MAX),
    description: clampString(input.description, BLUEPRINT_LIMITS.ITEM_DESC_MAX),
    category: clampString(input.category, BLUEPRINT_LIMITS.CATEGORY_MAX) || 'Main',
    price: safePrice,
    imageUrl: clampString(input.imageUrl, BLUEPRINT_LIMITS.IMAGE_URL_MAX),
    isAvailable: Boolean(input.isAvailable),
    isPopular: Boolean(input.isPopular),
    sortOrder: safeSort,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'restaurants', restaurantId, 'menuItems', itemId), payload);
    menuItemsCache.delete(restaurantId);
    return {
      id: itemId,
      restaurantId,
      ownerId,
      name: payload.name,
      nameEn: payload.nameEn,
      description: payload.description,
      category: payload.category,
      price: payload.price,
      imageUrl: payload.imageUrl,
      isAvailable: payload.isAvailable,
      isPopular: payload.isPopular,
      sortOrder: payload.sortOrder,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMenuItem(
  restaurantId: string,
  itemId: string,
  input: MenuItemFormInput
): Promise<void> {
  const path = `restaurants/${restaurantId}/menuItems/${itemId}`;
  const safePrice = Math.max(0, Math.min(BLUEPRINT_LIMITS.PRICE_MAX, Number(input.price) || 0));
  const safeSort = Math.max(0, Math.min(BLUEPRINT_LIMITS.SORT_ORDER_MAX, Math.round(Number(input.sortOrder) || 0)));
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'menuItems', itemId), {
      name: clampString(input.name, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Dish',
      nameEn: clampString(input.nameEn, BLUEPRINT_LIMITS.ITEM_NAME_MAX),
      description: clampString(input.description, BLUEPRINT_LIMITS.ITEM_DESC_MAX),
      category: clampString(input.category, BLUEPRINT_LIMITS.CATEGORY_MAX) || 'Main',
      price: safePrice,
      imageUrl: clampString(input.imageUrl, BLUEPRINT_LIMITS.IMAGE_URL_MAX),
      isAvailable: Boolean(input.isAvailable),
      isPopular: Boolean(input.isPopular),
      sortOrder: safeSort,
      updatedAt: serverTimestamp(),
    });
    menuItemsCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMenuItemAvailability(
  restaurantId: string,
  itemId: string,
  isAvailable: boolean
): Promise<void> {
  const path = `restaurants/${restaurantId}/menuItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'menuItems', itemId), {
      isAvailable: Boolean(isAvailable),
      updatedAt: serverTimestamp(),
    });
    menuItemsCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMenuItem(restaurantId: string, itemId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/menuItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'menuItems', itemId));
    menuItemsCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleMenuItems(restaurantId: string, ownerId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/menuItems`;
  try {
    const batch = writeBatch(db);
    for (const sample of SAMPLE_MENU_ITEMS) {
      const itemId = generateSafeId('item');
      batch.set(doc(db, 'restaurants', restaurantId, 'menuItems', itemId), {
        restaurantId,
        ownerId,
        name: sample.name,
        nameEn: sample.nameEn,
        description: sample.description,
        category: sample.category,
        price: sample.price,
        imageUrl: sample.imageUrl,
        isAvailable: sample.isAvailable,
        isPopular: sample.isPopular,
        sortOrder: sample.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    menuItemsCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- 4. Dining Tables ---

export async function fetchPublicTables(restaurantId: string): Promise<DiningTable[]> {
  const path = `restaurants/${restaurantId}/tables`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'tables'),
      where('restaurantId', '==', restaurantId),
      limit(50)
    );
    const snap = await getDocs(q);
    const active = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DiningTable, 'id'>) }))
      .filter((t) => t.isActive)
      .sort((a, b) => a.code.localeCompare(b.code));
    publicTablesCache.set(restaurantId, { data: active, fetchedAt: Date.now() });
    return active;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOwnerTables(restaurantId: string, ownerId: string): Promise<DiningTable[]> {
  const path = `restaurants/${restaurantId}/tables`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'tables'),
      where('ownerId', '==', ownerId),
      limit(50)
    );
    const snap = await getDocs(q);
    const all = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DiningTable, 'id'>) }))
      .sort((a, b) => a.code.localeCompare(b.code));
    ownerTablesCache.set(restaurantId, { data: all, fetchedAt: Date.now() });
    return all;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createDiningTable(
  restaurantId: string,
  ownerId: string,
  input: { code: string; label: string; seats: number; zone: string }
): Promise<DiningTable> {
  const tableId = generateSafeId('tbl');
  const path = `restaurants/${restaurantId}/tables/${tableId}`;
  const code = sanitizeCode(input.code, 'T-01');
  const label = clampString(input.label, BLUEPRINT_LIMITS.TABLE_LABEL_MAX) || code;
  const seats = Math.max(
    BLUEPRINT_LIMITS.TABLE_SEATS_MIN,
    Math.min(BLUEPRINT_LIMITS.TABLE_SEATS_MAX, Math.round(Number(input.seats) || 4))
  );
  const zone = clampString(input.zone, BLUEPRINT_LIMITS.TABLE_ZONE_MAX);

  try {
    await setDoc(doc(db, 'restaurants', restaurantId, 'tables', tableId), {
      restaurantId,
      ownerId,
      code,
      label,
      seats,
      zone,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    ownerTablesCache.delete(restaurantId);
    publicTablesCache.delete(restaurantId);
    return {
      id: tableId,
      restaurantId,
      ownerId,
      code,
      label,
      seats,
      zone,
      isActive: true,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDiningTable(
  restaurantId: string,
  tableId: string,
  input: { code: string; label: string; seats: number; zone: string; isActive?: boolean }
): Promise<{ code: string; label: string; seats: number; zone: string; isActive: boolean }> {
  const path = `restaurants/${restaurantId}/tables/${tableId}`;
  const code = sanitizeCode(input.code, 'T-01');
  const label = clampString(input.label, BLUEPRINT_LIMITS.TABLE_LABEL_MAX) || code;
  const seats = Math.max(
    BLUEPRINT_LIMITS.TABLE_SEATS_MIN,
    Math.min(BLUEPRINT_LIMITS.TABLE_SEATS_MAX, Math.round(Number(input.seats) || 4))
  );
  const zone = clampString(input.zone, BLUEPRINT_LIMITS.TABLE_ZONE_MAX);
  const isActive = input.isActive !== undefined ? Boolean(input.isActive) : true;

  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'tables', tableId), {
      code,
      label,
      seats,
      zone,
      isActive,
      updatedAt: serverTimestamp(),
    });
    ownerTablesCache.delete(restaurantId);
    publicTablesCache.delete(restaurantId);
    return { code, label, seats, zone, isActive };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDiningTable(restaurantId: string, tableId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/tables/${tableId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'tables', tableId));
    ownerTablesCache.delete(restaurantId);
    publicTablesCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleTables(restaurantId: string, ownerId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/tables`;
  try {
    const batch = writeBatch(db);
    for (const t of SAMPLE_TABLES) {
      const tableId = generateSafeId('tbl');
      batch.set(doc(db, 'restaurants', restaurantId, 'tables', tableId), {
        restaurantId,
        ownerId,
        code: t.code,
        label: t.label,
        seats: t.seats,
        zone: t.zone,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    ownerTablesCache.delete(restaurantId);
    publicTablesCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- 5. Guest QR Orders (Accountless Create & Live Receipt Tracking; Owner Live Board) ---

export async function placeGuestOrder(input: {
  restaurantId: string;
  tableCode: string;
  guestLabel: string;
  note: string;
  currency: CurrencyCode;
  items: OrderItem[];
}): Promise<{ id: string; orderNumber: string }> {
  const orderId = generateSafeId('ord');
  const orderNumber = generateOrderNumber();
  const path = `restaurants/${input.restaurantId}/orders/${orderId}`;

  const sanitizedItems: OrderItem[] = input.items.slice(0, BLUEPRINT_LIMITS.ORDER_ITEMS_MAX).map((item) => ({
    itemId: sanitizeCode(item.itemId, 'item-0', BLUEPRINT_LIMITS.ID_MAX),
    name: clampString(item.name, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Dish',
    price: Math.max(0, Math.min(BLUEPRINT_LIMITS.PRICE_MAX, Number(item.price) || 0)),
    quantity: Math.max(1, Math.min(BLUEPRINT_LIMITS.ITEM_QTY_MAX, Math.round(Number(item.quantity) || 1))),
    note: clampString(item.note, BLUEPRINT_LIMITS.ITEM_NOTE_MAX),
  }));

  if (sanitizedItems.length === 0) {
    throw new Error('Order must contain at least one item.');
  }

  const totalAmount = Math.min(
    BLUEPRINT_LIMITS.TOTAL_AMOUNT_MAX,
    sanitizedItems.reduce((sum, i) => sum + i.price * i.quantity, 0)
  );

  const payload = {
    restaurantId: input.restaurantId,
    orderNumber,
    tableCode: sanitizeCode(input.tableCode, 'COUNTER'),
    guestLabel: clampString(input.guestLabel, BLUEPRINT_LIMITS.GUEST_LABEL_MAX),
    note: clampString(input.note, BLUEPRINT_LIMITS.ORDER_NOTE_MAX),
    items: sanitizedItems,
    totalAmount,
    currency: input.currency,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'restaurants', input.restaurantId, 'orders', orderId), payload);
    batch.set(doc(db, 'restaurants', input.restaurantId, 'customerHistory', orderId), payload);
    await batch.commit();
    return { id: orderId, orderNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToGuestOrder(
  restaurantId: string,
  orderId: string,
  onData: (order: Order | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  return onSnapshot(
    doc(db, 'restaurants', restaurantId, 'orders', orderId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({ id: snap.id, ...(snap.data() as Omit<Order, 'id'>) });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeToCustomerHistory(
  restaurantId: string,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `restaurants/${restaurantId}/customerHistory`;
  const q = query(
    collection(db, 'restaurants', restaurantId, 'customerHistory'),
    where('restaurantId', '==', restaurantId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeToOwnerOrders(
  restaurantId: string,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `restaurants/${restaurantId}/orders`;
  const q = query(
    collection(db, 'restaurants', restaurantId, 'orders'),
    where('restaurantId', '==', restaurantId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function updateOrderStatus(
  restaurantId: string,
  orderId: string,
  nextStatus: OrderStatus
): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  try {
    const ownerOrderRef = doc(db, 'restaurants', restaurantId, 'orders', orderId);
    const customerHistoryRef = doc(db, 'restaurants', restaurantId, 'customerHistory', orderId);

    const customerSnap = await getDoc(customerHistoryRef);
    const batch = writeBatch(db);
    batch.update(ownerOrderRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    if (customerSnap.exists()) {
      batch.update(customerHistoryRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Deletes from Owner History ONLY (does not affect Customer History)
export async function deleteOrder(restaurantId: string, orderId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteOrderHistoryBatch(
  restaurantId: string,
  orderIds: string[]
): Promise<void> {
  if (orderIds.length === 0) return;
  const path = `restaurants/${restaurantId}/orders`;
  try {
    const batch = writeBatch(db);
    for (const orderId of orderIds.slice(0, 50)) {
      batch.delete(doc(db, 'restaurants', restaurantId, 'orders', orderId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Deletes from Customer History ONLY (Owner History in /orders stays 100% preserved)
export async function deleteCustomerHistoryOrder(
  restaurantId: string,
  orderId: string
): Promise<void> {
  const path = `restaurants/${restaurantId}/customerHistory/${orderId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'customerHistory', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearCustomerHistoryBatch(
  restaurantId: string,
  orderIds: string[]
): Promise<void> {
  if (orderIds.length === 0) return;
  const path = `restaurants/${restaurantId}/customerHistory`;
  try {
    const batch = writeBatch(db);
    for (const orderId of orderIds.slice(0, 50)) {
      batch.delete(doc(db, 'restaurants', restaurantId, 'customerHistory', orderId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- 6. Table Service Requests (Uses deployed orders + customerHistory rules with SRV- prefix) ---

const VALID_SERVICE_TYPES: ReadonlySet<ServiceType> = new Set([
  'call_staff',
  'request_bill',
  'water_tissue',
  'clean_table',
  'custom',
]);

export function isServiceCallOrder(order: Pick<Order, 'orderNumber'>): boolean {
  return typeof order.orderNumber === 'string' && order.orderNumber.startsWith('SRV-');
}

export function orderToServiceRequest(order: Order): ServiceRequest {
  const serviceType: ServiceType = VALID_SERVICE_TYPES.has(order.guestLabel as ServiceType)
    ? (order.guestLabel as ServiceType)
    : 'call_staff';

  const status: ServiceRequestStatus =
    order.status === 'pending'
      ? 'pending'
      : order.status === 'preparing'
        ? 'acknowledged'
        : 'completed';

  return {
    id: order.id,
    restaurantId: order.restaurantId,
    tableCode: order.tableCode,
    serviceType,
    note: order.note || '',
    status,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export async function createServiceRequest(input: {
  restaurantId: string;
  tableCode: string;
  serviceType: ServiceType;
  note: string;
  currency: CurrencyCode;
}): Promise<{ id: string }> {
  const requestId = generateSafeId('srv');
  const serviceNumber = `SRV-${Math.floor(1000 + Math.random() * 9000)}`;
  const path = `restaurants/${input.restaurantId}/orders/${requestId}`;
  const cleanNote = clampString(input.note, BLUEPRINT_LIMITS.SERVICE_NOTE_MAX);

  const payload = {
    restaurantId: input.restaurantId,
    orderNumber: serviceNumber,
    tableCode: sanitizeCode(input.tableCode, 'COUNTER'),
    guestLabel: input.serviceType,
    note: cleanNote,
    items: [
      {
        itemId: 'srv-call',
        name: input.serviceType,
        price: 0,
        quantity: 1,
        note: '',
      },
    ],
    totalAmount: 0,
    currency: input.currency,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'restaurants', input.restaurantId, 'orders', requestId), payload);
    batch.set(doc(db, 'restaurants', input.restaurantId, 'customerHistory', requestId), payload);
    await batch.commit();
    return { id: requestId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateServiceRequestStatus(
  restaurantId: string,
  requestId: string,
  nextStatus: Exclude<ServiceRequestStatus, 'pending'>
): Promise<void> {
  if (nextStatus === 'acknowledged') {
    await updateOrderStatus(restaurantId, requestId, 'preparing');
    return;
  }

  // Transition to 'cancelled' first (permitted from both 'pending' and 'preparing'),
  // then clean up the finished service-call record from both collections so order lists stay clean.
  await updateOrderStatus(restaurantId, requestId, 'cancelled');
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'restaurants', restaurantId, 'orders', requestId));
    batch.delete(doc(db, 'restaurants', restaurantId, 'customerHistory', requestId));
    await batch.commit();
  } catch {
    // Already transitioned to completed ('cancelled'), so any transient delete error is harmless.
  }
}

