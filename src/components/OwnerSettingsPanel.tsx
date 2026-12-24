import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronRight,
  Crown,
  ExternalLink,
  Eye,
  FileText,
  Images,
  Link2,
  LogOut,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Store,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BLUEPRINT_LIMITS,
  CURRENT_POLICY_VERSION,
  GENERATED_ASSETS,
  isLinkOrderingEnabled,
  isQrOrderingEnabled,
  MENU_DESIGNS,
  normalizeMenuDesignId,
  type CurrencyCode,
  type GalleryImage,
  type MenuDesignId,
  type PlanConfig,
  type PlanKey,
  type Restaurant,
  type ThemeMode,
  type UserPolicyAgreement,
  type UserSubscription,
} from '../types';
import { t } from '../i18n';
import {
  getInitialLandingLang,
  LANDING_LANGUAGES,
  POLICY_BUNDLES,
  POLICY_ORDER,
  type LandingLang,
  type PolicyId,
} from '../landingI18n';
import {
  deleteRestaurantCompletely,
  saveRestaurantMenuDesign,
  updateRestaurantDetails,
  updateRestaurantOrderingStatus,
} from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';
import { CustomSelect } from './CustomSelect';
import { ThemeSelector } from './ThemeSelector';
import { ImagePickerField, PhotoGallerySheet } from './PhotoGallery';
import { MenuDesignPreviewThumb } from './MenuDesignPreviewThumb';
import {
  ALERT_SOUND_PRESETS,
  getCallAlertSoundId,
  getOrderAlertSoundId,
  playAlertSoundPreset,
  setCallAlertSoundId,
  setOrderAlertSoundId,
  unlockAlertAudio,
  type AlertSoundId,
  type NotificationPermissionState,
} from '../utils/alertSound';

