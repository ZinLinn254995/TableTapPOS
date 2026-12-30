import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Download,
  Link2,
  Minus,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  formatCurrency,
  getAllowedTableIdsByPlan,
  isQrOrderingEnabled,
  type DiningTable,
  type Order,
  type PlanConfig,
  type Restaurant,
} from '../types';
import { t } from '../i18n';
import {
  createDiningTable,
  deleteDiningTable,
  seedSampleTables,
  toggleDiningTableActive,
  updateDiningTable,
} from '../services/firestoreService';
import { BottomSheet } from './BottomSheet';
import { CreatableSelectField } from './CreatableSelectField';
import { buildTableMenuUrl, copyTextToClipboard, prewarmSharePreview } from '../utils/menuLink';

interface OwnerTablesQrPanelProps {
  restaurant: Restaurant;
  ownerId: string;
  tables: DiningTable[];
  orders: Order[];
  onRefresh: () => Promise<void>;
  onTakeTableOrder: (tableCode: string) => void;
  activePlan?: PlanConfig;
  onOpenUpgrade?: (reason?: string) => void;
  onOpenSettings?: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function formatTableElapsed(oldestMs: number | null, nowMs: number): string | null {
  if (!oldestMs) return null;
  const diffMin = Math.max(0, Math.floor((nowMs - oldestMs) / 60000));
  if (diffMin < 1) return 'Now';
  if (diffMin < 60) return `${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function OwnerTablesQrPanel({
  restaurant,
  ownerId,
  tables,
  orders,
  onRefresh,
  onTakeTableOrder,
  activePlan,
  onOpenUpgrade,
  onOpenSettings,
}: OwnerTablesQrPanelProps) {
  const qrChannelPaused = !isQrOrderingEnabled(restaurant);
  const maxTables = activePlan?.maxTablesPerShop ?? -1;
  const tableLimitReached = maxTables >= 0 && tables.length >= maxTables;
  const allowedTableIds = useMemo(
    () => getAllowedTableIdsByPlan(tables, maxTables),
    [tables, maxTables]
  );
  const pausedTableCount = useMemo(() => {
    if (!allowedTableIds) return 0;
    return tables.filter((tbl) => tbl.isActive && !allowedTableIds.has(tbl.id)).length;
  }, [tables, allowedTableIds]);
  const allowQrDownload = activePlan?.features.allowQrPosterDownload ?? true;
  const planName = activePlan?.name || 'Free Plan';

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [code, setCode] = useState(`T-0${tables.length + 1}`);
  const [label, setLabel] = useState(`Table ${tables.length + 1}`);
  const [seats, setSeats] = useState(4);
  const [zone, setZone] = useState('Main Hall');
  const [adding, setAdding] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [qrTable, setQrTable] = useState<DiningTable | null>(null);
  const [tableDialogTab, setTableDialogTab] = useState<'qr' | 'edit'>('qr');
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [qrBlob, setQrBlob] = useState<Blob | null>(null);
  const [savingQr, setSavingQr] = useState(false);
  const [qrSavedNotice, setQrSavedNotice] = useState(false);
  const [copiedModalLink, setCopiedModalLink] = useState(false);
  const [copiedTileTableId, setCopiedTileTableId] = useState<string | null>(null);
  const [confirmDeleteTable, setConfirmDeleteTable] = useState(false);
  const [deletingTable, setDeletingTable] = useState(false);

  const [editCode, setEditCode] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editSeats, setEditSeats] = useState(4);
  const [editZone, setEditZone] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSavedNotice, setEditSavedNotice] = useState(false);

  const [tableSearch, setTableSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hiddenSvgWrapRef = useRef<HTMLDivElement | null>(null);
  const modalCopyTimerRef = useRef<number | null>(null);
  const tileCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => {
      window.clearInterval(timer);
      if (modalCopyTimerRef.current !== null) window.clearTimeout(modalCopyTimerRef.current);
      if (tileCopyTimerRef.current !== null) window.clearTimeout(tileCopyTimerRef.current);
    };
  }, []);

  function buildTableUrl(tableCode: string): string {
    return buildTableMenuUrl(restaurant.id, tableCode);
  }

  async function handleCopyTableLink(tableCode: string, source: 'modal' | string) {
    const url = buildTableUrl(tableCode);
    prewarmSharePreview(restaurant.id, { tableCode });
    const ok = await copyTextToClipboard(url);
    if (!ok) return;
    if (source === 'modal') {
      setCopiedModalLink(true);
      if (modalCopyTimerRef.current !== null) window.clearTimeout(modalCopyTimerRef.current);
      modalCopyTimerRef.current = window.setTimeout(() => {
        setCopiedModalLink(false);
        modalCopyTimerRef.current = null;
      }, 2200);
    } else {
      setCopiedTileTableId(source);
      if (tileCopyTimerRef.current !== null) window.clearTimeout(tileCopyTimerRef.current);
      tileCopyTimerRef.current = window.setTimeout(() => {
        setCopiedTileTableId((prev) => (prev === source ? null : prev));
        tileCopyTimerRef.current = null;
      }, 2200);
    }
  }

  const tableActivity = useMemo(() => {
    const map = new Map<
      string,
      { count: number; total: number; hasPending: boolean; oldestMs: number | null }
    >();
    for (const order of orders) {
      if (
        order.status === 'pending' ||
        order.status === 'preparing' ||
        order.status === 'ready' ||
        order.status === 'served'
      ) {
        const key = order.tableCode.toUpperCase();
        const prev = map.get(key) || {
          count: 0,
          total: 0,
          hasPending: false,
          oldestMs: null,
        };
        const orderMs =
          order.createdAt && typeof order.createdAt.toDate === 'function'
            ? order.createdAt.toDate().getTime()
            : null;
        const oldestMs =
          orderMs === null
            ? prev.oldestMs
            : prev.oldestMs === null
              ? orderMs
              : Math.min(prev.oldestMs, orderMs);

        map.set(key, {
          count: prev.count + 1,
          total: prev.total + order.totalAmount,
          hasPending: prev.hasPending || order.status === 'pending',
          oldestMs,
        });
      }
    }
    return map;
  }, [orders]);

  const uniqueZones = useMemo(() => {
    const set = new Set<string>();
    for (const tbl of tables) {
      const z = (tbl.zone || '').trim();
      if (z) set.add(z);
    }
    return Array.from(set);
  }, [tables]);

  const filteredTables = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return tables.filter((tbl) => {
      if (zoneFilter !== 'ALL' && (tbl.zone || '').trim() !== zoneFilter) return false;
      if (!q) return true;
      return (
        tbl.code.toLowerCase().includes(q) ||
        tbl.label.toLowerCase().includes(q) ||
        (tbl.zone || '').toLowerCase().includes(q)
      );
    });
  }, [tables, zoneFilter, tableSearch]);

  // Render high-resolution QR Card PNG in Modern Bistro Slate & Burnished Gold style
  useEffect(() => {
    if (!qrTable) {
      setQrPreviewUrl(null);
      setQrBlob(null);
      setQrSavedNotice(false);
      setCopiedModalLink(false);
      setConfirmDeleteTable(false);
      return;
    }

    let cancelled = false;
    const frameId = window.requestAnimationFrame(() => {
      const svgEl = hiddenSvgWrapRef.current?.querySelector('svg');
      if (!svgEl) return;

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svgEl);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);

      const qrImg = new Image();
      qrImg.onload = () => {
        URL.revokeObjectURL(svgUrl);
        if (cancelled) return;

        const W = 900;
        const H = 1140;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#F5F4F0';
        ctx.fillRect(0, 0, W, H);

        ctx.save();
        drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 40);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#E5E3DC';
        ctx.stroke();
        ctx.clip();

        // Deep Bistro Slate Header + Burnished Gold Band
        ctx.fillStyle = '#141720';
        ctx.fillRect(40, 40, W - 80, 196);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(40, 236, W - 80, 8);

        ctx.fillStyle = '#F5F3EE';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const shopTitle = restaurant.name || 'Table Tap';
        const titleSize = shopTitle.length > 22 ? 38 : 46;
        ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(shopTitle, W / 2, 120, W - 160);

        if (restaurant.cuisine) {
          ctx.fillStyle = 'rgba(245, 243, 238, 0.72)';
          ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(restaurant.cuisine, W / 2, 182, W - 160);
        }

        ctx.fillStyle = '#141720';
        ctx.font = '700 56px "JetBrains Mono", "Plus Jakarta Sans", monospace';
        ctx.fillText(qrTable.code, W / 2, 322, W - 160);

        ctx.fillStyle = '#646873';
        ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
        const subLabel =
          qrTable.label && qrTable.label !== qrTable.code
            ? `${qrTable.label}${qrTable.zone ? ` · ${qrTable.zone}` : ''}`
            : qrTable.zone || '';
        if (subLabel) {
          ctx.fillText(subLabel, W / 2, 378, W - 160);
        }

        const qrBoxSize = 510;
        const qrBoxX = (W - qrBoxSize) / 2;
        const qrBoxY = 428;
        drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#E5E3DC';
        ctx.stroke();

        const qrDrawSize = 446;
        ctx.drawImage(
          qrImg,
          qrBoxX + (qrBoxSize - qrDrawSize) / 2,
          qrBoxY + (qrBoxSize - qrDrawSize) / 2,
          qrDrawSize,
          qrDrawSize
        );

        ctx.fillStyle = '#141720';
        ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(t.scanToOrder, W / 2, 998, W - 160);

        ctx.fillStyle = '#646873';
        ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`${t.brand} · ${t.noLoginNeededShort}`, W / 2, 1046, W - 160);

        ctx.restore();

        canvas.toBlob(
          (blob) => {
            if (cancelled || !blob) return;
            setQrBlob(blob);
            setQrPreviewUrl(canvas.toDataURL('image/png'));
          },
          'image/png',
          1
        );
      };
      qrImg.onerror = () => {
        URL.revokeObjectURL(svgUrl);
      };
      qrImg.src = svgUrl;
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
    };
  }, [qrTable, restaurant.name, restaurant.cuisine, t.brand, t.noLoginNeededShort, t.scanToOrder]);

  async function handleSaveQrToGallery() {
    if (!qrTable || !qrBlob || savingQr) return;
    setSavingQr(true);
    setQrSavedNotice(false);
    const filename = `${restaurant.name.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() || 'table-tap'}-${qrTable.code}-QR.png`;

    try {
      const file = new File([qrBlob], filename, { type: 'image/png' });
      const ua = navigator.userAgent || '';
      const isIOS =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

      if (
        isIOS &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `${restaurant.name} - ${qrTable.code} QR`,
        });
        setQrSavedNotice(true);
        setTimeout(() => setQrSavedNotice(false), 3000);
        return;
      }

      const downloadUrl = URL.createObjectURL(qrBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);

      setQrSavedNotice(true);
      setTimeout(() => setQrSavedNotice(false), 3000);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    } finally {
      setSavingQr(false);
    }
  }

  function openAddSheet() {
    if (tableLimitReached) {
      onOpenUpgrade?.(
        `You reached the ${maxTables} tables limit per shop on ${planName}. Upgrade to Pro to add more tables.`
      );
      return;
    }
    const nextNum = tables.length + 1;
    setCode(nextNum < 10 ? `T-0${nextNum}` : `T-${nextNum}`);
    setLabel(`Table ${nextNum}`);
    setSeats(4);
    setZone(uniqueZones[0] || 'Main Hall');
    setError(null);
    setAddSheetOpen(true);
  }

  async function handleAddTable(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || adding) return;
    setAdding(true);
    setError(null);
    try {
      await createDiningTable(restaurant.id, ownerId, {
        code,
        label: label || code,
        seats: seats || 4,
        zone,
      });
      await onRefresh();
      setAddSheetOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add table');
    } finally {
      setAdding(false);
    }
  }

  async function handleSeedTables() {
    if (seeding) return;
    if (tableLimitReached) {
      onOpenUpgrade?.(
        `You reached the ${maxTables} tables limit per shop on ${planName}. Upgrade to Pro to add more tables.`
      );
      return;
    }
    setSeeding(true);
    try {
      const remainingSlots = maxTables >= 0 ? Math.max(0, maxTables - tables.length) : undefined;
      await seedSampleTables(restaurant.id, ownerId, remainingSlots);
      await onRefresh();
    } finally {
      setSeeding(false);
    }
  }

  function openTableDialog(table: DiningTable) {
    setQrTable(table);
    setTableDialogTab('qr');
    setEditCode(table.code);
    setEditLabel(table.label);
    setEditSeats(table.seats || 4);
    setEditZone(table.zone || '');
    setEditError(null);
    setEditSavedNotice(false);
    setConfirmDeleteTable(false);
    setDeletingTable(false);
  }

  async function handleUpdateTable(e: React.FormEvent) {
    e.preventDefault();
    if (!qrTable || !editCode.trim() || savingEdit) return;
    setSavingEdit(true);
    setEditError(null);
    setEditSavedNotice(false);
    try {
      const updated = await updateDiningTable(restaurant.id, qrTable.id, {
        code: editCode,
        label: editLabel || editCode,
        seats: editSeats || 4,
        zone: editZone,
        isActive: qrTable.isActive,
      });
      setQrTable({
        ...qrTable,
        code: updated.code,
        label: updated.label,
        seats: updated.seats,
        zone: updated.zone,
        isActive: updated.isActive,
      });
      setEditCode(updated.code);
      setEditLabel(updated.label);
      setEditSeats(updated.seats);
      setEditZone(updated.zone);
      setEditSavedNotice(true);
      setTimeout(() => setEditSavedNotice(false), 2500);
      await onRefresh();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not update table');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleTableActive(table: DiningTable) {
    if (togglingActive) return;
    const nextActive = !table.isActive;
    setTogglingActive(true);
    setEditError(null);
    setEditSavedNotice(false);
    setQrTable({ ...table, isActive: nextActive });
    try {
      await toggleDiningTableActive(restaurant.id, table.id, nextActive);
      await onRefresh();
    } catch (err) {
      setQrTable({ ...table, isActive: table.isActive });
      setEditError(err instanceof Error ? err.message : 'Could not update table status');
    } finally {
      setTogglingActive(false);
    }
  }

  async function handleDeleteTable(table: DiningTable) {
    if (deletingTable) return;
    setDeletingTable(true);
    setEditError(null);
    try {
      await deleteDiningTable(restaurant.id, table.id);
      setQrTable(null);
      setConfirmDeleteTable(false);
      await onRefresh();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not delete table');
    } finally {
      setDeletingTable(false);
    }
  }

  function renderTableTile(table: DiningTable) {
    const isDisabledByOwner = !table.isActive;
    const isPausedByPlan =
      table.isActive && allowedTableIds !== null && !allowedTableIds.has(table.id);
    const active = tableActivity.get(table.code.toUpperCase());
    const isOccupied = Boolean(active);
    const hasPending = Boolean(active?.hasPending);
    const elapsed = active ? formatTableElapsed(active.oldestMs, nowMs) : null;
    const zoneName = (table.zone || '').trim();

    const cardSurfaceClass = isDisabledByOwner
      ? 'bg-[#F5F4F0]/80 dark:bg-[#101319] border-[#D8D4CA] dark:border-white/[0.08] border-dashed opacity-70 hover:opacity-95'
      : isPausedByPlan
        ? 'bg-white/75 dark:bg-[#13161D]/75 border-amber-500/35 dark:border-amber-400/25 opacity-75'
        : isOccupied
          ? hasPending
            ? 'bg-white dark:bg-[#13161D] border-amber-500/50 dark:border-amber-400/40 hover:border-amber-500 shadow-[0_2px_12px_rgba(245,158,11,0.08)] dark:shadow-none'
            : 'bg-white dark:bg-[#13161D] border-emerald-500/45 dark:border-emerald-400/35 hover:border-emerald-500 shadow-[0_2px_12px_rgba(16,185,129,0.06)] dark:shadow-none'
          : 'bg-white dark:bg-[#13161D] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 dark:hover:border-amber-400/35';

    const topAccentClass = isDisabledByOwner
      ? 'bg-[#C8CCD6] dark:bg-white/15'
      : isPausedByPlan
        ? 'bg-amber-500/50'
        : isOccupied
          ? hasPending
            ? 'bg-amber-500'
            : 'bg-emerald-500'
          : 'bg-[#ECEAE3] dark:bg-white/[0.06] group-hover:bg-amber-500/50';

    const handleTileActivate = () => {
      if (isDisabledByOwner) {
        openTableDialog(table);
        setTableDialogTab('edit');
        return;
      }
      if (isPausedByPlan) {
        onOpenUpgrade?.(
          `Table ${table.code} is temporarily paused because ${planName} allows up to ${maxTables} active tables. Your table data is preserved — upgrade to Pro to reopen guest QR ordering.`
        );
        return;
      }
      onTakeTableOrder(table.code);
    };

    return (
      <div
        key={table.id}
        role="button"
        tabIndex={0}
        onClick={handleTileActivate}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleTileActivate();
          }
        }}
        aria-label={
          isDisabledByOwner
            ? `Table ${table.code} temporarily disabled — click to manage`
            : isPausedByPlan
              ? `Table ${table.code} temporarily paused by plan limit`
              : `Open menu order for ${table.code}`
        }
        className={`group relative overflow-hidden rounded-2xl border flex flex-col justify-between text-left cursor-pointer active:scale-[0.985] transition-all ${cardSurfaceClass}`}
      >
        {/* Top Status Hairline */}
        <div className={`h-[3px] w-full transition-colors ${topAccentClass}`} />

        <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5">
          {/* Code Badge + QR Trigger */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-lg font-mono text-xs sm:text-[13px] font-bold tracking-tight tabular-nums ${
                isDisabledByOwner
                  ? 'bg-[#E7E4DC] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6]'
                  : isOccupied
                    ? hasPending
                      ? 'bg-amber-500 text-[#0B0D11]'
                      : 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-[#0B0D11]'
                    : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08]'
              }`}
            >
              {table.code}
            </span>

