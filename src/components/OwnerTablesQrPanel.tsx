import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Download,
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
  type DiningTable,
  type Lang,
  type Order,
  type Restaurant,
} from '../types';
import { copy } from '../i18n';
import {
  createDiningTable,
  deleteDiningTable,
  seedSampleTables,
  updateDiningTable,
} from '../services/firestoreService';
import { BottomSheet } from './BottomSheet';

interface OwnerTablesQrPanelProps {
  restaurant: Restaurant;
  ownerId: string;
  tables: DiningTable[];
  orders: Order[];
  lang: Lang;
  onRefresh: () => Promise<void>;
  onTakeTableOrder: (tableCode: string) => void;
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

function formatTableElapsed(oldestMs: number | null, nowMs: number, lang: Lang): string | null {
  if (!oldestMs) return null;
  const diffMin = Math.max(0, Math.floor((nowMs - oldestMs) / 60000));
  if (diffMin < 1) return lang === 'my' ? 'ယခု' : 'Now';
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
  lang,
  onRefresh,
  onTakeTableOrder,
}: OwnerTablesQrPanelProps) {
  const t = copy[lang];

  // Add Table Sheet state
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [code, setCode] = useState(`T-0${tables.length + 1}`);
  const [label, setLabel] = useState(
    lang === 'my' ? `စားပွဲ ${tables.length + 1}` : `Table ${tables.length + 1}`
  );
  const [seats, setSeats] = useState(4);
  const [zone, setZone] = useState('Main Hall');
  const [adding, setAdding] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Table Detail Dialog (QR + Edit/Delete CRUD) state
  const [qrTable, setQrTable] = useState<DiningTable | null>(null);
  const [tableDialogTab, setTableDialogTab] = useState<'qr' | 'edit'>('qr');
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [qrBlob, setQrBlob] = useState<Blob | null>(null);
  const [savingQr, setSavingQr] = useState(false);
  const [qrSavedNotice, setQrSavedNotice] = useState(false);
  const [confirmDeleteTable, setConfirmDeleteTable] = useState(false);
  const [deletingTable, setDeletingTable] = useState(false);

  // Edit Table form state inside dialog
  const [editCode, setEditCode] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editSeats, setEditSeats] = useState(4);
  const [editZone, setEditZone] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSavedNotice, setEditSavedNotice] = useState(false);

  const [tableSearch, setTableSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'occupied' | 'free'>('all');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hiddenSvgWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  function buildTableUrl(tableCode: string): string {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?shop=${encodeURIComponent(restaurant.id)}&table=${encodeURIComponent(tableCode)}`;
  }

  // Real-time active/unpaid order summary per table (occupied until paid)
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

  const statusCounts = useMemo(() => {
    let occupied = 0;
    for (const tbl of tables) {
      if (tableActivity.has(tbl.code.toUpperCase())) occupied += 1;
    }
    return {
      all: tables.length,
      occupied,
      free: Math.max(0, tables.length - occupied),
    };
  }, [tables, tableActivity]);

  const filteredTables = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return tables.filter((tbl) => {
      const isOccupied = tableActivity.has(tbl.code.toUpperCase());
      if (statusFilter === 'occupied' && !isOccupied) return false;
      if (statusFilter === 'free' && isOccupied) return false;
      if (zoneFilter !== 'ALL' && (tbl.zone || '').trim() !== zoneFilter) return false;
      if (!q) return true;
      return (
        tbl.code.toLowerCase().includes(q) ||
        tbl.label.toLowerCase().includes(q) ||
        (tbl.zone || '').toLowerCase().includes(q)
      );
    });
  }, [tables, tableActivity, statusFilter, zoneFilter, tableSearch]);

  // Render crisp high-resolution QR Card PNG whenever qrTable opens
  useEffect(() => {
    if (!qrTable) {
      setQrPreviewUrl(null);
      setQrBlob(null);
      setQrSavedNotice(false);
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

        ctx.fillStyle = '#F4F5F7';
        ctx.fillRect(0, 0, W, H);

        ctx.save();
        drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 40);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#E4E4E7';
        ctx.stroke();
        ctx.clip();

        ctx.fillStyle = '#09090B';
        ctx.fillRect(40, 40, W - 80, 200);

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const shopTitle = restaurant.name || 'Table Tap';
        const titleSize = shopTitle.length > 22 ? 38 : 46;
        ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif`;
        ctx.fillText(shopTitle, W / 2, 122, W - 160);

        if (restaurant.cuisine) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.font = '500 24px "Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif';
          ctx.fillText(restaurant.cuisine, W / 2, 184, W - 160);
        }

        ctx.fillStyle = '#09090B';
        ctx.font = '700 54px "JetBrains Mono", "Plus Jakarta Sans", monospace';
        ctx.fillText(qrTable.code, W / 2, 316, W - 160);

        ctx.fillStyle = '#71717A';
        ctx.font = '500 28px "Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif';
        const subLabel =
          qrTable.label && qrTable.label !== qrTable.code
            ? `${qrTable.label}${qrTable.zone ? ` · ${qrTable.zone}` : ''}`
            : qrTable.zone || '';
        if (subLabel) {
          ctx.fillText(subLabel, W / 2, 372, W - 160);
        }

        const qrBoxSize = 510;
        const qrBoxX = (W - qrBoxSize) / 2;
        const qrBoxY = 424;
        drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#E4E4E7';
        ctx.stroke();

        const qrDrawSize = 446;
        ctx.drawImage(
          qrImg,
          qrBoxX + (qrBoxSize - qrDrawSize) / 2,
          qrBoxY + (qrBoxSize - qrDrawSize) / 2,
          qrDrawSize,
          qrDrawSize
        );

        ctx.fillStyle = '#09090B';
        ctx.font = '600 30px "Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif';
        ctx.fillText(t.scanToOrder, W / 2, 996, W - 160);

        ctx.fillStyle = '#71717A';
        ctx.font = '500 22px "Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif';
        ctx.fillText(`${t.brand} · ${t.noLoginNeededShort}`, W / 2, 1044, W - 160);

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
    const nextNum = tables.length + 1;
    setCode(nextNum < 10 ? `T-0${nextNum}` : `T-${nextNum}`);
    setLabel(lang === 'my' ? `စားပွဲ ${nextNum}` : `Table ${nextNum}`);
    setSeats(4);
    setZone('Main Hall');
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
    setSeeding(true);
    try {
      await seedSampleTables(restaurant.id, ownerId);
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
    const active = tableActivity.get(table.code.toUpperCase());
    const isOccupied = Boolean(active);
    const hasPending = Boolean(active?.hasPending);
    const elapsed = active ? formatTableElapsed(active.oldestMs, nowMs, lang) : null;
    const zoneName = (table.zone || '').trim();

    const cardSurfaceClass = isOccupied
      ? hasPending
        ? 'bg-amber-50/60 dark:bg-amber-950/25 border-amber-300/90 dark:border-amber-700/80 hover:border-amber-400 dark:hover:border-amber-600'
        : 'bg-emerald-50/45 dark:bg-emerald-950/20 border-emerald-300/80 dark:border-emerald-800/70 hover:border-emerald-400/90 dark:hover:border-emerald-700'
      : 'bg-white dark:bg-zinc-900 border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700';

    const footerClass = isOccupied
      ? hasPending
        ? 'border-t border-amber-200/70 dark:border-amber-800/60 bg-amber-100/50 dark:bg-amber-950/40 hover:bg-amber-100/80 dark:hover:bg-amber-950/60 text-amber-950 dark:text-amber-200'
        : 'border-t border-emerald-200/70 dark:border-emerald-800/60 bg-emerald-100/45 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200'
      : 'border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200';

    return (
      <div
        key={table.id}
        className={`rounded-2xl border flex flex-col justify-between overflow-hidden transition-colors duration-150 ${cardSurfaceClass}`}
      >
        {/* Tap Card Body -> Opens QR & Edit/Delete Sheet */}
        <button
          type="button"
          onClick={() => openTableDialog(table)}
          aria-label={
            lang === 'my'
              ? `${table.code} QR နှင့် စားပွဲပြင်ဆင်ရန်`
              : `Manage ${table.code} and QR code`
          }
          className="group w-full flex-1 p-4 flex flex-col justify-between gap-3.5 text-left cursor-pointer active:opacity-80 transition-opacity"
        >
          {/* Top Row: Table Code + Subtle QR/Manage Affordance */}
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-mono text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums leading-none">
              {table.code}
            </span>

            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                isOccupied
                  ? hasPending
                    ? 'bg-amber-200/55 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200'
                    : 'bg-emerald-200/50 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-zinc-100'
              }`}
            >
              <QrCode className="w-4 h-4" />
            </span>
          </div>

          {/* Middle Info: Running Total + Status (Occupied) OR Label + Zone/Seats (Free) */}
          {active ? (
            <div className="w-full min-w-0 space-y-1">
              <p className="font-mono text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums leading-tight truncate">
                {formatCurrency(active.total, restaurant.currency)}
              </p>
              <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300 truncate">
                {table.label}
              </p>
              <p className="text-[11px] font-medium truncate flex items-center gap-1.5">
                <span
                  className={
                    hasPending
                      ? 'font-semibold text-amber-700 dark:text-amber-300'
                      : 'font-semibold text-emerald-700 dark:text-emerald-300'
                  }
                >
                  {hasPending
                    ? lang === 'my'
                      ? 'စောင့်ဆိုင်း'
                      : 'Pending'
                    : lang === 'my'
                      ? 'အသုံးပြုနေ'
                      : 'Occupied'}
                </span>
                <span className="text-zinc-400 dark:text-zinc-500" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                  {lang === 'my' ? `${active.count} ခု` : `${active.count} order${active.count > 1 ? 's' : ''}`}
                  {elapsed ? ` · ${elapsed}` : ''}
                </span>
              </p>
            </div>
          ) : (
            <div className="w-full min-w-0 space-y-1">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {table.label}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {zoneName ? `${zoneName} · ` : ''}
                <span className="font-mono tabular-nums">{table.seats}</span>{' '}
                {lang === 'my' ? 'ခုံ' : 'seats'}
              </p>
            </div>
          )}
        </button>

        {/* Clean Hairline Footer Action Strip */}
        <button
          type="button"
          onClick={() => onTakeTableOrder(table.code)}
          className={`w-full min-h-[42px] px-4 flex items-center justify-between gap-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${footerClass}`}
        >
          <span>
            {isOccupied
              ? lang === 'my'
                ? 'ထပ်မှာမည်'
                : 'Add Order'
              : lang === 'my'
                ? 'အော်ဒါမှာမည်'
                : 'Take Order'}
          </span>
          {isOccupied ? (
            <Plus className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
          )}
        </button>
      </div>
    );
  }

  const hasActiveFilters =
    Boolean(tableSearch.trim()) || statusFilter !== 'all' || zoneFilter !== 'ALL';

  function clearAllFilters() {
    setTableSearch('');
    setStatusFilter('all');
    setZoneFilter('ALL');
  }

  return (
    <div className="space-y-4">
      {/* Unified Search + Add Bar */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={tableSearch}
            onChange={(e) => setTableSearch(e.target.value)}
            placeholder={
              lang === 'my'
                ? 'စားပွဲနံပါတ် သို့မဟုတ် ဇုန် ရှာရန်...'
                : 'Search table, label, or zone...'
            }
            aria-label={lang === 'my' ? 'စားပွဲ ရှာရန်' : 'Search tables'}
            className="w-full min-h-[44px] pl-10 pr-9 py-2 text-base sm:text-sm bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200/90 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
          />
          {tableSearch && (
            <button
              type="button"
              aria-label={lang === 'my' ? 'ရှာဖွေမှု ရှင်းရန်' : 'Clear search'}
              onClick={() => setTableSearch('')}
              className="w-7 h-7 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={openAddSheet}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl shadow-xs transition-all whitespace-nowrap cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{t.addTableBtn}</span>
        </button>
      </div>

      {/* Interactive Filter Toolbar: Occupancy Status + Zone Tabs */}
      {tables.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="inline-flex items-center p-1 bg-zinc-200/70 dark:bg-zinc-800/80 rounded-xl self-start">
            {(
              [
                {
                  id: 'all' as const,
                  label: lang === 'my' ? 'အားလုံး' : 'All',
                  count: statusCounts.all,
                },
                {
                  id: 'occupied' as const,
                  label: lang === 'my' ? 'အသုံးပြုနေ' : 'Occupied',
                  count: statusCounts.occupied,
                },
                {
                  id: 'free' as const,
                  label: lang === 'my' ? 'အားလပ်' : 'Free',
                  count: statusCounts.free,
                },
              ] as const
            ).map((opt) => {
              const active = statusFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-zinc-500 dark:text-zinc-400' : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          {uniqueZones.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setZoneFilter('ALL')}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  zoneFilter === 'ALL'
                    ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950'
                    : 'bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                {lang === 'my' ? 'ဇုန်အားလုံး' : 'All Zones'}
              </button>
              {uniqueZones.map((zName) => {
                const active = zoneFilter === zName;
                return (
                  <button
                    key={zName}
                    type="button"
                    onClick={() => setZoneFilter(zName)}
                    className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950'
                        : 'bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    {zName}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Unified Spatial Floor Grid */}
      {tables.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-8 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 flex items-center justify-center mx-auto mb-3">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mb-6">
            {lang === 'my'
              ? 'စားပွဲများ မထည့်သွင်းရသေးပါ။ စားပွဲအသစ်ထည့်ပါ သို့မဟုတ် နမူနာစားပွဲ ၄ လုံးကို တစ်ချက်နှိပ်၍ စတင်ပါ။'
              : 'No dining tables added yet. Add a table or generate 4 starter tables to begin.'}
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={openAddSheet}
              className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addTableBtn}</span>
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedTables}
              className="min-h-[46px] px-5 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-[0.98] rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              {seeding ? t.loadingSample : t.loadSampleTablesBtn}
            </button>
          </div>
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-8 text-center">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 flex items-center justify-center mx-auto mb-2.5">
            <Search className="w-4 h-4" />
          </div>
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-3">
            {lang === 'my'
              ? 'ကိုက်ညီသော စားပွဲ မတွေ့ပါ။'
              : 'No tables match the current filter.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 rounded-xl cursor-pointer transition-colors"
            >
              {lang === 'my' ? 'စစ်ထုတ်မှု အားလုံးရှင်းမည်' : 'Clear filters'}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-3.5">
          {filteredTables.map((table) => renderTableTile(table))}
        </div>
      )}

      {/* Hidden High-Res QR SVG Source for Crisp Canvas Export */}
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
            fgColor="#09090B"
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
              className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-1 rounded-xl bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 font-mono text-sm font-bold tabular-nums shrink-0">
                  {qrTable.code}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 truncate">{qrTable.label}</h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    {qrTable.seats} {lang === 'my' ? 'ခုံ' : 'seats'}
                    {qrTable.zone ? ` · ${qrTable.zone}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setQrTable(null)}
                className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2-Tab Switcher: QR Code | Edit Table */}
            <div className="px-5 pt-3.5 pb-2 shrink-0">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTableDialogTab('qr')}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    tableDialogTab === 'qr'
                      ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'my' ? 'QR ကုဒ်' : 'QR Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTableDialogTab('edit')}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    tableDialogTab === 'edit'
                      ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'my' ? 'ပြင်ဆင်ရန်' : 'Edit Table'}</span>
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
                      className="w-full max-w-[250px] rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-xs"
                    />
                  ) : (
                    <div className="w-full max-w-[250px] aspect-[900/1140] rounded-2xl bg-[#F4F5F7] border border-zinc-200 dark:border-zinc-700 flex flex-col items-center justify-center p-6">
                      <QRCodeSVG
                        value={buildTableUrl(qrTable.code)}
                        size={172}
                        level="H"
                        fgColor="#09090B"
                        bgColor="#FFFFFF"
                      />
                    </div>
                  )}

                  <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center mt-3 leading-relaxed">
                    {lang === 'my'
                      ? 'Gallery ထဲတွင် ပုံအဖြစ်သိမ်းဆည်းပြီး Print ထုတ်ခြင်း သို့မဟုတ် မျှဝေခြင်း ပြုလုပ်နိုင်ပါသည်'
                      : 'Save this QR card image to your phone gallery to share or print anytime'}
                  </p>
                </div>

                <div className="px-5 py-4 pb-safe border-t border-zinc-100 dark:border-zinc-800 bg-[#F4F5F7] dark:bg-zinc-950 shrink-0">
                  <button
                    type="button"
                    disabled={!qrBlob || savingQr}
                    onClick={handleSaveQrToGallery}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
                  >
                    {qrSavedNotice ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" />
                        <span>
                          {lang === 'my' ? 'Gallery ထဲသိမ်းပြီးပါပြီ' : 'Saved to Gallery'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4 shrink-0" />
                        <span>
                          {lang === 'my' ? 'Gallery ထဲ ပုံအဖြစ်သိမ်းမည်' : 'Save QR to Gallery'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <form
                onSubmit={handleUpdateTable}
                className="px-5 pt-2.5 pb-5 pb-safe overflow-y-auto overscroll-contain space-y-4"
              >
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      {lang === 'my' ? 'စားပွဲကုဒ် (T-01) *' : 'Code (T-01) *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.TABLE_CODE_MAX}
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value)}
                      placeholder="T-01"
                      className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm font-mono bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      {lang === 'my' ? 'ထိုင်ခုံအရေအတွက်' : 'Seats'}
                    </label>
                    <div className="min-h-[46px] p-1 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 rounded-xl flex items-center justify-between">
                      <button
                        type="button"
                        aria-label="Decrease seats"
                        onClick={() => setEditSeats((s) => Math.max(1, s - 1))}
                        className="w-9 h-9 rounded-lg bg-white dark:bg-zinc-700 text-zinc-950 dark:text-zinc-50 flex items-center justify-center shadow-xs active:scale-95 transition-transform cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-sm font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                        {editSeats}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase seats"
                        onClick={() => setEditSeats((s) => Math.min(30, s + 1))}
                        className="w-9 h-9 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    {lang === 'my' ? 'စားပွဲအမည် *' : 'Table Label *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.TABLE_LABEL_MAX}
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    {lang === 'my' ? 'နေရာ / ဇုန်' : 'Zone / Area'}
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.TABLE_ZONE_MAX}
                    value={editZone}
                    onChange={(e) => setEditZone(e.target.value)}
                    placeholder="Main Hall"
                    className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                  />
                </div>

                {editError && (
                  <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl p-3">
                    {editError}
                  </p>
                )}

                {editSavedNotice && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl p-3">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'my'
                        ? 'စားပွဲအချက်အလက် သိမ်းဆည်းပြီးပါပြီ'
                        : 'Table details updated'}
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingEdit || !editCode.trim()}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>
                    {savingEdit
                      ? t.saving
                      : lang === 'my'
                        ? 'ပြင်ဆင်မှု သိမ်းဆည်းမည်'
                        : 'Save Changes'}
                  </span>
                </button>

                {/* Safe 2-Step Delete Table Section */}
                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  {confirmDeleteTable ? (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                        {lang === 'my' ? 'ဤစားပွဲကို ဖျက်မလား?' : 'Delete this table?'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingTable}
                          onClick={() => setConfirmDeleteTable(false)}
                          className="min-h-[36px] px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          disabled={deletingTable}
                          onClick={() => handleDeleteTable(qrTable)}
                          className="min-h-[36px] px-3 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
                        >
                          {t.deleteItem}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTable(true)}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'my' ? 'ဤစားပွဲကို ဖျက်မည်' : 'Delete this table'}</span>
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
          className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50">{t.addTableBtn}</h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setAddSheetOpen(false)}
            className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer transition-colors"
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
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                {lang === 'my' ? 'စားပွဲကုဒ် (T-01) *' : 'Code (T-01) *'}
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.TABLE_CODE_MAX}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="T-01"
                className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm font-mono bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                {lang === 'my' ? 'ထိုင်ခုံအရေအတွက်' : 'Seats'}
              </label>
              <div className="min-h-[46px] p-1 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 rounded-xl flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Decrease seats"
                  onClick={() => setSeats((s) => Math.max(1, s - 1))}
                  className="w-9 h-9 rounded-lg bg-white dark:bg-zinc-700 text-zinc-950 dark:text-zinc-50 flex items-center justify-center shadow-xs active:scale-95 transition-transform cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-sm font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                  {seats}
                </span>
                <button
                  type="button"
                  aria-label="Increase seats"
                  onClick={() => setSeats((s) => Math.min(30, s + 1))}
                  className="w-9 h-9 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              {lang === 'my' ? 'စားပွဲအမည် *' : 'Table Label *'}
            </label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.TABLE_LABEL_MAX}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              {lang === 'my' ? 'နေရာ / ဇုန်' : 'Zone / Area'}
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.TABLE_ZONE_MAX}
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              placeholder="Main Hall"
              className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl p-3">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAddSheetOpen(false)}
              className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 rounded-xl cursor-pointer transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={adding || !code.trim()}
              className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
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
