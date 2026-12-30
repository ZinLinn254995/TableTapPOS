import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Crown,
  ExternalLink,
  LayoutGrid,
  Link2,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CURRENT_POLICY_VERSION,
  DEFAULT_PLATFORM_PLANS,
  getAllowedShopIdsByPlan,
  isAdminEmail,
  isWithinPlanLimit,
  resolveEffectivePlanKey,
  type DiningTable,
  type Expense,
  type GalleryImage,
  type MenuDefaultTheme,
  type MenuDesignId,
  type MenuItem,
  type Order,
  type OrderLink,
  type PlatformPlansConfig,
  type Restaurant,
  type ServiceRequest,
  type SupportChatMessage,
  type SupportChatRoomMeta,
  type ThemeMode,
  type UserPolicyAgreement,
  type UserSubscription,
} from '../types';
import { getServiceTypeLabel, t } from '../i18n';
import { getInitialLandingLang } from '../landingI18n';
import {
  buildUnifiedGalleryImages,
  consumePendingPreAuthPolicyAgreementDetails,
  createEmptySupportChatMeta,
  ensureOwnerSubscription,
  ensurePlatformConfigShop,
  extractHiddenPresetId,
  fetchRestaurantGalleryData,
  fetchOwnerExpenses,
  fetchOwnerMenuItems,
  fetchOwnerOrderLinks,
  fetchOwnerRestaurants,
  fetchOwnerTables,
  fetchUserPolicyAgreementState,
  getAnyLocalPolicyAgreement,
  getLocalHiddenPresetIds,
  getLocalPolicyAgreement,
  isGalleryOrder,
  isHiddenPresetOrder,
  isHistoryArchiveMarker,
  isServiceCallOrder,
  orderToGalleryImage,
  orderToServiceRequest,
  recordUserPolicyAgreement,
  sendSupportChatMessage,
  subscribeToOwnerOrders,
  subscribeToOwnerSubscription,
  subscribeToPlatformPlans,
  subscribeToRestaurantMenuDesign,
  subscribeToRestaurantMenuTheme,
  subscribeToRestaurantOrderingChannels,
  subscribeToSupportChatMessages,
  subscribeToUserAdminAccess,
  updateServiceRequestStatus,
} from '../services/firestoreService';
import {
  getAlertSoundEnabled,
  getNotificationPermissionState,
  getRepeatAlertEnabled,
  getSystemNotiEnabled,
  playNewOrderChime,
  playServiceCallChime,
  requestSystemNotificationPermission,
  setAlertSoundEnabled,
  setRepeatAlertEnabled,
  setSystemNotiEnabled,
  showSystemNotification,
  unlockAlertAudio,
  type NotificationPermissionState,
} from '../utils/alertSound';
import { CreateShopForm, OwnerSignInScreen } from './OwnerAuthAndOnboarding';
import { AdminDashboardView } from './AdminDashboardView';
import { OwnerOrdersPanel } from './OwnerOrdersPanel';
import { OwnerMenuPanel } from './OwnerMenuPanel';
import { OwnerExpensesPanel } from './OwnerExpensesPanel';
import { OwnerTablesQrPanel } from './OwnerTablesQrPanel';
import { OwnerOrderLinksPanel } from './OwnerOrderLinksPanel';
import { OwnerAnalyticsPanel } from './OwnerAnalyticsPanel';
import { OwnerSettingsPanel } from './OwnerSettingsPanel';
import { cacheMenuDefaultTheme, clearMenuThemeOverride } from '../hooks/useTheme';
import { PlanComparisonSheet } from './PlanComparisonSheet';
import { PolicyAgreementGate } from './PolicyAgreementGate';
import { PWAInstallButton } from './PWAInstallButton';
import { SupportChatPanel } from './SupportChatPanel';
import { ThemeSelector } from './ThemeSelector';

export type DashboardTab = 'orders' | 'tables' | 'links' | 'menu' | 'expenses' | 'analytics' | 'settings';

const LAST_SELECTED_SHOP_PREFIX = 'sarpwe_last_shop_';

function loadLastSelectedShopId(uid: string | null): string | null {
  if (!uid) return null;
  try {
    const saved = localStorage.getItem(`${LAST_SELECTED_SHOP_PREFIX}${uid}`);
    return saved && saved.trim() ? saved.trim() : null;
  } catch {
    return null;
  }
}

function saveLastSelectedShopId(uid: string | null, shopId: string | null): void {
  if (!uid) return;
  try {
    const key = `${LAST_SELECTED_SHOP_PREFIX}${uid}`;
    if (shopId && shopId.trim()) {
      localStorage.setItem(key, shopId.trim());
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota errors
  }
}

interface OwnerDashboardViewProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  initialTab?: DashboardTab;
  tabSyncSeq?: number;
  openUpgradeReason?: string;
  upgradeSyncSeq?: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onPreviewCustomerMenu: (
    restaurantId: string,
    tableCode?: string,
    returnTab?: DashboardTab,
    onlineLinkId?: string,
    previewDesign?: MenuDesignId
  ) => void;
}

function AppLaunchLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Table Tap"
      className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] flex flex-col items-center justify-center px-6"
    >
      <div className="flex flex-col items-center gap-5">
        <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-[0_8px_24px_rgba(20,23,32,0.16)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] ring-1 ring-black/5 dark:ring-white/10">
          <img
            src="/icon.svg?v=3"
            alt="Table Tap"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex flex-col items-center gap-3">
          <span className="font-display text-base font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE]">
            Table Tap
          </span>
          <div className="w-32 h-[2px] rounded-full bg-[#E1DED5] dark:bg-white/[0.1] overflow-hidden">
            <div className="h-full w-1/2 rounded-full bg-amber-500 animate-launch-bar" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function OwnerDashboardView({
  user,
  authReady,
  signingIn,
  authError,
  themeMode,
  onChangeTheme,
  initialTab,
  tabSyncSeq,
  openUpgradeReason,
  upgradeSyncSeq,
  onSignIn,
  onSignOut,
  onPreviewCustomerMenu,
}: OwnerDashboardViewProps) {
  const uid = user?.uid ?? null;

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loadedShopsUid, setLoadedShopsUid] = useState<string | null>(null);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(() =>
    loadLastSelectedShopId(uid)
  );
  const [creatingNewShop, setCreatingNewShop] = useState(false);

  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab || 'orders');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, tabSyncSeq]);

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [orderLinks, setOrderLinks] = useState<OrderLink[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [loadingOrderLinks, setLoadingOrderLinks] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeShopGallery, setActiveShopGallery] = useState<GalleryImage[]>([]);
  const [otherShopsGallery, setOtherShopsGallery] = useState<GalleryImage[]>([]);
  const [activeHiddenPresets, setActiveHiddenPresets] = useState<string[]>([]);
  const [otherHiddenPresets, setOtherHiddenPresets] = useState<string[]>([]);
  const [localHiddenPresets, setLocalHiddenPresets] = useState<string[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [updatingCallId, setUpdatingCallId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getAlertSoundEnabled());
  const [repeatAlertEnabled, setRepeatAlertEnabledState] = useState<boolean>(() =>
    getRepeatAlertEnabled()
  );
  const [ringingOrderIds, setRingingOrderIds] = useState<string[]>([]);
  const [ringingCallIds, setRingingCallIds] = useState<string[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionState>(
    () => getNotificationPermissionState()
  );
  const [systemNotiEnabled, setSystemNotiEnabledState] = useState<boolean>(() =>
    getSystemNotiEnabled()
  );
  const [freshOrderAlert, setFreshOrderAlert] = useState<Order | null>(null);
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());

  const [platformPlans, setPlatformPlans] = useState<PlatformPlansConfig>(DEFAULT_PLATFORM_PLANS);
  const [userSubscription, setUserSubscription] = useState<UserSubscription | null>(null);
  const [subscriptionLoadedUid, setSubscriptionLoadedUid] = useState<string | null>(null);
  const [policyAgreement, setPolicyAgreement] = useState<UserPolicyAgreement | null>(null);
  const [previousPolicyAgreement, setPreviousPolicyAgreement] = useState<UserPolicyAgreement | null>(null);
  const [checkedAgreementUid, setCheckedAgreementUid] = useState<string | null>(null);
  const [adminMode, setAdminMode] = useState(false);
  const [hasGrantedAdmin, setHasGrantedAdmin] = useState(false);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [plansLimitReason, setPlansLimitReason] = useState<string | null>(null);
  const [supportMessages, setSupportMessages] = useState<SupportChatMessage[]>([]);
  const [supportRoomMeta, setSupportRoomMeta] = useState<SupportChatRoomMeta>(() =>
    createEmptySupportChatMeta()
  );
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [supportChatInitialDraft, setSupportChatInitialDraft] = useState<string | null>(null);
  const [supportChatSearchOpen, setSupportChatSearchOpen] = useState(false);
  const [supportChatSearchQuery, setSupportChatSearchQuery] = useState('');
  const [ownerChatLastSeenMs, setOwnerChatLastSeenMs] = useState<number>(0);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const workspaceScrollRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  const isAdmin = isAdminEmail(user?.email) || hasGrantedAdmin;

  const openUpgradeSheet = useCallback((reason?: string) => {
    setPlansLimitReason(reason || null);
    setPlansModalOpen(true);
  }, []);

  useEffect(() => {
    if (upgradeSyncSeq && openUpgradeReason) {
      openUpgradeSheet(openUpgradeReason);
    }
  }, [upgradeSyncSeq, openUpgradeReason, openUpgradeSheet]);

  const openSupportChat = useCallback(
    (prefillDraft?: string) => {
      if (isAdmin) return;
      setPlansModalOpen(false);
      setSupportChatInitialDraft(prefillDraft || null);
      setSupportChatSearchOpen(false);
      setSupportChatSearchQuery('');
      setSupportChatOpen(true);
    },
    [isAdmin]
  );

  const closeSupportChat = useCallback(() => {
    setSupportChatOpen(false);
    setSupportChatSearchOpen(false);
    setSupportChatSearchQuery('');
  }, []);

  useEffect(() => {
    if (isAdmin && supportChatOpen) {
      setSupportChatOpen(false);
    }
  }, [isAdmin, supportChatOpen]);

  useEffect(() => {
    if (!supportChatOpen || isAdmin) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeSupportChat();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [supportChatOpen, closeSupportChat]);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const repeatAlertEnabledRef = useRef(repeatAlertEnabled);
  repeatAlertEnabledRef.current = repeatAlertEnabled;
  const systemNotiEnabledRef = useRef(systemNotiEnabled);
  systemNotiEnabledRef.current = systemNotiEnabled;
  const repeatToggleTickRef = useRef(0);

  const initializedShopRef = useRef<string | null>(null);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const seenCallIdsRef = useRef<Set<string>>(new Set());
  const shopSubdataCacheRef = useRef<
    Map<string, { menuItems: MenuItem[]; tables: DiningTable[]; orderLinks: OrderLink[]; expenses: Expense[] }>
  >(new Map());

  const activeShop = restaurants.find((r) => r.id === selectedShopId) || restaurants[0] || null;
  const activeShopId = activeShop?.id ?? null;

  useEffect(() => {
    if (!uid || !activeShopId) return;
    saveLastSelectedShopId(uid, activeShopId);
  }, [uid, activeShopId]);
  const [channelFlagsByShop, setChannelFlagsByShop] = useState<
    Record<string, { qrOrderingEnabled: boolean; linkOrderingEnabled: boolean }>
  >({});
  const [menuDesignByShop, setMenuDesignByShop] = useState<Record<string, MenuDesignId>>({});
  const [menuThemeByShop, setMenuThemeByShop] = useState<Record<string, MenuDefaultTheme>>({});
  useEffect(() => {
    if (!authReady || !uid || !activeShopId) return;
    const unsubChannels = subscribeToRestaurantOrderingChannels(
      activeShopId,
      (channels) => {
        setChannelFlagsByShop((prev) => ({ ...prev, [activeShopId]: channels }));
      },
      () => {
        // Ignore transient permission errors
      }
    );
    const unsubDesign = subscribeToRestaurantMenuDesign(
      activeShopId,
      (designId) => {
        setMenuDesignByShop((prev) => ({ ...prev, [activeShopId]: designId }));
      },
      () => {
        // Ignore transient permission errors
      }
    );
    const unsubTheme = subscribeToRestaurantMenuTheme(
      activeShopId,
      (defaultTheme) => {
        setMenuThemeByShop((prev) => ({ ...prev, [activeShopId]: defaultTheme }));
        cacheMenuDefaultTheme(activeShopId, defaultTheme);
      },
      () => {
        // Ignore transient permission errors
      }
    );
    return () => {
      unsubChannels();
      unsubDesign();
      unsubTheme();
    };
  }, [authReady, uid, activeShopId]);
  const activeShopChannels = activeShopId ? channelFlagsByShop[activeShopId] : undefined;
  const activeShopMenuDesign = activeShopId ? menuDesignByShop[activeShopId] : undefined;
  const activeShopMenuTheme = activeShopId ? menuThemeByShop[activeShopId] : undefined;
  const activeShopWithChannels = useMemo(
    () =>
      activeShop
        ? {
            ...activeShop,
            menuDesign: activeShopMenuDesign ?? activeShop.menuDesign ?? 'classic',
            menuDefaultTheme: activeShopMenuTheme ?? activeShop.menuDefaultTheme ?? 'light',
            qrOrderingEnabled: activeShop.isActive
              ? (activeShopChannels?.qrOrderingEnabled ?? activeShop.qrOrderingEnabled ?? true)
              : false,
            linkOrderingEnabled: activeShop.isActive
              ? (activeShopChannels?.linkOrderingEnabled ?? activeShop.linkOrderingEnabled ?? true)
              : false,
          }
        : null,
    [activeShop, activeShopChannels, activeShopMenuDesign, activeShopMenuTheme]
  );
  const activeShopNameRef = useRef<string>(activeShop?.name || 'Table Tap');
  activeShopNameRef.current = activeShop?.name || 'Table Tap';

  const loadShops = useCallback(async () => {
    if (!uid) return;
    try {
      const list = await fetchOwnerRestaurants(uid);
      setRestaurants(list);
      const savedShopId = loadLastSelectedShopId(uid);
      setSelectedShopId((prev) => {
        if (prev && list.some((r) => r.id === prev)) return prev;
        if (savedShopId && list.some((r) => r.id === savedShopId)) return savedShopId;
        return list[0]?.id || null;
      });
    } catch (err) {
      console.error('Failed to load owner restaurants:', err);
    } finally {
      setLoadedShopsUid(uid);
    }
  }, [uid]);

  const handleShopDeleted = useCallback(
    async (deletedShopId: string) => {
      shopSubdataCacheRef.current.delete(deletedShopId);
      const remaining = restaurants.filter((r) => r.id !== deletedShopId);
      setRestaurants(remaining);
      setSelectedShopId((current) => {
        const nextId = current === deletedShopId ? remaining[0]?.id || null : current;
        if (uid) saveLastSelectedShopId(uid, nextId);
        return nextId;
      });
      if (remaining.length === 0) {
        setMenuItems([]);
        setTables([]);
        setOrderLinks([]);
        setExpenses([]);
        setOrders([]);
      }
      await loadShops();
    },
    [restaurants, loadShops]
  );

  useEffect(() => {
    if (!authReady || !uid) {
      setRestaurants([]);
      setLoadedShopsUid(null);
      setActiveShopGallery([]);
      setOtherShopsGallery([]);
      setActiveHiddenPresets([]);
      setOtherHiddenPresets([]);
      setLocalHiddenPresets([]);
      setSelectedShopId(null);
      setUserSubscription(null);
      setSubscriptionLoadedUid(null);
      setAdminMode(false);
      return;
    }
    setSelectedShopId((prev) => prev || loadLastSelectedShopId(uid));
    setLocalHiddenPresets(getLocalHiddenPresetIds(uid));
    void loadShops();
  }, [authReady, uid, loadShops]);

  useEffect(() => {
    if (!authReady || !user) {
      setHasGrantedAdmin(false);
      setSubscriptionLoadedUid(null);
      return;
    }
    let active = true;
    let unsubPlans: (() => void) | null = null;
    let unsubSub: (() => void) | null = null;

    const unsubAdmin = subscribeToUserAdminAccess(user, (access) => {
      if (active) {
        setHasGrantedAdmin(access.isAdmin);
      }
    });

    const initSubscriptions = async () => {
      try {
        if (isAdminEmail(user.email)) {
          await ensurePlatformConfigShop(user);
        } else {
          await ensureOwnerSubscription(user);
        }
        if (!active) return;
        unsubPlans = subscribeToPlatformPlans((plans) => {
          if (active) setPlatformPlans(plans);
        });
        unsubSub = subscribeToOwnerSubscription(user, (sub) => {
          if (active) {
            setUserSubscription(sub);
            setSubscriptionLoadedUid(user.uid);
          }
        });
      } catch {
        if (active) setSubscriptionLoadedUid(user.uid);
      }
    };

    void initSubscriptions();

    return () => {
      active = false;
      unsubAdmin();
      unsubPlans?.();
      unsubSub?.();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user) {
      setPolicyAgreement(null);
      setPreviousPolicyAgreement(null);
      setCheckedAgreementUid(null);
      return;
    }

    if (isAdminEmail(user.email)) {
      setPolicyAgreement(getLocalPolicyAgreement(user.uid));
      setPreviousPolicyAgreement(null);
      setCheckedAgreementUid(user.uid);
      return;
    }

    let active = true;
    const pendingDetails = consumePendingPreAuthPolicyAgreementDetails();
    const hasPendingPreAuth = pendingDetails.matched;
    const cachedLocal = getLocalPolicyAgreement(user.uid);
    const anyLocal = getAnyLocalPolicyAgreement(user.uid);
    if (anyLocal && anyLocal.version !== CURRENT_POLICY_VERSION) {
      setPreviousPolicyAgreement(anyLocal);
    }

    if (cachedLocal && !hasPendingPreAuth) {
      setPolicyAgreement(cachedLocal);
      setCheckedAgreementUid(user.uid);
      void fetchUserPolicyAgreementState(user.uid).then((state) => {
        if (!active) return;
        if (state.current) setPolicyAgreement(state.current);
        if (state.previous) setPreviousPolicyAgreement(state.previous);
      });
      return () => {
        active = false;
      };
    }

    const resolveAgreement = async () => {
      try {
        if (hasPendingPreAuth) {
          const recorded = await recordUserPolicyAgreement(user, {
            version: CURRENT_POLICY_VERSION,
            acceptedLanguage: pendingDetails.language || getInitialLandingLang(),
            acceptanceSource: 'pre_auth_landing',
          });
          if (active) {
            setPolicyAgreement(recorded);
          }
        } else {
          const state = await fetchUserPolicyAgreementState(user.uid);
          if (active) {
            setPolicyAgreement(state.current);
            setPreviousPolicyAgreement(state.previous);
          }
        }
      } catch (err) {
        console.error('Failed to verify policy agreement:', err);
      } finally {
        if (active) {
          setCheckedAgreementUid(user.uid);
        }
      }
    };

    void resolveAgreement();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !uid || isAdmin) {
      setSupportMessages([]);
      setSupportRoomMeta(createEmptySupportChatMeta());
      setOwnerChatLastSeenMs(0);
      return;
    }
    try {
      const stored = window.localStorage.getItem(`sarpwe_owner_chat_seen_${uid}`);
      setOwnerChatLastSeenMs(stored ? Number(stored) || 0 : 0);
    } catch {
      setOwnerChatLastSeenMs(0);
    }
    const unsubChat = subscribeToSupportChatMessages(
      uid,
      (msgs) => {
        setSupportMessages(msgs);
      },
      (meta) => {
        setSupportRoomMeta(meta);
      }
    );
    return () => {
      unsubChat();
    };
  }, [authReady, uid, isAdmin]);

  const unreadSupportCount = useMemo(() => {
    if (!uid || isAdmin || supportChatOpen) return 0;
    return supportMessages.filter(
      (m) => m.senderRole === 'admin' && m.createdAtMs > ownerChatLastSeenMs
    ).length;
  }, [uid, isAdmin, supportChatOpen, supportMessages, ownerChatLastSeenMs]);

  useEffect(() => {
    if (!supportChatOpen || !uid) return;
    const latestMs =
      supportMessages.length > 0
        ? Math.max(...supportMessages.map((m) => m.createdAtMs), Date.now())
        : Date.now();
    setOwnerChatLastSeenMs(latestMs);
    try {
      window.localStorage.setItem(`sarpwe_owner_chat_seen_${uid}`, String(latestMs));
    } catch {
      // ignore storage errors
    }
  }, [supportChatOpen, supportMessages, uid]);

  useEffect(() => {
    if (!authReady || !uid || restaurants.length <= 1) {
      setOtherShopsGallery([]);
      setOtherHiddenPresets([]);
      setLoadingGallery(false);
      return;
    }

    const otherShops = restaurants.filter((r) => r.id !== activeShopId);
    if (otherShops.length === 0) {
      setOtherShopsGallery([]);
      setOtherHiddenPresets([]);
      return;
    }

    let cancelled = false;
    setLoadingGallery(true);
    void Promise.all(
      otherShops.map((shop) =>
        fetchRestaurantGalleryData(shop.id, uid).catch(() => ({
          images: [] as GalleryImage[],
          hiddenPresetIds: [] as string[],
        }))
      )
    )
      .then((results) => {
        if (!cancelled) {
          setOtherShopsGallery(results.flatMap((r) => r.images));
          setOtherHiddenPresets(results.flatMap((r) => r.hiddenPresetIds));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingGallery(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, restaurants, activeShopId]);

  const loadShopSubdata = useCallback(async () => {
    if (!uid || !activeShopId) return;
    setLoadingOrderLinks(true);
    setLoadingExpenses(true);
    try {
      const [itemsData, tablesData, linksData, expensesData] = await Promise.all([
        fetchOwnerMenuItems(activeShopId, uid),
        fetchOwnerTables(activeShopId, uid),
        fetchOwnerOrderLinks(activeShopId, uid).catch(() => [] as OrderLink[]),
        fetchOwnerExpenses(activeShopId, uid).catch(() => [] as Expense[]),
      ]);
      shopSubdataCacheRef.current.set(activeShopId, {
        menuItems: itemsData,
        tables: tablesData,
        orderLinks: linksData,
        expenses: expensesData,
      });
      setMenuItems(itemsData);
      setTables(tablesData);
      setOrderLinks(linksData);
      setExpenses(expensesData);
    } catch (err) {
      console.error('Failed to load shop subdata:', err);
    } finally {
      setLoadingOrderLinks(false);
      setLoadingExpenses(false);
    }
  }, [uid, activeShopId]);

  useEffect(() => {
    if (!authReady || !uid || !activeShopId) return;
    const cached = shopSubdataCacheRef.current.get(activeShopId);
    if (cached) {
      setMenuItems(cached.menuItems);
      setTables(cached.tables);
      setOrderLinks(cached.orderLinks);
      setExpenses(cached.expenses);
    }
    void loadShopSubdata();
  }, [authReady, uid, activeShopId, loadShopSubdata]);

  useEffect(() => {
    const handleUnlock = () => unlockAlertAudio();
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  useEffect(() => {
    if (!authReady || !uid || !activeShopId) {
      setOrders([]);
      setActiveShopGallery([]);
      setActiveHiddenPresets([]);
      setFreshOrderAlert(null);
      initializedShopRef.current = null;
      seenOrderIdsRef.current.clear();
      seenCallIdsRef.current.clear();
      return;
    }
    const shopId = activeShopId;
    const unsubscribe = subscribeToOwnerOrders(shopId, (liveOrders) => {
      setOrders(liveOrders);

      const foodOnly = liveOrders.filter(
        (o) =>
          !isServiceCallOrder(o) &&
          !isGalleryOrder(o) &&
          !isHiddenPresetOrder(o) &&
          !isHistoryArchiveMarker(o)
      );
      const serviceOnly = liveOrders.filter(isServiceCallOrder);
      const galleryOnly = liveOrders
        .filter(isGalleryOrder)
        .map((o) => orderToGalleryImage(o, uid))
        .filter((img): img is GalleryImage => img !== null)
        .sort((a, b) => {
          const at = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
          const bt = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
          return bt - at;
        });
      const hiddenOnly = liveOrders
        .map(extractHiddenPresetId)
        .filter((id): id is string => Boolean(id));
      setActiveShopGallery(galleryOnly);
      setActiveHiddenPresets(hiddenOnly);

      if (initializedShopRef.current !== shopId) {
        initializedShopRef.current = shopId;
        seenOrderIdsRef.current = new Set(foodOnly.map((o) => o.id));
        seenCallIdsRef.current = new Set(serviceOnly.map((c) => c.id));
        setFreshOrderAlert(null);
        setRingingOrderIds([]);
        setRingingCallIds([]);
        return;
      }

      // Prune any alerts whose orders/calls have already been handled (no longer pending)
      const pendingOrderIdSet = new Set(
        foodOnly.filter((o) => o.status === 'pending').map((o) => o.id)
      );
      const pendingCallIdSet = new Set(
        serviceOnly.filter((c) => c.status === 'pending').map((c) => c.id)
      );

      const newlyArrivedPendingOrders = foodOnly.filter(
        (o) => o.status === 'pending' && !seenOrderIdsRef.current.has(o.id)
      );
      for (const order of foodOnly) {
        seenOrderIdsRef.current.add(order.id);
      }

      const newlyArrivedPendingCalls = serviceOnly.filter(
        (c) => c.status === 'pending' && !seenCallIdsRef.current.has(c.id)
      );
      for (const call of serviceOnly) {
        seenCallIdsRef.current.add(call.id);
      }

      setRingingOrderIds((prev) => {
        const next = new Set(prev.filter((id) => pendingOrderIdSet.has(id)));
        if (soundEnabledRef.current && repeatAlertEnabledRef.current) {
          for (const order of newlyArrivedPendingOrders) {
            next.add(order.id);
          }
        }
        return next.size === prev.length && prev.every((id) => next.has(id))
          ? prev
          : Array.from(next);
      });

      setRingingCallIds((prev) => {
        const next = new Set(prev.filter((id) => pendingCallIdSet.has(id)));
        if (soundEnabledRef.current && repeatAlertEnabledRef.current) {
          for (const call of newlyArrivedPendingCalls) {
            next.add(call.id);
          }
        }
        return next.size === prev.length && prev.every((id) => next.has(id))
          ? prev
          : Array.from(next);
      });

      if (newlyArrivedPendingOrders.length > 0) {
        const firstOrder = newlyArrivedPendingOrders[0];
        setFreshOrderAlert(firstOrder);
        if (soundEnabledRef.current) {
          playNewOrderChime();
        }
        if (systemNotiEnabledRef.current) {
          const itemCount = firstOrder.items.reduce((sum, item) => sum + item.quantity, 0);
          void showSystemNotification({
            title: `New Order · Table ${firstOrder.tableCode}`,
            body:
              newlyArrivedPendingOrders.length > 1
                ? `${newlyArrivedPendingOrders.length} new orders arrived at ${activeShopNameRef.current}`
                : `${itemCount} item${itemCount === 1 ? '' : 's'} · ${firstOrder.orderNumber}`,
            tag: `tabletap-order-${shopId}`,
            vibrate: [180, 90, 180],
          });
        }
      }

      if (newlyArrivedPendingCalls.length > 0) {
        if (soundEnabledRef.current) {
          if (newlyArrivedPendingOrders.length > 0) {
            window.setTimeout(() => playServiceCallChime(), 1250);
          } else {
            playServiceCallChime();
          }
        }
        if (systemNotiEnabledRef.current) {
          const firstCall = newlyArrivedPendingCalls[0];
          void showSystemNotification({
            title: `Call Staff · Table ${firstCall.tableCode}`,
            body: firstCall.note || `Guest requested assistance at ${activeShopNameRef.current}`,
            tag: `tabletap-call-${shopId}`,
            vibrate: [120, 70, 120, 70, 200],
          });
        }
      }
    });
    return unsubscribe;
  }, [authReady, uid, activeShopId]);

  const isActivelyRinging =
    soundEnabled &&
    repeatAlertEnabled &&
    (ringingOrderIds.length > 0 || ringingCallIds.length > 0);

  useEffect(() => {
    if (!isActivelyRinging) {
      repeatToggleTickRef.current = 0;
      return;
    }
    const timer = window.setInterval(() => {
      if (!soundEnabledRef.current || !repeatAlertEnabledRef.current) return;
      const hasOrder = ringingOrderIds.length > 0;
      const hasCall = ringingCallIds.length > 0;
      if (hasOrder && hasCall) {
        if (repeatToggleTickRef.current % 2 === 0) {
          playNewOrderChime();
        } else {
          playServiceCallChime();
        }
        repeatToggleTickRef.current += 1;
      } else if (hasCall) {
        playServiceCallChime();
      } else if (hasOrder) {
        playNewOrderChime();
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isActivelyRinging, ringingOrderIds.length, ringingCallIds.length]);

  const isWorkspaceRendered = Boolean(
    user &&
      authReady &&
      !(isAdmin && adminMode) &&
      (isAdmin || userSubscription?.status !== 'suspended') &&
      restaurants.length > 0 &&
      !creatingNewShop
  );

  useEffect(() => {
    if (!isWorkspaceRendered) return;
    const shell = shellRef.current;
    if (!shell) return;
    const vv = window.visualViewport;

    const syncViewport = () => {
      if (shell.offsetParent === null) return;
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      if (!vv || Math.abs(vv.scale - 1) >= 0.05) {
        document.documentElement.style.removeProperty('--vvh');
        document.documentElement.style.removeProperty('--vv-offset');
        shell.removeAttribute('data-vv-shifted');
        return;
      }
      const isKeyboardResized = vv.height < window.innerHeight - 40;
      const offsetTop = Math.max(0, Math.round(vv.offsetTop));
      if (isKeyboardResized || offsetTop > 1) {
        document.documentElement.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
        if (offsetTop > 1) {
          document.documentElement.style.setProperty('--vv-offset', `${offsetTop}px`);
          shell.setAttribute('data-vv-shifted', 'true');
        } else {
          document.documentElement.style.removeProperty('--vv-offset');
          shell.removeAttribute('data-vv-shifted');
        }
      } else {
        document.documentElement.style.removeProperty('--vvh');
        document.documentElement.style.removeProperty('--vv-offset');
        shell.removeAttribute('data-vv-shifted');
      }
    };

    const onFocusIn = () => {
      requestAnimationFrame(() => {
        if (shell.offsetParent !== null && window.scrollY !== 0) {
          window.scrollTo(0, 0);
        }
        syncViewport();
      });
    };

    syncViewport();
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('focusin', onFocusIn);
    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('focusin', onFocusIn);
      document.documentElement.style.removeProperty('--vvh');
      document.documentElement.style.removeProperty('--vv-offset');
      shell.removeAttribute('data-vv-shifted');
    };
  }, [isWorkspaceRendered]);

  useEffect(() => {
    if (!isWorkspaceRendered) return;
    const scroller = workspaceScrollRef.current;
    if (scroller && scroller.scrollTop !== 0) {
      scroller.scrollTop = 0;
    }
  }, [isWorkspaceRendered, activeTab]);

  useEffect(() => {
    if (!isWorkspaceRendered) return;
    const scroller = workspaceScrollRef.current;
    const header = headerRef.current;
    if (!scroller || !header) return;

    const updateHeaderPush = () => {
      const filterBar = scroller.querySelector<HTMLElement>('[data-sticky-filter-bar="true"]');
      if (!filterBar) {
        header.style.transform = '';
        return;
      }
      const headerHeight = header.offsetHeight;
      if (headerHeight <= 0) {
        header.style.transform = '';
        return;
      }
      const scrollerTop = scroller.getBoundingClientRect().top;
      const filterTop = filterBar.getBoundingClientRect().top;
      const overlap = scrollerTop + headerHeight - filterTop;
      const push = Math.min(headerHeight, Math.max(0, Math.round(overlap)));
      header.style.transform = push > 0 ? `translate3d(0, -${push}px, 0)` : '';
    };

    updateHeaderPush();
    scroller.addEventListener('scroll', updateHeaderPush, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeaderPush) : null;
    ro?.observe(scroller);
    if (scroller.lastElementChild) {
      ro?.observe(scroller.lastElementChild);
    }
    window.addEventListener('resize', updateHeaderPush);

    return () => {
      scroller.removeEventListener('scroll', updateHeaderPush);
      ro?.disconnect();
      window.removeEventListener('resize', updateHeaderPush);
      header.style.transform = '';
    };
  }, [isWorkspaceRendered, activeTab]);

  const foodOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          !isServiceCallOrder(o) &&
          !isGalleryOrder(o) &&
          !isHiddenPresetOrder(o) &&
          !isHistoryArchiveMarker(o)
      ),
    [orders]
  );

  const historyArchiveMarkers = useMemo(
    () => orders.filter(isHistoryArchiveMarker),
    [orders]
  );

  const hiddenPresetSet = useMemo(
    () => new Set([...localHiddenPresets, ...activeHiddenPresets, ...otherHiddenPresets]),
    [localHiddenPresets, activeHiddenPresets, otherHiddenPresets]
  );

  const galleryImages = useMemo(() => {
    const merged = new Map<string, GalleryImage>();
    for (const img of activeShopGallery) {
      merged.set(`${img.restaurantId}_${img.id}`, img);
    }
    for (const img of otherShopsGallery) {
      const key = `${img.restaurantId}_${img.id}`;
      if (!merged.has(key)) merged.set(key, img);
    }
    const uploaded = Array.from(merged.values()).sort((a, b) => {
      const at = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : Date.now();
      const bt = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : Date.now();
      return bt - at;
    });
    return uid ? buildUnifiedGalleryImages(uploaded, hiddenPresetSet, uid) : uploaded;
  }, [activeShopGallery, otherShopsGallery, hiddenPresetSet, uid]);

  const handleGalleryUpdated = useCallback(
    (nextImages: GalleryImage[]) => {
      const uploadedOnly = nextImages.filter((img) => !img.isSample);
      if (activeShopId) {
        setActiveShopGallery(uploadedOnly.filter((img) => img.restaurantId === activeShopId));
        setOtherShopsGallery(uploadedOnly.filter((img) => img.restaurantId !== activeShopId));
      } else {
        setActiveShopGallery(uploadedOnly);
      }
    },
    [activeShopId]
  );

  const handleSampleHidden = useCallback((sampleId: string) => {
    setLocalHiddenPresets((prev) => (prev.includes(sampleId) ? prev : [...prev, sampleId]));
  }, []);

  const serviceRequests = useMemo(
    () => orders.filter(isServiceCallOrder).map(orderToServiceRequest),
    [orders]
  );

  const activeServiceRequests = useMemo(
    () => serviceRequests.filter((r) => r.status !== 'completed'),
    [serviceRequests]
  );

  useEffect(() => {
    if (activeServiceRequests.length === 0) return;
    setRelativeNow(Date.now());
    const timer = window.setInterval(() => {
      setRelativeNow(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [activeServiceRequests.length]);

  useEffect(() => {
    if (!freshOrderAlert) return;
    const current = foodOrders.find((o) => o.id === freshOrderAlert.id);
    if (!current || current.status !== 'pending') {
      setFreshOrderAlert(null);
    }
  }, [foodOrders, freshOrderAlert]);

  function handleToggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setAlertSoundEnabled(next);
    if (!next) {
      setRingingOrderIds([]);
      setRingingCallIds([]);
    } else {
      unlockAlertAudio();
      playNewOrderChime();
    }
  }

  function handleToggleRepeatAlert() {
    const next = !repeatAlertEnabled;
    setRepeatAlertEnabledState(next);
    setRepeatAlertEnabled(next);
    if (!next) {
      setRingingOrderIds([]);
      setRingingCallIds([]);
    }
  }

  async function handleToggleSystemNoti() {
    const currentPermission = getNotificationPermissionState();
    setNotificationPermission(currentPermission);
    if (currentPermission === 'unsupported' || currentPermission === 'denied') {
      return;
    }
    if (systemNotiEnabled) {
      setSystemNotiEnabled(false);
      setSystemNotiEnabledState(false);
      return;
    }
    if (currentPermission === 'granted') {
      setSystemNotiEnabled(true);
      setSystemNotiEnabledState(true);
      return;
    }
    const nextPermission = await requestSystemNotificationPermission();
    setNotificationPermission(nextPermission);
    const enabled = nextPermission === 'granted';
    setSystemNotiEnabledState(enabled);
    if (enabled) {
      void showSystemNotification({
        title: 'Table Tap Alerts Ready',
        body: 'You will get banners here for new orders and Call Staff requests while Table Tap stays open.',
        tag: 'tabletap-noti-test',
        vibrate: [120, 60, 120],
      });
    }
  }

  async function handleUpdateServiceCall(
    requestId: string,
    nextStatus: 'acknowledged' | 'completed'
  ) {
    if (!activeShop || updatingCallId) return;
    setUpdatingCallId(requestId);
    try {
      await updateServiceRequestStatus(activeShop.id, requestId, nextStatus);
    } finally {
      setUpdatingCallId(null);
    }
  }

  function formatRelativeTime(call: ServiceRequest): string {
    if (!call.createdAt || typeof call.createdAt.toMillis !== 'function') {
      return 'Just now';
    }
    const diffSec = Math.max(0, Math.floor((relativeNow - call.createdAt.toMillis()) / 1000));
    if (diffSec < 45) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    return `${diffHr}h ago`;
  }

  const effectivePolicyAgreement =
    user && policyAgreement?.uid === user.uid
      ? policyAgreement
      : user
        ? getLocalPolicyAgreement(user.uid)
        : null;
  const isCheckingPolicyAgreement = Boolean(
    user &&
      !isAdminEmail(user.email) &&
      !effectivePolicyAgreement &&
      checkedAgreementUid !== user.uid
  );
  const isCheckingShops = Boolean(
    user && restaurants.length === 0 && loadedShopsUid !== user.uid
  );

  // Keep a single unified launch loader across auth resolution, shop fetch, and policy check
  if (!authReady || isCheckingShops || isCheckingPolicyAgreement) {
    return <AppLaunchLoader />;
  }

  if (!user) {
    return (
      <OwnerSignInScreen
        themeMode={themeMode}
        onChangeTheme={onChangeTheme}
        signingIn={signingIn}
        authError={authError}
        onSignIn={onSignIn}
      />
    );
  }

  const isSubscriptionLoaded = Boolean(uid && subscriptionLoadedUid === uid);
  const { effectivePlan: effectivePlanKey, isExpired: isPlanExpired } = resolveEffectivePlanKey(
    userSubscription
  );
  const activePlan =
    effectivePlanKey === 'pro' ? platformPlans.pro : platformPlans.free;
  const isAccountSuspended = !isAdmin && userSubscription?.status === 'suspended';
  const allowedShopIds = isSubscriptionLoaded
    ? getAllowedShopIdsByPlan(restaurants, activePlan.maxShops)
    : null;
  const isActiveShopPausedByPlan = Boolean(
    isSubscriptionLoaded &&
      activeShop?.isActive &&
      activePlan.maxShops >= 0 &&
      allowedShopIds !== null &&
      !allowedShopIds.has(activeShop.id)
  );

  function handleStartCreateShop() {
    if (!isWithinPlanLimit(restaurants.length, activePlan.maxShops)) {
      openUpgradeSheet(
        `You reached the ${activePlan.maxShops} restaurant limit on ${activePlan.name}. Upgrade to ${platformPlans.pro.name} to add more locations.`
      );
      return;
    }
    setCreatingNewShop(true);
  }

  if (isAdmin && adminMode) {
    return (
      <AdminDashboardView
        user={user}
        themeMode={themeMode}
        onChangeTheme={onChangeTheme}
        onSwitchToOwnerView={() => setAdminMode(false)}
        onPlansSaved={(updated) => setPlatformPlans(updated)}
        onSignOut={onSignOut}
      />
    );
  }

  if (!isAdminEmail(user.email) && !effectivePolicyAgreement) {
    return (
      <PolicyAgreementGate
        user={user}
        previousAgreement={previousPolicyAgreement}
        onAgreed={(agreed) => {
          setPolicyAgreement(agreed);
          setPreviousPolicyAgreement(null);
          setCheckedAgreementUid(user.uid);
        }}
        onSignOut={onSignOut}
      />
    );
  }

  if (isAccountSuspended) {
    return (
      <div className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-white dark:bg-[#13161D] border border-rose-500/35 rounded-3xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/25 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-extrabold">Account Paused</h2>
            <p className="text-xs sm:text-sm text-[#646873] dark:text-[#9499A6] leading-relaxed">
              Your owner access ({user.email}) is currently suspended by the platform administrator.
            </p>
            {userSubscription?.adminNote && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 mt-2">
                {userSubscription.adminNote}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>
    );
  }

  const supportStatusLabel =
    supportRoomMeta.status === 'pending_upgrade'
      ? 'Upgrade'
      : supportRoomMeta.status === 'resolved'
        ? 'Resolved'
        : supportRoomMeta.status === 'archived'
          ? 'Archived'
          : 'Open';

  const supportChatSheet =
    !isAdmin && supportChatOpen
      ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin Support Chat"
          className="fixed inset-0 z-50 h-[100dvh] bg-[#FAF9F6] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex flex-col overflow-hidden overscroll-none"
        >
          {/* Single Clean Conversation Header matching AdminChatPage */}
          <header className="shrink-0 bg-white dark:bg-[#13161D] border-b border-[#EFECE6] dark:border-white/[0.06] pt-safe">
            <div className="h-14 px-3.5 sm:px-5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={closeSupportChat}
                  aria-label="Back"
                  className="w-9 h-9 rounded-full hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate">
                      Admin Support
                    </h2>
                    <span
                      className={`font-mono text-[10px] font-bold uppercase shrink-0 ${
                        effectivePlanKey === 'pro'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#7C808B] dark:text-[#9499A6]'
                      }`}
                    >
                      · {activePlan.badgeText}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                    {supportStatusLabel}
                    {user.email ? ` · ${user.email}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSupportChatSearchOpen((v) => !v);
                    if (supportChatSearchOpen) setSupportChatSearchQuery('');
                  }}
                  aria-label="Search in chat"
                  title="Search in chat"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                    supportChatSearchOpen
                      ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                      : 'text-[#4A4E59] dark:text-[#C8CCD6] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29]'
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {supportChatSearchOpen && (
            <div className="px-3.5 sm:px-5 py-2 border-b border-[#EFECE6] dark:border-white/[0.06] bg-white dark:bg-[#13161D] flex items-center gap-2 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#7C808B] shrink-0" />
              <input
                type="text"
                autoFocus
                value={supportChatSearchQuery}
                onChange={(e) => setSupportChatSearchQuery(e.target.value)}
                placeholder="Filter messages by keyword or sender..."
                aria-label="Filter messages by keyword or sender"
                className="flex-1 text-xs bg-transparent text-[#141720] dark:text-[#F5F3EE] focus:outline-none"
              />
              {supportChatSearchQuery && (
                <button
                  type="button"
                  onClick={() => setSupportChatSearchQuery('')}
                  aria-label="Clear search"
                  className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="flex-1 min-h-0 flex flex-col">
            <SupportChatPanel
              currentUser={user}
              viewerRole="owner"
              isPrimaryAdmin={false}
              customerName={user.displayName || activeShop?.name || 'Shop Owner'}
              customerEmail={user.email || ''}
              messages={supportMessages}
              roomMeta={supportRoomMeta}
              searchQuery={supportChatSearchQuery}
              initialDraft={supportChatInitialDraft}
              proPlanMonthlyMmk={platformPlans.pro.monthlyPriceMmk}
              proPlanName={platformPlans.pro.name}
              plans={platformPlans}
              onSendMessage={async (text, reply, image) => {
                await sendSupportChatMessage({
                  customerUid: user.uid,
                  customerName: user.displayName || activeShop?.name || 'Shop Owner',
                  customerEmail: user.email || '',
                  senderUser: user,
                  senderRole: 'owner',
                  isPrimaryAdmin: false,
                  text,
                  image,
                  ...(reply || {}),
                });
              }}
            />
          </div>
        </div>,
        document.body
      )
    : null;

  if (restaurants.length === 0 || creatingNewShop) {
    return (
      <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#0B0D11] flex flex-col">
        <main className="flex-1 p-5 sm:p-10">
          <div className="max-w-xl mx-auto mb-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img src="/icon.svg?v=3" alt={t.brand} className="w-8 h-8 rounded-xl shadow-xs" />
              <span className="font-display text-lg font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE]">
                {t.brand}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() => openSupportChat()}
                  className="relative h-8 inline-flex items-center gap-1.5 px-2.5 font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Admin Chat</span>
                  {unreadSupportCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-[#0B0D11] font-mono text-[10px] font-bold tabular-nums">
                      {unreadSupportCount}
                    </span>
                  )}
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAdminMode(true)}
                  className="h-8 inline-flex items-center gap-1.5 px-2.5 font-bold text-[#F5F3EE] dark:text-[#0B0D11] bg-[#141720] dark:bg-amber-400 rounded-lg cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              )}
              <ThemeSelector
                themeMode={themeMode}
                onChangeTheme={onChangeTheme}
                variant="compact"
              />
              <button
                type="button"
                onClick={onSignOut}
                className="px-2.5 py-1.5 font-semibold text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE] cursor-pointer"
              >
                {t.signOut}
              </button>
            </div>
          </div>
          <CreateShopForm
            ownerId={user.uid}
            activeShopId={activeShop?.isActive ? activeShop.id : undefined}
            activeShopIsActive={activeShop?.isActive ?? true}
            activeShopCurrency={activeShop?.currency}
            galleryImages={galleryImages}
            loadingGallery={loadingGallery}
            onGalleryUpdated={handleGalleryUpdated}
            onCancel={restaurants.length > 0 ? () => setCreatingNewShop(false) : undefined}
            onCreated={async (created) => {
              setCreatingNewShop(false);
              await loadShops();
              setSelectedShopId(created.id);
            }}
          />
        </main>
        {supportChatSheet}
      </div>
    );
  }

  const pendingOrdersCount = foodOrders.filter((o) => o.status === 'pending').length;
  const activeOrdersCount = foodOrders.filter(
    (o) =>
      o.status === 'pending' ||
      o.status === 'preparing' ||
      o.status === 'ready' ||
      o.status === 'served'
  ).length;

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    mobileLabel?: string;
    icon: typeof ClipboardList;
    count?: number;
    urgentCount?: number;
  }> = [
    {
      id: 'orders',
      label: 'Orders',
      icon: ClipboardList,
      count: activeOrdersCount,
      urgentCount: pendingOrdersCount,
    },
    { id: 'tables', label: 'Tables', icon: LayoutGrid, count: tables.length },
    { id: 'links', label: 'Links', icon: Link2, count: orderLinks.length },
    { id: 'menu', label: 'Menu', icon: UtensilsCrossed, count: menuItems.length },
    { id: 'expenses', label: 'Expenses', mobileLabel: 'Costs', icon: Wallet, count: expenses.length },
    { id: 'analytics', label: t.tabAnalytics, mobileLabel: 'Stats', icon: BarChart3 },
    { id: 'settings', label: 'Settings', mobileLabel: 'Set', icon: Settings },
  ];

  return (
    <div
      ref={shellRef}
      className="app-shell-viewport overflow-hidden bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex"
    >
      {/* Desktop Sidebar (260px) — Modern Bistro Slate */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white dark:bg-[#13161D] border-r border-[#E5E3DC] dark:border-white/[0.08] shrink-0 h-full">
        <div className="h-16 px-5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg?v=3" alt={t.brand} className="w-8 h-8 rounded-xl shadow-xs" />
            <span className="font-display text-base font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE]">
              {t.brand}
            </span>
          </div>
        </div>

        <div className="p-4 border-b border-[#EFECE6] dark:border-white/[0.06] space-y-2">
          <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
            Active Restaurant
          </label>
          <select
            value={activeShop?.id || ''}
            onChange={(e) => setSelectedShopId(e.target.value)}
            className="w-full min-h-[44px] px-3 py-1.5 leading-[2] text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
          >
            {restaurants.map((shop) => {
              const pausedByPlan = Boolean(
                shop.isActive &&
                  activePlan.maxShops >= 0 &&
                  allowedShopIds !== null &&
                  !allowedShopIds.has(shop.id)
              );
              return (
                <option key={shop.id} value={shop.id} className="bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE]">
                  {shop.name}
                  {pausedByPlan ? ' (Paused · Plan)' : ''}
                </option>
              );
            })}
          </select>
          <button
            type="button"
            onClick={handleStartCreateShop}
            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29] rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>{t.newShopBtn}</span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const hasUrgent = typeof item.urgentCount === 'number' && item.urgentCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-semibold rounded-xl transition-all cursor-pointer ${
                  active
                    ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] shadow-xs'
                    : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-amber-400 dark:text-[#0B0D11]' : ''
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {hasUrgent ? (
                  <span
                    className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                      active
                        ? 'bg-amber-400 dark:bg-[#0B0D11] text-[#0B0D11] dark:text-amber-400'
                        : 'bg-amber-500 text-[#0B0D11]'
                    }`}
                  >
                    {item.urgentCount}
                  </span>
                ) : typeof item.count === 'number' && item.count > 0 ? (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active
                        ? 'text-white/70 dark:text-[#0B0D11]/75'
                        : 'text-[#7C808B] dark:text-[#7A808E]'
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1">
            <span className="text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
              Theme
            </span>
            <ThemeSelector
              themeMode={themeMode}
              onChangeTheme={onChangeTheme}
              variant="compact"
            />
          </div>
          {activeShop && (
            <button
              type="button"
              onClick={() => onPreviewCustomerMenu(activeShop.id, tables[0]?.code, activeTab)}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-400/35 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{t.previewCustomerMenu}</span>
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setAdminMode(true)}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-[#F5F3EE] dark:text-[#0B0D11] bg-[#141720] dark:bg-amber-400 hover:opacity-90 rounded-xl transition-all whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t.adminConsoleBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openUpgradeSheet()}
            className="w-full min-h-[38px] inline-flex items-center justify-between px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#E5E3DC] dark:border-white/[0.08] bg-[#F5F4F0] dark:bg-[#1B1F29] hover:border-amber-500/40 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              {isSubscriptionLoaded && effectivePlanKey === 'pro' && (
                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span className="truncate">{isSubscriptionLoaded ? activePlan.name : 'Loading plan…'}</span>
            </span>
            <span
              className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                isSubscriptionLoaded && effectivePlanKey === 'pro'
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#C8CCD6]'
              }`}
            >
              {isSubscriptionLoaded ? activePlan.badgeText : '…'}
            </span>
          </button>
          {!isAdmin && (
            <button
              type="button"
              onClick={() => openSupportChat()}
              className="w-full min-h-[38px] inline-flex items-center justify-between px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#E5E3DC] dark:border-white/[0.08] bg-[#F5F4F0] dark:bg-[#1B1F29] hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <MessageSquare className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">Admin Support Chat</span>
              </span>
              {unreadSupportCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-[#0B0D11] font-mono text-[10px] font-bold tabular-nums shrink-0">
                  {unreadSupportCount}
                </span>
              )}
            </button>
          )}
          <PWAInstallButton variant="sidebar" showFallbackGuide />
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFECE6] dark:border-white/[0.06]">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                {user.displayName}
              </p>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">{user.email}</p>
            </div>
            <button
              type="button"
              aria-label={t.signOut}
              onClick={onSignOut}
              className="p-2 text-[#7C808B] dark:text-[#9499A6] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29] rounded-lg shrink-0 cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div
        ref={workspaceScrollRef}
        className="flex-1 min-w-0 min-h-0 overflow-y-auto overscroll-contain flex flex-col"
      >
        {/* Compact Frosted Header: Logo + Brand (Left) & Active Shop / Admin Quick Switch (Right) */}
        <header
          ref={headerRef}
          className="sticky top-0 z-10 shrink-0 bg-white/88 dark:bg-[#13161D]/88 backdrop-blur-xl border-b border-[#E5E3DC] dark:border-white/[0.08] px-3.5 sm:px-6 lg:px-8 pt-safe will-change-transform"
        >
          <div className="max-w-[1200px] min-h-14 py-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              <img
                src="/icon.svg?v=3"
                alt={t.brand}
                className="w-8 h-8 rounded-xl shrink-0 shadow-xs"
              />
              <span className="font-display text-base font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                {t.brand}
              </span>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              {activeShop && (
                <p className="text-xs sm:text-[13px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] leading-[2] truncate max-w-[140px] sm:max-w-[240px] text-right">
                  {activeShop.name}
                </p>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAdminMode(true)}
                  className="lg:hidden h-8 inline-flex items-center gap-1 px-2.5 text-[11px] font-bold text-[#F5F3EE] dark:text-[#0B0D11] bg-[#141720] dark:bg-amber-400 rounded-lg shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col px-3.5 pt-3 pb-[calc(4.0625rem+max(0.5rem,env(safe-area-inset-bottom)))] sm:px-6 sm:pt-4 sm:pb-[calc(4.3125rem+max(0.5rem,env(safe-area-inset-bottom)))] lg:px-8 lg:pt-6 lg:pb-8 max-w-[1200px] w-full">
          {isActiveShopPausedByPlan && activeShop && (
            <div className="mb-3 rounded-2xl bg-amber-500/12 border border-amber-500/35 px-3.5 py-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                  {activeShop.name} is temporarily paused (Free Plan limit)
                </p>
                <p className="text-[11px] sm:text-xs text-amber-800/90 dark:text-amber-200/80 leading-relaxed">
                  Your data is safely preserved. Only {activePlan.maxShops} active restaurant{' '}
                  {activePlan.maxShops === 1 ? 'stays' : 'stay'} open on {activePlan.name}. Renew{' '}
                  {platformPlans.pro.name} or pause another shop in Settings to resume guest QR ordering.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openUpgradeSheet(
                    `${activeShop.name} is temporarily paused because ${activePlan.name} allows up to ${activePlan.maxShops} active shop(s). Renew ${platformPlans.pro.name} to reactivate all branches.`
                  )
                }
                className="h-9 px-3.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                Renew Pro Plan
              </button>
            </div>
          )}

          {/* Persistent Live Alert Strip (New Orders + Active Service Calls) */}
          {activeShop &&
            (activeServiceRequests.length > 0 ||
              freshOrderAlert !== null ||
              (pendingOrdersCount > 0 && activeTab !== 'orders')) && (
              <section aria-label={t.liveAlertsTitle} className="mb-2.5 space-y-1.5 w-full min-w-0">
                {(freshOrderAlert !== null || (pendingOrdersCount > 0 && activeTab !== 'orders')) && (() => {
                  const orderBannerRinging =
                    soundEnabled && repeatAlertEnabled && ringingOrderIds.length > 0;
                  return (
                    <div
                      className={`w-full overflow-hidden bg-[#141720] dark:bg-[#1B1F29] text-[#F5F3EE] rounded-xl px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                        orderBannerRinging
                          ? 'border border-amber-400 shadow-[0_0_0_1px_rgba(251,191,36,0.35)]'
                          : 'border border-transparent dark:border-amber-400/25 shadow-[0_4px_14px_rgba(20,23,32,0.12)] dark:shadow-none'
                      }`}
                    >
                      <div className="flex-1 flex items-center gap-2 min-w-0">
                        <div className="relative w-7 h-7 rounded-lg bg-amber-500 text-[#0B0D11] flex items-center justify-center shrink-0">
                          <ShoppingBag className={`w-3.5 h-3.5 ${orderBannerRinging ? 'animate-pulse' : ''}`} />
                          {orderBannerRinging && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 animate-ping"
                            />
                          )}
                        </div>
                        <p className="text-xs sm:text-[13px] font-bold leading-normal truncate">
                          {freshOrderAlert
                            ? `New Order · ${freshOrderAlert.orderNumber} (${freshOrderAlert.tableCode})${
                                pendingOrdersCount > 1 ? ` · ${pendingOrdersCount}` : ''
                              }`
                            : `${pendingOrdersCount} ${t.newOrderAlert}`}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {activeTab !== 'orders' && (
                          <button
                            type="button"
                            onClick={() => {
                              setFreshOrderAlert(null);
                              setRingingOrderIds([]);
                              setActiveTab('orders');
                            }}
                            className="h-7 px-2.5 text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {t.viewOrdersBtn}
                          </button>
                        )}
                        {freshOrderAlert && (
                          <button
                            type="button"
                            aria-label={t.close}
                            onClick={() => {
                              setFreshOrderAlert(null);
                              setRingingOrderIds([]);
                            }}
                            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {activeServiceRequests.length > 0 && (
                  <div className="w-full bg-white dark:bg-[#13161D] border border-amber-500/40 dark:border-amber-400/35 rounded-xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
                    {activeServiceRequests.map((req) => {
                      const isAck = req.status === 'acknowledged';
                      const isBusy = updatingCallId === req.id;
                      const isCallRinging =
                        soundEnabled && repeatAlertEnabled && ringingCallIds.includes(req.id);
                      return (
                        <div
                          key={req.id}
                          className={`px-3 py-2.5 sm:px-3.5 flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 ${
                            isCallRinging ? 'bg-amber-500/[0.05] dark:bg-amber-400/[0.06]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <div
                                className={`relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                  isAck
                                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
                                    : 'bg-amber-500 text-[#0B0D11]'
                                }`}
                              >
                                {isAck ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <Bell className={`w-3.5 h-3.5 ${isCallRinging ? 'animate-pulse' : ''}`} />
                                )}
                                {isCallRinging && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 animate-ping"
                                  />
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] tabular-nums shrink-0 leading-none">
                                    {req.tableCode}
                                  </span>
                                  <span className="text-xs sm:text-[13px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-normal truncate">
                                    {getServiceTypeLabel(req.serviceType)}
                                  </span>
                                </div>
                                {req.note && (
                                  <p className="text-[11px] text-[#646873] dark:text-[#C8CCD6] mt-0.5 leading-snug break-words [overflow-wrap:anywhere]">
                                    {req.note}
                                  </p>
                                )}
                              </div>
                            </div>

                            <span className="text-[11px] font-mono text-[#7C808B] dark:text-[#9499A6] tabular-nums whitespace-nowrap shrink-0 sm:mr-1">
                              {formatRelativeTime(req)}
                            </span>
                          </div>

                          <div
                            className={`shrink-0 ${
                              req.status === 'pending'
                                ? 'grid grid-cols-2 gap-1.5 sm:flex sm:items-center'
                                : 'flex sm:items-center'
                            }`}
                          >
                            {req.status === 'pending' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateServiceCall(req.id, 'acknowledged')}
                                className="h-8 sm:h-7 px-3 sm:px-2.5 text-xs sm:text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                {t.onTheWayBtn}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateServiceCall(req.id, 'completed')}
                              className={`h-8 sm:h-7 inline-flex items-center justify-center gap-1 px-3 sm:px-2.5 text-xs sm:text-[11px] font-bold text-[#F5F3EE] dark:text-[#0B0D11] bg-[#141720] dark:bg-amber-400 hover:opacity-90 rounded-lg transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap ${
                                req.status !== 'pending' ? 'w-full sm:w-auto' : ''
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                              <span>{t.doneBtn}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

          {activeShop && activeTab === 'orders' && (
            <OwnerOrdersPanel
              restaurant={activeShop}
              orders={foodOrders}
              archiveMarkers={historyArchiveMarkers}
            />
          )}

          {activeShop && activeTab === 'menu' && (
            <OwnerMenuPanel
              restaurant={activeShop}
              ownerId={user.uid}
              items={menuItems}
              galleryImages={galleryImages}
              loadingGallery={loadingGallery}
              onGalleryUpdated={handleGalleryUpdated}
              onSampleHidden={handleSampleHidden}
              onRefresh={loadShopSubdata}
              activePlan={activePlan}
              onOpenUpgrade={openUpgradeSheet}
            />
          )}

          {activeShop && activeTab === 'expenses' && (
            <OwnerExpensesPanel
              restaurant={activeShop}
              ownerId={user.uid}
              expenses={expenses}
              loading={loadingExpenses}
              onRefresh={loadShopSubdata}
            />
          )}

          {activeShopWithChannels && activeTab === 'tables' && (
            <OwnerTablesQrPanel
              restaurant={activeShopWithChannels}
              ownerId={user.uid}
              tables={tables}
              orders={foodOrders}
              onRefresh={loadShopSubdata}
              onTakeTableOrder={(tableCode) =>
                onPreviewCustomerMenu(activeShopWithChannels.id, tableCode, 'tables')
              }
              activePlan={activePlan}
              onOpenUpgrade={openUpgradeSheet}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {activeShopWithChannels && activeTab === 'links' && (
            <OwnerOrderLinksPanel
              restaurant={activeShopWithChannels}
              ownerId={user.uid}
              orderLinks={orderLinks}
              orders={foodOrders}
              loading={loadingOrderLinks}
              onRefresh={loadShopSubdata}
              onPreviewOnlineOrder={(linkId) =>
                onPreviewCustomerMenu(activeShopWithChannels.id, undefined, 'links', linkId)
              }
              activePlan={activePlan}
              onOpenUpgrade={openUpgradeSheet}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {activeShop && activeTab === 'analytics' && (
            <OwnerAnalyticsPanel
              restaurant={activeShop}
              orders={foodOrders}
              serviceRequests={serviceRequests}
              menuItems={menuItems}
              tables={tables}
              expenses={expenses}
              onOpenExpenses={() => setActiveTab('expenses')}
              effectivePlanKey={effectivePlanKey}
              allowFullAnalytics={activePlan.features.allowFullAnalytics}
              proPlanName={platformPlans.pro.name}
              onOpenUpgrade={openUpgradeSheet}
            />
          )}

          {activeShopWithChannels && activeTab === 'settings' && (
            <OwnerSettingsPanel
              user={user}
              activeShop={activeShopWithChannels}
              restaurants={restaurants}
              menuCount={menuItems.length}
              tableCount={tables.length}
              orderLinkCount={orderLinks.length}
              galleryImages={galleryImages}
              loadingGallery={loadingGallery}
              onGalleryUpdated={handleGalleryUpdated}
              onSampleHidden={handleSampleHidden}
              themeMode={themeMode}
              onChangeTheme={onChangeTheme}
              onSelectShop={(shopId) => setSelectedShopId(shopId)}
              onCreateNewShop={handleStartCreateShop}
              onShopUpdated={loadShops}
              onOrderingChannelsChange={(channels) => {
                setChannelFlagsByShop((prev) => ({
                  ...prev,
                  [activeShopWithChannels.id]: {
                    qrOrderingEnabled: channels.qrOrderingEnabled,
                    linkOrderingEnabled: channels.linkOrderingEnabled,
                  },
                }));
              }}
              onShopDeleted={handleShopDeleted}
              onPreviewMenu={() =>
                onPreviewCustomerMenu(activeShop.id, tables[0]?.code, 'settings')
              }
              onMenuDesignChange={(designId) => {
                setMenuDesignByShop((prev) => ({
                  ...prev,
                  [activeShopWithChannels.id]: designId,
                }));
              }}
              onMenuDefaultThemeChange={(defaultTheme) => {
                setMenuThemeByShop((prev) => ({
                  ...prev,
                  [activeShopWithChannels.id]: defaultTheme,
                }));
                cacheMenuDefaultTheme(activeShopWithChannels.id, defaultTheme);
                clearMenuThemeOverride(activeShopWithChannels.id);
              }}
              onPreviewMenuDesign={(designId) =>
                onPreviewCustomerMenu(activeShop.id, tables[0]?.code, 'settings', undefined, designId)
              }
              onSignOut={onSignOut}
              activePlan={activePlan}
              effectivePlanKey={effectivePlanKey}
              userSubscription={userSubscription}
              isPlanExpired={isPlanExpired}
              isShopPausedByPlan={isActiveShopPausedByPlan}
              allowedShopIds={allowedShopIds}
              isAdmin={isAdmin}
              onOpenAdminConsole={() => setAdminMode(true)}
              onOpenUpgrade={openUpgradeSheet}
              onOpenSupportChat={isAdmin ? undefined : openSupportChat}
              unreadSupportCount={isAdmin ? 0 : unreadSupportCount}
              policyAgreement={effectivePolicyAgreement}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              repeatAlertEnabled={repeatAlertEnabled}
              onToggleRepeatAlert={handleToggleRepeatAlert}
              systemNotiEnabled={systemNotiEnabled}
              notificationPermission={notificationPermission}
              onToggleSystemNoti={() => void handleToggleSystemNoti()}
            />
          )}
        </main>

        <PlanComparisonSheet
          open={plansModalOpen}
          onClose={() => {
            setPlansModalOpen(false);
            setPlansLimitReason(null);
          }}
          plans={platformPlans}
          effectivePlanKey={effectivePlanKey}
          subscription={userSubscription}
          limitReason={plansLimitReason}
          onOpenSupportChat={isAdmin ? undefined : openSupportChat}
        />

        {supportChatSheet}

        {/* Clean Compact Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Owner navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#13161D]/95 backdrop-blur-xl border-t border-[#E5E3DC] dark:border-white/[0.08] pb-safe"
        >
          <div className="min-h-[52px] grid grid-cols-7">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const hasUrgent =
                item.id === 'orders' && typeof item.urgentCount === 'number' && item.urgentCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-0.5 text-[10px] sm:text-[11px] transition-colors cursor-pointer ${
                    active
                      ? 'text-amber-600 dark:text-amber-400 font-semibold'
                      : 'text-[#7C808B] dark:text-[#9499A6] font-medium hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                  }`}
                >
                  {active && (
                    <span className="absolute top-0 inset-x-2.5 sm:inset-x-5 h-0.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                  )}
                  <div className="relative flex items-center justify-center w-7 h-6">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.25 : 1.85} />
                    {hasUrgent && (
                      <span className="absolute -top-1 -right-2 font-mono text-[9px] font-bold bg-amber-500 text-[#0B0D11] ring-2 ring-white dark:ring-[#13161D] rounded-full min-w-[16px] h-[16px] px-1 flex items-center justify-center tabular-nums">
                        {item.urgentCount}
                      </span>
                    )}
                  </div>
                  <span className="truncate max-w-full leading-tight">
                    {item.mobileLabel ? (
                      <>
                        <span className="sm:hidden">{item.mobileLabel}</span>
                        <span className="hidden sm:inline">{item.label}</span>
                      </>
                    ) : (
                      item.label
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
