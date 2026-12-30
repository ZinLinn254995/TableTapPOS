import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  CURRENT_POLICY_VERSION,
  DEFAULT_PAYMENT_CHANNELS,
  DEFAULT_PLATFORM_PLANS,
  GALLERY_REF_PREFIX,
  getAllowedShopIdsByPlan,
  IMAGE_PRESETS,
  hasValidPromoPrice,
  isAdminEmail,
  isOnlineDeliveryOrder,
  isOrderLinkExpired,
  PLATFORM_CONFIG_SHOP_ID,
  PLATFORM_PLAN_DOC_ID,
  resolveEffectivePlanKey,
  SAMPLE_MENU_ITEMS,
  SAMPLE_TABLES,
  type ActivityBucket,
  type AdminDeleteAccountResult,
  type AdminGrantRecord,
  type AdminPlatformTotals,
  type AdminShopStats,
  type AdminUserMetrics,
  type AdminUserSummary,
  type UserSetupStatus,
  normalizeMenuDefaultTheme,
  normalizeMenuDesignId,
  normalizePreviewCardLang,
  type PreviewCardLang,
  type CurrencyCode,
  type MenuDefaultTheme,
  type MenuDesignId,
  type DeliveryRider,
  type DiningTable,
  type Expense,
  type ExpenseCategory,
  type GalleryImage,
  type MenuItem,
  type Order,
  type OrderItem,
  type OrderLink,
  type OrderStatus,
  type PlanConfig,
  type PlanKey,
  type PlatformPaymentChannels,
  type PaymentChannelConfig,
  type PlatformPlansConfig,
  type PolicyAcceptanceSource,
  type PolicyConsentId,
  type PolicyLanguage,
  type Restaurant,
  type ServiceRequest,
  type ServiceRequestStatus,
  type ServiceType,
  type SupportChatAdminParticipant,
  type SupportChatEventType,
  type SupportChatHistoryEvent,
  type SupportChatMessage,
  type SupportChatPriority,
  type SupportChatRoomMeta,
  type SupportChatRoomSummary,
  type SupportChatSenderRole,
  type SupportChatStatus,
  type UserAccountStatus,
  type UserPolicyAgreement,
  type UserSubscription,
} from '../types';

export function isSystemShopId(restaurantId: string): boolean {
  return restaurantId === PLATFORM_CONFIG_SHOP_ID || restaurantId.startsWith('sys-');
}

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

const SAFE_ORDER_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function getSecureRandomIndex(max: number): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    let value = 0;
    do {
      crypto.getRandomValues(buf);
      value = buf[0];
    } while (value >= limit);
    return value % max;
  }
  return Math.floor(Math.random() * max);
}

function generateOrderNumber(prefix: 'ORD' | 'SRV' | 'GAL' = 'ORD'): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += SAFE_ORDER_ALPHABET[getSecureRandomIndex(SAFE_ORDER_ALPHABET.length)];
  }
  return `${prefix}-${yy}${mm}${dd}-${suffix}`.slice(0, BLUEPRINT_LIMITS.ORDER_NUMBER_MAX);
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
          lastActiveAt: serverTimestamp(),
        });
      } catch {
        // Fallback for older deployed Firestore rules that do not include lastActiveAt yet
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
    }
  })().finally(() => {
    pendingOwnerProfiles.delete(user.uid);
  });

  pendingOwnerProfiles.set(user.uid, task);
  return task;
}

const OWNER_ACTIVITY_PING_PREFIX = 'sarpwe_act_ping_';
const OWNER_ACTIVITY_THROTTLE_MS = 15 * 60 * 1000;
const pendingActivityPings = new Map<string, Promise<void>>();

/**
 * Lightweight, throttled owner presence heartbeat (writes at most once per 15 minutes).
 * Silently skips if Firestore rules haven't been updated yet or the user is offline.
 */
