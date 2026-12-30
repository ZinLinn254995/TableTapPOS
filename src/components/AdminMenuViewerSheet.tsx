import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Eye,
  ImageOff,
  Loader2,
  Lock,
  Search,
  Sparkles,
  Store,
  Tag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  hasValidPromoPrice,
  MENU_DESIGNS,
  type AdminUserMetrics,
  type AdminUserSummary,
  type MenuDesignId,
  type MenuItem,
} from '../types';
import { fetchPublicMenuItems } from '../services/firestoreService';
import { BottomSheet } from './BottomSheet';
import { FoodImage } from './FoodImage';

interface AdminMenuViewerSheetProps {
  userSummary: AdminUserSummary | null;
  initialShopId?: string | null;
  metrics?: AdminUserMetrics | null;
  onClose: () => void;
}

type StatusFilter = 'all' | 'available' | 'sold_out' | 'popular' | 'promo' | 'no_photo';

function getDesignLabel(designId?: MenuDesignId | null): string {
  if (!designId) return 'Default';
  return MENU_DESIGNS.find((d) => d.id === designId)?.name || designId;
}

export function AdminMenuViewerSheet({
  userSummary,
  initialShopId = null,
  metrics = null,
  onClose,
}: AdminMenuViewerSheetProps) {
  const shops = useMemo(() => userSummary?.shops ?? [], [userSummary]);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  useEffect(() => {
    if (!userSummary) {
      setSelectedShopId(null);
      setItems([]);
      setErrorMsg(null);
      setSearch('');
      setCategoryFilter('all');
      setStatusFilter('all');
      return;
    }
    const preferred =
      initialShopId && shops.some((s) => s.id === initialShopId)
        ? initialShopId
        : shops[0]?.id || null;
    setSelectedShopId(preferred);
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
  }, [userSummary, initialShopId, shops]);

  const activeShop = useMemo(
    () => shops.find((s) => s.id === selectedShopId) || null,
    [shops, selectedShopId]
  );

  const activeShopStats = useMemo(
    () => metrics?.shopStats.find((s) => s.shopId === selectedShopId) || null,
    [metrics, selectedShopId]
  );

  useEffect(() => {
    if (!userSummary || !selectedShopId) {
      setItems([]);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    void fetchPublicMenuItems(selectedShopId)
      .then((list) => {
        if (cancelled) return;
        setItems(list);
      })
      .catch((err) => {
        if (cancelled) return;
        setItems([]);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to load menu items for this restaurant.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userSummary, selectedShopId]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const cat = (item.category || '').trim();
      if (cat) set.add(cat);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const counts = useMemo(() => {
    let available = 0;
    let soldOut = 0;
    let popular = 0;
    let promo = 0;
    let noPhoto = 0;
    for (const item of items) {
      if (item.isAvailable) available += 1;
      else soldOut += 1;
      if (item.isPopular) popular += 1;
      if (hasValidPromoPrice(item.price, item.promoPrice)) promo += 1;
      if (!item.imageUrl || !item.imageUrl.trim()) noPhoto += 1;
    }
    return { total: items.length, available, soldOut, popular, promo, noPhoto };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && (item.category || '').trim() !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'available' && !item.isAvailable) return false;
      if (statusFilter === 'sold_out' && item.isAvailable) return false;
      if (statusFilter === 'popular' && !item.isPopular) return false;
      if (statusFilter === 'promo' && !hasValidPromoPrice(item.price, item.promoPrice)) {
        return false;
      }
      if (statusFilter === 'no_photo' && item.imageUrl && item.imageUrl.trim()) return false;
      if (!q) return true;
      return (
        (item.name || '').toLowerCase().includes(q) ||
        (item.nameEn || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, statusFilter]);

  return (
    <BottomSheet
      open={Boolean(userSummary)}
      onClose={onClose}
      maxWidthClass="sm:max-w-4xl"
      handleStyle="bar"
      ariaLabel="Read-Only Restaurant Menu Viewer"
    >
      {userSummary && (
        <>
          {/* Header */}
          <div
            data-sheet-drag-handle="true"
            className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                  {activeShop?.name || `${userSummary.displayName}'s Menus`}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/12 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-mono text-[10px] font-bold uppercase leading-none shrink-0">
                  <Lock className="w-2.5 h-2.5" />
                  <span>Read-Only</span>
                </span>
                {activeShop && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase leading-none shrink-0 ${
                      activeShop.isActive
                        ? 'bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-[#646873] dark:text-[#9499A6]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        activeShop.isActive ? 'bg-emerald-500' : 'bg-[#9499A6]'
                      }`}
                    />
                    <span>{activeShop.isActive ? 'Open' : 'Paused'}</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate mt-0.5">
                {userSummary.displayName}
                {userSummary.email ? ` · ${userSummary.email}` : ''}
                {activeShop?.city ? ` · ${activeShop.city}` : ''}
                {activeShopStats?.menuDesign
                  ? ` · ${getDesignLabel(activeShopStats.menuDesign)}${
                      activeShopStats.menuDefaultTheme
                        ? ` (${activeShopStats.menuDefaultTheme})`
                        : ''
                    }`
                  : ''}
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

          {/* Multi-shop selector strip */}
          {shops.length > 1 && (
            <div className="px-5 py-2.5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#FAF9F6] dark:bg-[#0B0D11]/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {shops.map((shop) => {
                const selected = shop.id === selectedShopId;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => {
                      setSelectedShopId(shop.id);
                      setCategoryFilter('all');
                      setStatusFilter('all');
                      setSearch('');
                    }}
                    className={`h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                      selected
                        ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                        : 'bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    <Store className="w-3 h-3 shrink-0" />
                    <span>{shop.name}</span>
                    {!shop.isActive && (
                      <span className="font-mono text-[9px] uppercase opacity-75">(paused)</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Body */}
          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            {shops.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-center space-y-1.5">
                <Store className="w-6 h-6 mx-auto text-[#7C808B]" />
                <p className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                  No restaurants yet
                </p>
                <p className="text-xs text-[#646873] dark:text-[#9499A6]">
                  This owner has not created any restaurant or menu yet.
                </p>
              </div>
            ) : (
              <>
                {/* Search & Filters */}
                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-3.5 h-3.5 text-[#7C808B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search dish name, description, or category..."
                        className="w-full h-9 pl-9 pr-8 text-xs bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          aria-label="Clear search"
                          className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <span className="text-[11px] font-mono text-[#646873] dark:text-[#9499A6] tabular-nums shrink-0">
                      Showing {filteredItems.length} of {counts.total} dishes
                    </span>
                  </div>

                  {/* Status filter strip */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `All (${counts.total})` },
                        { id: 'available', label: `Available (${counts.available})` },
                        { id: 'sold_out', label: `Sold Out (${counts.soldOut})` },
                        { id: 'popular', label: `Popular (${counts.popular})` },
                        { id: 'promo', label: `Promo (${counts.promo})` },
                        { id: 'no_photo', label: `No Photo (${counts.noPhoto})` },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setStatusFilter(f.id)}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          statusFilter === f.id
                            ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                            : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.08] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Category filter strip */}
                  {categories.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      <button
                        type="button"
                        onClick={() => setCategoryFilter('all')}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer shrink-0 ${
                          categoryFilter === 'all'
                            ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/35'
                            : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.08]'
                        }`}
                      >
                        All Categories
                      </button>
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer shrink-0 ${
                            categoryFilter === cat
                              ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/35'
                              : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.08]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Content */}
                {loading ? (
                  <div className="p-10 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] flex items-center justify-center gap-2 text-xs font-semibold text-[#646873] dark:text-[#9499A6]">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
                    <span>Loading menu items...</span>
                  </div>
                ) : errorMsg ? (
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-center space-y-1.5">
                    <UtensilsCrossed className="w-6 h-6 mx-auto text-[#7C808B]" />
                    <p className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                      {items.length === 0 ? 'Menu is empty' : 'No matching dishes'}
                    </p>
                    <p className="text-xs text-[#646873] dark:text-[#9499A6]">
                      {items.length === 0
                        ? 'This restaurant has not added any dishes yet.'
                        : 'Try clearing your search or changing the filters.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredItems.map((item) => {
                      const isPromo = hasValidPromoPrice(item.price, item.promoPrice);
                      const hasPhoto = Boolean(item.imageUrl && item.imageUrl.trim());
                      const currency = activeShop?.currency || 'MMK';

                      return (
                        <div
                          key={item.id}
                          className={`rounded-2xl border overflow-hidden flex flex-col bg-white dark:bg-[#13161D] ${
                            item.isAvailable
                              ? 'border-[#E5E3DC] dark:border-white/[0.08]'
                              : 'border-rose-500/25 opacity-80'
                          }`}
                        >
                          <div className="relative aspect-[16/10] bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden">
                            <FoodImage
                              src={item.imageUrl}
                              alt={item.name}
                              fallbackTitle={item.name}
                              className={`w-full h-full object-cover ${
                                item.isAvailable ? '' : 'grayscale-[45%]'
                              }`}
                            />
                            <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1">
                              {!item.isAvailable && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[9px] font-bold uppercase leading-none shadow-xs">
                                  Sold Out
                                </span>
                              )}
                              {item.isPopular && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500 text-[#0B0D11] font-mono text-[9px] font-bold uppercase leading-none shadow-xs">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  <span>Popular</span>
                                </span>
                              )}
                              {isPromo && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono text-[9px] font-bold uppercase leading-none shadow-xs">
                                  <Tag className="w-2.5 h-2.5" />
                                  <span>Promo</span>
                                </span>
                              )}
                            </div>
                            {!hasPhoto && (
                              <span
                                title="No dish photo set"
                                className="absolute top-2 right-2 w-6 h-6 rounded-md bg-black/55 text-white flex items-center justify-center"
                              >
                                <ImageOff className="w-3 h-3" />
                              </span>
                            )}
                          </div>

                          <div className="p-3 flex-1 flex flex-col gap-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] leading-snug line-clamp-1">
                                  {item.name}
                                </p>
                                {item.nameEn && item.nameEn !== item.name && (
                                  <p className="text-[11px] text-[#646873] dark:text-[#9499A6] leading-snug line-clamp-1">
                                    {item.nameEn}
                                  </p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                {isPromo && item.promoPrice != null ? (
                                  <>
                                    <p className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                      {formatCurrency(item.promoPrice, currency)}
                                    </p>
                                    <p className="font-mono text-[10px] text-[#7C808B] line-through tabular-nums">
                                      {formatCurrency(item.price, currency)}
                                    </p>
                                  </>
                                ) : (
                                  <p className="font-mono text-xs font-extrabold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                                    {formatCurrency(item.price, currency)}
                                  </p>
                                )}
                              </div>
                            </div>

                            {item.description && (
                              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] line-clamp-2 leading-relaxed">
                                {item.description}
                              </p>
                            )}

                            <div className="mt-auto pt-1.5 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-2 text-[10px] font-mono text-[#7C808B] dark:text-[#7A808E]">
                              <span className="truncate">{item.category || 'Uncategorized'}</span>
                              <span className="shrink-0">#{item.sortOrder}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Admin Read-Only preview — no orders or edits can be made here.</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 text-xs font-bold bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl cursor-pointer shrink-0"
            >
              Close
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}
