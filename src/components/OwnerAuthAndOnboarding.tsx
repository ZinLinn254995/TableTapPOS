import { useState } from 'react';
import {
  BLUEPRINT_LIMITS,
  GENERATED_ASSETS,
  type CurrencyCode,
  type GalleryImage,
  type Restaurant,
  type ThemeMode,
} from '../types';
import { t } from '../i18n';
import {
  buildUnifiedGalleryImages,
  createRestaurant,
  getGalleryItemRef,
  getGalleryRef,
  getLocalHiddenPresetIds,
  updateRestaurantDetails,
  uploadGalleryImage,
} from '../services/firestoreService';
import type { CompressedImageResult } from '../utils/imageUpload';
import { LandingPage } from './LandingPage';
import { ImagePickerField, PENDING_GALLERY_REF } from './PhotoGallery';

interface OwnerSignInScreenProps {
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  signingIn: boolean;
  authError: string | null;
  onSignIn: () => void;
}

export function OwnerSignInScreen({
  themeMode,
  onChangeTheme,
  signingIn,
  authError,
  onSignIn,
}: OwnerSignInScreenProps) {
  return (
    <LandingPage
      themeMode={themeMode}
      onChangeTheme={onChangeTheme}
      signingIn={signingIn}
      authError={authError}
      onSignIn={onSignIn}
    />
  );
}

interface CreateShopFormProps {
  ownerId: string;
  activeShopId?: string;
  activeShopIsActive?: boolean;
  activeShopCurrency?: CurrencyCode;
  galleryImages?: GalleryImage[];
  loadingGallery?: boolean;
  onGalleryUpdated?: (nextImages: GalleryImage[]) => void;
  onCreated: (restaurant: Restaurant) => void;
  onCancel?: () => void;
}

export function CreateShopForm({
  ownerId,
  activeShopId,
  activeShopIsActive = true,
  activeShopCurrency = 'MMK',
  galleryImages,
  loadingGallery = false,
  onGalleryUpdated,
  onCreated,
  onCancel,
}: CreateShopFormProps) {
  const [localGallery, setLocalGallery] = useState<GalleryImage[]>(() =>
    buildUnifiedGalleryImages([], new Set(getLocalHiddenPresetIds(ownerId)), ownerId)
  );
  const resolvedGallery = galleryImages ?? localGallery;
  const handleGalleryUpdated = onGalleryUpdated ?? setLocalGallery;

  const [name, setName] = useState('');
  const [cuisine, setCuisine] = useState('Burmese Bistro & Cafe');
  const [city, setCity] = useState('Yangon');
  const [phone, setPhone] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('MMK');
  const [tagline, setTagline] = useState('');
  const [coverImage, setCoverImage] = useState<string>(() => {
    const heroMatch = resolvedGallery.find((g) => g.dataUrl === GENERATED_ASSETS.hero);
    if (heroMatch) return GENERATED_ASSETS.hero;
    return resolvedGallery[0] ? getGalleryItemRef(resolvedGallery[0]) : GENERATED_ASSETS.hero;
  });
  const [pendingCoverUpload, setPendingCoverUpload] = useState<CompressedImageResult | null>(null);
  const [seedStarterData, setSeedStarterData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const hasPendingCover = coverImage === PENDING_GALLERY_REF && pendingCoverUpload !== null;
      const created = await createRestaurant({
        ownerId,
        name,
        cuisine,
        city,
        phone,
        currency,
        tagline,
        coverImage: hasPendingCover ? GENERATED_ASSETS.hero : coverImage,
        seedStarterData,
      });

      if (hasPendingCover && pendingCoverUpload) {
        try {
          const uploaded = await uploadGalleryImage(
            created.id,
            ownerId,
            pendingCoverUpload,
            currency
          );
          const galleryRef = getGalleryRef(created.id, uploaded.id);
          await updateRestaurantDetails(created.id, {
            name: created.name,
            cuisine: created.cuisine,
            city: created.city,
            tagline: created.tagline,
            currency: created.currency,
            coverImage: galleryRef,
            isActive: created.isActive,
          });
          created.coverImage = galleryRef;
          handleGalleryUpdated([uploaded, ...resolvedGallery]);
        } catch {
          // Shop already created with fallback cover; owner can re-upload in settings
        }
      }

      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create restaurant');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'w-full min-h-[48px] px-3.5 py-1.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors';

  return (
    <div className="max-w-xl mx-auto bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl p-6 sm:p-8 shadow-[0_4px_20px_rgba(20,23,32,0.05)] dark:shadow-none">
      <div className="mb-6">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] mb-1">
          {t.createShopTitle}
        </h2>
        <p className="text-sm text-[#646873] dark:text-[#9499A6]">{t.createShopDesc}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
              {t.shopNameLabel} *
            </label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.SHOP_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.shopNamePlaceholder}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
              {t.cuisineLabel} *
            </label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.CUISINE_MAX}
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              placeholder={t.cuisinePlaceholder}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
              {t.cityLabel}
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.CITY_MAX}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t.cityPlaceholder}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
              {t.currencyLabel}
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className={inputClass}
            >
              <option value="MMK" className="bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE]">MMK (Ks)</option>
              <option value="USD" className="bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE]">USD ($)</option>
              <option value="THB" className="bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE]">THB (฿)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
              Shop Phone <span className="font-normal text-[#7C808B] dark:text-[#7A808E]">(Optional)</span>
            </label>
            <input
              type="tel"
              inputMode="tel"
              maxLength={BLUEPRINT_LIMITS.SHOP_PHONE_MAX}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09xxxxxxxxx (used for Call Shop button on online orders)"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
              {t.taglineLabel}
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.TAGLINE_MAX}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder={t.taglinePlaceholder}
              className={inputClass}
            />
          </div>
        </div>

        <ImagePickerField
          restaurantId={activeShopId}
          restaurantIsActive={activeShopIsActive}
          currency={activeShopCurrency}
          ownerId={ownerId}
          label={t.coverImageLabel}
          value={coverImage}
          onChange={setCoverImage}
          galleryImages={resolvedGallery}
          loadingGallery={loadingGallery}
          onGalleryUpdated={handleGalleryUpdated}
          pendingUpload={pendingCoverUpload}
          onPendingUploadChange={setPendingCoverUpload}
        />

        <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] cursor-pointer">
          <input
            type="checkbox"
            checked={seedStarterData}
            onChange={(e) => setSeedStarterData(e.target.checked)}
            className="mt-1 w-4 h-4 rounded accent-amber-500 shrink-0"
          />
          <span className="text-xs text-[#4A4E59] dark:text-[#C8CCD6] leading-relaxed">
            Include 5 starter dishes and 4 table QR codes (T-01 to VIP-1) right away.
          </span>
        </label>

        {error && (
          <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl p-3.5">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] active:scale-[0.98] rounded-xl transition-all cursor-pointer"
            >
              {t.cancel}
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer shadow-xs"
          >
            {submitting ? t.creatingShop : t.createShopSubmit}
          </button>
        </div>
      </form>
    </div>
  );
}
