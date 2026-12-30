import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  formatCurrency,
  isLinkOrderingEnabled,
  isOrderLinkExpired,
  isWithinPlanLimit,
  normalizePreviewCardLang,
  type Order,
  type OrderLink,
  type PlanConfig,
  type PreviewCardLang,
  type Restaurant,
} from '../types';
import { t } from '../i18n';
import {
  createOrderLink,
  deleteOrderLink,
  toggleOrderLinkActive,
  updateOrderLink,
} from '../services/firestoreService';
import { BottomSheet } from './BottomSheet';
import { buildOnlineOrderUrl, copyTextToClipboard, prewarmSharePreview } from '../utils/menuLink';

interface OwnerOrderLinksPanelProps {
  restaurant: Restaurant;
  ownerId: string;
  orderLinks: OrderLink[];
  orders: Order[];
  loading?: boolean;
  onRefresh: () => Promise<void>;
  onPreviewOnlineOrder: (linkId: string) => void;
  activePlan?: PlanConfig;
  onOpenUpgrade?: (reason?: string) => void;
  onOpenSettings?: () => void;
}

type LinkStatusFilter = 'all' | 'active' | 'expired' | 'disabled';
type ExpiryMode = 'preset' | 'duration' | 'datetime';
type DurationUnit = 'minutes' | 'hours' | 'days';

const EXPIRY_PRESETS: Array<{ id: string; label: string; ms: number }> = [
  { id: '1h', label: '1 hour', ms: 60 * 60 * 1000 },
  { id: '6h', label: '6 hours', ms: 6 * 60 * 60 * 1000 },
  { id: '24h', label: '24 hours', ms: 24 * 60 * 60 * 1000 },
  { id: '3d', label: '3 days', ms: 3 * 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 days', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 days', ms: 30 * 24 * 60 * 60 * 1000 },
  { id: 'never', label: 'No expiry', ms: 0 },
];

const LAST_PREVIEW_LANG_STORAGE_KEY = 'sarpwe_link_preview_lang';

const PREVIEW_LANG_OPTIONS: Array<{
  id: PreviewCardLang;
  label: string;
  shortLabel: string;
  onlineSuffix: string;
  onlineAction: string;
}> = [
  {
    id: 'my',
    label: 'မြန်မာ',
    shortLabel: 'MY',
    onlineSuffix: 'အွန်လိုင်းမှာယူရန်',
    onlineAction: 'မီနူးကြည့်ပြီး အွန်လိုင်းမှ တိုက်ရိုက်မှာယူနိုင်ပါသည် — App ဒေါင်းစရာမလိုပါ။',
  },
  {
    id: 'en',
    label: 'English',
    shortLabel: 'EN',
    onlineSuffix: 'Online Order',
    onlineAction: 'Browse the menu and place your online order now — no app download required.',
  },
  {
    id: 'th',
    label: 'ไทย',
    shortLabel: 'TH',
    onlineSuffix: 'สั่งออนไลน์',
    onlineAction: 'ดูเมนูและสั่งอาหารออนไลน์ได้ทันที — ไม่ต้องดาวน์โหลดแอป',
  },
];

function getSavedDefaultPreviewLang(): PreviewCardLang {
  try {
    const raw = localStorage.getItem(LAST_PREVIEW_LANG_STORAGE_KEY);
    return normalizePreviewCardLang(raw);
  } catch {
    return 'en';
  }
}

