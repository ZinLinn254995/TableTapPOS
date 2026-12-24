import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Banknote,
  Bike,
  Calendar,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  Clock,
  ClipboardList,
  MapPin,
  Phone,
  Printer,
  Search,
  Trash2,
  UserPlus,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  formatCurrency,
  getOrderDiscountSummary,
  isOnlineDeliveryOrder,
  parseDeliveryNote,
  type DeliveryRider,
  type Order,
  type OrderStatus,
  type Restaurant,
} from '../types';
import { getStatusLabel, t } from '../i18n';
import {
  archiveHistoryOrders,
  assignOrderRider,
  createDeliveryRider,
  deleteDeliveryRider,
  deleteOrder,
  deleteOrderHistoryBatch,
  fetchOwnerOrderHistoryPage,
  fetchOwnerRiders,
  getLocalHistoryArchiveState,
  mergeHistoryArchiveState,
  restoreArchivedHistory,
  updateOrderStatus,
  type HistoryArchiveState,
} from '../services/firestoreService';
import {
  loadThermalPrinterSettings,
  saveThermalPrinterSettings,
  type ThermalPrinterSettings,
} from '../utils/thermalPrint';
import { BottomSheet } from './BottomSheet';
import { ReceiptPrintSheet } from './ReceiptPrintSheet';

