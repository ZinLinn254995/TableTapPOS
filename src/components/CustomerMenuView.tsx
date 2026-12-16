import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Bell,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Clock,
  Droplets,
  MessageSquare,
  Minus,
  PauseCircle,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
  XCircle,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  formatCurrency,
  GENERATED_ASSETS,
  type CartEntry,
  type DiningTable,
  type Lang,
  type MenuItem,
  type Order,
  type OrderStatus,
  type Restaurant,
  type ServiceType,
  type ThemeMode,
} from '../types';
import { copy, getServiceTypeLabel, getStatusLabel } from '../i18n';
import {
  clearCustomerHistoryBatch,
  createServiceRequest,
  deleteCustomerHistoryOrder,
  fetchPublicMenuItems,
  fetchPublicTables,
  getCachedShopBundle,
  getRestaurantById,
  isServiceCallOrder,
  orderToServiceRequest,
  placeGuestOrder,
  sanitizeCode,
  subscribeToCustomerHistory,
  subscribeToRestaurant,
} from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';
import { ThemeSelector } from './ThemeSelector';
import type { DashboardTab } from './OwnerDashboardView';

interface CustomerMenuViewProps {
  restaurantId: string;
  initialTableCode?: string;
  lang: Lang;
  onToggleLang: () => void;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  fromOwnerApp?: boolean;
  currentUserUid?: string | null;
  onReturnToDashboard?: (targetTab?: DashboardTab) => void;
}

const STATUS_STEPS: OrderStatus[] = ['pending', 'preparing', 'ready', 'served', 'paid'];

function getCompactStepLabel(status: OrderStatus, lang: Lang): string {
  const map: Record<OrderStatus, { my: string; en: string }> = {
    pending: { my: 'လက်ခံ', en: 'Sent' },
    preparing: { my: 'ချက်နေ', en: 'Cook' },
    ready: { my: 'အသင့်', en: 'Ready' },
    served: { my: 'ပို့ပြီး', en: 'Served' },
    paid: { my: 'ရှင်းပြီး', en: 'Paid' },
    cancelled: { my: 'ပယ်ဖျက်', en: 'Void' },
  };
  return map[status][lang];
}

function getStatusAccent(status: OrderStatus) {
  if (status === 'pending') {
    return {
      text: 'text-amber-700 dark:text-amber-400',
      bar: 'bg-amber-500',
      iconBg: 'bg-amber-500 text-white',
    };
  }
  if (status === 'preparing') {
    return {
      text: 'text-blue-700 dark:text-blue-400',
      bar: 'bg-blue-600 dark:bg-blue-500',
      iconBg: 'bg-blue-600 dark:bg-blue-500 text-white',
    };
  }
  if (status === 'ready') {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      bar: 'bg-emerald-600 dark:bg-emerald-500',
      iconBg: 'bg-emerald-600 dark:bg-emerald-500 text-white',
    };
  }
  if (status === 'served') {
    return {
      text: 'text-indigo-700 dark:text-indigo-400',
      bar: 'bg-indigo-600 dark:bg-indigo-500',
      iconBg: 'bg-indigo-600 dark:bg-indigo-500 text-white',
    };
  }
  if (status === 'paid') {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      bar: 'bg-emerald-600 dark:bg-emerald-500',
      iconBg: 'bg-emerald-600 dark:bg-emerald-500 text-white',
    };
  }
  return {
    text: 'text-red-600 dark:text-red-400',
    bar: 'bg-red-500',
    iconBg: 'bg-red-600 text-white',
  };
}

