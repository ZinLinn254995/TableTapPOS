import { useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  ExternalLink,
  LogOut,
  Palette,
  Pencil,
  Plus,
  Store,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BLUEPRINT_LIMITS,
  GENERATED_ASSETS,
  IMAGE_PRESETS,
  type CurrencyCode,
  type Restaurant,
  type ThemeMode,
} from '../types';
import { t } from '../i18n';
import { updateRestaurantDetails } from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';
import { ThemeSelector } from './ThemeSelector';

interface OwnerSettingsPanelProps {
  user: User;
  activeShop: Restaurant;
  restaurants: Restaurant[];
  menuCount: number;
  tableCount: number;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onSelectShop: (shopId: string) => void;
  onCreateNewShop: () => void;
  onShopUpdated: () => Promise<void>;
  onPreviewMenu: () => void;
  onSignOut: () => void;
}

const CURRENCY_OPTIONS: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'MMK', label: 'MMK (Ks)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'THB', label: 'THB (฿)' },
];

export function OwnerSettingsPanel({
  user,
  activeShop,
  restaurants,
  menuCount,
  tableCount,
  themeMode,
  onChangeTheme,
  onSelectShop,
  onCreateNewShop,
  onShopUpdated,
  onPreviewMenu,
  onSignOut,
}: OwnerSettingsPanelProps) {

  const [isActive, setIsActive] = useState(activeShop.isActive);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(activeShop.name);
  const [cuisine, setCuisine] = useState(activeShop.cuisine);
  const [city, setCity] = useState(activeShop.city);
  const [tagline, setTagline] = useState(activeShop.tagline);
  const [currency, setCurrency] = useState<CurrencyCode>(activeShop.currency);
  const [coverImage, setCoverImage] = useState(activeShop.coverImage);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setIsActive(activeShop.isActive);
  }, [activeShop.isActive]);

  function openEditSheet() {
    setName(activeShop.name);
    setCuisine(activeShop.cuisine);
    setCity(activeShop.city);
    setTagline(activeShop.tagline);
    setCurrency(activeShop.currency);
    setCoverImage(activeShop.coverImage);
    setErrorMsg(null);
    setEditOpen(true);
  }

  async function handleToggleActive() {
    if (togglingStatus) return;
    const nextActive = !isActive;
    setIsActive(nextActive);
    setTogglingStatus(true);
    try {
      await updateRestaurantDetails(activeShop.id, {
        name: activeShop.name,
        cuisine: activeShop.cuisine,
        city: activeShop.city,
        tagline: activeShop.tagline,
        currency: activeShop.currency,
        coverImage: activeShop.coverImage,
        isActive: nextActive,
      });
      await onShopUpdated();
    } catch {
      setIsActive(!nextActive);
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !name.trim() || !cuisine.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateRestaurantDetails(activeShop.id, {
        name,
        cuisine,
        city,
        tagline,
        currency,
        coverImage,
        isActive,
      });
      await onShopUpdated();
      setEditOpen(false);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  }

  const ownerInitial = (user.displayName || user.email || 'O').trim().charAt(0).toUpperCase();

  const inputClass =
    'w-full min-h-[48px] px-3.5 py-1.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors';

  return (
    <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-start">
      {/* Bistro Profile Hero Card */}
      <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="relative h-32 sm:h-40 w-full bg-[#141720] overflow-hidden">
          <FoodImage
            src={activeShop.coverImage || GENERATED_ASSETS.hero}
            alt={activeShop.name}
            fallbackTitle={activeShop.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/85 via-[#0B0D11]/30 to-transparent" />
          <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3 text-[#F5F3EE]">
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight truncate leading-[1.35]">
                {activeShop.name}
              </h2>
              <p className="text-xs text-[#E5E3DC] truncate mt-0.5">
                {activeShop.cuisine}
                {activeShop.city ? ` · ${activeShop.city}` : ''}
                {` · ${activeShop.currency}`}
              </p>
            </div>
          </div>
        </div>

        <div className="p-3.5 space-y-3">
          {activeShop.tagline && (
            <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">{activeShop.tagline}</p>
          )}

          <div className="flex items-center justify-between gap-2 text-xs text-[#646873] dark:text-[#9499A6]">
            <span className="font-mono font-medium tabular-nums">
              {menuCount} dishes · {tableCount} tables
            </span>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                <span>{t.saved}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={openEditSheet}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span>Edit Shop</span>
            </button>

            <button
              type="button"
              onClick={onPreviewMenu}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Preview Menu</span>
            </button>
          </div>
        </div>
      </section>

      <div className="space-y-3 sm:space-y-4">
        {/* Shops Switcher */}
        <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="px-4 py-2.5 flex items-center justify-between gap-3 border-b border-[#EFECE6] dark:border-white/[0.06]">
          <span className="text-xs font-semibold text-[#646873] dark:text-[#9499A6]">
            My Restaurants
          </span>
          <button
            type="button"
            onClick={onCreateNewShop}
            className="h-8 inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Add</span>
          </button>
        </div>

        <div className="divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
          {restaurants.map((shop) => {
            const selected = shop.id === activeShop.id;
            return (
              <button
                key={shop.id}
                type="button"
                onClick={() => onSelectShop(shop.id)}
                className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-amber-500/[0.07] dark:bg-amber-400/[0.07]'
                    : 'hover:bg-[#F5F4F0]/60 dark:hover:bg-[#1B1F29]/50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                    {shop.name}
                  </p>
                  <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate mt-0.5">
                    {shop.cuisine}
                    {shop.city ? ` · ${shop.city}` : ''}
                  </p>
                </div>
                {selected ? (
                  <span className="w-6 h-6 rounded-full bg-amber-500 text-[#0B0D11] flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Unified Preferences Group */}
      <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
        {/* Store Status Switch */}
        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                isActive
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
                  : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#7C808B] dark:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08]'
              }`}
            >
              <Store className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                {isActive ? t.shopOpenStatus : t.shopClosedStatus}
              </p>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                Accept or pause QR orders
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            aria-label={isActive ? t.shopOpenStatus : t.shopClosedStatus}
            disabled={togglingStatus}
            onClick={handleToggleActive}
            className={`w-12 h-7 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer disabled:opacity-60 ${
              isActive ? 'bg-emerald-600 justify-end' : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
            }`}
          >
            <span className="w-6 h-6 rounded-full bg-white shadow-sm block" />
          </button>
        </div>

        {/* Appearance */}
        <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-amber-600 dark:text-amber-400 border border-[#E5E3DC] dark:border-white/[0.08] flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                Appearance
              </p>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                Light, dark, or system
              </p>
            </div>
          </div>

          <ThemeSelector
            themeMode={themeMode}
            onChangeTheme={onChangeTheme}
            variant="segmented"
          />
        </div>

        {/* Account & Sign Out */}
        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#141720] dark:bg-amber-400 text-amber-400 dark:text-[#0B0D11] font-display text-xs font-bold flex items-center justify-center shrink-0">
              {ownerInitial}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                {user.displayName || 'Shop Owner'}
              </p>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="h-8 inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/20 rounded-lg shrink-0 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </section>
      </div>

      {/* Edit Shop Details BottomSheet */}
      <BottomSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        maxWidthClass="sm:max-w-lg"
        handleStyle="bar"
        ariaLabel="Edit Shop Details"
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
            Edit Shop Details
          </h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setEditOpen(false)}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  {t.shopNameLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.SHOP_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  {t.cuisineLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.CUISINE_MAX}
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  {t.cityLabel}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.CITY_MAX}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  {t.taglineLabel}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.TAGLINE_MAX}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  {t.currencyLabel}
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-xl">
                  {CURRENCY_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setCurrency(opt.code)}
                      className={`min-h-[40px] px-2.5 py-1.5 text-xs font-semibold font-mono rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                        currency === opt.code
                          ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] shadow-xs'
                          : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-2">
                {t.coverImageLabel}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {IMAGE_PRESETS.map((preset) => {
                  const selected = coverImage === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setCoverImage(preset.url)}
                      className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        selected
                          ? 'border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/20'
                          : 'border-transparent hover:border-[#D8D4CA] dark:hover:border-white/20'
                      }`}
                    >
                      <FoodImage
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                      />
                      {selected && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-amber-500 text-[#0B0D11] flex items-center justify-center shadow-xs">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
                {errorMsg}
              </p>
            )}
          </div>

          <div className="px-5 py-4 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:bg-[#ECEAE3] rounded-xl cursor-pointer transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim() || !cuisine.trim()}
              className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
            >
              {saving ? t.saving : t.saveChanges}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
