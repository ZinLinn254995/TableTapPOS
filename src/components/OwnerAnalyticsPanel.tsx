import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Calendar,
  Check,
  Crown,
  Download,
  Lock,
  Receipt,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import {
  formatCurrency,
  getExpenseCategoryLabel,
  getOrderDiscountSummary,
  type CurrencyCode,
  type DiningTable,
  type Expense,
  type ExpenseCategory,
  type MenuItem,
  type Order,
  type PlanKey,
  type Restaurant,
  type ServiceRequest,
} from '../types';
import { fetchOwnerAnalyticsOrders } from '../services/firestoreService';

export type AnalyticsTimeframe = 'today' | '7d' | '30d' | 'all';

interface OwnerAnalyticsPanelProps {
  restaurant: Restaurant;
  orders: Order[];
  serviceRequests: ServiceRequest[];
  menuItems: MenuItem[];
  tables: DiningTable[];
  expenses?: Expense[];
  onOpenExpenses?: () => void;
  effectivePlanKey: PlanKey;
  allowFullAnalytics?: boolean;
  proPlanName: string;
  onOpenUpgrade: (reason?: string) => void;
}

const DAY_MS = 86_400_000;

function getTimestampMillis(
  ts: { toMillis?: () => number } | null | undefined,
  fallbackMs: number
): number {
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return fallbackMs;
}

