import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  ClipboardList,
  Printer,
  Search,
  Trash2,
  Utensils,
  XCircle,
} from 'lucide-react';
import {
  formatCurrency,
  type Order,
  type OrderStatus,
  type Restaurant,
} from '../types';
import { getStatusLabel, t } from '../i18n';
import {
  deleteOrder,
  deleteOrderHistoryBatch,
  updateOrderStatus,
} from '../services/firestoreService';
import {
  loadThermalPrinterSettings,
  saveThermalPrinterSettings,
  type ThermalPrinterSettings,
} from '../utils/thermalPrint';
import { ReceiptPrintSheet } from './ReceiptPrintSheet';

interface OwnerOrdersPanelProps {
  restaurant: Restaurant;
  orders: Order[];
}

type ActiveStage = 'pending' | 'preparing' | 'ready' | 'served';
type StageFilter = ActiveStage | 'all' | 'history';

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

function formatElapsed(order: Order, nowMs: number): string {
  const date = getOrderDate(order);
  if (!date) return 'Just now';
  const diffMin = getElapsedMinutes(order, nowMs);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) {
    return `${diffMin}m`;
  }
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function OwnerOrdersPanel({ restaurant, orders }: OwnerOrdersPanelProps) {

  const [selectedStage, setSelectedStage] = useState<StageFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [printerSettings, setPrinterSettings] = useState<ThermalPrinterSettings>(() =>
    loadThermalPrinterSettings(restaurant.id)
  );
  const [printSheetState, setPrintSheetState] = useState<{
    open: boolean;
    order: Order | null;
    tab: 'preview' | 'setup';
  }>({ open: false, order: null, tab: 'preview' });

  useEffect(() => {
    setPrinterSettings(loadThermalPrinterSettings(restaurant.id));
  }, [restaurant.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  function handlePrinterSettingsChange(next: ThermalPrinterSettings) {
    setPrinterSettings(next);
    saveThermalPrinterSettings(next, restaurant.id);
  }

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
      setActionError(err instanceof Error ? err.message : 'Status update failed.');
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
      setActionError(err instanceof Error ? err.message : 'Could not delete order history.');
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
      setActionError(err instanceof Error ? err.message : 'Could not clear order history.');
    } finally {
      setClearingAll(false);
    }
  }

  const stageMeta: Array<{
    key: ActiveStage;
    title: string;
    items: Order[];
    dotColor: string;
    accentText: string;
    emptyText: string;
  }> = [
    {
      key: 'pending',
      title: 'New',
      items: grouped.pending,
      dotColor: 'bg-amber-500',
      accentText: 'text-amber-700 dark:text-amber-400',
      emptyText: 'No new orders',
    },
    {
      key: 'preparing',
      title: 'Cooking',
      items: grouped.preparing,
      dotColor: 'bg-sky-500',
      accentText: 'text-sky-700 dark:text-sky-400',
      emptyText: 'Nothing cooking right now',
    },
    {
      key: 'ready',
      title: 'Ready',
      items: grouped.ready,
      dotColor: 'bg-emerald-500',
      accentText: 'text-emerald-700 dark:text-emerald-400',
      emptyText: 'No orders ready',
    },
    {
      key: 'served',
      title: 'To Pay',
      items: grouped.served,
      dotColor: 'bg-indigo-500',
      accentText: 'text-indigo-700 dark:text-indigo-400',
      emptyText: 'No unpaid served orders',
    },
  ];

  const visibleStages =
    selectedStage === 'all' ? stageMeta : stageMeta.filter((s) => s.key === selectedStage);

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
            cardBorder: 'border-amber-500/45 dark:border-amber-400/35',
            tableTile: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25',
          }
        : order.status === 'preparing'
          ? {
              cardBorder: 'border-[#E5E3DC] dark:border-white/[0.08]',
              tableTile: 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/25',
            }
          : order.status === 'ready'
            ? {
                cardBorder: 'border-emerald-500/40 dark:border-emerald-400/35',
                tableTile: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25',
              }
            : {
                cardBorder: 'border-[#E5E3DC] dark:border-white/[0.08]',
                tableTile: 'bg-indigo-500/12 text-indigo-800 dark:text-indigo-300 border-indigo-500/25',
              };

    const primaryAction =
      order.status === 'pending'
        ? {
            next: 'preparing' as OrderStatus,
            label: 'Accept & Cook',
            icon: ChefHat,
            className: 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-bold',
          }
        : order.status === 'preparing'
          ? {
              next: 'ready' as OrderStatus,
              label: 'Mark Ready',
              icon: Check,
              className: 'bg-sky-600 hover:bg-sky-500 text-white font-semibold',
            }
          : order.status === 'ready'
            ? {
                next: 'served' as OrderStatus,
                label: 'Mark Served',
                icon: CheckCircle2,
                className:
                  'bg-[#141720] dark:bg-[#F5F3EE] hover:opacity-90 text-white dark:text-[#0B0D11] font-semibold',
              }
            : order.status === 'served'
              ? {
                  next: 'paid' as OrderStatus,
                  label: `Mark Paid · ${formatCurrency(order.totalAmount, order.currency)}`,
                  icon: Banknote,
                  className:
                    'bg-emerald-600 hover:bg-emerald-500 text-white font-bold',
                }
              : null;

    const PrimaryIcon = primaryAction?.icon;

    return (
      <article
        key={order.id}
        className={`bg-white dark:bg-[#13161D] border ${stageStyle.cardBorder} rounded-2xl p-3.5 flex flex-col justify-between gap-2.5`}
      >
        <div>
          {/* Ticket Header */}
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#EFECE6] dark:border-white/[0.06]">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`px-2 py-0.5 rounded-lg border font-mono text-xs sm:text-sm font-bold tracking-tight shrink-0 tabular-nums ${stageStyle.tableTile}`}
              >
                {order.tableCode}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                    {order.orderNumber}
                  </span>
                  {order.guestLabel && (
                    <span className="text-xs text-[#646873] dark:text-[#9499A6] truncate">
                      · {order.guestLabel}
                    </span>
                  )}
                </div>
                <p className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                  {formatClockTime(order)} · {itemCount} {t.itemsCount}
                </p>
              </div>
            </div>

            <div
              className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums shrink-0 pt-0.5 ${
                isDelayed ? 'text-rose-600 dark:text-rose-400' : 'text-[#646873] dark:text-[#9499A6]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{formatElapsed(order, nowMs)}</span>
            </div>
          </div>

          {/* Kitchen Dish Checklist */}
          <ul className="py-2.5 space-y-2">
            {order.items.map((item, idx) => (
              <li
                key={`${item.itemId}-${idx}`}
                className="flex items-start justify-between gap-2"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-md bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] text-[#141720] dark:text-[#F5F3EE] font-mono text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                    {item.quantity}×
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] leading-snug">
                      {item.name}
                    </p>
                    {item.note && (
                      <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                        Note: {item.note}
                      </p>
                    )}
                  </div>
                </div>
                <span className="font-mono text-xs font-medium tabular-nums text-[#646873] dark:text-[#9499A6] shrink-0 pt-1">
                  {formatCurrency(item.price * item.quantity, order.currency)}
                </span>
              </li>
            ))}
          </ul>

          {order.note && (
            <div className="mt-1 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 whitespace-pre-wrap break-words">
              <span className="font-semibold">{t.orderNoteLabel}:</span> {order.note}
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="pt-2.5 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#646873] dark:text-[#9499A6]">{t.totalLabel}</span>
            <span className="font-mono text-sm font-bold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
              {formatCurrency(order.totalAmount, order.currency)}
            </span>
          </div>

          {isConfirmingCancel ? (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-2">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                Cancel this table order?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmCancelId(null)}
                  className="h-9 px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg transition-colors cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusTransition(order.id, 'cancelled')}
                  className="h-9 px-3 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Confirm Cancel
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
                  className={`w-full h-10 inline-flex items-center justify-center gap-1.5 px-3.5 text-xs sm:text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-50 ${primaryAction.className}`}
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
                  className="w-full h-7 text-xs font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel order
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-3">
      {/* Two-Metric Financial Bar */}
      <div className="grid grid-cols-2 sm:inline-grid sm:grid-cols-2 gap-3 sm:gap-6 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl px-3.5 py-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">
            Paid Revenue
          </p>
          <p className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
            {formatCurrency(grouped.paidRevenue, restaurant.currency)}
          </p>
        </div>
        <div className="border-l border-[#EFECE6] dark:border-white/[0.08] pl-3 sm:pl-5 min-w-0">
          <p className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">
            Open Bills
          </p>
          <p className="font-mono text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400 truncate">
            {formatCurrency(grouped.openBills, restaurant.currency)}
          </p>
        </div>
      </div>

      {actionError && (
        <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl p-3">
          {actionError}
        </p>
      )}

      {/* Compact Horizontal Stage & History Filter Bar */}
      <div
        data-sticky-filter-bar="true"
        className="sticky top-0 z-20 shrink-0 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 py-2 bg-[#F5F4F0]/92 dark:bg-[#0B0D11]/92 backdrop-blur-xl border-b border-[#E5E3DC]/60 dark:border-white/[0.06] flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        <button
          type="button"
          onClick={() => setSelectedStage('all')}
          className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
            selectedStage === 'all'
              ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
              : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
          }`}
        >
          <span className="whitespace-nowrap">All</span>
          <span
            className={`font-mono text-xs font-bold tabular-nums ${
              selectedStage === 'all' ? 'text-amber-400 dark:text-[#0B0D11]' : 'text-[#7C808B] dark:text-[#7A808E]'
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
              className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] font-semibold'
                  : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isSelected ? 'bg-amber-400 dark:bg-[#0B0D11]' : stage.dotColor
                }`}
              />
              <span className="whitespace-nowrap">{stage.title}</span>
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  isSelected
                    ? 'text-amber-400 dark:text-[#0B0D11]'
                    : hasOrders
                      ? stage.accentText
                      : 'text-[#B8B4A8] dark:text-white/25'
                }`}
              >
                {stage.items.length}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() =>
            setSelectedStage((prev) => (prev === 'history' ? 'all' : 'history'))
          }
          className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
            selectedStage === 'history'
              ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] font-semibold'
              : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
          }`}
        >
          <span className="whitespace-nowrap">History</span>
          <span
            className={`font-mono text-xs font-bold tabular-nums ${
              selectedStage === 'history'
                ? 'text-amber-400 dark:text-[#0B0D11]'
                : grouped.history.length > 0
                  ? 'text-[#646873] dark:text-[#C8CCD6]'
                  : 'text-[#B8B4A8] dark:text-white/25'
            }`}
          >
            {grouped.history.length}
          </span>
        </button>
      </div>

      <div className="flex-1 flex flex-col min-h-[calc(var(--vvh,100dvh)-5rem)]">
      {selectedStage !== 'history' ? (
        <>

          {grouped.activeCount === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-3">
                <Utensils className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] mb-1">{t.noOrdersTitle}</h3>
              <p className="text-xs sm:text-sm text-[#646873] dark:text-[#9499A6] max-w-md mx-auto">
                Incoming table QR orders will appear here automatically, from kitchen prep through payment.
              </p>
            </div>
          ) : selectedStage === 'all' ? (
            <>
              <div className="xl:hidden space-y-4">
                {nonEmptyStages.map((stage) => (
                  <section key={stage.key} className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${stage.dotColor}`} />
                        <h2 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">{stage.title}</h2>
                      </div>
                      <span className={`font-mono text-xs font-bold tabular-nums ${stage.accentText}`}>
                        {stage.items.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {stage.items.map((order) => renderOrderTicket(order))}
                    </div>
                  </section>
                ))}
              </div>

              <div className="hidden xl:grid xl:grid-cols-4 gap-4 items-start">
                {stageMeta.map((stage) => (
                  <section key={stage.key} className="space-y-3">
                    <div className="flex items-center justify-between px-1 pb-2 border-b border-[#E5E3DC] dark:border-white/[0.08]">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${stage.dotColor}`} />
                        <h2 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">{stage.title}</h2>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          stage.items.length > 0 ? stage.accentText : 'text-[#B8B4A8] dark:text-white/25'
                        }`}
                      >
                        {stage.items.length}
                      </span>
                    </div>

                    {stage.items.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#D8D4CA] dark:border-white/[0.08] bg-white/50 dark:bg-[#13161D]/40 px-4 py-8 text-center text-xs text-[#7C808B] dark:text-[#7A808E]">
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
            <div className="flex-1 flex flex-col">
              {visibleStages[0].items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center text-sm text-[#646873] dark:text-[#9499A6]">
                  {visibleStages[0].emptyText}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {visibleStages[0].items.map((order) => renderOrderTicket(order))}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="flex-1 flex flex-col space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search history..."
                className="w-full h-10 pl-9 pr-3 py-0.5 leading-[2] text-base sm:text-sm bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setPrintSheetState({ open: true, order: null, tab: 'setup' })
              }
              title="Wi-Fi / LAN Thermal Printer Setup"
              className="h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors whitespace-nowrap cursor-pointer shrink-0"
            >
              <Printer className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="hidden sm:inline">Printer</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6]">
                {printerSettings.paperWidth}
              </span>
            </button>

            {grouped.history.length > 0 &&
              (confirmClearAll ? (
                <div className="h-10 px-2 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={() => setConfirmClearAll(false)}
                    className="h-7 px-2.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={handleClearAllHistory}
                    className="h-7 px-2.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-white dark:bg-[#13161D] border border-rose-500/25 hover:bg-rose-500/10 rounded-xl transition-colors whitespace-nowrap cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Clear</span>
                </button>
              ))}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center">
              <ClipboardList className="w-7 h-7 text-[#B8B4A8] dark:text-white/20 mx-auto mb-2.5" />
              <p className="text-sm text-[#646873] dark:text-[#9499A6]">
                No paid or cancelled orders yet.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Receipt Cards */}
              <div className="md:hidden space-y-2.5">
                {filteredHistory.map((order) => {
                  const confirming = confirmDeleteId === order.id;
                  const isDeleting = deletingId === order.id;
                  return (
                    <article
                      key={order.id}
                      className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] shrink-0">
                            {order.tableCode}
                          </span>
                          <div className="min-w-0">
                            <p className="font-mono text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] truncate tabular-nums">
                              {order.orderNumber}
                              {order.guestLabel && (
                                <span className="font-sans font-normal text-[#646873] dark:text-[#9499A6]">
                                  {' '}
                                  · {order.guestLabel}
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                              {formatClockTime(order)}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                            order.status === 'cancelled'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {order.status === 'cancelled' ? (
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Banknote className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{getStatusLabel(order.status)}</span>
                        </span>
                      </div>

                      <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
                        {order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
                      </p>

                      {confirming ? (
                        <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                            Delete this record?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 px-2.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-lg cursor-pointer"
                            >
                              {t.cancel}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDeleteHistoryOrder(order.id)}
                              className="h-8 px-2.5 text-xs font-semibold text-white bg-rose-600 rounded-lg disabled:opacity-50 cursor-pointer"
                            >
                              {t.deleteItem}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3">
                          <div>
                            <span className="text-[11px] text-[#7C808B] dark:text-[#7A808E] mr-1.5">{t.totalLabel}</span>
                            <span className="font-mono text-sm font-bold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                              {formatCurrency(order.totalAmount, order.currency)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPrintSheetState({ open: true, order, tab: 'preview' })
                              }
                              className="h-8 inline-flex items-center gap-1.5 px-2.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5 shrink-0" />
                              <span>Print</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(order.id)}
                              className="h-8 inline-flex items-center gap-1 px-2 text-xs font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t.deleteItem}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E3DC] dark:border-white/[0.08] bg-[#F5F4F0]/80 dark:bg-[#1B1F29]/70 text-xs font-semibold text-[#646873] dark:text-[#9499A6]">
                        <th className="py-3 px-4">{t.tableLabel}</th>
                        <th className="py-3 px-4">Items</th>
                        <th className="py-3 px-4">Time</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">{t.totalLabel}</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6] dark:divide-white/[0.06] text-sm">
                      {filteredHistory.map((order) => {
                        const confirming = confirmDeleteId === order.id;
                        const isDeleting = deletingId === order.id;
                        return (
                          <tr key={order.id} className="hover:bg-[#F5F4F0]/60 dark:hover:bg-[#1B1F29]/40 transition-colors">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                                {order.tableCode}
                              </p>
                              <p className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E]">
                                {order.orderNumber}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 min-w-[200px]">
                              <p className="text-xs font-medium text-[#141720] dark:text-[#F5F3EE]">
                                {order.items
                                  .map((item) => `${item.quantity}× ${item.name}`)
                                  .join(', ')}
                              </p>
                              {order.guestLabel && (
                                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
                                  {order.guestLabel}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#646873] dark:text-[#9499A6] whitespace-nowrap">
                              {formatClockTime(order)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                  order.status === 'cancelled'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {order.status === 'cancelled' ? (
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <Banknote className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>{getStatusLabel(order.status)}</span>
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-xs font-bold tabular-nums text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                              {formatCurrency(order.totalAmount, order.currency)}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {confirming ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2.5 py-1 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-lg cursor-pointer"
                                  >
                                    {t.cancel}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => handleDeleteHistoryOrder(order.id)}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 rounded-lg disabled:opacity-50 cursor-pointer"
                                  >
                                    {t.deleteItem}
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPrintSheetState({ open: true, order, tab: 'preview' })
                                    }
                                    aria-label={`Print voucher for ${order.orderNumber}`}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Printer className="w-3.5 h-3.5 shrink-0" />
                                    <span>Print</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(order.id)}
                                    aria-label={t.deleteItem}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>{t.deleteItem}</span>
                                  </button>
                                </div>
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

      <ReceiptPrintSheet
        open={printSheetState.open}
        onClose={() => setPrintSheetState((prev) => ({ ...prev, open: false }))}
        restaurant={restaurant}
        order={printSheetState.order}
        initialTab={printSheetState.tab}
        settings={printerSettings}
        onChangeSettings={handlePrinterSettingsChange}
      />
    </div>
  );
}
