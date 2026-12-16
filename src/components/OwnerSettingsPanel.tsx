import { useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  ExternalLink,
  Globe,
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
  type Lang,
  type Restaurant,
  type ThemeMode,
} from '../types';
import { copy } from '../i18n';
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
  lang: Lang;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onSelectShop: (shopId: string) => void;
  onCreateNewShop: () => void;
  onShopUpdated: () => Promise<void>;
  onPreviewMenu: () => void;
  onToggleLang: () => void;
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
  lang,
  themeMode,
  onChangeTheme,
  onSelectShop,
  onCreateNewShop,
  onShopUpdated,
  onPreviewMenu,
  onToggleLang,
  onSignOut,
}: OwnerSettingsPanelProps) {
  const t = copy[lang];

  const [isActive, setIsActive] = useState(activeShop.isActive);
  const [togglingStatus, setTogglingStatus] = useState(false);

  // Edit Sheet (opened ONLY when owner taps Edit)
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

  return (
    <div className="max-w-2xl space-y-4">
      {/* Clean Read-Only Shop Profile Card */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none">
        {/* Compact Cover Strip */}
        <div className="relative h-28 sm:h-36 w-full bg-zinc-950 overflow-hidden">
          <FoodImage
            src={activeShop.coverImage || GENERATED_ASSETS.hero}
            alt={activeShop.name}
            fallbackTitle={activeShop.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/75 via-zinc-950/20 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3 text-white">
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight truncate leading-[1.35]">
                {activeShop.name}
              </h2>
              <p className="text-xs text-white/80 truncate mt-0.5">
                {activeShop.cuisine}
                {activeShop.city ? ` · ${activeShop.city}` : ''}
                {` · ${activeShop.currency}`}
              </p>
            </div>
          </div>
        </div>

        {/* Shop Summary + Edit & Preview Actions */}
        <div className="p-4 space-y-3.5">
          {activeShop.tagline && (
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{activeShop.tagline}</p>
          )}

          <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="font-mono font-medium tabular-nums">
              {menuCount} {lang === 'my' ? 'ဟင်းပွဲ' : 'dishes'} · {tableCount}{' '}
              {lang === 'my' ? 'စားပွဲ' : 'tables'}
            </span>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                <span>{t.saved}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={openEditSheet}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'my' ? 'ဆိုင်အချက်အလက် ပြင်မည်' : 'Edit Shop'}</span>
            </button>

            <button
              type="button"
              onClick={onPreviewMenu}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-zinc-600 dark:text-zinc-400" />
              <span>{lang === 'my' ? 'မီနူးကြည့်မည်' : 'Preview Menu'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Simple Grouped List: Shops Switcher */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none">
        <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800">
          <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {lang === 'my' ? 'ကျွန်ုပ်၏ ဆိုင်များ' : 'My Restaurants'}
          </span>
          <button
            type="button"
            onClick={onCreateNewShop}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-zinc-950 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'my' ? 'ဆိုင်သစ်ထည့်မည်' : 'Add Shop'}</span>
          </button>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {restaurants.map((shop) => {
            const selected = shop.id === activeShop.id;
            return (
              <button
                key={shop.id}
                type="button"
                onClick={() => onSelectShop(shop.id)}
                className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-zinc-50 dark:bg-zinc-800/70'
                    : 'hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                    {shop.name}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {shop.cuisine}
                    {shop.city ? ` · ${shop.city}` : ''}
                  </p>
                </div>
                {selected ? (
                  <span className="w-6 h-6 rounded-full bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                ) : (
                  <ChevronRight className="w-4 h-4 text-zinc-300 dark:text-zinc-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Unified Grouped List: Store Status, Theme, Language & Account */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none">
        {/* Shop Open/Pause Toggle Row */}
        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                isActive
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/60'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 border border-zinc-200/70 dark:border-zinc-700'
              }`}
            >
              <Store className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                {isActive ? t.shopOpenStatus : t.shopClosedStatus}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {lang === 'my'
                  ? 'QR အော်ဒါလက်ခံမှု ဖွင့် / ပိတ်'
                  : 'Accept or pause QR orders'}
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
              isActive ? 'bg-emerald-600 justify-end' : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
            }`}
          >
            <span className="w-6 h-6 rounded-full bg-white shadow-sm block" />
          </button>
        </div>

        {/* Theme Mode Row (Light / Dark / System) */}
        <div className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 text-zinc-600 dark:text-zinc-300 border border-zinc-200/70 dark:border-zinc-700/70 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                {lang === 'my' ? 'အပြင်အဆင်' : 'Appearance'}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {lang === 'my' ? 'အလင်း / အမှောင် / စနစ်' : 'Light, dark, or system'}
              </p>
            </div>
          </div>

          <ThemeSelector
            themeMode={themeMode}
            onChangeTheme={onChangeTheme}
            lang={lang}
            variant="segmented"
          />
        </div>

        {/* Language Row */}
        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 text-zinc-600 dark:text-zinc-300 border border-zinc-200/70 dark:border-zinc-700/70 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                {lang === 'my' ? 'ဘာသာစကား' : 'Language'}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {lang === 'my' ? 'မြန်မာ / English' : 'Burmese or English'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => {
                if (lang !== 'my') onToggleLang();
              }}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                lang === 'my'
                  ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              မြန်မာ
            </button>
            <button
              type="button"
              onClick={() => {
                if (lang !== 'en') onToggleLang();
              }}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                lang === 'en'
                  ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Account & Sign Out Row */}
        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 font-display text-xs font-bold flex items-center justify-center shrink-0">
              {ownerInitial}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                {user.displayName || 'Shop Owner'}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100/80 dark:hover:bg-red-950/60 border border-red-200/70 dark:border-red-900/60 active:scale-[0.98] rounded-xl shrink-0 transition-all whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </section>

      {/* Edit Shop Details BottomSheet (Opens ONLY when owner enters Edit Mode) */}
      <BottomSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        maxWidthClass="sm:max-w-lg"
        handleStyle="bar"
        ariaLabel={lang === 'my' ? 'ဆိုင်အချက်အလက် ပြင်ဆင်ရန်' : 'Edit Shop Details'}
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
            {lang === 'my' ? 'ဆိုင်အချက်အလက် ပြင်ဆင်ရန်' : 'Edit Shop Details'}
          </h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setEditOpen(false)}
            className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.shopNameLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.SHOP_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.cuisineLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.CUISINE_MAX}
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.cityLabel}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.CITY_MAX}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.taglineLabel}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.TAGLINE_MAX}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.currencyLabel}
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
                  {CURRENCY_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setCurrency(opt.code)}
                      className={`min-h-[40px] px-2.5 py-1.5 text-xs font-semibold font-mono rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                        currency === opt.code
                          ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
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
                          ? 'border-zinc-950 dark:border-zinc-100'
                          : 'border-transparent hover:border-zinc-300 dark:hover:border-zinc-600'
                      }`}
                    >
                      <FoodImage
                        src={preset.url}
                        alt={lang === 'my' ? preset.labelMy : preset.labelEn}
                        className="w-full h-full object-cover"
                      />
                      {selected && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center shadow-xs">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl p-3">
                {errorMsg}
              </p>
            )}
          </div>

          <div className="px-5 py-4 pb-safe border-t border-zinc-100 dark:border-zinc-800 bg-[#F4F5F7] dark:bg-zinc-950 flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl cursor-pointer transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim() || !cuisine.trim()}
              className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
            >
              {saving ? t.saving : t.saveChanges}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