function saveDefaultPreviewLang(lang: PreviewCardLang) {
  try {
    localStorage.setItem(LAST_PREVIEW_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota errors
  }
}

function getPreviewLangOption(lang?: PreviewCardLang) {
  const safe = normalizePreviewCardLang(lang);
  return PREVIEW_LANG_OPTIONS.find((opt) => opt.id === safe) || PREVIEW_LANG_OPTIONS[1];
}

function formatDateTimeLocalInput(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function formatExpiryReadable(ms: number): string {
  if (!ms || ms <= 0) return 'No expiry';
  return new Date(ms).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRemainingTime(expiresAtMs: number, nowMs: number): string {
  if (!expiresAtMs || expiresAtMs <= 0) return 'Never expires';
  const diffMs = expiresAtMs - nowMs;
  if (diffMs <= 0) return 'Expired';
  const totalMins = Math.floor(diffMs / 60000);
  if (totalMins < 1) return '<1m left';
  if (totalMins < 60) return `${totalMins}m left`;
  const totalHours = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  if (totalHours < 24) {
    return remMins > 0 ? `${totalHours}h ${remMins}m left` : `${totalHours}h left`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days}d ${remHours}h left` : `${days}d left`;
}

function resolveExpiresAtMs(
  mode: ExpiryMode,
  presetId: string,
  durationValue: string,
  durationUnit: DurationUnit,
  dateTimeLocal: string
): number | null {
  if (mode === 'preset') {
    const preset = EXPIRY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return null;
    return preset.ms === 0 ? 0 : Date.now() + preset.ms;
  }
  if (mode === 'duration') {
    const num = Number(durationValue);
    if (!Number.isFinite(num) || num <= 0) return null;
    const multiplier =
      durationUnit === 'minutes'
        ? 60 * 1000
        : durationUnit === 'hours'
          ? 60 * 60 * 1000
          : 24 * 60 * 60 * 1000;
    return Date.now() + Math.round(num * multiplier);
  }
  if (!dateTimeLocal) return null;
  const parsed = new Date(dateTimeLocal).getTime();
  if (!Number.isFinite(parsed) || parsed <= Date.now()) return null;
  return parsed;
}

export function OwnerOrderLinksPanel({
  restaurant,
  ownerId,
  orderLinks,
  orders,
  loading = false,
  onRefresh,
  onPreviewOnlineOrder,
  activePlan,
  onOpenUpgrade,
  onOpenSettings,
}: OwnerOrderLinksPanelProps) {
  const linkChannelPaused = !isLinkOrderingEnabled(restaurant);
  const maxOrderLinks = activePlan?.maxOrderLinksPerShop ?? -1;
  const planName = activePlan?.name || 'Free Plan';
  const linkLimitReached = maxOrderLinks >= 0 && !isWithinPlanLimit(orderLinks.length, maxOrderLinks);
  const linkLimitExceeded = maxOrderLinks >= 0 && orderLinks.length > maxOrderLinks;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LinkStatusFilter>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Create sheet state
  const [createOpen, setCreateOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newExpiryMode, setNewExpiryMode] = useState<ExpiryMode>('preset');
  const [newPresetId, setNewPresetId] = useState<string>('24h');
  const [newDurationVal, setNewDurationVal] = useState('2');
  const [newDurationUnit, setNewDurationUnit] = useState<DurationUnit>('hours');
  const [newDateTime, setNewDateTime] = useState(() =>
    formatDateTimeLocalInput(Date.now() + 24 * 60 * 60 * 1000)
  );
  const [newPreviewLang, setNewPreviewLang] = useState<PreviewCardLang>(() =>
    getSavedDefaultPreviewLang()
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit sheet state
  const [editingLink, setEditingLink] = useState<OrderLink | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editPreviewLang, setEditPreviewLang] = useState<PreviewCardLang>('en');
  const [editExpiryMode, setEditExpiryMode] = useState<ExpiryMode>('preset');
  const [editPresetId, setEditPresetId] = useState<string>('24h');
  const [editDurationVal, setEditDurationVal] = useState('2');
  const [editDurationUnit, setEditDurationUnit] = useState<DurationUnit>('hours');
  const [editDateTime, setEditDateTime] = useState(() =>
    formatDateTimeLocalInput(Date.now() + 24 * 60 * 60 * 1000)
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      window.clearInterval(timer);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const ordersByLinkCode = useMemo(() => {
    const map = new Map<string, { count: number; total: number; pendingCount: number }>();
    for (const order of orders) {
      const code = (order.tableCode || '').trim().toUpperCase();
      if (!code.startsWith('OL-')) continue;
      const prev = map.get(code) || { count: 0, total: 0, pendingCount: 0 };
      map.set(code, {
        count: prev.count + 1,
        total: prev.total + (order.status !== 'cancelled' ? order.totalAmount : 0),
        pendingCount: prev.pendingCount + (order.status === 'pending' ? 1 : 0),
      });
    }
    return map;
  }, [orders]);

  const counts = useMemo(() => {
    let active = 0;
    let expired = 0;
    let disabled = 0;
    for (const link of orderLinks) {
      if (!link.isActive) disabled += 1;
      else if (isOrderLinkExpired(link, nowMs)) expired += 1;
      else active += 1;
    }
    return { total: orderLinks.length, active, expired, disabled };
  }, [orderLinks, nowMs]);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderLinks.filter((link) => {
      const expired = isOrderLinkExpired(link, nowMs);
      if (statusFilter === 'active' && (!link.isActive || expired)) return false;
      if (statusFilter === 'expired' && (!link.isActive || !expired)) return false;
      if (statusFilter === 'disabled' && link.isActive) return false;
      if (!q) return true;
      return (
        link.code.toLowerCase().includes(q) ||
        link.label.toLowerCase().includes(q)
      );
    });
  }, [orderLinks, statusFilter, searchQuery, nowMs]);

  function openCreateSheet() {
    if (linkLimitReached) {
      onOpenUpgrade?.(
        `You reached the ${maxOrderLinks} online order link limit per shop on ${planName}. Upgrade to Pro to create more links.`
      );
      return;
    }
    setNewLabel('');
    setNewExpiryMode('preset');
    setNewPresetId('24h');
    setNewDurationVal('2');
    setNewDurationUnit('hours');
    setNewDateTime(formatDateTimeLocalInput(Date.now() + 24 * 60 * 60 * 1000));
    setNewPreviewLang(getSavedDefaultPreviewLang());
    setCreateError(null);
    setCreateOpen(true);
  }

  function openEditSheet(link: OrderLink) {
    setEditingLink(link);
    setEditLabel(link.label);
    setEditIsActive(link.isActive);
    setEditPreviewLang(normalizePreviewCardLang(link.previewLang));
    setConfirmDelete(false);
    setEditError(null);
    if (link.expiresAtMs > 0 && link.expiresAtMs > Date.now()) {
      setEditExpiryMode('datetime');
      setEditDateTime(formatDateTimeLocalInput(link.expiresAtMs));
    } else if (link.expiresAtMs === 0) {
      setEditExpiryMode('preset');
      setEditPresetId('never');
      setEditDateTime(formatDateTimeLocalInput(Date.now() + 24 * 60 * 60 * 1000));
    } else {
      setEditExpiryMode('preset');
      setEditPresetId('24h');
      setEditDateTime(formatDateTimeLocalInput(Date.now() + 24 * 60 * 60 * 1000));
    }
    setEditDurationVal('2');
    setEditDurationUnit('hours');
  }

  async function handleCopyLink(link: OrderLink) {
    const lang = normalizePreviewCardLang(link.previewLang);
    const url = buildOnlineOrderUrl(restaurant.id, link.id, lang);
    prewarmSharePreview(restaurant.id, { onlineLinkId: link.id, previewLang: lang });
    const ok = await copyTextToClipboard(url);
    if (!ok) return;
    setCopiedId(link.id);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedId((prev) => (prev === link.id ? null : prev));
      copyTimerRef.current = null;
    }, 2200);
  }

  async function handleShareLink(link: OrderLink) {
    const lang = normalizePreviewCardLang(link.previewLang);
    const langOpt = getPreviewLangOption(lang);
    const url = buildOnlineOrderUrl(restaurant.id, link.id, lang);
    prewarmSharePreview(restaurant.id, { onlineLinkId: link.id, previewLang: lang });
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${restaurant.name} — ${langOpt.onlineSuffix}`,
          text: link.label
            ? `${restaurant.name} — ${langOpt.onlineSuffix} (${link.label})`
            : `${restaurant.name} — ${langOpt.onlineSuffix}`,
          url,
        });
        return;
      } catch {
        // User dismissed or share unavailable; fall back to copy
      }
    }
    await handleCopyLink(link);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    if (linkLimitReached) {
      const msg = `You reached the ${maxOrderLinks} online order link limit per shop on ${planName}. Upgrade to Pro to create more links.`;
      setCreateError(msg);
      onOpenUpgrade?.(msg);
      return;
    }
    const expiresAtMs = resolveExpiresAtMs(
      newExpiryMode,
      newPresetId,
      newDurationVal,
      newDurationUnit,
      newDateTime
    );
    if (expiresAtMs === null) {
      setCreateError('Please enter a valid future expiration time.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const created = await createOrderLink(restaurant.id, ownerId, {
        label: newLabel,
        expiresAtMs,
        previewLang: newPreviewLang,
      });
      saveDefaultPreviewLang(newPreviewLang);
      await onRefresh();
      setCreateOpen(false);
      void handleCopyLink(created);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not create link.');
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLink || savingEdit) return;
    const expiresAtMs = resolveExpiresAtMs(
      editExpiryMode,
      editPresetId,
      editDurationVal,
      editDurationUnit,
      editDateTime
    );
    if (expiresAtMs === null) {
      setEditError('Please enter a valid future expiration time.');
      return;
    }
    setSavingEdit(true);
    setEditError(null);
    try {
      await updateOrderLink(restaurant.id, editingLink.id, {
        label: editLabel,
        expiresAtMs,
        isActive: editIsActive,
        previewLang: editPreviewLang,
        ownerId,
      });
      saveDefaultPreviewLang(editPreviewLang);
      prewarmSharePreview(restaurant.id, {
        onlineLinkId: editingLink.id,
        previewLang: editPreviewLang,
        force: true,
      });
      await onRefresh();
      setEditingLink(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not update link.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleQuickToggleActive(link: OrderLink) {
    if (togglingActive) return;
    const next = !editIsActive;
    setTogglingActive(true);
    setEditError(null);
    setEditIsActive(next);
    try {
      await toggleOrderLinkActive(restaurant.id, link.id, next);
      setEditingLink((prev) => (prev && prev.id === link.id ? { ...prev, isActive: next } : prev));
      await onRefresh();
    } catch (err) {
      setEditIsActive(!next);
      setEditError(err instanceof Error ? err.message : 'Could not update link status.');
    } finally {
      setTogglingActive(false);
    }
  }

  async function handleDeleteConfirmed() {
    if (!editingLink || deleting) return;
    setDeleting(true);
    setEditError(null);
    try {
      await deleteOrderLink(restaurant.id, editingLink.id);
      await onRefresh();
      setEditingLink(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not delete link.');
    } finally {
      setDeleting(false);
    }
  }

  function renderPreviewLangSelector(
    lang: PreviewCardLang,
    setLang: (next: PreviewCardLang) => void
  ) {
    const selected = getPreviewLangOption(lang);
    const metaParts = [restaurant.cuisine, restaurant.city].filter(Boolean).join(' · ');
    const previewDesc = restaurant.tagline
      ? metaParts
        ? `${restaurant.tagline} (${metaParts}) — ${selected.onlineAction}`
        : `${restaurant.tagline} — ${selected.onlineAction}`
      : metaParts
        ? `${metaParts} — ${selected.onlineAction}`
        : selected.onlineAction;
    const hostLabel =
      typeof window !== 'undefined' && window.location.host
        ? window.location.host
        : 'tabletappos.vercel.app';

    return (
      <div className="space-y-2.5">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
          <Globe className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          <span>Preview Card Language</span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08]">
          {PREVIEW_LANG_OPTIONS.map((opt) => {
            const active = lang === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setLang(opt.id)}
                className={`min-h-[38px] px-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs border border-[#E5E3DC] dark:border-white/[0.1]'
                    : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Live Messenger-style Link Preview */}
        <div className="rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29]/80 border border-[#E5E3DC] dark:border-white/[0.08] px-3.5 py-3 space-y-1.5">
          <p className="text-xs sm:text-[13px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.75] break-words">
            {restaurant.name} — {selected.onlineSuffix}
          </p>
          <p className="text-[11px] sm:text-xs text-[#646873] dark:text-[#9499A6] leading-[1.85] break-words whitespace-pre-line">
            {previewDesc}
          </p>
          <p className="font-mono text-[10px] text-[#7C808B] dark:text-[#7A808E] pt-0.5 break-all">
            {hostLabel}
          </p>
        </div>
      </div>
    );
  }

  function renderExpiryFields(
    mode: ExpiryMode,
    setMode: (m: ExpiryMode) => void,
    presetId: string,
    setPresetId: (id: string) => void,
    durationVal: string,
    setDurationVal: (v: string) => void,
    durationUnit: DurationUnit,
    setDurationUnit: (u: DurationUnit) => void,
    dateTimeVal: string,
    setDateTimeVal: (v: string) => void
  ) {
    const previewMs = resolveExpiresAtMs(mode, presetId, durationVal, durationUnit, dateTimeVal);
    return (
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
          Link Expiry
        </label>

        <div className="inline-flex w-full p-0.5 bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl">
          {(
            [
              { id: 'preset', label: 'Presets' },
              { id: 'duration', label: 'Custom Duration' },
              { id: 'datetime', label: 'Exact Date' },
            ] as const
          ).map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`flex-1 min-h-[34px] px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                    : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {mode === 'preset' && (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {EXPIRY_PRESETS.map((preset) => {
              const active = presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPresetId(preset.id)}
                  className={`min-h-[38px] px-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] border-[#141720] dark:border-amber-400'
                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        )}

        {mode === 'duration' && (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <input
              type="number"
              min={1}
              max={999}
              step={1}
              inputMode="numeric"
              value={durationVal}
              onChange={(e) => setDurationVal(e.target.value)}
              placeholder="e.g. 2"
              className="min-h-[44px] px-3.5 text-base sm:text-sm font-mono font-bold bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
            />
            <select
              value={durationUnit}
              onChange={(e) => setDurationUnit(e.target.value as DurationUnit)}
              className="min-h-[44px] px-3 text-sm font-semibold bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
            >
              <option value="minutes">Minutes</option>
              <option value="hours">Hours</option>
              <option value="days">Days</option>
            </select>
          </div>
        )}

        {mode === 'datetime' && (
          <input
            type="datetime-local"
            value={dateTimeVal}
            min={formatDateTimeLocalInput(Date.now() + 60_000)}
            onChange={(e) => setDateTimeVal(e.target.value)}
            className="w-full min-h-[44px] px-3.5 text-base sm:text-sm font-mono bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
          />
        )}

        <p className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            {previewMs === null
              ? 'Enter a valid future expiry time.'
              : previewMs === 0
                ? 'This link stays open until you disable or delete it.'
                : `Valid until ${formatExpiryReadable(previewMs)}`}
          </span>
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-3">
      {/* Top Summary Strip */}
      <div className="flex items-center">
        <div className="grid grid-cols-2 gap-3 sm:gap-6 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl px-3.5 py-2 w-full">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">Active Links</p>
            <p className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
              {counts.active}
            </p>
          </div>
          <div className="border-l border-[#EFECE6] dark:border-white/[0.08] pl-3 sm:pl-5 min-w-0">
            <p className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">Expired / Off</p>
            <p className="font-mono text-sm font-bold tabular-nums text-[#646873] dark:text-[#9499A6] truncate">
              {counts.expired + counts.disabled}
            </p>
          </div>
        </div>
      </div>

      {/* Sticky Search + Create Link + Status Filters (pushes Main Header out) */}
      <div
        data-sticky-filter-bar="true"
        className="sticky top-0 z-20 shrink-0 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 py-2 bg-[#F5F4F0]/92 dark:bg-[#0B0D11]/92 backdrop-blur-xl border-b border-[#E5E3DC]/60 dark:border-white/[0.06] space-y-2.5"
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search links..."
              aria-label="Search links"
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

          <div className="flex items-center gap-2 shrink-0">
            {maxOrderLinks >= 0 && (
              <button
                type="button"
                onClick={() => onOpenUpgrade?.()}
                title={`${orderLinks.length} / ${maxOrderLinks} order links used on ${planName}`}
                className={`h-9 px-2.5 text-[11px] font-mono font-bold tabular-nums rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                  linkLimitReached
                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
                    : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                }`}
              >
                {orderLinks.length}/{maxOrderLinks}
              </button>
            )}
            <button
              type="button"
              onClick={openCreateSheet}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Create Link</span>
            </button>
          </div>
        </div>

        <div className="-mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: `All ${counts.total}` },
              { id: 'active', label: `Active ${counts.active}` },
              { id: 'expired', label: `Expired ${counts.expired}` },
              { id: 'disabled', label: `Disabled ${counts.disabled}` },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                    : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {linkChannelPaused && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            <span className="font-bold">Link Online Ordering is Off:</span> All shared online order links are currently paused in Ordering Channels.
          </p>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="h-8 px-3 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {linkLimitExceeded && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            <span className="font-bold">Plan Limit Active:</span> {orderLinks.length} links exist, which exceeds the {maxOrderLinks}-link limit on {planName}. Existing links remain accessible, but creating new links is paused until you upgrade or remove old links.
          </p>
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={() =>
                onOpenUpgrade(
                  `You have ${orderLinks.length} online order links, above the ${maxOrderLinks}-link limit on ${planName}. Upgrade to Pro for unlimited links.`
                )
              }
              className="h-8 px-3 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
            >
              Upgrade
            </button>
          )}
        </div>
      )}

      {/* Links List */}
      <div className="flex-1 flex flex-col min-h-[calc(var(--vvh,100dvh)-5rem)]">
      {loading && orderLinks.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-40 rounded-2xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08]"
            />
          ))}
        </div>
      ) : filteredLinks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <Link2 className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
              {orderLinks.length === 0 ? 'No online order links yet' : 'No matching links'}
            </h3>
            <p className="text-xs sm:text-sm text-[#646873] dark:text-[#9499A6] leading-relaxed">
              {orderLinks.length === 0
                ? 'Create a link with a custom expiry time to send to online customers. Orders placed through the link collect Name, Phone, and GPS location.'
                : 'Try adjusting your search or filter.'}
            </p>
          </div>
          {orderLinks.length === 0 && (
            <button
              type="button"
              onClick={openCreateSheet}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Link</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredLinks.map((link) => {
            const expired = isOrderLinkExpired(link, nowMs);
            const isDisabled = !link.isActive;
            const isCopied = copiedId === link.id;
            const stats = ordersByLinkCode.get(link.code.toUpperCase()) || {
              count: 0,
              total: 0,
              pendingCount: 0,
            };

            return (
              <article
                key={link.id}
                className={`rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors ${
                  isDisabled
                    ? 'bg-[#F5F4F0]/70 dark:bg-[#13161D]/60 border border-dashed border-[#C9C6BC] dark:border-white/[0.15]'
                    : expired
                      ? 'bg-white/80 dark:bg-[#13161D]/80 border border-rose-500/30'
                      : 'bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] tabular-nums">
                          {link.code}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                            isDisabled
                              ? 'bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6]'
                              : expired
                                ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {isDisabled ? 'Disabled' : expired ? 'Expired' : 'Active'}
                        </span>
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-[#4A4E59] dark:text-[#C8CCD6]">
                          {getPreviewLangOption(link.previewLang).shortLabel}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE] mt-1.5 truncate">
                        {link.label || 'Online Order Link'}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditSheet(link)}
                      aria-label={`Edit ${link.code}`}
                      className="w-8 h-8 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] text-[#4A4E59] dark:text-[#C8CCD6] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1 text-xs text-[#646873] dark:text-[#9499A6]">
                    <p className="flex items-center gap-1.5 font-mono text-[11px]">
                      <Clock
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isDisabled
                            ? 'text-[#7C808B]'
                            : expired
                              ? 'text-rose-500'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      />
                      <span className="truncate">
                        {link.expiresAtMs === 0
                          ? 'Never expires'
                          : expired
                            ? `Expired ${formatExpiryReadable(link.expiresAtMs)}`
                            : `${formatRemainingTime(link.expiresAtMs, nowMs)} · ${formatExpiryReadable(link.expiresAtMs)}`}
                      </span>
                    </p>

                    {stats.count > 0 && (
                      <p className="font-mono text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                        {stats.count} order{stats.count === 1 ? '' : 's'} ·{' '}
                        {formatCurrency(stats.total, restaurant.currency)}
                        {stats.pendingCount > 0 ? ` · ${stats.pendingCount} new` : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center gap-1.5">
                  {!isDisabled && !expired ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(link)}
                        className={`flex-1 h-9 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                          isCopied
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                            : 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11]'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 shrink-0" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShareLink(link)}
                        aria-label="Share link"
                        title="Share link"
                        className="h-9 w-9 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] border border-[#E5E3DC] dark:border-white/[0.08] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreviewOnlineOrder(link.id)}
                        aria-label="Preview online order page"
                        title="Preview"
                        className="h-9 w-9 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] border border-[#E5E3DC] dark:border-white/[0.08] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEditSheet(link)}
                      className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-bold bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] border border-[#E5E3DC] dark:border-white/[0.08] text-[#141720] dark:text-[#F5F3EE] rounded-xl transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>{expired ? 'Extend Expiry' : 'Re-enable Link'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>

      {/* Create Online Order Link Sheet */}
      <BottomSheet
        open={createOpen}
        onClose={() => {
          if (!creating) setCreateOpen(false);
        }}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel="Create Online Order Link"
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0"
        >
          <div>
            <h2 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
              Create Online Link
            </h2>
            <p className="text-xs text-[#646873] dark:text-[#9499A6] mt-0.5">
              Collects Name, Phone &amp; GPS on Place Order
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setCreateOpen(false)}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreateSubmit} className="p-5 pb-safe overflow-y-auto space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
              Label / Customer Note (Optional)
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.ORDER_LINK_LABEL_MAX}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. Ko Aung, Facebook Promo, VIP Delivery"
              className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
            />
          </div>

          {renderPreviewLangSelector(newPreviewLang, setNewPreviewLang)}

          {renderExpiryFields(
            newExpiryMode,
            setNewExpiryMode,
            newPresetId,
            setNewPresetId,
            newDurationVal,
            setNewDurationVal,
            newDurationUnit,
            setNewDurationUnit,
            newDateTime,
            setNewDateTime
          )}

          {createError && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
              {createError}
            </p>
          )}

          <button
            type="submit"
            disabled={creating}
            className="w-full min-h-[48px] py-3 px-4 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <Link2 className="w-4 h-4" />
            <span>{creating ? 'Creating...' : 'Create & Copy Link'}</span>
          </button>
        </form>
      </BottomSheet>

      {/* Edit Online Order Link Sheet */}
      <BottomSheet
        open={Boolean(editingLink)}
        onClose={() => {
          if (!savingEdit && !deleting) setEditingLink(null);
        }}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel="Edit Online Order Link"
      >
        {editingLink && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
                    Edit Link
                  </h2>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]">
                    {editingLink.code}
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setEditingLink(null)}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 pb-safe overflow-y-auto space-y-4">
              {/* Active / Temporarily Disabled toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={editIsActive}
                disabled={togglingActive}
                onClick={() => void handleQuickToggleActive(editingLink)}
                className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                  editIsActive
                    ? 'bg-emerald-500/8 border-emerald-500/25'
                    : 'bg-[#F5F4F0] dark:bg-[#1B1F29] border-dashed border-[#C9C6BC] dark:border-white/[0.15]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {editIsActive ? 'Link Enabled' : 'Link Temporarily Disabled'}
                  </p>
                  <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
                    {editIsActive
                      ? 'Customers with this link can place online orders until expiry.'
                      : 'Paused for now. Past orders stay intact and you can re-enable anytime.'}
                  </p>
                </div>
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    editIsActive ? 'bg-emerald-600' : 'bg-[#C9C6BC] dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      editIsActive ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>

              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
                  Label / Customer Note
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.ORDER_LINK_LABEL_MAX}
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  placeholder="Optional label"
                  className="w-full min-h-[44px] px-3.5 text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
                />
              </div>

              {renderPreviewLangSelector(editPreviewLang, setEditPreviewLang)}

              {renderExpiryFields(
                editExpiryMode,
                setEditExpiryMode,
                editPresetId,
                setEditPresetId,
                editDurationVal,
                setEditDurationVal,
                editDurationUnit,
                setEditDurationUnit,
                editDateTime,
                setEditDateTime
              )}

              {editError && (
                <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
                  {editError}
                </p>
              )}

              <button
                type="submit"
                disabled={savingEdit}
                className="w-full min-h-[48px] py-3 px-4 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>

              <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06]">
                {confirmDelete ? (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-2">
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                      Delete this link? Past orders remain in Orders History.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => setConfirmDelete(false)}
                        className="h-9 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg cursor-pointer"
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => void handleDeleteConfirmed()}
                        className="h-9 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-lg disabled:opacity-50 cursor-pointer"
                      >
                        {deleting ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Link</span>
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </BottomSheet>
    </div>
  );
}
