import { useMemo, useState } from 'react';
import { Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_CATEGORIES,
  formatCurrency,
  GENERATED_ASSETS,
  type GalleryImage,
  type MenuItem,
  type PlanConfig,
  type Restaurant,
} from '../types';
import { t } from '../i18n';
import {
  createMenuItem,
  deleteMenuItem,
  getGalleryItemRef,
  seedSampleMenuItems,
  toggleMenuItemAvailability,
  updateMenuItem,
} from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';
import { CreatableSelectField } from './CreatableSelectField';
import { ImagePickerField, PhotoGallerySheet } from './PhotoGallery';

interface OwnerMenuPanelProps {
  restaurant: Restaurant;
  ownerId: string;
  items: MenuItem[];
  galleryImages: GalleryImage[];
  loadingGallery?: boolean;
  onGalleryUpdated: (nextImages: GalleryImage[]) => void;
  onSampleHidden?: (sampleId: string) => void;
  onRefresh: () => Promise<void>;
  activePlan?: PlanConfig;
  onOpenUpgrade?: (reason?: string) => void;
}

export function OwnerMenuPanel({
  restaurant,
  ownerId,
  items,
  galleryImages,
  loadingGallery = false,
  onGalleryUpdated,
  onSampleHidden,
  onRefresh,
  activePlan,
  onOpenUpgrade,
}: OwnerMenuPanelProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [gallerySheetOpen, setGallerySheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(DEFAULT_CATEGORIES[0]);
  const [price, setPrice] = useState('4500');
  const [imageUrl, setImageUrl] = useState<string>(GENERATED_ASSETS.mohinga);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isPopular, setIsPopular] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxDishes = activePlan?.maxMenuItemsPerShop ?? -1;
  const dishLimitReached = maxDishes >= 0 && items.length >= maxDishes;
  const planName = activePlan?.name || 'Free Plan';

  function openCreateModal() {
    if (dishLimitReached) {
      onOpenUpgrade?.(
        `You reached the ${maxDishes} dishes limit per shop on ${planName}. Upgrade to Pro to add more menu items.`
      );
      return;
    }
    setEditingItem(null);
    setName('');
    setNameEn('');
    setDescription('');
    setCategory(categories[0] || DEFAULT_CATEGORIES[0]);
    setPrice('4500');
    setImageUrl(galleryImages[0] ? getGalleryItemRef(galleryImages[0]) : GENERATED_ASSETS.mohinga);
    setIsAvailable(true);
    setIsPopular(false);
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(item: MenuItem) {
    setEditingItem(item);
    setName(item.name);
    setNameEn(item.nameEn);
    setDescription(item.description);
    setCategory(item.category);
    setPrice(String(item.price));
    setImageUrl(item.imageUrl);
    setIsAvailable(item.isAvailable);
    setIsPopular(item.isPopular);
    setError(null);
    setModalOpen(true);
  }

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.category));
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of filteredItems) {
      const existing = map.get(item.category);
      if (existing) existing.push(item);
      else map.set(item.category, [item]);
    }
    return Array.from(map.entries()).map(([cat, list]) => ({ category: cat, items: list }));
  }, [filteredItems]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name,
        nameEn,
        description,
        category,
        price: Number(price) || 0,
        imageUrl,
        isAvailable,
        isPopular,
        sortOrder: editingItem ? editingItem.sortOrder : items.length + 1,
      };
      if (editingItem) {
        await updateMenuItem(restaurant.id, editingItem.id, payload);
      } else {
        await createMenuItem(restaurant.id, ownerId, payload);
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save menu item');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStock(item: MenuItem) {
    await toggleMenuItemAvailability(restaurant.id, item.id, !item.isAvailable);
    await onRefresh();
  }

  async function handleDelete(item: MenuItem) {
    await deleteMenuItem(restaurant.id, item.id);
    setConfirmDeleteId(null);
    await onRefresh();
  }

  async function handleLoadSample() {
    if (seeding) return;
    if (dishLimitReached) {
      onOpenUpgrade?.(
        `You reached the ${maxDishes} dishes limit per shop on ${planName}. Upgrade to Pro to add more menu items.`
      );
      return;
    }
    setSeeding(true);
    try {
      const remainingSlots = maxDishes >= 0 ? Math.max(0, maxDishes - items.length) : undefined;
      await seedSampleMenuItems(restaurant.id, ownerId, remainingSlots);
      await onRefresh();
    } finally {
      setSeeding(false);
    }
  }

  const inputClass =
    'w-full min-h-[48px] px-3.5 py-1.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors';

  return (
    <div className="flex-1 flex flex-col space-y-3">
      {/* Search + Compact Add Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu..."
            className="w-full min-h-[42px] pl-9 pr-3 py-1 leading-[2] text-base sm:text-sm bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
          />
        </div>
        {items.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            {maxDishes >= 0 && (
              <button
                type="button"
                onClick={() => onOpenUpgrade?.()}
                title={`${items.length} / ${maxDishes} dishes used on ${planName}`}
                className={`h-[42px] px-2.5 text-[11px] font-mono font-bold tabular-nums rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                  dishLimitReached
                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
                    : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                }`}
              >
                {items.length}/{maxDishes}
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="h-[42px] inline-flex items-center justify-center gap-1 px-3 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add</span>
            </button>
          </div>
        )}
      </div>

      {/* Compact Category Filter Strip */}
      {items.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`h-8 px-2.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              categoryFilter === 'ALL'
                ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
            }`}
          >
            All{' '}
            <span
              className={`font-mono ml-0.5 tabular-nums ${
                categoryFilter === 'ALL' ? 'text-amber-400 dark:text-[#0B0D11]' : 'text-[#7C808B] dark:text-[#7A808E]'
              }`}
            >
              {items.length}
            </span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`h-8 px-2.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] font-semibold'
                  : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Empty State / Minimalist Grouped Menu List */}
      {items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center">
          <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] mb-1.5">
            Your menu is empty
          </h3>
          <p className="text-sm text-[#646873] dark:text-[#9499A6] max-w-md mx-auto mb-5">
            Add your first dish manually or load 5 sample dishes to preview your QR menu right away.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={openCreateModal}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-4 text-xs sm:text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addMenuItemBtn}</span>
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadSample}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-4 text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>{seeding ? t.loadingSample : t.loadSampleBtn}</span>
            </button>
          </div>
        </div>
      ) : groupedSections.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center text-sm text-[#646873] dark:text-[#9499A6]">
          No menu items match your filter.
        </div>
      ) : (
        <div className="space-y-3.5 sm:space-y-4">
          {groupedSections.map((section) => (
            <section key={section.category} className="space-y-1.5">
              <div className="flex items-baseline justify-between px-1">
                <h2 className="text-xs font-bold text-[#646873] dark:text-[#9499A6] uppercase tracking-wider leading-[1.5]">
                  {section.category}
                </h2>
                <span className="font-mono text-xs font-medium text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                  {section.items.length}
                </span>
              </div>

              {/* Unified Minimalist List View (Mobile, Tablet & Desktop) */}
              <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
                {section.items.map((item) => {
                  const confirmingDelete = confirmDeleteId === item.id;
                  return (
                    <article
                      key={item.id}
                      className={`px-3 py-2 sm:px-4 sm:py-2.5 transition-opacity ${
                        item.isAvailable ? '' : 'opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer group"
                        >
                          <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] shrink-0">
                            <FoodImage
                              src={item.imageUrl}
                              alt={item.name}
                              fallbackTitle={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h3 className="text-[13.5px] sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] truncate leading-snug group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                                {item.name}
                              </h3>
                              {item.isPopular && item.isAvailable && (
                                <span className="hidden sm:inline text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                                  · {t.popularTag}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                              <span className="font-mono text-xs font-bold tabular-nums text-[#646873] dark:text-[#C8CCD6] whitespace-nowrap">
                                {formatCurrency(item.price, restaurant.currency)}
                              </span>
                              {!item.isAvailable ? (
                                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 truncate">
                                  · {t.unavailable}
                                </span>
                              ) : item.nameEn ? (
                                <span className="hidden md:inline text-xs text-[#7C808B] dark:text-[#7A808E] truncate">
                                  · {item.nameEn}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </button>

                        {/* Compact Inline Controls: Stock Switch + Delete (Tap row to edit) */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.isAvailable}
                            aria-label={`${item.name}: ${item.isAvailable ? t.available : t.unavailable}`}
                            onClick={() => handleToggleStock(item)}
                            className="h-8 inline-flex items-center gap-1.5 px-1 cursor-pointer"
                          >
                            <span
                              className={`w-8 h-[18px] rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                                item.isAvailable
                                  ? 'bg-emerald-600 justify-end'
                                  : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
                              }`}
                            >
                              <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs block" />
                            </span>
                            <span
                              className={`hidden md:inline text-xs font-medium min-w-[64px] text-left ${
                                item.isAvailable ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#7C808B] dark:text-[#7A808E]'
                              }`}
                            >
                              {item.isAvailable ? t.available : t.unavailable}
                            </span>
                          </button>

                          <button
                            type="button"
                            aria-label={t.deleteItem}
                            onClick={() =>
                              setConfirmDeleteId(confirmingDelete ? null : item.id)
                            }
                            className="w-7 h-7 rounded-lg text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 active:scale-95 flex items-center justify-center transition-all cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {confirmingDelete && (
                        <div className="mt-2.5 pt-2.5 border-t border-rose-500/20 flex items-center justify-between gap-2">
                          <span className="text-xs text-rose-700 dark:text-rose-300 font-semibold">
                            Delete this dish?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] px-3 py-1 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-lg cursor-pointer"
                            >
                              {t.cancel}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="min-h-[34px] px-3 py-1 text-xs font-semibold text-white bg-rose-600 rounded-lg cursor-pointer"
                            >
                              {t.deleteItem}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Add & Edit Dish Bottom Sheet */}
      <BottomSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="sm:max-w-lg"
        handleStyle="bar"
        ariaLabel={editingItem ? 'Edit Dish' : t.addMenuItemBtn}
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
            {editingItem ? 'Edit Dish' : t.addMenuItemBtn}
          </h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setModalOpen(false)}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  Dish Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.ITEM_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Signature Mohinga"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  Subtitle (Optional)
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.ITEM_NAME_MAX}
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  Price ({restaurant.currency}) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={BLUEPRINT_LIMITS.PRICE_MAX}
                  step="any"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div className="sm:col-span-2">
                <CreatableSelectField
                  key={`${editingItem?.id ?? 'new'}-${modalOpen}`}
                  label="Category"
                  required
                  value={category}
                  onChange={setCategory}
                  options={categories.length > 0 ? categories : DEFAULT_CATEGORIES}
                  maxLength={BLUEPRINT_LIMITS.CATEGORY_MAX}
                  newPlaceholder="Enter new category..."
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.ITEM_DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 resize-none transition-colors"
                />
              </div>
            </div>

            <ImagePickerField
              restaurantId={restaurant.id}
              restaurantIsActive={restaurant.isActive}
              currency={restaurant.currency}
              ownerId={ownerId}
              label={t.dishPhotoLabel}
              value={imageUrl}
              onChange={setImageUrl}
              galleryImages={galleryImages}
              loadingGallery={loadingGallery}
              onGalleryUpdated={onGalleryUpdated}
              onOpenGalleryManager={() => setGallerySheetOpen(true)}
              allowCustomUpload={activePlan?.features.allowCustomGalleryUpload ?? true}
              maxUploadedPhotos={activePlan?.maxGalleryPhotos ?? -1}
              planName={planName}
              onOpenUpgrade={onOpenUpgrade}
            />

            <div className="flex items-center gap-6 pt-1">
              <label className="min-h-[40px] inline-flex items-center gap-2.5 text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                <span>{t.available}</span>
              </label>
              <label className="min-h-[40px] inline-flex items-center gap-2.5 text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPopular}
                  onChange={(e) => setIsPopular(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                <span>{t.popularTag}</span>
              </label>
            </div>

            {error && (
              <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
                {error}
              </p>
            )}
          </div>

          <div className="px-5 py-4 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 sm:flex-none min-h-[46px] px-5 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:bg-[#ECEAE3] rounded-xl cursor-pointer transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex-1 min-h-[46px] px-5 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
            >
              {saving ? t.saving : t.saveChanges}
            </button>
          </div>
        </form>
      </BottomSheet>

      <PhotoGallerySheet
        open={gallerySheetOpen}
        onClose={() => setGallerySheetOpen(false)}
        restaurantId={restaurant.id}
        restaurantIsActive={restaurant.isActive}
        currency={restaurant.currency}
        ownerId={ownerId}
        galleryImages={galleryImages}
        loadingGallery={loadingGallery}
        onGalleryUpdated={onGalleryUpdated}
        onSampleHidden={onSampleHidden}
        onSelectImage={modalOpen ? (url) => setImageUrl(url) : undefined}
        selectedUrl={modalOpen ? imageUrl : undefined}
        allowCustomUpload={activePlan?.features.allowCustomGalleryUpload ?? true}
        maxUploadedPhotos={activePlan?.maxGalleryPhotos ?? -1}
        planName={planName}
        onOpenUpgrade={onOpenUpgrade}
      />
    </div>
  );
}
