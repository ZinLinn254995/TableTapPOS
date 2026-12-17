import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Crown,
  ExternalLink,
  Images,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BLUEPRINT_LIMITS,
  GENERATED_ASSETS,
  type CurrencyCode,
  type GalleryImage,
  type PlanConfig,
  type PlanKey,
  type Restaurant,
  type ThemeMode,
  type UserSubscription,
} from '../types';
import { t } from '../i18n';
import {
  deleteRestaurantCompletely,
  updateRestaurantDetails,
} from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';
import { ThemeSelector } from './ThemeSelector';
import { ImagePickerField, PhotoGallerySheet } from './PhotoGallery';

interface OwnerSettingsPanelProps {
  user: User;
  activeShop: Restaurant;
  restaurants: Restaurant[];
  menuCount: number;
  tableCount: number;
  galleryImages: GalleryImage[];
  loadingGallery?: boolean;
  onGalleryUpdated: (nextImages: GalleryImage[]) => void;
  onSampleHidden?: (sampleId: string) => void;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onSelectShop: (shopId: string) => void;
  onCreateNewShop: () => void;
  onShopUpdated: () => Promise<void>;
  onShopDeleted?: (deletedShopId: string) => Promise<void>;
  onPreviewMenu: () => void;
  onSignOut: () => void;
  activePlan?: PlanConfig;
  effectivePlanKey?: PlanKey;
  userSubscription?: UserSubscription | null;
  isPlanExpired?: boolean;
  isAdmin?: boolean;
  onOpenAdminConsole?: () => void;
  onOpenUpgrade?: (reason?: string) => void;
  onOpenSupportChat?: (prefillDraft?: string) => void;
  unreadSupportCount?: number;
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
  galleryImages,
  loadingGallery = false,
  onGalleryUpdated,
  onSampleHidden,
  themeMode,
  onChangeTheme,
  onSelectShop,
  onCreateNewShop,
  onShopUpdated,
  onShopDeleted,
  onPreviewMenu,
  onSignOut,
  activePlan,
  effectivePlanKey = 'free',
  userSubscription = null,
  isPlanExpired = false,
  isAdmin = false,
  onOpenAdminConsole,
  onOpenUpgrade,
  onOpenSupportChat,
  unreadSupportCount = 0,
}: OwnerSettingsPanelProps) {

  const [isActive, setIsActive] = useState(activeShop.isActive);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [gallerySheetOpen, setGallerySheetOpen] = useState(false);
  const [name, setName] = useState(activeShop.name);
  const [cuisine, setCuisine] = useState(activeShop.cuisine);
  const [city, setCity] = useState(activeShop.city);
  const [tagline, setTagline] = useState(activeShop.tagline);
  const [currency, setCurrency] = useState<CurrencyCode>(activeShop.currency);
  const [coverImage, setCoverImage] = useState(activeShop.coverImage);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTargetShop, setDeleteTargetShop] = useState<Restaurant | null>(null);
  const [deletingShop, setDeletingShop] = useState(false);
  const [deleteShopError, setDeleteShopError] = useState<string | null>(null);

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

  async function handleConfirmDeleteShop() {
    if (!deleteTargetShop || deletingShop) return;
    setDeletingShop(true);
    setDeleteShopError(null);
    const targetId = deleteTargetShop.id;
    try {
      await deleteRestaurantCompletely(targetId, user.uid);
      setDeleteTargetShop(null);
      if (onShopDeleted) {
        await onShopDeleted(targetId);
      } else {
        await onShopUpdated();
      }
    } catch (err) {
      setDeleteShopError(
        err instanceof Error ? err.message : 'Unable to delete restaurant. Please try again.'
      );
    } finally {
      setDeletingShop(false);
    }
  }

  const ownerInitial = (user.displayName || user.email || 'O').trim().charAt(0).toUpperCase();
  const uploadedPhotoCount = galleryImages.filter((g) => !g.isSample).length;
  const planName = activePlan?.name || (effectivePlanKey === 'pro' ? 'Pro Plan' : 'Free Plan');

  function formatQuota(used: number, maxVal: number | undefined): string {
    if (maxVal === undefined || maxVal < 0) return `${used} / Unlimited`;
    return `${used} / ${maxVal}`;
  }

  const inputClass =
    'w-full min-h-[48px] px-3.5 py-1.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors';

  return (
    <div className="w-full space-y-3 sm:space-y-4">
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
            <div className="min-w-0 flex flex-col gap-3.5">
              <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight truncate leading-[1.45]">
                {activeShop.name}
              </h2>
              <p className="text-xs text-[#E5E3DC] truncate leading-[1.45]">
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

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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

            <button
              type="button"
              onClick={() => setGallerySheetOpen(true)}
              className="col-span-2 sm:col-span-1 h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Images className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{t.galleryBtn}</span>
              {galleryImages.length > 0 && (
                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#C8CCD6] tabular-nums">
                  {galleryImages.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Subscription Plan & Quota Card */}
      {activePlan && (
        <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  effectivePlanKey === 'pro'
                    ? 'bg-amber-500 text-[#0B0D11]'
                    : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08]'
                }`}
              >
                {effectivePlanKey === 'pro' ? (
                  <Crown className="w-4 h-4" />
                ) : (
                  <Store className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                    {planName}
                  </p>
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${
                      effectivePlanKey === 'pro'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#646873] dark:text-[#C8CCD6]'
                    }`}
                  >
                    {activePlan.badgeText}
                  </span>
                </div>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate mt-0.5">
                  {isPlanExpired
                    ? 'Previous Pro period ended · Currently on Free Plan'
                    : effectivePlanKey === 'pro' && userSubscription?.expiresAtMs
                      ? `Valid until ${new Date(userSubscription.expiresAtMs).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}`
                      : activePlan.tagline}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenUpgrade?.()}
              className={`h-9 px-3 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                effectivePlanKey === 'pro'
                  ? 'text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40'
                  : 'text-[#0B0D11] bg-amber-500 hover:bg-amber-400'
              }`}
            >
              {effectivePlanKey === 'pro' ? 'Plan Details' : 'Upgrade to Pro'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {[
              { label: 'Shops', val: formatQuota(restaurants.length, activePlan.maxShops) },
              { label: 'Tables', val: formatQuota(tableCount, activePlan.maxTablesPerShop) },
              { label: 'Dishes', val: formatQuota(menuCount, activePlan.maxMenuItemsPerShop) },
              { label: 'Uploads', val: formatQuota(uploadedPhotoCount, activePlan.maxGalleryPhotos) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="px-2.5 py-2 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06]"
              >
                <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6] uppercase tracking-wider">
                  {stat.label}
                </p>
                <p className="font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums mt-0.5 truncate">
                  {stat.val}
                </p>
              </div>
            ))}
          </div>

          {onOpenSupportChat && (
            <button
              type="button"
              onClick={() =>
                onOpenSupportChat(
                  effectivePlanKey === 'pro'
                    ? undefined
                    : 'Hello Admin! I would like to upgrade my account to Pro Plan or ask a question.'
                )
              }
              className="w-full min-h-[42px] inline-flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-bold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">
                  {effectivePlanKey === 'pro'
                    ? 'Chat with Admin Support'
                    : 'Chat with Admin to Upgrade to Pro'}
                </span>
              </span>
              {unreadSupportCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-[#0B0D11] font-mono text-[10px] font-bold tabular-nums shrink-0">
                  {unreadSupportCount} new
                </span>
              ) : (
                <ChevronRight className="w-4 h-4 text-[#7C808B] shrink-0" />
              )}
            </button>
          )}

          {isAdmin && onOpenAdminConsole && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-bold text-[#F5F3EE] dark:text-[#0B0D11] bg-[#141720] dark:bg-amber-400 hover:opacity-90 rounded-xl transition-all cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Open Admin Console (Manage Users & Free/Pro Plans)</span>
            </button>
          )}
        </section>
      )}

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
              <div
                key={shop.id}
                className={`flex items-center justify-between gap-2 transition-colors ${
                  selected
                    ? 'bg-amber-500/[0.07] dark:bg-amber-400/[0.07]'
                    : 'hover:bg-[#F5F4F0]/60 dark:hover:bg-[#1B1F29]/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectShop(shop.id)}
                  className="flex-1 min-w-0 px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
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

                <button
                  type="button"
                  onClick={() => {
                    setDeleteShopError(null);
                    setDeleteTargetShop(shop);
                  }}
                  aria-label={`Delete ${shop.name}`}
                  title={`Delete ${shop.name}`}
                  className="mr-3 w-9 h-9 rounded-xl text-[#7C808B] dark:text-[#9499A6] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Unified Control & Account Panel */}
      <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3.5 sm:p-4 space-y-3.5">
        {/* 1. Full-Row Interactive Store Status Toggle */}
        <div>
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            aria-label={isActive ? t.shopOpenStatus : t.shopClosedStatus}
            disabled={togglingStatus}
            onClick={handleToggleActive}
            className={`w-full min-h-[60px] px-3.5 py-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60 ${
              isActive
                ? 'bg-emerald-500/[0.08] dark:bg-emerald-400/[0.08] border-emerald-500/30 dark:border-emerald-400/25'
                : 'bg-[#F5F4F0] dark:bg-[#1B1F29] border-[#E5E3DC] dark:border-white/[0.08]'
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                {isActive ? t.shopOpenStatus : t.shopClosedStatus}
              </p>
              <p className="text-[11.5px] text-[#646873] dark:text-[#9499A6] truncate mt-0.5">
                {isActive ? 'Customers can scan QR & place orders' : 'QR ordering is currently paused'}
              </p>
            </div>

            <span
              aria-hidden="true"
              className={`w-12 h-7 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                isActive ? 'bg-emerald-600 justify-end' : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-sm block" />
            </span>
          </button>
        </div>

        {/* 2. Full-Width Theme Selector Grid */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 px-0.5">
            <span className="text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
              Appearance
            </span>
            <span className="text-[11px] text-[#7C808B] dark:text-[#9499A6]">
              {themeMode === 'light' ? 'Light theme' : themeMode === 'dark' ? 'Dark theme' : 'Match device'}
            </span>
          </div>

          <ThemeSelector
            themeMode={themeMode}
            onChangeTheme={onChangeTheme}
            variant="tiles"
          />
        </div>

        {/* 3. Account Card & Touch-Friendly Sign Out */}
        <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#141720] dark:bg-amber-400 text-amber-400 dark:text-[#0B0D11] font-display text-sm font-extrabold flex items-center justify-center shrink-0">
              {ownerInitial}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                {user.displayName || 'Shop Owner'}
              </p>
              <p className="text-[11.5px] text-[#646873] dark:text-[#9499A6] truncate">
                {user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-500/[0.08] hover:bg-rose-500/[0.14] border border-rose-500/25 rounded-xl shrink-0 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </section>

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

            <ImagePickerField
              restaurantId={activeShop.id}
              restaurantIsActive={activeShop.isActive}
              currency={activeShop.currency}
              ownerId={user.uid}
              label={t.coverImageLabel}
              value={coverImage}
              onChange={setCoverImage}
              galleryImages={galleryImages}
              loadingGallery={loadingGallery}
              onGalleryUpdated={onGalleryUpdated}
              onOpenGalleryManager={() => setGallerySheetOpen(true)}
              allowCustomUpload={activePlan?.features.allowCustomGalleryUpload ?? true}
              maxUploadedPhotos={activePlan?.maxGalleryPhotos ?? -1}
              planName={planName}
              onOpenUpgrade={onOpenUpgrade}
            />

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

      <PhotoGallerySheet
        open={gallerySheetOpen}
        onClose={() => setGallerySheetOpen(false)}
        restaurantId={activeShop.id}
        restaurantIsActive={activeShop.isActive}
        currency={activeShop.currency}
        ownerId={user.uid}
        galleryImages={galleryImages}
        loadingGallery={loadingGallery}
        onGalleryUpdated={onGalleryUpdated}
        onSampleHidden={onSampleHidden}
        onSelectImage={editOpen ? (url) => setCoverImage(url) : undefined}
        selectedUrl={editOpen ? coverImage : undefined}
        allowCustomUpload={activePlan?.features.allowCustomGalleryUpload ?? true}
        maxUploadedPhotos={activePlan?.maxGalleryPhotos ?? -1}
        planName={planName}
        onOpenUpgrade={onOpenUpgrade}
      />

      {/* Delete Restaurant Confirmation BottomSheet */}
      <BottomSheet
        open={Boolean(deleteTargetShop)}
        onClose={() => {
          if (!deletingShop) {
            setDeleteTargetShop(null);
            setDeleteShopError(null);
          }
        }}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel="Delete Restaurant Confirmation"
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
              Delete Restaurant
            </h3>
          </div>
          <button
            type="button"
            disabled={deletingShop}
            aria-label={t.close}
            onClick={() => {
              setDeleteTargetShop(null);
              setDeleteShopError(null);
            }}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto overscroll-contain space-y-3.5">
          <p className="text-sm font-semibold text-[#141720] dark:text-[#F5F3EE]">
            Permanently delete &ldquo;{deleteTargetShop?.name}&rdquo;?
          </p>
          <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
            This will completely remove this restaurant and all of its menu items, dining tables,
            QR codes, order history, and photos uploaded in this shop.
          </p>
          <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
            Your owner account, plan subscription, support chat, and any other restaurants will
            remain untouched.
            {restaurants.length === 1
              ? ' Since this is your only restaurant, you will return to the setup screen afterwards.'
              : ''}
          </p>

          {deleteShopError && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
              {deleteShopError}
            </p>
          )}
        </div>

        <div className="px-5 py-4 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={deletingShop}
            onClick={() => {
              setDeleteTargetShop(null);
              setDeleteShopError(null);
            }}
            className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:bg-[#ECEAE3] rounded-xl cursor-pointer transition-colors disabled:opacity-50"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={deletingShop}
            onClick={() => void handleConfirmDeleteShop()}
            className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
          >
            {deletingShop ? 'Deleting...' : 'Delete Permanently'}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