function formatOrderClockTime(order: Order): string {
  if (!order.createdAt || typeof order.createdAt.toDate !== 'function') return '';
  return order.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function CustomerMenuView({
  restaurantId,
  initialTableCode,
  lang,
  onToggleLang,
  themeMode,
  onChangeTheme,
  fromOwnerApp = false,
  currentUserUid = null,
  onReturnToDashboard,
}: CustomerMenuViewProps) {
  const t = copy[lang];
  const langRef = useRef(lang);
  langRef.current = lang;
  const canGoBackToOwner = Boolean(fromOwnerApp && onReturnToDashboard);

  const initialBundle = useMemo(() => getCachedShopBundle(restaurantId), [restaurantId]);
  const hasInitialBundle = Boolean(
    initialBundle.restaurant &&
      (!initialBundle.restaurant.isActive ||
        (initialBundle.menuItems !== null && initialBundle.tables !== null))
  );

  const [restaurant, setRestaurant] = useState<Restaurant | null>(initialBundle.restaurant);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialBundle.menuItems ?? []);
  const [tables, setTables] = useState<DiningTable[]>(initialBundle.tables ?? []);
  const [loading, setLoading] = useState(!hasInitialBundle);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pausedByRules, setPausedByRules] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [selectedTable, setSelectedTable] = useState<string>(() => {
    if (initialTableCode) return sanitizeCode(initialTableCode, 'T-01');
    if (initialBundle.tables && initialBundle.tables.length > 0) {
      return initialBundle.tables[0].code;
    }
    if (initialBundle.restaurant && !initialBundle.restaurant.isActive) {
      return 'COUNTER';
    }
    return '';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [activeDish, setActiveDish] = useState<MenuItem | null>(null);
  const [dishNote, setDishNote] = useState('');
  const [dishQty, setDishQty] = useState(1);

  const [cartOpen, setCartOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [customerTab, setCustomerTab] = useState<'menu' | 'orders'>('menu');

  // Separate Table-Scoped Customer History (live through paid; strictly read-only for guests; owner can clear for new guests without affecting Owner History)
  const [allCustomerHistory, setAllCustomerHistory] = useState<Order[]>([]);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  // Owner-only Customer History clear/delete state
  const [confirmClearTableHistory, setConfirmClearTableHistory] = useState(false);
  const [clearingTableHistory, setClearingTableHistory] = useState(false);
  const [confirmDeleteHistoryId, setConfirmDeleteHistoryId] = useState<string | null>(null);
  const [deletingHistoryId, setDeletingHistoryId] = useState<string | null>(null);

  // Table Service Call state
  const [serviceSheetOpen, setServiceSheetOpen] = useState(false);
  const [selectedServiceType, setSelectedServiceType] = useState<ServiceType>('call_staff');
  const [serviceNote, setServiceNote] = useState('');
  const [sendingService, setSendingService] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [lastServiceSentAt, setLastServiceSentAt] = useState(0);
  const [cooldownNow, setCooldownNow] = useState(() => Date.now());

  const isOwnerSession = Boolean(
    fromOwnerApp && currentUserUid && restaurant && restaurant.ownerId === currentUserUid
  );

  useEffect(() => {
    setAllCustomerHistory([]);
    setReceiptOrderId(null);
    setReceiptOpen(false);
    setServiceSheetOpen(false);
    setCustomerTab('menu');
    setConfirmClearTableHistory(false);
    setConfirmDeleteHistoryId(null);
  }, [restaurantId, fromOwnerApp]);

  useEffect(() => {
    setConfirmClearTableHistory(false);
    setConfirmDeleteHistoryId(null);
  }, [selectedTable, customerTab]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const cached = getCachedShopBundle(restaurantId);
      const hasCompleteCache = Boolean(
        cached.restaurant &&
          (!cached.restaurant.isActive || (cached.menuItems !== null && cached.tables !== null))
      );

      if (hasCompleteCache) {
        setRestaurant(cached.restaurant);
        setMenuItems(cached.menuItems ?? []);
        setTables(cached.tables ?? []);
        if (!initialTableCode) {
          if (cached.tables && cached.tables.length > 0) {
            setSelectedTable((prev) => prev || cached.tables![0].code);
          } else if (cached.restaurant && !cached.restaurant.isActive) {
            setSelectedTable((prev) => prev || 'COUNTER');
          }
        }
        setLoading(false);
        if (refreshNonce === 0 && cached.isFresh) {
          return;
        }
      } else {
        setLoading(true);
      }

      setErrorMsg(null);
      setPausedByRules(false);
      try {
        const shop = await getRestaurantById(restaurantId);
        if (cancelled) return;
        if (!shop) {
          setRestaurant(null);
          setLoading(false);
          return;
        }
        setRestaurant(shop);

        if (!shop.isActive) {
          setMenuItems([]);
          setTables([]);
          if (!initialTableCode) {
            setSelectedTable('COUNTER');
          }
          return;
        }

        const [items, shopTables] = await Promise.all([
          fetchPublicMenuItems(restaurantId),
          fetchPublicTables(restaurantId),
        ]);
        if (cancelled) return;
        setMenuItems(items);
        setTables(shopTables);

        if (!initialTableCode && shopTables.length > 0) {
          setSelectedTable((prev) => prev || shopTables[0].code);
        } else if (!initialTableCode) {
          setSelectedTable((prev) => prev || 'COUNTER');
        }
      } catch (err) {
        if (!cancelled && !hasCompleteCache) {
          const raw = err instanceof Error ? err.message : '';
          if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
            setPausedByRules(true);
          } else {
            setErrorMsg(
              langRef.current === 'my'
                ? 'ဆိုင်အချက်အလက်များ ဖတ်ယူ၍မရပါ။ အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်မံကြိုးစားပါ။'
                : 'Unable to load menu right now. Please check your connection and try again.'
            );
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [restaurantId, initialTableCode, refreshNonce]);

  // Live restaurant open/paused status sync
  useEffect(() => {
    const unsub = subscribeToRestaurant(
      restaurantId,
      (liveShop) => {
        if (!liveShop) return;
        setPausedByRules(false);
        setRestaurant((prev) => {
          const wasInactive = prev ? !prev.isActive : false;
          if (!liveShop.isActive) {
            setCartOpen(false);
            setServiceSheetOpen(false);
            setActiveDish(null);
          } else if (wasInactive) {
            void Promise.all([
              fetchPublicMenuItems(restaurantId),
              fetchPublicTables(restaurantId),
            ])
              .then(([items, shopTables]) => {
                setMenuItems(items);
                setTables(shopTables);
                if (!initialTableCode && shopTables.length > 0) {
                  setSelectedTable((curr) => (curr && curr !== 'COUNTER' ? curr : shopTables[0].code));
                }
              })
              .catch(() => {
                // Ignore transient error
              });
          }
          return liveShop;
        });
      },
      () => {
        // Ignore snapshot errors when rules block inactive reads
      }
    );
    return unsub;
  }, [restaurantId, initialTableCode]);

  const isShopActive = Boolean(restaurant?.isActive);

  useEffect(() => {
    if (!isShopActive) {
      setAllCustomerHistory([]);
      return;
    }
    const unsub = subscribeToCustomerHistory(
      restaurantId,
      (liveHistory) => {
        setAllCustomerHistory(liveHistory);
      },
      () => {
        // Ignore transient read errors if shop pauses
      }
    );
    return unsub;
  }, [restaurantId, isShopActive]);

  const activeTableCode = (selectedTable || 'COUNTER').toUpperCase();

  const serviceRequests = useMemo(
    () => allCustomerHistory.filter(isServiceCallOrder).map(orderToServiceRequest),
    [allCustomerHistory]
  );

  const activeTableServiceCall = useMemo(
    () =>
      serviceRequests.find(
        (r) => r.tableCode.toUpperCase() === activeTableCode && r.status !== 'completed'
      ) || null,
    [serviceRequests, activeTableCode]
  );

  const pendingCallCreatedAtMs =
    activeTableServiceCall?.status === 'pending' &&
    activeTableServiceCall.createdAt &&
    typeof activeTableServiceCall.createdAt.toMillis === 'function'
      ? activeTableServiceCall.createdAt.toMillis()
      : 0;

  const latestCooldownStart = Math.max(lastServiceSentAt, pendingCallCreatedAtMs);
  const serviceCooldownSeconds =
    activeTableServiceCall?.status === 'pending' && latestCooldownStart > 0
      ? Math.max(0, Math.ceil((latestCooldownStart + 45_000 - cooldownNow) / 1000))
      : 0;

  useEffect(() => {
    if (!serviceSheetOpen || serviceCooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [serviceSheetOpen, serviceCooldownSeconds]);

  const trackedOrders = useMemo(
    () =>
      allCustomerHistory.filter(
        (o) => !isServiceCallOrder(o) && o.tableCode.toUpperCase() === activeTableCode
      ),
    [allCustomerHistory, activeTableCode]
  );

  const activeGuestOrders = useMemo(
    () =>
      trackedOrders.filter(
        (o) =>
          o.status === 'pending' ||
          o.status === 'preparing' ||
          o.status === 'ready' ||
          o.status === 'served'
      ),
    [trackedOrders]
  );

  const historyGuestOrders = useMemo(
    () => trackedOrders.filter((o) => o.status === 'paid' || o.status === 'cancelled'),
    [trackedOrders]
  );

  const unpaidBillTotal = useMemo(
    () => activeGuestOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    [activeGuestOrders]
  );

  const receiptOrder = receiptOrderId
    ? allCustomerHistory.find((o) => o.id === receiptOrderId) || null
    : null;

  async function handleDeleteSingleCustomerHistory(orderId: string) {
    if (!isOwnerSession || !restaurant || deletingHistoryId) return;
    setDeletingHistoryId(orderId);
    try {
      await deleteCustomerHistoryOrder(restaurant.id, orderId);
      setConfirmDeleteHistoryId(null);
    } finally {
      setDeletingHistoryId(null);
    }
  }

  async function handleClearTableCustomerHistory() {
    if (!isOwnerSession || !restaurant || clearingTableHistory || trackedOrders.length === 0) return;
    setClearingTableHistory(true);
    try {
      await clearCustomerHistoryBatch(
        restaurant.id,
        trackedOrders.map((o) => o.id)
      );
      setConfirmClearTableHistory(false);
      setConfirmDeleteHistoryId(null);
    } finally {
      setClearingTableHistory(false);
    }
  }

  const categories = useMemo(() => {
    const set = new Set<string>();
    menuItems.forEach((item) => set.add(item.category));
    return Array.from(set);
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      const catMatch = selectedCategory === 'ALL' || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [menuItems, searchQuery, selectedCategory]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of filteredItems) {
      const existing = map.get(item.category);
      if (existing) existing.push(item);
      else map.set(item.category, [item]);
    }
    return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
  }, [filteredItems]);

  const totalItemsInCart = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [cart]
  );

  function addToCart(item: MenuItem, quantity = 1, note = '') {
    if (!item.isAvailable) return;
    const cleanNote = note.trim().slice(0, BLUEPRINT_LIMITS.ITEM_NOTE_MAX);
    setCart((prev) => {
      const idx = prev.findIndex((e) => e.item.id === item.id && e.note === cleanNote);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(BLUEPRINT_LIMITS.ITEM_QTY_MAX, next[idx].quantity + quantity),
        };
        return next;
      }
      if (prev.length >= BLUEPRINT_LIMITS.ORDER_ITEMS_MAX) return prev;
      return [...prev, { item, quantity, note: cleanNote }];
    });
  }

  function decrementItemFromMenu(itemId: string) {
    setCart((prev) => {
      let targetIdx = -1;
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].item.id === itemId) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx < 0) return prev;
      const next = [...prev];
      if (next[targetIdx].quantity <= 1) {
        next.splice(targetIdx, 1);
      } else {
        next[targetIdx] = { ...next[targetIdx], quantity: next[targetIdx].quantity - 1 };
      }
      return next;
    });
  }

  function updateCartEntryQty(index: number, delta: number) {
    setCart((prev) => {
      const next = [...prev];
      const updatedQty = next[index].quantity + delta;
      if (updatedQty <= 0) {
        next.splice(index, 1);
      } else {
        next[index] = {
          ...next[index],
          quantity: Math.min(BLUEPRINT_LIMITS.ITEM_QTY_MAX, updatedQty),
        };
      }
      return next;
    });
  }

  function getItemCountInCart(itemId: string): number {
    return cart.filter((e) => e.item.id === itemId).reduce((sum, e) => sum + e.quantity, 0);
  }

  function openDishSheet(item: MenuItem) {
    if (!item.isAvailable) return;
    setActiveDish(item);
    setDishQty(1);
    setDishNote('');
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!restaurant || cart.length === 0 || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await placeGuestOrder({
        restaurantId: restaurant.id,
        tableCode: selectedTable || 'COUNTER',
        guestLabel: guestName,
        note: orderNote,
        currency: restaurant.currency,
        items: cart.map((entry) => ({
          itemId: entry.item.id,
          name: entry.item.name,
          price: entry.item.price,
          quantity: entry.quantity,
          note: entry.note,
        })),
      });
      setReceiptOrderId(result.id);
      setCart([]);
      setOrderNote('');
      setCartOpen(false);
      setReceiptOpen(true);
    } catch (err) {
      setSubmitError(
        lang === 'my'
          ? 'အော်ဒါတင်ရာတွင် အမှားဖြစ်သွားပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။'
          : err instanceof Error
            ? err.message
            : 'Could not place order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendServiceCall(e: React.FormEvent) {
    e.preventDefault();
    if (!restaurant || !restaurant.isActive || sendingService) return;
    if (serviceCooldownSeconds > 0) return;
    setSendingService(true);
    setServiceError(null);
    try {
      await createServiceRequest({
        restaurantId: restaurant.id,
        tableCode: selectedTable || 'COUNTER',
        serviceType: selectedServiceType,
        note: serviceNote,
        currency: restaurant.currency,
      });
      const now = Date.now();
      setLastServiceSentAt(now);
      setCooldownNow(now);
      setServiceNote('');
      setServiceSheetOpen(false);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const isPermDenied =
        raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied');
      setServiceError(
        isPermDenied
          ? lang === 'my'
            ? 'Firestore Rules အသစ်ကို Firebase Console တွင် Publish မလုပ်ရသေးပါ (သို့) ဆိုင်ပိတ်ထားပါသည်။'
            : 'Service calls require publishing the updated Firestore security rules in Firebase Console.'
          : lang === 'my'
            ? 'ဝန်ဆောင်မှုခေါ်ဆိုရာတွင် အမှားဖြစ်သွားပါသည်။ ထပ်မံကြိုးစားပါ။'
            : raw || 'Could not send service request. Please try again.'
      );
    } finally {
      setSendingService(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#F4F5F7] dark:bg-zinc-950 pb-28 animate-pulse">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-3 pt-safe space-y-2.5">
          {/* Unified Cover, Shop Identity & Table Bar Skeleton */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(9,9,11,0.05)] dark:shadow-none">
            <div className="relative h-36 sm:h-44 w-full bg-zinc-200 dark:bg-zinc-800">
              <div className="absolute inset-x-0 top-0 p-3 sm:p-4 flex items-center justify-between gap-2">
                <div>
                  {canGoBackToOwner && (
                    <div className="h-9 w-20 rounded-full bg-white/75 dark:bg-zinc-900/75" />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-9 w-24 rounded-full bg-white/75 dark:bg-zinc-900/75" />
                  <div className="h-9 w-16 rounded-full bg-white/75 dark:bg-zinc-900/75" />
                </div>
              </div>

              <div className="absolute inset-x-0 bottom-0 px-3.5 pb-3 sm:px-4 sm:pb-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-5 w-44 sm:w-56 rounded-lg bg-white/65 dark:bg-zinc-700/80" />
                  <div className="h-4 w-16 rounded-md bg-white/50 dark:bg-zinc-700/60" />
                </div>
                <div className="h-3.5 w-32 rounded-md bg-white/45 dark:bg-zinc-700/50" />
              </div>
            </div>

            <div className="px-3.5 py-2.5 sm:px-4 flex items-center justify-between gap-3 bg-white dark:bg-zinc-900">
              <div className="flex items-center gap-2.5">
                <div className="h-3.5 w-10 rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-9 w-20 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-700" />
              </div>
              <div className="h-3.5 w-12 rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
          </div>

          {/* Search & Category Bar Skeleton */}
          <div className="-mt-2.5 py-2.5 space-y-2.5">
            <div className="h-[42px] w-full bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-xl px-3.5 flex items-center gap-2.5">
              <div className="w-4 h-4 rounded-full bg-zinc-200 dark:bg-zinc-800 shrink-0" />
              <div className="h-3.5 w-36 rounded bg-zinc-200/80 dark:bg-zinc-800" />
            </div>

            <div className="flex items-center gap-2 overflow-hidden">
              <div className="h-9 w-16 rounded-xl bg-zinc-300 dark:bg-zinc-700 shrink-0" />
              <div className="h-9 w-24 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shrink-0" />
              <div className="h-9 w-20 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shrink-0" />
              <div className="h-9 w-24 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shrink-0" />
            </div>
          </div>

          {/* Menu Section Skeleton */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between px-1">
              <div className="h-4 w-28 rounded bg-zinc-300/80 dark:bg-zinc-800" />
              <div className="h-3.5 w-5 rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>

            {/* Mobile Grouped Dish List Skeleton */}
            <div className="sm:hidden bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-start gap-3">
                    <div className="w-[82px] h-[82px] rounded-xl bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                    <div className="flex-1 min-w-0 min-h-[82px] flex flex-col justify-between py-0.5">
                      <div className="space-y-1.5">
                        <div className="h-4 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
                        <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800/70" />
                        <div className="h-3 w-2/3 rounded bg-zinc-100 dark:bg-zinc-800/70" />
                      </div>
                      <div className="h-4 w-20 rounded bg-zinc-200 dark:bg-zinc-800" />
                    </div>
                  </div>
                  <div className="h-10 w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-700/80" />
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Grid Skeleton */}
            <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none"
                >
                  <div className="aspect-[4/3] w-full bg-zinc-200 dark:bg-zinc-800" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-4 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
                    <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800/70" />
                    <div className="pt-2 flex items-center justify-between gap-2">
                      <div className="h-4 w-20 rounded bg-zinc-200 dark:bg-zinc-800" />
                      <div className="h-9 w-20 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-700/80" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Navigation Bar Skeleton */}
        <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-zinc-900/95 border-t border-zinc-200/80 dark:border-zinc-800 pb-safe">
          <div className="max-w-4xl mx-auto min-h-[64px] pt-1.5 pb-1 grid grid-cols-2">
            {[0, 1].map((idx) => (
              <div key={idx} className="flex flex-col items-center justify-center gap-1">
                <div className="h-7 w-14 rounded-full bg-zinc-200/80 dark:bg-zinc-800" />
                <div className="h-2.5 w-10 rounded bg-zinc-200 dark:bg-zinc-800" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (pausedByRules) {
    return (
      <div className="min-h-[100dvh] bg-[#F4F5F7] dark:bg-zinc-950 flex flex-col items-center justify-center p-5">
        <div className="max-w-sm w-full mb-3 flex items-center justify-end gap-2">
          <ThemeSelector themeMode={themeMode} onChangeTheme={onChangeTheme} lang={lang} variant="compact" />
        </div>
        <div className="max-w-sm w-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-7 text-center shadow-[0_2px_12px_rgba(9,9,11,0.04)] dark:shadow-none">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/70 flex items-center justify-center mx-auto mb-3.5">
            <PauseCircle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 mb-1.5">
            {t.shopClosedTitle}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed mb-5">
            {lang === 'my'
              ? 'လက်ရှိတွင် စားပွဲ QR ဖြင့် အော်ဒါလက်ခံမှု ယာယီပိတ်ထားပါသည်။ မှာယူလိုပါက ဆိုင်ဝန်ထမ်းထံ တိုက်ရိုက်မှာကြားနိုင်ပါသည်။'
              : 'QR table ordering is currently paused. Please order directly with our staff or check back shortly.'}
          </p>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setRefreshNonce((n) => n + 1)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 rounded-xl hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] transition-all cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{lang === 'my' ? 'ပြန်လည်စစ်ဆေးမည်' : 'Check Again'}</span>
            </button>
            {canGoBackToOwner && (
              <button
                type="button"
                onClick={() => onReturnToDashboard?.('settings')}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 rounded-xl hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-[0.98] transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'my' ? 'Dashboard သို့ပြန်မည်' : 'Back to Dashboard'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg || !restaurant) {
    return (
      <div className="min-h-[100dvh] bg-[#F4F5F7] dark:bg-zinc-950 flex flex-col items-center justify-center p-5">
        <div className="max-w-sm w-full mb-3 flex items-center justify-end gap-2">
          <ThemeSelector themeMode={themeMode} onChangeTheme={onChangeTheme} lang={lang} variant="compact" />
        </div>
        <div className="max-w-sm w-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-7 text-center shadow-[0_2px_12px_rgba(9,9,11,0.04)] dark:shadow-none">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 flex items-center justify-center mx-auto mb-3">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 mb-1.5">{t.shopNotFound}</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">{errorMsg || t.shopClosedDesc}</p>
          <div className="space-y-2">
            {errorMsg && (
              <button
                type="button"
                onClick={() => setRefreshNonce((n) => n + 1)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 rounded-xl hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-[0.98] transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{lang === 'my' ? 'ထပ်မံကြိုးစားမည်' : 'Try Again'}</span>
              </button>
            )}
            {canGoBackToOwner && (
              <button
                type="button"
                onClick={() => onReturnToDashboard?.()}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 rounded-xl hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'my' ? 'နောက်သို့ပြန်မည်' : 'Back to Dashboard'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const latestActiveOrder = activeGuestOrders[0] || null;
  const latestActiveAccent = latestActiveOrder ? getStatusAccent(latestActiveOrder.status) : null;

  return (
    <div
      className={`min-h-[100dvh] bg-[#F4F5F7] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 transition-colors ${
        totalItemsInCart > 0 ? 'pb-44' : 'pb-28'
      }`}
    >
      {/* Main Content Container */}
      <div className="relative z-10 max-w-4xl mx-auto px-3.5 sm:px-6 pt-3 pt-safe space-y-2.5">
        {/* Compact Unified Cover, Shop Identity & Table Bar */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(9,9,11,0.05)] dark:shadow-none">
          {/* Compact Cover with Overlaid Controls & Shop Identity */}
          <div className="relative h-36 sm:h-44 w-full bg-zinc-950 overflow-hidden">
            <FoodImage
              src={restaurant.coverImage || GENERATED_ASSETS.hero}
              alt={restaurant.name}
              fallbackTitle={restaurant.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/35 to-zinc-950/35" />

            {/* Top Controls */}
            <div className="absolute inset-x-0 top-0 p-3 sm:p-4 flex items-center justify-between gap-2">
              <div>
                {canGoBackToOwner && (
                  <button
                    type="button"
                    onClick={() => onReturnToDashboard?.()}
                    className="min-h-[36px] inline-flex items-center gap-1.5 pl-2.5 pr-3.5 py-1.5 text-xs font-semibold text-zinc-950 dark:text-zinc-50 bg-white/92 dark:bg-zinc-900/90 hover:bg-white dark:hover:bg-zinc-900 backdrop-blur-md border border-black/5 dark:border-white/10 active:scale-[0.97] rounded-full shadow-[0_2px_8px_rgba(9,9,11,0.16)] transition-all whitespace-nowrap cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-zinc-950 dark:text-zinc-50 shrink-0" />
                    <span>{lang === 'my' ? 'နောက်သို့' : 'Back'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ThemeSelector
                  themeMode={themeMode}
                  onChangeTheme={onChangeTheme}
                  lang={lang}
                  variant="overlay"
                />
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold text-zinc-950 dark:text-zinc-50 bg-white/92 dark:bg-zinc-900/90 hover:bg-white dark:hover:bg-zinc-900 backdrop-blur-md border border-black/5 dark:border-white/10 active:scale-[0.97] rounded-full shadow-[0_2px_8px_rgba(9,9,11,0.16)] transition-all whitespace-nowrap cursor-pointer"
                >
                  {lang === 'my' ? 'EN' : 'မြန်မာ'}
                </button>
              </div>
            </div>

            {/* Bottom Shop Title, Status & Cuisine Overlay */}
            <div className="absolute inset-x-0 bottom-0 px-3.5 pb-3 pt-6 sm:px-4 sm:pb-3.5 text-white">
              <div className="flex items-baseline justify-between gap-2.5">
                <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white truncate leading-[1.4]">
                  {restaurant.name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    restaurant.isActive ? 'text-emerald-300' : 'text-zinc-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      restaurant.isActive ? 'bg-emerald-400' : 'bg-zinc-400'
                    }`}
                  />
                  <span>
                    {restaurant.isActive
                      ? lang === 'my'
                        ? 'ဖွင့်ထားသည်'
                        : 'Open now'
                      : lang === 'my'
                        ? 'ခေတ္တပိတ်ထားသည်'
                        : 'Paused'}
                  </span>
                </span>
              </div>

              {(restaurant.cuisine || restaurant.city) && (
                <p className="text-[11px] sm:text-xs font-medium text-white/80 truncate mt-0.5">
                  {restaurant.cuisine}
                  {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                  {restaurant.city}
                </p>
              )}
            </div>
          </div>

          {restaurant.tagline && (
            <div className="px-3.5 py-2.5 sm:px-4 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/40">
              <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2 leading-relaxed">
                {restaurant.tagline}
              </p>
            </div>
          )}

          {/* Compact Table Selector & Menu Count Strip */}
          <div className="px-3.5 py-2.5 sm:px-4 flex items-center justify-between gap-3 bg-white dark:bg-zinc-900">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                {t.tableLabel}
              </span>

              {initialTableCode && !fromOwnerApp ? (
                <span className="inline-flex items-center min-h-[36px] px-3 py-1 rounded-lg bg-[#F4F5F7] dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 font-mono text-xs font-bold text-zinc-950 dark:text-zinc-50 tabular-nums whitespace-nowrap">
                  {selectedTable}
                </span>
              ) : tables.length > 0 ? (
                <div className="relative inline-flex items-center">
                  <select
                    aria-label={t.selectTable}
                    value={selectedTable}
                    onChange={(e) => setSelectedTable(e.target.value)}
                    className="appearance-none min-h-[36px] pl-3 pr-8 py-1 rounded-lg bg-[#F4F5F7] dark:bg-zinc-800 hover:bg-zinc-200/70 dark:hover:bg-zinc-700 border border-zinc-200/80 dark:border-zinc-700 font-mono text-xs font-bold text-zinc-950 dark:text-zinc-50 tabular-nums focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-400 transition-colors cursor-pointer"
                  >
                    {selectedTable && !tables.some((tbl) => tbl.code === selectedTable) && (
                      <option value={selectedTable} className="bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50">
                        {selectedTable}
                      </option>
                    )}
                    {tables.map((tbl) => (
                      <option key={tbl.id} value={tbl.code} className="bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50">
                        {tbl.code}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 pointer-events-none absolute right-2.5" />
                </div>
              ) : (
                <span className="inline-flex items-center min-h-[36px] px-3 py-1 rounded-lg bg-[#F4F5F7] dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 font-mono text-xs font-bold text-zinc-950 dark:text-zinc-50 tabular-nums whitespace-nowrap">
                  {selectedTable || 'COUNTER'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {menuItems.length > 0 && (
                <span className="hidden sm:inline text-xs text-zinc-400 dark:text-zinc-500 font-mono tabular-nums whitespace-nowrap">
                  {lang === 'my'
                    ? `${menuItems.length} မျိုး`
                    : `${menuItems.length} ${menuItems.length === 1 ? 'dish' : 'dishes'}`}
                </span>
              )}

              {restaurant.isActive && (
                <button
                  type="button"
                  onClick={() => {
                    setServiceError(null);
                    setCooldownNow(Date.now());
                    setServiceSheetOpen(true);
                  }}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all active:scale-[0.97] whitespace-nowrap cursor-pointer ${
                    activeTableServiceCall?.status === 'acknowledged'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : activeTableServiceCall?.status === 'pending'
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        : 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-950 dark:border-zinc-100 hover:bg-zinc-800 dark:hover:bg-white'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.callStaffBtn}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Live Table Service Call Status Banner */}
        {restaurant.isActive && activeTableServiceCall && (
          <div
            className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
              activeTableServiceCall.status === 'acknowledged'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-100'
                : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-800/70 text-amber-950 dark:text-amber-100'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  activeTableServiceCall.status === 'acknowledged'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500 text-white'
                }`}
              >
                {activeTableServiceCall.status === 'acknowledged' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate leading-[1.45]">
                  {activeTableServiceCall.status === 'acknowledged'
                    ? t.serviceAckStatus
                    : t.servicePendingStatus}
                </p>
                <p className="text-[11px] opacity-80 truncate">
                  {getServiceTypeLabel(activeTableServiceCall.serviceType, lang)}
                  {activeTableServiceCall.note ? ` · ${activeTableServiceCall.note}` : ''}
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] font-bold shrink-0 opacity-75">
              {activeTableServiceCall.tableCode}
            </span>
          </div>
        )}

        {/* Compact Live Order Progress Strip or Paid Customer History Banner on Menu Tab */}
        {customerTab === 'menu' && latestActiveOrder && latestActiveAccent ? (
          <button
            type="button"
            onClick={() => setCustomerTab('orders')}
            className="w-full text-left bg-white dark:bg-zinc-900 border border-zinc-950/15 dark:border-zinc-700 rounded-2xl p-3.5 space-y-2.5 active:scale-[0.99] transition-all shadow-[0_2px_10px_rgba(9,9,11,0.05)] dark:shadow-none cursor-pointer"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${latestActiveAccent.iconBg}`}
                >
                  {latestActiveOrder.status === 'preparing' ? (
                    <ChefHat className="w-4 h-4" />
                  ) : latestActiveOrder.status === 'served' ? (
                    <Banknote className="w-4 h-4" />
                  ) : (
                    <Clock className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className={`text-xs font-bold truncate leading-[1.45] ${latestActiveAccent.text}`}>
                    {getStatusLabel(latestActiveOrder.status, lang)}
                    {latestActiveOrder.status === 'served'
                      ? lang === 'my'
                        ? ' · ငွေရှင်းရန်ကျန်'
                        : ' · Unpaid'
                      : ''}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate tabular-nums">
                    {activeGuestOrders.length > 1
                      ? lang === 'my'
                        ? `လက်ရှိအော်ဒါ ${activeGuestOrders.length} ခု · ${formatCurrency(unpaidBillTotal, restaurant.currency)}`
                        : `${activeGuestOrders.length} active orders · ${formatCurrency(unpaidBillTotal, restaurant.currency)}`
                      : `${latestActiveOrder.orderNumber} · ${formatCurrency(latestActiveOrder.totalAmount, latestActiveOrder.currency)}`}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
            </div>

            <div className="grid grid-cols-5 gap-1">
              {STATUS_STEPS.map((step, idx) => {
                const activeIdx = STATUS_STEPS.indexOf(latestActiveOrder.status);
                const done = idx <= activeIdx;
                return (
                  <div
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      done ? latestActiveAccent.bar : 'bg-zinc-200 dark:bg-zinc-800'
                    }`}
                  />
                );
              })}
            </div>
          </button>
        ) : customerTab === 'menu' && historyGuestOrders.length > 0 ? (
          <button
            type="button"
            onClick={() => setCustomerTab('orders')}
            className="w-full text-left bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-3.5 flex items-center justify-between gap-3 active:scale-[0.99] transition-all shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/70 flex items-center justify-center shrink-0">
                <Banknote className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-950 dark:text-zinc-50 truncate leading-[1.45]">
                  {lang === 'my'
                    ? `ငွေရှင်းပြီး Customer မှတ်တမ်း ${historyGuestOrders.length} ခု`
                    : `${historyGuestOrders.length} Paid Customer History record(s)`}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  {isOwnerSession
                    ? lang === 'my'
                      ? 'Customer အသစ်ရောက်ပါက ဝင်ရောက်ရှင်းလင်းနိုင်ပါသည်'
                      : 'Tap to review or clear for a new customer'
                    : lang === 'my'
                      ? 'အော်ဒါနှင့် ငွေရှင်းပြီးမှတ်တမ်း ကြည့်ရှုရန်'
                      : 'Tap to view your payment history'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
          </button>
        ) : null}

        {!restaurant.isActive ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-[0_1px_3px_rgba(9,9,11,0.04)] dark:shadow-none">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/70 flex items-center justify-center mx-auto">
              <PauseCircle className="w-6 h-6" />
            </div>

            <div className="space-y-1.5 max-w-sm mx-auto">
              <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-zinc-50">
                {t.shopClosedTitle}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {lang === 'my'
                  ? 'လက်ရှိတွင် စားပွဲ QR ဖြင့် အော်ဒါလက်ခံမှု ယာယီပိတ်ထားပါသည်။ မှာယူလိုပါက ဆိုင်ဝန်ထမ်းထံ တိုက်ရိုက်မှာကြားနိုင်ပါသည်။'
                  : 'QR table ordering is temporarily paused by this restaurant. Please order directly with our staff or check back shortly.'}
              </p>
            </div>

            {isOwnerSession && (
              <div className="max-w-sm mx-auto px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/80 dark:border-zinc-700/80 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {lang === 'my'
                  ? 'ဆိုင်ရှင် View — QR အော်ဒါလက်ခံမှု ပြန်ဖွင့်လိုပါက Settings မှ ဖွင့်နိုင်ပါသည်။'
                  : 'Owner Preview — Guests see this paused notice until you re-enable QR ordering in Settings.'}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1 max-w-sm mx-auto">
              {canGoBackToOwner ? (
                <button
                  type="button"
                  onClick={() => onReturnToDashboard?.('settings')}
                  className="w-full sm:w-auto flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'my' ? 'Settings တွင် ပြန်ဖွင့်မည်' : 'Open in Settings'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRefreshNonce((n) => n + 1)}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'my' ? 'ပြန်လည်စစ်ဆေးမည်' : 'Check Again'}</span>
                </button>
              )}
            </div>
          </div>
        ) : customerTab === 'orders' ? (
          /* Read-Only Customer Order Status & Payment History View */
          <div className="space-y-4">
            {trackedOrders.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-8 text-center space-y-3 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none">
                <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 flex items-center justify-center mx-auto">
                  <ReceiptText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                    {lang === 'my' ? 'မှာထားသော အော်ဒါ မရှိသေးပါ' : 'No orders placed yet'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    {lang === 'my'
                      ? 'ဟင်းပွဲများမှာယူပြီးသည်နှင့် ချက်ပြုတ်မှုအဆင့်ဆင့်မှ ငွေရှင်းပြီးသည်အထိ ဤနေရာတွင် ကြည့်ရှုနိုင်ပါမည်။'
                      : 'Once you place an order, track every kitchen step through payment here.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomerTab('menu')}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  <span>{lang === 'my' ? 'မီနူးကြည့်ပြီး မှာယူမည်' : 'Browse Menu'}</span>
                </button>
              </div>
            ) : (
              <>
                {/* Running Unpaid Bill Dark-Ink Summary Card */}
                {activeGuestOrders.length > 0 && (
                  <div className="bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 rounded-2xl p-4 space-y-1.5 shadow-[0_6px_20px_rgba(9,9,11,0.16)] dark:shadow-none">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs font-semibold text-white/75 dark:text-zinc-950/75">
                        {lang === 'my' ? 'လက်ရှိကျသင့်ငွေ စုစုပေါင်း' : 'Current Unpaid Bill'}
                      </span>
                      <span className="font-mono text-xl font-bold tabular-nums text-white dark:text-zinc-950">
                        {formatCurrency(unpaidBillTotal, restaurant.currency)}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-white/65 dark:text-zinc-950/65 leading-relaxed">
                      {lang === 'my'
                        ? `လက်ရှိအော်ဒါ ${activeGuestOrders.length} ခု · ငွေရှင်းပြီးသည်နှင့် အောက်ဖက်မှတ်တမ်းထဲသို့ အလိုအလျောက်ရောက်ရှိပါမည်။`
                        : `${activeGuestOrders.length} active order(s) · Moves to payment history once settled.`}
                    </p>
                  </div>
                )}

                {/* Active Orders Section (Pending -> Preparing -> Ready -> Served) */}
                {activeGuestOrders.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                        {lang === 'my' ? 'လက်ရှိအော်ဒါအခြေအနေ' : 'Live Order Status'}
                      </h2>
                      <span className="font-mono text-xs font-bold text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {activeGuestOrders.length}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {activeGuestOrders.map((order) => {
                        const activeIdx = STATUS_STEPS.indexOf(order.status);
                        const timeStr = formatOrderClockTime(order);
                        const accent = getStatusAccent(order.status);
                        return (
                          <article
                            key={order.id}
                            className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none"
                          >
                            {/* Order Header */}
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                                  <span>{order.orderNumber}</span>
                                  <span className="text-zinc-300 dark:text-zinc-600" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-zinc-600 dark:text-zinc-300">
                                    {t.tableLabel} {order.tableCode}
                                  </span>
                                </div>
                                {timeStr && (
                                  <p className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums mt-0.5">
                                    {timeStr}
                                  </p>
                                )}
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${accent.text}`}
                              >
                                {order.status === 'preparing' ? (
                                  <ChefHat className="w-3.5 h-3.5 shrink-0" />
                                ) : order.status === 'served' ? (
                                  <Banknote className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>{getStatusLabel(order.status, lang)}</span>
                              </span>
                            </div>

                            {/* 5-Step Progress Bar */}
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-5 gap-1">
                                {STATUS_STEPS.map((step, idx) => {
                                  const completed = idx <= activeIdx;
                                  return (
                                    <div key={step} className="space-y-1">
                                      <div
                                        className={`h-1.5 rounded-full transition-colors ${
                                          completed ? accent.bar : 'bg-zinc-200 dark:bg-zinc-800'
                                        }`}
                                      />
                                      <p
                                        className={`text-[10px] leading-[1.55] truncate text-center ${
                                          completed
                                            ? 'text-zinc-950 dark:text-zinc-100 font-semibold'
                                            : 'text-zinc-400 dark:text-zinc-500'
                                        }`}
                                      >
                                        {getCompactStepLabel(step, lang)}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                              {order.status === 'served' && (
                                <p className="text-[11px] text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/60 rounded-xl px-3 py-2">
                                  {lang === 'my'
                                    ? 'ဟင်းပွဲများ ပို့ဆောင်ပြီးပါပြီ။ ငွေရှင်းရန် ဝန်ထမ်း သို့မဟုတ် ကောင်တာသို့ ဆက်သွယ်နိုင်ပါသည်။'
                                    : 'Dishes served. Please settle your bill at the counter or with staff.'}
                                </p>
                              )}
                            </div>

                            {/* Itemized Dishes (Read-Only) */}
                            <ul className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 space-y-2 text-xs">
                              {order.items.map((item, idx) => (
                                <li
                                  key={`${item.itemId}-${idx}`}
                                  className="flex items-start justify-between gap-2.5"
                                >
                                  <div className="flex items-start gap-2 min-w-0">
                                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 tabular-nums shrink-0">
                                      {item.quantity}×
                                    </span>
                                    <div className="min-w-0 pt-0.5">
                                      <span className="text-zinc-950 dark:text-zinc-100 font-semibold">
                                        {item.name}
                                      </span>
                                      {item.note && (
                                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                                          {item.note}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <span className="font-mono text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0 pt-0.5">
                                    {formatCurrency(item.price * item.quantity, order.currency)}
                                  </span>
                                </li>
                              ))}
                            </ul>

                            {order.note && (
                              <p className="text-[11px] text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60 rounded-xl px-3 py-2">
                                <span className="font-semibold">{t.orderNoteLabel}:</span>{' '}
                                {order.note}
                              </p>
                            )}

                            <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs font-semibold">
                              <span className="text-zinc-500 dark:text-zinc-400">{t.totalLabel}</span>
                              <span className="font-mono text-sm font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                                {formatCurrency(order.totalAmount, order.currency)}
                              </span>
                            </div>

                            {/* Owner-Only Per-Order Customer History Removal (Preserves Owner History) */}
                            {isOwnerSession && (
                              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end">
                                {confirmDeleteHistoryId === order.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => setConfirmDeleteHistoryId(null)}
                                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 rounded-lg cursor-pointer"
                                    >
                                      {t.cancel}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => handleDeleteSingleCustomerHistory(order.id)}
                                      className="min-h-[34px] px-3 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
                                    >
                                      {lang === 'my' ? 'Customer မှတ်တမ်းမှ ဖျက်မည်' : 'Remove'}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteHistoryId(order.id)}
                                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3 shrink-0" />
                                    <span>
                                      {lang === 'my'
                                        ? 'Customer မှတ်တမ်းမှ ဖျက်မည်'
                                        : 'Remove from guest view'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Paid & Completed Customer History Section */}
                {historyGuestOrders.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                        {lang === 'my' ? 'ငွေရှင်းပြီး မှတ်တမ်းများ' : 'Payment History'}
                      </h2>
                      <span className="font-mono text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
                        {historyGuestOrders.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {historyGuestOrders.map((order) => {
                        const isCancelled = order.status === 'cancelled';
                        const timeStr = formatOrderClockTime(order);
                        return (
                          <article
                            key={order.id}
                            className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-4 space-y-2.5 shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-none"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                                  <span>{order.orderNumber}</span>
                                  <span className="text-zinc-300 dark:text-zinc-600" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-zinc-500 dark:text-zinc-400">
                                    {t.tableLabel} {order.tableCode}
                                  </span>
                                </div>
                                {timeStr && (
                                  <p className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums mt-0.5">
                                    {timeStr}
                                  </p>
                                )}
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                                  isCancelled ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {isCancelled ? (
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <Banknote className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>{getStatusLabel(order.status, lang)}</span>
                              </span>
                            </div>

                            <ul className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5 text-xs">
                              {order.items.map((item, idx) => (
                                <li
                                  key={`${item.itemId}-${idx}`}
                                  className="flex items-start justify-between gap-2.5"
                                >
                                  <div className="min-w-0 text-zinc-700 dark:text-zinc-300">
                                    <span className="font-mono text-zinc-400 dark:text-zinc-500 mr-1.5 tabular-nums">
                                      {item.quantity}×
                                    </span>
                                    <span>{item.name}</span>
                                  </div>
                                  <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                                    {formatCurrency(item.price * item.quantity, order.currency)}
                                  </span>
                                </li>
                              ))}
                            </ul>

                            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                              <span className="text-zinc-400 dark:text-zinc-500">
                                {isCancelled
                                  ? t.totalLabel
                                  : lang === 'my'
                                    ? 'ငွေရှင်းပြီး စုစုပေါင်း'
                                    : 'Total Paid'}
                              </span>
                              <span className="font-mono text-sm font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                                {formatCurrency(order.totalAmount, order.currency)}
                              </span>
                            </div>

                            {/* Owner-Only Per-Order Customer History Removal */}
                            {isOwnerSession && (
                              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end">
                                {confirmDeleteHistoryId === order.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => setConfirmDeleteHistoryId(null)}
                                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 rounded-lg cursor-pointer"
                                    >
                                      {t.cancel}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => handleDeleteSingleCustomerHistory(order.id)}
                                      className="min-h-[34px] px-3 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
                                    >
                                      {lang === 'my' ? 'ဖျက်မည်' : 'Delete'}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteHistoryId(order.id)}
                                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {lang === 'my' ? 'Customer မှတ်တမ်းမှ ဖျက်မည်' : 'Remove'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Order More CTA + Owner Clear All / Guest Read-Only Note */}
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setCustomerTab('menu')}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-zinc-950 dark:text-zinc-50 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-950 dark:hover:border-zinc-500 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{lang === 'my' ? 'ဟင်းပွဲများ ထပ်မံမှာယူမည်' : 'Order More Dishes'}</span>
                  </button>

                  {isOwnerSession ? (
                    confirmClearTableHistory ? (
                      <div className="w-full px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                          {lang === 'my'
                            ? `မှတ်တမ်း (${trackedOrders.length}) ခုလုံး ရှင်းမလား?`
                            : `Clear all ${trackedOrders.length} items?`}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={clearingTableHistory}
                            onClick={() => setConfirmClearTableHistory(false)}
                            className="min-h-[34px] px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg cursor-pointer"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            disabled={clearingTableHistory}
                            onClick={handleClearTableCustomerHistory}
                            className="min-h-[34px] px-3 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
                          >
                            {clearingTableHistory
                              ? lang === 'my'
                                ? 'ရှင်းနေသည်...'
                                : 'Clearing...'
                              : lang === 'my'
                                ? 'ရှင်းမည်'
                                : 'Clear All'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearTableHistory(true)}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 bg-white dark:bg-zinc-900 hover:bg-red-50 dark:hover:bg-red-950/40 border border-zinc-200/80 dark:border-zinc-800 hover:border-red-200 dark:hover:border-red-900/60 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{lang === 'my' ? 'အားလုံးရှင်းမည်' : 'Clear All'}</span>
                      </button>
                    )
                  ) : (
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500 text-center px-2 pt-0.5 leading-relaxed">
                      {lang === 'my'
                        ? 'အော်ဒါမှတ်တမ်းများကို ကြည့်ရှုရန်သာဖြစ်ပြီး ဆိုင်ရှင်မှသာ ဖျက်သိမ်းနိုင်ပါသည်။'
                        : 'Order history is read-only. Only the restaurant owner can clear records.'}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Sticky Frosted Search & Swipeable Category Bar */}
            <section className="sticky top-0 z-20 -mt-2.5 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 py-2.5 bg-[#F4F5F7]/92 dark:bg-zinc-950/92 backdrop-blur-md space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchMenuPlaceholder}
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200/90 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-400 transition-colors"
                />
              </div>

              {categories.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('ALL')}
                    className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                      selectedCategory === 'ALL'
                        ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-xs'
                        : 'bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    {t.allCategories}
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                        selectedCategory === cat
                          ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-xs'
                          : 'bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Menu Sections Grouped by Category */}
            {groupedSections.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
                {lang === 'my' ? 'ဟင်းပွဲစာရင်း မရှိသေးပါ။' : 'No menu items match your filter.'}
              </div>
            ) : (
              <div className="space-y-4">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-2">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 leading-[1.45]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-xs font-medium text-zinc-400 dark:text-zinc-500 tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    {/* Mobile Left-Image Grouped List View (< 640px) */}
                    <div className="sm:hidden bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`p-3.5 flex flex-col gap-2.5 ${
                              item.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            {/* Top Row: Left Photo + Right Name, Description & Price */}
                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="w-[82px] h-[82px] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/60 dark:border-zinc-700/60 shrink-0 block cursor-pointer"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover"
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="flex-1 min-w-0 min-h-[82px] text-left flex flex-col justify-between cursor-pointer"
                              >
                                <div>
                                  <h3 className="text-[14.5px] font-bold text-zinc-950 dark:text-zinc-50 leading-[1.45] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.description && (
                                    <p className="text-[12px] text-zinc-500 dark:text-zinc-400 leading-[1.48] line-clamp-2 break-words mt-0.5">
                                      {item.description}
                                    </p>
                                  )}
                                </div>

                                <div className="mt-1.5 flex items-center gap-1.5 min-w-0">
                                  <span className="font-mono text-[14px] font-bold tabular-nums text-zinc-950 dark:text-zinc-50 whitespace-nowrap leading-none">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                  {!item.isAvailable ? (
                                    <span className="text-[11px] font-semibold text-red-600 dark:text-red-400 truncate leading-none">
                                      · {t.soldOutTag}
                                    </span>
                                  ) : item.isPopular ? (
                                    <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 truncate leading-none">
                                      · {t.popularTag}
                                    </span>
                                  ) : null}
                                </div>
                              </button>
                            </div>

                            {/* Dedicated Bottom Row: Add Button / Quantity Stepper */}
                            {item.isAvailable && (
                              <div className="pt-0.5">
                                {qtyInCart > 0 ? (
                                  <div className="w-full h-10 p-1 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 rounded-xl flex items-center justify-between">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-11 h-8 rounded-lg bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 flex items-center justify-center shadow-xs active:scale-95 transition-transform cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="font-mono text-xs font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-11 h-8 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200/80 dark:border-zinc-700 hover:bg-zinc-950 dark:hover:bg-zinc-100 hover:text-white dark:hover:text-zinc-950 hover:border-zinc-950 dark:hover:border-zinc-100 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>{t.addToOrder}</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>

                    {/* Tablet & Desktop Culinary Grid View (>= 640px) */}
                    <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden flex flex-col transition-all duration-150 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none ${
                              item.isAvailable ? 'hover:border-zinc-300 dark:hover:border-zinc-700' : 'opacity-65'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="aspect-[4/3] w-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden text-left block shrink-0 cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover"
                              />
                            </button>

                            <div className="p-4 flex-1 flex flex-col">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="w-full text-left flex-1 flex flex-col cursor-pointer"
                              >
                                {(item.isPopular || !item.isAvailable) && (
                                  <div className="flex flex-wrap items-center gap-1.5 text-xs mb-1">
                                    {item.isPopular && (
                                      <span className="text-amber-700 dark:text-amber-400 font-semibold leading-[1.5]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    {item.isPopular && !item.isAvailable && (
                                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                                        ·
                                      </span>
                                    )}
                                    {!item.isAvailable && (
                                      <span className="text-red-600 dark:text-red-400 font-semibold leading-[1.5]">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                )}

                                <h3 className="text-[15px] font-bold text-zinc-950 dark:text-zinc-50 leading-[1.45] break-words">
                                  {item.name}
                                </h3>
                                {item.nameEn && (
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-[1.5] break-words mt-0.5">
                                    {item.nameEn}
                                  </p>
                                )}
                                {item.description && (
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-[1.6] mt-1.5 line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                                <span className="font-mono text-sm font-bold tabular-nums text-zinc-950 dark:text-zinc-50 whitespace-nowrap">
                                  {formatCurrency(item.price, restaurant.currency)}
                                </span>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 rounded-xl p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 flex items-center justify-center shadow-xs cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="w-7 text-center font-mono text-xs font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-8 h-8 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="min-h-[38px] inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200/80 dark:border-zinc-700 hover:bg-zinc-950 dark:hover:bg-zinc-100 hover:text-white dark:hover:text-zinc-950 hover:border-zinc-950 dark:hover:border-zinc-100 active:scale-[0.97] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>{t.addToOrder}</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500 whitespace-nowrap shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Floating Ink-Black Thumb-Zone Cart Bar (Positioned Cleanly Above Bottom Nav) */}
      {restaurant.isActive && totalItemsInCart > 0 && (
        <div
          className={`fixed inset-x-0 z-30 px-3.5 sm:px-4 pointer-events-none ${
            restaurant.isActive
              ? 'bottom-[calc(4.85rem+env(safe-area-inset-bottom))]'
              : 'bottom-4 pb-safe'
          }`}
        >
          <div className="max-w-lg mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full min-h-[54px] px-4 py-3 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] text-white dark:text-zinc-950 rounded-2xl shadow-[0_8px_28px_rgba(9,9,11,0.28)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] flex items-center justify-between gap-4 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                  {totalItemsInCart}
                </span>
                <span className="text-sm font-semibold whitespace-nowrap inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 shrink-0 text-white/80 dark:text-zinc-950/80" />
                  <span>{t.viewCart}</span>
                </span>
              </div>
              <span className="font-mono text-sm font-bold tabular-nums whitespace-nowrap">
                {formatCurrency(cartSubtotal, restaurant.currency)}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Crisp Frosted-Glass Bottom Navigation Bar (Menu vs Orders & History) */}
      {restaurant.isActive && (
        <nav
          role="tablist"
          aria-label={lang === 'my' ? 'မီနူးနှင့် အော်ဒါမှတ်တမ်း' : 'Menu and orders'}
          className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border-t border-zinc-200/80 dark:border-zinc-800 shadow-[0_-4px_20px_rgba(9,9,11,0.04)] dark:shadow-none pb-safe"
        >
          <div className="max-w-4xl mx-auto min-h-[64px] pt-1.5 pb-1 grid grid-cols-2">
            <button
              type="button"
              role="tab"
              aria-selected={customerTab === 'menu'}
              onClick={() => {
                setCustomerTab('menu');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-2 text-[11px] transition-colors cursor-pointer ${
                customerTab === 'menu' ? 'text-zinc-950 dark:text-zinc-50 font-semibold' : 'text-zinc-400 dark:text-zinc-500 font-medium'
              }`}
            >
              <div
                className={`px-5 py-1 rounded-full transition-all ${
                  customerTab === 'menu'
                    ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950'
                    : 'bg-transparent text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <UtensilsCrossed
                  className="w-[18px] h-[18px]"
                  strokeWidth={customerTab === 'menu' ? 2.25 : 1.9}
                />
              </div>
              <span className="truncate max-w-full leading-[1.85]">
                {lang === 'my' ? 'မီနူး' : 'Menu'}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={customerTab === 'orders'}
              onClick={() => {
                setCustomerTab('orders');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-2 text-[11px] transition-colors cursor-pointer ${
                customerTab === 'orders'
                  ? 'text-zinc-950 dark:text-zinc-50 font-semibold'
                  : 'text-zinc-400 dark:text-zinc-500 font-medium'
              }`}
            >
              <div
                className={`relative px-5 py-1 rounded-full transition-all ${
                  customerTab === 'orders'
                    ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950'
                    : 'bg-transparent text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <ReceiptText
                  className="w-[18px] h-[18px]"
                  strokeWidth={customerTab === 'orders' ? 2.25 : 1.9}
                />
                {trackedOrders.length > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-0.5 font-mono text-[10px] font-bold ring-2 ring-white dark:ring-zinc-900 rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center tabular-nums ${
                      activeGuestOrders.length > 0
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'
                    }`}
                  >
                    {trackedOrders.length}
                  </span>
                )}
              </div>
              <span className="truncate max-w-full leading-[1.85]">
                {lang === 'my' ? 'အော်ဒါနှင့် မှတ်တမ်း' : 'Orders & History'}
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* Dish Detail & Cooking Note Native Bottom Sheet */}
      <BottomSheet
        open={Boolean(activeDish)}
        onClose={() => setActiveDish(null)}
        handleStyle="overlay"
        maxWidthClass="sm:max-w-lg"
        ariaLabel={activeDish?.name}
      >
        {activeDish && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="relative aspect-[16/10] bg-zinc-100 dark:bg-zinc-800 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <FoodImage
                src={activeDish.imageUrl}
                alt={activeDish.name}
                fallbackTitle={activeDish.name}
              />
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setActiveDish(null)}
                className="absolute top-3.5 right-3.5 z-30 w-10 h-10 rounded-full bg-white/95 dark:bg-zinc-900/90 text-zinc-950 dark:text-zinc-50 flex items-center justify-center shadow-sm hover:bg-white dark:hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-4">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-0.5">{activeDish.category}</p>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">{activeDish.name}</h3>
                {activeDish.nameEn && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{activeDish.nameEn}</p>
                )}
                {activeDish.description && (
                  <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-2">{activeDish.description}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {t.dishNoteLabel}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.ITEM_NOTE_MAX}
                  value={dishNote}
                  onChange={(e) => setDishNote(e.target.value)}
                  placeholder={t.dishNotePlaceholder}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-400 transition-colors"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="inline-flex items-center bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 rounded-xl p-1">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setDishQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-lg bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 flex items-center justify-center shadow-xs cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                    {dishQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setDishQty((q) => Math.min(20, q + 1))}
                    className="w-10 h-10 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addToCart(activeDish, dishQty, dishNote);
                    setActiveDish(null);
                  }}
                  className="flex-1 min-h-[48px] py-3 px-4 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  {t.addToCartConfirm} ·{' '}
                  <span className="font-mono tabular-nums">
                    {formatCurrency(activeDish.price * dishQty, restaurant.currency)}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
      </BottomSheet>

      {/* Cart & Checkout Bottom Sheet (Phone) / Side Drawer (Desktop) */}
      <BottomSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        desktopVariant="drawer"
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={t.cartTitle}
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing sm:cursor-default"
        >
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-zinc-50">{t.cartTitle}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t.tableLabel}:{' '}
              <span className="font-mono font-bold text-zinc-950 dark:text-zinc-50">
                {selectedTable || 'COUNTER'}
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setCartOpen(false)}
            className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePlaceOrder} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5">
            {cart.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400 text-center py-12">{t.cartEmpty}</p>
            ) : (
              <>
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {cart.map((entry, idx) => (
                    <li key={`${entry.item.id}-${idx}`} className="py-3.5 first:pt-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">{entry.item.name}</p>
                          {entry.note && (
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{entry.note}</p>
                          )}
                          <p className="font-mono text-xs font-semibold text-zinc-600 dark:text-zinc-400 tabular-nums mt-1">
                            {formatCurrency(
                              entry.item.price * entry.quantity,
                              restaurant.currency
                            )}
                          </p>
                        </div>
                        <div className="inline-flex items-center bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 rounded-xl p-0.5 shrink-0">
                          <button
                            type="button"
                            aria-label="Decrease"
                            onClick={() => updateCartEntryQty(idx, -1)}
                            className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 flex items-center justify-center shadow-xs cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase"
                            onClick={() => updateCartEntryQty(idx, 1)}
                            className="w-8 h-8 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
                  {fromOwnerApp && tables.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.selectTable}
                      </label>
                      <div className="relative flex items-center">
                        <select
                          aria-label={t.selectTable}
                          value={selectedTable}
                          onChange={(e) => setSelectedTable(e.target.value)}
                          className="w-full appearance-none min-h-[46px] pl-3.5 pr-9 py-2 text-base sm:text-sm font-mono font-bold text-zinc-950 dark:text-zinc-50 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-400 transition-colors cursor-pointer"
                        >
                          {selectedTable && !tables.some((tbl) => tbl.code === selectedTable) && (
                            <option value={selectedTable} className="bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50">
                              {selectedTable}
                            </option>
                          )}
                          {tables.map((tbl) => (
                            <option key={tbl.id} value={tbl.code} className="bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50">
                              {tbl.code} — {tbl.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-zinc-500 dark:text-zinc-400 pointer-events-none absolute right-3" />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      {t.guestNameLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.GUEST_LABEL_MAX}
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder={t.guestNamePlaceholder}
                      className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-400 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      {t.orderNoteLabel}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={BLUEPRINT_LIMITS.ORDER_NOTE_MAX}
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder={t.orderNotePlaceholder}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-400 resize-none transition-colors"
                    />
                  </div>
                </div>

                {submitError && (
                  <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl p-3">
                    {submitError}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="p-5 pb-safe border-t border-zinc-100 dark:border-zinc-800 bg-[#F4F5F7] dark:bg-zinc-950 space-y-3 shrink-0">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">{t.totalLabel}</span>
              <span className="font-mono text-base font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
                {formatCurrency(cartSubtotal, restaurant.currency)}
              </span>
            </div>
            <button
              type="submit"
              disabled={cart.length === 0 || submitting}
              className="w-full min-h-[50px] py-3 px-4 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
            >
              {submitting ? t.placingOrder : t.placeOrderBtn}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Live Order Receipt & 5-Step Kitchen/Payment Status Bottom Sheet */}
      <BottomSheet
        open={Boolean(receiptOpen && receiptOrder)}
        onClose={() => setReceiptOpen(false)}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={t.orderConfirmedTitle}
      >
        {receiptOrder && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="p-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-zinc-950 dark:text-zinc-50">{t.orderConfirmedTitle}</h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                    {receiptOrder.orderNumber} · {t.tableLabel} {receiptOrder.tableCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setReceiptOpen(false)}
                className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-5">
              {receiptOrder.status === 'cancelled' ? (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm font-semibold text-red-700 dark:text-red-300">
                  {getStatusLabel('cancelled', lang)}
                </div>
              ) : (
                (() => {
                  const accent = getStatusAccent(receiptOrder.status);
                  return (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-300">
                        <span className={`inline-flex items-center gap-1.5 font-bold ${accent.text}`}>
                          {receiptOrder.status === 'preparing' ? (
                            <ChefHat className="w-4 h-4" />
                          ) : receiptOrder.status === 'paid' || receiptOrder.status === 'served' ? (
                            <Banknote className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                          <span>{getStatusLabel(receiptOrder.status, lang)}</span>
                        </span>
                        <span className="font-mono text-zinc-400 dark:text-zinc-500">
                          {STATUS_STEPS.indexOf(receiptOrder.status) + 1} / {STATUS_STEPS.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {STATUS_STEPS.map((step, idx) => {
                          const activeIdx = STATUS_STEPS.indexOf(receiptOrder.status);
                          const completed = idx <= activeIdx;
                          return (
                            <div key={step} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  completed ? accent.bar : 'bg-zinc-200 dark:bg-zinc-800'
                                }`}
                              />
                              <p
                                className={`text-[10px] leading-[1.6] truncate text-center ${
                                  completed ? 'text-zinc-950 dark:text-zinc-100 font-semibold' : 'text-zinc-400 dark:text-zinc-500'
                                }`}
                              >
                                {getCompactStepLabel(step, lang)}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.orderLiveNote}</p>
                    </div>
                  );
                })()
              )}

              <div className="border-t border-zinc-100 dark:border-zinc-800 pt-4">
                <ul className="space-y-2 text-sm">
                  {receiptOrder.items.map((item, idx) => (
                    <li
                      key={`${item.itemId}-${idx}`}
                      className="flex items-start justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400 mr-2">
                          {item.quantity}×
                        </span>
                        <span className="text-zinc-950 dark:text-zinc-50 font-medium">{item.name}</span>
                        {item.note && (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 ml-6">{item.note}</p>
                        )}
                      </div>
                      <span className="font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300 shrink-0">
                        {formatCurrency(item.price * item.quantity, receiptOrder.currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between font-bold text-sm text-zinc-950 dark:text-zinc-50">
                  <span>{t.totalLabel}</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(receiptOrder.totalAmount, receiptOrder.currency)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setReceiptOpen(false)}
                  className="w-full min-h-[46px] py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                >
                  {t.close}
                </button>
                {canGoBackToOwner ? (
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptOpen(false);
                      onReturnToDashboard?.('orders');
                    }}
                    className="w-full min-h-[46px] py-3 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                  >
                    {lang === 'my' ? 'အော်ဒါများကြည့်မည်' : 'View Orders'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptOpen(false);
                      setCustomerTab('orders');
                    }}
                    className="w-full min-h-[46px] py-3 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                  >
                    {lang === 'my' ? 'အော်ဒါအခြေအနေကြည့်မည်' : 'Track Orders'}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </BottomSheet>

      {/* Table Service Call Bottom Sheet */}
      <BottomSheet
        open={serviceSheetOpen}
        onClose={() => setServiceSheetOpen(false)}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={t.serviceSheetTitle}
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
              {t.serviceSheetTitle}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t.tableLabel}:{' '}
              <span className="font-mono font-bold text-zinc-950 dark:text-zinc-50">
                {selectedTable || 'COUNTER'}
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setServiceSheetOpen(false)}
            className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSendServiceCall} className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {t.serviceSheetSubtitle}
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { type: 'call_staff' as const, icon: Bell },
                { type: 'request_bill' as const, icon: Banknote },
                { type: 'water_tissue' as const, icon: Droplets },
                { type: 'clean_table' as const, icon: Sparkles },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = selectedServiceType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setSelectedServiceType(opt.type)}
                  className={`p-3 rounded-xl border text-left flex flex-col gap-2 transition-all active:scale-[0.98] cursor-pointer ${
                    active
                      ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-950 dark:border-zinc-100 shadow-xs'
                      : 'bg-zinc-50 dark:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200 border-zinc-200/80 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold leading-snug">
                    {getServiceTypeLabel(opt.type, lang)}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSelectedServiceType('custom')}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all active:scale-[0.99] cursor-pointer ${
              selectedServiceType === 'custom'
                ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-950 dark:border-zinc-100 shadow-xs'
                : 'bg-zinc-50 dark:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200 border-zinc-200/80 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="text-xs font-semibold">
              {getServiceTypeLabel('custom', lang)}
            </span>
          </button>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.serviceNoteLabel}
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.SERVICE_NOTE_MAX}
              value={serviceNote}
              onChange={(e) => setServiceNote(e.target.value)}
              placeholder={t.serviceNotePlaceholder}
              className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-400 transition-colors"
            />
          </div>

          {serviceCooldownSeconds > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              {lang === 'my'
                ? `ဝန်ထမ်းထံ ပေးပို့ထားပြီးပါပြီ။ ထပ်မံခေါ်ဆိုလိုပါက ${serviceCooldownSeconds} စက္ကန့် စောင့်ဆိုင်းပေးပါ။`
                : `Your request is already active. Please wait ${serviceCooldownSeconds}s before sending another call.`}
            </div>
          )}

          {serviceError && (
            <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl p-3">
              {serviceError}
            </p>
          )}

          <button
            type="submit"
            disabled={sendingService || serviceCooldownSeconds > 0}
            className="w-full min-h-[48px] py-3 px-4 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span>{sendingService ? t.sendingService : t.sendServiceBtn}</span>
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