export function recordOwnerActivity(user: User, force: boolean = false): Promise<void> {
  if (!user.uid || !user.emailVerified) {
    return Promise.resolve();
  }
  const existingPromise = pendingActivityPings.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const now = Date.now();
  const storageKey = `${OWNER_ACTIVITY_PING_PREFIX}${user.uid}`;
  if (!force) {
    try {
      const lastRaw = localStorage.getItem(storageKey);
      const lastMs = lastRaw ? Number(lastRaw) : 0;
      if (Number.isFinite(lastMs) && lastMs > 0 && now - lastMs < OWNER_ACTIVITY_THROTTLE_MS) {
        return Promise.resolve();
      }
    } catch {
      // Ignore storage access errors
    }
  }

  const task = (async () => {
    try {
      await ensureOwnerProfile(user);
      const ref = doc(db, 'owners', user.uid);
      await updateDoc(ref, {
        lastActiveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        localStorage.setItem(storageKey, String(Date.now()));
      } catch {
        // Ignore storage quota errors
      }
    } catch {
      // Non-blocking: falls back smoothly if rules aren't deployed yet or offline
    }
  })().finally(() => {
    pendingActivityPings.delete(user.uid);
  });

  pendingActivityPings.set(user.uid, task);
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
const menuDesignCache = new Map<string, CacheEntry<MenuDesignId>>();
const menuThemeCache = new Map<string, CacheEntry<MenuDefaultTheme>>();
const ownerEffectivePlanCache = new Map<
  string,
  CacheEntry<{
    plan: PlanConfig;
    planKey: PlanKey;
    isLifetimePro: boolean;
    isShopAllowedByPlan: boolean;
  }>
>();

export function getCachedOwnerEffectivePlan(
  ownerId: string,
  restaurantId?: string
): {
  plan: PlanConfig;
  planKey: PlanKey;
  isLifetimePro: boolean;
  isShopAllowedByPlan: boolean;
  isFresh: boolean;
} | null {
  if (!ownerId) return null;
  const key = `${ownerId}:${restaurantId || ''}`;
  const entry = ownerEffectivePlanCache.get(key);
  if (!entry) return null;
  return {
    ...entry.data,
    isFresh: Date.now() - entry.fetchedAt < SHOP_CACHE_FRESH_MS,
  };
}

export function getCachedShopBundle(restaurantId: string): {
  restaurant: Restaurant | null;
  menuItems: MenuItem[] | null;
  tables: DiningTable[] | null;
  menuDesign: MenuDesignId | null;
  menuDefaultTheme: MenuDefaultTheme | null;
  isFresh: boolean;
} {
  const now = Date.now();
  const rEntry = restaurantCache.get(restaurantId);
  const mEntry = menuItemsCache.get(restaurantId);
  const pubTEntry = publicTablesCache.get(restaurantId);
  const ownTEntry = ownerTablesCache.get(restaurantId);
  const dEntry = menuDesignCache.get(restaurantId);
  const thEntry = menuThemeCache.get(restaurantId);

  const tables = pubTEntry
    ? pubTEntry.data
    : ownTEntry
      ? ownTEntry.data.filter((t) => t.isActive)
      : null;

  const tablesFetchedAt = pubTEntry?.fetchedAt ?? ownTEntry?.fetchedAt ?? 0;

  const isFresh = Boolean(
    rEntry &&
      now - rEntry.fetchedAt < SHOP_CACHE_FRESH_MS &&
      dEntry &&
      now - dEntry.fetchedAt < SHOP_CACHE_FRESH_MS &&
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
    menuDesign: dEntry?.data ?? null,
    menuDefaultTheme: thEntry?.data ?? null,
    isFresh,
  };
}

// --- 2. Restaurants ---

export async function fetchPublicRestaurants(): Promise<Restaurant[]> {
  const path = 'restaurants';
  try {
    const q = query(collection(db, 'restaurants'), where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    const list: Restaurant[] = snap.docs
      .filter((d) => !isSystemShopId(d.id))
      .map((d) => ({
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
    const q = query(collection(db, 'restaurants'), where('ownerId', '==', ownerId), limit(25));
    const snap = await getDocs(q);
    const now = Date.now();
    const list: Restaurant[] = snap.docs
      .filter((d) => !isSystemShopId(d.id))
      .map((d) => {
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
  phone?: string;
  currency: CurrencyCode;
  coverImage: string;
  seedStarterData?: boolean;
}

export async function createRestaurant(input: CreateRestaurantInput): Promise<Restaurant> {
  const restaurantId = generateSafeId('shop');
  const path = `restaurants/${restaurantId}`;
  const cleanPhone = clampString(input.phone ?? '', BLUEPRINT_LIMITS.SHOP_PHONE_MAX);
  const payload = {
    ownerId: input.ownerId,
    name: clampString(input.name, BLUEPRINT_LIMITS.SHOP_NAME_MAX) || 'My Restaurant',
    tagline: clampString(input.tagline, BLUEPRINT_LIMITS.TAGLINE_MAX),
    cuisine: clampString(input.cuisine, BLUEPRINT_LIMITS.CUISINE_MAX) || 'Restaurant',
    city: clampString(input.city, BLUEPRINT_LIMITS.CITY_MAX),
    phone: cleanPhone,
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
    phone?: string;
    currency: CurrencyCode;
    coverImage: string;
    isActive: boolean;
  }
): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    const payload: Record<string, unknown> = {
      name: clampString(updates.name, BLUEPRINT_LIMITS.SHOP_NAME_MAX) || 'Restaurant',
      tagline: clampString(updates.tagline, BLUEPRINT_LIMITS.TAGLINE_MAX),
      cuisine: clampString(updates.cuisine, BLUEPRINT_LIMITS.CUISINE_MAX) || 'Restaurant',
      city: clampString(updates.city, BLUEPRINT_LIMITS.CITY_MAX),
      currency: updates.currency,
      coverImage: clampString(updates.coverImage, BLUEPRINT_LIMITS.IMAGE_URL_MAX),
      isActive: Boolean(updates.isActive),
      updatedAt: serverTimestamp(),
    };
    if (updates.phone !== undefined) {
      payload.phone = clampString(updates.phone, BLUEPRINT_LIMITS.SHOP_PHONE_MAX);
    }
    await updateDoc(doc(db, 'restaurants', restaurantId), payload);
    restaurantCache.delete(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export const QR_CHANNEL_LINK_ID = 'sys-ch-qr';
export const LINK_CHANNEL_LINK_ID = 'sys-ch-link';
export const MENU_DESIGN_LINK_ID = 'sys-menu-design';
export const MENU_THEME_LINK_ID = 'sys-menu-theme';
export const PREVIEW_LANG_LINK_PREFIX = 'sys-pl-';

export function getOrderLinkPreviewLangDocId(linkId: string): string {
  return `${PREVIEW_LANG_LINK_PREFIX}${linkId}`;
}

export function isOrderingChannelDocId(docId: string): boolean {
  return docId === QR_CHANNEL_LINK_ID || docId === LINK_CHANNEL_LINK_ID;
}

export function isSystemOrderLinkDocId(docId: string): boolean {
  return (
    isOrderingChannelDocId(docId) ||
    docId === MENU_DESIGN_LINK_ID ||
    docId === MENU_THEME_LINK_ID ||
    docId.startsWith(PREVIEW_LANG_LINK_PREFIX)
  );
}

export async function fetchRestaurantMenuDesign(restaurantId: string): Promise<MenuDesignId> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId)) {
    return 'classic';
  }
  try {
    const snap = await getDoc(
      doc(db, 'restaurants', restaurantId, 'orderLinks', MENU_DESIGN_LINK_ID)
    );
    const designId = snap.exists() ? normalizeMenuDesignId(snap.data()?.label) : 'classic';
    menuDesignCache.set(restaurantId, { data: designId, fetchedAt: Date.now() });
    return designId;
  } catch {
    return menuDesignCache.get(restaurantId)?.data ?? 'classic';
  }
}

export function subscribeToRestaurantMenuDesign(
  restaurantId: string,
  onData: (designId: MenuDesignId) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId)) {
    return () => undefined;
  }
  return onSnapshot(
    doc(db, 'restaurants', restaurantId, 'orderLinks', MENU_DESIGN_LINK_ID),
    (snap) => {
      const designId = snap.exists() ? normalizeMenuDesignId(snap.data()?.label) : 'classic';
      menuDesignCache.set(restaurantId, { data: designId, fetchedAt: Date.now() });
      onData(designId);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveRestaurantMenuDesign(
  restaurantId: string,
  ownerId: string,
  designId: MenuDesignId
): Promise<MenuDesignId> {
  const safeDesign = normalizeMenuDesignId(designId);
  const path = `restaurants/${restaurantId}/orderLinks/${MENU_DESIGN_LINK_ID}`;
  const ref = doc(db, 'restaurants', restaurantId, 'orderLinks', MENU_DESIGN_LINK_ID);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        label: safeDesign,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        restaurantId,
        ownerId,
        code: 'MENU-UI',
        label: safeDesign,
        isActive: true,
        expiresAtMs: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    menuDesignCache.set(restaurantId, { data: safeDesign, fetchedAt: Date.now() });
    return safeDesign;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchRestaurantMenuTheme(restaurantId: string): Promise<MenuDefaultTheme> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId)) {
    return 'light';
  }
  try {
    const snap = await getDoc(
      doc(db, 'restaurants', restaurantId, 'orderLinks', MENU_THEME_LINK_ID)
    );
    const defaultTheme = snap.exists() ? normalizeMenuDefaultTheme(snap.data()?.label) : 'light';
    menuThemeCache.set(restaurantId, { data: defaultTheme, fetchedAt: Date.now() });
    return defaultTheme;
  } catch {
    return menuThemeCache.get(restaurantId)?.data ?? 'light';
  }
}

export function subscribeToRestaurantMenuTheme(
  restaurantId: string,
  onData: (theme: MenuDefaultTheme) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId)) {
    return () => undefined;
  }
  return onSnapshot(
    doc(db, 'restaurants', restaurantId, 'orderLinks', MENU_THEME_LINK_ID),
    (snap) => {
      const defaultTheme = snap.exists() ? normalizeMenuDefaultTheme(snap.data()?.label) : 'light';
      menuThemeCache.set(restaurantId, { data: defaultTheme, fetchedAt: Date.now() });
      onData(defaultTheme);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveRestaurantMenuTheme(
  restaurantId: string,
  ownerId: string,
  theme: MenuDefaultTheme
): Promise<MenuDefaultTheme> {
  const safeTheme = normalizeMenuDefaultTheme(theme);
  const path = `restaurants/${restaurantId}/orderLinks/${MENU_THEME_LINK_ID}`;
  const ref = doc(db, 'restaurants', restaurantId, 'orderLinks', MENU_THEME_LINK_ID);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        label: safeTheme,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        restaurantId,
        ownerId,
        code: 'MENU-THEME',
        label: safeTheme,
        isActive: true,
        expiresAtMs: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return safeTheme;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToRestaurantOrderingChannels(
  restaurantId: string,
  onData: (channels: { qrOrderingEnabled: boolean; linkOrderingEnabled: boolean }) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId)) {
    return () => undefined;
  }
  let qrState = true;
  let linkState = true;
  const emit = () => {
    onData({ qrOrderingEnabled: qrState, linkOrderingEnabled: linkState });
  };

  const unsubQr = onSnapshot(
    doc(db, 'restaurants', restaurantId, 'orderLinks', QR_CHANNEL_LINK_ID),
    (snap) => {
      qrState = snap.exists() ? snap.data()?.isActive !== false : true;
      emit();
    },
    (err) => {
      if (onError) onError(err);
    }
  );

  const unsubLink = onSnapshot(
    doc(db, 'restaurants', restaurantId, 'orderLinks', LINK_CHANNEL_LINK_ID),
    (snap) => {
      linkState = snap.exists() ? snap.data()?.isActive !== false : true;
      emit();
    },
    (err) => {
      if (onError) onError(err);
    }
  );

  return () => {
    unsubQr();
    unsubLink();
  };
}

async function upsertOrderingChannelDoc(
  restaurantId: string,
  ownerId: string,
  channel: 'qr' | 'link',
  enabled: boolean
): Promise<void> {
  const linkId = channel === 'qr' ? QR_CHANNEL_LINK_ID : LINK_CHANNEL_LINK_ID;
  const ref = doc(db, 'restaurants', restaurantId, 'orderLinks', linkId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    if (snap.data()?.isActive === enabled) return;
    await updateDoc(ref, {
      isActive: enabled,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      restaurantId,
      ownerId,
      code: channel === 'qr' ? 'CH-QR' : 'CH-LINK',
      label: channel === 'qr' ? 'QR Table Ordering' : 'Link Online Ordering',
      isActive: enabled,
      expiresAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function updateRestaurantOrderingStatus(
  restaurantId: string,
  ownerId: string,
  channels: {
    qrOrderingEnabled: boolean;
    linkOrderingEnabled: boolean;
  }
): Promise<{
  isActive: boolean;
  qrOrderingEnabled: boolean;
  linkOrderingEnabled: boolean;
}> {
  const path = `restaurants/${restaurantId}`;
  const qrOrderingEnabled = Boolean(channels.qrOrderingEnabled);
  const linkOrderingEnabled = Boolean(channels.linkOrderingEnabled);
  const isActive = qrOrderingEnabled || linkOrderingEnabled;
  try {
    await Promise.all([
      upsertOrderingChannelDoc(restaurantId, ownerId, 'qr', qrOrderingEnabled),
      upsertOrderingChannelDoc(restaurantId, ownerId, 'link', linkOrderingEnabled),
    ]);
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
    restaurantCache.delete(restaurantId);
    return { isActive, qrOrderingEnabled, linkOrderingEnabled };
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

async function deleteCollectionInBatches(
  docs: Array<{ ref: ReturnType<typeof doc> }>
): Promise<void> {
  const BATCH_SIZE = 50;
  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const chunk = docs.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    for (const d of chunk) {
      batch.delete(d.ref);
    }
    await batch.commit();
  }
}

export async function deleteRestaurantCompletely(
  restaurantId: string,
  ownerId: string
): Promise<void> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId) || isSystemShopId(restaurantId)) {
    throw new Error('This restaurant record cannot be deleted.');
  }
  const path = `restaurants/${restaurantId}`;

  try {
    // 1. Delete Menu Items subcollection in bounded chunks
    while (true) {
      const menuSnap = await getDocs(
        query(
          collection(db, 'restaurants', restaurantId, 'menuItems'),
          where('ownerId', '==', ownerId),
          limit(100)
        )
      );
      if (menuSnap.empty) break;
      await deleteCollectionInBatches(menuSnap.docs);
    }

    // 2. Delete Dining Tables subcollection in bounded chunks
    while (true) {
      const tablesSnap = await getDocs(
        query(
          collection(db, 'restaurants', restaurantId, 'tables'),
          where('ownerId', '==', ownerId),
          limit(100)
        )
      );
      if (tablesSnap.empty) break;
      await deleteCollectionInBatches(tablesSnap.docs);
    }

    // 2b. Delete Online Order Links subcollection in bounded chunks
    try {
      while (true) {
        const linksSnap = await getDocs(
          query(
            collection(db, 'restaurants', restaurantId, 'orderLinks'),
            where('ownerId', '==', ownerId),
            limit(100)
          )
        );
        if (linksSnap.empty) break;
        await deleteCollectionInBatches(linksSnap.docs);
      }
    } catch {
      // Ignore if unused
    }

    // 2c. Delete Delivery Riders subcollection in bounded chunks
    try {
      while (true) {
        const ridersSnap = await getDocs(
          query(
            collection(db, 'restaurants', restaurantId, 'riders'),
            where('ownerId', '==', ownerId),
            limit(100)
          )
        );
        if (ridersSnap.empty) break;
        await deleteCollectionInBatches(ridersSnap.docs);
      }
    } catch {
      // Ignore if unused
    }

    // 2d. Delete Expenses subcollection in bounded chunks
    try {
      while (true) {
        const expensesSnap = await getDocs(
          query(
            collection(db, 'restaurants', restaurantId, 'expenses'),
            where('ownerId', '==', ownerId),
            limit(100)
          )
        );
        if (expensesSnap.empty) break;
        await deleteCollectionInBatches(expensesSnap.docs);
      }
    } catch {
      // Ignore if unused
    }

    // 3. Delete Customer History subcollection in bounded chunks
    while (true) {
      const historySnap = await getDocs(
        query(
          collection(db, 'restaurants', restaurantId, 'customerHistory'),
          where('restaurantId', '==', restaurantId),
          limit(100)
        )
      );
      if (historySnap.empty) break;
      await deleteCollectionInBatches(historySnap.docs);
    }

    // 4. Delete any legacy Service Requests subcollection docs (safe if empty)
    try {
      while (true) {
        const srvSnap = await getDocs(
          query(
            collection(db, 'restaurants', restaurantId, 'serviceRequests'),
            where('restaurantId', '==', restaurantId),
            limit(100)
          )
        );
        if (srvSnap.empty) break;
        await deleteCollectionInBatches(srvSnap.docs);
      }
    } catch {
      // Ignore if unused
    }

    // 5. Delete Owner Orders (and shop GAL-/SRV-/HID- docs) subcollection:
    // Rules allow deleting orders only when status is 'paid' or 'cancelled'.
    while (true) {
      const ordersSnap = await getDocs(
        query(
          collection(db, 'restaurants', restaurantId, 'orders'),
          where('restaurantId', '==', restaurantId),
          limit(100)
        )
      );
      if (ordersSnap.empty) break;

      await Promise.all(
        ordersSnap.docs.map(async (orderDoc) => {
          const status = (orderDoc.data() as { status?: OrderStatus }).status;
          if (status === 'pending' || status === 'preparing') {
            await updateDoc(orderDoc.ref, {
              status: 'cancelled',
              updatedAt: serverTimestamp(),
            });
          } else if (status === 'ready') {
            await updateDoc(orderDoc.ref, {
              status: 'served',
              updatedAt: serverTimestamp(),
            });
            await updateDoc(orderDoc.ref, {
              status: 'paid',
              updatedAt: serverTimestamp(),
            });
          } else if (status === 'served') {
            await updateDoc(orderDoc.ref, {
              status: 'paid',
              updatedAt: serverTimestamp(),
            });
          }
        })
      );

      await deleteCollectionInBatches(ordersSnap.docs);
    }

    // 6. Delete the parent Restaurant document itself
    await deleteDoc(doc(db, 'restaurants', restaurantId));

    // 7. Clear session & gallery caches for this restaurant
    restaurantCache.delete(restaurantId);
    menuItemsCache.delete(restaurantId);
    ownerTablesCache.delete(restaurantId);
    publicTablesCache.delete(restaurantId);
    const cachePrefix = `${restaurantId}_`;
    for (const key of Array.from(galleryDataUrlCache.keys())) {
      if (key.startsWith(cachePrefix)) {
        galleryDataUrlCache.delete(key);
      }
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const storagePrefix = `${GALLERY_STORAGE_PREFIX}${cachePrefix}`;
        for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
          const storageKey = window.localStorage.key(i);
          if (storageKey && storageKey.startsWith(storagePrefix)) {
            window.localStorage.removeItem(storageKey);
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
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
  promoPrice?: number | null;
  imageUrl: string;
  isAvailable: boolean;
  isPopular: boolean;
  sortOrder: number;
}

function sanitizePromoPrice(rawPromo: number | null | undefined, safePrice: number): number | null {
  if (rawPromo === null || rawPromo === undefined) return null;
  const num = Number(rawPromo);
  if (!Number.isFinite(num) || num < 0 || num >= safePrice) return null;
  return Math.max(0, Math.min(BLUEPRINT_LIMITS.PRICE_MAX, num));
}

export async function createMenuItem(
  restaurantId: string,
  ownerId: string,
  input: MenuItemFormInput
): Promise<MenuItem> {
  const itemId = generateSafeId('item');
  const path = `restaurants/${restaurantId}/menuItems/${itemId}`;
  const safePrice = Math.max(0, Math.min(BLUEPRINT_LIMITS.PRICE_MAX, Number(input.price) || 0));
  const safePromoPrice = sanitizePromoPrice(input.promoPrice, safePrice);
  const safeSort = Math.max(0, Math.min(BLUEPRINT_LIMITS.SORT_ORDER_MAX, Math.round(Number(input.sortOrder) || 0)));

  const payload = {
    restaurantId,
    ownerId,
    name: clampString(input.name, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Dish',
    nameEn: clampString(input.nameEn, BLUEPRINT_LIMITS.ITEM_NAME_MAX),
    description: clampString(input.description, BLUEPRINT_LIMITS.ITEM_DESC_MAX),
    category: clampString(input.category, BLUEPRINT_LIMITS.CATEGORY_MAX) || 'Main',
    price: safePrice,
    promoPrice: safePromoPrice,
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
      promoPrice: payload.promoPrice,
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
  const safePromoPrice = sanitizePromoPrice(input.promoPrice, safePrice);
  const safeSort = Math.max(0, Math.min(BLUEPRINT_LIMITS.SORT_ORDER_MAX, Math.round(Number(input.sortOrder) || 0)));
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'menuItems', itemId), {
      name: clampString(input.name, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Dish',
      nameEn: clampString(input.nameEn, BLUEPRINT_LIMITS.ITEM_NAME_MAX),
      description: clampString(input.description, BLUEPRINT_LIMITS.ITEM_DESC_MAX),
      category: clampString(input.category, BLUEPRINT_LIMITS.CATEGORY_MAX) || 'Main',
      price: safePrice,
      promoPrice: safePromoPrice,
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

export async function seedSampleMenuItems(
  restaurantId: string,
  ownerId: string,
  maxCount?: number
): Promise<void> {
  const path = `restaurants/${restaurantId}/menuItems`;
  const samples =
    typeof maxCount === 'number' && maxCount >= 0
      ? SAMPLE_MENU_ITEMS.slice(0, maxCount)
      : SAMPLE_MENU_ITEMS;
  if (samples.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const sample of samples) {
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
    const all = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DiningTable, 'id'>) }))
      .sort((a, b) => a.code.localeCompare(b.code));
    publicTablesCache.set(restaurantId, { data: all, fetchedAt: Date.now() });
    return all;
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

export async function toggleDiningTableActive(
  restaurantId: string,
  tableId: string,
  isActive: boolean
): Promise<boolean> {
  const path = `restaurants/${restaurantId}/tables/${tableId}`;
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'tables', tableId), {
      isActive: Boolean(isActive),
      updatedAt: serverTimestamp(),
    });
    ownerTablesCache.delete(restaurantId);
    publicTablesCache.delete(restaurantId);
    return Boolean(isActive);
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

export async function seedSampleTables(
  restaurantId: string,
  ownerId: string,
  maxCount?: number
): Promise<void> {
  const path = `restaurants/${restaurantId}/tables`;
  const samples =
    typeof maxCount === 'number' && maxCount >= 0
      ? SAMPLE_TABLES.slice(0, maxCount)
      : SAMPLE_TABLES;
  if (samples.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const t of samples) {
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

// --- 4b. Online Customer Ordering Links ---

function generateOrderLinkCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += SAFE_ORDER_ALPHABET[getSecureRandomIndex(SAFE_ORDER_ALPHABET.length)];
  }
  return `OL-${suffix}`;
}

export async function fetchOwnerOrderLinks(
  restaurantId: string,
  ownerId: string
): Promise<OrderLink[]> {
  const path = `restaurants/${restaurantId}/orderLinks`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'orderLinks'),
      where('ownerId', '==', ownerId),
      limit(100)
    );
    const snap = await getDocs(q);
    const previewLangByLinkId = new Map<string, PreviewCardLang>();
    for (const d of snap.docs) {
      if (d.id.startsWith(PREVIEW_LANG_LINK_PREFIX)) {
        const targetId = d.id.slice(PREVIEW_LANG_LINK_PREFIX.length);
        previewLangByLinkId.set(
          targetId,
          normalizePreviewCardLang(typeof d.data()?.label === 'string' ? d.data().label : 'en')
        );
      }
    }
    return snap.docs
      .filter((d) => !isSystemOrderLinkDocId(d.id))
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<OrderLink, 'id'>),
        previewLang: previewLangByLinkId.get(d.id) ?? 'en',
      }))
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveOrderLinkPreviewLang(
  restaurantId: string,
  ownerId: string,
  linkId: string,
  previewLang: PreviewCardLang
): Promise<PreviewCardLang> {
  const safeLang = normalizePreviewCardLang(previewLang);
  const docId = getOrderLinkPreviewLangDocId(linkId);
  const ref = doc(db, 'restaurants', restaurantId, 'orderLinks', docId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await updateDoc(ref, {
      label: safeLang,
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      restaurantId,
      ownerId,
      code: 'PREV-LANG',
      label: safeLang,
      isActive: true,
      expiresAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return safeLang;
}

export async function getPublicOrderLink(
  restaurantId: string,
  linkId: string
): Promise<OrderLink | null> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId) || !BLUEPRINT_LIMITS.ID_PATTERN.test(linkId)) {
    return null;
  }
  const path = `restaurants/${restaurantId}/orderLinks/${linkId}`;
  try {
    const snap = await getDoc(doc(db, 'restaurants', restaurantId, 'orderLinks', linkId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<OrderLink, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createOrderLink(
  restaurantId: string,
  ownerId: string,
  input: { label: string; expiresAtMs: number; code?: string; previewLang?: PreviewCardLang }
): Promise<OrderLink> {
  const linkId = generateSafeId('olk');
  const path = `restaurants/${restaurantId}/orderLinks/${linkId}`;
  const code = sanitizeCode(input.code || generateOrderLinkCode(), generateOrderLinkCode());
  const label = clampString(input.label, BLUEPRINT_LIMITS.ORDER_LINK_LABEL_MAX);
  const previewLang = normalizePreviewCardLang(input.previewLang);
  const expiresAtMs =
    typeof input.expiresAtMs === 'number' && Number.isFinite(input.expiresAtMs) && input.expiresAtMs > 0
      ? Math.round(input.expiresAtMs)
      : 0;

  try {
    await setDoc(doc(db, 'restaurants', restaurantId, 'orderLinks', linkId), {
      restaurantId,
      ownerId,
      code,
      label,
      isActive: true,
      expiresAtMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (previewLang !== 'en') {
      await saveOrderLinkPreviewLang(restaurantId, ownerId, linkId, previewLang).catch(() => {
        // Non-blocking fallback: URL ?lang= also carries the selected preview language
      });
    }
    return {
      id: linkId,
      restaurantId,
      ownerId,
      code,
      label,
      isActive: true,
      expiresAtMs,
      previewLang,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderLink(
  restaurantId: string,
  linkId: string,
  input: {
    label: string;
    expiresAtMs: number;
    isActive: boolean;
    previewLang?: PreviewCardLang;
    ownerId?: string;
  }
): Promise<{
  label: string;
  expiresAtMs: number;
  isActive: boolean;
  previewLang?: PreviewCardLang;
}> {
  const path = `restaurants/${restaurantId}/orderLinks/${linkId}`;
  const label = clampString(input.label, BLUEPRINT_LIMITS.ORDER_LINK_LABEL_MAX);
  const expiresAtMs =
    typeof input.expiresAtMs === 'number' && Number.isFinite(input.expiresAtMs) && input.expiresAtMs > 0
      ? Math.round(input.expiresAtMs)
      : 0;
  const isActive = Boolean(input.isActive);
  const previewLang =
    input.previewLang !== undefined ? normalizePreviewCardLang(input.previewLang) : undefined;

  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'orderLinks', linkId), {
      label,
      expiresAtMs,
      isActive,
      updatedAt: serverTimestamp(),
    });
    if (previewLang !== undefined && input.ownerId) {
      await saveOrderLinkPreviewLang(restaurantId, input.ownerId, linkId, previewLang).catch(() => {
        // Non-blocking fallback: copied URL ?lang= still carries the selected language
      });
    }
    return { label, expiresAtMs, isActive, previewLang };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleOrderLinkActive(
  restaurantId: string,
  linkId: string,
  isActive: boolean
): Promise<boolean> {
  const path = `restaurants/${restaurantId}/orderLinks/${linkId}`;
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'orderLinks', linkId), {
      isActive: Boolean(isActive),
      updatedAt: serverTimestamp(),
    });
    return Boolean(isActive);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderLink(restaurantId: string, linkId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/orderLinks/${linkId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'orderLinks', linkId));
    await deleteDoc(
      doc(db, 'restaurants', restaurantId, 'orderLinks', getOrderLinkPreviewLangDocId(linkId))
    ).catch(() => {
      // Ignore missing companion doc
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- 5. Guest QR Orders (Accountless Create & Live Receipt Tracking; Owner Live Board) ---

export async function placeGuestOrder(input: {
  restaurantId: string;
  tableCode: string;
  guestLabel: string;
  note: string;
  /** Optional redacted note written to guest-readable customerHistory so phone/GPS PII stays owner-only in orders. */
  customerHistoryNote?: string;
  currency: CurrencyCode;
  items: OrderItem[];
}): Promise<{ id: string; orderNumber: string }> {
  const orderId = generateSafeId('ord');
  const orderNumber = generateOrderNumber();
  const path = `restaurants/${input.restaurantId}/orders/${orderId}`;

  const sanitizedItems: OrderItem[] = input.items.slice(0, BLUEPRINT_LIMITS.ORDER_ITEMS_MAX).map((item) => {
    const safePrice = Math.max(0, Math.min(BLUEPRINT_LIMITS.PRICE_MAX, Number(item.price) || 0));
    const rawOriginal =
      typeof item.originalPrice === 'number' && Number.isFinite(item.originalPrice)
        ? Math.max(0, Math.min(BLUEPRINT_LIMITS.PRICE_MAX, Number(item.originalPrice)))
        : null;
    const sanitized: OrderItem = {
      itemId: sanitizeCode(item.itemId, 'item-0', BLUEPRINT_LIMITS.ID_MAX),
      name: clampString(item.name, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Dish',
      price: safePrice,
      quantity: Math.max(1, Math.min(BLUEPRINT_LIMITS.ITEM_QTY_MAX, Math.round(Number(item.quantity) || 1))),
      note: clampString(item.note, BLUEPRINT_LIMITS.ITEM_NOTE_MAX),
    };
    if (rawOriginal !== null && rawOriginal > safePrice) {
      sanitized.originalPrice = rawOriginal;
    }
    return sanitized;
  });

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

  const historyPayload =
    input.customerHistoryNote !== undefined
      ? {
          ...payload,
          note: clampString(input.customerHistoryNote, BLUEPRINT_LIMITS.ORDER_NOTE_MAX),
        }
      : payload;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'restaurants', input.restaurantId, 'orders', orderId), payload);
    batch.set(doc(db, 'restaurants', input.restaurantId, 'customerHistory', orderId), historyPayload);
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

const restaurantsWithoutCreatedAtIndex = new Set<string>();
const fallbackOrdersCache = new Map<string, { fetchedAtMs: number; orders: Order[] }>();
const analyticsOrdersCache = new Map<
  string,
  { fetchedAtMs: number; foodOrders: Order[]; serviceRequests: ServiceRequest[] }
>();

function isMissingIndexError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  const msg = (error as { message?: unknown }).message;
  return (
    code === 'failed-precondition' ||
    (typeof msg === 'string' && msg.toLowerCase().includes('requires an index'))
  );
}

export function invalidateOrderQueryCaches(restaurantId: string): void {
  fallbackOrdersCache.delete(restaurantId);
  for (const key of Array.from(analyticsOrdersCache.keys())) {
    if (key.startsWith(`${restaurantId}:`)) {
      analyticsOrdersCache.delete(key);
    }
  }
}

export function isHistoryArchiveMarker(order: Pick<Order, 'orderNumber'>): boolean {
  return order.orderNumber === 'HIST-ARC';
}

export interface HistoryArchiveState {
  archivedIds: string[];
  archivedBeforeMs: number | null;
}

const HISTORY_ARCHIVE_STORAGE_PREFIX = 'tabletap_history_archive_v1_';

export function getLocalHistoryArchiveState(restaurantId: string): HistoryArchiveState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${HISTORY_ARCHIVE_STORAGE_PREFIX}${restaurantId}`);
      if (!raw) return { archivedIds: [], archivedBeforeMs: null };
      const parsed = JSON.parse(raw) as { archivedIds?: unknown; archivedBeforeMs?: unknown };
      const archivedIds = Array.isArray(parsed.archivedIds)
        ? parsed.archivedIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
        : [];
      const archivedBeforeMs =
        typeof parsed.archivedBeforeMs === 'number' && Number.isFinite(parsed.archivedBeforeMs)
          ? parsed.archivedBeforeMs
          : null;
      return { archivedIds: Array.from(new Set(archivedIds)), archivedBeforeMs };
    }
  } catch {
    // Ignore storage read errors
  }
  return { archivedIds: [], archivedBeforeMs: null };
}

function saveLocalHistoryArchiveState(restaurantId: string, state: HistoryArchiveState): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        `${HISTORY_ARCHIVE_STORAGE_PREFIX}${restaurantId}`,
        JSON.stringify({
          archivedIds: Array.from(new Set(state.archivedIds)).slice(-400),
          archivedBeforeMs: state.archivedBeforeMs,
        })
      );
    }
  } catch {
    // Ignore storage write errors
  }
}

export function mergeHistoryArchiveState(
  restaurantId: string,
  markerOrders: ReadonlyArray<Pick<Order, 'id' | 'orderNumber' | 'note' | 'createdAt'>>
): { archivedIdSet: Set<string>; archivedBeforeMs: number | null; markerIds: string[] } {
  const local = getLocalHistoryArchiveState(restaurantId);
  const archivedIdSet = new Set<string>(local.archivedIds);
  let archivedBeforeMs = local.archivedBeforeMs;
  const markerIds: string[] = [];

  for (const m of markerOrders) {
    if (!isHistoryArchiveMarker(m)) continue;
    markerIds.push(m.id);
    if (!m.note) continue;
    try {
      const parsed = JSON.parse(m.note) as { ids?: unknown; beforeMs?: unknown };
      if (Array.isArray(parsed.ids)) {
        for (const id of parsed.ids) {
          if (typeof id === 'string' && id) archivedIdSet.add(id);
        }
      }
      if (typeof parsed.beforeMs === 'number' && Number.isFinite(parsed.beforeMs)) {
        archivedBeforeMs =
          archivedBeforeMs === null ? parsed.beforeMs : Math.max(archivedBeforeMs, parsed.beforeMs);
      }
    } catch {
      // Ignore malformed marker
    }
  }

  return { archivedIdSet, archivedBeforeMs, markerIds };
}

export async function archiveHistoryOrders(
  restaurantId: string,
  restaurantIsActive: boolean,
  currency: CurrencyCode,
  options: { orderIds?: string[]; beforeMs?: number }
): Promise<HistoryArchiveState> {
  const current = getLocalHistoryArchiveState(restaurantId);
  const nextIds = Array.from(new Set([...current.archivedIds, ...(options.orderIds || [])]));
  const nextBeforeMs =
    typeof options.beforeMs === 'number'
      ? current.archivedBeforeMs === null
        ? options.beforeMs
        : Math.max(current.archivedBeforeMs, options.beforeMs)
      : current.archivedBeforeMs;
  const nextState: HistoryArchiveState = {
    archivedIds: nextIds,
    archivedBeforeMs: nextBeforeMs,
  };
  saveLocalHistoryArchiveState(restaurantId, nextState);

  if (!restaurantIsActive) return nextState;

  // Persist cross-device marker using valid orders subcollection schema (without touching actual order docs)
  try {
    const chunks: string[][] = [];
    const ids = options.orderIds || [];
    if (ids.length > 0) {
      // Pack up to ~8 IDs per marker so note JSON stays well under 240 chars
      for (let i = 0; i < ids.length; i += 6) {
        chunks.push(ids.slice(i, i + 6));
      }
    } else if (typeof options.beforeMs === 'number') {
      chunks.push([]);
    }

    for (let idx = 0; idx < chunks.length; idx += 1) {
      const markerId = generateSafeId('histarc');
      const noteObj: Record<string, unknown> = {};
      if (chunks[idx].length > 0) noteObj.ids = chunks[idx];
      if (idx === 0 && typeof options.beforeMs === 'number') noteObj.beforeMs = options.beforeMs;
      const noteJson = JSON.stringify(noteObj).slice(0, BLUEPRINT_LIMITS.ORDER_NOTE_MAX);
      await setDoc(doc(db, 'restaurants', restaurantId, 'orders', markerId), {
        restaurantId,
        orderNumber: 'HIST-ARC',
        tableCode: 'ARCHIVE',
        guestLabel: 'history-archive',
        note: noteJson,
        items: [
          {
            itemId: 'hist-arc',
            name: 'History Archive Marker',
            price: 0,
            quantity: 1,
            note: 'archived',
          },
        ],
        totalAmount: 0,
        currency,
        status: 'pending' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Could not sync archive marker to Firestore; local archive active:', err);
  }
  return nextState;
}

export async function restoreArchivedHistory(
  restaurantId: string,
  markerIds: string[],
  options?: { unarchiveOrderId?: string }
): Promise<HistoryArchiveState> {
  const current = getLocalHistoryArchiveState(restaurantId);
  if (options?.unarchiveOrderId) {
    const nextState: HistoryArchiveState = {
      archivedIds: current.archivedIds.filter((id) => id !== options.unarchiveOrderId),
      archivedBeforeMs: current.archivedBeforeMs,
    };
    saveLocalHistoryArchiveState(restaurantId, nextState);
    return nextState;
  }

  const cleared: HistoryArchiveState = { archivedIds: [], archivedBeforeMs: null };
  saveLocalHistoryArchiveState(restaurantId, cleared);

  // Clean up Firestore HIST-ARC markers cleanly (pending -> cancelled -> delete per rules)
  if (markerIds.length > 0) {
    try {
      for (const markerId of markerIds) {
        const ref = doc(db, 'restaurants', restaurantId, 'orders', markerId);
        await updateDoc(ref, { status: 'cancelled', updatedAt: serverTimestamp() }).catch(() => {});
        await deleteDoc(ref).catch(() => {});
      }
    } catch {
      // Ignore cleanup errors
    }
  }
  return cleared;
}

export function subscribeToOwnerOrders(
  restaurantId: string,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `restaurants/${restaurantId}/orders`;
  let activeUnsub: Unsubscribe | null = null;
  let cancelled = false;

  const startListener = (useIndexedOrderBy: boolean) => {
    const q = useIndexedOrderBy
      ? query(
          collection(db, 'restaurants', restaurantId, 'orders'),
          where('restaurantId', '==', restaurantId),
          orderBy('createdAt', 'desc'),
          limit(200)
        )
      : query(
          collection(db, 'restaurants', restaurantId, 'orders'),
          where('restaurantId', '==', restaurantId),
          limit(350)
        );

    activeUnsub = onSnapshot(
      q,
      (snap) => {
        invalidateOrderQueryCaches(restaurantId);
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        onData(list);
      },
      (error) => {
        if (useIndexedOrderBy && isMissingIndexError(error) && !cancelled) {
          restaurantsWithoutCreatedAtIndex.add(restaurantId);
          activeUnsub?.();
          startListener(false);
          return;
        }
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  };

  startListener(!restaurantsWithoutCreatedAtIndex.has(restaurantId));

  return () => {
    cancelled = true;
    activeUnsub?.();
  };
}

export interface OrderHistoryPageResult {
  orders: Order[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  nextFallbackOffset: number;
  hasMore: boolean;
  usedFallback: boolean;
}

export async function fetchOwnerOrderHistoryPage(
  restaurantId: string,
  options: {
    pageSize?: number;
    cursor?: QueryDocumentSnapshot<DocumentData> | null;
    fallbackOffset?: number;
    forceRefreshFallback?: boolean;
  } = {}
): Promise<OrderHistoryPageResult> {
  const pageSize = Math.max(10, options.pageSize ?? 25);
  const path = `restaurants/${restaurantId}/orders`;

  const isHistoryFoodOrder = (o: Order) =>
    !isServiceCallOrder(o) &&
    !isGalleryOrder(o) &&
    !isHiddenPresetOrder(o) &&
    !isHistoryArchiveMarker(o) &&
    (o.status === 'paid' || o.status === 'cancelled');

  // Primary: server-side paginated query when composite index is available
  if (!restaurantsWithoutCreatedAtIndex.has(restaurantId)) {
    try {
      const collected: Order[] = [];
      let currentCursor = options.cursor ?? null;
      let hasMoreDocs = true;
      let safetyLoops = 0;

      while (collected.length < pageSize && hasMoreDocs && safetyLoops < 5) {
        safetyLoops += 1;
        const batchLimit = Math.max(pageSize, 30);
        const q = currentCursor
          ? query(
              collection(db, 'restaurants', restaurantId, 'orders'),
              where('restaurantId', '==', restaurantId),
              orderBy('createdAt', 'desc'),
              startAfter(currentCursor),
              limit(batchLimit)
            )
          : query(
              collection(db, 'restaurants', restaurantId, 'orders'),
              where('restaurantId', '==', restaurantId),
              orderBy('createdAt', 'desc'),
              limit(batchLimit)
            );
        const snap = await getDocs(q);
        if (snap.empty) {
          hasMoreDocs = false;
          break;
        }
        const docs = snap.docs;
        currentCursor = docs[docs.length - 1];
        hasMoreDocs = docs.length === batchLimit;

        for (const d of docs) {
          const ord = { id: d.id, ...(d.data() as Omit<Order, 'id'>) };
          if (isHistoryFoodOrder(ord)) {
            collected.push(ord);
          }
        }
      }

      return {
        orders: collected,
        nextCursor: hasMoreDocs ? currentCursor : null,
        nextFallbackOffset: 0,
        hasMore: hasMoreDocs,
        usedFallback: false,
      };
    } catch (error) {
      if (isMissingIndexError(error)) {
        restaurantsWithoutCreatedAtIndex.add(restaurantId);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  }

  // Fallback when composite index (restaurantId, createdAt) is not yet created:
  // fetch bounded batch once, cache briefly, and paginate slices smoothly for light DOM rendering
  const offset = options.fallbackOffset ?? 0;
  try {
    const cached = fallbackOrdersCache.get(restaurantId);
    let historyList: Order[];
    if (cached && !options.forceRefreshFallback && Date.now() - cached.fetchedAtMs < 45_000) {
      historyList = cached.orders;
    } else {
      const q = query(
        collection(db, 'restaurants', restaurantId, 'orders'),
        where('restaurantId', '==', restaurantId),
        limit(1200)
      );
      const snap = await getDocs(q);
      historyList = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
        .filter(isHistoryFoodOrder)
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
      fallbackOrdersCache.set(restaurantId, { fetchedAtMs: Date.now(), orders: historyList });
    }

    const slice = historyList.slice(offset, offset + pageSize);
    const nextOffset = offset + slice.length;
    return {
      orders: slice,
      nextCursor: null,
      nextFallbackOffset: nextOffset,
      hasMore: nextOffset < historyList.length,
      usedFallback: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOwnerAnalyticsOrders(
  restaurantId: string,
  sinceMs: number | null,
  forceRefresh: boolean = false
): Promise<{ foodOrders: Order[]; serviceRequests: ServiceRequest[] }> {
  const cacheKey = `${restaurantId}:${sinceMs === null ? 'all' : String(sinceMs)}`;
  const cached = analyticsOrdersCache.get(cacheKey);
  if (cached && !forceRefresh && Date.now() - cached.fetchedAtMs < 60_000) {
    return { foodOrders: cached.foodOrders, serviceRequests: cached.serviceRequests };
  }

  const path = `restaurants/${restaurantId}/orders`;
  const processDocs = (docs: Order[]) => {
    const foodOrders = docs
      .filter(
        (o) =>
          !isServiceCallOrder(o) &&
          !isGalleryOrder(o) &&
          !isHiddenPresetOrder(o) &&
          !isHistoryArchiveMarker(o)
      )
      .filter((o) => sinceMs === null || getTimestampMillis(o.createdAt) >= sinceMs)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));

    const serviceRequests = docs
      .filter(isServiceCallOrder)
      .map(orderToServiceRequest)
      .filter((r) => sinceMs === null || getTimestampMillis(r.createdAt) >= sinceMs);

    analyticsOrdersCache.set(cacheKey, {
      fetchedAtMs: Date.now(),
      foodOrders,
      serviceRequests,
    });
    return { foodOrders, serviceRequests };
  };

  if (!restaurantsWithoutCreatedAtIndex.has(restaurantId)) {
    try {
      const q =
        sinceMs !== null
          ? query(
              collection(db, 'restaurants', restaurantId, 'orders'),
              where('restaurantId', '==', restaurantId),
              where('createdAt', '>=', Timestamp.fromMillis(sinceMs)),
              orderBy('createdAt', 'desc'),
              limit(2000)
            )
          : query(
              collection(db, 'restaurants', restaurantId, 'orders'),
              where('restaurantId', '==', restaurantId),
              orderBy('createdAt', 'desc'),
              limit(2000)
            );
      const snap = await getDocs(q);
      const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
      return processDocs(docs);
    } catch (error) {
      if (isMissingIndexError(error)) {
        restaurantsWithoutCreatedAtIndex.add(restaurantId);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  }

  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'orders'),
      where('restaurantId', '==', restaurantId),
      limit(1500)
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
    return processDocs(docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatus(
  restaurantId: string,
  orderId: string,
  nextStatus: OrderStatus,
  rider?: { riderName: string; riderPhone: string }
): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  try {
    const ownerOrderRef = doc(db, 'restaurants', restaurantId, 'orders', orderId);
    const customerHistoryRef = doc(db, 'restaurants', restaurantId, 'customerHistory', orderId);

    const customerSnap = await getDoc(customerHistoryRef);
    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (rider && nextStatus === 'served') {
      updatePayload.riderName = clampString(rider.riderName, BLUEPRINT_LIMITS.RIDER_NAME_MAX);
      updatePayload.riderPhone = clampString(rider.riderPhone, BLUEPRINT_LIMITS.RIDER_PHONE_MAX);
    }

    const batch = writeBatch(db);
    batch.update(ownerOrderRef, updatePayload);
    if (customerSnap.exists()) {
      batch.update(customerHistoryRef, updatePayload);
    }
    await batch.commit();
    invalidateOrderQueryCaches(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function assignOrderRider(
  restaurantId: string,
  orderId: string,
  rider: { riderName: string; riderPhone: string }
): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  try {
    const ownerOrderRef = doc(db, 'restaurants', restaurantId, 'orders', orderId);
    const customerHistoryRef = doc(db, 'restaurants', restaurantId, 'customerHistory', orderId);
    const customerSnap = await getDoc(customerHistoryRef);
    const updatePayload = {
      riderName: clampString(rider.riderName, BLUEPRINT_LIMITS.RIDER_NAME_MAX),
      riderPhone: clampString(rider.riderPhone, BLUEPRINT_LIMITS.RIDER_PHONE_MAX),
      updatedAt: serverTimestamp(),
    };
    const batch = writeBatch(db);
    batch.update(ownerOrderRef, updatePayload);
    if (customerSnap.exists()) {
      batch.update(customerHistoryRef, updatePayload);
    }
    await batch.commit();
    invalidateOrderQueryCaches(restaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOwnerRiders(
  restaurantId: string,
  ownerId: string
): Promise<DeliveryRider[]> {
  const path = `restaurants/${restaurantId}/riders`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'riders'),
      where('ownerId', '==', ownerId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DeliveryRider, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createDeliveryRider(
  restaurantId: string,
  ownerId: string,
  input: { name: string; phone: string }
): Promise<DeliveryRider> {
  const riderId = generateSafeId('rider');
  const path = `restaurants/${restaurantId}/riders/${riderId}`;
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.RIDER_NAME_MAX);
  const cleanPhone = clampString(input.phone, BLUEPRINT_LIMITS.RIDER_PHONE_MAX);
  if (!cleanName) {
    throw new Error('Rider name is required.');
  }
  const payload = {
    restaurantId,
    ownerId,
    name: cleanName,
    phone: cleanPhone,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'restaurants', restaurantId, 'riders', riderId), payload);
    return {
      id: riderId,
      restaurantId,
      ownerId,
      name: cleanName,
      phone: cleanPhone,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDeliveryRider(
  restaurantId: string,
  riderId: string
): Promise<void> {
  const path = `restaurants/${restaurantId}/riders/${riderId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'riders', riderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function getTodayDateString(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export async function fetchOwnerExpenses(
  restaurantId: string,
  ownerId: string
): Promise<Expense[]> {
  const path = `restaurants/${restaurantId}/expenses`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'expenses'),
      where('ownerId', '==', ownerId),
      limit(1000)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }))
      .sort((a, b) => {
        const dateCmp = b.expenseDate.localeCompare(a.expenseDate);
        if (dateCmp !== 0) return dateCmp;
        const am = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
        const bm = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
        return bm - am;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface ExpenseInput {
  title: string;
  category: ExpenseCategory;
  amount: number;
  currency: CurrencyCode;
  expenseDate: string;
  note: string;
}

export async function createExpense(
  restaurantId: string,
  ownerId: string,
  input: ExpenseInput
): Promise<Expense> {
  const expenseId = generateSafeId('exp');
  const path = `restaurants/${restaurantId}/expenses/${expenseId}`;
  const cleanTitle = clampString(input.title, BLUEPRINT_LIMITS.EXPENSE_TITLE_MAX);
  const cleanNote = clampString(input.note, BLUEPRINT_LIMITS.EXPENSE_NOTE_MAX);
  const cleanAmount = Math.min(
    BLUEPRINT_LIMITS.TOTAL_AMOUNT_MAX,
    Math.max(0, Number.isFinite(input.amount) ? Math.round(input.amount * 100) / 100 : 0)
  );
  const cleanDate = BLUEPRINT_LIMITS.EXPENSE_DATE_PATTERN.test(input.expenseDate)
    ? input.expenseDate
    : getTodayDateString();
  if (!cleanTitle) {
    throw new Error('Expense title is required.');
  }

  const payload = {
    restaurantId,
    ownerId,
    title: cleanTitle,
    category: input.category,
    amount: cleanAmount,
    currency: input.currency,
    expenseDate: cleanDate,
    note: cleanNote,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'restaurants', restaurantId, 'expenses', expenseId), payload);
    return {
      id: expenseId,
      restaurantId,
      ownerId,
      title: cleanTitle,
      category: input.category,
      amount: cleanAmount,
      currency: input.currency,
      expenseDate: cleanDate,
      note: cleanNote,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpense(
  restaurantId: string,
  expenseId: string,
  input: Omit<ExpenseInput, 'currency'>
): Promise<void> {
  const path = `restaurants/${restaurantId}/expenses/${expenseId}`;
  const cleanTitle = clampString(input.title, BLUEPRINT_LIMITS.EXPENSE_TITLE_MAX);
  const cleanNote = clampString(input.note, BLUEPRINT_LIMITS.EXPENSE_NOTE_MAX);
  const cleanAmount = Math.min(
    BLUEPRINT_LIMITS.TOTAL_AMOUNT_MAX,
    Math.max(0, Number.isFinite(input.amount) ? Math.round(input.amount * 100) / 100 : 0)
  );
  const cleanDate = BLUEPRINT_LIMITS.EXPENSE_DATE_PATTERN.test(input.expenseDate)
    ? input.expenseDate
    : getTodayDateString();
  if (!cleanTitle) {
    throw new Error('Expense title is required.');
  }

  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'expenses', expenseId), {
      title: cleanTitle,
      category: input.category,
      amount: cleanAmount,
      expenseDate: cleanDate,
      note: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExpense(
  restaurantId: string,
  expenseId: string
): Promise<void> {
  const path = `restaurants/${restaurantId}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Deletes from Owner History ONLY (does not affect Customer History)
export async function deleteOrder(restaurantId: string, orderId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'orders', orderId));
    invalidateOrderQueryCaches(restaurantId);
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
    for (let i = 0; i < orderIds.length; i += 200) {
      const chunk = orderIds.slice(i, i + 200);
      const batch = writeBatch(db);
      for (const orderId of chunk) {
        batch.delete(doc(db, 'restaurants', restaurantId, 'orders', orderId));
      }
      await batch.commit();
    }
    invalidateOrderQueryCaches(restaurantId);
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
  const serviceNumber = generateOrderNumber('SRV');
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

// --- 7. Owner Photo Gallery (Uses deployed orders rules with GAL- prefix; never touches customerHistory) ---

const GALLERY_STORAGE_PREFIX = 'tabletap_gallery_v1_';
const galleryDataUrlCache = new Map<string, string>();
const pendingGalleryLookups = new Map<string, Promise<string | null>>();

export interface ParsedGalleryRef {
  restaurantId: string | null;
  imageId: string;
}

export function isHiddenPresetOrder(order: Pick<Order, 'orderNumber'>): boolean {
  return order.orderNumber === 'GAL-HIDE';
}

export function isGalleryOrder(order: Pick<Order, 'orderNumber'>): boolean {
  return (
    typeof order.orderNumber === 'string' &&
    order.orderNumber.startsWith('GAL-') &&
    !isHiddenPresetOrder(order)
  );
}

export function extractHiddenPresetId(order: Pick<Order, 'orderNumber' | 'guestLabel' | 'note'>): string | null {
  if (!isHiddenPresetOrder(order)) return null;
  if (order.note) {
    try {
      const parsed = JSON.parse(order.note) as { hidePreset?: unknown };
      if (typeof parsed.hidePreset === 'string' && parsed.hidePreset.trim()) {
        return parsed.hidePreset.trim();
      }
    } catch {
      // Fallback to guestLabel
    }
  }
  return order.guestLabel?.trim() || null;
}

export function getGalleryRef(restaurantId: string, imageId: string): string {
  return `${GALLERY_REF_PREFIX}${restaurantId}/${imageId}`;
}

export function getGalleryItemRef(
  img: Pick<GalleryImage, 'id' | 'restaurantId' | 'isSample' | 'dataUrl'>
): string {
  if (img.isSample || !img.dataUrl.startsWith('data:image/')) {
    return img.dataUrl;
  }
  return getGalleryRef(img.restaurantId, img.id);
}

export function extractGalleryRef(src?: string): ParsedGalleryRef | null {
  if (!src || !src.startsWith(GALLERY_REF_PREFIX)) return null;
  const rest = src.slice(GALLERY_REF_PREFIX.length).trim();
  const slashIdx = rest.indexOf('/');
  if (slashIdx > 0) {
    const restaurantId = rest.slice(0, slashIdx).trim();
    const imageId = rest.slice(slashIdx + 1).trim();
    if (
      BLUEPRINT_LIMITS.ID_PATTERN.test(restaurantId) &&
      BLUEPRINT_LIMITS.ID_PATTERN.test(imageId)
    ) {
      return { restaurantId, imageId };
    }
    return null;
  }
  return BLUEPRINT_LIMITS.ID_PATTERN.test(rest)
    ? { restaurantId: null, imageId: rest }
    : null;
}

export function isGalleryRef(src?: string): boolean {
  return extractGalleryRef(src) !== null;
}

function getCacheKey(restaurantId: string | null, imageId: string): string {
  return restaurantId ? `${restaurantId}_${imageId}` : imageId;
}

function cacheGalleryDataUrl(
  restaurantId: string | null,
  imageId: string,
  dataUrl: string
): void {
  if (!dataUrl.startsWith('data:image/')) return;
  const key = getCacheKey(restaurantId, imageId);
  galleryDataUrlCache.set(key, dataUrl);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${GALLERY_STORAGE_PREFIX}${key}`, dataUrl);
    }
  } catch {
    // Ignore localStorage quota errors; in-memory cache still works
  }
}

function removeCachedGalleryDataUrl(restaurantId: string, imageId: string): void {
  const key = getCacheKey(restaurantId, imageId);
  galleryDataUrlCache.delete(key);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(`${GALLERY_STORAGE_PREFIX}${key}`);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getCachedGalleryDataUrl(src?: string): string | null {
  const parsed = extractGalleryRef(src);
  if (!parsed) return null;

  const key = getCacheKey(parsed.restaurantId, parsed.imageId);
  const mem = galleryDataUrlCache.get(key);
  if (mem) return mem;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(`${GALLERY_STORAGE_PREFIX}${key}`);
      if (stored && stored.startsWith('data:image/')) {
        galleryDataUrlCache.set(key, stored);
        return stored;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function encodeGalleryNote(
  label: string,
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png',
  width: number,
  height: number
): string {
  let safeLabel = clampString(label, BLUEPRINT_LIMITS.GALLERY_LABEL_MAX) || 'Menu Photo';
  let json = JSON.stringify({ l: safeLabel, m: mimeType, w: width, h: height });
  while (json.length > BLUEPRINT_LIMITS.ORDER_NOTE_MAX && safeLabel.length > 1) {
    safeLabel = safeLabel.slice(0, -1);
    json = JSON.stringify({ l: safeLabel, m: mimeType, w: width, h: height });
  }
  return json.slice(0, BLUEPRINT_LIMITS.ORDER_NOTE_MAX);
}

function extractImageUrlFromOrder(order: Pick<Order, 'items'>): string | null {
  if (!Array.isArray(order.items)) return null;
  for (const entry of order.items) {
    const raw = entry as unknown as { dataUrl?: unknown; assetUrl?: unknown };
    if (typeof raw?.dataUrl === 'string' && raw.dataUrl.startsWith('data:image/')) {
      return raw.dataUrl;
    }
    if (typeof raw?.assetUrl === 'string' && raw.assetUrl.length > 0) {
      return raw.assetUrl;
    }
  }
  return null;
}

export function orderToGalleryImage(order: Order, ownerId: string): GalleryImage | null {
  const imageSource = extractImageUrlFromOrder(order);
  if (!imageSource) return null;

  let label = order.guestLabel || order.items[0]?.name || 'Menu Photo';
  let mimeType: 'image/webp' | 'image/jpeg' | 'image/png' = 'image/webp';
  let width = 760;
  let height = 570;

  if (order.note) {
    try {
      const parsed = JSON.parse(order.note) as {
        l?: unknown;
        m?: unknown;
        w?: unknown;
        h?: unknown;
      };
      if (typeof parsed.l === 'string' && parsed.l.trim()) {
        label = parsed.l.trim();
      }
      if (
        parsed.m === 'image/webp' ||
        parsed.m === 'image/jpeg' ||
        parsed.m === 'image/png'
      ) {
        mimeType = parsed.m;
      }
      if (typeof parsed.w === 'number' && parsed.w > 0) width = parsed.w;
      if (typeof parsed.h === 'number' && parsed.h > 0) height = parsed.h;
    } catch {
      // Fallback to guestLabel/item defaults
    }
  }

  cacheGalleryDataUrl(order.restaurantId, order.id, imageSource);

  return {
    id: order.id,
    restaurantId: order.restaurantId,
    ownerId,
    label,
    mimeType,
    dataUrl: imageSource,
    width,
    height,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export async function resolveGalleryImageUrl(src?: string): Promise<string | null> {
  const parsed = extractGalleryRef(src);
  if (!parsed) return src || null;

  const cached = getCachedGalleryDataUrl(src);
  if (cached) return cached;

  const key = getCacheKey(parsed.restaurantId, parsed.imageId);
  const inflight = pendingGalleryLookups.get(key);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      if (parsed.restaurantId) {
        const snap = await getDoc(
          doc(db, 'restaurants', parsed.restaurantId, 'orders', parsed.imageId)
        );
        if (!snap.exists()) return null;
        const order = {
          id: snap.id,
          ...(snap.data() as Omit<Order, 'id'>),
        };
        const imageSource = extractImageUrlFromOrder(order);
        if (imageSource) {
          cacheGalleryDataUrl(parsed.restaurantId, parsed.imageId, imageSource);
          return imageSource;
        }
        return null;
      }

      // Legacy gallery://{imageId} fallback (only if /galleryImages rule is deployed)
      const legacySnap = await getDoc(doc(db, 'galleryImages', parsed.imageId));
      if (!legacySnap.exists()) return null;
      const legacyData = legacySnap.data() as { dataUrl?: unknown };
      if (typeof legacyData.dataUrl === 'string' && legacyData.dataUrl.startsWith('data:image/')) {
        cacheGalleryDataUrl(null, parsed.imageId, legacyData.dataUrl);
        return legacyData.dataUrl;
      }
      return null;
    } catch {
      return null;
    }
  })().finally(() => {
    pendingGalleryLookups.delete(key);
  });

  pendingGalleryLookups.set(key, task);
  return task;
}

const HIDDEN_PRESETS_STORAGE_PREFIX = 'tabletap_hidden_presets_v1_';

export function getLocalHiddenPresetIds(ownerId: string): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(`${HIDDEN_PRESETS_STORAGE_PREFIX}${ownerId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function saveLocalHiddenPresetIds(ownerId: string, ids: Iterable<string>): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        `${HIDDEN_PRESETS_STORAGE_PREFIX}${ownerId}`,
        JSON.stringify(Array.from(new Set(ids)))
      );
    }
  } catch {
    // Ignore storage errors
  }
}

export function buildUnifiedGalleryImages(
  uploadedImages: GalleryImage[],
  hiddenPresetIds: ReadonlySet<string>,
  ownerId: string
): GalleryImage[] {
  const sampleItems: GalleryImage[] = IMAGE_PRESETS.filter(
    (preset) => !hiddenPresetIds.has(preset.id)
  ).map((preset) => ({
    id: `sample_${preset.id}`,
    restaurantId: 'sample',
    ownerId,
    label: preset.label,
    mimeType: 'image/jpeg',
    dataUrl: preset.url,
    width: 800,
    height: 600,
    isSample: true,
    sampleId: preset.id,
    createdAt: null,
    updatedAt: null,
  }));

  return [...uploadedImages, ...sampleItems];
}

export async function hideSampleGalleryPreset(
  ownerId: string,
  presetId: string,
  restaurantId?: string,
  restaurantIsActive: boolean = true,
  currency: CurrencyCode = 'MMK'
): Promise<void> {
  const current = getLocalHiddenPresetIds(ownerId);
  if (!current.includes(presetId)) {
    saveLocalHiddenPresetIds(ownerId, [...current, presetId]);
  }

  if (!restaurantId || !restaurantIsActive) return;

  const markerId = generateSafeId('galhide');
  const path = `restaurants/${restaurantId}/orders/${markerId}`;
  try {
    await setDoc(doc(db, 'restaurants', restaurantId, 'orders', markerId), {
      restaurantId,
      orderNumber: 'GAL-HIDE',
      tableCode: 'GALLERY',
      guestLabel: clampString(presetId, BLUEPRINT_LIMITS.GUEST_LABEL_MAX) || 'preset',
      note: JSON.stringify({ hidePreset: presetId }).slice(0, BLUEPRINT_LIMITS.ORDER_NOTE_MAX),
      items: [
        {
          itemId: 'gal-hide',
          name: clampString(presetId, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'preset',
          price: 0,
          quantity: 1,
          note: 'hidden',
        },
      ],
      totalAmount: 0,
      currency,
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRestaurantGalleryData(
  restaurantId: string,
  ownerId: string
): Promise<{ images: GalleryImage[]; hiddenPresetIds: string[] }> {
  const path = `restaurants/${restaurantId}/orders`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'orders'),
      where('restaurantId', '==', restaurantId),
      limit(200)
    );
    const snap = await getDocs(q);
    const allOrders = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
    const images = allOrders
      .filter(isGalleryOrder)
      .map((o) => orderToGalleryImage(o, ownerId))
      .filter((img): img is GalleryImage => img !== null)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));

    const hiddenPresetIds = allOrders
      .map(extractHiddenPresetId)
      .filter((id): id is string => Boolean(id));

    return { images, hiddenPresetIds };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function buildGalleryOrderPayload(
  restaurantId: string,
  input: {
    label: string;
    mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
    dataUrl: string;
    width: number;
    height: number;
  },
  currency: CurrencyCode = 'MMK'
) {
  const cleanLabel = clampString(input.label, BLUEPRINT_LIMITS.GALLERY_LABEL_MAX) || 'Menu Photo';
  const safeWidth = Math.max(1, Math.min(BLUEPRINT_LIMITS.GALLERY_DIMENSION_MAX, Math.round(input.width)));
  const safeHeight = Math.max(1, Math.min(BLUEPRINT_LIMITS.GALLERY_DIMENSION_MAX, Math.round(input.height)));
  const secondItem = input.dataUrl.startsWith('data:image/')
    ? { dataUrl: input.dataUrl }
    : { assetUrl: input.dataUrl };

  return {
    cleanLabel,
    safeWidth,
    safeHeight,
    payload: {
      restaurantId,
      orderNumber: generateOrderNumber('GAL'),
      tableCode: 'GALLERY',
      guestLabel: clampString(cleanLabel, BLUEPRINT_LIMITS.GUEST_LABEL_MAX) || 'Photo',
      note: encodeGalleryNote(cleanLabel, input.mimeType, safeWidth, safeHeight),
      items: [
        {
          itemId: 'gal-img',
          name: clampString(cleanLabel, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Menu Photo',
          price: 0,
          quantity: 1,
          note: input.mimeType,
        },
        secondItem,
      ],
      totalAmount: 0,
      currency,
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
  };
}

export async function uploadGalleryImage(
  restaurantId: string,
  ownerId: string,
  input: {
    label: string;
    mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
    dataUrl: string;
    width: number;
    height: number;
  },
  currency: CurrencyCode = 'MMK'
): Promise<GalleryImage> {
  const isDataUrl = input.dataUrl.startsWith('data:image/');
  if (isDataUrl && (input.dataUrl.length < 20 || input.dataUrl.length > BLUEPRINT_LIMITS.GALLERY_DATA_URL_MAX)) {
    throw new Error('Compressed image exceeds the allowed size limit.');
  }

  const imageId = generateSafeId('gal');
  const path = `restaurants/${restaurantId}/orders/${imageId}`;
  const { cleanLabel, safeWidth, safeHeight, payload } = buildGalleryOrderPayload(
    restaurantId,
    input,
    currency
  );

  try {
    await setDoc(doc(db, 'restaurants', restaurantId, 'orders', imageId), payload);
    cacheGalleryDataUrl(restaurantId, imageId, input.dataUrl);

    return {
      id: imageId,
      restaurantId,
      ownerId,
      label: cleanLabel,
      mimeType: input.mimeType,
      dataUrl: input.dataUrl,
      width: safeWidth,
      height: safeHeight,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameSampleGalleryPreset(
  sampleImage: GalleryImage,
  nextLabel: string,
  restaurantId: string,
  currency: CurrencyCode = 'MMK'
): Promise<GalleryImage> {
  const shopSnap = await getDoc(doc(db, 'restaurants', restaurantId));
  if (!shopSnap.exists() || shopSnap.data()?.isActive !== true) {
    throw new Error('Please set this shop to Open in Settings before renaming photos.');
  }

  const created = await uploadGalleryImage(
    restaurantId,
    sampleImage.ownerId,
    {
      label: nextLabel,
      mimeType: sampleImage.mimeType,
      dataUrl: sampleImage.dataUrl,
      width: sampleImage.width,
      height: sampleImage.height,
    },
    currency
  );

  if (sampleImage.sampleId) {
    await hideSampleGalleryPreset(
      sampleImage.ownerId,
      sampleImage.sampleId,
      restaurantId,
      true,
      currency
    );
  }

  return created;
}

export async function updateGalleryImageLabel(
  image: GalleryImage,
  nextLabel: string
): Promise<string> {
  const path = `restaurants/${image.restaurantId}/orders/${image.id}`;
  const cleanLabel = clampString(nextLabel, BLUEPRINT_LIMITS.GALLERY_LABEL_MAX) || 'Menu Photo';
  const docRef = doc(db, 'restaurants', image.restaurantId, 'orders', image.id);

  // Check restaurant isActive first because setDoc on orders requires parent restaurant.isActive == true
  const shopSnap = await getDoc(doc(db, 'restaurants', image.restaurantId));
  if (!shopSnap.exists() || shopSnap.data()?.isActive !== true) {
    throw new Error('Please set this shop to Open in Settings before renaming photos.');
  }

  try {
    const currentSnap = await getDoc(docRef);
    if (currentSnap.exists()) {
      const currentStatus = currentSnap.data()?.status;
      if (currentStatus !== 'cancelled' && currentStatus !== 'paid') {
        await updateDoc(docRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      }
      await deleteDoc(docRef);
    }

    const { payload } = buildGalleryOrderPayload(image.restaurantId, {
      label: cleanLabel,
      mimeType: image.mimeType,
      dataUrl: image.dataUrl,
      width: image.width,
      height: image.height,
    });
    await setDoc(docRef, payload);
    cacheGalleryDataUrl(image.restaurantId, image.id, image.dataUrl);
    return cleanLabel;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGalleryImage(
  restaurantId: string,
  imageId: string
): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${imageId}`;
  const docRef = doc(db, 'restaurants', restaurantId, 'orders', imageId);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const status = snap.data()?.status;
      if (status !== 'cancelled' && status !== 'paid') {
        await updateDoc(docRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      }
      await deleteDoc(docRef);
    }
    removeCachedGalleryDataUrl(restaurantId, imageId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- 8. Admin Platform Plans (Free & Pro) & Owner Subscription Registry ---

const SYS_PLAN_CACHE_MS = 60_000;
let cachedPlatformPlans: { data: PlatformPlansConfig; fetchedAt: number } | null = null;
const pendingEnsurePlatform = new Map<string, Promise<boolean>>();
const pendingEnsureSubs = new Map<string, Promise<void>>();

export function getUserSubDocId(uid: string): string {
  return `user-${sanitizeCode(uid, 'owner', 110)}`;
}

export function getUserProfileSyncDocId(uid: string): string {
  return `prof-${sanitizeCode(uid, 'owner', 110)}`;
}

interface UserProfileSyncRecord {
  uid: string;
  email: string;
  displayName: string;
  updatedAtMs: number;
}

function sanitizeLimitNumber(raw: unknown, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  const rounded = Math.round(num);
  if (rounded < 0) return -1;
  return Math.min(100000, rounded);
}

function sanitizePriceNumber(raw: unknown, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.min(100000000, Math.round(num));
}

function sanitizeSinglePlan(raw: unknown, fallback: PlanConfig): PlanConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback, features: { ...fallback.features } };
  }
  const obj = raw as Record<string, unknown>;
  const rawFeatures =
    obj.features && typeof obj.features === 'object'
      ? (obj.features as Record<string, unknown>)
      : {};

  return {
    key: fallback.key,
    name:
      typeof obj.name === 'string' && obj.name.trim()
        ? clampString(obj.name, 40)
        : fallback.name,
    tagline:
      typeof obj.tagline === 'string'
        ? clampString(obj.tagline, 140)
        : fallback.tagline,
    badgeText:
      typeof obj.badgeText === 'string' && obj.badgeText.trim()
        ? clampString(obj.badgeText, 16)
        : fallback.badgeText,
    monthlyPriceMmk: sanitizePriceNumber(obj.monthlyPriceMmk, fallback.monthlyPriceMmk),
    yearlyPriceMmk: sanitizePriceNumber(obj.yearlyPriceMmk, fallback.yearlyPriceMmk),
    lifetimePriceMmk: sanitizePriceNumber(obj.lifetimePriceMmk, fallback.lifetimePriceMmk),
    maxShops: sanitizeLimitNumber(obj.maxShops, fallback.maxShops),
    maxTablesPerShop: sanitizeLimitNumber(obj.maxTablesPerShop, fallback.maxTablesPerShop),
    maxMenuItemsPerShop: sanitizeLimitNumber(obj.maxMenuItemsPerShop, fallback.maxMenuItemsPerShop),
    maxGalleryPhotos: sanitizeLimitNumber(obj.maxGalleryPhotos, fallback.maxGalleryPhotos),
    maxOrderLinksPerShop: sanitizeLimitNumber(obj.maxOrderLinksPerShop, fallback.maxOrderLinksPerShop),
    features: {
      allowCustomGalleryUpload:
        typeof rawFeatures.allowCustomGalleryUpload === 'boolean'
          ? rawFeatures.allowCustomGalleryUpload
          : fallback.features.allowCustomGalleryUpload,
      allowLiveServiceCalls:
        typeof rawFeatures.allowLiveServiceCalls === 'boolean'
          ? rawFeatures.allowLiveServiceCalls
          : fallback.features.allowLiveServiceCalls,
      allowQrPosterDownload:
        typeof rawFeatures.allowQrPosterDownload === 'boolean'
          ? rawFeatures.allowQrPosterDownload
          : fallback.features.allowQrPosterDownload,
      allowFullAnalytics:
        typeof rawFeatures.allowFullAnalytics === 'boolean'
          ? rawFeatures.allowFullAnalytics
          : fallback.features.allowFullAnalytics,
      hidePoweredByBadge:
        typeof rawFeatures.hidePoweredByBadge === 'boolean'
          ? rawFeatures.hidePoweredByBadge
          : fallback.features.hidePoweredByBadge,
    },
  };
}

function sanitizeSinglePaymentChannel(
  raw: unknown,
  fallback: PaymentChannelConfig
): PaymentChannelConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
    accountName:
      typeof obj.accountName === 'string'
        ? clampString(obj.accountName.trim(), 80)
        : fallback.accountName,
    phoneNumber:
      typeof obj.phoneNumber === 'string'
        ? clampString(obj.phoneNumber.trim(), 32)
        : fallback.phoneNumber,
    note: typeof obj.note === 'string' ? clampString(obj.note.trim(), 160) : fallback.note,
  };
}

export function sanitizePaymentChannels(raw: unknown): PlatformPaymentChannels {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    kpay: sanitizeSinglePaymentChannel(obj.kpay, DEFAULT_PAYMENT_CHANNELS.kpay),
    wave: sanitizeSinglePaymentChannel(obj.wave, DEFAULT_PAYMENT_CHANNELS.wave),
    supportHoursNote:
      typeof obj.supportHoursNote === 'string'
        ? clampString(obj.supportHoursNote.trim(), 80)
        : DEFAULT_PAYMENT_CHANNELS.supportHoursNote,
    verificationSlaNote:
      typeof obj.verificationSlaNote === 'string'
        ? clampString(obj.verificationSlaNote.trim(), 80)
        : DEFAULT_PAYMENT_CHANNELS.verificationSlaNote,
  };
}

export function sanitizePlatformPlans(raw: unknown): PlatformPlansConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      free: { ...DEFAULT_PLATFORM_PLANS.free, features: { ...DEFAULT_PLATFORM_PLANS.free.features } },
      pro: { ...DEFAULT_PLATFORM_PLANS.pro, features: { ...DEFAULT_PLATFORM_PLANS.pro.features } },
      paymentChannels: sanitizePaymentChannels(DEFAULT_PAYMENT_CHANNELS),
      updatedAtMs: DEFAULT_PLATFORM_PLANS.updatedAtMs,
      updatedBy: DEFAULT_PLATFORM_PLANS.updatedBy,
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    free: sanitizeSinglePlan(obj.free, DEFAULT_PLATFORM_PLANS.free),
    pro: sanitizeSinglePlan(obj.pro, DEFAULT_PLATFORM_PLANS.pro),
    paymentChannels: sanitizePaymentChannels(obj.paymentChannels),
    updatedAtMs: typeof obj.updatedAtMs === 'number' ? obj.updatedAtMs : Date.now(),
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : 'admin',
  };
}

function parsePlanOrderData(data: unknown): PlatformPlansConfig | null {
  if (!data || typeof data !== 'object') return null;
  const order = data as { items?: unknown };
  if (!Array.isArray(order.items) || order.items.length < 2) return null;
  const entry = order.items[1] as { plans?: unknown } | undefined;
  if (!entry || !entry.plans) return null;
  return sanitizePlatformPlans(entry.plans);
}

function parseUserSubOrderData(docId: string, data: unknown): UserSubscription | null {
  if (!data || typeof data !== 'object') return null;
  const order = data as { orderNumber?: unknown; guestLabel?: unknown; items?: unknown };
  if (order.orderNumber !== 'SYS-USER' || !Array.isArray(order.items) || order.items.length < 2) {
    return null;
  }
  const entry = order.items[1] as Record<string, unknown> | undefined;
  if (!entry || typeof entry !== 'object') return null;

  const fallbackUid = docId.startsWith('user-') ? docId.slice(5) : docId;
  const uid = typeof entry.uid === 'string' && entry.uid.trim() ? entry.uid.trim() : fallbackUid;
  const email = typeof entry.email === 'string' ? entry.email : '';
  const displayName =
    typeof entry.displayName === 'string' && entry.displayName.trim()
      ? entry.displayName
      : typeof order.guestLabel === 'string' && order.guestLabel.trim()
        ? order.guestLabel
        : 'Shop Owner';
  const plan: PlanKey = entry.plan === 'pro' ? 'pro' : 'free';
  const status: UserAccountStatus = entry.status === 'suspended' ? 'suspended' : 'active';
  const expiresAtMs =
    typeof entry.expiresAtMs === 'number' && Number.isFinite(entry.expiresAtMs)
      ? entry.expiresAtMs
      : null;
  const adminNote = typeof entry.adminNote === 'string' ? entry.adminNote : '';
  const createdAtMs =
    typeof entry.createdAtMs === 'number' && Number.isFinite(entry.createdAtMs)
      ? entry.createdAtMs
      : Date.now();
  const updatedAtMs =
    typeof entry.updatedAtMs === 'number' && Number.isFinite(entry.updatedAtMs)
      ? entry.updatedAtMs
      : createdAtMs;

  return {
    uid,
    email,
    displayName,
    plan,
    status,
    expiresAtMs,
    adminNote,
    createdAtMs,
    updatedAtMs,
  };
}

function parseUserProfileSyncData(docId: string, data: unknown): UserProfileSyncRecord | null {
  if (!data || typeof data !== 'object') return null;
  const order = data as { orderNumber?: unknown; guestLabel?: unknown; items?: unknown };
  if (order.orderNumber !== 'SYS-PROF' || !Array.isArray(order.items) || order.items.length < 2) {
    return null;
  }
  const entry = order.items[1] as Record<string, unknown> | undefined;
  if (!entry || typeof entry !== 'object') return null;

  const fallbackUid = docId.startsWith('prof-') ? docId.slice(5) : docId;
  const uid = typeof entry.uid === 'string' && entry.uid.trim() ? entry.uid.trim() : fallbackUid;
  const email = typeof entry.email === 'string' ? entry.email.trim() : '';
  const displayName =
    typeof entry.displayName === 'string' && entry.displayName.trim()
      ? entry.displayName.trim()
      : typeof order.guestLabel === 'string' && order.guestLabel.trim()
        ? order.guestLabel.trim()
        : '';
  const updatedAtMs =
    typeof entry.updatedAtMs === 'number' && Number.isFinite(entry.updatedAtMs)
      ? entry.updatedAtMs
      : 0;

  return { uid, email, displayName, updatedAtMs };
}

function getPolicyAgreementDocId(
  uid: string,
  version: string = CURRENT_POLICY_VERSION
): string {
  return `agr-${sanitizeCode(uid, 'user', 92)}-${sanitizeCode(version, 'v1', 20)}`;
}

function normalizePolicyLanguage(raw: unknown): PolicyLanguage | undefined {
  if (raw === 'my' || raw === 'en' || raw === 'th') return raw;
  return undefined;
}

function normalizeAcceptanceSource(raw: unknown): PolicyAcceptanceSource | undefined {
  if (raw === 'pre_auth_landing' || raw === 'post_auth_gate' || raw === 'reconsent_update') {
    return raw;
  }
  return undefined;
}

function normalizePolicyIds(raw: unknown): PolicyConsentId[] {
  const valid = Array.isArray(raw)
    ? raw.filter(
        (p): p is PolicyConsentId =>
          p === 'privacy' || p === 'terms' || p === 'billing' || p === 'acceptableUse'
      )
    : [];
  return valid.length > 0 ? valid : ['privacy', 'terms', 'billing', 'acceptableUse'];
}

function parsePolicyAgreementData(data: unknown): UserPolicyAgreement | null {
  if (!data || typeof data !== 'object') return null;
  const order = data as { orderNumber?: unknown; items?: unknown; createdAt?: unknown };
  if (order.orderNumber !== 'SYS-AGR' || !Array.isArray(order.items) || order.items.length < 2) {
    return null;
  }
  const entry = order.items[1] as Record<string, unknown> | undefined;
  if (!entry || typeof entry !== 'object') return null;
  const uid = typeof entry.uid === 'string' ? entry.uid.trim() : '';
  const version = typeof entry.version === 'string' ? entry.version.trim() : '';
  const serverMs = getTimestampMillis(order.createdAt as never);
  const clientMs =
    typeof entry.acceptedAtMs === 'number' && Number.isFinite(entry.acceptedAtMs)
      ? entry.acceptedAtMs
      : 0;
  const acceptedAtMs = serverMs > 0 ? serverMs : clientMs;
  if (!uid || !version || !acceptedAtMs) return null;

  return {
    uid,
    version,
    acceptedAtMs,
    policies: normalizePolicyIds(entry.policies),
    acceptedLanguage: normalizePolicyLanguage(entry.acceptedLanguage),
    acceptanceSource: normalizeAcceptanceSource(entry.acceptanceSource),
    userAgent: typeof entry.userAgent === 'string' ? entry.userAgent.slice(0, 200) : undefined,
  };
}

function parsePolicyConsentLogDoc(data: unknown): UserPolicyAgreement | null {
  if (!data || typeof data !== 'object') return null;
  const row = data as Record<string, unknown>;
  const uid = typeof row.uid === 'string' ? row.uid.trim() : '';
  const version = typeof row.policyVersion === 'string' ? row.policyVersion.trim() : '';
  const serverMs = getTimestampMillis(row.acceptedAt as never);
  const fallbackMs =
    typeof row.policyAcceptedAtMs === 'number' && Number.isFinite(row.policyAcceptedAtMs)
      ? row.policyAcceptedAtMs
      : 0;
  const acceptedAtMs = serverMs > 0 ? serverMs : fallbackMs;
  if (!uid || !version || !acceptedAtMs) return null;

  return {
    uid,
    version,
    acceptedAtMs,
    policies: normalizePolicyIds(row.policies),
    acceptedLanguage: normalizePolicyLanguage(row.acceptedLanguage),
    acceptanceSource: normalizeAcceptanceSource(row.acceptanceSource),
    userAgent: typeof row.userAgent === 'string' ? row.userAgent.slice(0, 200) : undefined,
  };
}

function buildPolicyAgreementPayload(
  user: { uid: string; email?: string | null; displayName?: string | null },
  agreement: UserPolicyAgreement
) {
  return {
    restaurantId: PLATFORM_CONFIG_SHOP_ID,
    orderNumber: 'SYS-AGR',
    tableCode: 'LEGAL',
    guestLabel:
      clampString(user.displayName || user.email || 'Merchant', BLUEPRINT_LIMITS.GUEST_LABEL_MAX) ||
      'Merchant',
    note: clampString(`policy:${agreement.version}`, BLUEPRINT_LIMITS.ORDER_NOTE_MAX),
    items: [
      {
        itemId: 'sys-agr',
        name: 'Merchant Policy Agreement',
        price: 0,
        quantity: 1,
        note: clampString(agreement.version, BLUEPRINT_LIMITS.ITEM_NOTE_MAX),
      },
      {
        type: 'policy_agreement_v1',
        uid: agreement.uid,
        version: agreement.version,
        acceptedAtMs: agreement.acceptedAtMs,
        policies: agreement.policies,
        ...(agreement.acceptedLanguage ? { acceptedLanguage: agreement.acceptedLanguage } : {}),
        ...(agreement.acceptanceSource ? { acceptanceSource: agreement.acceptanceSource } : {}),
        ...(agreement.userAgent ? { userAgent: agreement.userAgent } : {}),
      },
    ],
    totalAmount: 0,
    currency: 'MMK' as const,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

const PRE_AUTH_POLICY_SESSION_KEY = 'tabletap_preauth_policy_agr';
const LOCAL_POLICY_AGR_PREFIX = 'tabletap_policy_agr_';

export function markPendingPreAuthPolicyAgreement(
  version: string = CURRENT_POLICY_VERSION,
  language: PolicyLanguage = 'my'
): void {
  try {
    window.sessionStorage.setItem(
      PRE_AUTH_POLICY_SESSION_KEY,
      JSON.stringify({ version, language, ts: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

export function consumePendingPreAuthPolicyAgreementDetails(
  version: string = CURRENT_POLICY_VERSION
): { matched: boolean; language?: PolicyLanguage } {
  try {
    const raw = window.sessionStorage.getItem(PRE_AUTH_POLICY_SESSION_KEY);
    if (!raw) return { matched: false };
    window.sessionStorage.removeItem(PRE_AUTH_POLICY_SESSION_KEY);
    const parsed = JSON.parse(raw) as { version?: unknown; language?: unknown; ts?: unknown };
    const valid =
      parsed.version === version &&
      typeof parsed.ts === 'number' &&
      Date.now() - parsed.ts < 15 * 60 * 1000;
    if (!valid) return { matched: false };
    return {
      matched: true,
      language: normalizePolicyLanguage(parsed.language),
    };
  } catch {
    return { matched: false };
  }
}

export function consumePendingPreAuthPolicyAgreement(
  version: string = CURRENT_POLICY_VERSION
): boolean {
  return consumePendingPreAuthPolicyAgreementDetails(version).matched;
}

export function getAnyLocalPolicyAgreement(uid: string): UserPolicyAgreement | null {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_POLICY_AGR_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserPolicyAgreement>;
    if (
      parsed &&
      parsed.uid === uid &&
      typeof parsed.version === 'string' &&
      parsed.version.trim().length > 0 &&
      typeof parsed.acceptedAtMs === 'number' &&
      parsed.acceptedAtMs > 0
    ) {
      return {
        uid,
        version: parsed.version.trim(),
        acceptedAtMs: parsed.acceptedAtMs,
        policies: normalizePolicyIds(parsed.policies),
        acceptedLanguage: normalizePolicyLanguage(parsed.acceptedLanguage),
        acceptanceSource: normalizeAcceptanceSource(parsed.acceptanceSource),
        userAgent: typeof parsed.userAgent === 'string' ? parsed.userAgent.slice(0, 200) : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getLocalPolicyAgreement(
  uid: string,
  version: string = CURRENT_POLICY_VERSION
): UserPolicyAgreement | null {
  const anyLocal = getAnyLocalPolicyAgreement(uid);
  if (!anyLocal || anyLocal.version !== version) return null;
  return anyLocal;
}

function saveLocalPolicyAgreement(agreement: UserPolicyAgreement): void {
  try {
    window.localStorage.setItem(
      `${LOCAL_POLICY_AGR_PREFIX}${agreement.uid}`,
      JSON.stringify(agreement)
    );
  } catch {
    // ignore storage errors
  }
}

export async function fetchUserPolicyAgreementState(
  uid: string,
  version: string = CURRENT_POLICY_VERSION
): Promise<{ current: UserPolicyAgreement | null; previous: UserPolicyAgreement | null }> {
  const anyLocal = getAnyLocalPolicyAgreement(uid);
  let current: UserPolicyAgreement | null = anyLocal && anyLocal.version === version ? anyLocal : null;
  let previous: UserPolicyAgreement | null = anyLocal && anyLocal.version !== version ? anyLocal : null;

  const pickNewer = (a: UserPolicyAgreement | null, b: UserPolicyAgreement): UserPolicyAgreement => {
    if (!a) return b;
    if (b.acceptedAtMs !== a.acceptedAtMs) {
      return b.acceptedAtMs > a.acceptedAtMs ? b : a;
    }
    return b.acceptedLanguage ? b : a;
  };

  try {
    const [logsSnap, ready] = await Promise.all([
      getDocs(
        query(collection(db, 'policyConsentLogs'), where('uid', '==', uid), limit(20))
      ).catch(() => null),
      isPlatformConfigShopReady().catch(() => false),
    ]);

    if (logsSnap) {
      for (const logDoc of logsSnap.docs) {
        const parsed = parsePolicyConsentLogDoc(logDoc.data());
        if (!parsed) continue;
        if (parsed.version === version) {
          current = pickNewer(current, parsed);
        } else {
          previous = pickNewer(previous, parsed);
        }
      }
    }

    if (ready) {
      const agrRef = doc(
        db,
        'restaurants',
        PLATFORM_CONFIG_SHOP_ID,
        'orders',
        getPolicyAgreementDocId(uid, version)
      );
      const snap = await getDoc(agrRef).catch(() => null);
      if (snap?.exists()) {
        const parsed = parsePolicyAgreementData(snap.data());
        if (parsed && parsed.version === version) {
          current = pickNewer(current, parsed);
        }
      } else if (current) {
        await setDoc(agrRef, buildPolicyAgreementPayload({ uid }, current)).catch(() => {
          // non-blocking summary backfill
        });
      }
    }

    if (current) {
      saveLocalPolicyAgreement(current);
      return { current, previous };
    }

    // Legacy user check: check owner subscription or legacy order docs if user previously accepted an older version
    if (!previous && ready) {
      const subSnap = await getDoc(
        doc(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID, 'orders', getUserSubDocId(uid))
      ).catch(() => null);
      if (subSnap?.exists()) {
        const subParsed = parseUserSubOrderData(subSnap.id, subSnap.data());
        if (subParsed && subParsed.createdAtMs > 0) {
          previous = {
            uid,
            version: 'legacy',
            acceptedAtMs: subParsed.createdAtMs,
            policies: ['privacy', 'terms', 'billing', 'acceptableUse'],
          };
        }
      }
    }

    return { current: null, previous };
  } catch {
    return { current, previous };
  }
}

export async function fetchUserPolicyAgreement(
  uid: string,
  version: string = CURRENT_POLICY_VERSION
): Promise<UserPolicyAgreement | null> {
  const state = await fetchUserPolicyAgreementState(uid, version);
  return state.current;
}

export interface RecordPolicyAgreementOptions {
  version?: string;
  acceptedLanguage?: PolicyLanguage;
  acceptanceSource?: PolicyAcceptanceSource;
}

export async function recordUserPolicyAgreement(
  user: { uid: string; email?: string | null; displayName?: string | null },
  versionOrOptions: string | RecordPolicyAgreementOptions = CURRENT_POLICY_VERSION
): Promise<UserPolicyAgreement> {
  const opts: RecordPolicyAgreementOptions =
    typeof versionOrOptions === 'string'
      ? { version: versionOrOptions }
      : versionOrOptions;
  const version = opts.version || CURRENT_POLICY_VERSION;
  const acceptedLanguage: PolicyLanguage = opts.acceptedLanguage || 'en';
  const acceptanceSource: PolicyAcceptanceSource = opts.acceptanceSource || 'post_auth_gate';
  const userAgent =
    typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
      ? navigator.userAgent.slice(0, 200)
      : '';
  const nowMs = Date.now();

  const existingLocal = getLocalPolicyAgreement(user.uid, version);
  const agreement: UserPolicyAgreement = existingLocal
    ? {
        ...existingLocal,
        acceptedLanguage: existingLocal.acceptedLanguage || acceptedLanguage,
        acceptanceSource: existingLocal.acceptanceSource || acceptanceSource,
        userAgent: existingLocal.userAgent || userAgent,
      }
    : {
        uid: user.uid,
        version,
        acceptedAtMs: nowMs,
        policies: ['privacy', 'terms', 'billing', 'acceptableUse'],
        acceptedLanguage,
        acceptanceSource,
        userAgent,
      };
  saveLocalPolicyAgreement(agreement);

  // 1. Write append-only immutable server-timestamped audit document in /policyConsentLogs
  const logId = `${sanitizeCode(user.uid, 'user', 56)}_${sanitizeCode(version, 'v1', 24)}_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 6)}`.slice(
    0,
    BLUEPRINT_LIMITS.ID_MAX
  );
  const logRef = doc(db, 'policyConsentLogs', logId);
  try {
    await setDoc(logRef, {
      uid: user.uid,
      policyVersion: version,
      policies: agreement.policies,
      acceptedLanguage,
      acceptanceSource,
      userAgent,
      policyAcceptedAtMs: agreement.acceptedAtMs,
      acceptedAt: serverTimestamp(),
    });
    const writtenSnap = await getDoc(logRef).catch(() => null);
    if (writtenSnap?.exists()) {
      const parsedLog = parsePolicyConsentLogDoc(writtenSnap.data());
      if (parsedLog) {
        agreement.acceptedAtMs = parsedLog.acceptedAtMs;
        saveLocalPolicyAgreement(agreement);
      }
    }
  } catch (err) {
    // Non-blocking fallback, but report structured context in logs if rules fail
    console.warn('Policy consent audit log write warning:', err);
  }

  // 2. Keep fast-lookup summary document in sync for backward compatibility
  try {
    const ready = await isPlatformConfigShopReady();
    if (ready) {
      const agrRef = doc(
        db,
        'restaurants',
        PLATFORM_CONFIG_SHOP_ID,
        'orders',
        getPolicyAgreementDocId(user.uid, version)
      );
      const snap = await getDoc(agrRef);
      if (snap.exists()) {
        const parsed = parsePolicyAgreementData(snap.data());
        if (parsed && parsed.version === version) {
          const merged: UserPolicyAgreement = {
            ...parsed,
            acceptedLanguage: parsed.acceptedLanguage || agreement.acceptedLanguage,
            acceptanceSource: parsed.acceptanceSource || agreement.acceptanceSource,
            userAgent: parsed.userAgent || agreement.userAgent,
          };
          saveLocalPolicyAgreement(merged);
          return merged;
        }
      } else {
        await setDoc(agrRef, buildPolicyAgreementPayload(user, agreement));
      }
    }
  } catch {
    // Non-blocking: local acceptance & audit log still let verified user proceed smoothly
  }

  return agreement;
}

function buildPlanOrderPayload(plans: PlatformPlansConfig) {
  return {
    restaurantId: PLATFORM_CONFIG_SHOP_ID,
    orderNumber: 'SYS-PLAN',
    tableCode: 'ADMIN',
    guestLabel: 'Platform Plans',
    note: clampString(
      `free:${plans.free.monthlyPriceMmk}|pro:${plans.pro.monthlyPriceMmk}`,
      BLUEPRINT_LIMITS.ORDER_NOTE_MAX
    ),
    items: [
      {
        itemId: 'sys-plan',
        name: 'Platform Plans Config',
        price: 0,
        quantity: 1,
        note: 'v1',
      },
      {
        type: 'platform_plans_v1',
        plans,
      },
    ],
    totalAmount: 0,
    currency: 'MMK' as const,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildUserSubOrderPayload(sub: UserSubscription) {
  return {
    restaurantId: PLATFORM_CONFIG_SHOP_ID,
    orderNumber: 'SYS-USER',
    tableCode: 'ADMIN',
    guestLabel:
      clampString(sub.displayName || sub.email || 'Owner', BLUEPRINT_LIMITS.GUEST_LABEL_MAX) ||
      'Owner',
    note: clampString(`${sub.plan}|${sub.status}`, BLUEPRINT_LIMITS.ORDER_NOTE_MAX),
    items: [
      {
        itemId: 'sys-user',
        name: clampString(sub.email || sub.uid, BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Owner',
        price: 0,
        quantity: 1,
        note: sub.plan,
      },
      {
        type: 'user_subscription_v1',
        uid: sub.uid,
        email: clampString(sub.email, BLUEPRINT_LIMITS.EMAIL_MAX),
        displayName:
          clampString(sub.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Shop Owner',
        plan: sub.plan,
        status: sub.status,
        expiresAtMs: sub.expiresAtMs,
        adminNote: clampString(sub.adminNote, 240),
        createdAtMs: sub.createdAtMs,
        updatedAtMs: sub.updatedAtMs,
      },
    ],
    totalAmount: 0,
    currency: 'MMK' as const,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildUserProfileSyncPayload(user: {
  uid: string;
  email?: string | null;
  displayName?: string | null;
}) {
  const email = clampString(user.email || '', BLUEPRINT_LIMITS.EMAIL_MAX);
  const displayName = clampString(user.displayName || '', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  return {
    restaurantId: PLATFORM_CONFIG_SHOP_ID,
    orderNumber: 'SYS-PROF',
    tableCode: 'PROFILE',
    guestLabel:
      clampString(displayName || email || 'Google User', BLUEPRINT_LIMITS.GUEST_LABEL_MAX) ||
      'Google User',
    note: clampString(email || user.uid, BLUEPRINT_LIMITS.ORDER_NOTE_MAX),
    items: [
      {
        itemId: 'sys-prof',
        name: clampString(email || displayName || 'Profile Sync', BLUEPRINT_LIMITS.ITEM_NAME_MAX) || 'Profile Sync',
        price: 0,
        quantity: 1,
        note: 'profile',
      },
      {
        type: 'user_profile_v1',
        uid: user.uid,
        email,
        displayName,
        updatedAtMs: Date.now(),
      },
    ],
    totalAmount: 0,
    currency: 'MMK' as const,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

const SYS_USER_INDEX_DOC_ID = 'user-index-v1';

function hashEmailForDocId(email: string): string {
  const normalized = email.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function getAdminGrantDocId(target: { uid?: string; email?: string }): string {
  if (target.uid && target.uid.trim()) {
    return `sys-adm-${sanitizeCode(target.uid, 'user', 110)}`;
  }
  return `sys-adm-m-${hashEmailForDocId(target.email || '')}`;
}

export function getCoAdminVaultShopId(uid: string): string {
  return `sys-admin-${sanitizeCode(uid, 'admin', 110)}`;
}

function buildUserIndexPayload(uids: string[]) {
  const uniqueUids = Array.from(new Set(uids.filter((u) => Boolean(u && u.trim())))).slice(0, 500);
  return {
    restaurantId: PLATFORM_CONFIG_SHOP_ID,
    orderNumber: 'SYS-INDEX',
    tableCode: 'ADMIN',
    guestLabel: 'User Directory Index',
    note: `count:${uniqueUids.length}`,
    items: [
      {
        itemId: 'sys-index',
        name: 'User Directory Index',
        price: 0,
        quantity: 1,
        note: 'v1',
      },
      {
        type: 'user_index_v1',
        uids: uniqueUids,
        updatedAtMs: Date.now(),
      },
    ],
    totalAmount: 0,
    currency: 'MMK' as const,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function parseUserIndexData(data: unknown): string[] {
  if (!data || typeof data !== 'object') return [];
  const order = data as { orderNumber?: unknown; items?: unknown };
  if (order.orderNumber !== 'SYS-INDEX' || !Array.isArray(order.items) || order.items.length < 2) {
    return [];
  }
  const entry = order.items[1] as { uids?: unknown } | undefined;
  if (!entry || !Array.isArray(entry.uids)) return [];
  return entry.uids.filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
}

interface VerifiedAdminContext {
  rootOwnerId: string | null;
  grants: AdminGrantRecord[];
  verifiedVaultIds: string[];
  shopsByOwner: Map<string, Restaurant[]>;
}

function extractVerifiedAdminContextFromDocs(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>
): VerifiedAdminContext {
  const sysPlatformDoc = docs.find((d) => d.id === PLATFORM_CONFIG_SHOP_ID);
  const rootOwnerId =
    sysPlatformDoc && typeof sysPlatformDoc.data()?.ownerId === 'string'
      ? (sysPlatformDoc.data().ownerId as string)
      : null;

  const grants: AdminGrantRecord[] = [];
  const grantedUids = new Set<string>();
  const shopsByOwner = new Map<string, Restaurant[]>();

  for (const d of docs) {
    const raw = d.data();
    if (
      d.id.startsWith('sys-adm-') &&
      rootOwnerId &&
      raw.ownerId === rootOwnerId &&
      raw.cuisine === 'PlatformAdminGrant' &&
      raw.isActive === true
    ) {
      const uid = typeof raw.tagline === 'string' ? raw.tagline.trim() : '';
      const email =
        typeof raw.coverImage === 'string' ? raw.coverImage.trim().toLowerCase() : '';
      const displayName = typeof raw.name === 'string' ? raw.name.trim() : 'Admin User';
      const grantedBy = typeof raw.city === 'string' ? raw.city.trim() : 'Primary Admin';
      const grantedAtMs =
        getTimestampMillis(raw.updatedAt as { toMillis?: () => number } | undefined) ||
        getTimestampMillis(raw.createdAt as { toMillis?: () => number } | undefined);

      if (uid || email) {
        grants.push({
          docId: d.id,
          uid,
          email,
          displayName,
          grantedBy,
          grantedAtMs,
        });
        if (uid) grantedUids.add(uid);
      }
      continue;
    }

    if (!isSystemShopId(d.id)) {
      const shop: Restaurant = {
        id: d.id,
        ...(raw as Omit<Restaurant, 'id'>),
      };
      const existing = shopsByOwner.get(shop.ownerId) || [];
      existing.push(shop);
      shopsByOwner.set(shop.ownerId, existing);
    }
  }

  const verifiedVaultIds: string[] = [];
  if (sysPlatformDoc && sysPlatformDoc.data()?.isActive === true) {
    verifiedVaultIds.push(PLATFORM_CONFIG_SHOP_ID);
  }

  for (const d of docs) {
    if (!d.id.startsWith('sys-admin-')) continue;
    const raw = d.data();
    const ownerId = typeof raw.ownerId === 'string' ? raw.ownerId : '';
    const isVerifiedGrantOwner =
      Boolean(ownerId) &&
      d.id === getCoAdminVaultShopId(ownerId) &&
      (ownerId === rootOwnerId || grantedUids.has(ownerId));
    if (isVerifiedGrantOwner && raw.isActive === true && !verifiedVaultIds.includes(d.id)) {
      verifiedVaultIds.push(d.id);
    }
  }

  return { rootOwnerId, grants, verifiedVaultIds, shopsByOwner };
}

async function fetchVerifiedAdminContext(): Promise<VerifiedAdminContext> {
  try {
    const snap = await getDocs(
      query(collection(db, 'restaurants'), where('isActive', '==', true), limit(250))
    );
    return extractVerifiedAdminContextFromDocs(
      snap.docs.map((d) => ({ id: d.id, data: () => d.data() as Record<string, unknown> }))
    );
  } catch {
    return {
      rootOwnerId: null,
      grants: [],
      verifiedVaultIds: [PLATFORM_CONFIG_SHOP_ID],
      shopsByOwner: new Map(),
    };
  }
}

async function isPlatformConfigShopReady(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID));
    return snap.exists() && snap.data()?.isActive === true;
  } catch {
    return false;
  }
}

async function ensureCoAdminVaultShop(adminUser: User): Promise<string | null> {
  const vaultId = getCoAdminVaultShopId(adminUser.uid);
  try {
    const vaultRef = doc(db, 'restaurants', vaultId);
    const snap = await getDoc(vaultRef);
    if (!snap.exists()) {
      await setDoc(vaultRef, {
        ownerId: adminUser.uid,
        name: clampString(adminUser.displayName || 'Co-Admin Vault', 80) || 'Co-Admin Vault',
        tagline: adminUser.uid,
        cuisine: 'PlatformVault',
        city: 'System',
        currency: 'MMK',
        coverImage: clampString((adminUser.email || '').toLowerCase(), 300),
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.ownerId === adminUser.uid && snap.data()?.isActive !== true) {
      await updateDoc(vaultRef, {
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    }
    return vaultId;
  } catch {
    return null;
  }
}

export function subscribeToUserAdminAccess(
  user: User,
  onChange: (access: { isAdmin: boolean; isPrimaryAdmin: boolean }) => void
): Unsubscribe {
  if (isAdminEmail(user.email)) {
    onChange({ isAdmin: true, isPrimaryAdmin: true });
    return () => {};
  }

  const normalizedEmail = (user.email || '').trim().toLowerCase();
  const q = query(collection(db, 'restaurants'), where('isActive', '==', true), limit(250));

  return onSnapshot(
    q,
    (snap) => {
      const ctx = extractVerifiedAdminContextFromDocs(
        snap.docs.map((d) => ({ id: d.id, data: () => d.data() as Record<string, unknown> }))
      );
      const matched = ctx.grants.some(
        (g) => g.uid === user.uid || (Boolean(normalizedEmail) && g.email === normalizedEmail)
      );
      onChange({ isAdmin: matched, isPrimaryAdmin: false });
    },
    () => {
      onChange({ isAdmin: false, isPrimaryAdmin: false });
    }
  );
}

export async function grantAdminAccess(
  primaryAdminUser: User,
  input: { uid?: string; email: string; displayName?: string }
): Promise<AdminGrantRecord> {
  if (!isAdminEmail(primaryAdminUser.email)) {
    throw new Error('Only the Primary Admin can grant Admin Access.');
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const targetUid = (input.uid || '').trim();
  if (!normalizedEmail && !targetUid) {
    throw new Error('Please provide a valid Gmail address or user account.');
  }
  if (normalizedEmail && isAdminEmail(normalizedEmail)) {
    throw new Error('This account already has Primary Admin access.');
  }

  await ensurePlatformConfigShop(primaryAdminUser);

  const docId = getAdminGrantDocId({ uid: targetUid, email: normalizedEmail });
  const path = `restaurants/${docId}`;
  const docRef = doc(db, 'restaurants', docId);
  const displayName =
    clampString(input.displayName || normalizedEmail.split('@')[0] || 'Admin User', 80) ||
    'Admin User';
  const grantedBy =
    clampString(primaryAdminUser.email || primaryAdminUser.uid, 60) || 'Primary Admin';

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, {
        ownerId: primaryAdminUser.uid,
        name: displayName,
        tagline: clampString(targetUid, 160),
        cuisine: 'PlatformAdminGrant',
        city: grantedBy,
        currency: 'MMK',
        coverImage: clampString(normalizedEmail, 300),
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        name: displayName,
        tagline: clampString(targetUid, 160),
        cuisine: 'PlatformAdminGrant',
        city: grantedBy,
        currency: 'MMK',
        coverImage: clampString(normalizedEmail, 300),
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      docId,
      uid: targetUid,
      email: normalizedEmail,
      displayName,
      grantedBy,
      grantedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeAdminAccess(
  primaryAdminUser: User,
  input: { docId?: string; uid?: string; email?: string }
): Promise<void> {
  if (!isAdminEmail(primaryAdminUser.email)) {
    throw new Error('Only the Primary Admin can revoke Admin Access.');
  }
  if (input.email && isAdminEmail(input.email)) {
    throw new Error('Primary Admin access cannot be revoked.');
  }

  const normalizedEmail = (input.email || '').trim().toLowerCase();
  const targetUid = (input.uid || '').trim();
  const ctx = await fetchVerifiedAdminContext();

  const matchingDocIds = new Set<string>();
  if (input.docId) matchingDocIds.add(input.docId);
  for (const grant of ctx.grants) {
    if (
      (targetUid && grant.uid === targetUid) ||
      (normalizedEmail && grant.email === normalizedEmail)
    ) {
      matchingDocIds.add(grant.docId);
    }
  }

  try {
    for (const id of matchingDocIds) {
      await deleteDoc(doc(db, 'restaurants', id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `restaurants/${input.docId || 'sys-adm'}`);
  }
}

export async function ensurePlatformConfigShop(adminUser: User): Promise<boolean> {
  if (!isAdminEmail(adminUser.email)) {
    const vaultId = await ensureCoAdminVaultShop(adminUser);
    return Boolean(vaultId);
  }

  const existingPromise = pendingEnsurePlatform.get(adminUser.uid);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const shopRef = doc(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID);
      const shopSnap = await getDoc(shopRef);

      if (!shopSnap.exists()) {
        await setDoc(shopRef, {
          ownerId: adminUser.uid,
          name: 'Table Tap Platform',
          tagline: 'System Configuration',
          cuisine: 'Platform',
          city: 'System',
          currency: 'MMK',
          coverImage: '',
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (shopSnap.data()?.ownerId === adminUser.uid && shopSnap.data()?.isActive !== true) {
        await updateDoc(shopRef, {
          isActive: true,
          updatedAt: serverTimestamp(),
        });
      }

      const planRef = doc(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID, 'orders', PLATFORM_PLAN_DOC_ID);
      const planSnap = await getDoc(planRef);
      if (!planSnap.exists()) {
        const initialPlans = sanitizePlatformPlans({
          ...DEFAULT_PLATFORM_PLANS,
          updatedAtMs: Date.now(),
          updatedBy: adminUser.email || adminUser.uid,
        });
        await setDoc(planRef, buildPlanOrderPayload(initialPlans));
        cachedPlatformPlans = { data: initialPlans, fetchedAt: Date.now() };
      }

      const adminSubRef = doc(
        db,
        'restaurants',
        PLATFORM_CONFIG_SHOP_ID,
        'orders',
        getUserSubDocId(adminUser.uid)
      );
      const adminSubSnap = await getDoc(adminSubRef);
      if (!adminSubSnap.exists()) {
        const now = Date.now();
        await setDoc(
          adminSubRef,
          buildUserSubOrderPayload({
            uid: adminUser.uid,
            email: adminUser.email || '',
            displayName: adminUser.displayName || 'Platform Admin',
            plan: 'pro',
            status: 'active',
            expiresAtMs: null,
            adminNote: 'Platform Administrator',
            createdAtMs: now,
            updatedAtMs: now,
          })
        );
      } else {
        const existingAdmin = parseUserSubOrderData(adminSubSnap.id, adminSubSnap.data());
        const latestEmail = clampString(adminUser.email || '', BLUEPRINT_LIMITS.EMAIL_MAX);
        const latestName = clampString(adminUser.displayName || '', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
        const needsEmailSync = Boolean(latestEmail && existingAdmin?.email !== latestEmail);
        const needsNameSync = Boolean(
          latestName &&
            (!existingAdmin?.displayName ||
              existingAdmin.displayName === 'Platform Admin' ||
              existingAdmin.displayName === 'Shop Owner')
        );
        if (existingAdmin && (needsEmailSync || needsNameSync)) {
          const currentStatus = adminSubSnap.data()?.status;
          if (currentStatus !== 'cancelled' && currentStatus !== 'paid') {
            await updateDoc(adminSubRef, {
              status: 'cancelled',
              updatedAt: serverTimestamp(),
            });
          }
          await deleteDoc(adminSubRef);
          await setDoc(
            adminSubRef,
            buildUserSubOrderPayload({
              ...existingAdmin,
              email: latestEmail || existingAdmin.email,
              displayName: latestName || existingAdmin.displayName,
              updatedAtMs: Date.now(),
            })
          );
        }
      }

      return true;
    } catch (error) {
      console.error('Could not initialize platform config anchor:', error);
      return false;
    }
  })().finally(() => {
    pendingEnsurePlatform.delete(adminUser.uid);
  });

  pendingEnsurePlatform.set(adminUser.uid, task);
  return task;
}

export async function fetchPlatformPlans(forceRefresh: boolean = false): Promise<PlatformPlansConfig> {
  if (!forceRefresh && cachedPlatformPlans && Date.now() - cachedPlatformPlans.fetchedAt < SYS_PLAN_CACHE_MS) {
    return cachedPlatformPlans.data;
  }
  const ctx = await fetchVerifiedAdminContext();
  if (ctx.verifiedVaultIds.length === 0) {
    return sanitizePlatformPlans(DEFAULT_PLATFORM_PLANS);
  }
  try {
    const snaps = await Promise.all(
      ctx.verifiedVaultIds.map((vaultId) =>
        getDoc(doc(db, 'restaurants', vaultId, 'orders', PLATFORM_PLAN_DOC_ID)).catch(() => null)
      )
    );
    let newest: PlatformPlansConfig | null = null;
    for (const snap of snaps) {
      if (!snap || !snap.exists()) continue;
      const parsed = parsePlanOrderData(snap.data());
      if (parsed && (!newest || parsed.updatedAtMs > newest.updatedAtMs)) {
        newest = parsed;
      }
    }
    const result = newest || sanitizePlatformPlans(DEFAULT_PLATFORM_PLANS);
    cachedPlatformPlans = { data: result, fetchedAt: Date.now() };
    return result;
  } catch {
    return sanitizePlatformPlans(DEFAULT_PLATFORM_PLANS);
  }
}

export function subscribeToPlatformPlans(
  onChange: (plans: PlatformPlansConfig) => void
): Unsubscribe {
  let active = true;
  let innerUnsubs: Unsubscribe[] = [];

  void fetchVerifiedAdminContext().then((ctx) => {
    if (!active) return;
    if (ctx.verifiedVaultIds.length === 0) {
      onChange(sanitizePlatformPlans(DEFAULT_PLATFORM_PLANS));
      return;
    }

    const latestByVault = new Map<string, PlatformPlansConfig>();
    const emitNewest = () => {
      if (!active) return;
      let newest: PlatformPlansConfig | null = null;
      for (const p of latestByVault.values()) {
        if (!newest || p.updatedAtMs > newest.updatedAtMs) {
          newest = p;
        }
      }
      const nextPlans = newest || sanitizePlatformPlans(DEFAULT_PLATFORM_PLANS);
      cachedPlatformPlans = { data: nextPlans, fetchedAt: Date.now() };
      onChange(nextPlans);
    };

    innerUnsubs = ctx.verifiedVaultIds.map((vaultId) =>
      onSnapshot(
        doc(db, 'restaurants', vaultId, 'orders', PLATFORM_PLAN_DOC_ID),
        (snap) => {
          if (!active) return;
          const parsed = snap.exists() ? parsePlanOrderData(snap.data()) : null;
          if (parsed) latestByVault.set(vaultId, parsed);
          else latestByVault.delete(vaultId);
          emitNewest();
        },
        () => {
          emitNewest();
        }
      )
    );
  });

  return () => {
    active = false;
    innerUnsubs.forEach((u) => u());
  };
}

export async function savePlatformPlans(
  plans: PlatformPlansConfig,
  actingAdmin: User | string
): Promise<PlatformPlansConfig> {
  const adminEmail =
    typeof actingAdmin === 'string' ? actingAdmin : actingAdmin.email || actingAdmin.uid;
  let targetShopId = PLATFORM_CONFIG_SHOP_ID;

  if (typeof actingAdmin !== 'string' && !isAdminEmail(actingAdmin.email)) {
    const vaultId = await ensureCoAdminVaultShop(actingAdmin);
    if (!vaultId) {
      throw new Error('Could not initialize admin workspace for saving plans.');
    }
    targetShopId = vaultId;
  }

  const path = `restaurants/${targetShopId}/orders/${PLATFORM_PLAN_DOC_ID}`;
  const docRef = doc(db, 'restaurants', targetShopId, 'orders', PLATFORM_PLAN_DOC_ID);
  const sanitized = sanitizePlatformPlans({
    ...plans,
    updatedAtMs: Date.now(),
    updatedBy: adminEmail || 'admin',
  });

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const currentStatus = snap.data()?.status;
      if (currentStatus !== 'cancelled' && currentStatus !== 'paid') {
        await updateDoc(docRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      }
      await deleteDoc(docRef);
    }

    await setDoc(docRef, buildPlanOrderPayload(sanitized));
    cachedPlatformPlans = { data: sanitized, fetchedAt: Date.now() };
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function buildDefaultUserSubscription(user: {
  uid: string;
  email?: string | null;
  displayName?: string | null;
}): UserSubscription {
  const now = Date.now();
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || 'Shop Owner',
    plan: isAdminEmail(user.email) ? 'pro' : 'free',
    status: 'active',
    expiresAtMs: null,
    adminNote: '',
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function ensureOwnerSubscription(user: User): Promise<void> {
  const existing = pendingEnsureSubs.get(user.uid);
  if (existing) return existing;

  const task = (async () => {
    try {
      const ready = await isPlatformConfigShopReady();
      if (!ready) return;

      const subRef = doc(
        db,
        'restaurants',
        PLATFORM_CONFIG_SHOP_ID,
        'orders',
        getUserSubDocId(user.uid)
      );
      const snap = await getDoc(subRef);
      if (!snap.exists()) {
        await setDoc(subRef, buildUserSubOrderPayload(buildDefaultUserSubscription(user)));
      } else {
        const existingSub = parseUserSubOrderData(snap.id, snap.data());
        const googleEmail = (user.email || '').trim();
        const googleName = (user.displayName || '').trim();
        const needsProfileSync =
          (Boolean(googleEmail) || Boolean(googleName)) &&
          (!existingSub?.email ||
            !existingSub?.displayName ||
            existingSub.displayName === 'Shop Owner' ||
            existingSub.displayName === 'Pending Google Sign-In' ||
            existingSub.displayName.endsWith(' Owner'));

        if (needsProfileSync) {
          const profRef = doc(
            db,
            'restaurants',
            PLATFORM_CONFIG_SHOP_ID,
            'orders',
            getUserProfileSyncDocId(user.uid)
          );
          const profSnap = await getDoc(profRef);
          if (!profSnap.exists()) {
            await setDoc(profRef, buildUserProfileSyncPayload(user));
          }
        }
      }
    } catch {
      // Non-blocking: falls back to Free Plan defaults if rules or network prevent registration
    }
  })().finally(() => {
    pendingEnsureSubs.delete(user.uid);
  });

  pendingEnsureSubs.set(user.uid, task);
  return task;
}

export function subscribeToOwnerSubscription(
  user: User,
  onChange: (sub: UserSubscription) => void
): Unsubscribe {
  let active = true;
  let innerUnsubs: Unsubscribe[] = [];
  const fallback = buildDefaultUserSubscription(user);
  const subDocId = getUserSubDocId(user.uid);

  void fetchVerifiedAdminContext().then((ctx) => {
    if (!active) return;
    if (ctx.verifiedVaultIds.length === 0) {
      onChange(fallback);
      return;
    }

    const latestByVault = new Map<string, UserSubscription>();
    const emitNewest = () => {
      if (!active) return;
      let newest: UserSubscription | null = null;
      for (const s of latestByVault.values()) {
        if (!newest || s.updatedAtMs > newest.updatedAtMs) {
          newest = s;
        }
      }
      onChange(newest || fallback);
    };

    innerUnsubs = ctx.verifiedVaultIds.map((vaultId) =>
      onSnapshot(
        doc(db, 'restaurants', vaultId, 'orders', subDocId),
        (snap) => {
          if (!active) return;
          const parsed = snap.exists() ? parseUserSubOrderData(snap.id, snap.data()) : null;
          if (parsed) latestByVault.set(vaultId, parsed);
          else latestByVault.delete(vaultId);
          emitNewest();
        },
        () => {
          emitNewest();
        }
      )
    );
  });

  return () => {
    active = false;
    innerUnsubs.forEach((u) => u());
  };
}

export async function fetchOwnerEffectivePlan(
  ownerId: string,
  plans?: PlatformPlansConfig,
  restaurantId?: string
): Promise<{
  plan: PlanConfig;
  planKey: PlanKey;
  isLifetimePro: boolean;
  isShopAllowedByPlan: boolean;
}> {
  const resolvedPlans = plans || (await fetchPlatformPlans());
  const ctx = await fetchVerifiedAdminContext();

  const resolveShopAllowance = async (resolvedPlan: PlanConfig): Promise<boolean> => {
    if (!restaurantId || resolvedPlan.maxShops < 0) return true;
    if (resolvedPlan.maxShops === 0) return false;
    try {
      const q = query(
        collection(db, 'restaurants'),
        where('ownerId', '==', ownerId),
        where('isActive', '==', true),
        limit(25)
      );
      const snap = await getDocs(q);
      const activeShops = snap.docs
        .filter((d) => !isSystemShopId(d.id))
        .map((d) => ({
          id: d.id,
          ...(d.data() as Pick<Restaurant, 'isActive' | 'createdAt'>),
        }));
      const allowedSet = getAllowedShopIdsByPlan(activeShops, resolvedPlan.maxShops);
      return allowedSet === null || allowedSet.has(restaurantId);
    } catch {
      return true;
    }
  };

  if (ctx.verifiedVaultIds.length === 0) {
    const isShopAllowedByPlan = await resolveShopAllowance(resolvedPlans.free);
    return {
      plan: resolvedPlans.free,
      planKey: 'free',
      isLifetimePro: false,
      isShopAllowedByPlan,
    };
  }
  try {
    const subDocId = getUserSubDocId(ownerId);
    const snaps = await Promise.all(
      ctx.verifiedVaultIds.map((vaultId) =>
        getDoc(doc(db, 'restaurants', vaultId, 'orders', subDocId)).catch(() => null)
      )
    );
    let newestSub: UserSubscription | null = null;
    for (const snap of snaps) {
      if (!snap || !snap.exists()) continue;
      const parsed = parseUserSubOrderData(snap.id, snap.data());
      if (parsed && (!newestSub || parsed.updatedAtMs > newestSub.updatedAtMs)) {
        newestSub = parsed;
      }
    }
    const { effectivePlan } = resolveEffectivePlanKey(newestSub);
    const isLifetimePro = effectivePlan === 'pro' && newestSub?.expiresAtMs === null;
    const activePlan = effectivePlan === 'pro' ? resolvedPlans.pro : resolvedPlans.free;
    const isShopAllowedByPlan = await resolveShopAllowance(activePlan);
    const result = {
      plan: activePlan,
      planKey: effectivePlan,
      isLifetimePro,
      isShopAllowedByPlan,
    };
    ownerEffectivePlanCache.set(`${ownerId}:${restaurantId || ''}`, {
      data: result,
      fetchedAt: Date.now(),
    });
    return result;
  } catch {
    const isShopAllowedByPlan = await resolveShopAllowance(resolvedPlans.free);
    return {
      plan: resolvedPlans.free,
      planKey: 'free',
      isLifetimePro: false,
      isShopAllowedByPlan,
    };
  }
}

export async function fetchAdminDashboardData(actingUser?: User): Promise<{
  plans: PlatformPlansConfig;
  users: AdminUserSummary[];
  grants: AdminGrantRecord[];
}> {
  let ctx = await fetchVerifiedAdminContext();
  if (!ctx.rootOwnerId && !ctx.verifiedVaultIds.includes(PLATFORM_CONFIG_SHOP_ID)) {
    return {
      plans: sanitizePlatformPlans(DEFAULT_PLATFORM_PLANS),
      users: [],
      grants: [],
    };
  }

  // Upgrade restaurants list to include paused/inactive shops when admin rules are deployed
  const [allRestaurantsSnap, ownersSnap, rootGallerySnap] = await Promise.all([
    getDocs(query(collection(db, 'restaurants'), limit(500))).catch(() => null),
    getDocs(query(collection(db, 'owners'), limit(500))).catch(() => null),
    getDocs(query(collection(db, 'galleryImages'), limit(500))).catch(() => null),
  ]);
  if (allRestaurantsSnap && allRestaurantsSnap.docs.length > 0) {
    ctx = extractVerifiedAdminContextFromDocs(
      allRestaurantsSnap.docs.map((d) => ({
        id: d.id,
        data: () => d.data() as Record<string, unknown>,
      }))
    );
  }

  const ownerMetaMap = new Map<
    string,
    {
      displayName: string;
      email: string;
      createdAtMs: number;
      updatedAtMs: number;
      lastActiveAtMs: number;
    }
  >();
  if (ownersSnap) {
    for (const d of ownersSnap.docs) {
      const raw = d.data() as Record<string, unknown>;
      const uid = typeof raw.uid === 'string' && raw.uid.trim() ? raw.uid.trim() : d.id;
      ownerMetaMap.set(uid, {
        displayName: typeof raw.displayName === 'string' ? raw.displayName.trim() : '',
        email: typeof raw.email === 'string' ? raw.email.trim() : '',
        createdAtMs: getTimestampMillis(raw.createdAt as { toMillis?: () => number } | undefined),
        updatedAtMs: getTimestampMillis(raw.updatedAt as { toMillis?: () => number } | undefined),
        lastActiveAtMs: getTimestampMillis(
          raw.lastActiveAt as { toMillis?: () => number } | undefined
        ),
      });
    }
  }

  const rootGalleryCountByOwner = new Map<string, number>();
  if (rootGallerySnap) {
    for (const d of rootGallerySnap.docs) {
      const ownerId = (d.data() as { ownerId?: unknown }).ownerId;
      if (typeof ownerId === 'string' && ownerId.trim()) {
        const key = ownerId.trim();
        rootGalleryCountByOwner.set(key, (rootGalleryCountByOwner.get(key) || 0) + 1);
      }
    }
  }

  const isPrimary = actingUser ? isAdminEmail(actingUser.email) : true;
  let plans = sanitizePlatformPlans(DEFAULT_PLATFORM_PLANS);
  const subMap = new Map<string, UserSubscription>();
  const profMap = new Map<string, UserProfileSyncRecord>();
  const agrMap = new Map<string, UserPolicyAgreement>();

  const mergeSub = (candidate: UserSubscription) => {
    const existing = subMap.get(candidate.uid);
    if (!existing || candidate.updatedAtMs >= existing.updatedAtMs) {
      subMap.set(candidate.uid, candidate);
    }
  };

  const mergeAgr = (candidate: UserPolicyAgreement) => {
    const existing = agrMap.get(candidate.uid);
    if (!existing) {
      agrMap.set(candidate.uid, candidate);
      return;
    }
    const isNewer = candidate.acceptedAtMs > existing.acceptedAtMs;
    const isSameOrNewerWithMoreMeta =
      candidate.acceptedAtMs >= existing.acceptedAtMs &&
      Boolean(candidate.acceptedLanguage) &&
      !existing.acceptedLanguage;
    if (isNewer || isSameOrNewerWithMoreMeta) {
      agrMap.set(candidate.uid, {
        ...existing,
        ...candidate,
        acceptedLanguage: candidate.acceptedLanguage || existing.acceptedLanguage,
        acceptanceSource: candidate.acceptanceSource || existing.acceptanceSource,
      });
    } else if (!existing.acceptedLanguage && candidate.acceptedLanguage) {
      agrMap.set(candidate.uid, {
        ...existing,
        acceptedLanguage: candidate.acceptedLanguage,
        acceptanceSource: existing.acceptanceSource || candidate.acceptanceSource,
      });
    }
  };

  // Query immutable policyConsentLogs for authoritative server-timestamped consent records
  const consentLogsPromise = getDocs(
    query(collection(db, 'policyConsentLogs'), limit(500))
  ).catch(() => null);

  if (isPrimary) {
    const ordersPath = `restaurants/${PLATFORM_CONFIG_SHOP_ID}/orders`;
    const sysSnap = await getDocs(
      query(
        collection(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID, 'orders'),
        where('restaurantId', '==', PLATFORM_CONFIG_SHOP_ID),
        limit(500)
      )
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, ordersPath));

    let existingIndexUids: string[] = [];
    for (const d of sysSnap.docs) {
      if (d.id === PLATFORM_PLAN_DOC_ID) {
        const parsedPlans = parsePlanOrderData(d.data());
        if (parsedPlans) {
          plans = parsedPlans;
        }
        continue;
      }
      if (d.id === SYS_USER_INDEX_DOC_ID) {
        existingIndexUids = parseUserIndexData(d.data());
        continue;
      }
      const parsedAgr = parsePolicyAgreementData(d.data());
      if (parsedAgr) {
        mergeAgr(parsedAgr);
        continue;
      }
      const parsedProf = parseUserProfileSyncData(d.id, d.data());
      if (parsedProf) {
        profMap.set(parsedProf.uid, parsedProf);
        continue;
      }
      const parsedUser = parseUserSubOrderData(d.id, d.data());
      if (parsedUser) {
        mergeSub(parsedUser);
      }
    }

    // Merge newer plans & user updates from verified Co-Admin vaults
    const coVaults = ctx.verifiedVaultIds.filter((id) => id !== PLATFORM_CONFIG_SHOP_ID);
    if (coVaults.length > 0) {
      const uidsToCheck = Array.from(
        new Set([...subMap.keys(), ...profMap.keys(), ...ctx.shopsByOwner.keys(), ...ctx.grants.map((g) => g.uid).filter(Boolean)])
      );
      await Promise.all(
        coVaults.map(async (vaultId) => {
          const planSnap = await getDoc(
            doc(db, 'restaurants', vaultId, 'orders', PLATFORM_PLAN_DOC_ID)
          ).catch(() => null);
          if (planSnap?.exists()) {
            const p = parsePlanOrderData(planSnap.data());
            if (p && p.updatedAtMs > plans.updatedAtMs) {
              plans = p;
            }
          }
          await Promise.all(
            uidsToCheck.map(async (uid) => {
              const sSnap = await getDoc(
                doc(db, 'restaurants', vaultId, 'orders', getUserSubDocId(uid))
              ).catch(() => null);
              if (sSnap?.exists()) {
                const parsed = parseUserSubOrderData(sSnap.id, sSnap.data());
                if (parsed) mergeSub(parsed);
              }
            })
          );
        })
      );
    }

    // Refresh user-index-v1 if any registered UID isn't indexed yet (helps Co-Admins discover shopless users)
    const discoveredUids = Array.from(
      new Set([...subMap.keys(), ...profMap.keys(), ...ctx.shopsByOwner.keys()])
    );
    const missingFromIndex = discoveredUids.some((uid) => !existingIndexUids.includes(uid));
    if (missingFromIndex && discoveredUids.length > 0) {
      const indexRef = doc(
        db,
        'restaurants',
        PLATFORM_CONFIG_SHOP_ID,
        'orders',
        SYS_USER_INDEX_DOC_ID
      );
      void (async () => {
        try {
          const snap = await getDoc(indexRef);
          if (snap.exists()) {
            const st = snap.data()?.status;
            if (st !== 'cancelled' && st !== 'paid') {
              await updateDoc(indexRef, { status: 'cancelled', updatedAt: serverTimestamp() });
            }
            await deleteDoc(indexRef);
          }
          await setDoc(indexRef, buildUserIndexPayload(discoveredUids));
        } catch {
          // Non-blocking
        }
      })();
    }
  } else {
    // Delegated Co-Admin flow: list own vault + direct getDoc across verified vaults (100% compliant with deployed rules)
    const myVaultId = actingUser ? getCoAdminVaultShopId(actingUser.uid) : null;
    if (myVaultId && ctx.verifiedVaultIds.includes(myVaultId)) {
      const mySnap = await getDocs(
        query(
          collection(db, 'restaurants', myVaultId, 'orders'),
          where('restaurantId', '==', myVaultId),
          limit(500)
        )
      ).catch(() => null);
      if (mySnap) {
        for (const d of mySnap.docs) {
          if (d.id === PLATFORM_PLAN_DOC_ID) {
            const p = parsePlanOrderData(d.data());
            if (p && p.updatedAtMs > plans.updatedAtMs) plans = p;
          } else {
            const u = parseUserSubOrderData(d.id, d.data());
            if (u) mergeSub(u);
          }
        }
      }
    }

    const indexSnap = await getDoc(
      doc(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID, 'orders', SYS_USER_INDEX_DOC_ID)
    ).catch(() => null);
    const indexUids = indexSnap?.exists() ? parseUserIndexData(indexSnap.data()) : [];

    const candidateUids = Array.from(
      new Set([
        ...ctx.shopsByOwner.keys(),
        ...indexUids,
        ...ctx.grants.map((g) => g.uid).filter(Boolean),
        ...(actingUser ? [actingUser.uid] : []),
        ...(ctx.rootOwnerId ? [ctx.rootOwnerId] : []),
      ])
    );

    await Promise.all(
      ctx.verifiedVaultIds.map(async (vaultId) => {
        const planSnap = await getDoc(
          doc(db, 'restaurants', vaultId, 'orders', PLATFORM_PLAN_DOC_ID)
        ).catch(() => null);
        if (planSnap?.exists()) {
          const parsed = parsePlanOrderData(planSnap.data());
          if (parsed && parsed.updatedAtMs > plans.updatedAtMs) {
            plans = parsed;
          }
        }
      })
    );

    await Promise.all(
      candidateUids.map(async (uid) => {
        const [profSnap, agrSnap, ...subSnaps] = await Promise.all([
          getDoc(
            doc(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID, 'orders', getUserProfileSyncDocId(uid))
          ).catch(() => null),
          getDoc(
            doc(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID, 'orders', getPolicyAgreementDocId(uid))
          ).catch(() => null),
          ...ctx.verifiedVaultIds.map((vaultId) =>
            getDoc(doc(db, 'restaurants', vaultId, 'orders', getUserSubDocId(uid))).catch(
              () => null
            )
          ),
        ]);

        if (profSnap?.exists()) {
          const parsedProf = parseUserProfileSyncData(profSnap.id, profSnap.data());
          if (parsedProf) profMap.set(parsedProf.uid, parsedProf);
        }
        if (agrSnap?.exists()) {
          const parsedAgr = parsePolicyAgreementData(agrSnap.data());
          if (parsedAgr) mergeAgr(parsedAgr);
        }
        for (const sSnap of subSnaps) {
          if (sSnap?.exists()) {
            const parsedUser = parseUserSubOrderData(sSnap.id, sSnap.data());
            if (parsedUser) mergeSub(parsedUser);
          }
        }
      })
    );
  }

  const consentLogsSnap = await consentLogsPromise;
  if (consentLogsSnap) {
    for (const logDoc of consentLogsSnap.docs) {
      const parsedLog = parsePolicyConsentLogDoc(logDoc.data());
      if (parsedLog) mergeAgr(parsedLog);
    }
  }

  cachedPlatformPlans = { data: plans, fetchedAt: Date.now() };

  const allUids = new Set<string>([
    ...subMap.keys(),
    ...profMap.keys(),
    ...ownerMetaMap.keys(),
    ...ctx.shopsByOwner.keys(),
    ...ctx.grants.map((g) => g.uid).filter(Boolean),
  ]);
  const nowMs = Date.now();
  const users: AdminUserSummary[] = [];

  for (const uid of allUids) {
    const sub = subMap.get(uid);
    const prof = profMap.get(uid);
    const ownerMeta = ownerMetaMap.get(uid);
    const shops = (ctx.shopsByOwner.get(uid) || []).sort(
      (a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
    );

    const isPlaceholderName = (name?: string) => {
      const trimmed = (name || '').trim();
      return (
        !trimmed ||
        trimmed === 'Shop Owner' ||
        trimmed === 'Owner' ||
        trimmed === 'Pending Google Sign-In' ||
        shops.some((s) => `${s.name} Owner` === trimmed)
      );
    };

    const resolvedEmail =
      (sub?.email || '').trim() || (prof?.email || '').trim() || (ownerMeta?.email || '').trim();
    const resolvedName =
      (!isPlaceholderName(sub?.displayName) ? sub!.displayName.trim() : '') ||
      (!isPlaceholderName(prof?.displayName) ? prof!.displayName.trim() : '') ||
      (!isPlaceholderName(ownerMeta?.displayName) ? ownerMeta!.displayName.trim() : '') ||
      (resolvedEmail ? resolvedEmail.split('@')[0] : 'Pending Google Sign-In');

    const normalizedEmail = resolvedEmail.toLowerCase();
    const isPrimaryAdminUser = isAdminEmail(resolvedEmail) || uid === ctx.rootOwnerId;
    const matchedGrant = ctx.grants.find(
      (g) => g.uid === uid || (Boolean(normalizedEmail) && g.email === normalizedEmail)
    );

    const baseSub: UserSubscription = sub
      ? {
          ...sub,
          email: resolvedEmail,
          displayName: resolvedName,
        }
      : {
          uid,
          email: resolvedEmail,
          displayName: resolvedName,
          plan: isPrimaryAdminUser ? 'pro' : 'free',
          status: 'active',
          expiresAtMs: null,
          adminNote: '',
          createdAtMs:
            ownerMeta?.createdAtMs ||
            (shops[0] ? getTimestampMillis(shops[0].createdAt) || nowMs : nowMs),
          updatedAtMs:
            ownerMeta?.updatedAtMs ||
            (shops[0] ? getTimestampMillis(shops[0].updatedAt) || nowMs : nowMs),
        };

    const { effectivePlan, isExpired } = resolveEffectivePlanKey(baseSub, nowMs);
    const agr = agrMap.get(uid);
    users.push({
      ...baseSub,
      effectivePlan,
      isExpired,
      hasRegisteredSub: Boolean(sub || prof || ownerMeta),
      isPrimaryAdmin: isPrimaryAdminUser,
      hasAdminAccess: isPrimaryAdminUser || Boolean(matchedGrant),
      adminGrantedBy: matchedGrant?.grantedBy,
      adminGrantDocId: matchedGrant?.docId,
      policyAcceptedAtMs: agr?.acceptedAtMs ?? null,
      policyVersion: agr?.version ?? null,
      policyLanguage: agr?.acceptedLanguage ?? null,
      policyAcceptanceSource: agr?.acceptanceSource ?? null,
      ownerLastActiveAtMs: ownerMeta?.lastActiveAtMs || null,
      ownerCreatedAtMs: ownerMeta?.createdAtMs || null,
      ownerUpdatedAtMs: ownerMeta?.updatedAtMs || null,
      rootGalleryImagesCount: rootGalleryCountByOwner.get(uid) || 0,
      shops,
    });
  }

  users.sort((a, b) => {
    if (a.hasAdminAccess !== b.hasAdminAccess) {
      return a.hasAdminAccess ? -1 : 1;
    }
    if (a.effectivePlan !== b.effectivePlan) {
      return a.effectivePlan === 'pro' ? -1 : 1;
    }
    if (a.shops.length !== b.shops.length) {
      return b.shops.length - a.shops.length;
    }
    return b.updatedAtMs - a.updatedAtMs;
  });

  return { plans, users, grants: ctx.grants };
}

function classifyActivityBucket(lastActiveMs: number, nowMs: number): ActivityBucket {
  if (!lastActiveMs || lastActiveMs <= 0) return 'unknown';
  const diff = Math.max(0, nowMs - lastActiveMs);
  if (diff <= 15 * 60 * 1000) return 'online';
  if (diff <= 24 * 60 * 60 * 1000) return 'today';
  if (diff <= 7 * 24 * 60 * 60 * 1000) return 'week';
  if (diff <= 30 * 24 * 60 * 60 * 1000) return 'month';
  return 'inactive';
}

function isCustomImageSource(src: string): boolean {
  const trimmed = src.trim();
  return trimmed.startsWith(GALLERY_REF_PREFIX) || trimmed.startsWith('data:image/');
}

function addCurrencyTotal(
  target: Partial<Record<CurrencyCode, number>>,
  currency: CurrencyCode,
  amount: number
) {
  if (!Number.isFinite(amount) || amount <= 0) return;
  target[currency] = Math.round(((target[currency] || 0) + amount) * 100) / 100;
}

/**
 * One-time bounded aggregation across all non-system shops for the Admin Dashboard.
 * Gracefully degrades per subcollection if updated Firestore rules haven't been deployed yet.
 */
export async function fetchAdminPlatformMetrics(
  users: AdminUserSummary[],
  chatRooms: SupportChatRoomSummary[] = []
): Promise<{
  byUserId: Record<string, AdminUserMetrics>;
  totals: AdminPlatformTotals;
}> {
  const nowMs = Date.now();
  const warningsSet = new Set<string>();
  const designCounts = new Map<MenuDesignId, number>();
  const themeUsage = { light: 0, dark: 0, unknown: 0 };
  const globalSalesByCurrency: Partial<Record<CurrencyCode, number>> = {};
  const globalExpensesByCurrency: Partial<Record<CurrencyCode, number>> = {};

  const chatLastByOwner = new Map<string, number>();
  for (const room of chatRooms) {
    if (room.customerUid && room.lastMessageAtMs > 0) {
      const prev = chatLastByOwner.get(room.customerUid) || 0;
      if (room.lastMessageAtMs > prev) {
        chatLastByOwner.set(room.customerUid, room.lastMessageAtMs);
      }
    }
  }

  // Collect all shops to inspect in bounded parallel chunks
  const allShopEntries: Array<{ ownerUid: string; shop: Restaurant }> = [];
  for (const u of users) {
    for (const shop of u.shops) {
      allShopEntries.push({ ownerUid: u.uid, shop });
    }
  }

  const shopStatsById = new Map<string, AdminShopStats>();
  const CHUNK_SIZE = 5;

  for (let i = 0; i < allShopEntries.length; i += CHUNK_SIZE) {
    const chunk = allShopEntries.slice(i, i + CHUNK_SIZE);
    await Promise.all(
      chunk.map(async ({ shop }) => {
        const restrictedSections: string[] = [];
        const shopId = shop.id;
        const createdAtMs = getTimestampMillis(shop.createdAt);
        const updatedAtMs = getTimestampMillis(shop.updatedAt);
        let lastActivityMs = Math.max(createdAtMs, updatedAtMs);

        const [menuSnap, tableSnap, linksSnap, ordersSnap, ridersSnap, expensesSnap] =
          await Promise.all([
            getDocs(
              query(
                collection(db, 'restaurants', shopId, 'menuItems'),
                where('restaurantId', '==', shopId),
                limit(500)
              )
            ).catch(() => {
              restrictedSections.push('menu');
              return null;
            }),
            getDocs(
              query(
                collection(db, 'restaurants', shopId, 'tables'),
                where('restaurantId', '==', shopId),
                limit(200)
              )
            ).catch(() => {
              restrictedSections.push('tables');
              return null;
            }),
            getDocs(
              query(
                collection(db, 'restaurants', shopId, 'orderLinks'),
                where('restaurantId', '==', shopId),
                limit(200)
              )
            ).catch(() => {
              restrictedSections.push('links');
              return null;
            }),
            getDocs(
              query(
                collection(db, 'restaurants', shopId, 'orders'),
                where('restaurantId', '==', shopId),
                limit(500)
              )
            ).catch(() => {
              restrictedSections.push('orders');
              return null;
            }),
            getDocs(
              query(
                collection(db, 'restaurants', shopId, 'riders'),
                where('restaurantId', '==', shopId),
                limit(200)
              )
            ).catch(() => {
              restrictedSections.push('riders');
              return null;
            }),
            getDocs(
              query(
                collection(db, 'restaurants', shopId, 'expenses'),
                where('restaurantId', '==', shopId),
                limit(500)
              )
            ).catch(() => {
              restrictedSections.push('expenses');
              return null;
            }),
          ]);

        if (restrictedSections.includes('links')) {
          warningsSet.add(
            'Order links, menu design/theme counts require deploying the latest firestore.rules.'
          );
        }
        if (restrictedSections.includes('orders')) {
          warningsSet.add(
            'Uploaded gallery photo counts, orders, revenue & service calls require deploying the latest firestore.rules.'
          );
        }
        if (restrictedSections.includes('riders') || restrictedSections.includes('expenses')) {
          warningsSet.add(
            'Delivery riders and expenses counts require deploying the latest firestore.rules.'
          );
        }
        if (restrictedSections.includes('menu') || restrictedSections.includes('tables')) {
          warningsSet.add(
            'Paused/closed shop menu & table counts require deploying the latest firestore.rules.'
          );
        }

        // 1. Menu Items
        let menuTotal = 0;
        let menuAvailable = 0;
        let menuSoldOut = 0;
        let menuPopular = 0;
        let menuPromo = 0;
        let menuWithImage = 0;
        let menuWithCustomImage = 0;
        let menuWithPresetImage = 0;
        let menuMissingImage = 0;
        const categories = new Set<string>();
        if (menuSnap) {
          for (const d of menuSnap.docs) {
            const item = d.data() as Omit<MenuItem, 'id'>;
            menuTotal += 1;
            if (item.isAvailable !== false) menuAvailable += 1;
            else menuSoldOut += 1;
            if (item.isPopular) menuPopular += 1;
            if (hasValidPromoPrice(item.price, item.promoPrice)) menuPromo += 1;
            if (item.category && item.category.trim()) {
              categories.add(item.category.trim().toLowerCase());
            }
            const img = (item.imageUrl || '').trim();
            if (img) {
              menuWithImage += 1;
              if (isCustomImageSource(img)) menuWithCustomImage += 1;
              else menuWithPresetImage += 1;
            } else {
              menuMissingImage += 1;
            }
            const ts = Math.max(
              getTimestampMillis(item.updatedAt),
              getTimestampMillis(item.createdAt)
            );
            if (ts > lastActivityMs) lastActivityMs = ts;
          }
        }

        // 2. Dining Tables
        let tablesTotal = 0;
        let tablesActive = 0;
        let tablesInactive = 0;
        let totalSeats = 0;
        if (tableSnap) {
          for (const d of tableSnap.docs) {
            const tbl = d.data() as Omit<DiningTable, 'id'>;
            tablesTotal += 1;
            if (tbl.isActive !== false) tablesActive += 1;
            else tablesInactive += 1;
            if (typeof tbl.seats === 'number' && Number.isFinite(tbl.seats) && tbl.seats > 0) {
              totalSeats += tbl.seats;
            }
            const ts = Math.max(
              getTimestampMillis(tbl.updatedAt),
              getTimestampMillis(tbl.createdAt)
            );
            if (ts > lastActivityMs) lastActivityMs = ts;
          }
        }

        // 3. Order Links + ordering channels + design/theme
        let linksTotal = 0;
        let linksActive = 0;
        let linksExpired = 0;
        let linksDisabled = 0;
        let qrOrderingEnabled: boolean | null = shop.isActive ? true : false;
        let linkOrderingEnabled: boolean | null = shop.isActive ? true : false;
        let menuDesign: MenuDesignId | null = shop.menuDesign
          ? normalizeMenuDesignId(shop.menuDesign)
          : null;
        let menuDefaultTheme: MenuDefaultTheme | null = shop.menuDefaultTheme
          ? normalizeMenuDefaultTheme(shop.menuDefaultTheme)
          : null;

        if (linksSnap) {
          for (const d of linksSnap.docs) {
            const raw = d.data() as Omit<OrderLink, 'id'>;
            const ts = Math.max(
              getTimestampMillis(raw.updatedAt),
              getTimestampMillis(raw.createdAt)
            );
            if (ts > lastActivityMs) lastActivityMs = ts;

            if (d.id === QR_CHANNEL_LINK_ID) {
              qrOrderingEnabled = shop.isActive && raw.isActive !== false;
              continue;
            }
            if (d.id === LINK_CHANNEL_LINK_ID) {
              linkOrderingEnabled = shop.isActive && raw.isActive !== false;
              continue;
            }
            if (d.id === MENU_DESIGN_LINK_ID) {
              menuDesign = normalizeMenuDesignId(raw.label);
              continue;
            }
            if (d.id === MENU_THEME_LINK_ID) {
              menuDefaultTheme = normalizeMenuDefaultTheme(raw.label);
              continue;
            }
            if (isSystemOrderLinkDocId(d.id)) continue;

            linksTotal += 1;
            if (!raw.isActive) {
              linksDisabled += 1;
            } else if (isOrderLinkExpired(raw, nowMs)) {
              linksExpired += 1;
            } else {
              linksActive += 1;
            }
          }
          if (!menuDesign) menuDesign = 'classic';
          if (!menuDefaultTheme) menuDefaultTheme = 'light';
        }

        // 4. Orders + GAL- gallery photos + SRV- service calls
        let galleryImagesCount = 0;
        let galleryStorageBytes = 0;
        let ordersTotal = 0;
        let ordersPending = 0;
        let ordersPreparing = 0;
        let ordersReady = 0;
        let ordersServed = 0;
        let ordersPaid = 0;
        let ordersCancelled = 0;
        let ordersQrCount = 0;
        let ordersOnlineCount = 0;
        let paidRevenue = 0;
        let serviceCallsTotal = 0;
        let serviceCallsPending = 0;

        if (ordersSnap) {
          for (const d of ordersSnap.docs) {
            const ord = { id: d.id, ...(d.data() as Omit<Order, 'id'>) };
            const ordNum = typeof ord.orderNumber === 'string' ? ord.orderNumber : '';
            const ts = Math.max(
              getTimestampMillis(ord.updatedAt),
              getTimestampMillis(ord.createdAt)
            );

            if (isHiddenPresetOrder(ord) || ordNum.startsWith('SYS-')) {
              continue;
            }

            if (isGalleryOrder(ord)) {
              galleryImagesCount += 1;
              if (Array.isArray(ord.items) && ord.items.length > 1) {
                const second = ord.items[1] as { dataUrl?: unknown; assetUrl?: unknown } | undefined;
                if (second && typeof second.dataUrl === 'string') {
                  galleryStorageBytes += second.dataUrl.length;
                }
              }
              if (ts > lastActivityMs) lastActivityMs = ts;
              continue;
            }

            if (isServiceCallOrder(ord)) {
              serviceCallsTotal += 1;
              if (ord.status === 'pending') serviceCallsPending += 1;
              if (ts > lastActivityMs) lastActivityMs = ts;
              continue;
            }

            ordersTotal += 1;
            if (isOnlineDeliveryOrder(ord)) ordersOnlineCount += 1;
            else ordersQrCount += 1;

            if (ord.status === 'pending') ordersPending += 1;
            else if (ord.status === 'preparing') ordersPreparing += 1;
            else if (ord.status === 'ready') ordersReady += 1;
            else if (ord.status === 'served') ordersServed += 1;
            else if (ord.status === 'paid') {
              ordersPaid += 1;
              if (typeof ord.totalAmount === 'number' && Number.isFinite(ord.totalAmount)) {
                paidRevenue += ord.totalAmount;
              }
            } else if (ord.status === 'cancelled') {
              ordersCancelled += 1;
            }
            if (ts > lastActivityMs) lastActivityMs = ts;
          }
        }

        // 5. Delivery Riders
        const ridersCount = ridersSnap ? ridersSnap.docs.length : 0;

        // 6. Expenses
        let expensesCount = 0;
        let expensesTotalAmount = 0;
        if (expensesSnap) {
          for (const d of expensesSnap.docs) {
            const exp = d.data() as Omit<Expense, 'id'>;
            expensesCount += 1;
            if (typeof exp.amount === 'number' && Number.isFinite(exp.amount) && exp.amount > 0) {
              expensesTotalAmount += exp.amount;
            }
            const ts = Math.max(
              getTimestampMillis(exp.updatedAt),
              getTimestampMillis(exp.createdAt)
            );
            if (ts > lastActivityMs) lastActivityMs = ts;
          }
        }

        const cover = (shop.coverImage || '').trim();
        const stats: AdminShopStats = {
          shopId,
          ownerId: shop.ownerId,
          name: shop.name,
          city: shop.city || '',
          cuisine: shop.cuisine || '',
          currency: shop.currency || 'MMK',
          isActive: Boolean(shop.isActive),
          qrOrderingEnabled,
          linkOrderingEnabled,
          menuDesign,
          menuDefaultTheme,
          hasCoverImage: Boolean(cover),
          hasCustomCoverImage: Boolean(cover) && isCustomImageSource(cover),
          menuTotal,
          menuAvailable,
          menuSoldOut,
          menuPopular,
          menuPromo,
          categoryCount: categories.size,
          menuWithImage,
          menuWithCustomImage,
          menuWithPresetImage,
          menuMissingImage,
          tablesTotal,
          tablesActive,
          tablesInactive,
          totalSeats,
          linksTotal,
          linksActive,
          linksExpired,
          linksDisabled,
          galleryImagesCount,
          galleryStorageBytes,
          ordersTotal,
          ordersPending,
          ordersPreparing,
          ordersReady,
          ordersServed,
          ordersPaid,
          ordersCancelled,
          ordersQrCount,
          ordersOnlineCount,
          paidRevenue: Math.round(paidRevenue * 100) / 100,
          serviceCallsTotal,
          serviceCallsPending,
          ridersCount,
          expensesCount,
          expensesTotalAmount: Math.round(expensesTotalAmount * 100) / 100,
          lastActivityMs,
          createdAtMs,
          updatedAtMs,
          restrictedSections,
        };

        shopStatsById.set(shopId, stats);
      })
    );
  }

  // Aggregate per user & global totals
  const byUserId: Record<string, AdminUserMetrics> = {};
  const allShops: AdminShopStats[] = [];

  let usersOnline = 0;
  let usersActiveToday = 0;
  let usersActive7d = 0;
  let usersActive30d = 0;
  let usersInactive = 0;
  let usersUnknownActivity = 0;
  let usersNoShop = 0;
  let usersNoMenu = 0;
  let usersNoTableOrLink = 0;
  let usersSetupComplete = 0;
  let proExpiring7d = 0;
  let proExpired = 0;
  let proLifetime = 0;
  let proTimed = 0;
  let policyUpToDate = 0;
  let policyNeedsReconsent = 0;

  let shopsOpen = 0;
  let shopsPaused = 0;
  let shopsQrEnabled = 0;
  let shopsLinkEnabled = 0;
  let shopsWithCover = 0;
  let shopsWithCustomCover = 0;
  let menuTotal = 0;
  let menuAvailable = 0;
  let menuSoldOut = 0;
  let menuPopular = 0;
  let menuPromo = 0;
  let totalCategories = 0;
  let menuWithImage = 0;
  let menuWithCustomImage = 0;
  let menuWithPresetImage = 0;
  let menuMissingImage = 0;
  let tablesTotal = 0;
  let tablesActive = 0;
  let tablesInactive = 0;
  let totalSeats = 0;
  let linksTotal = 0;
  let linksActive = 0;
  let linksExpired = 0;
  let linksDisabled = 0;
  let galleryImagesCount = 0;
  let rootGalleryImagesCount = 0;
  let galleryStorageBytes = 0;
  let ordersTotal = 0;
  let ordersPending = 0;
  let ordersPreparing = 0;
  let ordersReady = 0;
  let ordersServed = 0;
  let ordersPaid = 0;
  let ordersCancelled = 0;
  let ordersQrCount = 0;
  let ordersOnlineCount = 0;
  let serviceCallsTotal = 0;
  let serviceCallsPending = 0;
  let ridersCount = 0;
  let expensesCount = 0;

  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  for (const u of users) {
    const shopStats = u.shops
      .map((s) => shopStatsById.get(s.id))
      .filter((s): s is AdminShopStats => Boolean(s));

    const userSalesByCurrency: Partial<Record<CurrencyCode, number>> = {};
    const userExpensesByCurrency: Partial<Record<CurrencyCode, number>> = {};

    let uShopsOpen = 0;
    let uShopsPaused = 0;
    let uMenuTotal = 0;
    let uMenuAvailable = 0;
    let uMenuSoldOut = 0;
    let uMenuPopular = 0;
    let uMenuPromo = 0;
    let uMenuWithImage = 0;
    let uMenuMissingImage = 0;
    let uMenuWithCustomImage = 0;
    let uTablesTotal = 0;
    let uTablesActive = 0;
    let uTotalSeats = 0;
    let uLinksTotal = 0;
    let uLinksActive = 0;
    let uLinksExpired = 0;
    let uLinksDisabled = 0;
    let uGalleryCount = 0;
    let uGalleryBytes = 0;
    let uCoverCount = 0;
    let uOrdersTotal = 0;
    let uOrdersPaid = 0;
    let uOrdersCancelled = 0;
    let uOrdersPending = 0;
    let uServiceTotal = 0;
    let uServicePending = 0;
    let uRidersCount = 0;
    let uExpensesCount = 0;
    let latestShopActivityMs = 0;

    for (const s of shopStats) {
      allShops.push(s);
      if (s.isActive) {
        uShopsOpen += 1;
        shopsOpen += 1;
      } else {
        uShopsPaused += 1;
        shopsPaused += 1;
      }
      if (s.qrOrderingEnabled) shopsQrEnabled += 1;
      if (s.linkOrderingEnabled) shopsLinkEnabled += 1;
      if (s.hasCoverImage) {
        uCoverCount += 1;
        shopsWithCover += 1;
      }
      if (s.hasCustomCoverImage) shopsWithCustomCover += 1;
      if (s.menuDesign) {
        designCounts.set(s.menuDesign, (designCounts.get(s.menuDesign) || 0) + 1);
      }
      if (s.menuDefaultTheme === 'dark') themeUsage.dark += 1;
      else if (s.menuDefaultTheme === 'light') themeUsage.light += 1;
      else themeUsage.unknown += 1;

      uMenuTotal += s.menuTotal;
      uMenuAvailable += s.menuAvailable;
      uMenuSoldOut += s.menuSoldOut;
      uMenuPopular += s.menuPopular;
      uMenuPromo += s.menuPromo;
      uMenuWithImage += s.menuWithImage;
      uMenuMissingImage += s.menuMissingImage;
      uMenuWithCustomImage += s.menuWithCustomImage;
      uTablesTotal += s.tablesTotal;
      uTablesActive += s.tablesActive;
      uTotalSeats += s.totalSeats;
      uLinksTotal += s.linksTotal;
      uLinksActive += s.linksActive;
      uLinksExpired += s.linksExpired;
      uLinksDisabled += s.linksDisabled;
      uGalleryCount += s.galleryImagesCount;
      uGalleryBytes += s.galleryStorageBytes;
      uOrdersTotal += s.ordersTotal;
      uOrdersPaid += s.ordersPaid;
      uOrdersCancelled += s.ordersCancelled;
      uOrdersPending += s.ordersPending;
      uServiceTotal += s.serviceCallsTotal;
      uServicePending += s.serviceCallsPending;
      uRidersCount += s.ridersCount;
      uExpensesCount += s.expensesCount;

      addCurrencyTotal(userSalesByCurrency, s.currency, s.paidRevenue);
      addCurrencyTotal(globalSalesByCurrency, s.currency, s.paidRevenue);
      addCurrencyTotal(userExpensesByCurrency, s.currency, s.expensesTotalAmount);
      addCurrencyTotal(globalExpensesByCurrency, s.currency, s.expensesTotalAmount);

      if (s.lastActivityMs > latestShopActivityMs) {
        latestShopActivityMs = s.lastActivityMs;
      }

      menuTotal += s.menuTotal;
      menuAvailable += s.menuAvailable;
      menuSoldOut += s.menuSoldOut;
      menuPopular += s.menuPopular;
      menuPromo += s.menuPromo;
      totalCategories += s.categoryCount;
      menuWithImage += s.menuWithImage;
      menuWithCustomImage += s.menuWithCustomImage;
      menuWithPresetImage += s.menuWithPresetImage;
      menuMissingImage += s.menuMissingImage;
      tablesTotal += s.tablesTotal;
      tablesActive += s.tablesActive;
      tablesInactive += s.tablesInactive;
      totalSeats += s.totalSeats;
      linksTotal += s.linksTotal;
      linksActive += s.linksActive;
      linksExpired += s.linksExpired;
      linksDisabled += s.linksDisabled;
      galleryImagesCount += s.galleryImagesCount;
      galleryStorageBytes += s.galleryStorageBytes;
      ordersTotal += s.ordersTotal;
      ordersPending += s.ordersPending;
      ordersPreparing += s.ordersPreparing;
      ordersReady += s.ordersReady;
      ordersServed += s.ordersServed;
      ordersPaid += s.ordersPaid;
      ordersCancelled += s.ordersCancelled;
      ordersQrCount += s.ordersQrCount;
      ordersOnlineCount += s.ordersOnlineCount;
      serviceCallsTotal += s.serviceCallsTotal;
      serviceCallsPending += s.serviceCallsPending;
      ridersCount += s.ridersCount;
      expensesCount += s.expensesCount;
    }

    const uRootGallery = u.rootGalleryImagesCount || 0;
    rootGalleryImagesCount += uRootGallery;

    // Best-available last active timestamp & source
    const candidates: Array<{ ms: number; label: string }> = [
      { ms: u.ownerLastActiveAtMs || 0, label: 'App heartbeat' },
      { ms: chatLastByOwner.get(u.uid) || 0, label: 'Support chat' },
      { ms: latestShopActivityMs, label: 'Shop activity' },
      { ms: u.policyAcceptedAtMs || 0, label: 'Policy consent' },
      { ms: u.ownerUpdatedAtMs || 0, label: 'Profile sync' },
      { ms: u.ownerCreatedAtMs || 0, label: 'Sign-in' },
      { ms: u.updatedAtMs || 0, label: 'Account update' },
      { ms: u.createdAtMs || 0, label: 'Account created' },
    ];
    let bestCandidate = { ms: 0, label: 'No activity' };
    for (const c of candidates) {
      if (c.ms > bestCandidate.ms) {
        bestCandidate = c;
      }
    }

    const activityBucket = classifyActivityBucket(bestCandidate.ms, nowMs);
    if (activityBucket === 'online') usersOnline += 1;
    else if (activityBucket === 'today') usersActiveToday += 1;
    else if (activityBucket === 'week') usersActive7d += 1;
    else if (activityBucket === 'month') usersActive30d += 1;
    else if (activityBucket === 'inactive') usersInactive += 1;
    else usersUnknownActivity += 1;

    let setupStatus: UserSetupStatus = 'complete';
    if (shopStats.length === 0) {
      setupStatus = 'no_shop';
      usersNoShop += 1;
    } else if (uMenuTotal === 0) {
      setupStatus = 'no_menu';
      usersNoMenu += 1;
    } else if (uTablesTotal === 0 && uLinksTotal === 0) {
      setupStatus = 'no_table_or_link';
      usersNoTableOrLink += 1;
    } else {
      usersSetupComplete += 1;
    }

    if (u.isExpired) {
      proExpired += 1;
    } else if (u.effectivePlan === 'pro') {
      if (u.expiresAtMs === null) {
        proLifetime += 1;
      } else {
        proTimed += 1;
        if (u.expiresAtMs - nowMs <= SEVEN_DAYS_MS && u.expiresAtMs > nowMs) {
          proExpiring7d += 1;
        }
      }
    }

    if (u.policyAcceptedAtMs && u.policyVersion === CURRENT_POLICY_VERSION) {
      policyUpToDate += 1;
    } else {
      policyNeedsReconsent += 1;
    }

    byUserId[u.uid] = {
      lastActiveAtMs: bestCandidate.ms,
      lastActiveSource: bestCandidate.label,
      activityBucket,
      setupStatus,
      shopsTotal: shopStats.length,
      shopsOpen: uShopsOpen,
      shopsPaused: uShopsPaused,
      menuTotal: uMenuTotal,
      menuAvailable: uMenuAvailable,
      menuSoldOut: uMenuSoldOut,
      menuPopular: uMenuPopular,
      menuPromo: uMenuPromo,
      menuWithImage: uMenuWithImage,
      menuMissingImage: uMenuMissingImage,
      menuWithCustomImage: uMenuWithCustomImage,
      tablesTotal: uTablesTotal,
      tablesActive: uTablesActive,
      totalSeats: uTotalSeats,
      linksTotal: uLinksTotal,
      linksActive: uLinksActive,
      linksExpired: uLinksExpired,
      linksDisabled: uLinksDisabled,
      galleryImagesCount: uGalleryCount,
      rootGalleryImagesCount: uRootGallery,
      galleryStorageBytes: uGalleryBytes,
      coverImagesCount: uCoverCount,
      ordersTotal: uOrdersTotal,
      ordersPaid: uOrdersPaid,
      ordersCancelled: uOrdersCancelled,
      ordersPending: uOrdersPending,
      salesByCurrency: userSalesByCurrency,
      serviceCallsTotal: uServiceTotal,
      serviceCallsPending: uServicePending,
      ridersCount: uRidersCount,
      expensesCount: uExpensesCount,
      expensesByCurrency: userExpensesByCurrency,
      shopStats,
    };
  }

  const designUsage = Array.from(designCounts.entries())
    .map(([designId, count]) => ({ designId, count }))
    .sort((a, b) => b.count - a.count);

  allShops.sort((a, b) => b.lastActivityMs - a.lastActivityMs);

  return {
    byUserId,
    totals: {
      usersTotal: users.length,
      usersOnline,
      usersActiveToday,
      usersActive7d,
      usersActive30d,
      usersInactive,
      usersUnknownActivity,
      usersNoShop,
      usersNoMenu,
      usersNoTableOrLink,
      usersSetupComplete,
      proExpiring7d,
      proExpired,
      proLifetime,
      proTimed,
      policyUpToDate,
      policyNeedsReconsent,
      shopsTotal: allShops.length,
      shopsOpen,
      shopsPaused,
      shopsQrEnabled,
      shopsLinkEnabled,
      shopsWithCover,
      shopsWithCustomCover,
      menuTotal,
      menuAvailable,
      menuSoldOut,
      menuPopular,
      menuPromo,
      totalCategories,
      menuWithImage,
      menuWithCustomImage,
      menuWithPresetImage,
      menuMissingImage,
      tablesTotal,
      tablesActive,
      tablesInactive,
      totalSeats,
      linksTotal,
      linksActive,
      linksExpired,
      linksDisabled,
      galleryImagesCount,
      rootGalleryImagesCount,
      galleryStorageBytes,
      ordersTotal,
      ordersPending,
      ordersPreparing,
      ordersReady,
      ordersServed,
      ordersPaid,
      ordersCancelled,
      ordersQrCount,
      ordersOnlineCount,
      salesByCurrency: globalSalesByCurrency,
      serviceCallsTotal,
      serviceCallsPending,
      ridersCount,
      expensesCount,
      expensesByCurrency: globalExpensesByCurrency,
      designUsage,
      themeUsage,
      allShops,
      warnings: Array.from(warningsSet),
      loadedAtMs: nowMs,
    },
  };
}

/**
 * Permanently removes an inactive Free-plan non-admin user's Firestore data on manual Admin action:
 * - Strictly refuses active Pro / Lifetime accounts (only effectivePlan === 'free' allowed)
 * - All owned non-system restaurants + subcollections (menuItems, tables, orderLinks, riders, expenses, customerHistory, serviceRequests, orders incl. GAL-/SRV-/HID-/settings)
 * - Root /galleryImages owned by the user
 * - Support chat room (sys-chat-{uid}) and its messages
 * - System subscription/profile/policy mirror docs inside sys-sarpwe-platform/orders and co-admin vaults
 * - Updates user-index-v1 to remove the UID
 * - Private /owners/{uid} profile
 * Same Gmail can immediately sign back in to open a fresh Free account (owners/{uid} and user-{uid} are recreated cleanly).
 * Note: Immutable policyConsentLogs remain append-only for audit compliance.
 */
export async function adminDeleteUserAccountData(
  target: { uid: string; email?: string; shopIds?: string[] },
  actingAdmin: User
): Promise<AdminDeleteAccountResult> {
  const targetUid = (target.uid || '').trim();
  if (!targetUid || !BLUEPRINT_LIMITS.ID_PATTERN.test(targetUid)) {
    throw new Error('Invalid user UID.');
  }
  if (targetUid === actingAdmin.uid) {
    throw new Error('You cannot delete your own currently signed-in admin account.');
  }
  if (target.email && isAdminEmail(target.email)) {
    throw new Error('The Primary Admin account cannot be deleted.');
  }

  const ctx = await fetchVerifiedAdminContext();
  const hasGrant = ctx.grants.some(
    (g) =>
      g.uid === targetUid ||
      (target.email && g.email && g.email.toLowerCase() === target.email.trim().toLowerCase())
  );
  if (hasGrant) {
    throw new Error('Revoke Admin Access before deleting an administrator account.');
  }

  // Hard guard: verify target is NOT on an active Pro or Lifetime plan across platform & co-admin vaults
  const subDocIdCheck = getUserSubDocId(targetUid);
  let newestSub: UserSubscription | null = null;
  for (const vaultId of ctx.verifiedVaultIds) {
    try {
      const sSnap = await getDoc(doc(db, 'restaurants', vaultId, 'orders', subDocIdCheck));
      if (sSnap.exists()) {
        const parsed = parseUserSubOrderData(sSnap.id, sSnap.data());
        if (parsed && (!newestSub || parsed.updatedAtMs >= newestSub.updatedAtMs)) {
          newestSub = parsed;
        }
      }
    } catch {
      // Ignore unreachable co-admin vaults
    }
  }
  if (newestSub) {
    const { effectivePlan } = resolveEffectivePlanKey(newestSub, Date.now());
    if (effectivePlan === 'pro') {
      throw new Error(
        'Only Free accounts can be deleted. Active Pro and Lifetime accounts are protected.'
      );
    }
  }

  const warnings: string[] = [];
  let deletedShops = 0;
  let deletedSubDocs = 0;
  let deletedGalleryImages = 0;
  let deletedChatRoom = false;
  let deletedSystemDocs = 0;
  let deletedOwnerProfile = false;

  const isPermError = (err: unknown): boolean => {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    return code === 'permission-denied' || msg.toLowerCase().includes('permission');
  };

  const wipeSubcollectionBounded = async (
    restaurantId: string,
    subName:
      | 'menuItems'
      | 'tables'
      | 'orderLinks'
      | 'riders'
      | 'expenses'
      | 'customerHistory'
      | 'serviceRequests'
      | 'orders'
  ): Promise<number> => {
    let removed = 0;
    const colRef = collection(db, 'restaurants', restaurantId, subName);
    try {
      while (true) {
        const snap = await getDocs(
          query(colRef, where('restaurantId', '==', restaurantId), limit(100))
        );
        if (snap.empty) break;
        await deleteCollectionInBatches(snap.docs);
        removed += snap.docs.length;
        if (snap.size < 100) break;
      }
    } catch (err) {
      warnings.push(
        isPermError(err)
          ? `Permission denied deleting ${subName} in shop ${restaurantId}. Publish updated firestore.rules.`
          : `Could not fully clear ${subName} in shop ${restaurantId}.`
      );
    }
    return removed;
  };

  // 1. Discover all non-system shops owned by this user
  const shopIds = new Set<string>(
    (target.shopIds || []).filter(
      (id) => Boolean(id) && BLUEPRINT_LIMITS.ID_PATTERN.test(id) && !isSystemShopId(id)
    )
  );
  try {
    const ownedSnap = await getDocs(
      query(collection(db, 'restaurants'), where('ownerId', '==', targetUid), limit(200))
    );
    for (const d of ownedSnap.docs) {
      if (!isSystemShopId(d.id)) {
        shopIds.add(d.id);
      }
    }
  } catch (err) {
    if (isPermError(err)) {
      warnings.push('Permission denied querying restaurants for this owner.');
    }
  }

  for (const shopId of shopIds) {
    const subNames = [
      'menuItems',
      'tables',
      'orderLinks',
      'riders',
      'expenses',
      'customerHistory',
      'serviceRequests',
      'orders',
    ] as const;
    for (const subName of subNames) {
      deletedSubDocs += await wipeSubcollectionBounded(shopId, subName);
    }

    try {
      await deleteDoc(doc(db, 'restaurants', shopId));
      deletedShops += 1;
    } catch (err) {
      warnings.push(
        isPermError(err)
          ? `Permission denied deleting restaurant ${shopId}. Publish updated firestore.rules.`
          : `Could not delete restaurant ${shopId}.`
      );
    }

    restaurantCache.delete(shopId);
    menuItemsCache.delete(shopId);
    ownerTablesCache.delete(shopId);
    publicTablesCache.delete(shopId);
  }

  // 2. Delete root /galleryImages owned by this user
  try {
    while (true) {
      const galSnap = await getDocs(
        query(collection(db, 'galleryImages'), where('ownerId', '==', targetUid), limit(100))
      );
      if (galSnap.empty) break;
      await deleteCollectionInBatches(galSnap.docs);
      deletedGalleryImages += galSnap.docs.length;
      if (galSnap.size < 100) break;
    }
  } catch (err) {
    warnings.push(
      isPermError(err)
        ? 'Permission denied deleting galleryImages. Publish updated firestore.rules.'
        : 'Could not fully delete galleryImages.'
    );
  }

  // 3. Delete support chat room & messages
  try {
    const roomId = getSupportChatRoomId(targetUid);
    const roomSnap = await getDoc(doc(db, 'restaurants', roomId));
    if (roomSnap.exists()) {
      await deleteSupportChatThreadPermanently(targetUid);
      deletedChatRoom = true;
    }
  } catch (err) {
    warnings.push(
      isPermError(err)
        ? 'Permission denied deleting support chat room.'
        : 'Could not delete support chat room.'
    );
  }

  // 4. Delete subscription, profile sync, and policy agreement mirror docs in sys-sarpwe-platform
  const subDocId = getUserSubDocId(targetUid);
  const profDocId = getUserProfileSyncDocId(targetUid);
  const agrPrefix = `agr-${sanitizeCode(targetUid, 'user', 92)}-`;

  try {
    const sysSnap = await getDocs(
      query(
        collection(db, 'restaurants', PLATFORM_CONFIG_SHOP_ID, 'orders'),
        where('restaurantId', '==', PLATFORM_CONFIG_SHOP_ID),
        limit(500)
      )
    );
    const toDelete: QueryDocumentSnapshot<DocumentData>[] = [];
    let indexUids: string[] | null = null;
    for (const d of sysSnap.docs) {
      if (d.id === PLATFORM_PLAN_DOC_ID) continue;
      if (d.id === SYS_USER_INDEX_DOC_ID) {
        indexUids = parseUserIndexData(d.data());
        continue;
      }
      if (d.id === subDocId || d.id === profDocId || d.id.startsWith(agrPrefix)) {
        toDelete.push(d);
      }
    }
    if (toDelete.length > 0) {
      await deleteCollectionInBatches(toDelete);
      deletedSystemDocs += toDelete.length;
    }
    if (indexUids && indexUids.includes(targetUid)) {
      const nextUids = indexUids.filter((id) => id !== targetUid);
      const indexRef = doc(
        db,
        'restaurants',
        PLATFORM_CONFIG_SHOP_ID,
        'orders',
        SYS_USER_INDEX_DOC_ID
      );
      try {
        await deleteDoc(indexRef);
        await setDoc(indexRef, buildUserIndexPayload(nextUids));
      } catch {
        // Non-blocking index rebuild
      }
    }
  } catch (err) {
    warnings.push(
      isPermError(err)
        ? 'Permission denied deleting system user records. Publish updated firestore.rules.'
        : 'Could not clean system subscription/profile records.'
    );
  }

  // Also check co-admin vaults for user-{uid}
  for (const vaultId of ctx.verifiedVaultIds) {
    if (vaultId === PLATFORM_CONFIG_SHOP_ID) continue;
    try {
      const vRef = doc(db, 'restaurants', vaultId, 'orders', subDocId);
      const vSnap = await getDoc(vRef);
      if (vSnap.exists()) {
        await deleteDoc(vRef);
        deletedSystemDocs += 1;
      }
    } catch {
      // Non-blocking vault cleanup
    }
  }

  // 5. Delete private /owners/{uid} profile
  try {
    const ownerRef = doc(db, 'owners', targetUid);
    const ownerSnap = await getDoc(ownerRef);
    if (ownerSnap.exists()) {
      await deleteDoc(ownerRef);
      deletedOwnerProfile = true;
    }
  } catch (err) {
    warnings.push(
      isPermError(err)
        ? 'Permission denied deleting /owners profile. Publish updated firestore.rules.'
        : 'Could not delete /owners profile.'
    );
  }

  return {
    uid: targetUid,
    deletedShops,
    deletedSubDocs,
    deletedGalleryImages,
    deletedChatRoom,
    deletedSystemDocs,
    deletedOwnerProfile,
    warnings,
  };
}

export async function adminUpdateUserSubscription(
  input: {
    uid: string;
    email: string;
    displayName: string;
    plan: PlanKey;
    status: UserAccountStatus;
    expiresAtMs: number | null;
    adminNote: string;
    createdAtMs?: number;
  },
  actingAdmin?: User
): Promise<UserSubscription> {
  let targetShopId = PLATFORM_CONFIG_SHOP_ID;
  if (actingAdmin && !isAdminEmail(actingAdmin.email)) {
    const vaultId = await ensureCoAdminVaultShop(actingAdmin);
    if (!vaultId) {
      throw new Error('Could not initialize admin workspace for updating user subscription.');
    }
    targetShopId = vaultId;
  }

  const docId = getUserSubDocId(input.uid);
  const path = `restaurants/${targetShopId}/orders/${docId}`;
  const docRef = doc(db, 'restaurants', targetShopId, 'orders', docId);
  const now = Date.now();

  const nextSub: UserSubscription = {
    uid: input.uid,
    email: clampString(input.email, BLUEPRINT_LIMITS.EMAIL_MAX),
    displayName:
      clampString(input.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Shop Owner',
    plan: input.plan,
    status: input.status,
    expiresAtMs: input.plan === 'pro' ? input.expiresAtMs : null,
    adminNote: clampString(input.adminNote, 240),
    createdAtMs: input.createdAtMs || now,
    updatedAtMs: now,
  };

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const currentStatus = snap.data()?.status;
      if (currentStatus !== 'cancelled' && currentStatus !== 'paid') {
        await updateDoc(docRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      }
      await deleteDoc(docRef);
    }

    await setDoc(docRef, buildUserSubOrderPayload(nextSub));
    return nextSub;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- 9. Multi-Admin Support & Pro Upgrade Live Chat + History Management ---

export function getSupportChatRoomId(customerUid: string): string {
  return `sys-chat-${sanitizeCode(customerUid, 'user', 110)}`;
}

export function createEmptySupportChatMeta(): SupportChatRoomMeta {
  return {
    status: 'open',
    priority: 'normal',
    tags: [],
    assignedAdminUid: null,
    assignedAdminName: null,
    pinnedMessageId: null,
    clearedBeforeMs: 0,
    deletedMessages: {},
    eventLog: [],
  };
}

function parseSupportChatMessage(
  docId: string,
  roomId: string,
  fallbackCustomerUid: string,
  data: unknown
): SupportChatMessage | null {
  if (!data || typeof data !== 'object') return null;
  const order = data as {
    orderNumber?: unknown;
    tableCode?: unknown;
    guestLabel?: unknown;
    note?: unknown;
    items?: unknown;
    createdAt?: { toMillis?: () => number };
  };
  if (order.orderNumber !== 'CHAT-MSG' || !Array.isArray(order.items) || order.items.length < 2) {
    return null;
  }
  const entry = order.items[1] as Record<string, unknown> | undefined;
  if (!entry || typeof entry !== 'object' || entry.type !== 'support_chat_v1') {
    return null;
  }

  const text = typeof entry.text === 'string' ? entry.text.trim() : '';
  const rawImageUrl = typeof entry.imageDataUrl === 'string' ? entry.imageDataUrl.trim() : '';
  const imageDataUrl =
    rawImageUrl.startsWith('data:image/') &&
    rawImageUrl.length >= 20 &&
    rawImageUrl.length <= BLUEPRINT_LIMITS.GALLERY_DATA_URL_MAX
      ? rawImageUrl
      : undefined;

  if (!text && !imageDataUrl) return null;

  const imageMimeType =
    entry.imageMimeType === 'image/webp' ||
    entry.imageMimeType === 'image/jpeg' ||
    entry.imageMimeType === 'image/png'
      ? entry.imageMimeType
      : undefined;
  const imageWidth =
    typeof entry.imageWidth === 'number' && Number.isFinite(entry.imageWidth) && entry.imageWidth > 0
      ? entry.imageWidth
      : undefined;
  const imageHeight =
    typeof entry.imageHeight === 'number' && Number.isFinite(entry.imageHeight) && entry.imageHeight > 0
      ? entry.imageHeight
      : undefined;

  const senderRole: SupportChatSenderRole =
    entry.senderRole === 'admin' || order.tableCode === 'ADMIN' ? 'admin' : 'owner';
  const senderUid = typeof entry.senderUid === 'string' ? entry.senderUid : '';
  const senderName =
    typeof entry.senderName === 'string' && entry.senderName.trim()
      ? entry.senderName.trim()
      : typeof order.guestLabel === 'string' && order.guestLabel.trim()
        ? order.guestLabel.trim()
        : senderRole === 'admin'
          ? 'Admin'
          : 'Shop Owner';
  const senderEmail = typeof entry.senderEmail === 'string' ? entry.senderEmail.trim() : '';
  const customerUid =
    typeof entry.customerUid === 'string' && entry.customerUid.trim()
      ? entry.customerUid.trim()
      : fallbackCustomerUid;
  const createdAtMs =
    typeof entry.createdAtMs === 'number' && Number.isFinite(entry.createdAtMs)
      ? entry.createdAtMs
      : getTimestampMillis(order.createdAt) || Date.now();

  const replyToId =
    typeof entry.replyToId === 'string' && entry.replyToId.trim() ? entry.replyToId.trim() : undefined;
  const replyToSnippet =
    typeof entry.replyToSnippet === 'string' && entry.replyToSnippet.trim()
      ? entry.replyToSnippet.trim()
      : undefined;
  const replyToSender =
    typeof entry.replyToSender === 'string' && entry.replyToSender.trim()
      ? entry.replyToSender.trim()
      : undefined;

  return {
    id: docId,
    roomId,
    customerUid,
    senderUid,
    senderName,
    senderEmail,
    senderRole,
    isPrimaryAdmin: entry.isPrimaryAdmin === true,
    text,
    createdAtMs,
    ...(imageDataUrl ? { imageDataUrl, imageMimeType, imageWidth, imageHeight } : {}),
    replyToId,
    replyToSnippet,
    replyToSender,
  };
}

function parseSupportChatEvent(
  docId: string,
  roomId: string,
  fallbackCustomerUid: string,
  data: unknown
): SupportChatHistoryEvent | null {
  if (!data || typeof data !== 'object') return null;
  const order = data as {
    orderNumber?: unknown;
    items?: unknown;
    createdAt?: { toMillis?: () => number };
  };
  if (order.orderNumber !== 'CHAT-EVENT' || !Array.isArray(order.items) || order.items.length < 2) {
    return null;
  }
  const entry = order.items[1] as Record<string, unknown> | undefined;
  if (!entry || typeof entry !== 'object' || entry.type !== 'support_chat_event_v1') {
    return null;
  }

  const eventType = entry.eventType as SupportChatEventType;
  const validEvents: SupportChatEventType[] = [
    'status_change',
    'priority_change',
    'tag_toggle',
    'claim_ticket',
    'delete_message',
    'restore_message',
    'clear_history',
    'pin_message',
    'unpin_message',
  ];
  if (!validEvents.includes(eventType)) return null;

  const createdAtMs =
    typeof entry.createdAtMs === 'number' && Number.isFinite(entry.createdAtMs)
      ? entry.createdAtMs
      : getTimestampMillis(order.createdAt) || Date.now();

  return {
    id: docId,
    roomId,
    customerUid:
      typeof entry.customerUid === 'string' && entry.customerUid.trim()
        ? entry.customerUid.trim()
        : fallbackCustomerUid,
    eventType,
    actorUid: typeof entry.actorUid === 'string' ? entry.actorUid : '',
    actorName: typeof entry.actorName === 'string' && entry.actorName.trim() ? entry.actorName : 'Admin',
    actorRole: entry.actorRole === 'owner' ? 'owner' : 'admin',
    createdAtMs,
    status:
      entry.status === 'open' ||
      entry.status === 'pending_upgrade' ||
      entry.status === 'resolved' ||
      entry.status === 'archived'
        ? entry.status
        : undefined,
    priority:
      entry.priority === 'normal' || entry.priority === 'high' || entry.priority === 'urgent'
        ? entry.priority
        : undefined,
    tag: typeof entry.tag === 'string' ? entry.tag : undefined,
    assignedAdminUid:
      entry.assignedAdminUid === null
        ? null
        : typeof entry.assignedAdminUid === 'string'
          ? entry.assignedAdminUid
          : undefined,
    assignedAdminName:
      entry.assignedAdminName === null
        ? null
        : typeof entry.assignedAdminName === 'string'
          ? entry.assignedAdminName
          : undefined,
    targetMessageId: typeof entry.targetMessageId === 'string' ? entry.targetMessageId : undefined,
    clearedBeforeMs:
      typeof entry.clearedBeforeMs === 'number' && Number.isFinite(entry.clearedBeforeMs)
        ? entry.clearedBeforeMs
        : undefined,
  };
}

export function deriveSupportChatRoomMeta(
  events: SupportChatHistoryEvent[]
): SupportChatRoomMeta {
  const meta = createEmptySupportChatMeta();
  const sorted = [...events].sort(
    (a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id)
  );
  const tagSet = new Set<string>();

  for (const ev of sorted) {
    switch (ev.eventType) {
      case 'status_change':
        if (ev.status) meta.status = ev.status;
        break;
      case 'priority_change':
        if (ev.priority) meta.priority = ev.priority;
        break;
      case 'tag_toggle':
        if (ev.tag) {
          if (tagSet.has(ev.tag)) tagSet.delete(ev.tag);
          else tagSet.add(ev.tag);
        }
        break;
      case 'claim_ticket':
        meta.assignedAdminUid = ev.assignedAdminUid ?? null;
        meta.assignedAdminName = ev.assignedAdminName ?? null;
        break;
      case 'delete_message':
        if (ev.targetMessageId) {
          meta.deletedMessages[ev.targetMessageId] = {
            deletedByName: ev.actorName,
            deletedAtMs: ev.createdAtMs,
          };
          if (meta.pinnedMessageId === ev.targetMessageId) {
            meta.pinnedMessageId = null;
          }
        }
        break;
      case 'restore_message':
        if (ev.targetMessageId) {
          delete meta.deletedMessages[ev.targetMessageId];
        }
        break;
      case 'clear_history':
        if (typeof ev.clearedBeforeMs === 'number') {
          meta.clearedBeforeMs = Math.max(meta.clearedBeforeMs, ev.clearedBeforeMs);
        } else {
          meta.clearedBeforeMs = Math.max(meta.clearedBeforeMs, ev.createdAtMs);
        }
        meta.pinnedMessageId = null;
        break;
      case 'pin_message':
        if (ev.targetMessageId) {
          meta.pinnedMessageId = ev.targetMessageId;
        }
        break;
      case 'unpin_message':
        meta.pinnedMessageId = null;
        break;
    }
  }

  meta.tags = Array.from(tagSet);
  meta.eventLog = [...sorted].reverse();
  return meta;
}

export function filterActiveSupportMessages(
  allMessages: SupportChatMessage[],
  meta: SupportChatRoomMeta
): SupportChatMessage[] {
  return allMessages.filter(
    (m) => m.createdAtMs > meta.clearedBeforeMs && !meta.deletedMessages[m.id]
  );
}

export interface SupportChatImagePayload {
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  width: number;
  height: number;
}

function buildSupportChatPayload(input: {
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
  image?: SupportChatImagePayload;
  replyToId?: string;
  replyToSnippet?: string;
  replyToSender?: string;
}) {
  const cleanText = clampString(input.text, 1000);
  const cleanName =
    clampString(input.senderName || (input.senderRole === 'admin' ? 'Admin' : 'Shop Owner'), 80) ||
    'User';
  const cleanEmail = clampString(input.senderEmail || '', BLUEPRINT_LIMITS.EMAIL_MAX);

  return {
    restaurantId: input.roomId,
    orderNumber: 'CHAT-MSG',
    tableCode: input.senderRole === 'admin' ? 'ADMIN' : 'OWNER',
    guestLabel: clampString(cleanName, BLUEPRINT_LIMITS.GUEST_LABEL_MAX) || 'User',
    note: clampString(cleanText || (input.image ? '[Photo]' : ''), BLUEPRINT_LIMITS.ORDER_NOTE_MAX),
    items: [
      {
        itemId: 'chat-msg',
        name: cleanName,
        price: 0,
        quantity: 1,
        note:
          input.senderRole === 'admin'
            ? input.isPrimaryAdmin
              ? 'primary_admin'
              : 'admin'
            : 'owner',
      },
      {
        type: 'support_chat_v1',
        id: input.id,
        roomId: input.roomId,
        customerUid: input.customerUid,
        senderUid: input.senderUid,
        senderName: cleanName,
        senderEmail: cleanEmail,
        senderRole: input.senderRole,
        isPrimaryAdmin: input.isPrimaryAdmin,
        text: cleanText,
        createdAtMs: input.createdAtMs,
        ...(input.image
          ? {
              imageDataUrl: input.image.dataUrl,
              imageMimeType: input.image.mimeType,
              imageWidth: Math.max(1, Math.min(BLUEPRINT_LIMITS.GALLERY_DIMENSION_MAX, Math.round(input.image.width))),
              imageHeight: Math.max(1, Math.min(BLUEPRINT_LIMITS.GALLERY_DIMENSION_MAX, Math.round(input.image.height))),
            }
          : {}),
        ...(input.replyToId ? { replyToId: input.replyToId } : {}),
        ...(input.replyToSnippet
          ? { replyToSnippet: clampString(input.replyToSnippet, 140) }
          : {}),
        ...(input.replyToSender
          ? { replyToSender: clampString(input.replyToSender, 60) }
          : {}),
      },
    ],
    totalAmount: 0,
    currency: 'MMK' as const,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

async function ensureSupportRoomExists(input: {
  customerUid: string;
  customerName: string;
  customerEmail: string;
  actorUser: User;
  taglinePreview?: string;
}): Promise<string> {
  const roomId = getSupportChatRoomId(input.customerUid);
  const roomRef = doc(db, 'restaurants', roomId);
  const safeCustomerName =
    clampString(input.customerName || input.customerEmail || 'Shop Owner', 80) || 'Shop Owner';
  const safeCustomerEmail = clampString(input.customerEmail || '', 300);
  const safeTagline = clampString(input.taglinePreview || 'Support conversation', 160);

  const roomSnap = await getDoc(roomRef);
  if (!roomSnap.exists()) {
    await setDoc(roomRef, {
      ownerId: input.actorUser.uid,
      name: safeCustomerName,
      tagline: safeTagline,
      cuisine: 'SupportChat',
      city: clampString(input.customerUid, 60),
      currency: 'MMK',
      coverImage: safeCustomerEmail,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (roomSnap.data()?.ownerId === input.actorUser.uid) {
    await updateDoc(roomRef, {
      name: safeCustomerName,
      tagline: safeTagline,
      cuisine: 'SupportChat',
      city: clampString(input.customerUid, 60),
      currency: 'MMK',
      coverImage: safeCustomerEmail,
      updatedAt: serverTimestamp(),
    });
  }
  return roomId;
}

export async function sendSupportChatMessage(input: {
  customerUid: string;
  customerName: string;
  customerEmail: string;
  senderUser: User;
  senderRole: SupportChatSenderRole;
  isPrimaryAdmin: boolean;
  text: string;
  image?: SupportChatImagePayload;
  replyToId?: string;
  replyToSnippet?: string;
  replyToSender?: string;
}): Promise<SupportChatMessage> {
  if (input.senderRole === 'admin' && input.customerUid === input.senderUser.uid) {
    throw new Error('Admin accounts cannot send support messages to themselves.');
  }

  const trimmedText = clampString(input.text, 1000);
  if (input.image) {
    if (
      !input.image.dataUrl.startsWith('data:image/') ||
      input.image.dataUrl.length < 20 ||
      input.image.dataUrl.length > BLUEPRINT_LIMITS.GALLERY_DATA_URL_MAX
    ) {
      throw new Error('Selected photo is invalid or exceeds size limit.');
    }
  }
  if (!trimmedText && !input.image) {
    throw new Error('Please enter a message or attach a screenshot.');
  }

  const roomId = getSupportChatRoomId(input.customerUid);
  const nowMs = Date.now();
  const safeCustomerName =
    clampString(input.customerName || input.customerEmail || 'Shop Owner', 80) || 'Shop Owner';

  try {
    await ensureSupportRoomExists({
      customerUid: input.customerUid,
      customerName: safeCustomerName,
      customerEmail: input.customerEmail,
      actorUser: input.senderUser,
      taglinePreview: trimmedText || 'Sent a photo',
    });

    const msgId = generateSafeId('msg');
    const senderName =
      clampString(
        input.senderUser.displayName ||
          (input.senderRole === 'admin' ? 'Admin' : safeCustomerName),
        80
      ) || 'User';
    const senderEmail = clampString(input.senderUser.email || '', BLUEPRINT_LIMITS.EMAIL_MAX);

    const payload = buildSupportChatPayload({
      id: msgId,
      roomId,
      customerUid: input.customerUid,
      senderUid: input.senderUser.uid,
      senderName,
      senderEmail,
      senderRole: input.senderRole,
      isPrimaryAdmin: input.isPrimaryAdmin,
      text: trimmedText,
      createdAtMs: nowMs,
      image: input.image,
      replyToId: input.replyToId,
      replyToSnippet: input.replyToSnippet,
      replyToSender: input.replyToSender,
    });

    const batch = writeBatch(db);
    batch.set(doc(db, 'restaurants', roomId, 'orders', msgId), payload);
    batch.set(doc(db, 'restaurants', roomId, 'customerHistory', msgId), payload);
    await batch.commit();

    return {
      id: msgId,
      roomId,
      customerUid: input.customerUid,
      senderUid: input.senderUser.uid,
      senderName,
      senderEmail,
      senderRole: input.senderRole,
      isPrimaryAdmin: input.isPrimaryAdmin,
      text: trimmedText,
      createdAtMs: nowMs,
      ...(input.image
        ? {
            imageDataUrl: input.image.dataUrl,
            imageMimeType: input.image.mimeType,
            imageWidth: input.image.width,
            imageHeight: input.image.height,
          }
        : {}),
      replyToId: input.replyToId,
      replyToSnippet: input.replyToSnippet,
      replyToSender: input.replyToSender,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `restaurants/${roomId}/customerHistory`);
  }
}

export async function deleteSupportChatThreadPermanently(customerUid: string): Promise<void> {
  const cleanUid = (customerUid || '').trim();
  if (!cleanUid) {
    throw new Error('Customer UID is required to delete a support chat.');
  }
  const roomId = getSupportChatRoomId(cleanUid);

  const wipeSubcollection = async (subcollectionName: 'orders' | 'customerHistory') => {
    const colPath = `restaurants/${roomId}/${subcollectionName}`;
    const colRef = collection(db, 'restaurants', roomId, subcollectionName);
    while (true) {
      let snap;
      try {
        snap = await getDocs(
          query(colRef, where('restaurantId', '==', roomId), limit(400))
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
      if (snap.empty) break;
      try {
        const batch = writeBatch(db);
        for (const d of snap.docs) {
          batch.delete(d.ref);
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, colPath);
      }
      if (snap.size < 400) break;
    }
  };

  await wipeSubcollection('orders');
  await wipeSubcollection('customerHistory');

  const roomPath = `restaurants/${roomId}`;
  try {
    const roomRef = doc(db, 'restaurants', roomId);
    const roomSnap = await getDoc(roomRef);
    if (roomSnap.exists()) {
      await deleteDoc(roomRef);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, roomPath);
  }
}

export async function sendSupportChatHistoryEvent(input: {
  customerUid: string;
  customerName: string;
  customerEmail: string;
  actorUser: User;
  eventType: SupportChatEventType;
  status?: SupportChatStatus;
  priority?: SupportChatPriority;
  tag?: string;
  assignedAdminUid?: string | null;
  assignedAdminName?: string | null;
  targetMessageId?: string;
  clearedBeforeMs?: number;
}): Promise<void> {
  const roomId = getSupportChatRoomId(input.customerUid);
  const nowMs = Date.now();
  const actorName =
    clampString(input.actorUser.displayName || input.actorUser.email || 'Admin', 80) || 'Admin';

  try {
    await ensureSupportRoomExists({
      customerUid: input.customerUid,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      actorUser: input.actorUser,
    });

    const eventId = generateSafeId('chatev');
    const summaryNote = clampString(
      `${input.eventType}:${input.status || input.priority || input.tag || input.targetMessageId || 'history'}`,
      BLUEPRINT_LIMITS.ORDER_NOTE_MAX
    );

    const payload = {
      restaurantId: roomId,
      orderNumber: 'CHAT-EVENT',
      tableCode: 'META',
      guestLabel: clampString(actorName, BLUEPRINT_LIMITS.GUEST_LABEL_MAX) || 'Admin',
      note: summaryNote,
      items: [
        {
          itemId: 'chat-meta',
          name: actorName,
          price: 0,
          quantity: 1,
          note: clampString(input.eventType, BLUEPRINT_LIMITS.ITEM_NOTE_MAX),
        },
        {
          type: 'support_chat_event_v1',
          id: eventId,
          roomId,
          customerUid: input.customerUid,
          eventType: input.eventType,
          actorUid: input.actorUser.uid,
          actorName,
          actorRole: 'admin',
          createdAtMs: nowMs,
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.tag !== undefined ? { tag: input.tag } : {}),
          ...(input.assignedAdminUid !== undefined
            ? { assignedAdminUid: input.assignedAdminUid }
            : {}),
          ...(input.assignedAdminName !== undefined
            ? { assignedAdminName: input.assignedAdminName }
            : {}),
          ...(input.targetMessageId !== undefined ? { targetMessageId: input.targetMessageId } : {}),
          ...(input.clearedBeforeMs !== undefined ? { clearedBeforeMs: input.clearedBeforeMs } : {}),
        },
      ],
      totalAmount: 0,
      currency: 'MMK' as const,
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'restaurants', roomId, 'orders', eventId), payload);
    batch.set(doc(db, 'restaurants', roomId, 'customerHistory', eventId), payload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `restaurants/${roomId}/customerHistory`);
  }
}

export function subscribeToSupportChatMessages(
  customerUid: string,
  onChange: (messages: SupportChatMessage[]) => void,
  onMetaChange?: (meta: SupportChatRoomMeta) => void
): Unsubscribe {
  const roomId = getSupportChatRoomId(customerUid);
  let active = true;
  let historyUnsub: Unsubscribe | null = null;
  let listeningHistory = false;

  const detachHistory = () => {
    if (historyUnsub) {
      historyUnsub();
      historyUnsub = null;
    }
    listeningHistory = false;
  };

  const roomUnsub = onSnapshot(
    doc(db, 'restaurants', roomId),
    (roomSnap) => {
      if (!active) return;
      const ready = roomSnap.exists() && roomSnap.data()?.isActive === true;
      if (!ready) {
        detachHistory();
        onChange([]);
        onMetaChange?.(createEmptySupportChatMeta());
        return;
      }
      if (listeningHistory) return;
      listeningHistory = true;
      const q = query(
        collection(db, 'restaurants', roomId, 'customerHistory'),
        where('restaurantId', '==', roomId),
        limit(500)
      );
      historyUnsub = onSnapshot(
        q,
        (snap) => {
          if (!active) return;
          const allMessages = snap.docs
            .map((d) => parseSupportChatMessage(d.id, roomId, customerUid, d.data()))
            .filter((m): m is SupportChatMessage => m !== null)
            .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
          const events = snap.docs
            .map((d) => parseSupportChatEvent(d.id, roomId, customerUid, d.data()))
            .filter((ev): ev is SupportChatHistoryEvent => ev !== null);
          const meta = deriveSupportChatRoomMeta(events);
          onMetaChange?.(meta);
          onChange(filterActiveSupportMessages(allMessages, meta));
        },
        () => {
          if (active) {
            onChange([]);
            onMetaChange?.(createEmptySupportChatMeta());
          }
        }
      );
    },
    () => {
      if (active) {
        onChange([]);
        onMetaChange?.(createEmptySupportChatMeta());
      }
    }
  );

  return () => {
    active = false;
    roomUnsub();
    detachHistory();
  };
}

export function subscribeToAllSupportChatRooms(
  onChange: (data: {
    rooms: SupportChatRoomSummary[];
    messagesByRoom: Record<string, SupportChatMessage[]>;
  }) => void
): Unsubscribe {
  let active = true;
  const roomDocs = new Map<
    string,
    { customerUid: string; customerName: string; customerEmail: string; updatedAtMs: number }
  >();
  const messagesMap = new Map<string, SupportChatMessage[]>();
  const eventsMap = new Map<string, SupportChatHistoryEvent[]>();
  const roomUnsubs = new Map<string, Unsubscribe>();

  const emitAll = () => {
    if (!active) return;
    const rooms: SupportChatRoomSummary[] = [];
    const messagesByRoom: Record<string, SupportChatMessage[]> = {};

    for (const [roomId, metaDoc] of roomDocs.entries()) {
      const allMsgs = messagesMap.get(roomId) || [];
      const roomEvents = eventsMap.get(roomId) || [];
      const meta = deriveSupportChatRoomMeta(roomEvents);
      const activeMsgs = filterActiveSupportMessages(allMsgs, meta);

      messagesByRoom[roomId] = allMsgs;
      const lastMsg = activeMsgs[activeMsgs.length - 1] || allMsgs[allMsgs.length - 1];

      const adminMap = new Map<string, SupportChatAdminParticipant>();
      for (const m of allMsgs) {
        if (m.senderRole === 'admin' && m.senderUid) {
          adminMap.set(m.senderUid, {
            uid: m.senderUid,
            name: m.senderName,
            email: m.senderEmail,
            isPrimaryAdmin: m.isPrimaryAdmin,
          });
        }
      }

      const lastActiveMsg = activeMsgs[activeMsgs.length - 1];
      rooms.push({
        roomId,
        customerUid: metaDoc.customerUid,
        customerName: metaDoc.customerName,
        customerEmail: metaDoc.customerEmail,
        lastMessageText: lastActiveMsg
          ? lastActiveMsg.text || (lastActiveMsg.imageDataUrl ? 'Sent a photo' : '')
          : '',
        lastMessageHasImage: Boolean(lastActiveMsg?.imageDataUrl),
        lastSenderRole: lastActiveMsg ? lastActiveMsg.senderRole : null,
        lastSenderName: lastActiveMsg ? lastActiveMsg.senderName : '',
        lastMessageAtMs: lastMsg?.createdAtMs || metaDoc.updatedAtMs,
        totalMessageCount: allMsgs.length,
        activeMessageCount: activeMsgs.length,
        archivedMessageCount: Math.max(0, allMsgs.length - activeMsgs.length),
        adminParticipants: Array.from(adminMap.values()),
        meta,
      });
    }

    rooms.sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
    onChange({ rooms, messagesByRoom });
  };

  const roomsQuery = query(
    collection(db, 'restaurants'),
    where('isActive', '==', true),
    limit(250)
  );

  const rootUnsub = onSnapshot(
    roomsQuery,
    (snap) => {
      if (!active) return;
      const activeRoomIds = new Set<string>();

      for (const d of snap.docs) {
        const raw = d.data() as Record<string, unknown>;
        if (!d.id.startsWith('sys-chat-') || raw.cuisine !== 'SupportChat') continue;

        activeRoomIds.add(d.id);
        const customerUid =
          typeof raw.city === 'string' && raw.city.trim()
            ? raw.city.trim()
            : d.id.slice('sys-chat-'.length);
        const customerName =
          typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Shop Owner';
        const customerEmail =
          typeof raw.coverImage === 'string' ? raw.coverImage.trim() : '';
        const updatedAtMs =
          getTimestampMillis(raw.updatedAt as { toMillis?: () => number } | undefined) ||
          getTimestampMillis(raw.createdAt as { toMillis?: () => number } | undefined);

        roomDocs.set(d.id, { customerUid, customerName, customerEmail, updatedAtMs });

        if (!roomUnsubs.has(d.id)) {
          const roomId = d.id;
          const q = query(
            collection(db, 'restaurants', roomId, 'customerHistory'),
            where('restaurantId', '==', roomId),
            limit(500)
          );
          const unsub = onSnapshot(
            q,
            (msgSnap) => {
              if (!active) return;
              const parsedMsgs: SupportChatMessage[] = [];
              const parsedEvents: SupportChatHistoryEvent[] = [];
              for (const mDoc of msgSnap.docs) {
                const rawMsg = mDoc.data();
                const parsedMsg = parseSupportChatMessage(mDoc.id, roomId, customerUid, rawMsg);
                if (parsedMsg) {
                  parsedMsgs.push(parsedMsg);
                  continue;
                }
                const parsedEv = parseSupportChatEvent(mDoc.id, roomId, customerUid, rawMsg);
                if (parsedEv) {
                  parsedEvents.push(parsedEv);
                }
              }
              parsedMsgs.sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
              messagesMap.set(roomId, parsedMsgs);
              eventsMap.set(roomId, parsedEvents);
              emitAll();
            },
            () => {
              if (active) emitAll();
            }
          );
          roomUnsubs.set(roomId, unsub);
        }
      }

      for (const [existingRoomId, unsub] of roomUnsubs.entries()) {
        if (!activeRoomIds.has(existingRoomId)) {
          unsub();
          roomUnsubs.delete(existingRoomId);
          roomDocs.delete(existingRoomId);
          messagesMap.delete(existingRoomId);
          eventsMap.delete(existingRoomId);
        }
      }

      emitAll();
    },
    () => {
      if (active) emitAll();
    }
  );

  return () => {
    active = false;
    rootUnsub();
    roomUnsubs.forEach((u) => u());
    roomUnsubs.clear();
  };
}



