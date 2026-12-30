import { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Bell,
  Bike,
  CalendarClock,
  CheckCircle2,
  Clock,
  Crown,
  Image as ImageIcon,
  Layers,
  Link2,
  Moon,
  Palette,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Trash2,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import {
  CURRENT_POLICY_VERSION,
  formatCurrency,
  MENU_DESIGNS,
  type ActivityBucket,
  type AdminPlatformTotals,
  type AdminUserMetrics,
  type AdminUserSummary,
  type CurrencyCode,
  type MenuDesignId,
} from '../types';
import { BottomSheet } from './BottomSheet';

export function formatRelativeTime(ms: number | null | undefined, nowMs: number = Date.now()): string {
  if (!ms || ms <= 0) return 'No activity';
  const diff = Math.max(0, nowMs - ms);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return new Date(ms).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatCurrencyMap(map: Partial<Record<CurrencyCode, number>>): string {
  const entries = (Object.entries(map) as Array<[CurrencyCode, number]>).filter(
    ([, v]) => typeof v === 'number' && v > 0
  );
  if (entries.length === 0) return '0 Ks';
  return entries.map(([currency, amount]) => formatCurrency(amount, currency)).join(' · ');
}

function getDesignLabel(designId: MenuDesignId | null): string {
  if (!designId) return '—';
  return MENU_DESIGNS.find((d) => d.id === designId)?.name || designId;
}

export function ActivityStatusBadge({
  bucket,
  lastActiveMs,
  compact = false,
}: {
  bucket: ActivityBucket;
  lastActiveMs: number;
  compact?: boolean;
}) {
  const cfg: Record<
    ActivityBucket,
    { label: string; dot: string; text: string; bg: string }
  > = {
    online: {
      label: 'Online',
      dot: 'bg-emerald-500 animate-pulse',
      text: 'text-emerald-700 dark:text-emerald-300',
      bg: 'bg-emerald-500/12 border-emerald-500/30',
    },
    today: {
      label: 'Today',
      dot: 'bg-emerald-500',
      text: 'text-emerald-700 dark:text-emerald-300',
      bg: 'bg-emerald-500/10 border-emerald-500/25',
    },
    week: {
      label: '7d',
      dot: 'bg-amber-500',
      text: 'text-amber-700 dark:text-amber-300',
      bg: 'bg-amber-500/12 border-amber-500/30',
    },
    month: {
      label: '30d',
      dot: 'bg-sky-500',
      text: 'text-sky-700 dark:text-sky-300',
      bg: 'bg-sky-500/12 border-sky-500/30',
    },
    inactive: {
      label: 'Inactive',
      dot: 'bg-rose-500',
      text: 'text-rose-700 dark:text-rose-300',
      bg: 'bg-rose-500/12 border-rose-500/30',
    },
    unknown: {
      label: 'No data',
      dot: 'bg-[#9499A6]',
      text: 'text-[#646873] dark:text-[#9499A6]',
      bg: 'bg-[#ECEAE3] dark:bg-[#1B1F29] border-[#E5E3DC] dark:border-white/[0.08]',
    },
  };

  const c = cfg[bucket];
  return (
    <span
      title={lastActiveMs ? new Date(lastActiveMs).toLocaleString() : 'No recorded activity'}
      className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded border font-mono text-[10px] font-bold leading-none whitespace-nowrap ${c.bg} ${c.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.dot}`} />
      <span>{compact ? formatRelativeTime(lastActiveMs) : c.label}</span>
    </span>
  );
}

interface AdminKpiGridProps {
  totalUsers: number;
  proUsers: number;
  freeUsers: number;
  suspendedUsers: number;
  totalShopsFallback: number;
  proPlanName: string;
  totals: AdminPlatformTotals | null;
  metricsLoading: boolean;
}

export function AdminKpiGrid({
  totalUsers,
  proUsers,
  freeUsers,
  suspendedUsers,
  totalShopsFallback,
  proPlanName,
  totals,
  metricsLoading,
}: AdminKpiGridProps) {
  const active24h = totals ? totals.usersOnline + totals.usersActiveToday : null;
  const totalMenuImages = totals
    ? totals.galleryImagesCount + totals.rootGalleryImagesCount
    : null;
  const loadingDash = metricsLoading && !totals;

  return (
    <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
      {/* 1. Users & Active */}
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3 sm:p-3.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
          <span>Users</span>
          <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
        </div>
        <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums mt-1">
          {totalUsers}
        </p>
        <p className="text-[10px] font-medium text-[#646873] dark:text-[#9499A6] mt-0.5 truncate">
          {active24h !== null ? (
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              {active24h} active 24h
            </span>
          ) : (
            <span>
              {proUsers} {proPlanName} · {freeUsers} Free
            </span>
          )}
          {suspendedUsers > 0 && (
            <span className="text-rose-600 dark:text-rose-400"> · {suspendedUsers} susp.</span>
          )}
        </p>
      </div>

      {/* 2. Shops */}
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3 sm:p-3.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
          <span>Shops</span>
          <Store className="w-3.5 h-3.5 text-amber-500 shrink-0" />
        </div>
        <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums mt-1">
          {totals ? totals.shopsTotal : totalShopsFallback}
        </p>
        <p className="text-[10px] font-medium text-[#646873] dark:text-[#9499A6] mt-0.5 truncate">
          {totals
            ? `${totals.shopsOpen} open · ${totals.shopsPaused} paused`
            : `${proUsers} Pro · ${freeUsers} Free`}
        </p>
      </div>

      {/* 3. Menu Items */}
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3 sm:p-3.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
          <span>Menu Items</span>
          <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        </div>
        <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums mt-1">
          {loadingDash ? '…' : totals ? totals.menuTotal : '—'}
        </p>
        <p className="text-[10px] font-medium text-[#646873] dark:text-[#9499A6] mt-0.5 truncate">
          {totals
            ? `${totals.menuAvailable} live · ${totals.menuSoldOut} out`
            : 'Counting dishes'}
        </p>
      </div>

      {/* 4. Order Links */}
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3 sm:p-3.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
          <span>Order Links</span>
          <Link2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
        </div>
        <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums mt-1">
          {loadingDash ? '…' : totals ? totals.linksTotal : '—'}
        </p>
        <p className="text-[10px] font-medium text-[#646873] dark:text-[#9499A6] mt-0.5 truncate">
          {totals
            ? `${totals.linksActive} active · ${totals.linksExpired} exp.`
            : 'Online links'}
        </p>
      </div>

      {/* 5. Tables */}
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3 sm:p-3.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
          <span>Tables</span>
          <QrCode className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
        </div>
        <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums mt-1">
          {loadingDash ? '…' : totals ? totals.tablesTotal : '—'}
        </p>
        <p className="text-[10px] font-medium text-[#646873] dark:text-[#9499A6] mt-0.5 truncate">
          {totals
            ? `${totals.tablesActive} active · ${totals.totalSeats} seats`
            : 'QR dining tables'}
        </p>
      </div>

      {/* 6. Menu Images */}
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3 sm:p-3.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
          <span>Menu Images</span>
          <ImageIcon className="w-3.5 h-3.5 text-rose-500 shrink-0" />
        </div>
        <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums mt-1">
          {loadingDash ? '…' : totals ? totals.menuWithImage : '—'}
        </p>
        <p className="text-[10px] font-medium text-[#646873] dark:text-[#9499A6] mt-0.5 truncate">
          {totals
            ? `${totalMenuImages} uploads · ${totals.menuMissingImage} missing`
            : 'Dish & gallery photos'}
        </p>
      </div>
    </section>
  );
}

interface AdminOverviewTabProps {
  users: AdminUserSummary[];
  totals: AdminPlatformTotals | null;
  metricsLoading: boolean;
  onSelectUser: (u: AdminUserSummary) => void;
  onViewMenu?: (u: AdminUserSummary, shopId?: string) => void;
  onFilterUsersBy: (filter: {
    userFilter?: 'all' | 'pro' | 'free' | 'admins' | 'suspended';
    activityFilter?: ActivityBucket | 'all' | 'active_24h' | 'active_7d';
    setupFilter?: 'all' | 'no_shop' | 'no_menu' | 'no_table_or_link' | 'complete';
  }) => void;
}

export function AdminOverviewTab({
  users,
  totals,
  metricsLoading,
  onSelectUser,
  onViewMenu,
  onFilterUsersBy,
}: AdminOverviewTabProps) {
  const [shopSearch, setShopSearch] = useState('');
  const [shopStatusFilter, setShopStatusFilter] = useState<'all' | 'open' | 'paused'>('all');

  const userById = useMemo(() => {
    const map = new Map<string, AdminUserSummary>();
    for (const u of users) map.set(u.uid, u);
    return map;
  }, [users]);

  const filteredShops = useMemo(() => {
    if (!totals) return [];
    const q = shopSearch.trim().toLowerCase();
    return totals.allShops.filter((s) => {
      if (shopStatusFilter === 'open' && !s.isActive) return false;
      if (shopStatusFilter === 'paused' && s.isActive) return false;
      if (!q) return true;
      const owner = userById.get(s.ownerId);
      return (
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.cuisine.toLowerCase().includes(q) ||
        (owner?.displayName.toLowerCase().includes(q) ?? false) ||
        (owner?.email.toLowerCase().includes(q) ?? false)
      );
    });
  }, [totals, shopSearch, shopStatusFilter, userById]);

  if (metricsLoading && !totals) {
    return (
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-10 flex items-center justify-center gap-2.5 text-sm text-[#646873] dark:text-[#9499A6]">
        <div className="w-4 h-4 rounded-full border-2 border-[#D8D4CA] dark:border-white/15 border-t-amber-500 animate-spin" />
        <span>Aggregating shops, menus, links, tables, images &amp; orders...</span>
      </div>
    );
  }

  if (!totals) {
    return (
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-8 text-center text-sm text-[#646873] dark:text-[#9499A6]">
        No platform metrics loaded yet. Tap Refresh to load stats.
      </div>
    );
  }

  const activityRows: Array<{
    id: ActivityBucket | 'active_24h';
    label: string;
    count: number;
    barClass: string;
    filter: ActivityBucket | 'active_24h';
  }> = [
    {
      id: 'online',
      label: 'Online Now (<15m)',
      count: totals.usersOnline,
      barClass: 'bg-emerald-500',
      filter: 'online',
    },
    {
      id: 'today',
      label: 'Active Today (<24h)',
      count: totals.usersActiveToday,
      barClass: 'bg-emerald-400',
      filter: 'today',
    },
    {
      id: 'week',
      label: 'Active Last 7 Days',
      count: totals.usersActive7d,
      barClass: 'bg-amber-500',
      filter: 'week',
    },
    {
      id: 'month',
      label: 'Active Last 30 Days',
      count: totals.usersActive30d,
      barClass: 'bg-sky-500',
      filter: 'month',
    },
    {
      id: 'inactive',
      label: 'Inactive (>30 Days)',
      count: totals.usersInactive,
      barClass: 'bg-rose-500',
      filter: 'inactive',
    },
    {
      id: 'unknown',
      label: 'No Recorded Activity',
      count: totals.usersUnknownActivity,
      barClass: 'bg-[#9499A6]',
      filter: 'unknown',
    },
  ];

  const totalForBar = Math.max(1, totals.usersTotal);
  const totalUploads = totals.galleryImagesCount + totals.rootGalleryImagesCount;

  return (
    <section className="space-y-4 pb-8">
      {totals.warnings.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1">
          <p className="text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Some metrics are awaiting updated Firestore rules deployment</span>
          </p>
          <ul className="text-[11px] text-amber-800/90 dark:text-amber-200/90 list-disc pl-5 space-y-0.5">
            {totals.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Row 1: User Activity + Setup Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* User Activity Breakdown */}
        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-500" />
              <span>User Activity Status</span>
            </h3>
            <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {totals.usersOnline + totals.usersActiveToday} / {totals.usersTotal} active 24h
            </span>
          </div>

          <div className="space-y-2.5">
            {activityRows.map((row) => {
              const pct = Math.round((row.count / totalForBar) * 100);
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onFilterUsersBy({ activityFilter: row.filter })}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-[#141720] dark:text-[#F5F3EE] group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                      {row.label}
                    </span>
                    <span className="font-mono text-[11px] font-bold tabular-nums text-[#646873] dark:text-[#9499A6]">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${row.barClass}`}
                      style={{ width: `${row.count > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {totals.usersInactive > 0 && (
            <button
              type="button"
              onClick={() => onFilterUsersBy({ activityFilter: 'inactive' })}
              className="w-full h-8 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/25 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Review {totals.usersInactive} inactive (&gt;30d) account
                  {totals.usersInactive === 1 ? '' : 's'} · Free only
                </span>
              </span>
              <span className="font-mono text-[10px]">Manual cleanup →</span>
            </button>
          )}
        </div>

        {/* Setup Completeness + Plan & Compliance Watchlist */}
        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-4">
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-amber-500" />
              <span>Merchant Setup Funnel</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  {
                    id: 'complete',
                    label: 'Ready',
                    count: totals.usersSetupComplete,
                    cls: 'text-emerald-700 dark:text-emerald-300 border-emerald-500/25 bg-emerald-500/8',
                  },
                  {
                    id: 'no_shop',
                    label: 'No Shop',
                    count: totals.usersNoShop,
                    cls: 'text-rose-700 dark:text-rose-300 border-rose-500/25 bg-rose-500/8',
                  },
                  {
                    id: 'no_menu',
                    label: 'No Menu',
                    count: totals.usersNoMenu,
                    cls: 'text-amber-700 dark:text-amber-300 border-amber-500/25 bg-amber-500/8',
                  },
                  {
                    id: 'no_table_or_link',
                    label: 'No Table/Link',
                    count: totals.usersNoTableOrLink,
                    cls: 'text-sky-700 dark:text-sky-300 border-sky-500/25 bg-sky-500/8',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onFilterUsersBy({ setupFilter: item.id })}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer hover:opacity-90 transition-opacity ${item.cls}`}
                >
                  <p className="font-mono text-lg font-extrabold tabular-nums leading-tight">
                    {item.count}
                  </p>
                  <p className="text-[10px] font-semibold mt-0.5 truncate">{item.label}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06]">
              <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6] flex items-center gap-1">
                <Crown className="w-3 h-3 text-amber-500" />
                <span>Pro Lifetime</span>
              </p>
              <p className="font-mono text-base font-extrabold tabular-nums mt-0.5">
                {totals.proLifetime}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06]">
              <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6] flex items-center gap-1">
                <CalendarClock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>Expiring ≤7d</span>
              </p>
              <p className="font-mono text-base font-extrabold tabular-nums mt-0.5 text-amber-700 dark:text-amber-300">
                {totals.proExpiring7d}
                {totals.proExpired > 0 && (
                  <span className="ml-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                    ({totals.proExpired} exp)
                  </span>
                )}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] col-span-2 sm:col-span-1">
              <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Policy v{CURRENT_POLICY_VERSION}</span>
              </p>
              <p className="font-mono text-base font-extrabold tabular-nums mt-0.5">
                {totals.policyUpToDate}
                <span className="ml-1 text-[10px] font-semibold text-[#646873] dark:text-[#9499A6]">
                  / {totals.usersTotal}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Menu & Media Breakdown + Orders & Revenue + Operations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Images & Menu Detail */}
        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-rose-500" />
            <span>Menus &amp; Images</span>
          </h3>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Dishes with photo</span>
              <span className="font-mono font-bold tabular-nums">
                {totals.menuWithImage} / {totals.menuTotal}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Missing dish photo</span>
              <span className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
                {totals.menuMissingImage}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Custom dish refs (gallery://)</span>
              <span className="font-mono font-bold tabular-nums">{totals.menuWithCustomImage}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Preset / URL dish photos</span>
              <span className="font-mono font-bold tabular-nums">{totals.menuWithPresetImage}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-[#EFECE6] dark:border-white/[0.06]">
              <span className="text-[#646873] dark:text-[#9499A6]">Uploaded gallery photos</span>
              <span className="font-mono font-bold tabular-nums">
                {totalUploads} ({formatBytesCompact(totals.galleryStorageBytes)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Shop cover images</span>
              <span className="font-mono font-bold tabular-nums">
                {totals.shopsWithCover} ({totals.shopsWithCustomCover} custom)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Categories / Popular / Promo</span>
              <span className="font-mono font-bold tabular-nums">
                {totals.totalCategories} · {totals.menuPopular} · {totals.menuPromo}
              </span>
            </div>
          </div>
        </div>

        {/* Orders & Revenue */}
        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Orders &amp; Revenue</span>
          </h3>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Total real orders</span>
              <span className="font-mono font-bold tabular-nums">{totals.ordersTotal}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Paid revenue</span>
              <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatCurrencyMap(totals.salesByCurrency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">QR vs Online link orders</span>
              <span className="font-mono font-bold tabular-nums">
                {totals.ordersQrCount} / {totals.ordersOnlineCount}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Pending / Preparing / Ready</span>
              <span className="font-mono font-bold tabular-nums">
                {totals.ordersPending} · {totals.ordersPreparing} · {totals.ordersReady}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Served / Paid / Cancelled</span>
              <span className="font-mono font-bold tabular-nums">
                {totals.ordersServed} · {totals.ordersPaid} · {totals.ordersCancelled}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-[#EFECE6] dark:border-white/[0.06]">
              <span className="text-[#646873] dark:text-[#9499A6] flex items-center gap-1">
                <Bell className="w-3 h-3" /> Service calls
              </span>
              <span className="font-mono font-bold tabular-nums">
                {totals.serviceCallsTotal} ({totals.serviceCallsPending} pending)
              </span>
            </div>
          </div>
        </div>

        {/* Operations, Channels & Design Adoption */}
        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Links, Riders &amp; Design</span>
          </h3>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Order links (act / exp / off)</span>
              <span className="font-mono font-bold tabular-nums">
                {totals.linksActive} · {totals.linksExpired} · {totals.linksDisabled}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6]">Channels (QR / Link enabled)</span>
              <span className="font-mono font-bold tabular-nums">
                {totals.shopsQrEnabled} · {totals.shopsLinkEnabled}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6] flex items-center gap-1">
                <Bike className="w-3 h-3" /> Delivery riders
              </span>
              <span className="font-mono font-bold tabular-nums">{totals.ridersCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#646873] dark:text-[#9499A6] flex items-center gap-1">
                <Wallet className="w-3 h-3" /> Expenses ({totals.expensesCount})
              </span>
              <span className="font-mono font-bold tabular-nums">
                {formatCurrencyMap(totals.expensesByCurrency)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-[#EFECE6] dark:border-white/[0.06]">
              <span className="text-[#646873] dark:text-[#9499A6] flex items-center gap-1">
                <Sun className="w-3 h-3" /> / <Moon className="w-3 h-3" /> Default menu theme
              </span>
              <span className="font-mono font-bold tabular-nums">
                {totals.themeUsage.light} Light · {totals.themeUsage.dark} Dark
              </span>
            </div>
            {totals.designUsage.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-1">
                <Palette className="w-3 h-3 text-amber-500 shrink-0" />
                {totals.designUsage.slice(0, 4).map((d) => (
                  <span
                    key={d.designId}
                    className="px-1.5 py-0.5 rounded bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] font-mono text-[10px] font-semibold"
                  >
                    {getDesignLabel(d.designId)}: {d.count}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* All Shops Breakdown Table */}
      <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#EFECE6] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
              All Restaurants Breakdown ({filteredShops.length})
            </h3>
            <p className="text-[11px] text-[#646873] dark:text-[#9499A6]">
              Per-shop counts for menus, photos, links, tables, orders, riders &amp; expenses
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-3.5 h-3.5 text-[#7C808B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={shopSearch}
                onChange={(e) => setShopSearch(e.target.value)}
                placeholder="Search shop or owner..."
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="inline-flex rounded-lg border border-[#E5E3DC] dark:border-white/[0.08] p-0.5 bg-[#F5F4F0] dark:bg-[#1B1F29]">
              {(['all', 'open', 'paused'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setShopStatusFilter(st)}
                  className={`h-7 px-2 text-[11px] font-semibold rounded-md capitalize cursor-pointer ${
                    shopStatusFilter === st
                      ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                      : 'text-[#646873] dark:text-[#9499A6]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredShops.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#646873] dark:text-[#9499A6]">
            No matching restaurants found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[#F5F4F0] dark:bg-[#1B1F29]/70 border-b border-[#EFECE6] dark:border-white/[0.06] text-[10px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                  <th className="px-3.5 py-2 whitespace-nowrap">Shop &amp; Owner</th>
                  <th className="px-3 py-2 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                    Style
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap text-right border-l border-[#EFECE6] dark:border-white/[0.06]">
                    Menu
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap text-right">Images</th>
                  <th className="px-3 py-2 whitespace-nowrap text-right">Links</th>
                  <th className="px-3 py-2 whitespace-nowrap text-right">Tables</th>
                  <th className="px-3 py-2 whitespace-nowrap text-right">Orders</th>
                  <th className="px-3 py-2 whitespace-nowrap text-right">Revenue</th>
                  <th className="px-3 py-2 whitespace-nowrap text-right border-l border-[#EFECE6] dark:border-white/[0.06]">
                    Last Active
                  </th>
                  {onViewMenu && (
                    <th className="px-3 py-2 whitespace-nowrap text-right">Menu</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] dark:divide-white/[0.06] text-xs">
                {filteredShops.map((s) => {
                  const owner = userById.get(s.ownerId);
                  return (
                    <tr
                      key={s.shopId}
                      onClick={() => owner && onSelectUser(owner)}
                      className="hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
                    >
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              s.isActive ? 'bg-emerald-500' : 'bg-[#9499A6]'
                            }`}
                            title={s.isActive ? 'Open' : 'Paused'}
                          />
                          <div>
                            <p className="font-bold text-[#141720] dark:text-[#F5F3EE] leading-snug">
                              {s.name}
                            </p>
                            <p className="text-[11px] text-[#646873] dark:text-[#9499A6]">
                              {owner?.displayName || 'Owner'}
                              {s.city ? ` · ${s.city}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                        <span className="text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
                          {getDesignLabel(s.menuDesign)}
                        </span>
                        {s.menuDefaultTheme && (
                          <span className="ml-1.5 text-[10px] font-mono uppercase text-[#646873] dark:text-[#9499A6]">
                            {s.menuDefaultTheme}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono tabular-nums border-l border-[#EFECE6] dark:border-white/[0.06]">
                        <span className="font-bold">{s.menuTotal}</span>
                        {s.menuSoldOut > 0 && (
                          <span className="text-[10px] text-rose-600 dark:text-rose-400 ml-1">
                            ({s.menuSoldOut} out)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono tabular-nums">
                        <span className="font-bold">{s.menuWithImage}</span>
                        <span className="text-[10px] text-[#646873] dark:text-[#9499A6] ml-1">
                          +{s.galleryImagesCount}↑
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono tabular-nums">
                        <span className="font-bold">{s.linksTotal}</span>
                        {s.linksActive > 0 && (
                          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 ml-1">
                            ({s.linksActive})
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono tabular-nums">
                        <span className="font-bold">{s.tablesTotal}</span>
                        <span className="text-[10px] text-[#646873] dark:text-[#9499A6] ml-1">
                          ({s.totalSeats}p)
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono tabular-nums">
                        <span className="font-bold">{s.ordersTotal}</span>
                        {s.ordersPending > 0 && (
                          <span className="text-[10px] text-amber-700 dark:text-amber-300 ml-1">
                            ({s.ordersPending}!)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {s.paidRevenue > 0 ? formatCurrency(s.paidRevenue, s.currency) : '—'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono text-[11px] text-[#646873] dark:text-[#9499A6] border-l border-[#EFECE6] dark:border-white/[0.06]">
                        {formatRelativeTime(s.lastActivityMs)}
                      </td>
                      {onViewMenu && (
                        <td className="px-3 py-2.5 whitespace-nowrap text-right">
                          {owner && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onViewMenu(owner, s.shopId);
                              }}
                              title="View menu (Read-Only)"
                              className="h-7 px-2 inline-flex items-center gap-1 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] hover:border-amber-500/45 border border-[#E5E3DC] dark:border-white/[0.08] text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] cursor-pointer"
                            >
                              <UtensilsCrossed className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>View</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[11px] font-mono text-right text-[#7C808B] dark:text-[#7A808E] flex items-center justify-end gap-1.5">
        <Clock className="w-3 h-3" />
        <span>Updated {new Date(totals.loadedAtMs).toLocaleTimeString()}</span>
      </p>
    </section>
  );
}

interface AdminUserDetailSheetProps {
  userSummary: AdminUserSummary | null;
  metrics: AdminUserMetrics | null;
  onClose: () => void;
  onManagePlan: (u: AdminUserSummary) => void;
  onOpenChat?: (uid: string) => void;
  onRequestDelete?: (u: AdminUserSummary) => void;
  onViewMenu?: (u: AdminUserSummary, shopId: string) => void;
}

export function AdminUserDetailSheet({
  userSummary,
  metrics,
  onClose,
  onManagePlan,
  onOpenChat,
  onRequestDelete,
  onViewMenu,
}: AdminUserDetailSheetProps) {
  return (
    <BottomSheet
      open={Boolean(userSummary)}
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
      handleStyle="bar"
      ariaLabel="Owner Activity & Resource Summary"
    >
      {userSummary && (
        <>
          <div
            data-sheet-drag-handle="true"
            className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                  {userSummary.displayName}
                </h3>
                {metrics && (
                  <ActivityStatusBadge
                    bucket={metrics.activityBucket}
                    lastActiveMs={metrics.lastActiveAtMs}
                  />
                )}
              </div>
              <p className="text-xs text-[#646873] dark:text-[#9499A6] truncate">
                {userSummary.email || userSummary.uid}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            {/* Activity metadata */}
            {metrics && (
              <div className="p-3.5 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-[#646873] dark:text-[#9499A6]">Last active: </span>
                  <span className="font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {formatRelativeTime(metrics.lastActiveAtMs)}
                  </span>
                  {metrics.lastActiveAtMs > 0 && (
                    <span className="text-[#646873] dark:text-[#9499A6]">
                      {' '}
                      ({metrics.lastActiveSource})
                    </span>
                  )}
                </div>
                <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08]">
                  Setup: {metrics.setupStatus.replace(/_/g, ' ')}
                </span>
              </div>
            )}

            {/* Aggregated counts */}
            {metrics && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[
                  { label: 'Shops', value: metrics.shopsTotal, sub: `${metrics.shopsOpen} open` },
                  { label: 'Menus', value: metrics.menuTotal, sub: `${metrics.menuSoldOut} out` },
                  {
                    label: 'Images',
                    value: metrics.menuWithImage,
                    sub: `${metrics.galleryImagesCount + metrics.rootGalleryImagesCount} up`,
                  },
                  {
                    label: 'Links',
                    value: metrics.linksTotal,
                    sub: `${metrics.linksActive} act`,
                  },
                  {
                    label: 'Tables',
                    value: metrics.tablesTotal,
                    sub: `${metrics.totalSeats} seats`,
                  },
                  {
                    label: 'Orders',
                    value: metrics.ordersTotal,
                    sub: `${metrics.ordersPaid} paid`,
                  },
                ].map((tile) => (
                  <div
                    key={tile.label}
                    className="p-2.5 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-center"
                  >
                    <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6]">
                      {tile.label}
                    </p>
                    <p className="font-mono text-lg font-extrabold tabular-nums">{tile.value}</p>
                    <p className="text-[10px] font-mono text-[#7C808B] dark:text-[#7A808E]">
                      {tile.sub}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Per-owner Revenue / Expenses / Storage / Riders */}
            {metrics && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06]">
                  <p className="text-[10px] text-[#646873] dark:text-[#9499A6]">Paid Sales</p>
                  <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 truncate">
                    {formatCurrencyMap(metrics.salesByCurrency)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06]">
                  <p className="text-[10px] text-[#646873] dark:text-[#9499A6]">
                    Expenses ({metrics.expensesCount})
                  </p>
                  <p className="font-mono font-bold mt-0.5 truncate">
                    {formatCurrencyMap(metrics.expensesByCurrency)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06]">
                  <p className="text-[10px] text-[#646873] dark:text-[#9499A6]">Gallery Storage</p>
                  <p className="font-mono font-bold mt-0.5">
                    {formatBytesCompact(metrics.galleryStorageBytes)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06]">
                  <p className="text-[10px] text-[#646873] dark:text-[#9499A6]">
                    Riders / Calls
                  </p>
                  <p className="font-mono font-bold mt-0.5">
                    {metrics.ridersCount} · {metrics.serviceCallsTotal}
                  </p>
                </div>
              </div>
            )}

            {/* Per-shop detailed list */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                Restaurants ({userSummary.shops.length})
              </p>
              {!metrics || metrics.shopStats.length === 0 ? (
                <p className="text-xs text-[#646873] dark:text-[#9499A6] p-4 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-center">
                  This user has not created any restaurant yet.
                </p>
              ) : (
                metrics.shopStats.map((s) => (
                  <div
                    key={s.shopId}
                    className="p-3.5 rounded-2xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE] flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              s.isActive ? 'bg-emerald-500' : 'bg-[#9499A6]'
                            }`}
                          />
                          <span>{s.name}</span>
                        </p>
                        <p className="text-[11px] text-[#646873] dark:text-[#9499A6]">
                          {s.cuisine}
                          {s.city ? ` · ${s.city}` : ''} · {getDesignLabel(s.menuDesign)}
                          {s.menuDefaultTheme ? ` (${s.menuDefaultTheme})` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[10px] text-[#646873] dark:text-[#9499A6]">
                          {formatRelativeTime(s.lastActivityMs)}
                        </span>
                        {onViewMenu && (
                          <button
                            type="button"
                            onClick={() => {
                              const owner = userSummary;
                              onClose();
                              onViewMenu(owner, s.shopId);
                            }}
                            className="h-7 px-2.5 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] hover:border-amber-500/45 border border-[#E5E3DC] dark:border-white/[0.08] text-[11px] font-bold text-[#141720] dark:text-[#F5F3EE] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UtensilsCrossed className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>View Menu</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <span className="flex items-center gap-1.5 text-[#4A4E59] dark:text-[#C8CCD6]">
                        <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>
                          <b>{s.menuTotal}</b> dishes ({s.menuMissingImage} no pic)
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[#4A4E59] dark:text-[#C8CCD6]">
                        <ImageIcon className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        <span>
                          <b>{s.galleryImagesCount}</b> uploads (
                          {formatBytesCompact(s.galleryStorageBytes)})
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[#4A4E59] dark:text-[#C8CCD6]">
                        <Link2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span>
                          <b>{s.linksTotal}</b> links ({s.linksActive} act)
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[#4A4E59] dark:text-[#C8CCD6]">
                        <QrCode className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                        <span>
                          <b>{s.tablesTotal}</b> tables ({s.totalSeats} seats)
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[#4A4E59] dark:text-[#C8CCD6]">
                        <Receipt className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>
                          <b>{s.ordersTotal}</b> orders ({s.ordersPaid} paid)
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[#4A4E59] dark:text-[#C8CCD6]">
                        <Wallet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>
                          {s.paidRevenue > 0 ? formatCurrency(s.paidRevenue, s.currency) : '0'}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[#4A4E59] dark:text-[#C8CCD6]">
                        <Bike className="w-3.5 h-3.5 text-[#646873] shrink-0" />
                        <span>
                          <b>{s.ridersCount}</b> riders
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[#4A4E59] dark:text-[#C8CCD6]">
                        <Bell className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          <b>{s.serviceCallsTotal}</b> calls
                        </span>
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-between gap-2 shrink-0">
            <div>
              {onRequestDelete && !userSummary.hasAdminAccess && (
                <button
                  type="button"
                  onClick={() => {
                    const target = userSummary;
                    onClose();
                    onRequestDelete(target);
                  }}
                  className="h-9 px-3 text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {onOpenChat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChat(userSummary.uid);
                  }}
                  className="h-9 px-3.5 text-xs font-bold bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl cursor-pointer"
                >
                  Open Chat
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onManagePlan(userSummary);
                }}
                className="h-9 px-4 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl cursor-pointer"
              >
                Manage Plan
              </button>
            </div>
          </div>
        </>
      )}
    </BottomSheet>
  );
}

interface AdminDeleteAccountSheetProps {
  targets: AdminUserSummary[];
  metricsByUserId: Record<string, AdminUserMetrics>;
  deleting: boolean;
  progressLabel: string | null;
  errorMsg: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function AdminDeleteAccountSheet({
  targets,
  metricsByUserId,
  deleting,
  progressLabel,
  errorMsg,
  onClose,
  onConfirm,
}: AdminDeleteAccountSheetProps) {
  const [confirmText, setConfirmText] = useState('');
  const isOpen = targets.length > 0;
  const requiredWord = 'DELETE';
  const canConfirm = confirmText.trim().toUpperCase() === requiredWord && !deleting;

  const summary = useMemo(() => {
    let shops = 0;
    let menus = 0;
    let tables = 0;
    let links = 0;
    let orders = 0;
    let images = 0;
    let activeRecentCount = 0;
    let expiredProCount = 0;

    for (const u of targets) {
      const m = metricsByUserId[u.uid];
      if (u.plan === 'pro' && u.isExpired) expiredProCount += 1;
      if (m) {
        shops += m.shopsTotal;
        menus += m.menuTotal;
        tables += m.tablesTotal;
        links += m.linksTotal;
        orders += m.ordersTotal;
        images += m.galleryImagesCount + m.rootGalleryImagesCount;
        if (
          m.activityBucket === 'online' ||
          m.activityBucket === 'today' ||
          m.activityBucket === 'week' ||
          m.activityBucket === 'month'
        ) {
          activeRecentCount += 1;
        }
      } else {
        shops += u.shops.length;
      }
    }

    return { shops, menus, tables, links, orders, images, activeRecentCount, expiredProCount };
  }, [targets, metricsByUserId]);

  const handleClose = () => {
    if (deleting) return;
    setConfirmText('');
    onClose();
  };

  return (
    <BottomSheet
      open={isOpen}
      onClose={handleClose}
      maxWidthClass="sm:max-w-lg"
      handleStyle="bar"
      ariaLabel="Confirm Permanent Account Deletion"
    >
      {isOpen && (
        <>
          <div
            data-sheet-drag-handle="true"
            className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                  {targets.length === 1
                    ? 'Delete Inactive Free Account'
                    : `Delete ${targets.length} Inactive Free Accounts`}
                </h3>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                  Free accounts only (30d+ inactive) · Same Gmail can re-register fresh
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={deleting}
              onClick={handleClose}
              aria-label="Close"
              className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            {/* Caution badges if deleting expired-Pro (now Free) or recently active accounts */}
            {(summary.activeRecentCount > 0 || summary.expiredProCount > 0) && (
              <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/35 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Double-check before deleting</span>
                </p>
                {summary.activeRecentCount > 0 && (
                  <p>
                    • <b>{summary.activeRecentCount}</b> selected account
                    {summary.activeRecentCount === 1 ? ' was' : 's were'} active within the last 30 days.
                  </p>
                )}
                {summary.expiredProCount > 0 && (
                  <p>
                    • <b>{summary.expiredProCount}</b> selected account
                    {summary.expiredProCount === 1 ? ' was' : 's were'} previously Pro (now expired and reverted to Free).
                  </p>
                )}
              </div>
            )}

            {/* Account list preview */}
            <div className="max-h-36 overflow-y-auto rounded-xl border border-[#E5E3DC] dark:border-white/[0.08] divide-y divide-[#EFECE6] dark:divide-white/[0.06] bg-[#FAF9F6] dark:bg-[#1B1F29]/50">
              {targets.map((u) => {
                const m = metricsByUserId[u.uid];
                return (
                  <div
                    key={u.uid}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                        {u.displayName || 'Pending Sign-In'}
                      </p>
                      <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                        {u.email || u.uid}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {m && (
                        <ActivityStatusBadge
                          bucket={m.activityBucket}
                          lastActiveMs={m.lastActiveAtMs}
                          compact
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Data impact grid */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
              {[
                { label: 'Shops', val: summary.shops },
                { label: 'Menus', val: summary.menus },
                { label: 'Links', val: summary.links },
                { label: 'Tables', val: summary.tables },
                { label: 'Orders', val: summary.orders },
                { label: 'Uploads', val: summary.images },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-2 rounded-xl bg-rose-500/8 border border-rose-500/20"
                >
                  <p className="font-mono text-sm font-extrabold text-rose-700 dark:text-rose-300 tabular-nums">
                    {item.val}
                  </p>
                  <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6]">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="text-[11px] text-[#646873] dark:text-[#9499A6] space-y-1 leading-relaxed">
              <p>
                Only <b>Free Plan</b> accounts inactive for 30+ days are eligible (active Pro &amp;
                Lifetime accounts are protected). This permanently removes owner profiles,
                subscription records, shops, menus, tables, online order links, orders, riders,
                expenses, uploaded gallery images, and support chat threads from Firestore.
              </p>
              <p>
                Deleted users can <b>sign back in anytime with the same Gmail</b> to open a brand-new
                Free account. Immutable legal consent audit logs (<code className="font-mono">policyConsentLogs</code>) remain append-only.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
                Type <span className="font-mono text-rose-600 dark:text-rose-400">DELETE</span> to
                confirm permanent removal
              </label>
              <input
                type="text"
                value={confirmText}
                disabled={deleting}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type DELETE"
                autoComplete="off"
                className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.12] focus:outline-none focus:border-rose-500 font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE]"
              />
            </div>

            {progressLabel && (
              <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-xs font-mono text-[#141720] dark:text-[#F5F3EE]">
                {progressLabel}
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              disabled={deleting}
              onClick={handleClose}
              className="h-9 px-4 text-xs font-bold bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={() => {
                setConfirmText('');
                onConfirm();
              }}
              className="h-9 px-4 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:bg-rose-600/40 disabled:cursor-not-allowed rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {deleting
                  ? 'Deleting...'
                  : targets.length === 1
                    ? 'Delete Permanently'
                    : `Delete ${targets.length} Accounts`}
              </span>
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}
