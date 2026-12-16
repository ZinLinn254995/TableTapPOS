import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Clock,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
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
} from '../types';
import { copy, getStatusLabel } from '../i18n';
import {
  clearCustomerHistoryBatch,
  deleteCustomerHistoryOrder,
  fetchPublicMenuItems,
  fetchPublicTables,
  getRestaurantById,
  placeGuestOrder,
  sanitizeCode,
  subscribeToCustomerHistory,
} from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';
import type { DashboardTab } from './OwnerDashboardView';

interface CustomerMenuViewProps {
  restaurantId: string;
  initialTableCode?: string;
  lang: Lang;
  onToggleLang: () => void;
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
      text: 'text-amber-700',
      bar: 'bg-amber-500',
      iconBg: 'bg-amber-500 text-white',
    };
  }
  if (status === 'preparing') {
    return {
      text: 'text-blue-700',
      bar: 'bg-blue-600',
      iconBg: 'bg-blue-600 text-white',
    };
  }
  if (status === 'ready') {
    return {
      text: 'text-emerald-700',
      bar: 'bg-emerald-600',
      iconBg: 'bg-emerald-600 text-white',
    };
  }
  if (status === 'served') {
    return {
      text: 'text-indigo-700',
      bar: 'bg-indigo-600',
      iconBg: 'bg-indigo-600 text-white',
    };
  }
  if (status === 'paid') {
    return {
      text: 'text-emerald-700',
      bar: 'bg-emerald-600',
      iconBg: 'bg-emerald-600 text-white',
    };
  }
  return {
    text: 'text-red-600',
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
  fromOwnerApp = false,
  currentUserUid = null,
  onReturnToDashboard,
}: CustomerMenuViewProps) {
  const t = copy[lang];
  const canGoBackToOwner = Boolean(fromOwnerApp && onReturnToDashboard);

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedTable, setSelectedTable] = useState<string>(
    initialTableCode ? sanitizeCode(initialTableCode, 'T-01') : ''
  );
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

  const isOwnerSession = Boolean(
    fromOwnerApp && currentUserUid && restaurant && restaurant.ownerId === currentUserUid
  );

  useEffect(() => {
    setAllCustomerHistory([]);
    setReceiptOrderId(null);
    setReceiptOpen(false);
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
      setLoading(true);
      setErrorMsg(null);
      try {
        const shop = await getRestaurantById(restaurantId);
        if (cancelled) return;
        if (!shop) {
          setRestaurant(null);
          setLoading(false);
          return;
        }
        setRestaurant(shop);

        const [items, shopTables] = await Promise.all([
          fetchPublicMenuItems(restaurantId),
          fetchPublicTables(restaurantId),
        ]);
        if (cancelled) return;
        setMenuItems(items);
        setTables(shopTables);

        if (!initialTableCode && shopTables.length > 0) {
          setSelectedTable(shopTables[0].code);
        } else if (!initialTableCode) {
          setSelectedTable('COUNTER');
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load menu');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [restaurantId, initialTableCode]);

  useEffect(() => {
    if (!restaurant || (!restaurant.isActive && !isOwnerSession)) {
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
  }, [restaurantId, restaurant, isOwnerSession]);

  const activeTableCode = (selectedTable || 'COUNTER').toUpperCase();

  const trackedOrders = useMemo(
    () => allCustomerHistory.filter((o) => o.tableCode.toUpperCase() === activeTableCode),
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

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#F4F5F7] animate-pulse">
        <div className="h-36 sm:h-48 bg-zinc-200 w-full" />
        <div className="max-w-4xl mx-auto px-4 -mt-6 space-y-4">
          <div className="h-24 bg-white border border-zinc-200 rounded-2xl" />
          <div className="h-11 bg-white border border-zinc-200 rounded-xl" />
          <div className="h-64 bg-white border border-zinc-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (errorMsg || !restaurant) {
    return (
      <div className="min-h-[100dvh] bg-[#F4F5F7] flex items-center justify-center p-5">
        <div className="max-w-sm w-full bg-white border border-zinc-200/80 rounded-2xl p-7 text-center shadow-[0_2px_12px_rgba(9,9,11,0.04)]">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto mb-3">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold text-zinc-950 mb-1.5">{t.shopNotFound}</h1>
          <p className="text-sm text-zinc-500 mb-6">{errorMsg || t.shopClosedDesc}</p>
          {canGoBackToOwner && (
            <button
              type="button"
              onClick={() => onReturnToDashboard?.()}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-zinc-950 rounded-xl hover:bg-zinc-800 active:scale-[0.98] transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === 'my' ? 'နောက်သို့ပြန်မည်' : 'Back to Dashboard'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const latestActiveOrder = activeGuestOrders[0] || null;
  const latestActiveAccent = latestActiveOrder ? getStatusAccent(latestActiveOrder.status) : null;

  return (
    <div
      className={`min-h-[100dvh] bg-[#F4F5F7] text-zinc-950 ${
        totalItemsInCart > 0 ? 'pb-44' : 'pb-28'
      }`}
    >
      {/* Crisp Cover Banner */}
      <div className="relative h-44 sm:h-56 w-full bg-zinc-950 overflow-hidden">
        <FoodImage
          src={restaurant.coverImage || GENERATED_ASSETS.hero}
          alt={restaurant.name}
          fallbackTitle={restaurant.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/55 via-zinc-950/10 to-zinc-950/45" />

        {/* Floating Top Controls with Dedicated Safe-Area + Top Breathing Space */}
        <div className="absolute inset-x-0 top-0 z-10 pt-safe">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 pb-3 flex items-center justify-between gap-3">
            <div>
              {canGoBackToOwner && (
                <button
                  type="button"
                  onClick={() => onReturnToDashboard?.()}
                  className="min-h-[40px] inline-flex items-center gap-1.5 pl-3 pr-4 py-2 text-xs font-semibold text-zinc-950 bg-white/92 hover:bg-white backdrop-blur-md border border-black/5 active:scale-[0.97] rounded-full shadow-[0_2px_10px_rgba(9,9,11,0.14)] transition-all whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-zinc-950 shrink-0" />
                  <span>{lang === 'my' ? 'နောက်သို့' : 'Back'}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-zinc-950 bg-white/92 hover:bg-white backdrop-blur-md border border-black/5 active:scale-[0.97] rounded-full shadow-[0_2px_10px_rgba(9,9,11,0.14)] transition-all whitespace-nowrap cursor-pointer"
            >
              {lang === 'my' ? 'EN' : 'မြန်မာ'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 max-w-4xl mx-auto px-3.5 sm:px-6 pt-4 space-y-3.5">
        {/* Minimalist Editorial Shop Identity & Inline Table Bar */}
        <section className="bg-white border border-zinc-200/75 rounded-2xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(9,9,11,0.04)]">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-950 leading-snug">
                {restaurant.name}
              </h1>
              <span
                className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                  restaurant.isActive ? 'text-emerald-700' : 'text-zinc-400'
                }`}
              >
                {restaurant.isActive
                  ? lang === 'my'
                    ? 'ဖွင့်ထားသည်'
                    : 'Open now'
                  : lang === 'my'
                    ? 'ခေတ္တပိတ်ထားသည်'
                    : 'Paused'}
              </span>
            </div>

            {(restaurant.cuisine || restaurant.city) && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-zinc-500">
                {restaurant.cuisine && <span>{restaurant.cuisine}</span>}
                {restaurant.cuisine && restaurant.city && (
                  <span aria-hidden="true" className="text-zinc-300">
                    ·
                  </span>
                )}
                {restaurant.city && <span>{restaurant.city}</span>}
              </div>
            )}

            {restaurant.tagline && (
              <p className="text-[13px] text-zinc-500 leading-relaxed pt-0.5">
                {restaurant.tagline}
              </p>
            )}
          </div>

          {/* Hairline-Separated Dining Table & Menu Meta Strip */}
          <div className="mt-4 pt-3.5 border-t border-zinc-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-medium text-zinc-500 whitespace-nowrap">
                {t.tableLabel}
              </span>

              {initialTableCode ? (
                <span className="inline-flex items-center min-h-[34px] px-3 py-1 rounded-lg bg-[#F4F5F7] border border-zinc-200/80 font-mono text-xs font-bold text-zinc-950 tabular-nums whitespace-nowrap">
                  {selectedTable}
                </span>
              ) : tables.length > 0 ? (
                <div className="relative inline-flex items-center">
                  <select
                    aria-label={t.selectTable}
                    value={selectedTable}
                    onChange={(e) => setSelectedTable(e.target.value)}
                    className="appearance-none min-h-[36px] pl-3 pr-8 py-1 rounded-lg bg-[#F4F5F7] hover:bg-zinc-200/70 border border-zinc-200/80 font-mono text-xs font-bold text-zinc-950 tabular-nums focus:outline-none focus:border-zinc-950 transition-colors cursor-pointer"
                  >
                    {tables.map((tbl) => (
                      <option key={tbl.id} value={tbl.code} className="bg-white text-zinc-950">
                        {tbl.code}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500 pointer-events-none absolute right-2.5" />
                </div>
              ) : (
                <span className="inline-flex items-center min-h-[34px] px-3 py-1 rounded-lg bg-[#F4F5F7] border border-zinc-200/80 font-mono text-xs font-bold text-zinc-950 tabular-nums whitespace-nowrap">
                  {selectedTable || 'COUNTER'}
                </span>
              )}
            </div>

            {menuItems.length > 0 && (
              <span className="text-xs text-zinc-400 font-mono tabular-nums whitespace-nowrap shrink-0">
                {lang === 'my'
                  ? `${menuItems.length} မျိုး`
                  : `${menuItems.length} ${menuItems.length === 1 ? 'dish' : 'dishes'}`}
              </span>
            )}
          </div>
        </section>

        {/* Compact Live Order Progress Strip or Paid Customer History Banner on Menu Tab */}
        {customerTab === 'menu' && latestActiveOrder && latestActiveAccent ? (
          <button
            type="button"
            onClick={() => setCustomerTab('orders')}
            className="w-full text-left bg-white border border-zinc-950/15 rounded-2xl p-3.5 space-y-2.5 active:scale-[0.99] transition-all shadow-[0_2px_10px_rgba(9,9,11,0.05)] cursor-pointer"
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
                  <p className="text-[11px] text-zinc-500 font-mono truncate tabular-nums">
                    {activeGuestOrders.length > 1
                      ? lang === 'my'
                        ? `လက်ရှိအော်ဒါ ${activeGuestOrders.length} ခု · ${formatCurrency(unpaidBillTotal, restaurant.currency)}`
                        : `${activeGuestOrders.length} active orders · ${formatCurrency(unpaidBillTotal, restaurant.currency)}`
                      : `${latestActiveOrder.orderNumber} · ${formatCurrency(latestActiveOrder.totalAmount, latestActiveOrder.currency)}`}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
            </div>

            <div className="grid grid-cols-5 gap-1">
              {STATUS_STEPS.map((step, idx) => {
                const activeIdx = STATUS_STEPS.indexOf(latestActiveOrder.status);
                const done = idx <= activeIdx;
                return (
                  <div
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      done ? latestActiveAccent.bar : 'bg-zinc-200'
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
            className="w-full text-left bg-white border border-zinc-200/80 rounded-2xl p-3.5 flex items-center justify-between gap-3 active:scale-[0.99] transition-all shadow-[0_1px_2px_rgba(9,9,11,0.04)] cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center shrink-0">
                <Banknote className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-950 truncate leading-[1.45]">
                  {lang === 'my'
                    ? `ငွေရှင်းပြီး Customer မှတ်တမ်း ${historyGuestOrders.length} ခု`
                    : `${historyGuestOrders.length} Paid Customer History record(s)`}
                </p>
                <p className="text-[11px] text-zinc-500 truncate">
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
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>
        ) : null}

        {!restaurant.isActive ? (
          <div className="bg-white border border-zinc-200/80 rounded-2xl p-10 text-center">
            <h2 className="text-base font-bold text-zinc-950 mb-1.5">{t.shopClosedTitle}</h2>
            <p className="text-sm text-zinc-500">{t.shopClosedDesc}</p>
          </div>
        ) : customerTab === 'orders' ? (
          /* Read-Only Customer Order Status & Payment History View */
          <div className="space-y-4">
            {trackedOrders.length === 0 ? (
              <div className="bg-white border border-zinc-200/80 rounded-2xl p-8 text-center space-y-3 shadow-[0_1px_2px_rgba(9,9,11,0.04)]">
                <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto">
                  <ReceiptText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-zinc-950">
                    {lang === 'my' ? 'မှာထားသော အော်ဒါ မရှိသေးပါ' : 'No orders placed yet'}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-1">
                    {lang === 'my'
                      ? 'ဟင်းပွဲများမှာယူပြီးသည်နှင့် ချက်ပြုတ်မှုအဆင့်ဆင့်မှ ငွေရှင်းပြီးသည်အထိ ဤနေရာတွင် ကြည့်ရှုနိုင်ပါမည်။'
                      : 'Once you place an order, track every kitchen step through payment here.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomerTab('menu')}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-zinc-950 hover:bg-zinc-800 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  <span>{lang === 'my' ? 'မီနူးကြည့်ပြီး မှာယူမည်' : 'Browse Menu'}</span>
                </button>
              </div>
            ) : (
              <>
                {/* Owner-Only Control Card: Clear Table Customer History (Preserves Owner History) */}
                {isOwnerSession && (
                  <div className="bg-white border border-zinc-200/80 rounded-2xl p-4 space-y-3 shadow-[0_1px_2px_rgba(9,9,11,0.04)]">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-950 leading-[1.45]">
                        {lang === 'my'
                          ? `စားပွဲ ${selectedTable || 'COUNTER'} · Customer မှတ်တမ်း စီမံရန်`
                          : `Table ${selectedTable || 'COUNTER'} · Customer History`}
                      </p>
                      <p className="text-[11.5px] text-zinc-500 mt-0.5 leading-relaxed">
                        {lang === 'my'
                          ? 'Customer အသစ်ရောက်ပါက ဤစားပွဲ၏ Customer မှတ်တမ်းကို ရှင်းနိုင်ပါသည်။ Owner မှတ်တမ်းတွင် မပျက်ဘဲ ကျန်ရှိနေပါမည်။'
                          : 'Clear this table’s customer view for a new guest. Your Owner History remains untouched.'}
                      </p>
                    </div>

                    {confirmClearTableHistory ? (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-red-700">
                          {lang === 'my'
                            ? `Customer မှတ်တမ်း (${trackedOrders.length}) ခုလုံး ရှင်းမလား?`
                            : `Clear all ${trackedOrders.length} customer history item(s)?`}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={clearingTableHistory}
                            onClick={() => setConfirmClearTableHistory(false)}
                            className="min-h-[36px] px-3 py-1 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-lg cursor-pointer"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            disabled={clearingTableHistory}
                            onClick={handleClearTableCustomerHistory}
                            className="min-h-[36px] px-3 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
                          >
                            {clearingTableHistory
                              ? lang === 'my'
                                ? 'ရှင်းနေသည်...'
                                : 'Clearing...'
                              : lang === 'my'
                                ? 'ရှင်းမည်'
                                : 'Clear Now'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearTableHistory(true)}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200/80 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {lang === 'my'
                            ? 'Customer အသစ်အတွက် မှတ်တမ်းအားလုံးရှင်းမည်'
                            : 'Clear Customer History for New Guest'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Running Unpaid Bill Dark-Ink Summary Card */}
                {activeGuestOrders.length > 0 && (
                  <div className="bg-zinc-950 text-white rounded-2xl p-4 space-y-1.5 shadow-[0_6px_20px_rgba(9,9,11,0.16)]">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs font-semibold text-white/75">
                        {lang === 'my' ? 'လက်ရှိကျသင့်ငွေ စုစုပေါင်း' : 'Current Unpaid Bill'}
                      </span>
                      <span className="font-mono text-xl font-bold tabular-nums text-white">
                        {formatCurrency(unpaidBillTotal, restaurant.currency)}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-white/65 leading-relaxed">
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
                      <h2 className="text-sm font-bold text-zinc-950">
                        {lang === 'my' ? 'လက်ရှိအော်ဒါအခြေအနေ' : 'Live Order Status'}
                      </h2>
                      <span className="font-mono text-xs font-bold text-zinc-500 tabular-nums">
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
                            className="bg-white border border-zinc-200/80 rounded-2xl p-4 space-y-3.5 shadow-[0_1px_2px_rgba(9,9,11,0.04)]"
                          >
                            {/* Order Header */}
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-zinc-950 tabular-nums">
                                  <span>{order.orderNumber}</span>
                                  <span className="text-zinc-300" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-zinc-600">
                                    {t.tableLabel} {order.tableCode}
                                  </span>
                                </div>
                                {timeStr && (
                                  <p className="font-mono text-[11px] text-zinc-400 tabular-nums mt-0.5">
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
                                          completed ? accent.bar : 'bg-zinc-200'
                                        }`}
                                      />
                                      <p
                                        className={`text-[10px] leading-[1.55] truncate text-center ${
                                          completed
                                            ? 'text-zinc-950 font-semibold'
                                            : 'text-zinc-400'
                                        }`}
                                      >
                                        {getCompactStepLabel(step, lang)}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                              {order.status === 'served' && (
                                <p className="text-[11px] text-indigo-800 bg-indigo-50 border border-indigo-200/70 rounded-xl px-3 py-2">
                                  {lang === 'my'
                                    ? 'ဟင်းပွဲများ ပို့ဆောင်ပြီးပါပြီ။ ငွေရှင်းရန် ဝန်ထမ်း သို့မဟုတ် ကောင်တာသို့ ဆက်သွယ်နိုင်ပါသည်။'
                                    : 'Dishes served. Please settle your bill at the counter or with staff.'}
                                </p>
                              )}
                            </div>

                            {/* Itemized Dishes (Read-Only) */}
                            <ul className="pt-2.5 border-t border-zinc-100 space-y-2 text-xs">
                              {order.items.map((item, idx) => (
                                <li
                                  key={`${item.itemId}-${idx}`}
                                  className="flex items-start justify-between gap-2.5"
                                >
                                  <div className="flex items-start gap-2 min-w-0">
                                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-zinc-100 text-zinc-950 tabular-nums shrink-0">
                                      {item.quantity}×
                                    </span>
                                    <div className="min-w-0 pt-0.5">
                                      <span className="text-zinc-950 font-semibold">
                                        {item.name}
                                      </span>
                                      {item.note && (
                                        <p className="text-[11px] text-zinc-500 mt-0.5">
                                          {item.note}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <span className="font-mono text-zinc-600 tabular-nums shrink-0 pt-0.5">
                                    {formatCurrency(item.price * item.quantity, order.currency)}
                                  </span>
                                </li>
                              ))}
                            </ul>

                            {order.note && (
                              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200/70 rounded-xl px-3 py-2">
                                <span className="font-semibold">{t.orderNoteLabel}:</span>{' '}
                                {order.note}
                              </p>
                            )}

                            <div className="pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2 text-xs font-semibold">
                              <span className="text-zinc-500">{t.totalLabel}</span>
                              <span className="font-mono text-sm font-bold text-zinc-950 tabular-nums">
                                {formatCurrency(order.totalAmount, order.currency)}
                              </span>
                            </div>

                            {/* Owner-Only Per-Order Customer History Removal (Preserves Owner History) */}
                            {isOwnerSession && (
                              <div className="pt-2 border-t border-zinc-100 flex items-center justify-end">
                                {confirmDeleteHistoryId === order.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => setConfirmDeleteHistoryId(null)}
                                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-zinc-600 bg-zinc-100 rounded-lg cursor-pointer"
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
                                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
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
                      <h2 className="text-sm font-bold text-zinc-950">
                        {lang === 'my' ? 'ငွေရှင်းပြီး မှတ်တမ်းများ' : 'Payment History'}
                      </h2>
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">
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
                            className="bg-white border border-zinc-200/80 rounded-2xl p-4 space-y-2.5 shadow-[0_1px_2px_rgba(9,9,11,0.03)]"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-zinc-950 tabular-nums">
                                  <span>{order.orderNumber}</span>
                                  <span className="text-zinc-300" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-zinc-500">
                                    {t.tableLabel} {order.tableCode}
                                  </span>
                                </div>
                                {timeStr && (
                                  <p className="font-mono text-[11px] text-zinc-400 tabular-nums mt-0.5">
                                    {timeStr}
                                  </p>
                                )}
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                                  isCancelled ? 'text-red-600' : 'text-emerald-700'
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

                            <ul className="pt-2 border-t border-zinc-100 space-y-1.5 text-xs">
                              {order.items.map((item, idx) => (
                                <li
                                  key={`${item.itemId}-${idx}`}
                                  className="flex items-start justify-between gap-2.5"
                                >
                                  <div className="min-w-0 text-zinc-700">
                                    <span className="font-mono text-zinc-400 mr-1.5 tabular-nums">
                                      {item.quantity}×
                                    </span>
                                    <span>{item.name}</span>
                                  </div>
                                  <span className="font-mono text-zinc-500 tabular-nums shrink-0">
                                    {formatCurrency(item.price * item.quantity, order.currency)}
                                  </span>
                                </li>
                              ))}
                            </ul>

                            <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-xs">
                              <span className="text-zinc-400">
                                {isCancelled
                                  ? t.totalLabel
                                  : lang === 'my'
                                    ? 'ငွေရှင်းပြီး စုစုပေါင်း'
                                    : 'Total Paid'}
                              </span>
                              <span className="font-mono text-sm font-bold text-zinc-950 tabular-nums">
                                {formatCurrency(order.totalAmount, order.currency)}
                              </span>
                            </div>

                            {/* Owner-Only Per-Order Customer History Removal */}
                            {isOwnerSession && (
                              <div className="pt-2 border-t border-zinc-100 flex items-center justify-end">
                                {confirmDeleteHistoryId === order.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => setConfirmDeleteHistoryId(null)}
                                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-zinc-600 bg-zinc-100 rounded-lg cursor-pointer"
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
                                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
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

                {/* Order More CTA + Read-Only Note for Guests */}
                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setCustomerTab('menu')}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-zinc-950 bg-white border border-zinc-200 hover:border-zinc-950 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{lang === 'my' ? 'ဟင်းပွဲများ ထပ်မံမှာယူမည်' : 'Order More Dishes'}</span>
                  </button>

                  {!isOwnerSession && (
                    <p className="text-[11px] text-zinc-400 text-center px-2 leading-relaxed">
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
            <section className="sticky top-0 z-20 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 py-2 bg-[#F4F5F7]/92 backdrop-blur-md space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchMenuPlaceholder}
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-base sm:text-sm bg-white border border-zinc-200/90 rounded-xl focus:outline-none focus:border-zinc-950 transition-colors"
                />
              </div>

              {categories.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('ALL')}
                    className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                      selectedCategory === 'ALL'
                        ? 'bg-zinc-950 text-white shadow-xs'
                        : 'bg-white border border-zinc-200/80 text-zinc-700 hover:border-zinc-300'
                    }`}
                  >
                    {t.allCategories}
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                        selectedCategory === cat
                          ? 'bg-zinc-950 text-white shadow-xs'
                          : 'bg-white border border-zinc-200/80 text-zinc-700 hover:border-zinc-300'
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
              <div className="bg-white border border-zinc-200/80 rounded-2xl p-12 text-center text-sm text-zinc-500">
                {lang === 'my' ? 'ဟင်းပွဲစာရင်း မရှိသေးပါ။' : 'No menu items match your filter.'}
              </div>
            ) : (
              <div className="space-y-4">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-2">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="text-sm font-bold text-zinc-950 leading-[1.45]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-xs font-medium text-zinc-400 tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    {/* Mobile Left-Image Grouped List View (< 640px) */}
                    <div className="sm:hidden bg-white border border-zinc-200/80 rounded-2xl overflow-hidden divide-y divide-zinc-100 shadow-[0_1px_2px_rgba(9,9,11,0.04)]">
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
                                className="w-[82px] h-[82px] rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200/60 shrink-0 block cursor-pointer"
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
                                  <h3 className="text-[14.5px] font-bold text-zinc-950 leading-[1.45] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.description && (
                                    <p className="text-[12px] text-zinc-500 leading-[1.48] line-clamp-2 break-words mt-0.5">
                                      {item.description}
                                    </p>
                                  )}
                                </div>

                                <div className="mt-1.5 flex items-center gap-1.5 min-w-0">
                                  <span className="font-mono text-[14px] font-bold tabular-nums text-zinc-950 whitespace-nowrap leading-none">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                  {!item.isAvailable ? (
                                    <span className="text-[11px] font-semibold text-red-600 truncate leading-none">
                                      · {t.soldOutTag}
                                    </span>
                                  ) : item.isPopular ? (
                                    <span className="text-[11px] font-semibold text-amber-700 truncate leading-none">
                                      · {t.popularTag}
                                    </span>
                                  ) : null}
                                </div>
                              </button>
                            </div>

                            {/* Dedicated Bottom Row: Add Button (Matches Table Page Take Order Style) / Quantity Stepper */}
                            {item.isAvailable && (
                              <div className="pt-0.5">
                                {qtyInCart > 0 ? (
                                  <div className="w-full h-10 p-1 bg-zinc-100 border border-zinc-200/80 rounded-xl flex items-center justify-between">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-11 h-8 rounded-lg bg-white text-zinc-950 flex items-center justify-center shadow-xs active:scale-95 transition-transform cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="font-mono text-xs font-bold text-zinc-950 tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-11 h-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold bg-zinc-100 text-zinc-900 border border-zinc-200/80 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer"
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
                            className={`bg-white border border-zinc-200/80 rounded-2xl overflow-hidden flex flex-col transition-all duration-150 shadow-[0_1px_2px_rgba(9,9,11,0.04)] ${
                              item.isAvailable ? 'hover:border-zinc-300' : 'opacity-65'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="aspect-[4/3] w-full bg-zinc-100 overflow-hidden text-left block shrink-0 cursor-pointer"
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
                                      <span className="text-amber-700 font-semibold leading-[1.5]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    {item.isPopular && !item.isAvailable && (
                                      <span aria-hidden="true" className="text-zinc-300">
                                        ·
                                      </span>
                                    )}
                                    {!item.isAvailable && (
                                      <span className="text-red-600 font-semibold leading-[1.5]">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                )}

                                <h3 className="text-[15px] font-bold text-zinc-950 leading-[1.45] break-words">
                                  {item.name}
                                </h3>
                                {item.nameEn && (
                                  <p className="text-xs text-zinc-500 leading-[1.5] break-words mt-0.5">
                                    {item.nameEn}
                                  </p>
                                )}
                                {item.description && (
                                  <p className="text-xs text-zinc-500 leading-[1.6] mt-1.5 line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                                <span className="font-mono text-sm font-bold tabular-nums text-zinc-950 whitespace-nowrap">
                                  {formatCurrency(item.price, restaurant.currency)}
                                </span>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-zinc-100 border border-zinc-200/80 rounded-xl p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-8 h-8 rounded-lg bg-white text-zinc-950 flex items-center justify-center shadow-xs cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="w-7 text-center font-mono text-xs font-bold text-zinc-950 tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-8 h-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="min-h-[38px] inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold bg-zinc-100 text-zinc-900 border border-zinc-200/80 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 active:scale-[0.97] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>{t.addToOrder}</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-xs font-medium text-zinc-400 whitespace-nowrap shrink-0">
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
      {totalItemsInCart > 0 && (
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
              className="w-full min-h-[54px] px-4 py-3 bg-zinc-950 hover:bg-zinc-800 active:scale-[0.98] text-white rounded-2xl shadow-[0_8px_28px_rgba(9,9,11,0.28)] flex items-center justify-between gap-4 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-white text-zinc-950 font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                  {totalItemsInCart}
                </span>
                <span className="text-sm font-semibold whitespace-nowrap inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 shrink-0 text-white/80" />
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
          className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-zinc-200/80 shadow-[0_-4px_20px_rgba(9,9,11,0.04)] pb-safe"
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
                customerTab === 'menu' ? 'text-zinc-950 font-semibold' : 'text-zinc-400 font-medium'
              }`}
            >
              <div
                className={`px-5 py-1 rounded-full transition-all ${
                  customerTab === 'menu'
                    ? 'bg-zinc-950 text-white'
                    : 'bg-transparent text-zinc-500'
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
                  ? 'text-zinc-950 font-semibold'
                  : 'text-zinc-400 font-medium'
              }`}
            >
              <div
                className={`relative px-5 py-1 rounded-full transition-all ${
                  customerTab === 'orders'
                    ? 'bg-zinc-950 text-white'
                    : 'bg-transparent text-zinc-500'
                }`}
              >
                <ReceiptText
                  className="w-[18px] h-[18px]"
                  strokeWidth={customerTab === 'orders' ? 2.25 : 1.9}
                />
                {trackedOrders.length > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-0.5 font-mono text-[10px] font-bold ring-2 ring-white rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center tabular-nums ${
                      activeGuestOrders.length > 0
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-200 text-zinc-700'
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
              className="relative aspect-[16/10] bg-zinc-100 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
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
                className="absolute top-3.5 right-3.5 z-30 w-10 h-10 rounded-full bg-white/95 text-zinc-950 flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-4">
              <div>
                <p className="text-xs font-medium text-zinc-500 mb-0.5">{activeDish.category}</p>
                <h3 className="text-lg font-bold text-zinc-950">{activeDish.name}</h3>
                {activeDish.nameEn && (
                  <p className="text-xs text-zinc-500 mt-0.5">{activeDish.nameEn}</p>
                )}
                {activeDish.description && (
                  <p className="text-sm text-zinc-600 mt-2">{activeDish.description}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {t.dishNoteLabel}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.ITEM_NOTE_MAX}
                  value={dishNote}
                  onChange={(e) => setDishNote(e.target.value)}
                  placeholder={t.dishNotePlaceholder}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-950 transition-colors"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="inline-flex items-center bg-zinc-100 border border-zinc-200/80 rounded-xl p-1">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setDishQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-lg bg-white text-zinc-950 flex items-center justify-center shadow-xs cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-bold tabular-nums">
                    {dishQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setDishQty((q) => Math.min(20, q + 1))}
                    className="w-10 h-10 rounded-lg bg-zinc-950 text-white flex items-center justify-center cursor-pointer"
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
                  className="flex-1 min-h-[48px] py-3 px-4 text-sm font-semibold text-white bg-zinc-950 hover:bg-zinc-800 active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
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
          className="px-5 py-3.5 border-b border-zinc-100 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing sm:cursor-default"
        >
          <div>
            <h2 className="text-base font-bold text-zinc-950">{t.cartTitle}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {t.tableLabel}:{' '}
              <span className="font-mono font-bold text-zinc-950">
                {selectedTable || 'COUNTER'}
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setCartOpen(false)}
            className="w-9 h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePlaceOrder} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5">
            {cart.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-12">{t.cartEmpty}</p>
            ) : (
              <>
                <ul className="divide-y divide-zinc-100">
                  {cart.map((entry, idx) => (
                    <li key={`${entry.item.id}-${idx}`} className="py-3.5 first:pt-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-950">{entry.item.name}</p>
                          {entry.note && (
                            <p className="text-xs text-zinc-500 mt-0.5">{entry.note}</p>
                          )}
                          <p className="font-mono text-xs font-semibold text-zinc-600 tabular-nums mt-1">
                            {formatCurrency(
                              entry.item.price * entry.quantity,
                              restaurant.currency
                            )}
                          </p>
                        </div>
                        <div className="inline-flex items-center bg-zinc-100 border border-zinc-200/80 rounded-xl p-0.5 shrink-0">
                          <button
                            type="button"
                            aria-label="Decrease"
                            onClick={() => updateCartEntryQty(idx, -1)}
                            className="w-8 h-8 rounded-lg bg-white text-zinc-950 flex items-center justify-center shadow-xs cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-bold tabular-nums">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase"
                            onClick={() => updateCartEntryQty(idx, 1)}
                            className="w-8 h-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="pt-4 border-t border-zinc-100 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      {t.guestNameLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.GUEST_LABEL_MAX}
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder={t.guestNamePlaceholder}
                      className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-950 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      {t.orderNoteLabel}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={BLUEPRINT_LIMITS.ORDER_NOTE_MAX}
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder={t.orderNotePlaceholder}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-950 resize-none transition-colors"
                    />
                  </div>
                </div>

                {submitError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                    {submitError}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="p-5 pb-safe border-t border-zinc-100 bg-[#F4F5F7] space-y-3 shrink-0">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-zinc-600">{t.totalLabel}</span>
              <span className="font-mono text-base font-bold tabular-nums text-zinc-950">
                {formatCurrency(cartSubtotal, restaurant.currency)}
              </span>
            </div>
            <button
              type="submit"
              disabled={cart.length === 0 || submitting}
              className="w-full min-h-[50px] py-3 px-4 text-sm font-semibold text-white bg-zinc-950 hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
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
              className="p-5 py-4 border-b border-zinc-100 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-zinc-950">{t.orderConfirmedTitle}</h2>
                  <p className="text-xs text-zinc-500 font-mono">
                    {receiptOrder.orderNumber} · {t.tableLabel} {receiptOrder.tableCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setReceiptOpen(false)}
                className="w-9 h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-5">
              {receiptOrder.status === 'cancelled' ? (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-red-700">
                  {getStatusLabel('cancelled', lang)}
                </div>
              ) : (
                (() => {
                  const accent = getStatusAccent(receiptOrder.status);
                  return (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-zinc-600">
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
                        <span className="font-mono text-zinc-400">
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
                                  completed ? accent.bar : 'bg-zinc-200'
                                }`}
                              />
                              <p
                                className={`text-[10px] leading-[1.6] truncate text-center ${
                                  completed ? 'text-zinc-950 font-semibold' : 'text-zinc-400'
                                }`}
                              >
                                {getCompactStepLabel(step, lang)}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-xs text-zinc-500">{t.orderLiveNote}</p>
                    </div>
                  );
                })()
              )}

              <div className="border-t border-zinc-100 pt-4">
                <ul className="space-y-2 text-sm">
                  {receiptOrder.items.map((item, idx) => (
                    <li
                      key={`${item.itemId}-${idx}`}
                      className="flex items-start justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono text-xs font-semibold text-zinc-500 mr-2">
                          {item.quantity}×
                        </span>
                        <span className="text-zinc-950 font-medium">{item.name}</span>
                        {item.note && (
                          <p className="text-xs text-zinc-500 ml-6">{item.note}</p>
                        )}
                      </div>
                      <span className="font-mono text-xs tabular-nums text-zinc-700 shrink-0">
                        {formatCurrency(item.price * item.quantity, receiptOrder.currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between font-bold text-sm">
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
                  className="w-full min-h-[46px] py-3 text-sm font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200/80 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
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
                    className="w-full min-h-[46px] py-3 text-sm font-semibold text-white bg-zinc-950 hover:bg-zinc-800 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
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
                    className="w-full min-h-[46px] py-3 text-sm font-semibold text-white bg-zinc-950 hover:bg-zinc-800 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                  >
                    {lang === 'my' ? 'အော်ဒါအခြေအနေကြည့်မည်' : 'Track Orders'}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </BottomSheet>
    </div>
  );
}