function getLocalDayStartMs(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function formatDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatMonthKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

function formatCompactAmount(val: number, currency: CurrencyCode): string {
  if (!Number.isFinite(val) || val === 0) {
    return currency === 'MMK' ? '0' : formatCurrency(0, currency);
  }
  if (Math.abs(val) >= 1_000_000) {
    const m = (val / 1_000_000).toFixed(1).replace(/\.0$/, '');
    return currency === 'MMK' ? `${m}M` : currency === 'THB' ? `฿${m}M` : `$${m}M`;
  }
  if (Math.abs(val) >= 1_000) {
    const k = (val / 1_000).toFixed(1).replace(/\.0$/, '');
    return currency === 'MMK' ? `${k}k` : currency === 'THB' ? `฿${k}k` : `$${k}k`;
  }
  return currency === 'MMK' ? String(Math.round(val)) : formatCurrency(val, currency);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

interface ChartBucket {
  key: string;
  axisLabel: string;
  fullLabel: string;
  revenue: number;
  ordersCount: number;
}

export function OwnerAnalyticsPanel({
  restaurant,
  orders,
  serviceRequests,
  menuItems,
  tables,
  expenses = [],
  onOpenExpenses,
  effectivePlanKey,
  allowFullAnalytics,
  proPlanName,
  onOpenUpgrade,
}: OwnerAnalyticsPanelProps) {
  const hasFullAnalytics = allowFullAnalytics ?? effectivePlanKey === 'pro';
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('today');
  const [chartMetric, setChartMetric] = useState<'revenue' | 'orders'>('revenue');
  const [dishSortBy, setDishSortBy] = useState<'revenue' | 'qty'>('revenue');
  const [selectedBucketKey, setSelectedBucketKey] = useState<string | null>(null);
  const [csvExported, setCsvExported] = useState(false);
  const [remoteOrders, setRemoteOrders] = useState<Order[]>([]);
  const [remoteCalls, setRemoteCalls] = useState<ServiceRequest[]>([]);
  const [syncingRange, setSyncingRange] = useState(false);

  // Enforce Option B: downgrade immediately resets timeframe to Today
  useEffect(() => {
    if (!hasFullAnalytics && timeframe !== 'today') {
      setTimeframe('today');
    }
  }, [hasFullAnalytics, timeframe]);

  // Reset selected bucket & remote cache whenever shop changes
  useEffect(() => {
    setRemoteOrders([]);
    setRemoteCalls([]);
  }, [restaurant.id]);

  // Reset selected bucket whenever timeframe, shop, or metric switches
  useEffect(() => {
    setSelectedBucketKey(null);
  }, [timeframe, restaurant.id, chartMetric]);

  const activeTimeframe: AnalyticsTimeframe = hasFullAnalytics ? timeframe : 'today';

  const nowMs = useMemo(() => Date.now(), [orders, serviceRequests, activeTimeframe, restaurant.id]);
  const todayStartMs = useMemo(() => getLocalDayStartMs(nowMs), [nowMs]);

  const windowBounds = useMemo(() => {
    if (activeTimeframe === 'today') {
      return {
        startMs: todayStartMs,
        prevStartMs: todayStartMs - DAY_MS,
        prevEndMs: todayStartMs,
        comparisonLabel: 'vs yesterday',
      };
    }
    if (activeTimeframe === '7d') {
      const startMs = todayStartMs - 6 * DAY_MS;
      return {
        startMs,
        prevStartMs: startMs - 7 * DAY_MS,
        prevEndMs: startMs,
        comparisonLabel: 'vs prev 7d',
      };
    }
    if (activeTimeframe === '30d') {
      const startMs = todayStartMs - 29 * DAY_MS;
      return {
        startMs,
        prevStartMs: startMs - 30 * DAY_MS,
        prevEndMs: startMs,
        comparisonLabel: 'vs prev 30d',
      };
    }
    return {
      startMs: null as number | null,
      prevStartMs: null as number | null,
      prevEndMs: null as number | null,
      comparisonLabel: 'all recorded history',
    };
  }, [activeTimeframe, todayStartMs]);

  // On-demand range fetch for multi-day views (decoupled from History UI pagination & archive)
  useEffect(() => {
    if (!hasFullAnalytics || activeTimeframe === 'today') {
      setSyncingRange(false);
      return;
    }
    let cancelled = false;
    const fetchSinceMs = windowBounds.prevStartMs ?? windowBounds.startMs;
    setSyncingRange(true);
    void fetchOwnerAnalyticsOrders(restaurant.id, fetchSinceMs)
      .then((res) => {
        if (cancelled) return;
        setRemoteOrders(res.foodOrders);
        setRemoteCalls(res.serviceRequests);
      })
      .catch((err) => {
        console.warn('Analytics on-demand range fetch fallback to live orders:', err);
      })
      .finally(() => {
        if (!cancelled) setSyncingRange(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasFullAnalytics, activeTimeframe, restaurant.id, windowBounds.prevStartMs, windowBounds.startMs]);

  const mergedOrders = useMemo(() => {
    if (!hasFullAnalytics || activeTimeframe === 'today' || remoteOrders.length === 0) {
      return orders;
    }
    const byId = new Map<string, Order>();
    for (const o of remoteOrders) byId.set(o.id, o);
    // Live orders always win so instant updates reflect immediately
    for (const o of orders) byId.set(o.id, o);
    return Array.from(byId.values());
  }, [hasFullAnalytics, activeTimeframe, remoteOrders, orders]);

  const mergedServiceRequests = useMemo(() => {
    if (!hasFullAnalytics || activeTimeframe === 'today' || remoteCalls.length === 0) {
      return serviceRequests;
    }
    const byId = new Map<string, ServiceRequest>();
    for (const c of remoteCalls) byId.set(c.id, c);
    for (const c of serviceRequests) byId.set(c.id, c);
    return Array.from(byId.values());
  }, [hasFullAnalytics, activeTimeframe, remoteCalls, serviceRequests]);

  const filteredOrders = useMemo(() => {
    if (windowBounds.startMs === null) return mergedOrders;
    const cutoff = windowBounds.startMs;
    return mergedOrders.filter((o) => getTimestampMillis(o.createdAt, nowMs) >= cutoff);
  }, [mergedOrders, windowBounds.startMs, nowMs]);

  const previousOrders = useMemo(() => {
    if (windowBounds.prevStartMs === null || windowBounds.prevEndMs === null) return [];
    const start = windowBounds.prevStartMs;
    const end = windowBounds.prevEndMs;
    return mergedOrders.filter((o) => {
      const ms = getTimestampMillis(o.createdAt, nowMs);
      return ms >= start && ms < end;
    });
  }, [mergedOrders, windowBounds.prevStartMs, windowBounds.prevEndMs, nowMs]);

  const filteredCalls = useMemo(() => {
    if (windowBounds.startMs === null) return mergedServiceRequests;
    const cutoff = windowBounds.startMs;
    return mergedServiceRequests.filter((c) => getTimestampMillis(c.createdAt, nowMs) >= cutoff);
  }, [mergedServiceRequests, windowBounds.startMs, nowMs]);

  const filteredExpenses = useMemo(() => {
    if (windowBounds.startMs === null) return expenses;
    const minKey = formatDateKey(new Date(windowBounds.startMs));
    return expenses.filter((e) => e.expenseDate >= minKey);
  }, [expenses, windowBounds.startMs]);

  const previousExpenses = useMemo(() => {
    if (windowBounds.prevStartMs === null || windowBounds.prevEndMs === null) return [];
    const startKey = formatDateKey(new Date(windowBounds.prevStartMs));
    const endKey = formatDateKey(new Date(windowBounds.prevEndMs));
    return expenses.filter((e) => e.expenseDate >= startKey && e.expenseDate < endKey);
  }, [expenses, windowBounds.prevStartMs, windowBounds.prevEndMs]);

  const expenseBreakdown = useMemo(() => {
    const agg = new Map<ExpenseCategory, { category: ExpenseCategory; label: string; total: number; count: number }>();
    let grandTotal = 0;
    for (const exp of filteredExpenses) {
      grandTotal += exp.amount;
      const existing = agg.get(exp.category);
      if (existing) {
        existing.total += exp.amount;
        existing.count += 1;
      } else {
        agg.set(exp.category, {
          category: exp.category,
          label: getExpenseCategoryLabel(exp.category),
          total: exp.amount,
          count: 1,
        });
      }
    }
    const items = Array.from(agg.values())
      .sort((a, b) => b.total - a.total)
      .map((item) => ({
        ...item,
        sharePct: grandTotal > 0 ? Math.round((item.total / grandTotal) * 100) : 0,
      }));
    return { items, grandTotal };
  }, [filteredExpenses]);

  const kpis = useMemo(() => {
    let paidRevenue = 0;
    let paidDiscountGiven = 0;
    let paidCount = 0;
    let paidItemsQty = 0;
    let openBillsAmount = 0;
    let openCount = 0;
    let cancelledCount = 0;

    for (const o of filteredOrders) {
      if (o.status === 'paid') {
        paidRevenue += o.totalAmount;
        paidDiscountGiven += getOrderDiscountSummary(o).discountTotal;
        paidCount += 1;
        for (const item of o.items) {
          paidItemsQty += item.quantity;
        }
      } else if (o.status === 'cancelled') {
        cancelledCount += 1;
      } else {
        openCount += 1;
        openBillsAmount += o.totalAmount;
      }
    }
    paidDiscountGiven = Math.round(paidDiscountGiven * 100) / 100;

    let prevPaidRevenue = 0;
    let prevPaidCount = 0;
    for (const o of previousOrders) {
      if (o.status === 'paid') {
        prevPaidRevenue += o.totalAmount;
        prevPaidCount += 1;
      }
    }

    const avgOrderValue = paidCount > 0 ? Math.round(paidRevenue / paidCount) : 0;
    const prevAvgOrderValue = prevPaidCount > 0 ? Math.round(prevPaidRevenue / prevPaidCount) : 0;

    const resolvedCalls = filteredCalls.filter((c) => c.status === 'completed').length;
    const pendingCalls = filteredCalls.length - resolvedCalls;

    const totalExpenses = expenseBreakdown.grandTotal;
    const prevTotalExpenses = previousExpenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = paidRevenue - totalExpenses;
    const prevNetProfit = prevPaidRevenue - prevTotalExpenses;
    const profitMarginPct = paidRevenue > 0 ? Math.round((netProfit / paidRevenue) * 100) : null;

    return {
      paidRevenue,
      paidDiscountGiven,
      paidCount,
      paidItemsQty,
      openBillsAmount,
      openCount,
      cancelledCount,
      avgOrderValue,
      totalExpenses,
      expenseCount: filteredExpenses.length,
      netProfit,
      profitMarginPct,
      expensesDeltaPct: getDeltaPct(totalExpenses, prevTotalExpenses),
      profitDeltaPct: prevNetProfit > 0 ? getDeltaPct(netProfit, prevNetProfit) : null,
      revenueDeltaPct: getDeltaPct(paidRevenue, prevPaidRevenue),
      ordersDeltaPct: getDeltaPct(paidCount, prevPaidCount),
      aovDeltaPct: getDeltaPct(avgOrderValue, prevAvgOrderValue),
      totalCalls: filteredCalls.length,
      resolvedCalls,
      pendingCalls,
    };
  }, [filteredOrders, previousOrders, filteredCalls, expenseBreakdown.grandTotal, filteredExpenses.length, previousExpenses]);

  const chartBuckets = useMemo<ChartBucket[]>(() => {
    if (activeTimeframe === 'today') {
      const buckets: ChartBucket[] = Array.from({ length: 24 }, (_, hour) => {
        const hh = String(hour).padStart(2, '0');
        const nextHh = String((hour + 1) % 24).padStart(2, '0');
        return {
          key: `h-${hour}`,
          axisLabel: hour === 0 || hour === 6 || hour === 12 || hour === 18 || hour === 23 ? `${hh}:00` : '',
          fullLabel: `${hh}:00 – ${nextHh}:00`,
          revenue: 0,
          ordersCount: 0,
        };
      });

      for (const o of filteredOrders) {
        if (o.status === 'cancelled') continue;
        const ms = getTimestampMillis(o.createdAt, nowMs);
        const hr = new Date(ms).getHours();
        const b = buckets[hr];
        if (!b) continue;
        b.ordersCount += 1;
        if (o.status === 'paid') {
          b.revenue += o.totalAmount;
        }
      }
      return buckets;
    }

    if (activeTimeframe === '7d' || activeTimeframe === '30d') {
      const numDays = activeTimeframe === '7d' ? 7 : 30;
      const startMs = todayStartMs - (numDays - 1) * DAY_MS;
      const bucketMap = new Map<string, ChartBucket>();
      const buckets: ChartBucket[] = [];

      for (let i = 0; i < numDays; i++) {
        const d = new Date(startMs + i * DAY_MS);
        const key = formatDateKey(d);
        const showAxis =
          numDays === 7 ||
          i === 0 ||
          i === numDays - 1 ||
          i % 6 === 0;
        const axisLabel = showAxis
          ? numDays === 7
            ? d.toLocaleDateString('en-US', { weekday: 'short' })
            : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : '';
        const bucket: ChartBucket = {
          key,
          axisLabel,
          fullLabel: d.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }),
          revenue: 0,
          ordersCount: 0,
        };
        bucketMap.set(key, bucket);
        buckets.push(bucket);
      }

      for (const o of filteredOrders) {
        if (o.status === 'cancelled') continue;
        const ms = getTimestampMillis(o.createdAt, nowMs);
        const b = bucketMap.get(formatDateKey(new Date(ms)));
        if (!b) continue;
        b.ordersCount += 1;
        if (o.status === 'paid') {
          b.revenue += o.totalAmount;
        }
      }
      return buckets;
    }

    // All Time: group by day if span <= 45 days, else by month
    const validOrders = filteredOrders.filter((o) => o.status !== 'cancelled');
    if (validOrders.length === 0) {
      const startMs = todayStartMs - 6 * DAY_MS;
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startMs + i * DAY_MS);
        return {
          key: formatDateKey(d),
          axisLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          fullLabel: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
          revenue: 0,
          ordersCount: 0,
        };
      });
    }

    let minMs = todayStartMs;
    for (const o of validOrders) {
      const ms = getTimestampMillis(o.createdAt, nowMs);
      if (ms < minMs) minMs = ms;
    }
    const minDayMs = getLocalDayStartMs(minMs);
    const spanDays = Math.max(7, Math.round((todayStartMs - minDayMs) / DAY_MS) + 1);

    if (spanDays <= 45) {
      const effectiveStart = todayStartMs - (spanDays - 1) * DAY_MS;
      const bucketMap = new Map<string, ChartBucket>();
      const buckets: ChartBucket[] = [];
      const stride = spanDays <= 10 ? 1 : Math.ceil(spanDays / 6);

      for (let i = 0; i < spanDays; i++) {
        const d = new Date(effectiveStart + i * DAY_MS);
        const key = formatDateKey(d);
        const showAxis = i === 0 || i === spanDays - 1 || i % stride === 0;
        const bucket: ChartBucket = {
          key,
          axisLabel: showAxis
            ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            : '',
          fullLabel: d.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }),
          revenue: 0,
          ordersCount: 0,
        };
        bucketMap.set(key, bucket);
        buckets.push(bucket);
      }

      for (const o of validOrders) {
        const ms = getTimestampMillis(o.createdAt, nowMs);
        const b = bucketMap.get(formatDateKey(new Date(ms)));
        if (!b) continue;
        b.ordersCount += 1;
        if (o.status === 'paid') {
          b.revenue += o.totalAmount;
        }
      }
      return buckets;
    }

    // Monthly buckets
    const minDate = new Date(minDayMs);
    const endDate = new Date(todayStartMs);
    const buckets: ChartBucket[] = [];
    const bucketMap = new Map<string, ChartBucket>();
    const cursor = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    const endCursor = new Date(endDate.getFullYear(), endDate.getMonth(), 1);

    while (cursor <= endCursor) {
      const key = formatMonthKey(cursor);
      const bucket: ChartBucket = {
        key,
        axisLabel: cursor.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        fullLabel: cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        revenue: 0,
        ordersCount: 0,
      };
      buckets.push(bucket);
      bucketMap.set(key, bucket);
      cursor.setMonth(cursor.getMonth() + 1);
    }

    for (const o of validOrders) {
      const ms = getTimestampMillis(o.createdAt, nowMs);
      const b = bucketMap.get(formatMonthKey(new Date(ms)));
      if (!b) continue;
      b.ordersCount += 1;
      if (o.status === 'paid') {
        b.revenue += o.totalAmount;
      }
    }
    return buckets;
  }, [activeTimeframe, filteredOrders, nowMs, todayStartMs]);

  const peakBucket = useMemo(() => {
    if (chartBuckets.length === 0) return null;
    let best = chartBuckets[0];
    for (const b of chartBuckets) {
      const bVal = chartMetric === 'revenue' ? b.revenue : b.ordersCount;
      const bestVal = chartMetric === 'revenue' ? best.revenue : best.ordersCount;
      if (bVal > bestVal) best = b;
    }
    const val = chartMetric === 'revenue' ? best.revenue : best.ordersCount;
    return val > 0 ? best : null;
  }, [chartBuckets, chartMetric]);

  const activeInspectedBucket = useMemo(() => {
    if (!selectedBucketKey) return null;
    return chartBuckets.find((b) => b.key === selectedBucketKey) || null;
  }, [chartBuckets, selectedBucketKey]);

  const { topDishes, categoryMix, zeroOrderActiveDishes } = useMemo(() => {
    const menuById = new Map<string, MenuItem>();
    const menuByName = new Map<string, MenuItem>();
    for (const item of menuItems) {
      menuById.set(item.id, item);
      menuByName.set(item.name.trim().toLowerCase(), item);
    }

    const dishAgg = new Map<
      string,
      { key: string; name: string; category: string; qty: number; revenue: number; menuId?: string }
    >();
    const categoryAgg = new Map<string, { category: string; qty: number; revenue: number }>();
    const orderedMenuIds = new Set<string>();
    const orderedNames = new Set<string>();

    for (const order of filteredOrders) {
      if (order.status === 'cancelled') continue;
      for (const line of order.items) {
        const matched =
          (line.itemId ? menuById.get(line.itemId) : undefined) ||
          menuByName.get(line.name.trim().toLowerCase());
        if (matched) orderedMenuIds.add(matched.id);
        orderedNames.add(line.name.trim().toLowerCase());

        const category = matched?.category || 'Other / Uncategorized';
        const aggKey = matched ? `id:${matched.id}` : `name:${line.name.trim().toLowerCase()}`;
        const lineRevenue = line.price * line.quantity;

        const existingDish = dishAgg.get(aggKey);
        if (existingDish) {
          existingDish.qty += line.quantity;
          existingDish.revenue += lineRevenue;
        } else {
          dishAgg.set(aggKey, {
            key: aggKey,
            name: matched?.name || line.name,
            category,
            qty: line.quantity,
            revenue: lineRevenue,
            menuId: matched?.id,
          });
        }

        const existingCat = categoryAgg.get(category);
        if (existingCat) {
          existingCat.qty += line.quantity;
          existingCat.revenue += lineRevenue;
        } else {
          categoryAgg.set(category, {
            category,
            qty: line.quantity,
            revenue: lineRevenue,
          });
        }
      }
    }

    const sortedDishes = Array.from(dishAgg.values())
      .sort((a, b) =>
        dishSortBy === 'revenue'
          ? b.revenue - a.revenue || b.qty - a.qty
          : b.qty - a.qty || b.revenue - a.revenue
      )
      .slice(0, 8);

    const totalCategoryRevenue = Array.from(categoryAgg.values()).reduce(
      (sum, c) => sum + c.revenue,
      0
    );
    const sortedCategories = Array.from(categoryAgg.values())
      .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty)
      .map((c) => ({
        ...c,
        sharePct:
          totalCategoryRevenue > 0 ? Math.round((c.revenue / totalCategoryRevenue) * 100) : 0,
      }));

    const zeroOrderActive = menuItems.filter(
      (item) =>
        item.isAvailable &&
        !orderedMenuIds.has(item.id) &&
        !orderedNames.has(item.name.trim().toLowerCase())
    );

    return {
      topDishes: sortedDishes,
      categoryMix: sortedCategories,
      zeroOrderActiveDishes: zeroOrderActive,
    };
  }, [filteredOrders, menuItems, dishSortBy]);

  const tableStats = useMemo(() => {
    const tableByCode = new Map<string, DiningTable>();
    for (const tbl of tables) {
      tableByCode.set(tbl.code.trim().toUpperCase(), tbl);
    }

    const agg = new Map<
      string,
      {
        code: string;
        label: string;
        zone: string;
        paidRevenue: number;
        openRevenue: number;
        orderCount: number;
        paidCount: number;
        callCount: number;
      }
    >();

    const ensureEntry = (rawCode: string) => {
      const code = (rawCode || 'WALK-IN').trim();
      const upper = code.toUpperCase();
      let entry = agg.get(upper);
      if (!entry) {
        const matched = tableByCode.get(upper);
        entry = {
          code: matched?.code || code,
          label: matched?.label || code,
          zone: matched?.zone || '',
          paidRevenue: 0,
          openRevenue: 0,
          orderCount: 0,
          paidCount: 0,
          callCount: 0,
        };
        agg.set(upper, entry);
      }
      return entry;
    };

    for (const order of filteredOrders) {
      if (order.status === 'cancelled') continue;
      const entry = ensureEntry(order.tableCode);
      entry.orderCount += 1;
      if (order.status === 'paid') {
        entry.paidRevenue += order.totalAmount;
        entry.paidCount += 1;
      } else {
        entry.openRevenue += order.totalAmount;
      }
    }

    for (const call of filteredCalls) {
      const entry = ensureEntry(call.tableCode);
      entry.callCount += 1;
    }

    return Array.from(agg.values()).sort(
      (a, b) =>
        b.paidRevenue - a.paidRevenue ||
        b.openRevenue - a.openRevenue ||
        b.orderCount - a.orderCount ||
        b.callCount - a.callCount
    );
  }, [filteredOrders, filteredCalls, tables]);

  function handleSelectTimeframe(next: AnalyticsTimeframe) {
    if (next !== 'today' && !hasFullAnalytics) {
      onOpenUpgrade(
        `Upgrade to ${proPlanName} to unlock 7-day, 30-day, and all-time revenue trends plus CSV accounting exports.`
      );
      return;
    }
    setTimeframe(next);
  }

  function handleExportCsv() {
    if (!hasFullAnalytics) {
      onOpenUpgrade(
        `Upgrade to ${proPlanName} to export filtered order and revenue reports as CSV.`
      );
      return;
    }
    if (filteredOrders.length === 0) return;

    const header = [
      'Date',
      'Time',
      'Order Number',
      'Table',
      'Guest',
      'Status',
      'Items',
      'Items Count',
      'Original Amount',
      'Promo Discount',
      'Total Amount',
      'Currency',
    ];

    const rows = [...filteredOrders]
      .sort(
        (a, b) =>
          getTimestampMillis(b.createdAt, nowMs) - getTimestampMillis(a.createdAt, nowMs)
      )
      .map((order) => {
        const dt = new Date(getTimestampMillis(order.createdAt, nowMs));
        const itemsSummary = order.items
          .map((item) => `${item.quantity}x ${item.name}`)
          .join('; ');
        const itemsCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
        const { originalSubtotal, discountTotal } = getOrderDiscountSummary(order);
        return [
          formatDateKey(dt),
          dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
          order.orderNumber,
          order.tableCode,
          order.guestLabel || 'Guest',
          order.status,
          itemsSummary,
          itemsCount,
          originalSubtotal,
          discountTotal,
          order.totalAmount,
          order.currency,
        ]
          .map(escapeCsvCell)
          .join(',');
      });

    const expenseRows = [...filteredExpenses]
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))
      .map((exp) =>
        [
          exp.expenseDate,
          '',
          `EXP-${exp.id.slice(-4).toUpperCase()}`,
          getExpenseCategoryLabel(exp.category),
          exp.note || '',
          'expense',
          exp.title,
          1,
          exp.amount,
          0,
          -exp.amount,
          exp.currency,
        ]
          .map(escapeCsvCell)
          .join(',')
      );

    const csvContent =
      '\uFEFF' + [header.map(escapeCsvCell).join(','), ...rows, ...expenseRows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug = restaurant.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'restaurant';
    link.href = url;
    link.download = `${safeSlug}-analytics-${activeTimeframe}-${formatDateKey(new Date(nowMs))}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setCsvExported(true);
    window.setTimeout(() => setCsvExported(false), 2000);
  }

  // SVG chart dimensions & max scale
  const chartMaxVal = useMemo(() => {
    const rawMax = chartBuckets.reduce((max, b) => {
      const val = chartMetric === 'revenue' ? b.revenue : b.ordersCount;
      return val > max ? val : max;
    }, 0);
    if (rawMax <= 0) return chartMetric === 'revenue' ? 10_000 : 5;
    if (chartMetric === 'orders') {
      return Math.max(4, Math.ceil(rawMax * 1.15));
    }
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
    return Math.ceil((rawMax * 1.1) / (magnitude / 2)) * (magnitude / 2);
  }, [chartBuckets, chartMetric]);

  const svgWidth = 720;
  const svgHeight = 200;
  const plotLeft = 56;
  const plotRight = 12;
  const plotTop = 14;
  const plotBottom = 26;
  const plotWidth = svgWidth - plotLeft - plotRight;
  const plotHeight = svgHeight - plotTop - plotBottom;

  const maxDishValue =
    topDishes.length > 0
      ? dishSortBy === 'revenue'
        ? Math.max(...topDishes.map((d) => d.revenue), 1)
        : Math.max(...topDishes.map((d) => d.qty), 1)
      : 1;

  const timeframeTabs: Array<{ id: AnalyticsTimeframe; label: string; proOnly: boolean }> = [
    { id: 'today', label: 'Today', proOnly: false },
    { id: '7d', label: '7 Days', proOnly: true },
    { id: '30d', label: '30 Days', proOnly: true },
    { id: 'all', label: 'All Time', proOnly: true },
  ];

  function renderDeltaBadge(deltaPct: number | null) {
    if (deltaPct === null) {
      return (
        <span className="text-[11px] font-medium text-[#7C808B] dark:text-[#9499A6]">
          {windowBounds.comparisonLabel}
        </span>
      );
    }
    if (deltaPct === 0) {
      return (
        <span className="text-[11px] font-mono font-medium tabular-nums text-[#7C808B] dark:text-[#9499A6]">
          0% {windowBounds.comparisonLabel}
        </span>
      );
    }
    const positive = deltaPct > 0;
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold tabular-nums ${
          positive
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-rose-600 dark:text-rose-400'
        }`}
      >
        {positive ? (
          <ArrowUpRight className="w-3 h-3 shrink-0" />
        ) : (
          <ArrowDownRight className="w-3 h-3 shrink-0" />
        )}
        <span>
          {positive ? '+' : ''}
          {deltaPct}% {windowBounds.comparisonLabel}
        </span>
      </span>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE] leading-[1.6] truncate">
              Sales & Table Analytics
            </h1>
          </div>
          <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-[2] mt-1 truncate">
            {restaurant.name} · {restaurant.currency} ·{' '}
            {syncingRange
              ? 'Syncing historical ledger...'
              : activeTimeframe === 'today'
                ? 'Live today telemetry'
                : 'Synced ledger (includes archived history)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Timeframe Filter */}
          <div
            role="tablist"
            aria-label="Analytics timeframe"
            className="inline-flex items-center p-1 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl"
          >
            {timeframeTabs.map((tab) => {
              const active = activeTimeframe === tab.id;
              const locked = tab.proOnly && !hasFullAnalytics;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectTimeframe(tab.id)}
                  className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                      : locked
                        ? 'text-[#7C808B] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                        : 'text-[#4A4E59] dark:text-[#C8CCD6] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29]'
                  }`}
                >
                  {locked && <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Export CSV Button */}
          <button
            type="button"
            disabled={hasFullAnalytics && filteredOrders.length === 0}
            onClick={handleExportCsv}
            className={`min-h-[44px] px-3.5 py-2 inline-flex items-center gap-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              csvExported
                ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                : 'bg-white dark:bg-[#13161D] border-[#E5E3DC] dark:border-white/[0.08] text-[#141720] dark:text-[#F5F3EE] hover:border-amber-500/50'
            }`}
          >
            {!hasFullAnalytics ? (
              <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            ) : csvExported ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Download className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{csvExported ? 'CSV Exported' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[#646873] dark:text-[#9499A6]">
            <span className="text-xs font-semibold">Paid Revenue</span>
            <TrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <p className="font-mono text-lg sm:text-2xl font-extrabold tracking-tight tabular-nums text-[#141720] dark:text-[#F5F3EE] truncate">
            {formatCurrency(kpis.paidRevenue, restaurant.currency)}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 pt-0.5">
            {kpis.openBillsAmount > 0 ? (
              <span className="text-[11px] font-mono font-medium tabular-nums text-amber-700 dark:text-amber-300">
                Open: {formatCurrency(kpis.openBillsAmount, restaurant.currency)}
              </span>
            ) : (
              renderDeltaBadge(kpis.revenueDeltaPct)
            )}
            {kpis.paidDiscountGiven > 0 && (
              <span className="text-[11px] font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                Promo: -{formatCurrency(kpis.paidDiscountGiven, restaurant.currency)}
              </span>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[#646873] dark:text-[#9499A6]">
            <span className="text-xs font-semibold">Paid Orders</span>
            <Receipt className="w-4 h-4 text-[#646873] dark:text-[#9499A6] shrink-0" />
          </div>
          <p className="font-mono text-lg sm:text-2xl font-extrabold tracking-tight tabular-nums text-[#141720] dark:text-[#F5F3EE]">
            {kpis.paidCount.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#646873] dark:text-[#9499A6] truncate">
            {kpis.openCount} open · {kpis.cancelledCount} cancelled
          </p>
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[#646873] dark:text-[#9499A6]">
            <span className="text-xs font-semibold">Avg Ticket</span>
            <UtensilsCrossed className="w-4 h-4 text-[#646873] dark:text-[#9499A6] shrink-0" />
          </div>
          <p className="font-mono text-lg sm:text-2xl font-extrabold tracking-tight tabular-nums text-[#141720] dark:text-[#F5F3EE] truncate">
            {formatCurrency(kpis.avgOrderValue, restaurant.currency)}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#646873] dark:text-[#9499A6] truncate">
            {kpis.paidItemsQty.toLocaleString('en-US')} paid items sold
          </p>
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[#646873] dark:text-[#9499A6]">
            <span className="text-xs font-semibold">Service Calls</span>
            <Bell className="w-4 h-4 text-[#646873] dark:text-[#9499A6] shrink-0" />
          </div>
          <p className="font-mono text-lg sm:text-2xl font-extrabold tracking-tight tabular-nums text-[#141720] dark:text-[#F5F3EE]">
            {kpis.totalCalls.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#646873] dark:text-[#9499A6] truncate">
            {kpis.resolvedCalls} resolved · {kpis.pendingCalls} active
          </p>
        </div>
      </div>

      {/* Profit & Expenses Overview Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[#646873] dark:text-[#9499A6]">
            <span className="text-xs font-semibold">Total Expenses</span>
            <Wallet className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          </div>
          <p className="font-mono text-lg sm:text-xl font-extrabold tracking-tight tabular-nums text-rose-600 dark:text-rose-400 truncate">
            -{formatCurrency(kpis.totalExpenses, restaurant.currency)}
          </p>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono tabular-nums text-[#646873] dark:text-[#9499A6]">
              {kpis.expenseCount} {kpis.expenseCount === 1 ? 'entry' : 'entries'}
            </span>
            {onOpenExpenses && (
              <button
                type="button"
                onClick={onOpenExpenses}
                className="font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
              >
                Manage Expenses
              </button>
            )}
          </div>
        </div>

        <div
          className={`rounded-2xl p-4 space-y-1.5 border ${
            kpis.netProfit >= 0
              ? 'bg-emerald-500/[0.06] border-emerald-500/30 dark:border-emerald-400/25'
              : 'bg-rose-500/[0.06] border-rose-500/30 dark:border-rose-400/25'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[#646873] dark:text-[#9499A6]">
            <span className="text-xs font-semibold text-[#141720] dark:text-[#F5F3EE]">
              Net Profit (Paid − Expenses)
            </span>
            <TrendingUp
              className={`w-4 h-4 shrink-0 ${
                kpis.netProfit >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            />
          </div>
          <p
            className={`font-mono text-lg sm:text-xl font-extrabold tracking-tight tabular-nums truncate ${
              kpis.netProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {formatCurrency(kpis.netProfit, restaurant.currency)}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#646873] dark:text-[#9499A6] truncate">
            {kpis.profitMarginPct !== null
              ? `Profit Margin: ${kpis.profitMarginPct}%`
              : 'Record paid sales to calculate margin'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#646873] dark:text-[#9499A6]">
              Top Expense Categories
            </span>
          </div>
          {expenseBreakdown.items.length === 0 ? (
            <p className="text-[11px] text-[#7C808B] dark:text-[#9499A6] pt-1">
              No expenses recorded in this period.
            </p>
          ) : (
            <div className="space-y-1.5">
              {expenseBreakdown.items.slice(0, 3).map((cat) => (
                <div key={cat.category} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                      {cat.label}
                    </span>
                    <span className="font-mono tabular-nums text-[#646873] dark:text-[#9499A6] shrink-0">
                      {formatCurrency(cat.total, restaurant.currency)} ({cat.sharePct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-rose-500/80 dark:bg-rose-400"
                      style={{ width: `${Math.max(4, cat.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Free Plan Option B Upgrade Notice */}
      {!hasFullAnalytics && (
        <div className="bg-white dark:bg-[#13161D] border border-amber-500/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                Today&apos;s Live Snapshot · Free Plan
              </p>
              <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed mt-0.5">
                Upgrade to {proPlanName} to unlock 7-day, 30-day &amp; all-time revenue history and one-click CSV exports.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenUpgrade(
                `Upgrade to ${proPlanName} to unlock 7-day, 30-day, and all-time analytics plus CSV accounting exports.`
              )
            }
            className="min-h-[40px] px-4 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span>Upgrade to {proPlanName}</span>
          </button>
        </div>
      )}

      {/* Revenue / Orders Trend Chart */}
      <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h2 className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE]">
                {activeTimeframe === 'today'
                  ? 'Hourly Performance (Today)'
                  : activeTimeframe === '7d'
                    ? 'Daily Trend (Last 7 Days)'
                    : activeTimeframe === '30d'
                      ? 'Daily Trend (Last 30 Days)'
                      : 'Historical Trend (All Time)'}
              </h2>
            </div>
            <p className="text-xs font-mono tabular-nums text-[#646873] dark:text-[#9499A6] mt-1 truncate">
              {activeInspectedBucket ? (
                <>
                  <span className="font-semibold text-[#141720] dark:text-[#F5F3EE]">
                    {activeInspectedBucket.fullLabel}
                  </span>
                  {' · '}
                  {formatCurrency(activeInspectedBucket.revenue, restaurant.currency)}
                  {' · '}
                  {activeInspectedBucket.ordersCount}{' '}
                  {activeInspectedBucket.ordersCount === 1 ? 'order' : 'orders'}
                </>
              ) : peakBucket ? (
                <>
                  Peak: {peakBucket.fullLabel} ·{' '}
                  {formatCurrency(peakBucket.revenue, restaurant.currency)} ·{' '}
                  {peakBucket.ordersCount} {peakBucket.ordersCount === 1 ? 'order' : 'orders'}
                </>
              ) : (
                'Tap or hover any bar to inspect interval figures'
              )}
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartMetric('revenue')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                chartMetric === 'revenue'
                  ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                  : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              Paid Revenue
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('orders')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                chartMetric === 'orders'
                  ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                  : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              Orders
            </button>
          </div>
        </div>

        <div className="w-full">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-label="Sales and orders trend bar chart"
            className="w-full h-44 sm:h-52 overflow-visible select-none"
          >
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((ratio) => {
              const y = plotTop + plotHeight * (1 - ratio);
              const tickVal = Math.round(chartMaxVal * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={plotLeft}
                    x2={svgWidth - plotRight}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeDasharray={ratio === 0 ? undefined : '3 4'}
                    className={
                      ratio === 0
                        ? 'text-[#E5E3DC] dark:text-white/[0.12]'
                        : 'text-[#ECEAE3] dark:text-white/[0.06]'
                    }
                    strokeWidth={1}
                  />
                  <text
                    x={plotLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-[#7C808B] dark:fill-[#9499A6] text-[10px] font-mono"
                  >
                    {chartMetric === 'revenue'
                      ? formatCompactAmount(tickVal, restaurant.currency)
                      : tickVal}
                  </text>
                </g>
              );
            })}

            {/* Bars */}
            {chartBuckets.map((bucket, idx) => {
              const count = chartBuckets.length;
              const slotW = plotWidth / Math.max(count, 1);
              const barGap = count > 20 ? 4 : count > 10 ? 8 : 16;
              const barW = Math.max(6, Math.min(38, slotW - barGap));
              const x = plotLeft + idx * slotW + (slotW - barW) / 2;
              const value = chartMetric === 'revenue' ? bucket.revenue : bucket.ordersCount;
              const rawBarH = chartMaxVal > 0 ? (value / chartMaxVal) * plotHeight : 0;
              const barH = value > 0 ? Math.max(4, rawBarH) : 0;
              const y = plotTop + plotHeight - barH;
              const isSelected = activeInspectedBucket?.key === bucket.key;
              const isPeak = !activeInspectedBucket && peakBucket?.key === bucket.key;

              return (
                <g
                  key={bucket.key}
                  onMouseEnter={() => setSelectedBucketKey(bucket.key)}
                  onClick={() =>
                    setSelectedBucketKey((prev) => (prev === bucket.key ? null : bucket.key))
                  }
                  className="cursor-pointer"
                >
                  {/* Full-height invisible tap/hover hit target */}
                  <rect
                    x={plotLeft + idx * slotW}
                    y={plotTop}
                    width={slotW}
                    height={plotHeight + plotBottom}
                    fill="transparent"
                  />
                  {isSelected && (
                    <rect
                      x={plotLeft + idx * slotW + 1}
                      y={plotTop}
                      width={Math.max(4, slotW - 2)}
                      height={plotHeight}
                      rx={4}
                      className="fill-amber-500/8 dark:fill-amber-400/10"
                    />
                  )}
                  {barH > 0 ? (
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={Math.min(4, barW / 2)}
                      className={
                        isSelected
                          ? 'fill-amber-500 dark:fill-amber-400'
                          : isPeak
                            ? 'fill-amber-500/90 dark:fill-amber-400/90'
                            : 'fill-[#141720]/75 dark:fill-amber-400/55 hover:fill-amber-500 dark:hover:fill-amber-400 transition-colors'
                      }
                    />
                  ) : (
                    <rect
                      x={x}
                      y={plotTop + plotHeight - 2}
                      width={barW}
                      height={2}
                      rx={1}
                      className={
                        isSelected
                          ? 'fill-amber-500 dark:fill-amber-400'
                          : 'fill-[#E5E3DC] dark:fill-white/[0.1]'
                      }
                    />
                  )}
                  {bucket.axisLabel && (
                    <text
                      x={plotLeft + idx * slotW + slotW / 2}
                      y={svgHeight - 6}
                      textAnchor="middle"
                      className="fill-[#7C808B] dark:fill-[#9499A6] text-[10px] font-mono"
                    >
                      {bucket.axisLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Top Selling Dishes & Category Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Top Dishes (7 cols) */}
        <section className="lg:col-span-7 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE]">
                  Top Selling Dishes
                </h2>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
                  Across paid &amp; active orders in this timeframe
                </p>
              </div>
              <div className="inline-flex items-center p-1 bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl">
                <button
                  type="button"
                  onClick={() => setDishSortBy('revenue')}
                  className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    dishSortBy === 'revenue'
                      ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                      : 'text-[#646873] dark:text-[#9499A6]'
                  }`}
                >
                  By Revenue
                </button>
                <button
                  type="button"
                  onClick={() => setDishSortBy('qty')}
                  className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    dishSortBy === 'qty'
                      ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                      : 'text-[#646873] dark:text-[#9499A6]'
                  }`}
                >
                  By Qty
                </button>
              </div>
            </div>

            {topDishes.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#7C808B] dark:text-[#9499A6]">
                No dish orders recorded in this period yet.
              </div>
            ) : (
              <div className="space-y-3">
                {topDishes.map((dish, idx) => {
                  const metricVal = dishSortBy === 'revenue' ? dish.revenue : dish.qty;
                  const pct = Math.max(4, Math.round((metricVal / maxDishValue) * 100));
                  return (
                    <div key={dish.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] font-bold tabular-nums text-[#7C808B] dark:text-[#9499A6] w-5 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                            {dish.name}
                          </span>
                          <span className="hidden sm:inline text-[11px] text-[#7C808B] dark:text-[#9499A6] truncate">
                            · {dish.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                          <span className="text-[11px] text-[#646873] dark:text-[#9499A6]">
                            {dish.qty}×
                          </span>
                          <span className="font-bold text-[#141720] dark:text-[#F5F3EE]">
                            {formatCurrency(dish.revenue, restaurant.currency)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#F5F4F0] dark:bg-[#1B1F29] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500 dark:bg-amber-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {zeroOrderActiveDishes.length > 0 && (
            <p className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] text-[11px] text-[#646873] dark:text-[#9499A6] leading-relaxed">
              No orders in range:{' '}
              <span className="font-medium text-[#4A4E59] dark:text-[#C8CCD6]">
                {zeroOrderActiveDishes
                  .slice(0, 3)
                  .map((d) => d.name)
                  .join(', ')}
                {zeroOrderActiveDishes.length > 3
                  ? ` +${zeroOrderActiveDishes.length - 3} more`
                  : ''}
              </span>
            </p>
          )}
        </section>

        {/* Category Revenue Mix (5 cols) */}
        <section className="lg:col-span-5 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE]">
              Category Breakdown
            </h2>
            <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
              Revenue share across menu categories
            </p>
          </div>

          {categoryMix.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#7C808B] dark:text-[#9499A6]">
              Category insights appear once orders come in.
            </div>
          ) : (
            <div className="space-y-3">
              {categoryMix.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                      {cat.category}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                      <span className="text-[11px] text-[#646873] dark:text-[#9499A6]">
                        {cat.sharePct}%
                      </span>
                      <span className="font-bold text-[#141720] dark:text-[#F5F3EE]">
                        {formatCurrency(cat.revenue, restaurant.currency)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F5F4F0] dark:bg-[#1B1F29] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#141720] dark:bg-amber-400 transition-all"
                      style={{ width: `${Math.max(4, cat.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Table Performance Leaderboard */}
      <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE]">
              Table Performance
            </h2>
            <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
              Revenue, order volume, and staff calls by table
            </p>
          </div>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-[#646873] dark:text-[#9499A6]">
            {tableStats.length} active {tableStats.length === 1 ? 'table' : 'tables'}
          </span>
        </div>

        {tableStats.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[#7C808B] dark:text-[#9499A6]">
            No table orders or service calls recorded in this timeframe yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE6] dark:border-white/[0.06] text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
                  <th className="py-2.5 pl-4 sm:pl-5 pr-3 whitespace-nowrap">Table</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Orders</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Calls</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap hidden sm:table-cell">
                    Avg Ticket
                  </th>
                  <th className="py-2.5 pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap">
                    Paid Revenue
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] dark:divide-white/[0.06] text-xs">
                {tableStats.map((tbl) => {
                  const avgTicket =
                    tbl.paidCount > 0 ? Math.round(tbl.paidRevenue / tbl.paidCount) : 0;
                  return (
                    <tr
                      key={tbl.code}
                      className="hover:bg-[#FAF9F6] dark:hover:bg-[#1B1F29]/50 transition-colors"
                    >
                      <td className="py-3 pl-4 sm:pl-5 pr-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                            {tbl.code}
                          </span>
                          {(tbl.label !== tbl.code || tbl.zone) && (
                            <span className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                              {tbl.label !== tbl.code ? tbl.label : ''}
                              {tbl.label !== tbl.code && tbl.zone ? ' · ' : ''}
                              {tbl.zone}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                        {tbl.orderCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#646873] dark:text-[#9499A6] whitespace-nowrap">
                        {tbl.callCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#646873] dark:text-[#9499A6] whitespace-nowrap hidden sm:table-cell">
                        {avgTicket > 0 ? formatCurrency(avgTicket, restaurant.currency) : '—'}
                      </td>
                      <td className="py-3 pl-3 pr-4 sm:pr-5 text-right font-mono font-bold tabular-nums text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                        <span>{formatCurrency(tbl.paidRevenue, restaurant.currency)}</span>
                        {tbl.openRevenue > 0 && (
                          <span className="block text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            +{formatCurrency(tbl.openRevenue, restaurant.currency)} open
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Daily Summary Ledger (Multi-day unlocked timeframes) */}
      {hasFullAnalytics && activeTimeframe !== 'today' && (
        <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE]">
                Daily Revenue Rollup
              </h2>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
                Day-by-day summary across {activeTimeframe === '7d' ? 'the last 7 days' : activeTimeframe === '30d' ? 'the last 30 days' : 'all recorded days'}
              </p>
            </div>
          </div>

          {(() => {
            const byDay = new Map<
              string,
              {
                dateKey: string;
                label: string;
                paidCount: number;
                cancelledCount: number;
                revenue: number;
                expenses: number;
              }
            >();
            for (const o of filteredOrders) {
              const dt = new Date(getTimestampMillis(o.createdAt, nowMs));
              const dateKey = formatDateKey(dt);
              let row = byDay.get(dateKey);
              if (!row) {
                row = {
                  dateKey,
                  label: dt.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  }),
                  paidCount: 0,
                  cancelledCount: 0,
                  revenue: 0,
                  expenses: 0,
                };
                byDay.set(dateKey, row);
              }
              if (o.status === 'paid') {
                row.paidCount += 1;
                row.revenue += o.totalAmount;
              } else if (o.status === 'cancelled') {
                row.cancelledCount += 1;
              }
            }
            for (const exp of filteredExpenses) {
              const dateKey = exp.expenseDate;
              let row = byDay.get(dateKey);
              if (!row) {
                const [y, m, d] = dateKey.split('-').map(Number);
                const dt = new Date(y, (m || 1) - 1, d || 1);
                row = {
                  dateKey,
                  label: dt.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  }),
                  paidCount: 0,
                  cancelledCount: 0,
                  revenue: 0,
                  expenses: 0,
                };
                byDay.set(dateKey, row);
              }
              row.expenses += exp.amount;
            }
            const rows = Array.from(byDay.values()).sort((a, b) =>
              b.dateKey.localeCompare(a.dateKey)
            );
            if (rows.length === 0) {
              return (
                <div className="px-4 py-8 text-center text-xs text-[#7C808B] dark:text-[#9499A6]">
                  No daily entries recorded in this period yet.
                </div>
              );
            }
            return (
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-white dark:bg-[#13161D]">
                    <tr className="border-b border-[#EFECE6] dark:border-white/[0.06] text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
                      <th className="py-2.5 pl-4 sm:pl-5 pr-3 whitespace-nowrap">Date</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Paid Orders</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap hidden sm:table-cell">
                        Revenue
                      </th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        Expenses
                      </th>
                      <th className="py-2.5 pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap">
                        Net Profit
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] dark:divide-white/[0.06] text-xs">
                    {rows.map((row) => {
                      const net = row.revenue - row.expenses;
                      return (
                        <tr
                          key={row.dateKey}
                          className="hover:bg-[#FAF9F6] dark:hover:bg-[#1B1F29]/50 transition-colors"
                        >
                          <td className="py-2.5 pl-4 sm:pl-5 pr-3 font-medium text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                            {row.label}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                            {row.paidCount}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#646873] dark:text-[#9499A6] whitespace-nowrap hidden sm:table-cell">
                            {formatCurrency(row.revenue, restaurant.currency)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap">
                            {row.expenses > 0
                              ? `-${formatCurrency(row.expenses, restaurant.currency)}`
                              : '—'}
                          </td>
                          <td
                            className={`py-2.5 pl-3 pr-4 sm:pr-5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                              net >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {formatCurrency(net, restaurant.currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </section>
      )}
    </div>
  );
}