            <div className="flex items-center gap-1 shrink-0">
              {!isPausedByPlan && !isDisabledByOwner && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleCopyTableLink(table.code, table.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                    }
                  }}
                  aria-label={`Copy ordering link for ${table.code}`}
                  title={copiedTileTableId === table.id ? t.copied : t.copyLink}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    copiedTileTableId === table.id
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] text-[#646873] dark:text-[#9499A6] hover:text-amber-600 dark:hover:text-amber-400'
                  }`}
                >
                  {copiedTileTableId === table.id ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openTableDialog(table);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                  }
                }}
                aria-label={`Manage ${table.code} and QR code`}
                title="QR Code & Edit Table"
                className="w-8 h-8 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] text-[#646873] dark:text-[#9499A6] hover:text-amber-600 dark:hover:text-amber-400 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary Info */}
          {active ? (
            <div className="min-w-0 space-y-0.5">
              <p className="font-mono text-base sm:text-lg font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE] tabular-nums leading-snug truncate">
                {formatCurrency(active.total, restaurant.currency)}
              </p>
              <p className="text-xs font-medium text-[#646873] dark:text-[#9499A6] truncate">
                {table.label}
              </p>
            </div>
          ) : (
            <div className="min-w-0 space-y-0.5">
              <p className="text-[13.5px] sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] truncate leading-[1.7]">
                {table.label}
              </p>
              <p className="text-[11.5px] text-[#646873] dark:text-[#9499A6] truncate">
                {zoneName || 'Main Dining'}
              </p>
            </div>
          )}

          {/* Footer Status / Seat Strip */}
          <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-2 text-[11px]">
            {isDisabledByOwner ? (
              <>
                <span className="font-mono font-medium text-[#646873] dark:text-[#9499A6] tabular-nums truncate">
                  {table.seats} seats
                </span>
                <span className="font-semibold text-[#646873] dark:text-[#9499A6] shrink-0">
                  Disabled
                </span>
              </>
            ) : isPausedByPlan ? (
              <>
                <span className="font-mono font-medium text-[#646873] dark:text-[#9499A6] tabular-nums truncate">
                  {table.seats} seats
                </span>
                <span className="font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                  Paused · Plan
                </span>
              </>
            ) : active ? (
              <>
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      hasPending ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />
                  <span
                    className={`font-semibold truncate ${
                      hasPending
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {hasPending ? 'Pending' : 'Active'} · {active.count}
                  </span>
                </span>
                {elapsed && (
                  <span className="font-mono font-semibold text-[#7C808B] dark:text-[#9499A6] tabular-nums shrink-0">
                    {elapsed}
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="font-mono font-medium text-[#646873] dark:text-[#9499A6] tabular-nums truncate">
                  {table.seats} seats
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                  <Plus className="w-3 h-3 stroke-[2.5]" />
                  <span>Order</span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const hasActiveFilters = Boolean(tableSearch.trim()) || zoneFilter !== 'ALL';

  function clearAllFilters() {
    setTableSearch('');
    setZoneFilter('ALL');
  }

  const inputClass =
    'w-full min-h-[48px] px-3.5 py-1.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors';

  return (
    <div className="flex-1 flex flex-col space-y-3">
      {/* Sticky Controls: Search + Compact Add Bar + Zone Tabs (pushes Main Header out) */}
      <div
        data-sticky-filter-bar="true"
        className="sticky top-0 z-20 shrink-0 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 py-2 bg-[#F5F4F0]/92 dark:bg-[#0B0D11]/92 backdrop-blur-xl border-b border-[#E5E3DC]/60 dark:border-white/[0.06] space-y-2.5"
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Search tables..."
              aria-label="Search tables"
              className="w-full h-9 pl-9 pr-8 text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
            />
            {tableSearch && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setTableSearch('')}
                className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {maxTables >= 0 && (
              <button
                type="button"
                onClick={() => onOpenUpgrade?.()}
                title={`${tables.length} / ${maxTables} tables used on ${planName}`}
                className={`h-9 px-2.5 text-[11px] font-mono font-bold tabular-nums rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                  tableLimitReached
                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
                    : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                }`}
              >
                {tables.length}/{maxTables}
              </button>
            )}
            <button
              type="button"
              onClick={openAddSheet}
              className="h-9 inline-flex items-center justify-center gap-1 px-3 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors whitespace-nowrap cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Compact Zone Tabs */}
        {tables.length > 0 && uniqueZones.length > 1 && (
          <div className="-mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setZoneFilter('ALL')}
              className={`h-8 px-2.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                zoneFilter === 'ALL'
                  ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                  : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
              }`}
            >
              All Zones
            </button>
            {uniqueZones.map((zName) => {
              const active = zoneFilter === zName;
              return (
                <button
                  key={zName}
                  type="button"
                  onClick={() => setZoneFilter(zName)}
                  className={`h-8 px-2.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] font-semibold'
                      : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
                  }`}
                >
                  {zName}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {qrChannelPaused && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <span className="font-bold">QR Table Ordering is Off:</span> Table QR scans and Call Staff are currently paused in Ordering Channels.
          </p>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="h-8 px-3 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {/* Plan Limit Pause Notice (non-destructive) */}
      {pausedTableCount > 0 && (
        <div className="rounded-2xl bg-amber-500/12 border border-amber-500/35 px-3.5 py-2.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <span className="font-bold">Plan Limit Active:</span> Only your oldest {maxTables}{' '}
            active tables accept guest QR orders on {planName}.{' '}
            <span className="font-semibold">{pausedTableCount} extra table(s)</span> are safely
            preserved and temporarily paused until you renew Pro.
          </p>
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={() =>
                onOpenUpgrade(
                  `${pausedTableCount} table(s) are temporarily paused above the ${maxTables}-table limit on ${planName}. Upgrade to Pro to reactivate all tables.`
                )
              }
              className="h-8 px-3 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
            >
              Upgrade
            </button>
          )}
        </div>
      )}

      {/* Unified Spatial Floor Grid */}
      <div
        className={`flex-1 flex flex-col ${
          tables.length > 0 ? 'min-h-[calc(var(--vvh,100dvh)-6rem)]' : ''
        }`}
      >
      {tables.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-3">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <p className="text-sm text-[#646873] dark:text-[#9499A6] max-w-md mx-auto mb-5">
            No dining tables added yet. Add a table or generate 4 starter tables to begin.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={openAddSheet}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-4 text-xs sm:text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addTableBtn}</span>
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedTables}
              className="h-10 px-4 text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              {seeding ? t.loadingSample : t.loadSampleTablesBtn}
            </button>
          </div>
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-10 h-10 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#7C808B] dark:text-[#7A808E] flex items-center justify-center mx-auto mb-2.5">
            <Search className="w-4 h-4" />
          </div>
          <p className="text-sm font-medium text-[#141720] dark:text-[#F5F3EE] mb-3">
            No tables match the current filter.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="h-9 px-3.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] rounded-lg cursor-pointer transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {filteredTables.map((table) => renderTableTile(table))}
        </div>
      )}
      </div>

      {qrTable && (
        <div
          ref={hiddenSvgWrapRef}
          aria-hidden="true"
          className="fixed -left-[9999px] -top-[9999px] pointer-events-none"
        >
          <QRCodeSVG
            value={buildTableUrl(qrTable.code)}
            size={520}
            level="H"
            fgColor="#141720"
            bgColor="#FFFFFF"
          />
        </div>
      )}

      {/* Table Detail Dialog: QR Code + Edit / Delete CRUD */}
      <BottomSheet
        open={Boolean(qrTable)}
        onClose={() => setQrTable(null)}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={qrTable ? `${qrTable.code} ${t.tableLabel}` : 'Table details'}
      >
        {qrTable && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-1 rounded-xl bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] font-mono text-sm font-bold tabular-nums shrink-0">
                  {qrTable.code}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                      {qrTable.label}
                    </h3>
                    {!qrTable.isActive && (
                      <span className="px-1.5 py-0.5 rounded bg-[#ECEAE3] dark:bg-[#1B1F29] text-[10px] font-bold text-[#646873] dark:text-[#9499A6] uppercase tracking-wide shrink-0 leading-none">
                        Disabled
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                    {qrTable.seats} seats
                    {qrTable.zone ? ` · ${qrTable.zone}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setQrTable(null)}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 pt-3.5 pb-2 shrink-0">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-xl">
                <button
                  type="button"
                  onClick={() => setTableDialogTab('qr')}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    tableDialogTab === 'qr'
                      ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                      : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>QR Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTableDialogTab('edit')}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    tableDialogTab === 'edit'
                      ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                      : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>Edit Table</span>
                </button>
              </div>
            </div>

            {tableDialogTab === 'qr' ? (
              <>
                <div className="px-5 py-3.5 overflow-y-auto overscroll-contain flex flex-col items-center">
                  {qrPreviewUrl ? (
                    <img
                      src={qrPreviewUrl}
                      alt={`${restaurant.name} ${qrTable.code} QR Code`}
                      className="w-full max-w-[250px] rounded-2xl border border-[#E5E3DC] dark:border-white/[0.1] shadow-xs"
                    />
                  ) : (
                    <div className="w-full max-w-[250px] aspect-[900/1140] rounded-2xl bg-[#F5F4F0] border border-[#E5E3DC] flex flex-col items-center justify-center p-6">
                      <QRCodeSVG
                        value={buildTableUrl(qrTable.code)}
                        size={172}
                        level="H"
                        fgColor="#141720"
                        bgColor="#FFFFFF"
                      />
                    </div>
                  )}

                  <p className="text-xs text-[#646873] dark:text-[#9499A6] text-center mt-3 leading-relaxed">
                    Save this QR card image or copy the table link to share anytime
                  </p>

                  <div className="w-full mt-3 px-3 py-2 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] flex items-center gap-2">
                    <Link2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="font-mono text-[11px] text-[#4A4E59] dark:text-[#C8CCD6] truncate flex-1 select-all">
                      {buildTableUrl(qrTable.code)}
                    </span>
                  </div>
                </div>

                <div className="px-5 py-4 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] shrink-0 space-y-2.5">
                  {allowQrDownload ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyTableLink(qrTable.code, 'modal')}
                        className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-3 py-3 text-xs sm:text-sm font-bold rounded-xl border active:scale-[0.98] transition-all cursor-pointer ${
                          copiedModalLink
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                            : 'bg-white dark:bg-[#13161D] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border-[#E5E3DC] dark:border-white/[0.12]'
                        }`}
                      >
                        {copiedModalLink ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" />
                            <span>{t.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span>{t.copyLink}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={!qrBlob || savingQr}
                        onClick={handleSaveQrToGallery}
                        className="min-h-[46px] inline-flex items-center justify-center gap-2 px-3 py-3 text-xs sm:text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
                      >
                        {qrSavedNotice ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-4 h-4 shrink-0" />
                            <span>Save QR</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleCopyTableLink(qrTable.code, 'modal')}
                        className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border active:scale-[0.98] transition-all cursor-pointer ${
                          copiedModalLink
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                            : 'bg-white dark:bg-[#13161D] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border-[#E5E3DC] dark:border-white/[0.12]'
                        }`}
                      >
                        {copiedModalLink ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" />
                            <span>{t.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span>{t.copyLink}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenUpgrade?.(
                            `Print-ready QR card downloads are disabled on ${planName}. Upgrade to Pro to save QR cards.`
                          )
                        }
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#F5F3EE] bg-[#141720] dark:bg-amber-400 dark:text-[#0B0D11] hover:opacity-90 rounded-xl transition-all cursor-pointer"
                      >
                        <span>Upgrade to Pro to Download QR Card</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <form
                onSubmit={handleUpdateTable}
                className="px-5 pt-2.5 pb-5 pb-safe overflow-y-auto overscroll-contain space-y-4"
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={qrTable.isActive}
                  disabled={togglingActive}
                  onClick={() => void handleToggleTableActive(qrTable)}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] flex items-center justify-between gap-3 text-left hover:border-amber-500/40 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE]">
                      {qrTable.isActive ? 'Table Enabled' : 'Table Temporarily Disabled'}
                    </p>
                    <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5 leading-[1.7]">
                      {qrTable.isActive
                        ? 'Guests can scan this table QR & place orders'
                        : 'QR ordering paused for this table — data & QR stay saved'}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                      qrTable.isActive
                        ? 'bg-emerald-600 justify-end'
                        : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                      Code (T-01) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.TABLE_CODE_MAX}
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value)}
                      placeholder="T-01"
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                      Seats
                    </label>
                    <div className="min-h-[46px] p-1 bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl flex items-center justify-between">
                      <button
                        type="button"
                        aria-label="Decrease seats"
                        onClick={() => setEditSeats((s) => Math.max(1, s - 1))}
                        className="w-9 h-9 rounded-lg bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shadow-xs active:scale-95 transition-transform cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                        {editSeats}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase seats"
                        onClick={() => setEditSeats((s) => Math.min(30, s + 1))}
                        className="w-9 h-9 rounded-lg bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                    Table Label *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.TABLE_LABEL_MAX}
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <CreatableSelectField
                  key={qrTable.id}
                  label="Zone / Area"
                  allowEmpty
                  value={editZone}
                  onChange={setEditZone}
                  options={uniqueZones.length > 0 ? uniqueZones : ['Main Hall', 'Window', 'VIP Room']}
                  maxLength={BLUEPRINT_LIMITS.TABLE_ZONE_MAX}
                  newPlaceholder="Enter new zone (e.g. Patio)..."
                />

                {editError && (
                  <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
                    {editError}
                  </p>
                )}

                {editSavedNotice && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>Table details updated</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingEdit || !editCode.trim()}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{savingEdit ? t.saving : 'Save Changes'}</span>
                </button>

                <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06]">
                  {confirmDeleteTable ? (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        Delete this table?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingTable}
                          onClick={() => setConfirmDeleteTable(false)}
                          className="min-h-[36px] px-3 py-1 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          disabled={deletingTable}
                          onClick={() => handleDeleteTable(qrTable)}
                          className="min-h-[36px] px-3 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg cursor-pointer"
                        >
                          {t.deleteItem}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTable(true)}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete this table</span>
                    </button>
                  )}
                </div>
              </form>
            )}
          </>
        )}
      </BottomSheet>

      {/* Add Table Bottom Sheet */}
      <BottomSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={t.addTableBtn}
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">{t.addTableBtn}</h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setAddSheetOpen(false)}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleAddTable}
          className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-4"
        >
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                Code (T-01) *
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.TABLE_CODE_MAX}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="T-01"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                Seats
              </label>
              <div className="min-h-[46px] p-1 bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Decrease seats"
                  onClick={() => setSeats((s) => Math.max(1, s - 1))}
                  className="w-9 h-9 rounded-lg bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shadow-xs active:scale-95 transition-transform cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                  {seats}
                </span>
                <button
                  type="button"
                  aria-label="Increase seats"
                  onClick={() => setSeats((s) => Math.min(30, s + 1))}
                  className="w-9 h-9 rounded-lg bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
              Table Label *
            </label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.TABLE_LABEL_MAX}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className={inputClass}
            />
          </div>

          <CreatableSelectField
            key={`add-zone-${addSheetOpen}`}
            label="Zone / Area"
            allowEmpty
            value={zone}
            onChange={setZone}
            options={uniqueZones.length > 0 ? uniqueZones : ['Main Hall', 'Window', 'VIP Room']}
            maxLength={BLUEPRINT_LIMITS.TABLE_ZONE_MAX}
            newPlaceholder="Enter new zone (e.g. Patio)..."
          />

          {error && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAddSheetOpen(false)}
              className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] rounded-xl cursor-pointer transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={adding || !code.trim()}
              className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{adding ? t.saving : t.addTableBtn}</span>
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