interface OwnerSettingsPanelProps {
  user: User;
  activeShop: Restaurant;
  restaurants: Restaurant[];
  menuCount: number;
  tableCount: number;
  orderLinkCount?: number;
  galleryImages: GalleryImage[];
  loadingGallery?: boolean;
  onGalleryUpdated: (nextImages: GalleryImage[]) => void;
  onSampleHidden?: (sampleId: string) => void;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onSelectShop: (shopId: string) => void;
  onCreateNewShop: () => void;
  onShopUpdated: () => Promise<void>;
  onOrderingChannelsChange?: (channels: {
    isActive: boolean;
    qrOrderingEnabled: boolean;
    linkOrderingEnabled: boolean;
  }) => void;
  onShopDeleted?: (deletedShopId: string) => Promise<void>;
  onPreviewMenu: () => void;
  onMenuDesignChange?: (designId: MenuDesignId) => void;
  onPreviewMenuDesign?: (designId: MenuDesignId) => void;
  onSignOut: () => void;
  activePlan?: PlanConfig;
  effectivePlanKey?: PlanKey;
  userSubscription?: UserSubscription | null;
  isPlanExpired?: boolean;
  isShopPausedByPlan?: boolean;
  allowedShopIds?: Set<string> | null;
  isAdmin?: boolean;
  onOpenAdminConsole?: () => void;
  onOpenUpgrade?: (reason?: string) => void;
  onOpenSupportChat?: (prefillDraft?: string) => void;
  unreadSupportCount?: number;
  policyAgreement?: UserPolicyAgreement | null;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  repeatAlertEnabled?: boolean;
  onToggleRepeatAlert?: () => void;
  systemNotiEnabled?: boolean;
  notificationPermission?: NotificationPermissionState;
  onToggleSystemNoti?: () => void;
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
  orderLinkCount = 0,
  galleryImages,
  loadingGallery = false,
  onGalleryUpdated,
  onSampleHidden,
  themeMode,
  onChangeTheme,
  onSelectShop,
  onCreateNewShop,
  onShopUpdated,
  onOrderingChannelsChange,
  onShopDeleted,
  onPreviewMenu,
  onMenuDesignChange,
  onPreviewMenuDesign,
  onSignOut,
  activePlan,
  effectivePlanKey = 'free',
  userSubscription = null,
  isPlanExpired = false,
  isShopPausedByPlan = false,
  allowedShopIds = null,
  isAdmin = false,
  onOpenAdminConsole,
  onOpenUpgrade,
  onOpenSupportChat,
  unreadSupportCount = 0,
  policyAgreement = null,
  soundEnabled = true,
  onToggleSound,
  repeatAlertEnabled = true,
  onToggleRepeatAlert,
  systemNotiEnabled = false,
  notificationPermission = 'default',
  onToggleSystemNoti,
}: OwnerSettingsPanelProps) {

  const [qrEnabled, setQrEnabled] = useState(() => isQrOrderingEnabled(activeShop));
  const [linkEnabled, setLinkEnabled] = useState(() => isLinkOrderingEnabled(activeShop));
  const [policyReaderId, setPolicyReaderId] = useState<PolicyId | null>(null);
  const [policyReaderLang, setPolicyReaderLang] = useState<LandingLang>(
    () => policyAgreement?.acceptedLanguage || getInitialLandingLang()
  );
  const [togglingChannel, setTogglingChannel] = useState<'qr' | 'link' | null>(null);
  const [selectedMenuDesign, setSelectedMenuDesign] = useState<MenuDesignId>(() =>
    normalizeMenuDesignId(activeShop.menuDesign)
  );
  const [savingMenuDesign, setSavingMenuDesign] = useState<MenuDesignId | null>(null);
  const [menuDesignError, setMenuDesignError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [gallerySheetOpen, setGallerySheetOpen] = useState(false);
  const [name, setName] = useState(activeShop.name);
  const [cuisine, setCuisine] = useState(activeShop.cuisine);
  const [city, setCity] = useState(activeShop.city);
  const [phone, setPhone] = useState(activeShop.phone || '');
  const [tagline, setTagline] = useState(activeShop.tagline);
  const taglineTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>(activeShop.currency);
  const [coverImage, setCoverImage] = useState(activeShop.coverImage);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTargetShop, setDeleteTargetShop] = useState<Restaurant | null>(null);
  const [deletingShop, setDeletingShop] = useState(false);
  const [deleteShopError, setDeleteShopError] = useState<string | null>(null);
  const [orderSoundId, setOrderSoundId] = useState<AlertSoundId>(() => getOrderAlertSoundId());
  const [callSoundId, setCallSoundId] = useState<AlertSoundId>(() => getCallAlertSoundId());

  useEffect(() => {
    setQrEnabled(isQrOrderingEnabled(activeShop));
    setLinkEnabled(isLinkOrderingEnabled(activeShop));
  }, [activeShop.id, activeShop.isActive, activeShop.qrOrderingEnabled, activeShop.linkOrderingEnabled]);

  useEffect(() => {
    setSelectedMenuDesign(normalizeMenuDesignId(activeShop.menuDesign));
    setMenuDesignError(null);
  }, [activeShop.id, activeShop.menuDesign]);

  useEffect(() => {
    const el = taglineTextareaRef.current;
    if (!el) return;
    const minHeight = 44;
    const maxHeight = 148;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [tagline, editOpen]);

  function openEditSheet() {
    setName(activeShop.name);
    setCuisine(activeShop.cuisine);
    setCity(activeShop.city);
    setPhone(activeShop.phone || '');
    setTagline(activeShop.tagline);
    setCurrency(activeShop.currency);
    setCoverImage(activeShop.coverImage);
    setErrorMsg(null);
    setEditOpen(true);
  }

  async function handleToggleChannel(channel: 'qr' | 'link') {
    if (togglingChannel) return;
    const prevQr = qrEnabled;
    const prevLink = linkEnabled;
    const nextQr = channel === 'qr' ? !prevQr : prevQr;
    const nextLink = channel === 'link' ? !prevLink : prevLink;
    setQrEnabled(nextQr);
    setLinkEnabled(nextLink);
    onOrderingChannelsChange?.({
      isActive: nextQr || nextLink,
      qrOrderingEnabled: nextQr,
      linkOrderingEnabled: nextLink,
    });
    setTogglingChannel(channel);
    try {
      await updateRestaurantOrderingStatus(activeShop.id, activeShop.ownerId, {
        qrOrderingEnabled: nextQr,
        linkOrderingEnabled: nextLink,
      });
      await onShopUpdated();
    } catch {
      setQrEnabled(prevQr);
      setLinkEnabled(prevLink);
      onOrderingChannelsChange?.({
        isActive: prevQr || prevLink,
        qrOrderingEnabled: prevQr,
        linkOrderingEnabled: prevLink,
      });
    } finally {
      setTogglingChannel(null);
    }
  }

  const isProPlan = effectivePlanKey === 'pro';
  const activeCustomerMenuDesign: MenuDesignId = isProPlan ? selectedMenuDesign : 'classic';

  async function handleSelectMenuDesign(designId: MenuDesignId) {
    if (savingMenuDesign) return;
    if (!isProPlan) {
      // Never lock Free Plan users — open live Customer Menu Preview directly!
      if (onPreviewMenuDesign) {
        onPreviewMenuDesign(designId);
      } else {
        onPreviewMenu();
      }
      return;
    }
    if (designId === selectedMenuDesign) return;

    const prevDesign = selectedMenuDesign;
    setSelectedMenuDesign(designId);
    onMenuDesignChange?.(designId);
    setSavingMenuDesign(designId);
    setMenuDesignError(null);
    try {
      await saveRestaurantMenuDesign(activeShop.id, activeShop.ownerId, designId);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } catch (err) {
      setSelectedMenuDesign(prevDesign);
      onMenuDesignChange?.(prevDesign);
      setMenuDesignError(
        err instanceof Error ? err.message : 'Unable to save menu design. Please try again.'
      );
    } finally {
      setSavingMenuDesign(null);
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
        phone,
        tagline,
        currency,
        coverImage,
        isActive: qrEnabled || linkEnabled,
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
    <div className="w-full max-w-3xl mx-auto space-y-5 pb-4">
      {/* 1. Active Restaurant Profile & Quick Actions */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
            Restaurant
          </h2>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <Check className="w-3 h-3" />
              <span>{t.saved}</span>
            </span>
          )}
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
          {/* Shop Identity Row */}
          <div className="p-3.5 sm:px-4 sm:py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-13 h-13 rounded-xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] shrink-0">
                <FoodImage
                  src={activeShop.coverImage || GENERATED_ASSETS.hero}
                  alt={activeShop.name}
                  fallbackTitle={activeShop.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="min-w-0 space-y-1">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate leading-[1.7]">
                  {activeShop.name}
                </h3>
                <p className="text-xs text-[#646873] dark:text-[#9499A6] truncate leading-[1.7]">
                  {activeShop.cuisine}
                  {activeShop.city ? ` · ${activeShop.city}` : ''}
                  {` · ${activeShop.currency}`}
                </p>
                <p className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                  {menuCount} dishes · {tableCount} tables
                  {activeShop.phone ? ` · ${activeShop.phone}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openEditSheet}
              className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Edit</span>
            </button>
          </div>

          {/* Preview Menu Row */}
          <button
            type="button"
            onClick={onPreviewMenu}
            className="w-full px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#141720] dark:text-[#F5F3EE]">
              <ExternalLink className="w-4 h-4 text-[#7C808B] dark:text-[#9499A6] shrink-0" />
              <span>Preview Customer Menu</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] shrink-0" />
          </button>

          {/* Photo Gallery Row */}
          <button
            type="button"
            onClick={() => setGallerySheetOpen(true)}
            className="w-full px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#141720] dark:text-[#F5F3EE]">
              <Images className="w-4 h-4 text-[#7C808B] dark:text-[#9499A6] shrink-0" />
              <span>{t.galleryBtn}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#7C808B] dark:text-[#9499A6] tabular-nums shrink-0">
              {galleryImages.length > 0 && <span>{galleryImages.length}</span>}
              <ChevronRight className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E]" />
            </span>
          </button>
        </div>
      </section>

      {/* 1b. Menu Design (Default Classic + Pro Live Previews) */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
            Menu Design
          </h2>
          <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6]">
            {isProPlan ? 'Tap to apply · Preview anytime' : 'Try all Pro designs live'}
          </span>
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {MENU_DESIGNS.map((design) => {
              const isApplied = activeCustomerMenuDesign === design.id;
              const isSavingThis = savingMenuDesign === design.id;
              return (
                <div
                  key={design.id}
                  className={`rounded-xl border transition-all overflow-hidden flex flex-col ${
                    isApplied
                      ? 'border-amber-500 dark:border-amber-400 bg-amber-500/[0.04] dark:bg-amber-400/[0.04]'
                      : 'border-[#E5E3DC] dark:border-white/[0.08] bg-[#FAF9F6] dark:bg-[#171B24] hover:border-amber-500/45'
                  }`}
                >
                  <button
                    type="button"
                    disabled={savingMenuDesign !== null}
                    onClick={() => void handleSelectMenuDesign(design.id)}
                    className="w-full p-2.5 text-left flex flex-col gap-2 cursor-pointer disabled:opacity-65 flex-1"
                  >
                    <MenuDesignPreviewThumb designId={design.id} active={isApplied} />
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs sm:text-[13px] font-bold text-[#141720] dark:text-[#F5F3EE] truncate leading-[1.6]">
                          {design.name}
                        </span>
                        {isApplied ? (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-400 shrink-0">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>Active</span>
                          </span>
                        ) : design.isPro ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/12 text-amber-700 dark:text-amber-300 font-mono text-[9.5px] font-bold uppercase leading-none shrink-0">
                            Pro
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] font-semibold text-[#7C808B] dark:text-[#9499A6] shrink-0">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#646873] dark:text-[#9499A6] leading-[1.55] line-clamp-2">
                        {isSavingThis ? 'Saving...' : design.subtitle}
                      </p>
                    </div>
                  </button>

                  <div className="px-2.5 py-2 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-2 bg-white/70 dark:bg-black/15">
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewMenuDesign ? onPreviewMenuDesign(design.id) : onPreviewMenu()
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3 h-3 shrink-0" />
                      <span>Live Preview</span>
                    </button>

                    {!isProPlan && design.isPro ? (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewMenuDesign ? onPreviewMenuDesign(design.id) : onPreviewMenu()
                        }
                        className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Try it
                      </button>
                    ) : isApplied ? (
                      <span className="text-[10.5px] font-medium text-[#7C808B] dark:text-[#7A808E]">
                        In use
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={savingMenuDesign !== null}
                        onClick={() => void handleSelectMenuDesign(design.id)}
                        className="text-[11px] font-bold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {!isProPlan && (
            <div className="pt-2.5 border-t border-[#EFECE6] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] leading-[1.6]">
                Customers currently see <span className="font-semibold text-[#141720] dark:text-[#F5F3EE]">Classic</span>. Preview any Pro design with your real menu first.
              </p>
              <button
                type="button"
                onClick={() =>
                  onOpenUpgrade?.(
                    'Upgrade to Pro Plan to apply Editorial, Photo Grid, and Clean List designs to your live customer menu.'
                  )
                }
                className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                Upgrade to Apply
              </button>
            </div>
          )}

          {menuDesignError && (
            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 leading-[1.6]">
              {menuDesignError}
            </p>
          )}
        </div>
      </section>

      {/* 2. My Restaurants */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
            My Restaurants
          </h2>
          <button
            type="button"
            onClick={onCreateNewShop}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Shop</span>
          </button>
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
          {restaurants.map((shop) => {
            const selected = shop.id === activeShop.id;
            const shopPausedByPlan = Boolean(
              shop.isActive &&
                activePlan &&
                activePlan.maxShops >= 0 &&
                allowedShopIds !== null &&
                !allowedShopIds.has(shop.id)
            );
            return (
              <div
                key={shop.id}
                className={`flex items-center justify-between gap-2 transition-colors ${
                  selected
                    ? 'bg-amber-500/[0.05] dark:bg-amber-400/[0.05]'
                    : 'hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectShop(shop.id)}
                  className="flex-1 min-w-0 px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] truncate leading-[1.7]">
                        {shop.name}
                      </p>
                      {shopPausedByPlan && (
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                          · Paused (Plan)
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate mt-1 leading-[1.7]">
                      {shop.cuisine}
                      {shop.city ? ` · ${shop.city}` : ''}
                    </p>
                  </div>
                  {selected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Active</span>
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
                  className="mr-2.5 w-8 h-8 rounded-lg text-[#7C808B] dark:text-[#9499A6] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Plan & Quotas */}
      {activePlan && (
        <section className="space-y-1.5">
          <h2 className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
            Plan &amp; Usage
          </h2>

          <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
            {/* Plan Summary */}
            <div className="p-3.5 sm:px-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    effectivePlanKey === 'pro'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6]'
                  }`}
                >
                  {effectivePlanKey === 'pro' ? (
                    <Crown className="w-4 h-4" />
                  ) : (
                    <Store className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                      {planName}
                    </p>
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold uppercase leading-none ${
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
                      : effectivePlanKey === 'pro'
                        ? userSubscription?.expiresAtMs
                          ? `Valid until ${new Date(userSubscription.expiresAtMs).toLocaleDateString(
                              'en-US',
                              { year: 'numeric', month: 'short', day: 'numeric' }
                            )}`
                          : 'Lifetime Pro · Never expires'
                        : activePlan.tagline}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenUpgrade?.()}
                className={`h-8 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effectivePlanKey === 'pro'
                    ? 'text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40'
                    : 'text-[#0B0D11] font-bold bg-amber-500 hover:bg-amber-400'
                }`}
              >
                {effectivePlanKey === 'pro' ? 'Plan Details' : 'Upgrade'}
              </button>
            </div>

            {/* Clean Flat Quota Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5">
              {[
                { label: 'Shops', val: formatQuota(restaurants.length, activePlan.maxShops) },
                { label: 'Tables', val: formatQuota(tableCount, activePlan.maxTablesPerShop) },
                { label: 'Dishes', val: formatQuota(menuCount, activePlan.maxMenuItemsPerShop) },
                { label: 'Links', val: formatQuota(orderLinkCount, activePlan.maxOrderLinksPerShop) },
                { label: 'Uploads', val: formatQuota(uploadedPhotoCount, activePlan.maxGalleryPhotos) },
              ].map((stat, idx) => (
                <div
                  key={stat.label}
                  className={`px-3.5 py-2.5 sm:px-3.5 border-[#EFECE6] dark:border-white/[0.06] ${
                    idx === 4 ? 'col-span-2 sm:col-span-1 border-t sm:border-t-0' : ''
                  } ${idx % 2 === 1 ? 'border-l' : ''} ${
                    idx >= 2 && idx < 4 ? 'border-t sm:border-t-0' : ''
                  } ${idx > 0 ? 'sm:border-l' : ''}`}
                >
                  <p className="text-[10px] font-semibold text-[#7C808B] dark:text-[#7A808E] uppercase tracking-wider">
                    {stat.label}
                  </p>
                  <p className="font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums mt-0.5 truncate">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            {/* Analytics Scope Row */}
            <div className="px-3.5 py-2.5 sm:px-4 flex items-center justify-between gap-3 bg-[#FAF9F6]/60 dark:bg-white/[0.015]">
              <span className="text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
                Sales Analytics &amp; Export
              </span>
              <span className="font-mono text-[11px] font-bold text-[#141720] dark:text-[#F5F3EE] text-right truncate">
                {activePlan.features.allowFullAnalytics
                  ? '7D · 30D · All-Time + CSV Export'
                  : 'Today Live Snapshot'}
              </span>
            </div>

            {/* Support Chat Row */}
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
                className="w-full px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#141720] dark:text-[#F5F3EE] min-w-0">
                  <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="flex flex-col min-w-0">
                    <span className="truncate">
                      {effectivePlanKey === 'pro'
                        ? 'Admin Support Chat'
                        : 'Chat with Admin to Upgrade'}
                    </span>
                    {effectivePlanKey !== 'pro' && (
                      <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">
                        Easy upgrade via KBZPay or Wave Money
                      </span>
                    )}
                  </span>
                </span>
                {unreadSupportCount > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-[#0B0D11] font-mono text-[10px] font-bold tabular-nums shrink-0">
                    {unreadSupportCount} new
                  </span>
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] shrink-0" />
                )}
              </button>
            )}

            {/* Admin Console Row (Subtle, Clean Link Row) */}
            {isAdmin && onOpenAdminConsole && (
              <button
                type="button"
                onClick={onOpenAdminConsole}
                className="w-full px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#141720] dark:text-[#F5F3EE] truncate">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">Admin Console (Users &amp; Plans)</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] shrink-0" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* 2b. Dedicated Ordering Channels Section (Independent QR & Link Switches) */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
            Ordering Channels
          </h2>
          {isShopPausedByPlan && (qrEnabled || linkEnabled) && (
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              Paused by plan limit
            </span>
          )}
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
          {/* QR Table Ordering Switch Row */}
          <button
            type="button"
            role="switch"
            aria-checked={qrEnabled}
            aria-label="QR Table Ordering"
            disabled={togglingChannel !== null}
            onClick={() => void handleToggleChannel('qr')}
            className="w-full px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <QrCode
                className={`w-4 h-4 shrink-0 ${
                  qrEnabled && isShopPausedByPlan
                    ? 'text-amber-600 dark:text-amber-400'
                    : qrEnabled
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[#7C808B] dark:text-[#9499A6]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                  QR Table Ordering
                </p>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate mt-0.5">
                  {qrEnabled && isShopPausedByPlan
                    ? `Paused above ${planName} shop limit — renew Pro or pause another shop`
                    : qrEnabled
                      ? 'Dine-in customers can scan table QR & call staff'
                      : 'Table QR ordering & Call Staff are paused'}
                </p>
              </div>
            </div>

            <span
              aria-hidden="true"
              className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                qrEnabled && isShopPausedByPlan
                  ? 'bg-amber-500 justify-end'
                  : qrEnabled
                    ? 'bg-emerald-600 justify-end'
                    : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
            </span>
          </button>

          {/* Link Online Ordering Switch Row */}
          <button
            type="button"
            role="switch"
            aria-checked={linkEnabled}
            aria-label="Link Online Ordering"
            disabled={togglingChannel !== null}
            onClick={() => void handleToggleChannel('link')}
            className="w-full px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Link2
                className={`w-4 h-4 shrink-0 ${
                  linkEnabled && isShopPausedByPlan
                    ? 'text-amber-600 dark:text-amber-400'
                    : linkEnabled
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[#7C808B] dark:text-[#9499A6]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                  Link Online Ordering
                </p>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate mt-0.5">
                  {linkEnabled && isShopPausedByPlan
                    ? `Paused above ${planName} shop limit — renew Pro or pause another shop`
                    : linkEnabled
                      ? 'Customers can order delivery via shared order links'
                      : 'All online order links are currently paused'}
                </p>
              </div>
            </div>

            <span
              aria-hidden="true"
              className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                linkEnabled && isShopPausedByPlan
                  ? 'bg-amber-500 justify-end'
                  : linkEnabled
                    ? 'bg-emerald-600 justify-end'
                    : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
            </span>
          </button>

          {!qrEnabled && !linkEnabled && (
            <div className="px-3.5 py-2.5 sm:px-4 flex items-center gap-2 bg-[#FAF9F6]/80 dark:bg-white/[0.02]">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] leading-relaxed">
                Both channels are off — your shop is temporarily closed to all customer orders.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 5. Preferences & Account */}
      <section className="space-y-1.5">
        <h2 className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
          Preferences &amp; Account
        </h2>

        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
          {/* Appearance Row with Clean Inline Segmented Control */}
          <div className="px-3.5 py-2.5 sm:px-4 flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs sm:text-sm font-medium text-[#141720] dark:text-[#F5F3EE]">
              Appearance
            </span>
            <ThemeSelector
              themeMode={themeMode}
              onChangeTheme={onChangeTheme}
              variant="segmented"
            />
          </div>

          {/* Alert Sound & Test Chimes Row */}
          {onToggleSound && (
            <div className="px-3.5 py-3 sm:px-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#7C808B] dark:text-[#9499A6] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-[#141720] dark:text-[#F5F3EE]">
                      Order &amp; Call Staff Sound
                    </p>
                    <p className="text-[11px] text-[#646873] dark:text-[#9499A6]">
                      Plays distinct chimes when new orders or calls arrive
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  aria-label="Order and Call Staff alert sound"
                  onClick={onToggleSound}
                  className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer ${
                    soundEnabled
                      ? 'bg-emerald-600 justify-end'
                      : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-0 sm:pl-6.5 pt-0.5">
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
                    New Order Sound
                  </span>
                  <div className="flex items-center gap-1.5">
                    <CustomSelect
                      ariaLabel="New Order Sound"
                      value={orderSoundId}
                      options={ALERT_SOUND_PRESETS.map((preset) => ({
                        value: preset.id,
                        label: preset.label,
                      }))}
                      onChange={(nextVal) => {
                        const next = nextVal as AlertSoundId;
                        setOrderSoundId(next);
                        setOrderAlertSoundId(next);
                        unlockAlertAudio();
                        playAlertSoundPreset(next, { vibrate: false });
                      }}
                      leading={<Volume2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
                      wrapperClassName="flex-1 min-w-0"
                      triggerClassName="w-full min-h-[38px] font-sans font-semibold bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836]"
                    />
                    <button
                      type="button"
                      aria-label="Preview New Order sound"
                      title="Preview New Order sound"
                      onClick={() => {
                        unlockAlertAudio();
                        playAlertSoundPreset(orderSoundId, { vibrate: false });
                      }}
                      className="w-[38px] h-[38px] rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current text-amber-600 dark:text-amber-400" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
                    Call Staff Sound
                  </span>
                  <div className="flex items-center gap-1.5">
                    <CustomSelect
                      ariaLabel="Call Staff Sound"
                      value={callSoundId}
                      options={ALERT_SOUND_PRESETS.map((preset) => ({
                        value: preset.id,
                        label: preset.label,
                      }))}
                      onChange={(nextVal) => {
                        const next = nextVal as AlertSoundId;
                        setCallSoundId(next);
                        setCallAlertSoundId(next);
                        unlockAlertAudio();
                        playAlertSoundPreset(next, { vibrate: false });
                      }}
                      leading={<Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
                      wrapperClassName="flex-1 min-w-0"
                      triggerClassName="w-full min-h-[38px] font-sans font-semibold bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836]"
                    />
                    <button
                      type="button"
                      aria-label="Preview Call Staff sound"
                      title="Preview Call Staff sound"
                      onClick={() => {
                        unlockAlertAudio();
                        playAlertSoundPreset(callSoundId, { vibrate: false });
                      }}
                      className="w-[38px] h-[38px] rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current text-amber-600 dark:text-amber-400" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Ring Until Responded Switch Row */}
          {onToggleRepeatAlert && (
            <button
              type="button"
              role="switch"
              aria-checked={repeatAlertEnabled}
              disabled={!soundEnabled}
              onClick={onToggleRepeatAlert}
              className="w-full px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Bell
                  className={`w-4 h-4 shrink-0 ${
                    repeatAlertEnabled && soundEnabled
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-[#7C808B] dark:text-[#9499A6]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-[#141720] dark:text-[#F5F3EE]">
                    Ring Until Responded
                  </p>
                  <p className="text-[11px] text-[#646873] dark:text-[#9499A6]">
                    Repeats alert sound every 4s until you respond
                  </p>
                </div>
              </div>
              <span
                aria-hidden="true"
                className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                  repeatAlertEnabled && soundEnabled
                    ? 'bg-emerald-600 justify-end'
                    : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
              </span>
            </button>
          )}

          {/* Platform Policies & Agreement Proof Row */}
          <button
            type="button"
            onClick={() => {
              if (policyAgreement?.acceptedLanguage) {
                setPolicyReaderLang(policyAgreement.acceptedLanguage);
              }
              setPolicyReaderId('privacy');
            }}
            className="w-full px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-4 h-4 text-[#646873] dark:text-[#9499A6] shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-xs sm:text-sm font-medium text-[#141720] dark:text-[#F5F3EE]">
                    Policies &amp; Agreement
                  </p>
                  {policyAgreement && (
                    <>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-mono text-[10px] font-bold leading-none">
                        v{policyAgreement.version}
                      </span>
                      {policyAgreement.acceptedLanguage && (
                        <span className="px-1.5 py-0.5 rounded bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] border border-[#E5E3DC] dark:border-white/[0.08] font-mono text-[10px] font-bold uppercase leading-none">
                          {policyAgreement.acceptedLanguage}
                        </span>
                      )}
                    </>
                  )}
                </div>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate tabular-nums">
                  {policyAgreement
                    ? `Agreed ${new Date(policyAgreement.acceptedAtMs).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}`
                    : `Platform policies · v${CURRENT_POLICY_VERSION}`}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] shrink-0" />
          </button>

          {/* Account & Clean Sign Out Row */}
          <div className="p-3.5 sm:px-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#141720] dark:bg-amber-400 text-amber-400 dark:text-[#0B0D11] font-display text-xs font-extrabold flex items-center justify-center shrink-0">
                {ownerInitial}
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                  {user.displayName || 'Shop Owner'}
                </p>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                  {user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-lg shrink-0 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{t.signOut}</span>
            </button>
          </div>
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
                  Shop Phone / Delivery Hotline <span className="font-normal text-[#7C808B] dark:text-[#7A808E]">(Optional)</span>
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={BLUEPRINT_LIMITS.SHOP_PHONE_MAX}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xxxxxxxxx (shown as Call Shop on online orders)"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  {t.taglineLabel}
                </label>
                <textarea
                  ref={taglineTextareaRef}
                  rows={1}
                  enterKeyHint="enter"
                  maxLength={BLUEPRINT_LIMITS.TAGLINE_MAX}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full min-h-[48px] max-h-[164px] px-3.5 py-2.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 resize-none transition-[border-color] duration-150"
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

      {/* Platform Policies Reader BottomSheet */}
      <BottomSheet
        open={policyReaderId !== null}
        onClose={() => setPolicyReaderId(null)}
        maxWidthClass="sm:max-w-2xl"
        handleStyle="bar"
        ariaLabel={
          policyReaderId
            ? POLICY_BUNDLES[policyReaderLang].documents[policyReaderId].title
            : 'Platform Policies'
        }
      >
        {policyReaderId && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="no-print px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.08] flex items-start justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 truncate">
                  {POLICY_BUNDLES[policyReaderLang].documents[policyReaderId].effectiveLabel}
                  {policyAgreement
                    ? ` · Agreed ${new Date(policyAgreement.acceptedAtMs).toLocaleDateString(
                        'en-US',
                        { month: 'short', day: 'numeric', year: 'numeric' }
                      )}`
                    : ''}
                </p>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE] mt-1 leading-[1.7]">
                  {POLICY_BUNDLES[policyReaderLang].documents[policyReaderId].title}
                </h3>
              </div>

              <button
                type="button"
                aria-label={t.close}
                onClick={() => setPolicyReaderId(null)}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="no-print px-5 py-2.5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11]/60 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar min-w-0">
                {POLICY_ORDER.map((id) => {
                  const selected = id === policyReaderId;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPolicyReaderId(id)}
                      className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.1] shadow-xs'
                          : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                      }`}
                    >
                      {POLICY_BUNDLES[policyReaderLang].documents[id].title}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg p-0.5 shrink-0">
                {LANDING_LANGUAGES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setPolicyReaderLang(item.code)}
                    className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors cursor-pointer uppercase ${
                      policyReaderLang === item.code
                        ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                        : 'text-[#646873] dark:text-[#9499A6]'
                    }`}
                  >
                    {item.code}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-5 flex-1">
              {policyAgreement && (
                <div className="rounded-xl bg-emerald-500/[0.06] dark:bg-emerald-400/[0.07] border border-emerald-500/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Consent Proof Verified</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#565A66] dark:text-[#9499A6] tabular-nums">
                    <span>v{policyAgreement.version}</span>
                    {policyAgreement.acceptedLanguage && (
                      <span>· {policyAgreement.acceptedLanguage.toUpperCase()}</span>
                    )}
                    <span>
                      ·{' '}
                      {new Date(policyAgreement.acceptedAtMs).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              )}

              {POLICY_BUNDLES[policyReaderLang].documents[policyReaderId].clauses.map((clause) => (
                <div key={clause.heading} className="space-y-1.5">
                  <h4 className="font-display text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {clause.heading}
                  </h4>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.8]">
                    {clause.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="no-print px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.08] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-between gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.1] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] rounded-xl transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Print / Save Policy PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setPolicyReaderId(null)}
                className="min-h-[42px] px-5 py-2 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </>
        )}
      </BottomSheet>

      {/* Dedicated Printable Policy & Consent Proof Document (rendered only for window.print) */}
      {policyReaderId && (
        <div className="hidden policy-print-area space-y-5">
          <div className="border-b border-[#E5E3DC] pb-4 space-y-1">
            <p className="font-mono text-xs font-semibold text-[#646873] uppercase tracking-wider">
              {POLICY_BUNDLES[policyReaderLang].documents[policyReaderId].effectiveLabel}
            </p>
            <h1 className="text-xl font-extrabold text-[#141720]">
              {POLICY_BUNDLES[policyReaderLang].documents[policyReaderId].title}
            </h1>
            {policyAgreement && (
              <p className="text-xs text-[#4A4E59] font-mono pt-1">
                Merchant: {user.email || user.uid} · Agreed v{policyAgreement.version} ·{' '}
                {policyAgreement.acceptedLanguage
                  ? `Lang ${policyAgreement.acceptedLanguage.toUpperCase()} · `
                  : ''}
                {new Date(policyAgreement.acceptedAtMs).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
            )}
          </div>
          <div className="space-y-4">
            {POLICY_BUNDLES[policyReaderLang].documents[policyReaderId].clauses.map((clause) => (
              <div key={clause.heading} className="space-y-1">
                <h2 className="text-sm font-bold text-[#141720]">{clause.heading}</h2>
                <p className="text-xs text-[#3A3E48] leading-relaxed">{clause.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
