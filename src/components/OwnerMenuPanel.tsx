import { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_CATEGORIES,
  formatCurrency,
  GENERATED_ASSETS,
  IMAGE_PRESETS,
  type Lang,
  type MenuItem,
  type Restaurant,
} from '../types';
import { copy } from '../i18n';
import {
  createMenuItem,
  deleteMenuItem,
  seedSampleMenuItems,
  toggleMenuItemAvailability,
  updateMenuItem,
} from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';

interface OwnerMenuPanelProps {
  restaurant: Restaurant;
  ownerId: string;
  items: MenuItem[];
  lang: Lang;
  onRefresh: () => Promise<void>;
}

export function OwnerMenuPanel({
  restaurant,
  ownerId,
  items,
  lang,
  onRefresh,
}: OwnerMenuPanelProps) {
  const t = copy[lang];
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Form state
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

  function openCreateModal() {
    setEditingItem(null);
    setName('');
    setNameEn('');
    setDescription('');
    setCategory(DEFAULT_CATEGORIES[0]);
    setPrice('4500');
    setImageUrl(GENERATED_ASSETS.mohinga);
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
    setSeeding(true);
    try {
      await seedSampleMenuItems(restaurant.id, ownerId);
      await onRefresh();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Crisp Search + Add Bar */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchMenuPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200/90 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
          />
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{lang === 'my' ? 'အသစ်ထည့်' : t.addMenuItemBtn}</span>
          </button>
        )}
      </div>

      {/* Swipeable Category Filter Bar */}
      {items.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-[0.98] ${
              categoryFilter === 'ALL'
                ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-xs'
                : 'bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
            }`}
          >
            {t.allCategories}{' '}
            <span
              className={`font-mono ml-1 tabular-nums ${
                categoryFilter === 'ALL' ? 'text-white/75 dark:text-zinc-950/75' : 'text-zinc-400 dark:text-zinc-500'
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
              className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-[0.98] ${
                categoryFilter === cat
                  ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-xs'
                  : 'bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Empty State / Grouped Category Menu */}
      {items.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-8 sm:p-12 text-center shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none">
          <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50 mb-1.5">
            {lang === 'my' ? 'မီနူးဟင်းပွဲ မထည့်ရသေးပါ' : 'Your menu is empty'}
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto mb-6">
            {lang === 'my'
              ? 'ဟင်းပွဲအသစ်များ ကိုယ်တိုင်ထည့်သွင်းနိုင်သလို နမူနာ မြန်မာဟင်းပွဲ ၅ မျိုးကိုလည်း တစ်ချက်နှိပ်၍ စမ်းသပ်ထည့်သွင်းနိုင်ပါသည်။'
              : 'Add your first dish manually or load 5 sample Burmese dishes to preview your QR menu right away.'}
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addMenuItemBtn}</span>
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadSample}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-[0.98] rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>{seeding ? t.loadingSample : t.loadSampleBtn}</span>
            </button>
          </div>
        </div>
      ) : groupedSections.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
          {lang === 'my' ? 'ရှာဖွေထားသော ဟင်းပွဲ မတွေ့ပါ။' : 'No menu items match your filter.'}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedSections.map((section) => (
            <section key={section.category} className="space-y-1.5">
              <div className="flex items-baseline justify-between px-1">
                <h2 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide leading-[1.5]">
                  {section.category}
                </h2>
                <span className="font-mono text-xs font-medium text-zinc-400 dark:text-zinc-500 tabular-nums">
                  {section.items.length}
                </span>
              </div>

              {/* Unified Minimalist List View (Mobile, Tablet & Desktop) */}
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none">
                {section.items.map((item) => {
                  const confirmingDelete = confirmDeleteId === item.id;
                  return (
                    <article
                      key={item.id}
                      className={`px-3.5 py-2.5 sm:px-4 sm:py-3 transition-opacity ${
                        item.isAvailable ? '' : 'opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {/* Compact Thumbnail + Dish Name & Price */}
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer group"
                        >
                          <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/60 dark:border-zinc-700/60 shrink-0">
                            <FoodImage
                              src={item.imageUrl}
                              alt={item.name}
                              fallbackTitle={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate leading-[1.5] group-hover:text-zinc-700 dark:group-hover:text-zinc-300 transition-colors">
                                {item.name}
                              </h3>
                              {item.isPopular && item.isAvailable && (
                                <span className="hidden sm:inline text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                                  · {t.popularTag}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                              <span className="font-mono text-xs sm:text-[13px] font-bold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                                {formatCurrency(item.price, restaurant.currency)}
                              </span>
                              {!item.isAvailable ? (
                                <span className="text-[11px] font-semibold text-red-600 dark:text-red-400 truncate">
                                  · {t.unavailable}
                                </span>
                              ) : item.nameEn ? (
                                <span className="hidden md:inline text-xs text-zinc-400 dark:text-zinc-500 truncate">
                                  · {item.nameEn}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </button>

                        {/* Minimalist Inline Controls: Stock Switch + Edit + Delete */}
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.isAvailable}
                            aria-label={`${item.name}: ${item.isAvailable ? t.available : t.unavailable}`}
                            onClick={() => handleToggleStock(item)}
                            className="min-h-[36px] inline-flex items-center gap-2 px-1 cursor-pointer"
                          >
                            <span
                              className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                                item.isAvailable
                                  ? 'bg-emerald-600 justify-end'
                                  : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                              }`}
                            >
                              <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
                            </span>
                            <span
                              className={`hidden md:inline text-xs font-medium min-w-[68px] text-left ${
                                item.isAvailable ? 'text-emerald-700 dark:text-emerald-400' : 'text-zinc-400 dark:text-zinc-500'
                              }`}
                            >
                              {item.isAvailable ? t.available : t.unavailable}
                            </span>
                          </button>

                          <button
                            type="button"
                            aria-label={t.editItem}
                            onClick={() => openEditModal(item)}
                            className="w-9 h-9 rounded-xl text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 active:scale-95 flex items-center justify-center transition-all cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            aria-label={t.deleteItem}
                            onClick={() =>
                              setConfirmDeleteId(confirmingDelete ? null : item.id)
                            }
                            className="w-9 h-9 rounded-xl text-zinc-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 active:scale-95 flex items-center justify-center transition-all cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {confirmingDelete && (
                        <div className="mt-2.5 pt-2.5 border-t border-red-100 dark:border-red-900/50 flex items-center justify-between gap-2">
                          <span className="text-xs text-red-700 dark:text-red-300 font-semibold">
                            {lang === 'my' ? 'ဖျက်ရန် သေချာပါသလား?' : 'Delete this dish?'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 rounded-lg cursor-pointer"
                            >
                              {t.cancel}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="min-h-[34px] px-3 py-1 text-xs font-semibold text-white bg-red-600 rounded-lg cursor-pointer"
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

      {/* Native Bottom Sheet (Mobile) / Modal (Desktop) for Add & Edit Dish */}
      <BottomSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="sm:max-w-lg"
        handleStyle="bar"
        ariaLabel={
          editingItem ? (lang === 'my' ? 'ဟင်းပွဲ ပြင်ဆင်ရန်' : 'Edit Dish') : t.addMenuItemBtn
        }
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
            {editingItem
              ? lang === 'my'
                ? 'ဟင်းပွဲ ပြင်ဆင်ရန်'
                : 'Edit Dish'
              : t.addMenuItemBtn}
          </h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setModalOpen(false)}
            className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {lang === 'my' ? 'ဟင်းပွဲအမည် *' : 'Dish Name *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.ITEM_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'my' ? 'ဥပမာ - ရန်ကုန်မုန့်ဟင်းခါး' : 'e.g. Signature Mohinga'}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {lang === 'my' ? 'အင်္ဂလိပ်အမည် (မထည့်လည်းရ)' : 'Secondary / English Name'}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.ITEM_NAME_MAX}
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {lang === 'my'
                    ? `ဈေးနှုန်း (${restaurant.currency}) *`
                    : `Price (${restaurant.currency}) *`}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={BLUEPRINT_LIMITS.PRICE_MAX}
                  step="any"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm font-mono tabular-nums bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {lang === 'my' ? 'အမျိုးအစား *' : 'Category *'}
                </label>
                <input
                  type="text"
                  required
                  list="menu-categories"
                  maxLength={BLUEPRINT_LIMITS.CATEGORY_MAX}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                />
                <datalist id="menu-categories">
                  {DEFAULT_CATEGORIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {lang === 'my' ? 'အသေးစိတ်ဖော်ပြချက်' : 'Description'}
                </label>
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.ITEM_DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 resize-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                {lang === 'my' ? 'ဟင်းပွဲဓာတ်ပုံ ရွေးချယ်ရန်' : 'Dish Photography Preset'}
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {IMAGE_PRESETS.map((preset) => {
                  const selected = imageUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        selected
                          ? 'border-zinc-950 dark:border-zinc-100'
                          : 'border-transparent hover:border-zinc-300 dark:hover:border-zinc-600'
                      }`}
                    >
                      <FoodImage src={preset.url} alt={preset.labelEn} />
                      {selected && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-6 pt-1">
              <label className="min-h-[40px] inline-flex items-center gap-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="w-4 h-4 accent-zinc-950 dark:accent-zinc-100"
                />
                <span>{t.available}</span>
              </label>
              <label className="min-h-[40px] inline-flex items-center gap-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPopular}
                  onChange={(e) => setIsPopular(e.target.checked)}
                  className="w-4 h-4 accent-zinc-950 dark:accent-zinc-100"
                />
                <span>{t.popularTag}</span>
              </label>
            </div>

            {error && (
              <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl p-3">
                {error}
              </p>
            )}
          </div>

          <div className="px-5 py-4 pb-safe border-t border-zinc-100 dark:border-zinc-800 bg-[#F4F5F7] dark:bg-zinc-950 flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 sm:flex-none min-h-[46px] px-5 py-2.5 text-sm font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl cursor-pointer transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex-1 min-h-[46px] px-5 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
            >
              {saving ? t.saving : t.saveChanges}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
