import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  ClipboardList,
  Search,
  Trash2,
  Utensils,
  XCircle,
} from 'lucide-react';
import {
  formatCurrency,
  type Lang,
  type Order,
  type OrderStatus,
  type Restaurant,
} from '../types';
import { copy, getStatusLabel } from '../i18n';
import {
  deleteOrder,
  deleteOrderHistoryBatch,
  updateOrderStatus,
} from '../services/firestoreService';

interface OwnerOrdersPanelProps {
  restaurant: Restaurant;
  orders: Order[];
  lang: Lang;
}

type ActiveStage = 'pending' | 'preparing' | 'ready' | 'served';
type BoardMode = 'active' | 'history';

function getOrderDate(order: Order): Date | null {
  if (!order.createdAt || typeof order.createdAt.toDate !== 'function') {
    return null;
  }
  return order.createdAt.toDate();
}

function getElapsedMinutes(order: Order, nowMs: number): number {
  const date = getOrderDate(order);
  if (!date) return 0;
  return Math.max(0, Math.floor((nowMs - date.getTime()) / 60000));
}

function formatClockTime(order: Order): string {
  const date = getOrderDate(order);
  if (!date) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatElapsed(order: Order, nowMs: number, lang: Lang): string {
  const date = getOrderDate(order);
  if (!date) return lang === 'my' ? 'ယခုလေးတင်' : 'Just now';
  const diffMin = getElapsedMinutes(order, nowMs);
  if (diffMin < 1) return lang === 'my' ? 'ယခုလေးတင်' : 'Just now';
  if (diffMin < 60) {
    return lang === 'my' ? `${diffMin} မိနစ်` : `${diffMin}m`;
  }
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return lang === 'my'
    ? mins > 0
      ? `${hrs} နာရီ ${mins} မိနစ်`
      : `${hrs} နာရီ`
    : mins > 0
      ? `${hrs}h ${mins}m`
      : `${hrs}h`;
}

export function OwnerOrdersPanel({ restaurant, orders, lang }: OwnerOrdersPanelProps) {
  const t = copy[lang];

  const [mode, setMode] = useState<BoardMode>('active');
  const [selectedStage, setSelectedStage] = useState<ActiveStage | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const grouped = useMemo(() => {
    const pending: Order[] = [];
    const preparing: Order[] = [];
    const ready: Order[] = [];
    const served: Order[] = [];
    const history: Order[] = [];
    let paidRevenue = 0;
    let openBills = 0;

    for (const order of orders) {
      if (order.status === 'paid') {
        paidRevenue += order.totalAmount;
      }
      if (order.status === 'pending') {
        pending.push(order);
        openBills += order.totalAmount;
      } else if (order.status === 'preparing') {
        preparing.push(order);
        openBills += order.totalAmount;
      } else if (order.status === 'ready') {
        ready.push(order);
        openBills += order.totalAmount;
      } else if (order.status === 'served') {
        served.push(order);
        openBills += order.totalAmount;
      } else {
        history.push(order);
      }
    }

    return {
      pending,
      preparing,
      ready,
      served,
      history,
      activeCount: pending.length + preparing.length + ready.length + served.length,
      paidRevenue,
      openBills,
    };
  }, [orders]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return grouped.history;
    return grouped.history.filter(
      (order) =>
        order.tableCode.toLowerCase().includes(q) ||
        order.orderNumber.toLowerCase().includes(q) ||
        order.guestLabel.toLowerCase().includes(q) ||
        order.items.some((item) => item.name.toLowerCase().includes(q))
    );
  }, [grouped.history, searchQuery]);

  async function handleStatusTransition(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    setActionError(null);
    setConfirmCancelId(null);
    try {
      await updateOrderStatus(restaurant.id, orderId, nextStatus);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : lang === 'my'
            ? 'အော်ဒါအခြေအနေ ပြောင်းလဲရာတွင် အမှားဖြစ်သွားပါသည်။'
            : 'Status update failed.'
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteHistoryOrder(orderId: string) {
    if (deletingId) return;
    setDeletingId(orderId);
    setActionError(null);
    try {
      await deleteOrder(restaurant.id, orderId);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : lang === 'my'
            ? 'မှတ်တမ်းဖျက်ရာတွင် အမှားဖြစ်သွားပါသည်။'
            : 'Could not delete order history.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleClearAllHistory() {
    if (clearingAll || grouped.history.length === 0) return;
    setClearingAll(true);
    setActionError(null);
    try {
      await deleteOrderHistoryBatch(
        restaurant.id,
        grouped.history.map((o) => o.id)
      );
      setConfirmClearAll(false);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : lang === 'my'
            ? 'မှတ်တမ်းအားလုံးဖျက်ရာတွင် အမှားဖြစ်သွားပါသည်။'
            : 'Could not clear order history.'
      );
    } finally {
      setClearingAll(false);
    }
  }

  const stageMeta: Array<{
    key: ActiveStage;
    step: string;
    title: string;
    hint: string;
    items: Order[];
    dotColor: string;
    accentText: string;
    badgeClass: string;
    emptyText: string;
  }> = [
    {
      key: 'pending',
      step: '01',
      title: lang === 'my' ? 'အော်ဒါအသစ်' : 'New',
      hint: lang === 'my' ? 'လက်ခံရန် စောင့်ဆိုင်းဆဲ' : 'Waiting to accept',
      items: grouped.pending,
      dotColor: 'bg-amber-500',
      accentText: 'text-amber-700 dark:text-amber-400',
      badgeClass: 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-200/90 dark:border-amber-800/60',
      emptyText: lang === 'my' ? 'အော်ဒါအသစ် မရှိသေးပါ' : 'No new orders',
    },
    {
      key: 'preparing',
      step: '02',
      title: lang === 'my' ? 'ချက်ပြုတ်ဆဲ' : 'Cooking',
      hint: lang === 'my' ? 'မီးဖိုချောင်တွင် ပြင်ဆင်နေ' : 'In kitchen',
      items: grouped.preparing,
      dotColor: 'bg-blue-600 dark:bg-blue-500',
      accentText: 'text-blue-700 dark:text-blue-400',
      badgeClass: 'bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 border-blue-200/90 dark:border-blue-800/60',
      emptyText: lang === 'my' ? 'ချက်ပြုတ်နေသော အော်ဒါမရှိပါ' : 'Nothing cooking right now',
    },
    {
      key: 'ready',
      step: '03',
      title: lang === 'my' ? 'အဆင်သင့်' : 'Ready',
      hint: lang === 'my' ? 'စားပွဲသို့ ပို့ဆောင်ရန်' : 'Ready to serve',
      items: grouped.ready,
      dotColor: 'bg-emerald-600 dark:bg-emerald-500',
      accentText: 'text-emerald-700 dark:text-emerald-400',
      badgeClass: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-800/60',
      emptyText: lang === 'my' ? 'ပို့ဆောင်ရန် အသင့်မရှိသေးပါ' : 'No orders ready',
    },
    {
      key: 'served',
      step: '04',
      title: lang === 'my' ? 'ငွေရှင်းရန်' : 'To Pay',
      hint: lang === 'my' ? 'ပို့ဆောင်ပြီး · ငွေရှင်းရန်ကျန်' : 'Awaiting payment',
      items: grouped.served,
      dotColor: 'bg-indigo-600 dark:bg-indigo-500',
      accentText: 'text-indigo-700 dark:text-indigo-400',
      badgeClass: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 border-indigo-200/90 dark:border-indigo-800/60',
      emptyText: lang === 'my' ? 'ငွေရှင်းရန် ကျန်ရှိသောအော်ဒါမရှိပါ' : 'No unpaid served orders',
    },
  ];

  const visibleStages =
    selectedStage === 'all' ? stageMeta : stageMeta.filter((s) => s.key === selectedStage);

  // On phone "All" view, skip empty stages so cashiers reach live tickets immediately
  const nonEmptyStages = stageMeta.filter((s) => s.items.length > 0);

  function renderOrderTicket(order: Order) {
    const busy = updatingId === order.id;
    const isConfirmingCancel = confirmCancelId === order.id;
    const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
    const elapsedMins = getElapsedMinutes(order, nowMs);
    const isDelayed =
      (order.status === 'pending' || order.status === 'preparing') && elapsedMins >= 15;

    const stageStyle =
      order.status === 'pending'
        ? {
            tableTile: 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 border-amber-200/90 dark:border-amber-800/60',
            statusLabel: lang === 'my' ? 'အသစ်' : 'New',
            statusColor: 'text-amber-700 dark:text-amber-400',
          }
        : order.status === 'preparing'
          ? {
              tableTile: 'bg-blue-50 dark:bg-blue-950/40 text-blue-950 dark:text-blue-200 border-blue-200/90 dark:border-blue-800/60',
              statusLabel: lang === 'my' ? 'ချက်နေသည်' : 'Cooking',
              statusColor: 'text-blue-700 dark:text-blue-400',
            }
          : order.status === 'ready'
            ? {
                tableTile: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-800/60',
                statusLabel: lang === 'my' ? 'အဆင်သင့်' : 'Ready',
                statusColor: 'text-emerald-700 dark:text-emerald-400',
              }
            : {
                tableTile: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200 border-indigo-200/90 dark:border-indigo-800/60',
                statusLabel: lang === 'my' ? 'ငွေရှင်းရန်' : 'To Pay',
                statusColor: 'text-indigo-700 dark:text-indigo-400',
              };

    const primaryAction =
      order.status === 'pending'
        ? {
            next: 'preparing' as OrderStatus,
            label: lang === 'my' ? 'လက်ခံပြီး ချက်ပြုတ်မည်' : 'Accept & Cook',
            icon: ChefHat,
            className: 'bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-950',
          }
        : order.status === 'preparing'
          ? {
              next: 'ready' as OrderStatus,
              label: lang === 'my' ? 'အဆင်သင့်ဖြစ်ပြီ' : 'Mark Ready',
              icon: Check,
              className: 'bg-blue-600 hover:bg-blue-700 text-white',
            }
          : order.status === 'ready'
            ? {
                next: 'served' as OrderStatus,
                label: lang === 'my' ? 'စားပွဲသို့ ပို့ဆောင်ပြီး' : 'Mark Served',
                icon: CheckCircle2,
                className: 'bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-950',
              }
            : order.status === 'served'
              ? {
                  next: 'paid' as OrderStatus,
                  label:
                    lang === 'my'
                      ? `ငွေရှင်းပြီးပြီ · ${formatCurrency(order.totalAmount, order.currency)}`
                      : `Mark Paid · ${formatCurrency(order.totalAmount, order.currency)}`,
                  icon: Banknote,
                  className:
                    'bg-emerald-600 hover:bg-emerald-700 text-white shadow-[0_2px_10px_rgba(5,150,105,0.22)]',
                }
              : null;

    const PrimaryIcon = primaryAction?.icon;

    return (
      <article
        key={order.id}
        className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-4 flex flex-col justify-between gap-3.5 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none"
      >
        <div>
          {/* Crisp POS Ticket Header */}
          <div className="flex items-start justify-between gap-2.5 pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`px-2.5 py-1 rounded-xl border font-mono text-sm font-bold tracking-tight shrink-0 tabular-nums ${stageStyle.tableTile}`}
              >
                {order.tableCode}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums">
                    {order.orderNumber}
                  </span>
                  {order.guestLabel && (
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">· {order.guestLabel}</span>
                  )}
                </div>
                <p className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                  {formatClockTime(order)} · {itemCount} {t.itemsCount}
                </p>
              </div>
            </div>

            <div
              className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums shrink-0 pt-0.5 ${
                isDelayed ? 'text-red-600 dark:text-red-400' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{formatElapsed(order, nowMs, lang)}</span>
            </div>
          </div>

          {/* Crisp Dish Checklist */}
          <ul className="py-3 space-y-2.5">
            {order.items.map((item, idx) => (
              <li
                key={`${item.itemId}-${idx}`}
                className="flex items-start justify-between gap-2.5"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                    {item.quantity}×
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 leading-snug">{item.name}</p>
                    {item.note && (
                      <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                        {lang === 'my' ? 'မှတ်ချက်' : 'Note'}: {item.note}
                      </p>
                    )}
                  </div>
                </div>
                <span className="font-mono text-xs font-medium tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0 pt-1">
                  {formatCurrency(item.price * item.quantity, order.currency)}
                </span>
              </li>
            ))}
          </ul>

          {order.note && (
            <div className="mt-1 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-200">
              <span className="font-semibold">{t.orderNoteLabel}:</span> {order.note}
            </div>
          )}
        </div>

        {/* Thumb-Zone Action Footer */}
        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.totalLabel}</span>
            <span className="font-mono text-[15px] font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
              {formatCurrency(order.totalAmount, order.currency)}
            </span>
          </div>

          {isConfirmingCancel ? (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/90 dark:border-red-800/60 space-y-2">
              <p className="text-xs font-semibold text-red-800 dark:text-red-300">
                {lang === 'my'
                  ? 'ဤအော်ဒါကို ပယ်ဖျက်ရန် သေချာပါသလား?'
                  : 'Cancel this table order?'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmCancelId(null)}
                  className="min-h-[42px] py-2 px-3 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusTransition(order.id, 'cancelled')}
                  className="min-h-[42px] py-2 px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 active:scale-[0.98] rounded-xl transition-all cursor-pointer disabled:opacity-50"
                >
                  {lang === 'my' ? 'ပယ်ဖျက်မည်' : 'Confirm Cancel'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {primaryAction && PrimaryIcon && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusTransition(order.id, primaryAction.next)}
                  className={`w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 ${primaryAction.className}`}
                >
                  <PrimaryIcon className="w-4 h-4 shrink-0" />
                  <span>{primaryAction.label}</span>
                </button>
              )}

              {(order.status === 'pending' || order.status === 'preparing') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmCancelId(order.id)}
                  className="w-full min-h-[36px] py-1.5 text-xs font-medium text-zinc-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {lang === 'my' ? 'အော်ဒါ ပယ်ဖျက်မည်' : 'Cancel order'}
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar: Segmented Mode Switcher + Crisp Revenue Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={lang === 'my' ? 'အော်ဒါကြည့်ရှုပုံ' : 'Order view mode'}
          className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center p-1 bg-zinc-200/75 dark:bg-zinc-800 rounded-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'active'}
            onClick={() => setMode('active')}
            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              mode === 'active'
                ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
            }`}
          >
            {lang === 'my' ? 'လက်ရှိအော်ဒါများ' : 'Active'}{' '}
            <span className="font-mono tabular-nums ml-1 text-zinc-400 dark:text-zinc-500">
              {grouped.activeCount}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'history'}
            onClick={() => setMode('history')}
            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              mode === 'history'
                ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
            }`}
          >
            {lang === 'my' ? 'ပြီးစီးမှတ်တမ်း' : 'History'}{' '}
            <span className="font-mono tabular-nums ml-1 text-zinc-400 dark:text-zinc-500">
              {grouped.history.length}
            </span>
          </button>
        </div>

        {/* Crisp Two-Metric Financial Strip */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-5 bg-white dark:bg-zinc-900 sm:bg-transparent dark:sm:bg-transparent border border-zinc-200/80 dark:border-zinc-800 sm:border-0 rounded-2xl px-3.5 py-2.5 sm:p-0 shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-none sm:shadow-none">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {lang === 'my' ? 'ငွေရှင်းပြီး' : 'Paid Revenue'}
            </p>
            <p className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
              {formatCurrency(grouped.paidRevenue, restaurant.currency)}
            </p>
          </div>
          <div className="border-l border-zinc-200/80 dark:border-zinc-800 pl-3 sm:pl-5 min-w-0">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {lang === 'my' ? 'စားပွဲကျန်ငွေ' : 'Open Bills'}
            </p>
            <p className="font-mono text-sm font-bold tabular-nums text-zinc-950 dark:text-zinc-50 truncate">
              {formatCurrency(grouped.openBills, restaurant.currency)}
            </p>
          </div>
        </div>
      </div>

      {actionError && (
        <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl p-3.5">
          {actionError}
        </p>
      )}

      {mode === 'active' ? (
        <>
          {/* Compact 1-Tap Horizontal Stage Filter Bar (Mobile Scrollable, Desktop Grid) */}
          <div className="flex sm:grid sm:grid-cols-5 gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedStage('all')}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-between gap-2 shrink-0 transition-all cursor-pointer active:scale-[0.98] ${
                selectedStage === 'all'
                  ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-950 dark:border-zinc-100 shadow-xs'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <span className="whitespace-nowrap">{lang === 'my' ? 'အားလုံး' : 'All'}</span>
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  selectedStage === 'all' ? 'text-white/80 dark:text-zinc-950/80' : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {grouped.activeCount}
              </span>
            </button>

            {stageMeta.map((stage) => {
              const isSelected = selectedStage === stage.key;
              const hasOrders = stage.items.length > 0;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() =>
                    setSelectedStage((prev) => (prev === stage.key ? 'all' : stage.key))
                  }
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-between gap-2 shrink-0 transition-all cursor-pointer active:scale-[0.98] ${
                    isSelected
                      ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-950 dark:border-zinc-100 shadow-xs'
                      : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isSelected ? 'bg-white dark:bg-zinc-950' : stage.dotColor
                      }`}
                    />
                    <span>{stage.title}</span>
                  </span>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      isSelected
                        ? 'text-white dark:text-zinc-950'
                        : hasOrders
                          ? stage.accentText
                          : 'text-zinc-300 dark:text-zinc-600'
                    }`}
                  >
                    {stage.items.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Orders Board */}
          {grouped.activeCount === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl px-6 py-14 text-center shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-none">
              <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 flex items-center justify-center mx-auto mb-3">
                <Utensils className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50 mb-1">{t.noOrdersTitle}</h3>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                {lang === 'my'
                  ? 'ဧည့်သည်များ စားပွဲ QR ကို စကန်ဖတ်ပြီး မှာယူလိုက်သည်နှင့် ဤနေရာတွင် အဆင့်အလိုက် အလိုအလျောက် ပေါ်လာပါမည်။'
                  : 'Incoming table QR orders will appear here automatically, from kitchen prep through payment.'}
              </p>
            </div>
          ) : selectedStage === 'all' ? (
            <>
              {/* Mobile & Tablet: Only show non-empty stages so active tickets are immediately above the fold */}
              <div className="xl:hidden space-y-5">
                {nonEmptyStages.map((stage) => (
                  <section key={stage.key} className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${stage.dotColor}`} />
                        <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">{stage.title}</h2>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${stage.accentText}`}
                      >
                        {stage.items.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {stage.items.map((order) => renderOrderTicket(order))}
                    </div>
                  </section>
                ))}
              </div>

              {/* Desktop (xl+): Classic 4-Column KDS Board */}
              <div className="hidden xl:grid xl:grid-cols-4 gap-4 items-start">
                {stageMeta.map((stage) => (
                  <section key={stage.key} className="space-y-3">
                    <div className="flex items-center justify-between px-1 pb-2 border-b border-zinc-200/80 dark:border-zinc-800">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${stage.dotColor}`} />
                        <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">{stage.title}</h2>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          stage.items.length > 0 ? stage.accentText : 'text-zinc-300 dark:text-zinc-600'
                        }`}
                      >
                        {stage.items.length}
                      </span>
                    </div>

                    {stage.items.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/40 px-4 py-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
                        {stage.emptyText}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {stage.items.map((order) => renderOrderTicket(order))}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            </>
          ) : (
            <div>
              {visibleStages[0].items.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl px-6 py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  {visibleStages[0].emptyText}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {visibleStages[0].items.map((order) => renderOrderTicket(order))}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* Paid & Cancelled History View (Owner-Only Delete Controls) */
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'my'
                    ? 'စားပွဲနံပါတ် သို့မဟုတ် အော်ဒါနံပါတ် ရှာရန်...'
                    : 'Search table, order #, or dish...'
                }
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200/90 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
              />
            </div>

            {grouped.history.length > 0 &&
              (confirmClearAll ? (
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 flex items-center justify-between sm:justify-end gap-2">
                  <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                    {lang === 'my'
                      ? `မှတ်တမ်း ${grouped.history.length} ခုလုံး ဖျက်မလား?`
                      : `Clear all ${grouped.history.length} records?`}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={() => setConfirmClearAll(false)}
                      className="min-h-[36px] px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg cursor-pointer"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={handleClearAllHistory}
                      className="min-h-[36px] px-3 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      {t.deleteItem}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 bg-white dark:bg-zinc-900 border border-red-200/80 dark:border-red-800/60 hover:bg-red-50 dark:hover:bg-red-950/40 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'my' ? 'မှတ်တမ်းအားလုံးဖျက်မည်' : 'Clear History'}</span>
                </button>
              ))}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-12 text-center">
              <ClipboardList className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto mb-2.5" />
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {lang === 'my'
                  ? 'ငွေရှင်းပြီးသော အော်ဒါမှတ်တမ်း မရှိသေးပါ။'
                  : 'No paid or cancelled orders yet.'}
              </p>
            </div>
          ) : (
            <>
              {/* Crisp Mobile Receipt Cards */}
              <div className="md:hidden space-y-2.5">
                {filteredHistory.map((order) => {
                  const confirming = confirmDeleteId === order.id;
                  const isDeleting = deletingId === order.id;
                  return (
                    <article
                      key={order.id}
                      className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-4 space-y-2.5 shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-none"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-bold text-zinc-950 dark:text-zinc-100 shrink-0">
                            {order.tableCode}
                          </span>
                          <div className="min-w-0">
                            <p className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate tabular-nums">
                              {order.orderNumber}
                              {order.guestLabel && (
                                <span className="font-sans font-normal text-zinc-500 dark:text-zinc-400">
                                  {' '}
                                  · {order.guestLabel}
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                              {formatClockTime(order)}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                            order.status === 'cancelled'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {order.status === 'cancelled' ? (
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Banknote className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{getStatusLabel(order.status, lang)}</span>
                        </span>
                      </div>

                      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
                      </p>

                      {confirming ? (
                        <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                            {lang === 'my' ? 'ဤမှတ်တမ်းကို ဖျက်မလား?' : 'Delete this record?'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 rounded-lg cursor-pointer"
                            >
                              {t.cancel}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDeleteHistoryOrder(order.id)}
                              className="min-h-[36px] px-3 py-1 text-xs font-semibold text-white bg-red-600 rounded-lg disabled:opacity-50 cursor-pointer"
                            >
                              {t.deleteItem}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
                          <div>
                            <span className="text-[11px] text-zinc-400 dark:text-zinc-500 mr-1.5">{t.totalLabel}</span>
                            <span className="font-mono text-sm font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
                              {formatCurrency(order.totalAmount, order.currency)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(order.id)}
                            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.deleteItem}</span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Clean Desktop Table */}
              <div className="hidden md:block bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-none">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200/80 dark:border-zinc-800 bg-[#F4F5F7]/70 dark:bg-zinc-950/60 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                        <th className="py-3 px-4">{t.tableLabel}</th>
                        <th className="py-3 px-4">{lang === 'my' ? 'ဟင်းပွဲများ' : 'Items'}</th>
                        <th className="py-3 px-4">{lang === 'my' ? 'အချိန်' : 'Time'}</th>
                        <th className="py-3 px-4">{lang === 'my' ? 'အခြေအနေ' : 'Status'}</th>
                        <th className="py-3 px-4 text-right">{t.totalLabel}</th>
                        <th className="py-3 px-4 text-right">
                          {lang === 'my' ? 'လုပ်ဆောင်ချက်' : 'Action'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
                      {filteredHistory.map((order) => {
                        const confirming = confirmDeleteId === order.id;
                        const isDeleting = deletingId === order.id;
                        return (
                          <tr key={order.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-mono text-sm font-bold text-zinc-950 dark:text-zinc-50">
                                {order.tableCode}
                              </p>
                              <p className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                                {order.orderNumber}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 min-w-[200px]">
                              <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                {order.items
                                  .map((item) => `${item.quantity}× ${item.name}`)
                                  .join(', ')}
                              </p>
                              {order.guestLabel && (
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                                  {order.guestLabel}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                              {formatClockTime(order)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                  order.status === 'cancelled'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {order.status === 'cancelled' ? (
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <Banknote className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>{getStatusLabel(order.status, lang)}</span>
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-xs font-bold tabular-nums text-zinc-950 dark:text-zinc-50 whitespace-nowrap">
                              {formatCurrency(order.totalAmount, order.currency)}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {confirming ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2.5 py-1 text-xs font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 rounded-lg cursor-pointer"
                                  >
                                    {t.cancel}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => handleDeleteHistoryOrder(order.id)}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded-lg disabled:opacity-50 cursor-pointer"
                                  >
                                    {t.deleteItem}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(order.id)}
                                  aria-label={t.deleteItem}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{t.deleteItem}</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
