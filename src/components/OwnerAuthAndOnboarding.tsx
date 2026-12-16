import { useState } from 'react';
import { Check, LogIn } from 'lucide-react';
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
import { createRestaurant } from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSelector } from './ThemeSelector';

interface OwnerSignInScreenProps {
  lang: Lang;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  signingIn: boolean;
  authError: string | null;
  onSignIn: () => void;
  onToggleLang: () => void;
}

export function OwnerSignInScreen({
  lang,
  themeMode,
  onChangeTheme,
  signingIn,
  authError,
  onSignIn,
  onToggleLang,
}: OwnerSignInScreenProps) {
  const t = copy[lang];

  return (
    <div className="min-h-[100dvh] bg-[#F4F5F7] dark:bg-zinc-950 flex flex-col justify-between p-5 pt-safe pb-safe">
      <div className="flex items-center justify-end gap-2">
        <ThemeSelector
          themeMode={themeMode}
          onChangeTheme={onChangeTheme}
          lang={lang}
          variant="compact"
        />
        <button
          type="button"
          onClick={onToggleLang}
          className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.98] rounded-xl transition-all cursor-pointer shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-none"
        >
          {lang === 'my' ? 'English' : 'မြန်မာ'}
        </button>
      </div>

      <main className="flex-1 flex items-center justify-center py-6">
        <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl p-7 sm:p-8 text-center shadow-[0_4px_24px_rgba(9,9,11,0.05)] dark:shadow-none">
          <img
            src="/icon.svg?v=3"
            alt={t.brand}
            className="w-16 h-16 mx-auto rounded-2xl mb-5 shadow-xs"
          />

          <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 mb-2">
            {t.brand}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-7">
            {lang === 'my'
              ? 'ဆိုင်ရှင်အကောင့်ဖြင့် ဝင်ရောက်ပြီး Menu၊ QR နှင့် အော်ဒါများ စီမံပါ'
              : 'Sign in as a shop owner to manage menus, QR codes, and live orders'}
          </p>

          {authError && (
            <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl p-3.5 mb-5 text-left">
              {authError}
            </p>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 py-3 px-4 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-60 rounded-xl transition-all cursor-pointer shadow-xs"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{signingIn ? t.signingIn : t.signInWithGoogle}</span>
            </button>

            <PWAInstallButton lang={lang} variant="sidebar" showFallbackGuide />
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-zinc-400 dark:text-zinc-500 pb-2">
        {lang === 'my'
          ? 'Customer များသည် စားပွဲ QR စကန်ဖတ်၍ တိုက်ရိုက်မှာယူနိုင်ပါသည်'
          : 'Customers order directly by scanning your table QR codes'}
      </footer>
    </div>
  );
}

interface CreateShopFormProps {
  lang: Lang;
  ownerId: string;
  onCreated: (restaurant: Restaurant) => void;
  onCancel?: () => void;
}

export function CreateShopForm({ lang, ownerId, onCreated, onCancel }: CreateShopFormProps) {
  const t = copy[lang];
  const [name, setName] = useState('');
  const [cuisine, setCuisine] = useState(
    lang === 'my' ? 'မြန်မာထမင်းနှင့် ခေါက်ဆွဲဆိုင်' : 'Burmese Bistro & Cafe'
  );
  const [city, setCity] = useState(lang === 'my' ? 'ရန်ကုန်' : 'Yangon');
  const [currency, setCurrency] = useState<CurrencyCode>('MMK');
  const [tagline, setTagline] = useState('');
  const [coverImage, setCoverImage] = useState<string>(GENERATED_ASSETS.hero);
  const [seedStarterData, setSeedStarterData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await createRestaurant({
        ownerId,
        name,
        cuisine,
        city,
        currency,
        tagline,
        coverImage,
        seedStarterData,
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create restaurant');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-5 sm:p-8 shadow-[0_1px_4px_rgba(9,9,11,0.04)] dark:shadow-none">
      <div className="mb-6">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-950 dark:text-zinc-50 mb-1">
          {t.createShopTitle}
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.createShopDesc}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.shopNameLabel} *
            </label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.SHOP_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.shopNamePlaceholder}
              className="w-full min-h-[46px] px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.cuisineLabel} *
            </label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.CUISINE_MAX}
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              placeholder={t.cuisinePlaceholder}
              className="w-full min-h-[46px] px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.cityLabel}
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.CITY_MAX}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t.cityPlaceholder}
              className="w-full min-h-[46px] px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.currencyLabel}
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[46px] px-3.5 py-2.5 text-base sm:text-sm border border-zinc-200 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
            >
              <option value="MMK" className="bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50">MMK (Ks)</option>
              <option value="USD" className="bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50">USD ($)</option>
              <option value="THB" className="bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50">THB (฿)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.taglineLabel}
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.TAGLINE_MAX}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder={t.taglinePlaceholder}
              className="w-full min-h-[46px] px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-zinc-950/60 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
            {t.coverImageLabel}
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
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

        <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F4F5F7] dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 cursor-pointer">
          <input
            type="checkbox"
            checked={seedStarterData}
            onChange={(e) => setSeedStarterData(e.target.checked)}
            className="mt-1 w-4 h-4 rounded accent-zinc-950 dark:accent-zinc-100 shrink-0"
          />
          <span className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
            {lang === 'my'
              ? 'နမူနာ ဟင်းပွဲ ၅ မျိုးနှင့် စားပွဲ QR ၄ လုံး (T-01 မှ VIP-1) ကို တစ်ပါတည်း ထည့်ပေးမည်။'
              : 'Include 5 starter dishes and 4 table QR codes (T-01 to VIP-1) right away.'}
          </span>
        </label>

        {error && (
          <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl p-3.5">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-sm font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
            >
              {t.cancel}
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
          >
            {submitting ? t.creatingShop : t.createShopSubmit}
          </button>
        </div>
      </form>
    </div>
  );
}