interface OwnerOrdersPanelProps {
  restaurant: Restaurant;
  orders: Order[];
  archiveMarkers?: Order[];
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

function formatLocalDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatHistoryDateHeading(dateKey: string, todayKey: string, yesterdayKey: string): string {
  if (dateKey === 'unknown') return 'Recent';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const shortDate = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (dateKey === todayKey) return `Today · ${shortDate}`;
  if (dateKey === yesterdayKey) return `Yesterday · ${shortDate}`;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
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

const HISTORY_PAGE_SIZE = 25;

export function OwnerOrdersPanel({
  restaurant,
  orders,
  archiveMarkers = [],
}: OwnerOrdersPanelProps) {

  const [selectedStage, setSelectedStage] = useState<StageFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | 'paid' | 'cancelled'>('all');
  const [historyDateFilter, setHistoryDateFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Saved delivery riders & dispatch bottom sheet state
  const [savedRiders, setSavedRiders] = useState<DeliveryRider[]>([]);
  const [dispatchOrder, setDispatchOrder] = useState<Order | null>(null);
  const [riderNameInput, setRiderNameInput] = useState('');
  const [riderPhoneInput, setRiderPhoneInput] = useState('');
  const [saveRiderChecked, setSaveRiderChecked] = useState(true);
  const [dispatchSaving, setDispatchSaving] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [deletingRiderId, setDeletingRiderId] = useState<string | null>(null);

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearMenuMode, setClearMenuMode] = useState<'closed' | 'options' | 'confirm_delete'>('closed');
  const [clearingAll, setClearingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [expandedDetailKeys, setExpandedDetailKeys] = useState<Set<string>>(() => new Set());
  const toggleDetailKey = useCallback((key: string) => {
    setExpandedDetailKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Lazy/scroll-paginated history state
  const [pagedHistoryOrders, setPagedHistoryOrders] = useState<Order[]>([]);
  const [deletedOrderIds, setDeletedOrderIds] = useState<Set<string>>(() => new Set());
  const [historyCursor, setHistoryCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [fallbackOffset, setFallbackOffset] = useState(0);
  const [historyHasMore, setHistoryHasMore] = useState(true);
  const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);
  const [initialHistoryFetched, setInitialHistoryFetched] = useState(false);
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(HISTORY_PAGE_SIZE);
  const historySentinelRef = useRef<HTMLDivElement | null>(null);

  const [localArchiveOverride, setLocalArchiveOverride] = useState<HistoryArchiveState>(() =>
    getLocalHistoryArchiveState(restaurant.id)
  );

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
    setLocalArchiveOverride(getLocalHistoryArchiveState(restaurant.id));
    setPagedHistoryOrders([]);
    setDeletedOrderIds(new Set());
    setHistoryCursor(null);
    setFallbackOffset(0);
    setHistoryHasMore(true);
    setInitialHistoryFetched(false);
    setVisibleHistoryCount(HISTORY_PAGE_SIZE);
    setClearMenuMode('closed');
    setShowArchived(false);
    setHistoryStatusFilter('all');
    setHistoryDateFilter('');
    setDispatchOrder(null);
    setDispatchError(null);
    let cancelled = false;
    fetchOwnerRiders(restaurant.id, restaurant.ownerId)
      .then((list) => {
        if (!cancelled) setSavedRiders(list);
      })
      .catch(() => {
        if (!cancelled) setSavedRiders([]);
      });
    return () => {
      cancelled = true;
    };
  }, [restaurant.id, restaurant.ownerId]);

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
      const isActive =
        order.status === 'pending' ||
        order.status === 'preparing' ||
        order.status === 'ready' ||
        order.status === 'served';

      if (!isActive) {
        history.push(order);
      }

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

  const archiveState = useMemo(() => {
    const merged = mergeHistoryArchiveState(restaurant.id, archiveMarkers);
    for (const id of localArchiveOverride.archivedIds) {
      merged.archivedIdSet.add(id);
    }
    if (localArchiveOverride.archivedBeforeMs !== null) {
      merged.archivedBeforeMs =
        merged.archivedBeforeMs === null
          ? localArchiveOverride.archivedBeforeMs
          : Math.max(merged.archivedBeforeMs, localArchiveOverride.archivedBeforeMs);
    }
    return merged;
  }, [restaurant.id, archiveMarkers, localArchiveOverride]);

  // Merge live history orders + lazy-loaded older history batches (deduplicated, newest first)
  const combinedHistory = useMemo(() => {
    const byId = new Map<string, Order>();
    for (const o of pagedHistoryOrders) {
      if (!deletedOrderIds.has(o.id)) {
        byId.set(o.id, o);
      }
    }
    for (const o of grouped.history) {
      if (!deletedOrderIds.has(o.id)) {
        byId.set(o.id, o);
      }
    }
    return Array.from(byId.values()).sort((a, b) => {
      const am = getOrderDate(a)?.getTime() ?? 0;
      const bm = getOrderDate(b)?.getTime() ?? 0;
      return bm - am;
    });
  }, [grouped.history, pagedHistoryOrders, deletedOrderIds]);

  const isOrderArchived = useCallback(
    (order: Order): boolean => {
      if (archiveState.archivedIdSet.has(order.id)) return true;
      if (archiveState.archivedBeforeMs !== null) {
        const ms = getOrderDate(order)?.getTime() ?? 0;
        if (ms > 0 && ms <= archiveState.archivedBeforeMs) return true;
      }
      return false;
    },
    [archiveState]
  );

  const activeHistoryOrders = useMemo(
    () => combinedHistory.filter((o) => !isOrderArchived(o)),
    [combinedHistory, isOrderArchived]
  );

  const archivedHistoryOrders = useMemo(
    () => combinedHistory.filter((o) => isOrderArchived(o)),
    [combinedHistory, isOrderArchived]
  );

  const filteredHistory = useMemo(() => {
    const base = showArchived ? archivedHistoryOrders : activeHistoryOrders;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((order) => {
      if (historyStatusFilter !== 'all' && order.status !== historyStatusFilter) {
        return false;
      }
      if (historyDateFilter) {
        const dt = getOrderDate(order);
        if (!dt || formatLocalDateKey(dt) !== historyDateFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        order.tableCode.toLowerCase().includes(q) ||
        order.orderNumber.toLowerCase().includes(q) ||
        order.guestLabel.toLowerCase().includes(q) ||
        (order.riderName || '').toLowerCase().includes(q) ||
        order.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [
    showArchived,
    archivedHistoryOrders,
    activeHistoryOrders,
    historyStatusFilter,
    historyDateFilter,
    searchQuery,
  ]);

  // Reset visible slice back to 25 when filters change so DOM stays fast
  useEffect(() => {
    setVisibleHistoryCount(HISTORY_PAGE_SIZE);
  }, [historyStatusFilter, historyDateFilter, searchQuery, showArchived]);

  const displayedHistory = useMemo(
    () => filteredHistory.slice(0, visibleHistoryCount),
    [filteredHistory, visibleHistoryCount]
  );

  const dateGroupedHistory = useMemo(() => {
    const now = new Date(nowMs);
    const todayKey = formatLocalDateKey(now);
    const yesterdayKey = formatLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    const groups: Array<{
      dateKey: string;
      heading: string;
      orders: Order[];
      paidCount: number;
      cancelledCount: number;
      paidRevenue: number;
    }> = [];
    const groupMap = new Map<string, (typeof groups)[number]>();

    for (const order of displayedHistory) {
      const dt = getOrderDate(order);
      const dateKey = dt ? formatLocalDateKey(dt) : 'unknown';
      let grp = groupMap.get(dateKey);
      if (!grp) {
        grp = {
          dateKey,
          heading: formatHistoryDateHeading(dateKey, todayKey, yesterdayKey),
          orders: [],
          paidCount: 0,
          cancelledCount: 0,
          paidRevenue: 0,
        };
        groupMap.set(dateKey, grp);
        groups.push(grp);
      }
      grp.orders.push(order);
      if (order.status === 'paid') {
        grp.paidCount += 1;
        grp.paidRevenue += order.totalAmount;
      } else if (order.status === 'cancelled') {
        grp.cancelledCount += 1;
      }
    }
    return groups;
  }, [displayedHistory, nowMs]);

  const fetchNextHistoryBatch = useCallback(async () => {
    if (loadingMoreHistory || !historyHasMore) return;
    setLoadingMoreHistory(true);
    try {
      const page = await fetchOwnerOrderHistoryPage(restaurant.id, {
        pageSize: HISTORY_PAGE_SIZE,
        cursor: historyCursor,
        fallbackOffset,
      });
      setPagedHistoryOrders((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        const next = [...prev];
        for (const o of page.orders) {
          if (!seen.has(o.id)) {
            seen.add(o.id);
            next.push(o);
          }
        }
        return next;
      });
      setHistoryCursor(page.nextCursor);
      setFallbackOffset(page.nextFallbackOffset);
      setHistoryHasMore(page.hasMore);
      setInitialHistoryFetched(true);
    } catch (err) {
      console.error('Failed to load order history batch:', err);
      setHistoryHasMore(false);
    } finally {
      setLoadingMoreHistory(false);
    }
  }, [loadingMoreHistory, historyHasMore, restaurant.id, historyCursor, fallbackOffset]);

  // Trigger initial History batch fetch only when owner opens the History tab
  useEffect(() => {
    if (selectedStage !== 'history' || initialHistoryFetched || loadingMoreHistory) return;
    void fetchNextHistoryBatch();
  }, [selectedStage, initialHistoryFetched, loadingMoreHistory, fetchNextHistoryBatch]);

  const hasMoreVisibleOrRemote =
    visibleHistoryCount < filteredHistory.length || historyHasMore;

  const handleLoadMoreHistory = useCallback(() => {
    if (visibleHistoryCount < filteredHistory.length) {
      setVisibleHistoryCount((prev) => prev + HISTORY_PAGE_SIZE);
    }
    if (
      visibleHistoryCount + HISTORY_PAGE_SIZE >= filteredHistory.length &&
      historyHasMore &&
      !loadingMoreHistory
    ) {
      void fetchNextHistoryBatch();
    }
  }, [
    visibleHistoryCount,
    filteredHistory.length,
    historyHasMore,
    loadingMoreHistory,
    fetchNextHistoryBatch,
  ]);

  // Auto-load older records as the owner scrolls down
  useEffect(() => {
    if (selectedStage !== 'history' || !hasMoreVisibleOrRemote) return;
    const sentinel = historySentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          handleLoadMoreHistory();
        }
      },
      { rootMargin: '220px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [selectedStage, hasMoreVisibleOrRemote, handleLoadMoreHistory]);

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

  function openDispatchSheet(order: Order) {
    setDispatchOrder(order);
    setRiderNameInput(order.riderName || '');
    setRiderPhoneInput(order.riderPhone || '');
    setSaveRiderChecked(true);
    setDispatchError(null);
  }

  async function handleConfirmDispatch(e: React.FormEvent) {
    e.preventDefault();
    if (!dispatchOrder || dispatchSaving) return;
    const cleanName = riderNameInput.trim().slice(0, BLUEPRINT_LIMITS.RIDER_NAME_MAX);
    const cleanPhone = riderPhoneInput.trim().slice(0, BLUEPRINT_LIMITS.RIDER_PHONE_MAX);
    setDispatchSaving(true);
    setDispatchError(null);
    setActionError(null);
    try {
      if (dispatchOrder.status === 'ready') {
        await updateOrderStatus(
          restaurant.id,
          dispatchOrder.id,
          'served',
          cleanName || cleanPhone
            ? { riderName: cleanName, riderPhone: cleanPhone }
            : undefined
        );
      } else {
        await assignOrderRider(restaurant.id, dispatchOrder.id, {
          riderName: cleanName,
          riderPhone: cleanPhone,
        });
      }

      if (saveRiderChecked && cleanName) {
        const alreadyExists = savedRiders.some(
          (r) =>
            r.name.trim().toLowerCase() === cleanName.toLowerCase() &&
            r.phone.trim() === cleanPhone
        );
        if (!alreadyExists) {
          try {
            const created = await createDeliveryRider(restaurant.id, restaurant.ownerId, {
              name: cleanName,
              phone: cleanPhone,
            });
            setSavedRiders((prev) =>
              [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
            );
          } catch {
            // Non-fatal: order dispatch already succeeded
          }
        }
      }

      setDispatchOrder(null);
    } catch (err) {
      setDispatchError(err instanceof Error ? err.message : 'Failed to dispatch order.');
    } finally {
      setDispatchSaving(false);
    }
  }

  async function handleDeleteSavedRider(riderId: string) {
    if (deletingRiderId) return;
    setDeletingRiderId(riderId);
    try {
      await deleteDeliveryRider(restaurant.id, riderId);
      setSavedRiders((prev) => prev.filter((r) => r.id !== riderId));
    } catch {
      setDispatchError('Could not remove saved rider.');
    } finally {
      setDeletingRiderId(null);
    }
  }

  async function handleArchiveSingleOrder(orderId: string) {
    setActionError(null);
    setConfirmDeleteId(null);
    const next = await archiveHistoryOrders(
      restaurant.id,
      restaurant.isActive,
      restaurant.currency,
      { orderIds: [orderId] }
    );
    setLocalArchiveOverride(next);
  }

  async function handleRestoreSingleOrder(orderId: string) {
    setActionError(null);
    const next = await restoreArchivedHistory(restaurant.id, archiveState.markerIds, {
      unarchiveOrderId: orderId,
    });
    setLocalArchiveOverride(next);
  }

  async function handleArchiveVisibleHistory() {
    if (clearingAll || activeHistoryOrders.length === 0) return;
    setClearingAll(true);
    setActionError(null);
    try {
      const next = await archiveHistoryOrders(
        restaurant.id,
        restaurant.isActive,
        restaurant.currency,
        { beforeMs: Date.now() }
      );
      setLocalArchiveOverride(next);
      setClearMenuMode('closed');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not archive history.');
    } finally {
      setClearingAll(false);
    }
  }

  async function handleArchiveOlderThan30Days() {
    if (clearingAll) return;
    setClearingAll(true);
    setActionError(null);
    try {
      const thirtyDaysAgoMs = Date.now() - 30 * 86_400_000;
      const next = await archiveHistoryOrders(
        restaurant.id,
        restaurant.isActive,
        restaurant.currency,
        { beforeMs: thirtyDaysAgoMs }
      );
      setLocalArchiveOverride(next);
      setClearMenuMode('closed');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not archive older orders.');
    } finally {
      setClearingAll(false);
    }
  }

  async function handleRestoreAllArchived() {
    if (clearingAll) return;
    setClearingAll(true);
    setActionError(null);
    try {
      const next = await restoreArchivedHistory(restaurant.id, archiveState.markerIds);
      setLocalArchiveOverride(next);
      setShowArchived(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not restore archived orders.');
    } finally {
      setClearingAll(false);
    }
  }

  async function handleDeleteHistoryOrder(orderId: string) {
    if (deletingId) return;
    setDeletingId(orderId);
    setActionError(null);
    try {
      await deleteOrder(restaurant.id, orderId);
      setDeletedOrderIds((prev) => new Set([...prev, orderId]));
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete order history.');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleClearAllHistoryPermanently() {
    const targetIds = (showArchived ? archivedHistoryOrders : activeHistoryOrders).map((o) => o.id);
    if (clearingAll || targetIds.length === 0) return;
    setClearingAll(true);
    setActionError(null);
    try {
      await deleteOrderHistoryBatch(restaurant.id, targetIds);
      setDeletedOrderIds((prev) => new Set([...prev, ...targetIds]));
      setClearMenuMode('closed');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete order history.');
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
      title: 'Served / Delivery',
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
    const isDelivery = isOnlineDeliveryOrder(order);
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
            opensDispatch: false,
            className: 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-bold',
          }
        : order.status === 'preparing'
          ? {
              next: 'ready' as OrderStatus,
              label: isDelivery ? 'Ready for Rider' : 'Mark Ready',
              icon: Check,
              opensDispatch: false,
              className: 'bg-sky-600 hover:bg-sky-500 text-white font-semibold',
            }
          : order.status === 'ready'
            ? {
                next: 'served' as OrderStatus,
                label: isDelivery ? 'Dispatch (Assign Rider)' : 'Mark Served',
                icon: isDelivery ? Bike : CheckCircle2,
                opensDispatch: isDelivery,
                className: isDelivery
                  ? 'bg-indigo-600 hover:bg-indigo-500 text-white font-bold'
                  : 'bg-[#141720] dark:bg-[#F5F3EE] hover:opacity-90 text-white dark:text-[#0B0D11] font-semibold',
              }
            : order.status === 'served'
              ? {
                  next: 'paid' as OrderStatus,
                  label: isDelivery
                    ? `Mark Delivered & Paid · ${formatCurrency(order.totalAmount, order.currency)}`
                    : `Mark Paid · ${formatCurrency(order.totalAmount, order.currency)}`,
                  icon: Banknote,
                  opensDispatch: false,
                  className: 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold',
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
          <div className="space-y-1.5 pb-2.5 border-b border-[#EFECE6] dark:border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <div
                  className={`px-2 py-0.5 rounded-lg border font-mono text-xs sm:text-sm font-bold tracking-tight shrink-0 tabular-nums whitespace-nowrap ${stageStyle.tableTile}`}
                >
                  {order.tableCode}
                </div>
                {isDelivery && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 text-[10px] font-bold uppercase tracking-wide shrink-0 whitespace-nowrap">
                    <Bike className="w-2.5 h-2.5 shrink-0" />
                    <span>Delivery</span>
                  </span>
                )}
              </div>

              <div
                className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums shrink-0 whitespace-nowrap ${
                  isDelayed ? 'text-rose-600 dark:text-rose-400' : 'text-[#646873] dark:text-[#9499A6]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{formatElapsed(order, nowMs)}</span>
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-baseline gap-x-1.5 gap-y-0.5 flex-wrap">
                <span className="font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums whitespace-nowrap">
                  {order.orderNumber}
                </span>
                <span className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E] tabular-nums whitespace-nowrap">
                  · {formatClockTime(order)} · {itemCount} {t.itemsCount}
                </span>
              </div>
              {order.guestLabel && (
                <p className="text-xs text-[#646873] dark:text-[#9499A6] break-words">
                  {order.guestLabel}
                </p>
              )}
            </div>
          </div>

          {/* Kitchen Dish Checklist */}
          <ul className="py-2.5 space-y-2">
            {order.items.map((item, idx) => {
              const hasItemPromo =
                typeof item.originalPrice === 'number' && item.originalPrice > item.price;
              return (
                <li
                  key={`${item.itemId}-${idx}`}
                  className="flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] text-[#141720] dark:text-[#F5F3EE] font-mono text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                      {item.quantity}×
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] leading-[1.7]">
                        {item.name}
                      </p>
                      {item.note && (
                        <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                          Note: {item.note}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0 pt-1">
                    <span className="font-mono text-xs font-medium tabular-nums text-[#646873] dark:text-[#9499A6]">
                      {formatCurrency(item.price * item.quantity, order.currency)}
                    </span>
                    {hasItemPromo && item.originalPrice !== undefined && (
                      <span className="block font-mono text-[10px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                        {formatCurrency(item.originalPrice * item.quantity, order.currency)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {(() => {
            const delivery = parseDeliveryNote(order.note);
            const detailKey = `delivery:${order.id}`;
            const isOpen = expandedDetailKeys.has(detailKey);
            if (delivery) {
              return (
                <div className="border-t border-[#EFECE6] dark:border-white/[0.06] text-xs">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleDetailKey(detailKey)}
                    className="w-full py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Delivery Details</span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#7C808B] dark:text-[#9499A6] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-2.5 space-y-1.5">
                      {delivery.address && (
                        <p className="text-xs font-medium text-[#141720] dark:text-[#F5F3EE] whitespace-pre-wrap break-words leading-[1.8]">
                          {delivery.address}
                        </p>
                      )}
                      {(delivery.phone || delivery.mapsUrl) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                          {delivery.phone && (
                            <a
                              href={`tel:${delivery.phone}`}
                              className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 underline underline-offset-2 decoration-[#D8D4CA] dark:decoration-white/20 transition-colors"
                            >
                              <Phone className="w-3 h-3 text-[#646873] dark:text-[#9499A6] shrink-0" />
                              <span>{delivery.phone}</span>
                            </a>
                          )}
                          {delivery.mapsUrl && (
                            <a
                              href={delivery.mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#4A4E59] dark:text-[#C8CCD6] hover:text-[#141720] dark:hover:text-[#F5F3EE] underline underline-offset-2 decoration-[#D8D4CA] dark:decoration-white/20 transition-colors"
                            >
                              <MapPin className="w-3 h-3 text-[#646873] dark:text-[#9499A6] shrink-0" />
                              <span>
                                {delivery.lat !== null && delivery.lng !== null
                                  ? `Open Map (${delivery.lat.toFixed(4)}, ${delivery.lng.toFixed(4)})`
                                  : 'Open Google Maps'}
                              </span>
                            </a>
                          )}
                        </div>
                      )}
                      {delivery.note && (
                        <p className="text-xs text-[#646873] dark:text-[#9499A6] whitespace-pre-wrap break-words leading-[1.75]">
                          <span className="font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">Note:</span>{' '}
                          {delivery.note}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            }
            if (!order.note) return null;
            return (
              <div className="border-t border-[#EFECE6] dark:border-white/[0.06] text-xs">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleDetailKey(detailKey)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#646873] dark:text-[#9499A6] truncate">
                    {t.orderNoteLabel}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#7C808B] dark:text-[#9499A6] shrink-0 transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-2.5 text-xs text-[#4A4E59] dark:text-[#C8CCD6] whitespace-pre-wrap break-words leading-[1.8]">
                    {order.note}
                  </p>
                )}
              </div>
            );
          })()}

          {isDelivery && order.status === 'served' && (() => {
            const riderKey = `rider:${order.id}`;
            const isRiderOpen = expandedDetailKeys.has(riderKey);
            return (
              <div className="border-t border-[#EFECE6] dark:border-white/[0.06] text-xs">
                <button
                  type="button"
                  aria-expanded={isRiderOpen}
                  onClick={() => toggleDetailKey(riderKey)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-1.5 text-[#141720] dark:text-[#F5F3EE] font-medium min-w-0">
                    <Bike className="w-3.5 h-3.5 text-[#646873] dark:text-[#9499A6] shrink-0" />
                    <span className="truncate">
                      {order.riderName ? (
                        <>
                          <span className="text-[#646873] dark:text-[#9499A6] font-normal">Rider: </span>
                          <span className="font-semibold">{order.riderName}</span>
                        </>
                      ) : (
                        'Out for Delivery'
                      )}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#7C808B] dark:text-[#9499A6] shrink-0 transition-transform duration-150 ${
                      isRiderOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isRiderOpen && (
                  <div className="pb-2.5 flex items-center justify-between gap-3">
                    {order.riderPhone ? (
                      <a
                        href={`tel:${order.riderPhone}`}
                        className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 underline underline-offset-2 decoration-[#D8D4CA] dark:decoration-white/20 transition-colors"
                      >
                        <Phone className="w-3 h-3 text-[#646873] dark:text-[#9499A6] shrink-0" />
                        <span>{order.riderPhone}</span>
                      </a>
                    ) : (
                      <span className="text-[#7C808B] dark:text-[#7A808E]">
                        No rider phone added
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openDispatchSheet(order)}
                      className="text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] hover:text-[#141720] dark:hover:text-[#F5F3EE] underline underline-offset-2 decoration-[#D8D4CA] dark:decoration-white/25 shrink-0 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {order.riderName ? 'Change' : 'Assign'}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Action Footer */}
        <div className="pt-2.5 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2">
          {(() => {
            const { discountTotal, hasDiscount } = getOrderDiscountSummary(order);
            return (
              <div className="space-y-1">
                {hasDiscount && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      Promo Discount
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      -{formatCurrency(discountTotal, order.currency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#646873] dark:text-[#9499A6]">{t.totalLabel}</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                    {formatCurrency(order.totalAmount, order.currency)}
                  </span>
                </div>
              </div>
            );
          })()}

          {isConfirmingCancel ? (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-2">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                {isDelivery ? 'Cancel this delivery order?' : 'Cancel this table order?'}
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
                  onClick={() => {
                    if (primaryAction.opensDispatch) {
                      openDispatchSheet(order);
                    } else {
                      void handleStatusTransition(order.id, primaryAction.next);
                    }
                  }}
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
      <div className="flex items-center">
        <div className="grid grid-cols-2 gap-3 sm:gap-6 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl px-3.5 py-2 w-full">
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
                : activeHistoryOrders.length > 0
                  ? 'text-[#646873] dark:text-[#C8CCD6]'
                  : 'text-[#B8B4A8] dark:text-white/25'
            }`}
          >
            {activeHistoryOrders.length}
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
        <div className="flex-1 flex flex-col space-y-2.5">
          {/* Row 1: Single-line Search + Printer + Manage Sheet Trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order #, table, dish..."
                aria-label="Search orders"
                className="w-full h-9 pl-9 pr-8 text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setPrintSheetState({ open: true, order: null, tab: 'setup' })
              }
              title="Wi-Fi / LAN Thermal Printer Setup"
              className="h-9 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors whitespace-nowrap cursor-pointer shrink-0"
            >
              <Printer className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="hidden sm:inline">Printer</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6]">
                {printerSettings.paperWidth}
              </span>
            </button>

            {(activeHistoryOrders.length > 0 || archivedHistoryOrders.length > 0) && (
              <button
                type="button"
                aria-label="Manage or clear history"
                title="Manage or clear history"
                onClick={() => setClearMenuMode('options')}
                className="h-9 w-9 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-white dark:bg-[#13161D] text-[#4A4E59] dark:text-[#C8CCD6] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors whitespace-nowrap cursor-pointer shrink-0"
              >
                <Archive className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Manage</span>
              </button>
            )}
          </div>

          {/* Row 2: Compact Status Segmented Control + Compact Date Chip */}
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="inline-flex items-center p-0.5 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl shrink-0">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'paid', label: 'Paid' },
                  { id: 'cancelled', label: 'Cancelled' },
                ] as const
              ).map((opt) => {
                const active = historyStatusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHistoryStatusFilter(opt.id)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                        : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="inline-flex items-center gap-1">
                <div
                  className={`relative h-[34px] px-2.5 inline-flex items-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                    historyDateFilter
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-200'
                      : 'bg-white dark:bg-[#13161D] border-[#E5E3DC] dark:border-white/[0.08] text-[#4A4E59] dark:text-[#C8CCD6]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0 pointer-events-none" />
                  <span className="font-mono text-[11px] whitespace-nowrap pointer-events-none">
                    {historyDateFilter
                      ? (() => {
                          const [y, m, d] = historyDateFilter.split('-').map(Number);
                          return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          });
                        })()
                      : 'Date'}
                  </span>
                  <input
                    type="date"
                    value={historyDateFilter}
                    aria-label="Filter history by date"
                    onChange={(e) => setHistoryDateFilter(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                  />
                </div>
                {historyDateFilter && (
                  <button
                    type="button"
                    aria-label="Clear date filter"
                    onClick={() => setHistoryDateFilter('')}
                    className="w-[34px] h-[34px] rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-[#646873] dark:text-[#C8CCD6] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {(archivedHistoryOrders.length > 0 || showArchived) && (
                <button
                  type="button"
                  onClick={() => setShowArchived((prev) => !prev)}
                  className={`h-[34px] inline-flex items-center gap-1 px-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                    showArchived
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-200'
                      : 'bg-white dark:bg-[#13161D] border-[#E5E3DC] dark:border-white/[0.08] text-[#646873] dark:text-[#9499A6]'
                  }`}
                >
                  <ArchiveRestore className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-mono text-[11px] tabular-nums">
                    {showArchived ? 'Active' : archivedHistoryOrders.length}
                  </span>
                </button>
              )}
            </div>
          </div>

          {showArchived && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-amber-800 dark:text-amber-200">
                Viewing {archivedHistoryOrders.length} archived order(s) (hidden from active History, still counted in Analytics)
              </span>
              {archivedHistoryOrders.length > 0 && (
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={handleRestoreAllArchived}
                  className="font-bold text-amber-800 dark:text-amber-300 underline underline-offset-2 cursor-pointer"
                >
                  Restore all
                </button>
              )}
            </div>
          )}

          {filteredHistory.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center space-y-3">
              <ClipboardList className="w-7 h-7 text-[#B8B4A8] dark:text-white/20 mx-auto" />
              <p className="text-sm text-[#646873] dark:text-[#9499A6]">
                {loadingMoreHistory
                  ? 'Loading order history...'
                  : showArchived
                    ? 'No archived orders found.'
                    : historyDateFilter || historyStatusFilter !== 'all' || searchQuery.trim()
                      ? 'No history orders match your filters.'
                      : 'No paid or cancelled orders yet.'}
              </p>
              {historyHasMore && !loadingMoreHistory && (
                <button
                  type="button"
                  onClick={() => void fetchNextHistoryBatch()}
                  className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/50 rounded-xl transition-colors cursor-pointer"
                >
                  Load older orders
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {dateGroupedHistory.map((group) => (
                <section key={group.dateKey} className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                      {group.heading}
                    </h3>
                    <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tabular-nums text-[#646873] dark:text-[#9499A6]">
                      <span>{group.paidCount} paid</span>
                      {group.cancelledCount > 0 && (
                        <span>· {group.cancelledCount} cancelled</span>
                      )}
                      <span className="text-[#141720] dark:text-[#F5F3EE] font-bold">
                        · {formatCurrency(group.paidRevenue, restaurant.currency)}
                      </span>
                    </div>
                  </div>

                  {/* Mobile Receipt Cards */}
                  <div className="md:hidden space-y-2.5">
                    {group.orders.map((order) => {
                      const confirming = confirmDeleteId === order.id;
                      const isDeleting = deletingId === order.id;
                      return (
                        <article
                          key={order.id}
                          className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3.5 space-y-2"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                <span className="px-2 py-0.5 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] shrink-0 whitespace-nowrap">
                                  {order.tableCode}
                                </span>
                                {isOnlineDeliveryOrder(order) && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 font-sans text-[10px] font-bold uppercase shrink-0 whitespace-nowrap">
                                    <Bike className="w-2.5 h-2.5 shrink-0" />
                                    <span>Delivery</span>
                                  </span>
                                )}
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 whitespace-nowrap ${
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
                                <span>
                                  {order.status === 'paid' && isOnlineDeliveryOrder(order)
                                    ? 'Delivered'
                                    : getStatusLabel(order.status)}
                                </span>
                              </span>
                            </div>

                            <div className="space-y-0.5">
                              <div className="flex items-baseline gap-x-1.5 gap-y-0.5 flex-wrap">
                                <span className="font-mono text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] tabular-nums whitespace-nowrap">
                                  {order.orderNumber}
                                </span>
                                <span className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E] tabular-nums whitespace-nowrap">
                                  · {formatClockTime(order)}
                                </span>
                              </div>
                              {(order.guestLabel || order.riderName) && (
                                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                  {order.guestLabel && (
                                    <span className="font-medium break-words">
                                      {order.guestLabel}
                                    </span>
                                  )}
                                  {order.guestLabel && order.riderName && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  {order.riderName && (
                                    <span className="text-indigo-600 dark:text-indigo-400 font-medium whitespace-nowrap">
                                      Rider: {order.riderName}
                                    </span>
                                  )}
                                </p>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
                            {order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
                          </p>
                          {(() => {
                            const delivery = parseDeliveryNote(order.note);
                            if (!delivery) return null;
                            return (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                                {delivery.phone && (
                                  <a
                                    href={`tel:${delivery.phone}`}
                                    className="inline-flex items-center gap-1 font-mono font-semibold text-sky-700 dark:text-sky-400"
                                  >
                                    <Phone className="w-3 h-3 shrink-0" />
                                    <span>{delivery.phone}</span>
                                  </a>
                                )}
                                {delivery.mapsUrl && (
                                  <a
                                    href={delivery.mapsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400"
                                  >
                                    <MapPin className="w-3 h-3 shrink-0" />
                                    <span>Map</span>
                                  </a>
                                )}
                                {delivery.address && (
                                  <span className="w-full text-[#646873] dark:text-[#9499A6] break-words">
                                    {delivery.address}
                                  </span>
                                )}
                              </div>
                            );
                          })()}

                          {confirming ? (
                            <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2">
                              <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                                Permanent delete also removes this order from Analytics. Hide instead to keep reports?
                              </p>
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="h-8 px-2.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-lg cursor-pointer"
                                >
                                  {t.cancel}
                                </button>
                                {!showArchived && (
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => handleArchiveSingleOrder(order.id)}
                                    className="h-8 px-2.5 text-xs font-semibold text-[#0B0D11] bg-amber-500 rounded-lg cursor-pointer"
                                  >
                                    Hide Only
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => handleDeleteHistoryOrder(order.id)}
                                  className="h-8 px-2.5 text-xs font-semibold text-white bg-rose-600 rounded-lg disabled:opacity-50 cursor-pointer"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-2">
                              <div>
                                <span className="text-[11px] text-[#7C808B] dark:text-[#7A808E] mr-1.5">{t.totalLabel}</span>
                                <span className="font-mono text-sm font-bold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                  {formatCurrency(order.totalAmount, order.currency)}
                                </span>
                                {(() => {
                                  const { discountTotal, hasDiscount } = getOrderDiscountSummary(order);
                                  return hasDiscount ? (
                                    <span className="block font-mono text-[10px] font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                                      Promo -{formatCurrency(discountTotal, order.currency)}
                                    </span>
                                  ) : null;
                                })()}
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPrintSheetState({ open: true, order, tab: 'preview' })
                                  }
                                  className="h-8 inline-flex items-center gap-1 px-2.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5 shrink-0" />
                                  <span>Print</span>
                                </button>
                                {showArchived ? (
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreSingleOrder(order.id)}
                                    className="h-8 inline-flex items-center gap-1 px-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <ArchiveRestore className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    title="Archive from History (keeps Analytics)"
                                    onClick={() => handleArchiveSingleOrder(order.id)}
                                    className="h-8 inline-flex items-center gap-1 px-2 text-xs font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Archive className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(order.id)}
                                  aria-label={t.deleteItem}
                                  className="h-8 inline-flex items-center gap-1 px-2 text-xs font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
                            <th className="py-2.5 px-4">{t.tableLabel}</th>
                            <th className="py-2.5 px-4">Items</th>
                            <th className="py-2.5 px-4">Time</th>
                            <th className="py-2.5 px-4">Status</th>
                            <th className="py-2.5 px-4 text-right">{t.totalLabel}</th>
                            <th className="py-2.5 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFECE6] dark:divide-white/[0.06] text-sm">
                          {group.orders.map((order) => {
                            const confirming = confirmDeleteId === order.id;
                            const isDeleting = deletingId === order.id;
                            return (
                              <tr key={order.id} className="hover:bg-[#F5F4F0]/60 dark:hover:bg-[#1B1F29]/40 transition-colors">
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <div className="flex items-center gap-1.5">
                                    <p className="font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                                      {order.tableCode}
                                    </p>
                                    {isOnlineDeliveryOrder(order) && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold uppercase">
                                        <Bike className="w-2.5 h-2.5 shrink-0" />
                                        <span>Delivery</span>
                                      </span>
                                    )}
                                  </div>
                                  <p className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E]">
                                    {order.orderNumber}
                                  </p>
                                </td>
                                <td className="py-3 px-4 min-w-[200px]">
                                  <p className="text-xs font-medium text-[#141720] dark:text-[#F5F3EE]">
                                    {order.items
                                      .map((item) => `${item.quantity}× ${item.name}`)
                                      .join(', ')}
                                  </p>
                                  {(order.guestLabel || order.riderName) && (
                                    <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
                                      {[
                                        order.guestLabel,
                                        order.riderName ? `Rider: ${order.riderName}` : '',
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>
                                  )}
                                  {(() => {
                                    const delivery = parseDeliveryNote(order.note);
                                    if (!delivery) return null;
                                    return (
                                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-[11px]">
                                        {delivery.phone && (
                                          <a
                                            href={`tel:${delivery.phone}`}
                                            className="inline-flex items-center gap-1 font-mono font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                                          >
                                            <Phone className="w-3 h-3 shrink-0" />
                                            <span>{delivery.phone}</span>
                                          </a>
                                        )}
                                        {delivery.mapsUrl && (
                                          <a
                                            href={delivery.mapsUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                                          >
                                            <MapPin className="w-3 h-3 shrink-0" />
                                            <span>Map</span>
                                          </a>
                                        )}
                                        {delivery.address && (
                                          <span className="w-full text-[#646873] dark:text-[#9499A6] break-words">
                                            {delivery.address}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })()}
                                </td>
                                <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#646873] dark:text-[#9499A6] whitespace-nowrap">
                                  {formatClockTime(order)}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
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
                                    <span>
                                      {order.status === 'paid' && isOnlineDeliveryOrder(order)
                                        ? 'Delivered'
                                        : getStatusLabel(order.status)}
                                    </span>
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                                  <span>{formatCurrency(order.totalAmount, order.currency)}</span>
                                  {(() => {
                                    const { discountTotal, hasDiscount } = getOrderDiscountSummary(order);
                                    return hasDiscount ? (
                                      <span className="block text-[10px] font-medium text-rose-600 dark:text-rose-400">
                                        -{formatCurrency(discountTotal, order.currency)} promo
                                      </span>
                                    ) : null;
                                  })()}
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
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
                                      {!showArchived && (
                                        <button
                                          type="button"
                                          disabled={isDeleting}
                                          onClick={() => handleArchiveSingleOrder(order.id)}
                                          className="px-2.5 py-1 text-xs font-semibold text-[#0B0D11] bg-amber-500 rounded-lg cursor-pointer"
                                        >
                                          Hide Only
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() => handleDeleteHistoryOrder(order.id)}
                                        className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 rounded-lg disabled:opacity-50 cursor-pointer"
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center justify-end gap-1">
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
                                      {showArchived ? (
                                        <button
                                          type="button"
                                          title="Restore to active History"
                                          onClick={() => handleRestoreSingleOrder(order.id)}
                                          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                                        >
                                          <ArchiveRestore className="w-3.5 h-3.5" />
                                          <span>Restore</span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          title="Archive from History (keeps Analytics)"
                                          onClick={() => handleArchiveSingleOrder(order.id)}
                                          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                                        >
                                          <Archive className="w-3.5 h-3.5" />
                                          <span>Hide</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(order.id)}
                                        aria-label={t.deleteItem}
                                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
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
                </section>
              ))}

              {/* Scroll Sentinel & Explicit Load More Control */}
              <div
                ref={historySentinelRef}
                className="pt-2 pb-4 flex flex-col items-center justify-center gap-2 text-center"
              >
                <p className="font-mono text-[11px] text-[#7C808B] dark:text-[#9499A6] tabular-nums">
                  Showing {displayedHistory.length} of {filteredHistory.length} loaded
                  {historyHasMore ? ' · More older orders available' : ' · End of history'}
                </p>
                {hasMoreVisibleOrRemote && (
                  <button
                    type="button"
                    disabled={loadingMoreHistory}
                    onClick={handleLoadMoreHistory}
                    className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/50 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {loadingMoreHistory ? 'Loading older orders...' : 'Load older orders'}
                  </button>
                )}
              </div>
            </div>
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

      {/* Manage / Clean Up History Bottom Sheet */}
      <BottomSheet
        open={clearMenuMode !== 'closed'}
        onClose={() => {
          if (!clearingAll) setClearMenuMode('closed');
        }}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel="Manage Order History"
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
              Manage History
            </h3>
            <p className="text-xs text-[#646873] dark:text-[#9499A6] mt-0.5">
              Archive keeps Analytics 100% intact
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => {
              if (!clearingAll) setClearMenuMode('closed');
            }}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 pb-safe space-y-3 overflow-y-auto">
          {clearMenuMode === 'options' ? (
            <>
              <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
                Archiving hides orders from the History tab to keep your list tidy, while retaining every order in your Analytics reports.
              </p>

              <div className="space-y-2 pt-1">
                {!showArchived && activeHistoryOrders.length > 0 && (
                  <>
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={handleArchiveVisibleHistory}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Archive className="w-4 h-4 shrink-0" />
                      <span>Archive All Visible ({activeHistoryOrders.length})</span>
                    </button>
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={handleArchiveOlderThan30Days}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <span>Archive Older than 30 Days</span>
                    </button>
                  </>
                )}

                {archivedHistoryOrders.length > 0 && (
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={() => {
                      if (showArchived) {
                        void handleRestoreAllArchived();
                      } else {
                        setShowArchived(true);
                        setClearMenuMode('closed');
                      }
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <ArchiveRestore className="w-4 h-4 shrink-0" />
                    <span>
                      {showArchived
                        ? `Restore All Archived (${archivedHistoryOrders.length})`
                        : `View Archived Orders (${archivedHistoryOrders.length})`}
                    </span>
                  </button>
                )}

                {(showArchived ? archivedHistoryOrders.length > 0 : activeHistoryOrders.length > 0) && (
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={() => setClearMenuMode('confirm_delete')}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/25 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Delete Permanently...</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 space-y-1">
                <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
                  Permanently delete {(showArchived ? archivedHistoryOrders : activeHistoryOrders).length} orders?
                </p>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] leading-relaxed">
                  This action cannot be undone and will remove these orders from Analytics revenue as well.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={() => setClearMenuMode('options')}
                  className="min-h-[44px] px-4 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={handleClearAllHistoryPermanently}
                  className="min-h-[44px] px-4 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  {clearingAll ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Dispatch / Assign Rider Bottom Sheet */}
      <BottomSheet
        open={dispatchOrder !== null}
        onClose={() => {
          if (!dispatchSaving) setDispatchOrder(null);
        }}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel="Dispatch Delivery Order"
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] flex items-center gap-2">
              <Bike className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>
                {dispatchOrder?.status === 'served' ? 'Assign / Change Rider' : 'Dispatch Order'}
              </span>
            </h3>
            {dispatchOrder && (
              <p className="text-xs text-[#646873] dark:text-[#9499A6] font-mono mt-0.5 truncate">
                {dispatchOrder.tableCode} · {dispatchOrder.orderNumber}
                {dispatchOrder.guestLabel ? ` · ${dispatchOrder.guestLabel}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => {
              if (!dispatchSaving) setDispatchOrder(null);
            }}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirmDispatch} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            {savedRiders.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
                  Saved Riders (tap to select)
                </p>
                <div className="space-y-1.5">
                  {savedRiders.map((rider) => {
                    const isSelected =
                      riderNameInput.trim().toLowerCase() === rider.name.trim().toLowerCase() &&
                      riderPhoneInput.trim() === rider.phone.trim();
                    return (
                      <div
                        key={rider.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                          isSelected
                            ? 'bg-indigo-500/12 border-indigo-500/50'
                            : 'bg-[#F5F4F0] dark:bg-[#1B1F29] border-[#E5E3DC] dark:border-white/[0.08]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRiderNameInput(rider.name);
                            setRiderPhoneInput(rider.phone);
                            setSaveRiderChecked(false);
                          }}
                          className="flex-1 min-w-0 text-left flex items-center gap-2.5 cursor-pointer"
                        >
                          <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                            <Bike className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                              {rider.name}
                            </p>
                            {rider.phone && (
                              <p className="font-mono text-xs text-[#646873] dark:text-[#9499A6] truncate">
                                {rider.phone}
                              </p>
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${rider.name}`}
                          disabled={deletingRiderId === rider.id}
                          onClick={() => void handleDeleteSavedRider(rider.id)}
                          className="w-8 h-8 rounded-lg text-[#7C808B] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span>Rider Contact (shown to customer as Call Rider)</span>
              </p>

              <div>
                <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                  Rider Name <span className="font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.RIDER_NAME_MAX}
                  value={riderNameInput}
                  onChange={(e) => {
                    setRiderNameInput(e.target.value);
                    setSaveRiderChecked(true);
                  }}
                  placeholder="e.g. Ko Aung"
                  className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                  Rider Phone <span className="font-normal">(Optional)</span>
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={BLUEPRINT_LIMITS.RIDER_PHONE_MAX}
                  value={riderPhoneInput}
                  onChange={(e) => {
                    setRiderPhoneInput(e.target.value);
                    setSaveRiderChecked(true);
                  }}
                  placeholder="09xxxxxxxxx"
                  className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm font-mono bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              {riderNameInput.trim().length > 0 && (
                <label className="flex items-center gap-2.5 text-xs text-[#4A4E59] dark:text-[#C8CCD6] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={saveRiderChecked}
                    onChange={(e) => setSaveRiderChecked(e.target.checked)}
                    className="w-4 h-4 rounded accent-indigo-600 shrink-0"
                  />
                  <span>Save rider for future orders</span>
                </label>
              )}
            </div>

            {dispatchError && (
              <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl p-3">
                {dispatchError}
              </p>
            )}
          </div>

          <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] grid grid-cols-2 gap-2.5 shrink-0">
            <button
              type="button"
              disabled={dispatchSaving}
              onClick={() => setDispatchOrder(null)}
              className="min-h-[44px] px-4 text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-xl cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={dispatchSaving}
              className="min-h-[44px] px-4 text-xs sm:text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Bike className="w-4 h-4 shrink-0" />
              <span>
                {dispatchSaving
                  ? 'Saving...'
                  : dispatchOrder?.status === 'served'
                    ? 'Save Rider'
                    : 'Dispatch Order'}
              </span>
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
