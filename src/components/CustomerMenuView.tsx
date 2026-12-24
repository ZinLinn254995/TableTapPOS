import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Bell,
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  Clock,
  Crown,
  Droplets,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
  Minus,
  PauseCircle,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
  XCircle,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  encodeDeliveryNote,
  extractLocationFromAddress,
  formatCurrency,
  GENERATED_ASSETS,
  getAllowedMenuItemIdsByPlan,
  getAllowedTableIdsByPlan,
  getEffectiveItemPrice,
  getItemDiscountPercent,
  getOrderDiscountSummary,
  hasValidPromoPrice,
  canUseMenuDesign,
  isLinkOrderingEnabled,
  isOnlineDeliveryOrder,
  isOrderLinkExpired,
  isQrOrderingEnabled,
  MENU_DESIGNS,
  normalizeMenuDesignId,
  type CartEntry,
  type DiningTable,
  type MenuDefaultTheme,
  type MenuDesignId,
  type MenuItem,
  type Order,
  type OrderLink,
  type OrderStatus,
  type PlanKey,
  type Restaurant,
  type ServiceType,
  type ThemeMode,
} from '../types';
import { getServiceTypeLabel, getStatusLabel, t } from '../i18n';
import {
  getInitialLandingLang,
  LANDING_LANGUAGES,
  POLICY_BUNDLES,
  type LandingLang,
} from '../landingI18n';
import {
  clearCustomerHistoryBatch,
  createServiceRequest,
  deleteCustomerHistoryOrder,
  fetchOwnerEffectivePlan,
  fetchPublicMenuItems,
  fetchPublicTables,
  getCachedShopBundle,
  getPublicOrderLink,
  getRestaurantById,
  isServiceCallOrder,
  orderToServiceRequest,
  placeGuestOrder,
  sanitizeCode,
  saveRestaurantMenuDesign,
  saveRestaurantMenuTheme,
  subscribeToCustomerHistory,
  subscribeToRestaurant,
  subscribeToRestaurantMenuDesign,
  subscribeToRestaurantMenuTheme,
  subscribeToRestaurantOrderingChannels,
} from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';
import { CustomSelect } from './CustomSelect';
import { ThemeSelector } from './ThemeSelector';
import type { DashboardTab } from './OwnerDashboardView';
import { buildTableMenuUrl, copyTextToClipboard } from '../utils/menuLink';
import { cacheMenuDefaultTheme } from '../hooks/useTheme';

interface CustomerMenuViewProps {
  restaurantId: string;
  initialTableCode?: string;
  onlineLinkId?: string;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onMenuDefaultThemeResolved?: (
    shopId: string,
    defaultTheme: MenuDefaultTheme,
    resetOverride?: boolean
  ) => void;
  fromOwnerApp?: boolean;
  currentUserUid?: string | null;
  initialPreviewDesign?: MenuDesignId;
  onOpenUpgrade?: (reason?: string) => void;
  onReturnToDashboard?: (targetTab?: DashboardTab) => void;
}

const STATUS_STEPS: OrderStatus[] = ['pending', 'preparing', 'ready', 'served', 'paid'];

function getCompactStepLabel(status: OrderStatus, isDelivery = false): string {
  if (isDelivery) {
    const deliveryMap: Record<OrderStatus, string> = {
      pending: 'Placed',
      preparing: 'Cook',
      ready: 'Ready',
      served: 'Way',
      paid: 'Done',
      cancelled: 'Void',
    };
    return deliveryMap[status];
  }
  const map: Record<OrderStatus, string> = {
    pending: 'Sent',
    preparing: 'Cook',
    ready: 'Ready',
    served: 'Served',
    paid: 'Paid',
    cancelled: 'Void',
  };
  return map[status];
}

function getOrderStatusDisplayLabel(status: OrderStatus, isDelivery = false): string {
  if (isDelivery) {
    const deliveryMap: Record<OrderStatus, string> = {
      pending: 'Order Placed',
      preparing: 'Cooking',
      ready: 'Ready for Rider',
      served: 'Out for Delivery',
      paid: 'Delivered',
      cancelled: 'Cancelled',
    };
    return deliveryMap[status];
  }
  return getStatusLabel(status);
}

function getStatusAccent(status: OrderStatus) {
  if (status === 'pending') {
    return {
      text: 'text-amber-700 dark:text-amber-400',
      bar: 'bg-amber-500',
      iconBg: 'bg-amber-500 text-[#0B0D11]',
    };
  }
  if (status === 'preparing') {
    return {
      text: 'text-sky-700 dark:text-sky-400',
      bar: 'bg-sky-500',
      iconBg: 'bg-sky-600 text-white',
    };
  }
  if (status === 'ready') {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      bar: 'bg-emerald-500',
      iconBg: 'bg-emerald-600 text-white',
    };
  }
  if (status === 'served') {
    return {
      text: 'text-indigo-700 dark:text-indigo-400',
      bar: 'bg-indigo-500',
      iconBg: 'bg-indigo-600 text-white',
    };
  }
  if (status === 'paid') {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      bar: 'bg-emerald-500',
      iconBg: 'bg-emerald-600 text-white',
    };
  }
  return {
    text: 'text-rose-600 dark:text-rose-400',
    bar: 'bg-rose-500',
    iconBg: 'bg-rose-600 text-white',
  };
}

function formatOrderClockTime(order: Order): string {
  if (!order.createdAt || typeof order.createdAt.toDate !== 'function') return '';
  return order.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function CustomerMenuView({
  restaurantId,
  initialTableCode,
  onlineLinkId,
  themeMode,
  onChangeTheme,
  onMenuDefaultThemeResolved,
  fromOwnerApp = false,
  currentUserUid = null,
  initialPreviewDesign,
  onOpenUpgrade,
  onReturnToDashboard,
}: CustomerMenuViewProps) {
  const canGoBackToOwner = Boolean(fromOwnerApp && onReturnToDashboard);
  const isOnlineMode = Boolean(onlineLinkId);

  const initialBundle = useMemo(() => getCachedShopBundle(restaurantId), [restaurantId]);
  const hasInitialBundle = Boolean(
    initialBundle.restaurant &&
      (!initialBundle.restaurant.isActive ||
        (initialBundle.menuItems !== null && initialBundle.tables !== null))
  );

  const [restaurant, setRestaurant] = useState<Restaurant | null>(initialBundle.restaurant);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialBundle.menuItems ?? []);
  const [tables, setTables] = useState<DiningTable[]>(initialBundle.tables ?? []);
  const [loading, setLoading] = useState(!hasInitialBundle);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pausedByRules, setPausedByRules] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [selectedTable, setSelectedTable] = useState<string>(() => {
    if (initialTableCode) return sanitizeCode(initialTableCode, 'T-01');
    if (initialBundle.tables && initialBundle.tables.length > 0) {
      return initialBundle.tables[0].code;
    }
    if (initialBundle.restaurant && !initialBundle.restaurant.isActive) {
      return 'COUNTER';
    }
    return '';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [activeDish, setActiveDish] = useState<MenuItem | null>(null);
  const [dishNote, setDishNote] = useState('');
  const dishNoteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [dishQty, setDishQty] = useState(1);

  const [cartOpen, setCartOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const guestNameTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [orderNote, setOrderNote] = useState('');
  const orderNoteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [onlineLink, setOnlineLink] = useState<OrderLink | null>(null);
  const [onlineLinkLoaded, setOnlineLinkLoaded] = useState(!onlineLinkId);
  const [onlineLinkNowMs, setOnlineLinkNowMs] = useState(() => Date.now());
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const deliveryAddressTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [customerTab, setCustomerTab] = useState<'menu' | 'orders'>('menu');

  // Separate Table-Scoped Customer History (live through paid; strictly read-only for guests; owner can clear for new guests without affecting Owner History)
  const [allCustomerHistory, setAllCustomerHistory] = useState<Order[]>([]);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  // Owner-only Customer History clear/delete state
  const [confirmClearTableHistory, setConfirmClearTableHistory] = useState(false);
  const [clearingTableHistory, setClearingTableHistory] = useState(false);
  const [confirmDeleteHistoryId, setConfirmDeleteHistoryId] = useState<string | null>(null);
  const [deletingHistoryId, setDeletingHistoryId] = useState<string | null>(null);

  // Table Service Call state
  const [serviceSheetOpen, setServiceSheetOpen] = useState(false);
  const [selectedServiceType, setSelectedServiceType] = useState<ServiceType>('call_staff');
  const [serviceNote, setServiceNote] = useState('');
  const serviceNoteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [sendingService, setSendingService] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [lastServiceSentAt, setLastServiceSentAt] = useState(0);
  const [cooldownNow, setCooldownNow] = useState(() => Date.now());
  const [planFeatures, setPlanFeatures] = useState<{
    loaded: boolean;
    planKey: PlanKey;
    isLifetimePro: boolean;
    allowLiveServiceCalls: boolean;
    hidePoweredByBadge: boolean;
    maxTablesPerShop: number;
    maxMenuItemsPerShop: number;
    isShopAllowedByPlan: boolean;
  }>({
    loaded: false,
    planKey: 'free',
    isLifetimePro: false,
    allowLiveServiceCalls: true,
    hidePoweredByBadge: false,
    maxTablesPerShop: -1,
    maxMenuItemsPerShop: -1,
    isShopAllowedByPlan: true,
  });
  const [savedMenuDesign, setSavedMenuDesign] = useState<MenuDesignId>(() =>
    normalizeMenuDesignId(initialBundle.restaurant?.menuDesign)
  );
  const [previewDesign, setPreviewDesign] = useState<MenuDesignId | null>(
    () => initialPreviewDesign ?? null
  );
  const [applyingDesign, setApplyingDesign] = useState(false);
  const [designSaveNotice, setDesignSaveNotice] = useState<'saved' | 'error' | null>(null);
  const [savedMenuDefaultTheme, setSavedMenuDefaultTheme] = useState<MenuDefaultTheme>('light');
  const [savingDefaultTheme, setSavingDefaultTheme] = useState(false);
  const [guestLegalDoc, setGuestLegalDoc] = useState<'terms' | 'privacy' | null>(null);
  const [guestLegalLang, setGuestLegalLang] = useState<LandingLang>(() => getInitialLandingLang());

  const isOwnerSession = Boolean(
    fromOwnerApp && currentUserUid && restaurant && restaurant.ownerId === currentUserUid
  );
  const isProPlanShop = planFeatures.planKey === 'pro';
  const isLifetimeProShop = planFeatures.isLifetimePro;
  const appliedMenuDesign: MenuDesignId = canUseMenuDesign(
    savedMenuDesign,
    isProPlanShop,
    isLifetimeProShop
  )
    ? savedMenuDesign
    : 'classic';
  const activeMenuDesign: MenuDesignId =
    isOwnerSession && previewDesign ? previewDesign : appliedMenuDesign;
  const [copiedMenuLink, setCopiedMenuLink] = useState(false);
  const copyLinkTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyLinkTimerRef.current !== null) {
        window.clearTimeout(copyLinkTimerRef.current);
      }
    };
  }, []);

  const headerRef = useRef<HTMLElement | null>(null);
  const searchStickyRef = useRef<HTMLElement | null>(null);
  const [isSearchPinned, setIsSearchPinned] = useState(false);

  useEffect(() => {
    const headerEl = headerRef.current;
    if (!headerEl) return;

    const syncHeaderPush = () => {
      const searchEl = searchStickyRef.current;
      if (!searchEl || customerTab !== 'menu' || !restaurant?.isActive) {
        headerEl.style.transform = '';
        headerEl.style.pointerEvents = '';
        setIsSearchPinned((prev) => (prev ? false : prev));
        return;
      }

      const headerHeight = headerEl.offsetHeight || 56;
      const stickTop = parseFloat(window.getComputedStyle(searchEl).top) || 0;
      const barTop = searchEl.getBoundingClientRect().top;
      const pushRange = Math.max(1, headerHeight - stickTop);
      const progress = Math.min(1, Math.max(0, (headerHeight - barTop) / pushRange));
      const translateY = -progress * headerHeight;

      headerEl.style.transform = translateY < -0.5 ? `translate3d(0, ${translateY}px, 0)` : '';
      headerEl.style.pointerEvents = progress >= 0.98 ? 'none' : '';

      const pinned = barTop <= stickTop + 1;
      setIsSearchPinned((prev) => (prev !== pinned ? pinned : prev));
    };

    syncHeaderPush();
    window.addEventListener('scroll', syncHeaderPush, { passive: true });
    window.addEventListener('resize', syncHeaderPush, { passive: true });
    return () => {
      window.removeEventListener('scroll', syncHeaderPush);
      window.removeEventListener('resize', syncHeaderPush);
    };
  }, [customerTab, restaurant?.isActive, searchQuery, selectedCategory, menuItems.length]);

  useEffect(() => {
    setAllCustomerHistory([]);
    setReceiptOrderId(null);
    setReceiptOpen(false);
    setServiceSheetOpen(false);
    setCustomerTab('menu');
    setConfirmClearTableHistory(false);
    setConfirmDeleteHistoryId(null);
    setPreviewDesign(initialPreviewDesign ?? null);
    setDesignSaveNotice(null);
  }, [restaurantId, fromOwnerApp, initialPreviewDesign]);

  useEffect(() => {
    setConfirmClearTableHistory(false);
    setConfirmDeleteHistoryId(null);
    setCopiedMenuLink(false);
  }, [selectedTable, customerTab]);

  useEffect(() => {
    const el = serviceNoteTextareaRef.current;
    if (!el) return;
    const minHeight = 44;
    const maxHeight = 148;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [serviceNote, serviceSheetOpen]);

  useEffect(() => {
    const el = dishNoteTextareaRef.current;
    if (!el) return;
    const minHeight = 48;
    const maxHeight = 148;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [dishNote, activeDish]);

  useEffect(() => {
    const minHeight = 42;
    const maxHeight = 128;
    [
      guestNameTextareaRef.current,
      deliveryAddressTextareaRef.current,
      orderNoteTextareaRef.current,
    ].forEach((el) => {
      if (!el) return;
      el.style.height = 'auto';
      const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
    });
  }, [guestName, deliveryAddress, orderNote, cartOpen]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const cached = getCachedShopBundle(restaurantId);
      const hasCompleteCache = Boolean(
        cached.restaurant &&
          (!cached.restaurant.isActive || (cached.menuItems !== null && cached.tables !== null))
      );

      if (hasCompleteCache) {
        setRestaurant(cached.restaurant);
        setMenuItems(cached.menuItems ?? []);
        setTables(cached.tables ?? []);
        if (!initialTableCode) {
          if (cached.tables && cached.tables.length > 0) {
            setSelectedTable((prev) => prev || cached.tables![0].code);
          } else if (cached.restaurant && !cached.restaurant.isActive) {
            setSelectedTable((prev) => prev || 'COUNTER');
          }
        }
        setLoading(false);
        if (refreshNonce === 0 && cached.isFresh) {
          return;
        }
      } else {
        setLoading(true);
      }

      setErrorMsg(null);
      setPausedByRules(false);
      try {
        const shop = await getRestaurantById(restaurantId);
        if (cancelled) return;
        if (!shop) {
          setRestaurant(null);
          setLoading(false);
          return;
        }
        setRestaurant(shop);

        if (!shop.isActive) {
          setMenuItems([]);
          setTables([]);
          if (!initialTableCode) {
            setSelectedTable('COUNTER');
          }
          return;
        }

        const [items, shopTables, linkDoc] = await Promise.all([
          fetchPublicMenuItems(restaurantId),
          fetchPublicTables(restaurantId),
          onlineLinkId ? getPublicOrderLink(restaurantId, onlineLinkId).catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setMenuItems(items);
        setTables(shopTables);
        if (onlineLinkId) {
          setOnlineLink(linkDoc);
          setOnlineLinkLoaded(true);
          setOnlineLinkNowMs(Date.now());
          if (linkDoc?.code) {
            setSelectedTable(linkDoc.code);
          }
        } else {
          setOnlineLink(null);
          setOnlineLinkLoaded(true);
        }

        if (!onlineLinkId && !initialTableCode && shopTables.length > 0) {
          setSelectedTable((prev) => prev || shopTables[0].code);
        } else if (!onlineLinkId && !initialTableCode) {
          setSelectedTable((prev) => prev || 'COUNTER');
        }
      } catch (err) {
        if (!cancelled && !hasCompleteCache) {
          const raw = err instanceof Error ? err.message : '';
          if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
            setPausedByRules(true);
          } else {
            setErrorMsg('Unable to load menu right now. Please check your connection and try again.');
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [restaurantId, initialTableCode, onlineLinkId, refreshNonce]);

  useEffect(() => {
    if (!onlineLinkId) return;
    let cancelled = false;
    setOnlineLinkLoaded(false);
    void getPublicOrderLink(restaurantId, onlineLinkId)
      .then((linkDoc) => {
        if (cancelled) return;
        setOnlineLink(linkDoc);
        setOnlineLinkNowMs(Date.now());
        if (linkDoc?.code) {
          setSelectedTable(linkDoc.code);
        }
      })
      .catch(() => {
        if (!cancelled) setOnlineLink(null);
      })
      .finally(() => {
        if (!cancelled) setOnlineLinkLoaded(true);
      });
    const ticker = window.setInterval(() => setOnlineLinkNowMs(Date.now()), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(ticker);
    };
  }, [restaurantId, onlineLinkId, refreshNonce]);

  const restaurantOwnerId = restaurant?.ownerId ?? null;
  useEffect(() => {
    if (!restaurantOwnerId) return;
    let active = true;
    void fetchOwnerEffectivePlan(restaurantOwnerId, undefined, restaurantId)
      .then(({ plan, planKey, isLifetimePro, isShopAllowedByPlan }) => {
        if (active) {
          setPlanFeatures({
            loaded: true,
            planKey,
            isLifetimePro,
            allowLiveServiceCalls: plan.features.allowLiveServiceCalls,
            hidePoweredByBadge: plan.features.hidePoweredByBadge,
            maxTablesPerShop: plan.maxTablesPerShop,
            maxMenuItemsPerShop: plan.maxMenuItemsPerShop,
            isShopAllowedByPlan,
          });
        }
      })
      .catch(() => {
        // Keep defaults
      });
    return () => {
      active = false;
    };
  }, [restaurantOwnerId, restaurantId]);

  useEffect(() => {
    const unsub = subscribeToRestaurantMenuDesign(
      restaurantId,
      (designId) => {
        setSavedMenuDesign(designId);
      },
      () => {
        // Keep default classic when rules block inactive reads
      }
    );
    return unsub;
  }, [restaurantId]);

  useEffect(() => {
    const unsub = subscribeToRestaurantMenuTheme(
      restaurantId,
      (defaultTheme) => {
        setSavedMenuDefaultTheme(defaultTheme);
        cacheMenuDefaultTheme(restaurantId, defaultTheme);
        onMenuDefaultThemeResolved?.(restaurantId, defaultTheme, false);
      },
      () => {
        // Keep default light when rules block inactive reads
      }
    );
    return unsub;
  }, [restaurantId, onMenuDefaultThemeResolved]);

  async function handleSaveDefaultMenuTheme(nextTheme: MenuDefaultTheme) {
    if (!isOwnerSession || !restaurant || savingDefaultTheme || nextTheme === savedMenuDefaultTheme) {
      return;
    }
    const prev = savedMenuDefaultTheme;
    setSavedMenuDefaultTheme(nextTheme);
    setSavingDefaultTheme(true);
    cacheMenuDefaultTheme(restaurant.id, nextTheme);
    onMenuDefaultThemeResolved?.(restaurant.id, nextTheme, true);
    try {
      await saveRestaurantMenuTheme(restaurant.id, restaurant.ownerId, nextTheme);
      setDesignSaveNotice('saved');
      window.setTimeout(() => setDesignSaveNotice(null), 2200);
    } catch {
      setSavedMenuDefaultTheme(prev);
      cacheMenuDefaultTheme(restaurant.id, prev);
      onMenuDefaultThemeResolved?.(restaurant.id, prev, false);
      setDesignSaveNotice('error');
    } finally {
      setSavingDefaultTheme(false);
    }
  }

  function handleUnifiedMenuThemeChange(nextMode: ThemeMode) {
    if (isOwnerSession && restaurant) {
      void handleSaveDefaultMenuTheme(nextMode);
    }
    onChangeTheme(nextMode);
  }

  async function handleApplyActiveDesign() {
    const targetDesign = activeMenuDesign;
    const canApplyTarget = canUseMenuDesign(targetDesign, isProPlanShop, isLifetimeProShop);
    if (!isOwnerSession || !restaurant || !canApplyTarget || applyingDesign) return;
    if (targetDesign === savedMenuDesign) return;
    setApplyingDesign(true);
    setDesignSaveNotice(null);
    try {
      await saveRestaurantMenuDesign(restaurant.id, restaurant.ownerId, targetDesign);
      setSavedMenuDesign(targetDesign);
      setDesignSaveNotice('saved');
      window.setTimeout(() => setDesignSaveNotice(null), 2200);
    } catch {
      setDesignSaveNotice('error');
    } finally {
      setApplyingDesign(false);
    }
  }

  // Live restaurant open/paused status sync
  useEffect(() => {
    const unsub = subscribeToRestaurant(
      restaurantId,
      (liveShop) => {
        if (!liveShop) return;
        setPausedByRules(false);
        setRestaurant((prev) => {
          const prevChannelEnabled = prev
            ? isOnlineMode
              ? isLinkOrderingEnabled(prev)
              : isQrOrderingEnabled(prev)
            : true;
          const nextChannelEnabled = isOnlineMode
            ? isLinkOrderingEnabled(liveShop)
            : isQrOrderingEnabled(liveShop);
          const wasInactive = prev ? !prev.isActive : false;
          if (!nextChannelEnabled) {
            setCartOpen(false);
            setServiceSheetOpen(false);
            setActiveDish(null);
          } else if (wasInactive && liveShop.isActive) {
            void Promise.all([
              fetchPublicMenuItems(restaurantId),
              fetchPublicTables(restaurantId),
              onlineLinkId
                ? getPublicOrderLink(restaurantId, onlineLinkId).catch(() => null)
                : Promise.resolve(null),
            ])
              .then(([items, shopTables, linkDoc]) => {
                setMenuItems(items);
                setTables(shopTables);
                if (onlineLinkId) {
                  setOnlineLink(linkDoc);
                  setOnlineLinkLoaded(true);
                  setOnlineLinkNowMs(Date.now());
                  if (linkDoc?.code) setSelectedTable(linkDoc.code);
                } else if (!initialTableCode && shopTables.length > 0) {
                  setSelectedTable((curr) => (curr && curr !== 'COUNTER' ? curr : shopTables[0].code));
                }
              })
              .catch(() => {
                // Ignore transient error
              });
          } else if (!prevChannelEnabled && nextChannelEnabled && onlineLinkId) {
            void getPublicOrderLink(restaurantId, onlineLinkId)
              .then((linkDoc) => {
                setOnlineLink(linkDoc);
                setOnlineLinkLoaded(true);
                setOnlineLinkNowMs(Date.now());
                if (linkDoc?.code) setSelectedTable(linkDoc.code);
              })
              .catch(() => {
                // Ignore transient error
              });
          }
          return liveShop;
        });
      },
      () => {
        // Ignore snapshot errors when rules block inactive reads
      }
    );
    return unsub;
  }, [restaurantId, initialTableCode, isOnlineMode, onlineLinkId]);

  const isShopActive = Boolean(restaurant?.isActive);
  const [channelFlags, setChannelFlags] = useState<{
    qrOrderingEnabled: boolean;
    linkOrderingEnabled: boolean;
  }>({ qrOrderingEnabled: true, linkOrderingEnabled: true });

  useEffect(() => {
    if (!isShopActive) return;
    const unsub = subscribeToRestaurantOrderingChannels(
      restaurantId,
      (channels) => {
        setChannelFlags(channels);
        const enabledForMode = isOnlineMode
          ? channels.linkOrderingEnabled
          : channels.qrOrderingEnabled;
        if (!enabledForMode) {
          setCartOpen(false);
          setServiceSheetOpen(false);
          setActiveDish(null);
        }
      },
      () => {
        // Ignore transient read errors if shop pauses
      }
    );
    return unsub;
  }, [restaurantId, isShopActive, isOnlineMode]);

  const isQrChannelEnabled = Boolean(
    isShopActive && channelFlags.qrOrderingEnabled && restaurant?.qrOrderingEnabled !== false
  );
  const isLinkChannelEnabled = Boolean(
    isShopActive && channelFlags.linkOrderingEnabled && restaurant?.linkOrderingEnabled !== false
  );
  const isCurrentChannelEnabled = isOnlineMode ? isLinkChannelEnabled : isQrChannelEnabled;

  useEffect(() => {
    if (!isShopActive) {
      setAllCustomerHistory([]);
      return;
    }
    const unsub = subscribeToCustomerHistory(
      restaurantId,
      (liveHistory) => {
        setAllCustomerHistory(liveHistory);
      },
      () => {
        // Ignore transient read errors if shop pauses
      }
    );
    return unsub;
  }, [restaurantId, isShopActive]);

  const activeTableCode = (selectedTable || 'COUNTER').toUpperCase();

  const serviceRequests = useMemo(
    () => allCustomerHistory.filter(isServiceCallOrder).map(orderToServiceRequest),
    [allCustomerHistory]
  );

  const activeTableServiceCall = useMemo(
    () =>
      serviceRequests.find(
        (r) => r.tableCode.toUpperCase() === activeTableCode && r.status !== 'completed'
      ) || null,
    [serviceRequests, activeTableCode]
  );

  const pendingCallCreatedAtMs =
    activeTableServiceCall?.status === 'pending' &&
    activeTableServiceCall.createdAt &&
    typeof activeTableServiceCall.createdAt.toMillis === 'function'
      ? activeTableServiceCall.createdAt.toMillis()
      : 0;

  const latestCooldownStart = Math.max(lastServiceSentAt, pendingCallCreatedAtMs);
  const serviceCooldownSeconds =
    activeTableServiceCall?.status === 'pending' && latestCooldownStart > 0
      ? Math.max(0, Math.ceil((latestCooldownStart + 45_000 - cooldownNow) / 1000))
      : 0;

  useEffect(() => {
    if (!serviceSheetOpen || serviceCooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [serviceSheetOpen, serviceCooldownSeconds]);

  const trackedOrders = useMemo(
    () =>
      allCustomerHistory.filter(
        (o) => !isServiceCallOrder(o) && o.tableCode.toUpperCase() === activeTableCode
      ),
    [allCustomerHistory, activeTableCode]
  );

  const activeGuestOrders = useMemo(
    () =>
      trackedOrders.filter(
        (o) =>
          o.status === 'pending' ||
          o.status === 'preparing' ||
          o.status === 'ready' ||
          o.status === 'served'
      ),
    [trackedOrders]
  );

  const historyGuestOrders = useMemo(
    () => trackedOrders.filter((o) => o.status === 'paid' || o.status === 'cancelled'),
    [trackedOrders]
  );

  const unpaidBillTotal = useMemo(
    () => activeGuestOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    [activeGuestOrders]
  );

  const receiptOrder = receiptOrderId
    ? allCustomerHistory.find((o) => o.id === receiptOrderId) || null
    : null;

  async function handleDeleteSingleCustomerHistory(orderId: string) {
    if (!isOwnerSession || !restaurant || deletingHistoryId) return;
    setDeletingHistoryId(orderId);
    try {
      await deleteCustomerHistoryOrder(restaurant.id, orderId);
      setConfirmDeleteHistoryId(null);
    } finally {
      setDeletingHistoryId(null);
    }
  }

  async function handleClearTableCustomerHistory() {
    if (!isOwnerSession || !restaurant || clearingTableHistory || trackedOrders.length === 0) return;
    setClearingTableHistory(true);
    try {
      await clearCustomerHistoryBatch(
        restaurant.id,
        trackedOrders.map((o) => o.id)
      );
      setConfirmClearTableHistory(false);
      setConfirmDeleteHistoryId(null);
    } finally {
      setClearingTableHistory(false);
    }
  }

  const activeTables = useMemo(
    () => tables.filter((tbl) => tbl.isActive),
    [tables]
  );

  const allowedTableIds = useMemo(
    () => getAllowedTableIdsByPlan(activeTables, planFeatures.maxTablesPerShop),
    [activeTables, planFeatures.maxTablesPerShop]
  );

  const allowedTables = useMemo(
    () =>
      allowedTableIds === null
        ? activeTables
        : activeTables.filter((tbl) => allowedTableIds.has(tbl.id)),
    [activeTables, allowedTableIds]
  );

  const targetTableRecord = useMemo(() => {
    const code = (selectedTable || initialTableCode || '').trim().toUpperCase();
    if (!code) return null;
    return tables.find((tbl) => tbl.code.trim().toUpperCase() === code) || null;
  }, [tables, selectedTable, initialTableCode]);

  const isOnlineLinkMissing = Boolean(isOnlineMode && onlineLinkLoaded && !onlineLink);
  const isOnlineLinkDisabled = Boolean(isOnlineMode && onlineLink && !onlineLink.isActive);
  const isOnlineLinkExpiredNow = Boolean(
    isOnlineMode && onlineLink && onlineLink.isActive && isOrderLinkExpired(onlineLink, onlineLinkNowMs)
  );
  const isOnlineLinkBlocked = Boolean(
    isOnlineMode &&
      (!onlineLinkLoaded || isOnlineLinkMissing || isOnlineLinkDisabled || isOnlineLinkExpiredNow)
  );

  const isTableDisabledByOwner = Boolean(
    !isOnlineMode && restaurant?.isActive && targetTableRecord && !targetTableRecord.isActive
  );

  const allowedMenuItemIds = useMemo(
    () => getAllowedMenuItemIdsByPlan(menuItems, planFeatures.maxMenuItemsPerShop),
    [menuItems, planFeatures.maxMenuItemsPerShop]
  );

  const allowedMenuItems = useMemo(
    () =>
      allowedMenuItemIds === null
        ? menuItems
        : menuItems.filter((item) => allowedMenuItemIds.has(item.id)),
    [menuItems, allowedMenuItemIds]
  );

  const isShopPausedByPlan = Boolean(planFeatures.loaded && !planFeatures.isShopAllowedByPlan);
  const isTablePausedByPlan = Boolean(
    !isOnlineMode &&
      restaurant?.isActive &&
      planFeatures.loaded &&
      !isTableDisabledByOwner &&
      (planFeatures.maxTablesPerShop === 0 ||
        (initialTableCode &&
          !fromOwnerApp &&
          activeTables.length > 0 &&
          !allowedTables.some(
            (tbl) => tbl.code.trim().toUpperCase() === initialTableCode.trim().toUpperCase()
          )))
  );
  const isOrderingEffectiveActive = Boolean(
    restaurant?.isActive &&
      isCurrentChannelEnabled &&
      !isShopPausedByPlan &&
      !isTableDisabledByOwner &&
      !isTablePausedByPlan &&
      !isOnlineLinkBlocked
  );

  useEffect(() => {
    if (isOnlineMode || !planFeatures.loaded || initialTableCode || allowedTables.length === 0) return;
    if (!allowedTables.some((tbl) => tbl.code === selectedTable)) {
      setSelectedTable(allowedTables[0].code);
    }
  }, [isOnlineMode, planFeatures.loaded, initialTableCode, allowedTables, selectedTable]);

  useEffect(() => {
    if (allowedMenuItemIds === null) return;
    setCart((prev) => {
      const next = prev.filter((entry) => allowedMenuItemIds.has(entry.item.id));
      return next.length === prev.length ? prev : next;
    });
  }, [allowedMenuItemIds]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    allowedMenuItems.forEach((item) => set.add(item.category));
    return Array.from(set);
  }, [allowedMenuItems]);

  const promoCount = useMemo(
    () =>
      allowedMenuItems.filter((item) => hasValidPromoPrice(item.price, item.promoPrice)).length,
    [allowedMenuItems]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allowedMenuItems.filter((item) => {
      const catMatch =
        selectedCategory === 'ALL'
          ? true
          : selectedCategory === 'PROMO'
            ? hasValidPromoPrice(item.price, item.promoPrice)
            : item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [allowedMenuItems, searchQuery, selectedCategory]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of filteredItems) {
      const existing = map.get(item.category);
      if (existing) existing.push(item);
      else map.set(item.category, [item]);
    }
    return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
  }, [filteredItems]);

  const totalItemsInCart = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce(
        (sum, entry) => sum + getEffectiveItemPrice(entry.item) * entry.quantity,
        0
      ),
    [cart]
  );

  const cartOriginalSubtotal = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [cart]
  );

  const cartSavings = Math.max(
    0,
    Math.round((cartOriginalSubtotal - cartSubtotal) * 100) / 100
  );

  function addToCart(item: MenuItem, quantity = 1, note = '') {
    if (!item.isAvailable) return;
    const cleanNote = note.trim().slice(0, BLUEPRINT_LIMITS.ITEM_NOTE_MAX);
    setCart((prev) => {
      const idx = prev.findIndex((e) => e.item.id === item.id && e.note === cleanNote);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(BLUEPRINT_LIMITS.ITEM_QTY_MAX, next[idx].quantity + quantity),
        };
        return next;
      }
      if (prev.length >= BLUEPRINT_LIMITS.ORDER_ITEMS_MAX) return prev;
      return [...prev, { item, quantity, note: cleanNote }];
    });
  }

  function decrementItemFromMenu(itemId: string) {
    setCart((prev) => {
      let targetIdx = -1;
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].item.id === itemId) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx < 0) return prev;
      const next = [...prev];
      if (next[targetIdx].quantity <= 1) {
        next.splice(targetIdx, 1);
      } else {
        next[targetIdx] = { ...next[targetIdx], quantity: next[targetIdx].quantity - 1 };
      }
      return next;
    });
  }

  function updateCartEntryQty(index: number, delta: number) {
    setCart((prev) => {
      const next = [...prev];
      const updatedQty = next[index].quantity + delta;
      if (updatedQty <= 0) {
        next.splice(index, 1);
      } else {
        next[index] = {
          ...next[index],
          quantity: Math.min(BLUEPRINT_LIMITS.ITEM_QTY_MAX, updatedQty),
        };
      }
      return next;
    });
  }

  function getItemCountInCart(itemId: string): number {
    return cart.filter((e) => e.item.id === itemId).reduce((sum, e) => sum + e.quantity, 0);
  }

  function openDishSheet(item: MenuItem) {
    if (!item.isAvailable) return;
    setActiveDish(item);
    setDishQty(1);
    setDishNote('');
  }

  const parsedDeliveryAddress = useMemo(
    () => (isOnlineMode ? extractLocationFromAddress(deliveryAddress) : null),
    [isOnlineMode, deliveryAddress]
  );

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!restaurant || !isOrderingEffectiveActive || cart.length === 0 || submitting) return;

    if (isOnlineMode) {
      if (!onlineLink || !onlineLink.isActive || isOrderLinkExpired(onlineLink, Date.now())) {
        setSubmitError('This online order link has expired or been disabled.');
        return;
      }
      if (!guestName.trim()) {
        setSubmitError('Please enter your name for delivery.');
        return;
      }
      if (deliveryPhone.replace(/[^\d+]/g, '').length < 6) {
        setSubmitError('Please enter a valid phone number.');
        return;
      }
      if (!deliveryAddress.trim()) {
        setSubmitError('Please enter your delivery address or paste a Google Maps link.');
        return;
      }
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const targetCode = isOnlineMode && onlineLink ? onlineLink.code : selectedTable || 'COUNTER';
      const orderNotePayload = isOnlineMode
        ? encodeDeliveryNote({
            phone: deliveryPhone,
            address: deliveryAddress,
            note: orderNote,
          })
        : orderNote;

      const result = await placeGuestOrder({
        restaurantId: restaurant.id,
        tableCode: targetCode,
        guestLabel: guestName,
        note: orderNotePayload,
        ...(isOnlineMode ? { customerHistoryNote: 'Online Delivery Order' } : {}),
        currency: restaurant.currency,
        items: cart.map((entry) => {
          const effectivePrice = getEffectiveItemPrice(entry.item);
          return {
            itemId: entry.item.id,
            name: entry.item.name,
            price: effectivePrice,
            ...(effectivePrice < entry.item.price ? { originalPrice: entry.item.price } : {}),
            quantity: entry.quantity,
            note: entry.note,
          };
        }),
      });
      setReceiptOrderId(result.id);
      setCart([]);
      setOrderNote('');
      setCartOpen(false);
      setReceiptOpen(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not place order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendServiceCall(e: React.FormEvent) {
    e.preventDefault();
    if (!restaurant || !isOrderingEffectiveActive || sendingService) return;
    if (serviceCooldownSeconds > 0) return;
    setSendingService(true);
    setServiceError(null);
    try {
      await createServiceRequest({
        restaurantId: restaurant.id,
        tableCode: selectedTable || 'COUNTER',
        serviceType: selectedServiceType,
        note: serviceNote,
        currency: restaurant.currency,
      });
      const now = Date.now();
      setLastServiceSentAt(now);
      setCooldownNow(now);
      setServiceNote('');
      setServiceSheetOpen(false);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const isPermDenied =
        raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied');
      setServiceError(
        isPermDenied
          ? 'Service calls require publishing the updated Firestore security rules in Firebase Console.'
          : raw || 'Could not send service request. Please try again.'
      );
    } finally {
      setSendingService(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] pb-28 animate-pulse">
        {/* Top Header Bar Skeleton */}
        <header className="sticky top-0 z-30 bg-white/88 dark:bg-[#13161D]/88 backdrop-blur-xl border-b border-[#E5E3DC] dark:border-white/[0.08] pt-safe">
          <div className="max-w-4xl mx-auto h-14 px-3.5 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29]" />
              <div className="h-4 w-32 rounded-md bg-[#ECEAE3] dark:bg-[#1B1F29]" />
            </div>
            <div className="h-8 w-20 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29]" />
          </div>
        </header>

        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-3 sm:pt-4 space-y-3">
          {/* Bistro Hero Card Skeleton */}
          <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(20,23,32,0.04)] dark:shadow-none">
            <div className="relative h-36 sm:h-44 w-full bg-[#ECEAE3] dark:bg-[#1B1F29]">
              <div className="absolute inset-x-0 bottom-0 px-4 pb-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-5 w-44 sm:w-56 rounded-lg bg-white/65 dark:bg-white/15" />
                  <div className="h-4 w-16 rounded-md bg-white/45 dark:bg-white/10" />
                </div>
                <div className="h-3.5 w-32 rounded-md bg-white/45 dark:bg-white/10" />
              </div>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white dark:bg-[#13161D]">
              <div className="flex items-center gap-2.5">
                <div className="h-3.5 w-10 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
                <div className="h-9 w-24 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08]" />
              </div>
              <div className="h-9 w-24 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29]" />
            </div>
          </div>

          {/* Search & Category Bar Skeleton */}
          <div className="py-1.5 space-y-2.5">
            <div className="h-11 w-full bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl px-3.5 flex items-center gap-2.5">
              <div className="w-4 h-4 rounded-full bg-[#ECEAE3] dark:bg-[#1B1F29] shrink-0" />
              <div className="h-3.5 w-36 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
            </div>

            <div className="flex items-center gap-2 overflow-hidden">
              <div className="h-9 w-16 rounded-xl bg-[#141720]/20 dark:bg-amber-400/20 shrink-0" />
              <div className="h-9 w-24 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] shrink-0" />
              <div className="h-9 w-20 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] shrink-0" />
              <div className="h-9 w-24 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] shrink-0" />
            </div>
          </div>

          {/* Menu Section Skeleton */}
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between px-1">
              <div className="h-4 w-28 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
              <div className="h-3.5 w-5 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
            </div>

            <div className="sm:hidden bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="p-3.5 flex flex-col gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="w-[84px] h-[84px] rounded-2xl bg-[#ECEAE3] dark:bg-[#1B1F29] shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2 py-0.5">
                      <div className="h-4 w-3/4 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
                      <div className="h-3 w-full rounded bg-[#F5F4F0] dark:bg-[#1B1F29]/70" />
                      <div className="h-3 w-2/3 rounded bg-[#F5F4F0] dark:bg-[#1B1F29]/70" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-0.5">
                    <div className="h-4 w-20 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
                    <div className="h-9 w-24 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29]" />
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden"
                >
                  <div className="aspect-[4/3] w-full bg-[#ECEAE3] dark:bg-[#1B1F29]" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-4 w-3/4 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
                    <div className="h-3 w-full rounded bg-[#F5F4F0] dark:bg-[#1B1F29]/70" />
                    <div className="pt-2 flex items-center justify-between gap-2">
                      <div className="h-4 w-20 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
                      <div className="h-9 w-20 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Navigation Bar Skeleton */}
        <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#13161D]/95 border-t border-[#E5E3DC] dark:border-white/[0.08] pb-safe">
          <div className="max-w-4xl mx-auto min-h-[52px] grid grid-cols-2">
            {[0, 1].map((idx) => (
              <div key={idx} className="flex flex-col items-center justify-center gap-1 py-1.5">
                <div className="w-5 h-5 rounded-md bg-[#ECEAE3] dark:bg-[#1B1F29]" />
                <div className="h-2.5 w-10 rounded bg-[#ECEAE3] dark:bg-[#1B1F29]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (pausedByRules) {
    return (
      <div className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex flex-col">
        <header className="sticky top-0 z-30 shrink-0 bg-white/88 dark:bg-[#13161D]/88 backdrop-blur-xl border-b border-[#E5E3DC] dark:border-white/[0.08] pt-safe">
          <div className="max-w-4xl mx-auto h-14 px-3.5 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              {canGoBackToOwner && (
                <button
                  type="button"
                  onClick={() => onReturnToDashboard?.('settings')}
                  className="min-h-[36px] inline-flex items-center gap-1.5 pl-2.5 pr-3 py-1 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl transition-all whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Back</span>
                </button>
              )}
              <img src="/icon.svg?v=3" alt={t.brand} className="w-8 h-8 rounded-xl shrink-0 shadow-xs" />
              <span className="font-display text-base font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                {t.brand}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <ThemeSelector themeMode={themeMode} onChangeTheme={onChangeTheme} variant="compact" />
            </div>
          </div>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center p-5">
          <div className="max-w-sm w-full bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl p-7 text-center shadow-[0_8px_30px_rgba(20,23,32,0.06)] dark:shadow-none">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center mx-auto mb-4">
              <PauseCircle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold text-[#141720] dark:text-[#F5F3EE] mb-1.5">
              {t.shopClosedTitle}
            </h1>
            <p className="text-sm text-[#646873] dark:text-[#9499A6] leading-relaxed mb-5">
              This restaurant is currently not accepting orders. Please order directly with our staff or check back shortly.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setRefreshNonce((n) => n + 1)}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl active:scale-[0.98] transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Check Again</span>
              </button>
              {canGoBackToOwner && (
                <button
                  type="button"
                  onClick={() => onReturnToDashboard?.('settings')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-xl hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Dashboard</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg || !restaurant) {
    return (
      <div className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex flex-col">
        <header className="sticky top-0 z-30 shrink-0 bg-white/88 dark:bg-[#13161D]/88 backdrop-blur-xl border-b border-[#E5E3DC] dark:border-white/[0.08] pt-safe">
          <div className="max-w-4xl mx-auto h-14 px-3.5 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              {canGoBackToOwner && (
                <button
                  type="button"
                  onClick={() => onReturnToDashboard?.()}
                  className="min-h-[36px] inline-flex items-center gap-1.5 pl-2.5 pr-3 py-1 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl transition-all whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Back</span>
                </button>
              )}
              <img src="/icon.svg?v=3" alt={t.brand} className="w-8 h-8 rounded-xl shrink-0 shadow-xs" />
              <span className="font-display text-base font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                {t.brand}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <ThemeSelector themeMode={themeMode} onChangeTheme={onChangeTheme} variant="compact" />
            </div>
          </div>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center p-5">
          <div className="max-w-sm w-full bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl p-7 text-center shadow-[0_8px_30px_rgba(20,23,32,0.06)] dark:shadow-none">
            <div className="w-14 h-14 rounded-2xl bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] flex items-center justify-center mx-auto mb-4">
              <UtensilsCrossed className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#141720] dark:text-[#F5F3EE] mb-1.5">
              {t.shopNotFound}
            </h1>
            <p className="text-sm text-[#646873] dark:text-[#9499A6] mb-6">
              {errorMsg || t.shopClosedDesc}
            </p>
            <div className="space-y-2.5">
              {errorMsg && (
                <button
                  type="button"
                  onClick={() => setRefreshNonce((n) => n + 1)}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Try Again</span>
                </button>
              )}
              {canGoBackToOwner && (
                <button
                  type="button"
                  onClick={() => onReturnToDashboard?.()}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-xl hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Dashboard</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const latestActiveOrder = activeGuestOrders[0] || null;
  const latestActiveAccent = latestActiveOrder ? getStatusAccent(latestActiveOrder.status) : null;

  return (
    <div
      className={`min-h-[100dvh] flex flex-col bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] transition-colors ${
        totalItemsInCart > 0
          ? 'pb-[calc(8.1875rem+max(0.5rem,env(safe-area-inset-bottom)))] sm:pb-[calc(8.6875rem+max(0.5rem,env(safe-area-inset-bottom)))]'
          : 'pb-[calc(4.0625rem+max(0.5rem,env(safe-area-inset-bottom)))] sm:pb-[calc(4.3125rem+max(0.5rem,env(safe-area-inset-bottom)))]'
      }`}
    >
      {isSearchPinned && (
        <div
          aria-hidden="true"
          className="fixed top-0 inset-x-0 h-[env(safe-area-inset-top)] z-30 bg-[#F5F4F0]/92 dark:bg-[#0B0D11]/92 backdrop-blur-md pointer-events-none"
        />
      )}

      {/* Sticky Frosted Header Bar */}
      <header
        ref={headerRef}
        className="sticky top-0 z-30 shrink-0 bg-white/88 dark:bg-[#13161D]/88 backdrop-blur-xl border-b border-[#E5E3DC] dark:border-white/[0.08] pt-safe will-change-transform"
      >
        <div className="max-w-4xl mx-auto h-14 px-3.5 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            {canGoBackToOwner && (
              <button
                type="button"
                onClick={() => onReturnToDashboard?.()}
                className="min-h-[36px] inline-flex items-center gap-1.5 pl-2.5 pr-3 py-1 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] border border-[#E5E3DC] dark:border-white/[0.08] active:scale-[0.97] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Back</span>
              </button>
            )}
            {!planFeatures.hidePoweredByBadge && (
              <img
                src="/icon.svg?v=3"
                alt={t.brand}
                className="w-8 h-8 rounded-xl shrink-0 shadow-xs"
              />
            )}
            <span className="font-display text-base font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE] truncate max-w-[190px] sm:max-w-[280px]">
              {planFeatures.hidePoweredByBadge ? restaurant.name : t.brand}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeSelector
              themeMode={themeMode}
              onChangeTheme={handleUnifiedMenuThemeChange}
              variant="compact"
            />
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="relative z-10 flex-1 flex flex-col w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {/* Owner-Only Live Menu Design Switcher Bar (Never Locked for Free Plan Users) */}
        {isOwnerSession && customerTab === 'menu' && (() => {
          const currentMeta =
            MENU_DESIGNS.find((d) => d.id === activeMenuDesign) || MENU_DESIGNS[0];
          const appliedMeta =
            MENU_DESIGNS.find((d) => d.id === appliedMenuDesign) || MENU_DESIGNS[0];
          const isUsingApplied = activeMenuDesign === appliedMenuDesign;
          const canApplyCurrent = canUseMenuDesign(
            activeMenuDesign,
            isProPlanShop,
            isLifetimeProShop
          );
          const isLockedLifetime = currentMeta.tier === 'lifetime' && !isLifetimeProShop;
          const isLockedPro = currentMeta.tier === 'pro' && !isProPlanShop;
          return (
            <section
              aria-label="Live Menu Design Preview"
              className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-2.5 sm:px-3.5 sm:py-2.5 shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto min-w-0">
                  {MENU_DESIGNS.map((design) => {
                    const selected = activeMenuDesign === design.id;
                    return (
                      <button
                        key={design.id}
                        type="button"
                        onClick={() => {
                          setPreviewDesign(design.id);
                          setDesignSaveNotice(null);
                        }}
                        className={`h-8 px-2.5 sm:px-3 rounded-lg text-[11.5px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                          selected
                            ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                            : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                        }`}
                      >
                        <span>{design.name}</span>
                        {design.tier === 'lifetime' && !isLifetimeProShop && (
                          <span
                            className={`font-mono text-[9px] uppercase px-1 py-0.5 rounded leading-none ${
                              selected
                                ? 'bg-violet-400/30 text-violet-200 dark:bg-violet-900/25 dark:text-[#0B0D11]'
                                : 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                            }`}
                          >
                            Life
                          </span>
                        )}
                        {design.tier === 'pro' && !isProPlanShop && (
                          <span
                            className={`font-mono text-[9px] uppercase px-1 py-0.5 rounded leading-none ${
                              selected
                                ? 'bg-amber-400/25 text-amber-200 dark:bg-[#0B0D11]/20 dark:text-[#0B0D11]'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            Pro
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] sm:pt-0 sm:border-t-0 shrink-0">
                  {/* Compact status context */}
                  {!isProPlanShop ? (
                    <div className="flex items-center gap-1.5 min-w-0 sm:hidden">
                      <span className="px-1.5 py-0.5 rounded bg-[#ECEAE3] dark:bg-[#1B1F29] font-mono text-[9.5px] font-bold uppercase text-[#646873] dark:text-[#C8CCD6] leading-none shrink-0">
                        Free
                      </span>
                      <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">
                        {isLockedPro || isLockedLifetime
                          ? `Previewing ${currentMeta.name} · ${appliedMeta.name} is live`
                          : isUsingApplied
                            ? `${appliedMeta.name} is live`
                            : `Previewing ${currentMeta.name}`}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate sm:hidden">
                      {isUsingApplied
                        ? `${currentMeta.name} is live`
                        : `Previewing ${currentMeta.name}`}
                    </span>
                  )}

                  {/* Primary action / state */}
                  {canApplyCurrent && !isUsingApplied ? (
                    <button
                      type="button"
                      disabled={applyingDesign}
                      onClick={() => void handleApplyActiveDesign()}
                      className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-[11.5px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {applyingDesign ? 'Saving...' : `Apply ${currentMeta.name}`}
                    </button>
                  ) : isLockedLifetime && onOpenUpgrade ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenUpgrade(
                          `Upgrade to Lifetime Pro Plan to apply the ${currentMeta.name} menu design for your customers.`
                        )
                      }
                      className="h-8 px-3 rounded-lg bg-violet-600 hover:bg-violet-500 active:scale-[0.98] text-white text-[11.5px] font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                      <span>Get Lifetime</span>
                    </button>
                  ) : isProPlanShop && !isLockedLifetime ? (
                    designSaveNotice === 'saved' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Applied</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </span>
                    )
                  ) : designSaveNotice === 'saved' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Applied</span>
                    </span>
                  ) : onOpenUpgrade ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenUpgrade(
                          isLockedPro
                            ? `Upgrade to Pro Plan to apply the ${currentMeta.name} menu design for your customers.`
                            : `You are on the Free Plan (${appliedMeta.name} menu design). Upgrade to Pro (20 designs) or Lifetime Pro (all ${MENU_DESIGNS.length} designs) to unlock more styles.`
                        )
                      }
                      className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-[#0B0D11] text-[11.5px] font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                      <span>{isLockedPro ? 'Upgrade to Apply' : 'Upgrade to Pro'}</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#646873] dark:text-[#9499A6] whitespace-nowrap shrink-0">
                      <span>{isLockedLifetime ? 'Lifetime Pro only' : `Free Plan · ${appliedMeta.name}`}</span>
                    </span>
                  )}
                </div>
              </div>

              {(isLockedPro || isLockedLifetime) && (
                <p className="hidden sm:block text-[11px] text-[#646873] dark:text-[#9499A6] leading-[1.6] px-0.5 mt-2">
                  Live preview with your real menu — customers still see <span className="font-semibold text-[#141720] dark:text-[#F5F3EE]">{appliedMeta.name}</span> until you upgrade to {isLockedLifetime ? 'Lifetime Pro' : 'Pro'}.
                </p>
              )}
              {designSaveNotice === 'error' && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 px-0.5 mt-2">
                  Unable to save menu design right now. Please try again.
                </p>
              )}
            </section>
          );
        })()}

        {/* Hero Section: Classic (Default) | Editorial (Pro) | Photo Grid (Pro) | Clean List (Pro) */}
        {(() => {
          const cleanShopPhone = (restaurant.phone || '').trim();
          const dialableShopPhone = cleanShopPhone.replace(/[^\d+]/g, '');
          const renderTableAndStaffBar = (variant: 'default' | 'grid' = 'default') => {
            const isGridVariant = variant === 'grid';
            return (
            <div
              className={
                isGridVariant
                  ? 'px-3.5 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3 bg-[#FAF9F6] dark:bg-[#171B23]'
                  : 'px-4 py-3 sm:px-5 flex items-center justify-between gap-2.5 sm:gap-3 bg-white dark:bg-[#13161D]'
              }
            >
              {isOnlineMode ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-xl bg-amber-500/12 border border-amber-500/30 text-xs font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Online Order</span>
                  </span>
                  {onlineLink && (
                    <span className="text-xs font-medium text-[#646873] dark:text-[#9499A6] truncate">
                      {onlineLink.label || onlineLink.code}
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-medium text-[#646873] dark:text-[#9499A6] whitespace-nowrap">
                    {t.tableLabel}
                  </span>

                  {initialTableCode && !fromOwnerApp ? (
                    <span className="inline-flex items-center min-h-[36px] px-3 py-1 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums whitespace-nowrap">
                      {selectedTable}
                    </span>
                  ) : allowedTables.length > 0 ? (
                    <CustomSelect
                      ariaLabel={t.selectTable}
                      value={selectedTable}
                      onChange={setSelectedTable}
                      options={[
                        ...(selectedTable && !allowedTables.some((tbl) => tbl.code === selectedTable)
                          ? [{ value: selectedTable, label: selectedTable }]
                          : []),
                        ...allowedTables.map((tbl) => ({
                          value: tbl.code,
                          label: tbl.code,
                          sublabel:
                            tbl.label && tbl.label.trim().toLowerCase() !== tbl.code.trim().toLowerCase()
                              ? tbl.label
                              : tbl.zone || undefined,
                        })),
                      ]}
                    />
                  ) : (
                    <span className="inline-flex items-center min-h-[36px] px-3 py-1 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums whitespace-nowrap">
                      {selectedTable || 'COUNTER'}
                    </span>
                  )}

                  {isOwnerSession && (() => {
                    const shareTableCode =
                      allowedTables.length > 0 && selectedTable
                        ? selectedTable
                        : selectedTable && selectedTable !== 'COUNTER'
                          ? selectedTable
                          : undefined;
                    const shareUrl = buildTableMenuUrl(restaurant.id, shareTableCode);

                    return (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyTextToClipboard(shareUrl);
                          if (!ok) return;
                          setCopiedMenuLink(true);
                          if (copyLinkTimerRef.current !== null) {
                            window.clearTimeout(copyLinkTimerRef.current);
                          }
                          copyLinkTimerRef.current = window.setTimeout(() => {
                            setCopiedMenuLink(false);
                            copyLinkTimerRef.current = null;
                          }, 2200);
                        }}
                        title={
                          copiedMenuLink
                            ? t.copied
                            : shareTableCode
                              ? `Copy ${shareTableCode} link`
                              : t.copyLink
                        }
                        aria-label={
                          shareTableCode
                            ? `Copy ordering link for ${shareTableCode}`
                            : 'Copy shop menu link'
                        }
                        className={`h-9 min-w-[36px] px-2.5 sm:px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 text-xs font-bold active:scale-[0.96] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                          copiedMenuLink
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                            : 'bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] border-[#E5E3DC] dark:border-white/[0.08]'
                        }`}
                      >
                        {copiedMenuLink ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span className="hidden sm:inline">{t.copied}</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span className="hidden sm:inline">Copy</span>
                          </>
                        )}
                      </button>
                    );
                  })()}
                </div>
              )}

              <div className="flex items-center gap-3 shrink-0">
                {allowedMenuItems.length > 0 && isOrderingEffectiveActive && (
                  <span className="hidden sm:inline text-xs text-[#7C808B] dark:text-[#7A808E] font-mono tabular-nums whitespace-nowrap">
                    {`${allowedMenuItems.length} ${allowedMenuItems.length === 1 ? 'dish' : 'dishes'}`}
                  </span>
                )}

                {!isOnlineMode && isOrderingEffectiveActive && planFeatures.allowLiveServiceCalls && (
                  <button
                    type="button"
                    onClick={() => {
                      setServiceError(null);
                      setCooldownNow(Date.now());
                      setServiceSheetOpen(true);
                    }}
                    className={`${isGridVariant ? 'h-9 px-3.5' : 'min-h-[38px] px-3.5 py-1.5'} inline-flex items-center gap-1.5 text-xs font-bold rounded-xl border transition-all active:scale-[0.97] whitespace-nowrap cursor-pointer ${
                      activeTableServiceCall?.status === 'acknowledged'
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                        : activeTableServiceCall?.status === 'pending'
                          ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30'
                          : 'bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] border-[#141720] dark:border-amber-500 hover:opacity-90'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.callStaffBtn}</span>
                  </button>
                )}

                {isOnlineMode && isOrderingEffectiveActive && onlineLink && onlineLink.expiresAtMs > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#646873] dark:text-[#9499A6] whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      {new Date(onlineLink.expiresAtMs).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </span>
                )}
              </div>
            </div>
            );
          };
          const tableAndStaffBarContent = renderTableAndStaffBar('default');

          if (activeMenuDesign === 'editorial') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_6px_28px_rgba(20,23,32,0.06)] dark:shadow-none">
                <div className="relative h-52 sm:h-64 w-full bg-[#141720] overflow-hidden">
                  <FoodImage
                    src={restaurant.coverImage || GENERATED_ASSETS.hero}
                    alt={restaurant.name}
                    fallbackTitle={restaurant.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/90 via-[#0B0D11]/45 to-[#0B0D11]/25" />
                  <div className="absolute inset-0 px-5 sm:px-8 flex flex-col items-center justify-center text-center text-white">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold uppercase tracking-[0.18em] mb-2.5 ${
                        isCurrentChannelEnabled ? 'text-emerald-300' : 'text-white/70'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-emerald-400' : 'bg-white/50'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Open Now' : 'Paused'}</span>
                    </span>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-[1.6] max-w-xl break-words">
                      {restaurant.name}
                    </h1>
                    <div className="w-12 h-px bg-amber-400/90 my-3" />
                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.14em] text-white/85 leading-[1.7]">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}
                    {restaurant.tagline && (
                      <p className="text-xs text-white/80 line-clamp-2 max-w-md mt-2 leading-[1.8]">
                        {restaurant.tagline}
                      </p>
                    )}
                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-amber-300 hover:text-amber-200 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span className="tabular-nums">{cleanShopPhone}</span>
                      </a>
                    )}
                  </div>
                </div>
                {tableAndStaffBarContent}
              </section>
            );
          }

          if (activeMenuDesign === 'grid') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(20,23,32,0.04)] dark:shadow-none">
                <div className="relative h-36 sm:h-44 w-full bg-[#141720] overflow-hidden">
                  <FoodImage
                    src={restaurant.coverImage || GENERATED_ASSETS.hero}
                    alt={restaurant.name}
                    fallbackTitle={restaurant.name}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/35 via-transparent to-transparent" />
                  <span
                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10.5px] font-bold backdrop-blur-md border border-white/10 inline-flex items-center gap-1.5 shadow-sm ${
                      isCurrentChannelEnabled
                        ? 'bg-[#0B0D11]/70 text-emerald-300'
                        : 'bg-[#0B0D11]/70 text-white/75'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isCurrentChannelEnabled ? 'bg-emerald-400' : 'bg-white/50'
                      }`}
                    />
                    <span>{isCurrentChannelEnabled ? 'Open' : 'Paused'}</span>
                  </span>
                </div>
                <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-[#EFECE6] dark:border-white/[0.06] space-y-2">
                  <div className="space-y-0.5">
                    <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.45] sm:leading-[1.5] break-words">
                      {restaurant.name}
                    </h1>
                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs font-medium text-[#646873] dark:text-[#9499A6] leading-[1.6] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}
                  </div>
                  {(restaurant.tagline || cleanShopPhone) && (
                    <div className="space-y-1.5 pt-0.5">
                      {restaurant.tagline && (
                        <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.85] whitespace-pre-wrap break-words">
                          {restaurant.tagline}
                        </p>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="font-mono tabular-nums">{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'minimal') {
            return (
              <section className="border-y border-[#D8D4CA] dark:border-white/[0.12] py-5 sm:py-6 space-y-4">
                <div className="text-center space-y-2 max-w-xl mx-auto px-2">
                  <div className="inline-flex items-center gap-2 text-[10.5px] font-mono font-semibold uppercase tracking-[0.16em] text-[#646873] dark:text-[#9499A6]">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                      }`}
                    />
                    <span>
                      {isCurrentChannelEnabled ? 'Open Now' : 'Paused'}
                      {restaurant.cuisine ? ` · ${restaurant.cuisine}` : ''}
                    </span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.65] break-words">
                    {restaurant.name}
                  </h1>
                  {restaurant.tagline && (
                    <p className="text-xs sm:text-[13px] text-[#646873] dark:text-[#9499A6] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                  {(restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#646873] dark:text-[#9499A6] pt-0.5">
                      {restaurant.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          <span>{restaurant.city}</span>
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 transition-colors tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E5E3DC] dark:border-white/[0.08] overflow-hidden">
                  {tableAndStaffBarContent}
                </div>
              </section>
            );
          }

          if (activeMenuDesign === 'spotlight') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(20,23,32,0.05)] dark:shadow-none">
                <div className="p-3.5 sm:p-5 flex items-start gap-3.5 sm:gap-4 border-b border-[#EFECE6] dark:border-white/[0.06]">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] shrink-0">
                    <FoodImage
                      src={restaurant.coverImage || GENERATED_ASSETS.hero}
                      alt={restaurant.name}
                      fallbackTitle={restaurant.name}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold uppercase tracking-wider ${
                          isCurrentChannelEnabled
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[#7C808B] dark:text-[#9499A6]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open' : 'Paused'}</span>
                      </span>
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#646873] dark:text-[#9499A6] hover:text-amber-600 dark:hover:text-amber-400 transition-colors shrink-0 tabular-nums"
                        >
                          <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>

                    <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.45] break-words">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs font-medium text-[#646873] dark:text-[#9499A6] leading-[1.55] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.8] whitespace-pre-wrap break-words pt-0.5">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>
                </div>
                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'express') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden shadow-[0_1px_6px_rgba(20,23,32,0.04)] dark:shadow-none">
                <div className="h-1 w-full bg-amber-500" />
                <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] space-y-1.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h1 className="font-display text-base sm:text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.45] break-words">
                        {restaurant.name}
                      </h1>
                      {(restaurant.cuisine || restaurant.city) && (
                        <p className="text-[11.5px] font-medium text-[#646873] dark:text-[#9499A6] leading-[1.55] break-words">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </p>
                      )}
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold inline-flex items-center gap-1.5 shrink-0 ${
                        isCurrentChannelEnabled
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Open' : 'Paused'}</span>
                    </span>
                  </div>

                  {restaurant.tagline && (
                    <p className="text-[11.5px] text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.8] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}

                  {cleanShopPhone && (
                    <a
                      href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                      className="inline-flex items-center gap-1.5 text-[11.5px] font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 transition-colors tabular-nums"
                    >
                      <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>{cleanShopPhone}</span>
                    </a>
                  )}
                </div>
                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'gallery') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(20,23,32,0.05)] dark:shadow-none">
                <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5 sm:pb-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.4] break-words">
                        {restaurant.name}
                      </h1>
                      {(restaurant.cuisine || restaurant.city) && (
                        <p className="text-xs font-medium text-[#646873] dark:text-[#9499A6] leading-[1.55] break-words">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 ${
                        isCurrentChannelEnabled
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Open' : 'Paused'}</span>
                    </span>
                  </div>

                  {restaurant.tagline && (
                    <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}

                  {cleanShopPhone && (
                    <a
                      href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                      className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 transition-colors tabular-nums"
                    >
                      <Phone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>{cleanShopPhone}</span>
                    </a>
                  )}
                </div>

                <div className="px-3.5 pb-3.5 sm:px-5 sm:pb-4">
                  <div className="relative aspect-[16/9] sm:aspect-[21/9] w-full rounded-2xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29]">
                    <FoodImage
                      src={restaurant.coverImage || GENERATED_ASSETS.hero}
                      alt={restaurant.name}
                      fallbackTitle={restaurant.name}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>

                <div className="border-t border-[#EFECE6] dark:border-white/[0.06]">
                  {renderTableAndStaffBar('grid')}
                </div>
              </section>
            );
          }

          if (activeMenuDesign === 'notebook') {
            const shopMonogram = (restaurant.name || 'M').trim().charAt(0).toUpperCase();
            return (
              <section className="bg-[#FAF8F2] dark:bg-[#15181F] border border-[#DFD9CB] dark:border-white/[0.1] rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(20,23,32,0.04)] dark:shadow-none">
                <div className="px-4 py-5 sm:px-6 sm:py-6 text-center space-y-2.5 border-b border-[#DFD9CB] dark:border-white/[0.08]">
                  <div className="w-10 h-10 mx-auto rounded-full bg-[#141720] dark:bg-amber-500 text-[#FAF8F2] dark:text-[#0B0D11] font-display text-base font-extrabold flex items-center justify-center shadow-xs">
                    {shopMonogram}
                  </div>

                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[#7A7466] dark:text-[#9C978B]">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                        }`}
                      />
                      <span>
                        {isCurrentChannelEnabled ? 'Open Today' : 'Paused'}
                        {restaurant.cuisine ? ` · ${restaurant.cuisine}` : ''}
                      </span>
                    </div>

                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.5] break-words">
                      {restaurant.name}
                    </h1>
                  </div>

                  <div className="flex items-center justify-center gap-2 max-w-[180px] mx-auto">
                    <div className="flex-1 h-px bg-[#CFC8B7] dark:bg-white/20" />
                    <span className="w-1.5 h-1.5 rotate-45 bg-amber-600 dark:bg-amber-400 shrink-0" />
                    <div className="flex-1 h-px bg-[#CFC8B7] dark:bg-white/20" />
                  </div>

                  {restaurant.tagline && (
                    <p className="text-xs text-[#5E584B] dark:text-[#B9B4A8] leading-[1.85] max-w-md mx-auto whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}

                  {(restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#6E685B] dark:text-[#A49E92]">
                      {restaurant.city && <span>{restaurant.city}</span>}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 transition-colors tabular-nums"
                        >
                          <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {tableAndStaffBarContent}
              </section>
            );
          }

          if (activeMenuDesign === 'split') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(20,23,32,0.04)] dark:shadow-none">
                <div className="px-4 py-4 sm:px-5 sm:py-5 border-b border-[#EFECE6] dark:border-white/[0.06]">
                  <div className="border-l-[3px] border-amber-500 pl-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold uppercase tracking-wider ${
                          isCurrentChannelEnabled
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[#7C808B] dark:text-[#9499A6]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Now' : 'Paused'}</span>
                      </span>
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#646873] dark:text-[#9499A6] hover:text-amber-600 dark:hover:text-amber-400 transition-colors tabular-nums shrink-0"
                        >
                          <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>

                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.4] break-words">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs font-medium text-[#646873] dark:text-[#9499A6] leading-[1.55] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.85] whitespace-pre-wrap break-words pt-0.5">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>
                </div>
                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'zen') {
            return (
              <section className="rounded-3xl overflow-hidden border border-[#1E222B] dark:border-white/[0.1] bg-[#141720] dark:bg-[#0E1118] shadow-[0_6px_24px_rgba(11,13,17,0.16)]">
                <div className="p-4 sm:p-5 flex items-center justify-between gap-3.5 text-white">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                        isCurrentChannelEnabled
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/25'
                          : 'bg-white/10 text-white/65 border border-white/10'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-amber-400' : 'bg-white/40'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Open' : 'Paused'}</span>
                    </span>

                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-[1.4] break-words">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs text-white/70 font-medium leading-[1.55] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-white/65 leading-[1.8] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}

                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-amber-300 hover:text-amber-200 transition-colors tabular-nums pt-0.5"
                      >
                        <Phone className="w-3 h-3 shrink-0" />
                        <span>{cleanShopPhone}</span>
                      </a>
                    )}
                  </div>

                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-white/12 bg-white/5 shrink-0">
                    <FoodImage
                      src={restaurant.coverImage || GENERATED_ASSETS.hero}
                      alt={restaurant.name}
                      fallbackTitle={restaurant.name}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>

                <div className="border-t border-white/[0.08]">
                  {renderTableAndStaffBar('grid')}
                </div>
              </section>
            );
          }

          if (activeMenuDesign === 'polaroid') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(20,23,32,0.05)] dark:shadow-none">
                <div className="px-4 py-5 sm:px-6 sm:py-6 flex flex-col items-center text-center space-y-2.5 border-b border-[#EFECE6] dark:border-white/[0.06]">
                  <div className="relative">
                    <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-full overflow-hidden ring-4 ring-amber-500/20 border-2 border-white dark:border-[#13161D] bg-[#ECEAE3] dark:bg-[#1B1F29] shadow-sm">
                      <FoodImage
                        src={restaurant.coverImage || GENERATED_ASSETS.hero}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <span
                      title={isCurrentChannelEnabled ? 'Open' : 'Paused'}
                      className={`absolute bottom-1 right-1 w-4 h-4 rounded-full border-2 border-white dark:border-[#13161D] ${
                        isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                      }`}
                    />
                  </div>

                  <div className="space-y-1 max-w-md">
                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.45] break-words">
                      {restaurant.name}
                    </h1>
                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs font-medium text-[#646873] dark:text-[#9499A6] leading-[1.55] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}
                    {restaurant.tagline && (
                      <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.85] whitespace-pre-wrap break-words pt-0.5">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>

                  {cleanShopPhone && (
                    <a
                      href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-xs font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:border-amber-500/45 transition-colors tabular-nums"
                    >
                      <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>{cleanShopPhone}</span>
                    </a>
                  )}
                </div>

                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'ribbon') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(20,23,32,0.04)] dark:shadow-none">
                <div className="px-4 py-4 sm:px-5 sm:py-5 border-b border-dashed border-[#D8D3C8] dark:border-white/[0.14] space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold uppercase tracking-wider ${
                          isCurrentChannelEnabled
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[#7C808B] dark:text-[#9499A6]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Now' : 'Paused'}</span>
                      </span>
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.4] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/25 text-center shrink-0">
                      <p className="font-mono text-[10px] font-extrabold tracking-[0.14em] text-amber-700 dark:text-amber-300 leading-none">
                        MENU
                      </p>
                      <p className="font-mono text-xs font-extrabold text-[#141720] dark:text-[#F5F3EE] tabular-nums mt-1 leading-none">
                        {String(allowedMenuItems.length).padStart(2, '0')}
                      </p>
                    </div>
                  </div>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#646873] dark:text-[#9499A6]">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 transition-colors tabular-nums"
                        >
                          <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'tasting') {
            return (
              <section className="bg-[#FAF8F3] dark:bg-[#13161D] border border-[#E2DDD0] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(20,23,32,0.05)] dark:shadow-none">
                <div className="p-3 sm:p-4">
                  <div className="rounded-2xl border border-[#DDD6C6] dark:border-white/[0.1] px-4 py-5 sm:px-6 sm:py-6 flex flex-col items-center text-center space-y-2.5 bg-white/75 dark:bg-white/[0.02]">
                    <div className="flex items-center gap-2.5 w-full max-w-[200px]">
                      <div className="flex-1 h-px bg-[#D7CFC0] dark:bg-white/[0.12]" />
                      <span className="font-mono text-[10px] font-extrabold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400">
                        Tasting
                      </span>
                      <div className="flex-1 h-px bg-[#D7CFC0] dark:bg-white/[0.12]" />
                    </div>

                    <h1 className="font-display text-2xl sm:text-[26px] font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.4] break-words max-w-md">
                      {restaurant.name}
                    </h1>

                    <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#646873] dark:text-[#9499A6]">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                          }`}
                        />
                        <span
                          className={
                            isCurrentChannelEnabled
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[#7C808B] dark:text-[#9499A6]'
                          }
                        >
                          {isCurrentChannelEnabled ? 'Open' : 'Paused'}
                        </span>
                      </span>
                      {(restaurant.cuisine || restaurant.city) && (
                        <>
                          <span className="text-[#C8C0AF] dark:text-white/20">•</span>
                          <span className="font-medium leading-[1.55]">
                            {restaurant.cuisine}
                            {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                            {restaurant.city}
                          </span>
                        </>
                      )}
                    </div>

                    {restaurant.tagline && (
                      <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.85] whitespace-pre-wrap break-words max-w-md">
                        {restaurant.tagline}
                      </p>
                    )}

                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF8F3] dark:bg-[#1B1F29] border border-[#DDD6C6] dark:border-white/[0.1] text-xs font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:border-amber-500/50 transition-colors tabular-nums"
                      >
                        <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>{cleanShopPhone}</span>
                      </a>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'mosaic') {
            return (
              <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(20,23,32,0.05)] dark:shadow-none">
                <div className="p-4 sm:p-5 bg-gradient-to-br from-[#FAF9F5] to-[#F3F0E8] dark:from-[#171B23] dark:to-[#13161D] border-b border-[#E5E3DC] dark:border-white/[0.06] space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                        <span
                          className={`text-[10.5px] font-mono font-bold uppercase tracking-wider ${
                            isCurrentChannelEnabled
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[#7C808B] dark:text-[#9499A6]'
                          }`}
                        >
                          {isCurrentChannelEnabled ? 'Serving Now' : 'Orders Paused'}
                        </span>
                      </div>
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.4] break-words">
                        {restaurant.name}
                      </h1>
                      {(restaurant.cuisine || restaurant.city) && (
                        <p className="text-xs font-medium text-[#646873] dark:text-[#9499A6] leading-[1.55] break-words">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </p>
                      )}
                    </div>

                    <div className="w-20 h-14 sm:w-28 sm:h-18 rounded-2xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] border border-white dark:border-white/[0.08] shadow-sm shrink-0">
                      <FoodImage
                        src={restaurant.coverImage || GENERATED_ASSETS.hero}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  </div>

                  {restaurant.tagline && (
                    <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-xs font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:border-amber-500/45 transition-colors tabular-nums"
                      >
                        <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>{cleanShopPhone}</span>
                      </a>
                    )}
                    <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-[#141720]/5 dark:bg-white/[0.06] font-mono text-[11px] font-bold text-[#4A4E5A] dark:text-[#C8CDD8] tabular-nums">
                      {allowedMenuItems.length} dishes
                    </span>
                  </div>
                </div>

                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'slate') {
            return (
              <section className="bg-[#12161E] border border-white/[0.1] rounded-3xl overflow-hidden shadow-[0_6px_24px_rgba(12,15,22,0.18)]">
                <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />
                <div className="p-4 sm:p-5 space-y-3 border-b border-white/[0.08]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${
                          isCurrentChannelEnabled
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
                            : 'bg-white/[0.06] text-[#9EA4B4] border-white/[0.1]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-400' : 'bg-[#7A808E]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Now' : 'Orders Paused'}</span>
                      </span>
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#F5F3EE] leading-[1.4] break-words">
                        {restaurant.name}
                      </h1>
                      {(restaurant.cuisine || restaurant.city) && (
                        <p className="text-xs font-medium text-[#A3A9B8] leading-[1.55] break-words">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </p>
                      )}
                    </div>

                    <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl overflow-hidden bg-[#1D222E] border border-amber-400/30 shadow-sm shrink-0">
                      <FoodImage
                        src={restaurant.coverImage || GENERATED_ASSETS.hero}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  </div>

                  {restaurant.tagline && (
                    <p className="text-xs text-[#C6CBD7] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}

                  {cleanShopPhone && (
                    <a
                      href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/[0.06] border border-white/[0.1] text-xs font-mono font-semibold text-[#F5F3EE] hover:border-amber-400/50 transition-colors tabular-nums"
                    >
                      <Phone className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>{cleanShopPhone}</span>
                    </a>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'lookbook') {
            return (
              <section className="bg-white dark:bg-[#11141B] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(20,23,32,0.04)] dark:shadow-none">
                <div className="px-4 py-5 sm:px-6 sm:py-6 border-b border-[#E5E3DC] dark:border-white/[0.08] space-y-3">
                  <div className="flex items-end justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold uppercase tracking-[0.14em] ${
                          isCurrentChannelEnabled
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[#7C808B] dark:text-[#9499A6]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open' : 'Paused'}</span>
                      </span>
                      <h1 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#141720] dark:text-[#F5F3EE] leading-[1.35] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono text-2xl sm:text-3xl font-extrabold leading-none tabular-nums text-amber-600 dark:text-amber-400">
                        {String(allowedMenuItems.length).padStart(2, '0')}
                      </p>
                      <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#7C808B] dark:text-[#8E95A5] mt-1 leading-none">
                        Items
                      </p>
                    </div>
                  </div>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#646873] dark:text-[#9499A6] pt-1 border-t border-[#F0EDE6] dark:border-white/[0.06]">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 transition-colors tabular-nums"
                        >
                          <Phone className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#5A5F6B] dark:text-[#B4BAC8] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'nordic') {
            return (
              <section className="bg-white dark:bg-[#131B2A] border border-[#D4DFEF] dark:border-blue-900/50 rounded-3xl overflow-hidden shadow-[0_3px_16px_rgba(15,36,71,0.06)] dark:shadow-none">
                <div className="bg-[#0F2447] dark:bg-[#0B1730] px-4 py-2.5 sm:px-5 flex items-center justify-between gap-2 text-white">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em]">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isCurrentChannelEnabled ? 'bg-sky-300' : 'bg-[#8FA2C2]'
                      }`}
                    />
                    <span className={isCurrentChannelEnabled ? 'text-sky-100' : 'text-[#A8B8D4]'}>
                      {isCurrentChannelEnabled ? 'Open Now' : 'Orders Paused'}
                    </span>
                  </span>
                  <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-white/12 text-sky-100 tabular-nums">
                    {allowedMenuItems.length} dishes
                  </span>
                </div>

                <div className="p-4 sm:p-5 bg-[#F4F7FC] dark:bg-[#131B2A] border-b border-[#DCE5F2] dark:border-blue-900/40 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2447] dark:text-[#EEF4FF] leading-[1.4] break-words">
                        {restaurant.name}
                      </h1>
                      {(restaurant.cuisine || restaurant.city) && (
                        <p className="text-xs font-medium text-[#4A6084] dark:text-[#96A9CA] leading-[1.55] break-words">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </p>
                      )}
                    </div>

                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#1B263B] border border-[#CBD8EC] dark:border-blue-800/60 text-xs font-mono font-semibold text-[#1D4ED8] dark:text-sky-300 hover:border-[#1D4ED8] transition-colors tabular-nums shrink-0 shadow-xs"
                      >
                        <Phone className="w-3 h-3 shrink-0" />
                        <span className="hidden sm:inline">{cleanShopPhone}</span>
                        <span className="sm:hidden">Call</span>
                      </a>
                    )}
                  </div>

                  {restaurant.tagline && (
                    <p className="text-xs text-[#3C4F6E] dark:text-[#BAC8DF] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'pop') {
            return (
              <section className="bg-[#FFF6F3] dark:bg-[#181415] border-2 border-[#141720] dark:border-[#F5F3EE]/80 rounded-2xl overflow-hidden shadow-[4px_4px_0_#141720] dark:shadow-[4px_4px_0_rgba(245,243,238,0.18)]">
                <div className="bg-[#E14D3A] border-b-2 border-[#141720] dark:border-[#F5F3EE]/80 px-4 py-2 flex items-center justify-between gap-2 text-white">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-extrabold uppercase tracking-[0.14em]">
                    <span
                      className={`w-2 h-2 rounded-full border border-[#141720] ${
                        isCurrentChannelEnabled ? 'bg-[#A7F3D0]' : 'bg-[#E5E7EB]'
                      }`}
                    />
                    <span>{isCurrentChannelEnabled ? 'Fresh & Open' : 'Orders Paused'}</span>
                  </span>
                  <span className="font-mono text-[10.5px] font-extrabold px-2 py-0.5 rounded bg-[#141720] text-[#FFF6F3] tabular-nums">
                    {allowedMenuItems.length} ITEMS
                  </span>
                </div>

                <div className="p-4 sm:p-5 border-b-2 border-[#141720] dark:border-[#F5F3EE]/80 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#141720] dark:text-[#FFF6F3] leading-[1.35] break-words">
                        {restaurant.name}
                      </h1>
                      {(restaurant.cuisine || restaurant.city) && (
                        <p className="text-xs font-bold text-[#9A3426] dark:text-[#FCA59A] leading-[1.5] break-words">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </p>
                      )}
                    </div>

                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#231C1E] border-2 border-[#141720] dark:border-[#F5F3EE]/75 shadow-[2px_2px_0_#141720] dark:shadow-[2px_2px_0_rgba(245,243,238,0.2)] text-xs font-mono font-extrabold text-[#141720] dark:text-[#FFF6F3] hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all tabular-nums shrink-0"
                      >
                        <Phone className="w-3 h-3 text-[#E14D3A] shrink-0" />
                        <span className="hidden sm:inline">{cleanShopPhone}</span>
                        <span className="sm:hidden">Call</span>
                      </a>
                    )}
                  </div>

                  {restaurant.tagline && (
                    <p className="text-xs font-medium text-[#4A3836] dark:text-[#DCCAC7] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'sakura') {
            return (
              <section className="bg-[#FDF6F7] dark:bg-[#1B1417] border border-[#EED8DD] dark:border-rose-900/50 rounded-3xl overflow-hidden shadow-[0_3px_14px_rgba(194,65,99,0.06)] dark:shadow-none">
                <div className="p-4 sm:p-5 flex flex-col items-center text-center space-y-2.5 border-b border-[#EED8DD] dark:border-rose-900/40">
                  <div className="w-full h-24 sm:h-30 rounded-2xl overflow-hidden bg-[#F5E2E7] dark:bg-[#2A1D22]">
                    <FoodImage
                      src={restaurant.coverImage || GENERATED_ASSETS.hero}
                      alt={restaurant.name}
                      fallbackTitle={restaurant.name}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>

                  <div className="space-y-1 max-w-md pt-0.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                        isCurrentChannelEnabled
                          ? 'bg-[#C24163]/10 dark:bg-rose-500/15 text-[#A83252] dark:text-rose-300'
                          : 'bg-black/5 dark:bg-white/[0.06] text-[#7A6B70] dark:text-[#A89AA0]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-[#C24163] dark:bg-rose-400' : 'bg-[#9CA3AF]'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Open Now' : 'Orders Paused'}</span>
                    </span>

                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#501B2B] dark:text-[#FCEEF2] leading-[1.4] break-words">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs font-medium text-[#8C5B69] dark:text-[#CFA6B2] leading-[1.55] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#6E4753] dark:text-[#DFC4CC] leading-[1.85] whitespace-pre-wrap break-words pt-0.5">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>

                  {cleanShopPhone && (
                    <a
                      href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-[#261B20] border border-[#EBCED6] dark:border-rose-800/50 text-xs font-mono font-semibold text-[#A83252] dark:text-rose-300 hover:border-[#C24163] transition-colors tabular-nums"
                    >
                      <Phone className="w-3 h-3 shrink-0" />
                      <span>{cleanShopPhone}</span>
                    </a>
                  )}
                </div>

                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'saffron') {
            return (
              <section className="bg-[#FCF7F2] dark:bg-[#191310] border border-[#E9D6C5] dark:border-orange-900/45 rounded-3xl overflow-hidden shadow-[0_3px_14px_rgba(154,52,18,0.06)] dark:shadow-none">
                <div className="p-4 sm:p-5 border-l-[6px] border-l-[#C2410C] border-b border-b-[#E9D6C5] dark:border-b-orange-900/40 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold uppercase tracking-[0.14em] ${
                          isCurrentChannelEnabled
                            ? 'text-[#C2410C] dark:text-orange-400'
                            : 'text-[#8C7A6F] dark:text-[#A39287]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-[#C2410C] dark:bg-orange-400' : 'bg-[#A39287]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Kitchen Open' : 'Orders Paused'}</span>
                      </span>
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#431407] dark:text-[#FFF3EB] leading-[1.4] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    <div className="px-2.5 py-1.5 rounded-xl bg-[#C2410C]/10 dark:bg-orange-500/15 border border-[#C2410C]/20 dark:border-orange-500/25 text-center shrink-0">
                      <p className="font-mono text-sm font-extrabold text-[#9A3412] dark:text-orange-300 leading-none tabular-nums">
                        {String(allowedMenuItems.length).padStart(2, '0')}
                      </p>
                      <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#9A3412]/80 dark:text-orange-300/80 mt-0.5 leading-none">
                        Dishes
                      </p>
                    </div>
                  </div>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7C5340] dark:text-[#C8A896]">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-[#9A3412] dark:text-orange-300 hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#694433] dark:text-[#DFC4B5] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'lavender') {
            const plumMonogram = (restaurant.name || 'M').trim().slice(0, 1).toUpperCase();
            return (
              <section className="bg-[#F7F5FC] dark:bg-[#15121D] border border-[#E2DAF2] dark:border-violet-900/50 rounded-3xl overflow-hidden shadow-[0_3px_16px_rgba(76,29,149,0.06)] dark:shadow-none">
                <div className="p-4 sm:p-5 flex items-start gap-3.5 sm:gap-4 border-b border-[#E5DEF4] dark:border-violet-900/40">
                  <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gradient-to-br from-[#4C1D95] to-[#6D28D9] text-white flex items-center justify-center shadow-sm shrink-0">
                    <span className="font-display text-2xl sm:text-3xl font-extrabold leading-none">
                      {plumMonogram}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                          isCurrentChannelEnabled
                            ? 'bg-[#6D28D9]/12 dark:bg-violet-500/20 text-[#5B21B6] dark:text-violet-300'
                            : 'bg-black/5 dark:bg-white/[0.06] text-[#7A7188] dark:text-[#A39AB2]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-[#6D28D9] dark:bg-violet-400' : 'bg-[#9CA3AF]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Now' : 'Orders Paused'}</span>
                      </span>
                      <span className="font-mono text-[10.5px] font-semibold text-[#75648E] dark:text-[#A798C2] tabular-nums">
                        {allowedMenuItems.length} items
                      </span>
                    </div>

                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#2E1065] dark:text-[#F5F1FD] leading-[1.4] break-words">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs font-medium text-[#6B5B85] dark:text-[#B3A4CE] leading-[1.55] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#54466C] dark:text-[#CFC4E3] leading-[1.85] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}

                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-[#201A2C] border border-[#DDD4F0] dark:border-violet-800/60 text-xs font-mono font-semibold text-[#5B21B6] dark:text-violet-300 hover:border-[#6D28D9] transition-colors tabular-nums"
                      >
                        <Phone className="w-3 h-3 shrink-0" />
                        <span>{cleanShopPhone}</span>
                      </a>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'citrus') {
            return (
              <section className="bg-[#FFFBEF] dark:bg-[#1B170F] border border-[#F1DFAA] dark:border-amber-900/45 rounded-3xl overflow-hidden shadow-[0_3px_14px_rgba(180,120,10,0.08)] dark:shadow-none">
                <div className="bg-[#F5C542] dark:bg-[#C99B20] px-4 py-4 sm:px-5 sm:py-5 text-[#2B2118] space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#2B2118]/12 text-[10px] font-mono font-extrabold uppercase tracking-[0.14em] text-[#2B2118]">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-700' : 'bg-[#6B5A45]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Now' : 'Orders Paused'}</span>
                      </span>
                      <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#2B2118] leading-[1.35] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-xs font-mono font-extrabold text-[#2B2118] hover:bg-white transition-colors tabular-nums shadow-xs shrink-0"
                      >
                        <Phone className="w-3 h-3 text-[#B45309] shrink-0" />
                        <span className="hidden sm:inline">{cleanShopPhone}</span>
                        <span className="sm:hidden">Call</span>
                      </a>
                    )}
                  </div>

                  {(restaurant.cuisine || restaurant.city) && (
                    <p className="text-xs font-bold text-[#4A3820] leading-[1.55] break-words">
                      {restaurant.cuisine}
                      {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                      {restaurant.city}
                    </p>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs font-medium text-[#3D2E1B] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'obsidian') {
            return (
              <section className="bg-[#F0F8F8] dark:bg-[#0D191B] border border-[#CBE4E2] dark:border-teal-900/55 rounded-3xl overflow-hidden shadow-[0_3px_16px_rgba(15,118,110,0.08)] dark:shadow-none">
                <div className="bg-gradient-to-br from-[#0F766E] to-[#115E59] dark:from-[#115E59] dark:to-[#0C3F3C] px-4 py-4 sm:px-5 sm:py-5 rounded-b-[28px] text-white space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-teal-100">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-teal-200' : 'bg-white/45'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Now' : 'Orders Paused'}</span>
                      </span>
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-[1.4] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    <div className="w-12 h-12 rounded-full bg-white/15 border border-white/25 flex flex-col items-center justify-center shrink-0">
                      <span className="font-mono text-xs font-extrabold leading-none tabular-nums">
                        {String(allowedMenuItems.length).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[8px] font-semibold uppercase tracking-wider text-teal-100 mt-0.5 leading-none">
                        Items
                      </span>
                    </div>
                  </div>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-teal-50/90">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-white hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-teal-50/90 leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('grid')}
              </section>
            );
          }

          if (activeMenuDesign === 'espresso') {
            return (
              <section className="bg-[#F6F1EA] dark:bg-[#181410] border border-[#DED2C2] dark:border-stone-700/60 rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(62,39,35,0.06)] dark:shadow-none">
                <div className="px-4 py-5 sm:px-6 sm:py-6 border-b border-[#DED2C2] dark:border-stone-700/60">
                  <div className="border-y border-[#BFA98E] dark:border-stone-600 py-4 flex flex-col items-center text-center space-y-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#7A5C48] dark:text-[#C4A688]">
                      {isCurrentChannelEnabled ? 'Open · House Menu' : 'Orders Paused'}
                    </span>

                    <h1 className="font-display text-2xl sm:text-[26px] font-extrabold text-[#3E2723] dark:text-[#F5EADC] leading-[1.4] break-words max-w-md">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs font-medium text-[#6D4C41] dark:text-[#C8B29D] leading-[1.55] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#5D4037] dark:text-[#D8C5B2] leading-[1.85] whitespace-pre-wrap break-words max-w-md">
                        {restaurant.tagline}
                      </p>
                    )}

                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-[#241E18] border border-[#D4C3AE] dark:border-stone-600 text-xs font-mono font-semibold text-[#3E2723] dark:text-[#F0E1CE] hover:border-[#6D4C41] transition-colors tabular-nums"
                      >
                        <Phone className="w-3 h-3 text-[#8D6E63] dark:text-[#D7B899] shrink-0" />
                        <span>{cleanShopPhone}</span>
                      </a>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'monochrome') {
            return (
              <section className="bg-white dark:bg-[#0C0C0D] border border-[#0A0A0A] dark:border-white/75 rounded-none overflow-hidden">
                <div className="px-4 py-5 sm:px-6 sm:py-6 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[#0A0A0A]/65 dark:text-white/60">
                    <span>{isCurrentChannelEnabled ? 'OPEN / MENU' : 'ORDERS PAUSED'}</span>
                    <span className="tabular-nums">{String(allowedMenuItems.length).padStart(2, '0')} ITEMS</span>
                  </div>

                  <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-[#0A0A0A] dark:text-white leading-[1.3] break-words">
                    {restaurant.name}
                  </h1>

                  {restaurant.tagline && (
                    <p className="text-xs text-[#3F3F46] dark:text-[#C4C4CC] leading-[1.85] whitespace-pre-wrap break-words max-w-lg">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                <div className="border-t border-[#0A0A0A] dark:border-white/40 grid grid-cols-2 divide-x divide-[#0A0A0A] dark:divide-white/40 text-xs">
                  <div className="px-4 py-2.5 text-[#0A0A0A] dark:text-white font-medium leading-[1.5] truncate">
                    {restaurant.cuisine || restaurant.city ? (
                      <>
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </>
                    ) : (
                      'House Selection'
                    )}
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-end">
                    {cleanShopPhone ? (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 font-mono font-bold text-[#0A0A0A] dark:text-white hover:underline tabular-nums"
                      >
                        <Phone className="w-3 h-3 shrink-0" />
                        <span>{cleanShopPhone}</span>
                      </a>
                    ) : (
                      <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#0A0A0A]/55 dark:text-white/55">
                        Dine & Order
                      </span>
                    )}
                  </div>
                </div>

                <div className="border-t border-[#0A0A0A] dark:border-white/40">
                  {renderTableAndStaffBar('default')}
                </div>
              </section>
            );
          }

          if (activeMenuDesign === 'jade') {
            return (
              <section className="bg-[#FBF6EF] dark:bg-[#191211] border border-[#C8A252] dark:border-[#C8A252]/55 rounded-2xl overflow-hidden shadow-[0_3px_16px_rgba(140,29,24,0.08)] dark:shadow-none">
                <div className="bg-[#8C1D18] dark:bg-[#7A1814] border-b border-[#C8A252] px-4 py-2 sm:px-5 flex items-center justify-between gap-2 text-[#FBF6EF]">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isCurrentChannelEnabled ? 'bg-[#F0D284]' : 'bg-white/45'
                      }`}
                    />
                    <span>{isCurrentChannelEnabled ? 'Open · House Kitchen' : 'Orders Paused'}</span>
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#F0D284] tabular-nums">
                    {String(allowedMenuItems.length).padStart(2, '0')} DISHES
                  </span>
                </div>

                <div className="p-4 sm:p-5 flex flex-col items-center text-center space-y-2 border-b border-[#E0CEAC] dark:border-[#C8A252]/30">
                  <h1 className="font-display text-2xl sm:text-[26px] font-extrabold text-[#4A1715] dark:text-[#FCEFE3] leading-[1.4] break-words max-w-md">
                    {restaurant.name}
                  </h1>

                  <div className="flex items-center gap-2 w-full max-w-[160px]">
                    <div className="flex-1 h-px bg-[#C8A252]/65" />
                    <span className="w-1.5 h-1.5 rotate-45 bg-[#C8A252]" />
                    <div className="flex-1 h-px bg-[#C8A252]/65" />
                  </div>

                  {(restaurant.cuisine || restaurant.city) && (
                    <p className="text-xs font-medium text-[#7B4D3F] dark:text-[#D5B89E] leading-[1.55] break-words">
                      {restaurant.cuisine}
                      {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                      {restaurant.city}
                    </p>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#643A2F] dark:text-[#E5CFB9] leading-[1.85] whitespace-pre-wrap break-words max-w-md">
                      {restaurant.tagline}
                    </p>
                  )}

                  {cleanShopPhone && (
                    <a
                      href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white dark:bg-[#241A18] border border-[#C8A252]/75 text-xs font-mono font-semibold text-[#8C1D18] dark:text-[#F0D284] hover:border-[#8C1D18] transition-colors tabular-nums"
                    >
                      <Phone className="w-3 h-3 shrink-0" />
                      <span>{cleanShopPhone}</span>
                    </a>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'indigo') {
            return (
              <section className="bg-[#F4F4FC] dark:bg-[#111221] border border-[#D7D9F2] dark:border-indigo-900/50 rounded-3xl overflow-hidden shadow-[0_3px_14px_rgba(49,46,129,0.06)] dark:shadow-none">
                <div className="p-4 sm:p-5 flex items-stretch gap-3.5 sm:gap-4 border-b border-[#DCDFF5] dark:border-indigo-900/45">
                  <div className="w-16 sm:w-18 rounded-2xl bg-[#312E81] dark:bg-[#4338CA] text-white flex flex-col items-center justify-center p-2 shrink-0">
                    <span className="font-mono text-lg font-extrabold leading-none tabular-nums">
                      {String(allowedMenuItems.length).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-[8.5px] font-bold uppercase tracking-[0.14em] text-indigo-200 mt-1 leading-none">
                      Menu
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider ${
                          isCurrentChannelEnabled
                            ? 'text-[#4338CA] dark:text-indigo-300'
                            : 'text-[#737694] dark:text-[#989CB8]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-500' : 'bg-[#9499A6]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Now' : 'Orders Paused'}</span>
                      </span>

                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1B1D33] border border-[#D4D7F0] dark:border-indigo-800/60 text-[11px] font-mono font-semibold text-[#312E81] dark:text-indigo-200 hover:border-[#4338CA] transition-colors tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>

                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E1B4B] dark:text-[#F0F1FE] leading-[1.4] break-words">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city) && (
                      <p className="text-xs font-medium text-[#585C84] dark:text-[#A5A8C9] leading-[1.55] break-words">
                        {restaurant.cuisine}
                        {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                        {restaurant.city}
                      </p>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#434669] dark:text-[#C5C8E4] leading-[1.85] whitespace-pre-wrap break-words pt-0.5">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'sand') {
            return (
              <section className="bg-[#F5F2EC] dark:bg-[#161513] border border-[#DED8CE] dark:border-stone-700/60 rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(63,58,50,0.05)] dark:shadow-none">
                <div className="px-4 py-5 sm:px-6 sm:py-6 border-b border-[#DED8CE] dark:border-stone-700/60 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.18em] ${
                          isCurrentChannelEnabled
                            ? 'text-[#6E5636] dark:text-[#D5BC99]'
                            : 'text-[#847C70] dark:text-[#A39B8F]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-[#9C9488]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Today' : 'Orders Paused'}</span>
                      </span>

                      <h1 className="font-display text-2xl sm:text-[26px] font-extrabold text-[#2F2A24] dark:text-[#F5F1EA] leading-[1.38] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <p className="font-mono text-xs font-bold text-[#6E5636] dark:text-[#D5BC99] tabular-nums">
                        {String(allowedMenuItems.length).padStart(2, '0')} items
                      </p>
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FCFBF8] dark:bg-[#22201C] border border-[#D8D1C4] dark:border-stone-600 text-[11px] font-mono font-semibold text-[#3F3A32] dark:text-[#EAE3D7] hover:border-[#8A6D46] transition-colors tabular-nums"
                        >
                          <Phone className="w-3 h-3 text-[#8A6D46] dark:text-[#D5BC99] shrink-0" />
                          <span className="hidden sm:inline">{cleanShopPhone}</span>
                          <span className="sm:hidden">Call</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {(restaurant.cuisine || restaurant.city || restaurant.tagline) && (
                    <div className="pt-2.5 border-t border-[#E0D9CD] dark:border-stone-700/50 space-y-1">
                      {(restaurant.cuisine || restaurant.city) && (
                        <p className="text-xs font-medium text-[#6B6254] dark:text-[#B8AFA0] leading-[1.55] break-words">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </p>
                      )}
                      {restaurant.tagline && (
                        <p className="text-xs text-[#544D42] dark:text-[#D4CCC0] leading-[1.85] whitespace-pre-wrap break-words">
                          {restaurant.tagline}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'olive') {
            return (
              <section className="bg-[#F8F7F2] dark:bg-[#171813] border border-[#DDDCD0] dark:border-stone-700/60 rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(77,93,46,0.06)] dark:shadow-none">
                <div className="p-4 sm:p-5 space-y-2.5 border-b border-[#E0DFD4] dark:border-stone-700/50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="w-11 h-11 rounded-2xl bg-[#4D5D2E] dark:bg-[#9CB268] text-[#F8F7F2] dark:text-[#171813] flex items-center justify-center font-display text-lg font-extrabold shrink-0">
                        {(restaurant.name || 'M').trim().slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#2B311D] dark:text-[#F2F0E8] leading-[1.38] break-words">
                          {restaurant.name}
                        </h1>
                        {(restaurant.cuisine || restaurant.city) && (
                          <p className="text-xs font-medium text-[#606B47] dark:text-[#B4C28E] leading-[1.55] break-words">
                            {restaurant.cuisine}
                            {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                            {restaurant.city}
                          </p>
                        )}
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider shrink-0 ${
                        isCurrentChannelEnabled
                          ? 'bg-[#4D5D2E]/10 dark:bg-[#9CB268]/20 text-[#4D5D2E] dark:text-[#C4D695]'
                          : 'bg-black/5 dark:bg-white/[0.06] text-[#7A7B72] dark:text-[#A3A49B]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-[#4D5D2E] dark:bg-[#9CB268]' : 'bg-[#94958C]'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Open' : 'Paused'}</span>
                    </span>
                  </div>

                  {restaurant.tagline && (
                    <p className="text-xs text-[#4F5443] dark:text-[#CECEC3] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {cleanShopPhone && (
                      <a
                        href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-[#22241C] border border-[#D8D7CA] dark:border-stone-600 text-xs font-mono font-semibold text-[#2B311D] dark:text-[#F2F0E8] hover:border-[#4D5D2E] transition-colors tabular-nums"
                      >
                        <Phone className="w-3 h-3 text-[#4D5D2E] dark:text-[#9CB268] shrink-0" />
                        <span>{cleanShopPhone}</span>
                      </a>
                    )}
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#4D5D2E]/8 dark:bg-white/[0.06] font-mono text-[11px] font-semibold text-[#4D5D2E] dark:text-[#C4D695] tabular-nums">
                      {allowedMenuItems.length} dishes
                    </span>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'vermilion') {
            const sealChar = (restaurant.name || 'M').trim().slice(0, 1).toUpperCase();
            return (
              <section className="bg-[#FBF8F3] dark:bg-[#181312] border border-[#E6DDD1] dark:border-stone-700/60 rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(217,56,41,0.06)] dark:shadow-none">
                <div className="p-4 sm:p-5 border-b border-[#1C1917]/15 dark:border-white/[0.12] space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] ${
                          isCurrentChannelEnabled
                            ? 'text-[#D93829] dark:text-[#FF786B]'
                            : 'text-[#78716C] dark:text-[#A8A29E]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-[#D93829] dark:bg-[#FF786B]' : 'bg-[#A8A29E]'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Open Counter' : 'Orders Paused'}</span>
                      </span>

                      <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#1C1917] dark:text-[#FBF8F3] leading-[1.35] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-lg border-2 border-[#D93829] bg-[#D93829]/8 text-[#D93829] dark:text-[#FF786B] flex flex-col items-center justify-center shrink-0">
                      <span className="font-display text-lg font-black leading-none">
                        {sealChar}
                      </span>
                      <span className="font-mono text-[8px] font-bold leading-none mt-0.5 tabular-nums">
                        {String(allowedMenuItems.length).padStart(2, '0')}
                      </span>
                    </div>
                  </div>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E] dark:text-[#C8BEB5]">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-bold text-[#D93829] dark:text-[#FF786B] hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#44403C] dark:text-[#D6CEC7] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'copper') {
            return (
              <section className="bg-[#FAF6F1] dark:bg-[#161210] border border-[#E5D7C8] dark:border-stone-700/60 border-t-[4px] border-t-[#B4532A] dark:border-t-[#E0895F] rounded-3xl overflow-hidden shadow-[0_3px_14px_rgba(180,83,42,0.07)] dark:shadow-none">
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] ${
                          isCurrentChannelEnabled
                            ? 'text-[#B4532A] dark:text-[#E0895F]'
                            : 'text-[#8C7A6B] dark:text-[#A39387]'
                        }`}
                      >
                        <span className="inline-block w-1.5 h-1.5 rotate-45 bg-current shrink-0" />
                        <span>{isCurrentChannelEnabled ? 'Kitchen Open' : 'Orders Paused'}</span>
                      </span>

                      <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#2B1D16] dark:text-[#F7EFE7] leading-[1.35] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    <div className="w-12 h-12 rounded-full border border-[#B4532A]/60 dark:border-[#E0895F]/60 bg-white dark:bg-[#221B17] text-[#B4532A] dark:text-[#E0895F] flex flex-col items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(180,83,42,0.1)] dark:shadow-none">
                      <span className="font-mono text-sm font-black leading-none tabular-nums">
                        {allowedMenuItems.length}
                      </span>
                      <span className="font-mono text-[8px] font-bold uppercase tracking-wider leading-none mt-0.5 opacity-80">
                        Items
                      </span>
                    </div>
                  </div>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B5446] dark:text-[#C7B6A8] border-y border-dashed border-[#B4532A]/30 dark:border-[#E0895F]/25 py-2">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-bold text-[#B4532A] dark:text-[#E0895F] hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#544034] dark:text-[#D5C7BB] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}

                  {restaurant.coverImage && (
                    <div className="relative h-28 sm:h-36 w-full rounded-t-[24px] rounded-b-xl overflow-hidden border border-[#E5D7C8] dark:border-stone-700/55 bg-[#EFE1D2] dark:bg-[#2A201B]">
                      <FoodImage
                        src={restaurant.coverImage}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'harbor') {
            const harborInitial = (restaurant.name || 'H').trim().slice(0, 1).toUpperCase();
            return (
              <section className="bg-[#F4F8FA] dark:bg-[#0C161B] border border-[#CFE0E6] dark:border-slate-700/60 rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(15,92,115,0.06)] dark:shadow-none">
                <div className="relative p-4 sm:p-5 bg-gradient-to-br from-white via-[#F9FCFD] to-[#E2F1F5] dark:from-[#122027] dark:via-[#101C22] dark:to-[#17323D] border-b border-[#CFE0E6] dark:border-slate-700/55 space-y-3">
                  <div className="flex items-start gap-3.5">
                    <div className="w-13 h-13 rounded-2xl border-2 border-[#0F5C73]/25 dark:border-[#5CC1D8]/35 bg-white dark:bg-[#0C161B] p-1 shrink-0">
                      <div className="w-full h-full rounded-xl bg-[#0F5C73] dark:bg-[#5CC1D8] text-white dark:text-[#0C161B] flex items-center justify-center font-display text-xl font-black">
                        {harborInitial}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] ${
                            isCurrentChannelEnabled
                              ? 'bg-[#0F5C73]/10 dark:bg-[#5CC1D8]/15 text-[#0F5C73] dark:text-[#5CC1D8]'
                              : 'bg-slate-200/80 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isCurrentChannelEnabled
                                ? 'bg-[#0F5C73] dark:bg-[#5CC1D8]'
                                : 'bg-slate-400'
                            }`}
                          />
                          <span>{isCurrentChannelEnabled ? 'Fresh Daily' : 'Orders Paused'}</span>
                        </span>
                        <span className="font-mono text-[10px] font-bold text-[#497280] dark:text-[#8FB8C6] tabular-nums">
                          {allowedMenuItems.length} dishes
                        </span>
                      </div>

                      <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#0D2229] dark:text-[#ECF6F9] leading-[1.35] break-words">
                        {restaurant.name}
                      </h1>
                    </div>
                  </div>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#3C606D] dark:text-[#A9CAD6]">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-bold text-[#0F5C73] dark:text-[#5CC1D8] hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#304F5A] dark:text-[#BED7E0] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'pistachio') {
            return (
              <section className="bg-[#F5FAF4] dark:bg-[#121812] border border-[#CBE0CC] dark:border-emerald-900/50 rounded-3xl overflow-hidden shadow-[0_3px_14px_rgba(46,125,79,0.06)] dark:shadow-none">
                <div className="h-2.5 w-full bg-[repeating-linear-gradient(90deg,#2E7D4F_0,#2E7D4F_18px,#FFFFFF_18px,#FFFFFF_36px)] dark:bg-[repeating-linear-gradient(90deg,#7BD49A_0,#7BD49A_18px,#1A241B_18px,#1A241B_36px)]" />
                <div className="p-4 sm:p-5 text-center space-y-2.5 bg-white dark:bg-[#1A241B] border-b border-[#CBE0CC] dark:border-emerald-900/45">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F4E8] dark:bg-[#223526] text-[#2E7D4F] dark:text-[#7BD49A] font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isCurrentChannelEnabled ? 'bg-[#2E7D4F] dark:bg-[#7BD49A]' : 'bg-stone-400'
                      }`}
                    />
                    <span>{isCurrentChannelEnabled ? 'Fresh Scoops & More' : 'Orders Paused'}</span>
                  </div>

                  <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#1C3B26] dark:text-[#ECF8EE] leading-[1.35] break-words">
                    {restaurant.name}
                  </h1>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#436B4F] dark:text-[#A9CEB0]">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-bold text-[#2E7D4F] dark:text-[#7BD49A] hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#3C5C45] dark:text-[#C0DCC5] leading-[1.85] whitespace-pre-wrap break-words max-w-md mx-auto">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'amber') {
            return (
              <section className="bg-white dark:bg-[#1D1A17] border border-[#E6DAC6] dark:border-stone-700/60 rounded-3xl overflow-hidden shadow-[0_3px_16px_rgba(26,23,20,0.08)] dark:shadow-none">
                <div className="relative bg-[#1A1714] text-[#FBF6EC] p-4 sm:p-5 overflow-hidden">
                  {restaurant.coverImage && (
                    <>
                      <FoodImage
                        src={restaurant.coverImage}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#1A1714]/95 via-[#1A1714]/85 to-[#1A1714]/65 pointer-events-none" />
                    </>
                  )}
                  <div className="relative border-l-[3px] border-[#E5A13E] pl-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#F3C068]">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isCurrentChannelEnabled
                                ? 'bg-[#E5A13E] shadow-[0_0_8px_rgba(229,161,62,0.85)]'
                                : 'bg-stone-500'
                            }`}
                          />
                          <span>{isCurrentChannelEnabled ? 'Tonight Open' : 'Orders Paused'}</span>
                        </span>

                        <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#FBF6EC] leading-[1.35] break-words">
                          {restaurant.name}
                        </h1>
                      </div>

                      <span className="px-2 py-1 rounded-md border border-[#E5A13E]/45 bg-[#E5A13E]/12 font-mono text-[10px] font-extrabold text-[#F3C068] tabular-nums shrink-0">
                        {allowedMenuItems.length}
                      </span>
                    </div>

                    {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#E4D7C5]">
                        {(restaurant.cuisine || restaurant.city) && (
                          <span className="font-medium leading-[1.55]">
                            {restaurant.cuisine}
                            {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                            {restaurant.city}
                          </span>
                        )}
                        {cleanShopPhone && (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#F3C068] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#D5C6B2] leading-[1.85] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'berry') {
            const berryInitial = (restaurant.name || 'B').trim().slice(0, 1).toUpperCase();
            return (
              <section className="bg-[#FBF5F7] dark:bg-[#181014] border border-[#E7CFD8] dark:border-rose-900/45 rounded-3xl overflow-hidden shadow-[0_3px_14px_rgba(123,30,67,0.06)] dark:shadow-none">
                <div className="p-4 sm:p-5 bg-white dark:bg-[#24171E] border-b border-[#E7CFD8] dark:border-rose-900/40 flex items-center gap-3.5 sm:gap-4">
                  <div className="w-18 h-24 sm:w-22 sm:h-28 rounded-2xl overflow-hidden border border-[#E7CFD8] dark:border-rose-900/50 bg-[#F2E0E7] dark:bg-[#3A222E] shrink-0 flex items-center justify-center">
                    {restaurant.coverImage ? (
                      <FoodImage
                        src={restaurant.coverImage}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover object-center"
                      />
                    ) : (
                      <span className="font-display text-3xl font-black text-[#7B1E43] dark:text-[#F07AA7]">
                        {berryInitial}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.15em] ${
                        isCurrentChannelEnabled
                          ? 'text-[#7B1E43] dark:text-[#F07AA7]'
                          : 'text-[#8C6D79] dark:text-[#B395A1]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-[#7B1E43] dark:bg-[#F07AA7]' : 'bg-stone-400'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Now Pouring' : 'Orders Paused'}</span>
                    </span>

                    <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#3A1624] dark:text-[#FBF0F4] leading-[1.35] break-words">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E4455] dark:text-[#D5B6C3]">
                        {(restaurant.cuisine || restaurant.city) && (
                          <span className="font-medium leading-[1.55]">
                            {restaurant.cuisine}
                            {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                            {restaurant.city}
                          </span>
                        )}
                        {cleanShopPhone && (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#7B1E43] dark:text-[#F07AA7] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#593443] dark:text-[#E1C8D2] leading-[1.8] whitespace-pre-wrap break-words line-clamp-3">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'cocoa') {
            return (
              <section className="bg-[#F7F3ED] dark:bg-[#161411] border-2 border-[#5B3A29]/25 dark:border-[#D9A787]/25 rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(91,58,41,0.06)] dark:shadow-none">
                <div className="p-2 sm:p-2.5 bg-white dark:bg-[#221E19] border-b border-[#DDD2C3] dark:border-stone-700/55">
                  <div className="rounded-xl border border-dashed border-[#5B3A29]/35 dark:border-[#D9A787]/35 p-3.5 sm:p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C644E] dark:text-[#D9A787]">
                          {restaurant.cuisine || 'Wood-Fired Kitchen'}
                        </span>
                        <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#3E271B] dark:text-[#F4EAE0] leading-[1.35] break-words">
                          {restaurant.name}
                        </h1>
                      </div>

                      <div className="rounded-lg bg-[#5B3A29] dark:bg-[#D9A787] text-[#FAF5EE] dark:text-[#161411] px-2.5 py-1.5 text-center shrink-0">
                        <span className="block font-mono text-[9px] font-extrabold uppercase tracking-wider leading-none">
                          {isCurrentChannelEnabled ? 'Open' : 'Paused'}
                        </span>
                        <span className="block font-mono text-sm font-black leading-none mt-1 tabular-nums">
                          {allowedMenuItems.length}
                        </span>
                      </div>
                    </div>

                    {(restaurant.city || cleanShopPhone) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B5344] dark:text-[#C8B5A5]">
                        {restaurant.city && (
                          <span className="font-medium leading-[1.55]">{restaurant.city}</span>
                        )}
                        {cleanShopPhone && (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#C2412D] dark:text-[#F28B77] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#543E32] dark:text-[#D9CBBF] leading-[1.85] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'mint') {
            const teaInitial = (restaurant.name || 'T').trim().slice(0, 1).toUpperCase();
            return (
              <section className="bg-[#F2F8F7] dark:bg-[#0F1616] border border-[#CFE2DF] dark:border-teal-900/50 rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(31,110,102,0.06)] dark:shadow-none">
                <div className="bg-white dark:bg-[#162121] border-b border-[#CFE2DF] dark:border-teal-900/45">
                  <div className="h-1.5 w-full bg-[#1F6E66] dark:bg-[#66C9BE]" />
                  <div className="p-4 sm:p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] ${
                            isCurrentChannelEnabled
                              ? 'text-[#1F6E66] dark:text-[#66C9BE]'
                              : 'text-[#6A8480] dark:text-[#8DA8A4]'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          <span>{isCurrentChannelEnabled ? 'Tea House Open' : 'Orders Paused'}</span>
                        </span>

                        <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#163A36] dark:text-[#E7F5F3] leading-[1.35] break-words">
                          {restaurant.name}
                        </h1>
                      </div>

                      <div className="w-11 h-11 rotate-45 rounded-lg border-2 border-[#1F6E66]/55 dark:border-[#66C9BE]/55 bg-[#F2F8F7] dark:bg-[#0F1616] flex items-center justify-center shrink-0 mr-1">
                        <span className="-rotate-45 font-display text-lg font-black text-[#1F6E66] dark:text-[#66C9BE]">
                          {teaInitial}
                        </span>
                      </div>
                    </div>

                    {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#456864] dark:text-[#A4C7C3]">
                        {(restaurant.cuisine || restaurant.city) && (
                          <span className="font-medium leading-[1.55]">
                            {restaurant.cuisine}
                            {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                            {restaurant.city}
                          </span>
                        )}
                        {cleanShopPhone && (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#1F6E66] dark:text-[#66C9BE] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#385854] dark:text-[#BBD7D4] leading-[1.85] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'bronze') {
            return (
              <section className="bg-[#FFFBF2] dark:bg-[#181512] border-2 border-[#1B2430]/80 dark:border-[#FF8B52]/40 rounded-2xl overflow-hidden shadow-[0_4px_0_rgba(27,36,48,0.12)] dark:shadow-none">
                <div className="h-2.5 w-full bg-[repeating-linear-gradient(90deg,#1B2430_0,#1B2430_14px,#FFFBF2_14px,#FFFBF2_28px)] dark:bg-[repeating-linear-gradient(90deg,#FF8B52_0,#FF8B52_14px,#181512_14px,#181512_28px)]" />
                <div className="bg-[#E65D1F] dark:bg-[#231D18] text-white dark:text-[#FFF8EB] p-4 sm:p-5 space-y-2.5 border-b-2 border-[#1B2430]/80 dark:border-[#FF8B52]/35">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="font-mono text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#FFF3D6] dark:text-[#FF9E6B]">
                        {restaurant.cuisine || 'Classic Diner'}
                      </span>
                      <h1 className="font-display text-2xl sm:text-[26px] font-black text-white dark:text-[#FFF8EB] leading-[1.35] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    <span className="-rotate-2 px-2.5 py-1 rounded-md bg-[#1B2430] dark:bg-[#FF8B52] text-[#FFFBF2] dark:text-[#181512] font-mono text-[10px] font-black uppercase tracking-wider shrink-0 border border-white/25">
                      {isCurrentChannelEnabled ? 'Open' : 'Paused'}
                    </span>
                  </div>

                  {(restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/90 dark:text-[#E5D7C4]">
                      {restaurant.city && (
                        <span className="font-semibold leading-[1.55]">{restaurant.city}</span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-extrabold text-[#FFF3D6] dark:text-[#FF9E6B] hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-white/95 dark:text-[#EADECD] leading-[1.85] whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'terracotta') {
            const clayInitial = (restaurant.name || 'D').trim().slice(0, 1).toUpperCase();
            return (
              <section className="bg-[#FAF4EE] dark:bg-[#171210] border border-[#E5D3C5] dark:border-stone-700/60 rounded-3xl overflow-hidden shadow-[0_3px_14px_rgba(184,93,59,0.06)] dark:shadow-none">
                <div className="px-4 pt-4 pb-0 sm:px-5 sm:pt-5 bg-white dark:bg-[#231B17] border-b border-[#E5D3C5] dark:border-stone-700/50 flex items-end justify-between gap-3.5">
                  <div className="min-w-0 flex-1 pb-4 space-y-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.15em] ${
                        isCurrentChannelEnabled
                          ? 'text-[#B85D3B] dark:text-[#E89270]'
                          : 'text-[#8E776B] dark:text-[#AC968B]'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>{isCurrentChannelEnabled ? 'Open Today' : 'Orders Paused'}</span>
                    </span>

                    <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#33211A] dark:text-[#FAF0E8] leading-[1.35] break-words">
                      {restaurant.name}
                    </h1>

                    {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E5042] dark:text-[#D1B8AA]">
                        {(restaurant.cuisine || restaurant.city) && (
                          <span className="font-medium leading-[1.55]">
                            {restaurant.cuisine}
                            {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                            {restaurant.city}
                          </span>
                        )}
                        {cleanShopPhone && (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#B85D3B] dark:text-[#E89270] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#593E33] dark:text-[#DFCCC0] leading-[1.8] whitespace-pre-wrap break-words line-clamp-3">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>

                  <div className="w-22 h-26 sm:w-26 sm:h-30 rounded-t-full border border-b-0 border-[#B85D3B]/30 dark:border-[#E89270]/35 bg-[#EFE0D3] dark:bg-[#3A2B24] shrink-0 overflow-hidden flex items-center justify-center">
                    {restaurant.coverImage ? (
                      <FoodImage
                        src={restaurant.coverImage}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover object-center"
                      />
                    ) : (
                      <span className="font-display text-3xl font-black text-[#B85D3B] dark:text-[#E89270]">
                        {clayInitial}
                      </span>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'cobalt') {
            return (
              <section className="bg-[#F6F7FA] dark:bg-[#101319] border border-[#1E40AF]/25 dark:border-[#6B92FF]/30 border-t-[4px] border-t-[#1E40AF] dark:border-t-[#6B92FF] rounded-none overflow-hidden shadow-[0_2px_10px_rgba(17,24,39,0.05)] dark:shadow-none">
                <div className="bg-white dark:bg-[#161B24] px-4 py-4 sm:px-6 sm:py-5 border-b border-[#111827]/15 dark:border-white/[0.12] text-center space-y-2">
                  <div className="flex items-center justify-center gap-3 font-mono text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#1E40AF] dark:text-[#6B92FF]">
                    <span>{isCurrentChannelEnabled ? 'Edition · Open' : 'Orders Paused'}</span>
                    <span className="text-[#111827]/30 dark:text-white/25">|</span>
                    <span className="tabular-nums">{String(allowedMenuItems.length).padStart(2, '0')} Items</span>
                  </div>

                  <h1 className="font-display text-2xl sm:text-[28px] font-black text-[#111827] dark:text-[#F5F7FC] tracking-tight leading-[1.3] break-words">
                    {restaurant.name}
                  </h1>

                  {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#4B5563] dark:text-[#B4BED0] border-t border-[#111827]/10 dark:border-white/[0.08] pt-2">
                      {(restaurant.cuisine || restaurant.city) && (
                        <span className="font-medium leading-[1.55]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </span>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-bold text-[#1E40AF] dark:text-[#6B92FF] hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {restaurant.tagline && (
                    <p className="text-xs text-[#374151] dark:text-[#CAD2E0] leading-[1.85] whitespace-pre-wrap break-words max-w-md mx-auto">
                      {restaurant.tagline}
                    </p>
                  )}
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'atelier') {
            return (
              <section className="bg-[#F8F5EF] dark:bg-[#0E0D0C] border border-[#C8A25A]/50 rounded-[28px] overflow-hidden shadow-[0_12px_36px_rgba(18,17,16,0.12)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
                <div className="relative bg-[#121110] text-[#FBF6EC] p-5 sm:p-7 overflow-hidden">
                  {restaurant.coverImage && (
                    <>
                      <FoodImage
                        src={restaurant.coverImage}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-[#0E0D0C]/85 via-[#121110]/78 to-[#121110]/96 pointer-events-none" />
                    </>
                  )}
                  {/* Ornamental Champagne Gold Double Frame */}
                  <div className="relative border border-[#C8A25A]/45 p-1.5 sm:p-2">
                    <div className="relative border border-[#C8A25A]/25 px-4 py-5 sm:px-8 sm:py-6 text-center space-y-3">
                      <span className="absolute -top-px -left-px w-3 h-3 border-t-2 border-l-2 border-[#E3C582]" />
                      <span className="absolute -top-px -right-px w-3 h-3 border-t-2 border-r-2 border-[#E3C582]" />
                      <span className="absolute -bottom-px -left-px w-3 h-3 border-b-2 border-l-2 border-[#E3C582]" />
                      <span className="absolute -bottom-px -right-px w-3 h-3 border-b-2 border-r-2 border-[#E3C582]" />

                      <div className="flex items-center justify-center gap-2.5 font-mono text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.26em] text-[#E3C582]">
                        <span className="w-5 h-px bg-[#C8A25A]/60" />
                        <span>{isCurrentChannelEnabled ? 'Signature Menu' : 'Orders Paused'}</span>
                        <span className="w-5 h-px bg-[#C8A25A]/60" />
                      </div>

                      <h1 className="font-display text-2xl sm:text-[32px] font-black tracking-tight text-[#FBF6EC] leading-[1.3] break-words">
                        {restaurant.name}
                      </h1>

                      <div className="flex items-center justify-center gap-2">
                        <span className="w-10 h-px bg-gradient-to-r from-transparent to-[#C8A25A]/80" />
                        <span className="w-1.5 h-1.5 rotate-45 bg-[#E3C582]" />
                        <span className="w-10 h-px bg-gradient-to-l from-transparent to-[#C8A25A]/80" />
                      </div>

                      {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#DFD2BC]">
                          {(restaurant.cuisine || restaurant.city) && (
                            <span className="font-medium leading-[1.55]">
                              {restaurant.cuisine}
                              {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                              {restaurant.city}
                            </span>
                          )}
                          {cleanShopPhone && (
                            <a
                              href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                              className="inline-flex items-center gap-1 font-mono font-bold text-[#E3C582] hover:underline tabular-nums"
                            >
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{cleanShopPhone}</span>
                            </a>
                          )}
                        </div>
                      )}

                      {restaurant.tagline && (
                        <p className="text-xs sm:text-[13px] text-[#CEC1AB] leading-[1.9] whitespace-pre-wrap break-words max-w-md mx-auto">
                          {restaurant.tagline}
                        </p>
                      )}

                      <div className="pt-1 flex items-center justify-center gap-4 font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#C8A25A]/90">
                        <span className="tabular-nums">{allowedMenuItems.length} Creations</span>
                        <span className="w-1 h-1 rounded-full bg-[#C8A25A]/60" />
                        <span className="tabular-nums">{groupedSections.length} Courses</span>
                      </div>
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'kyoto') {
            return (
              <section className="bg-[#F4F1EA] dark:bg-[#101211] border border-[#D4CFC2] dark:border-emerald-900/45 rounded-[28px] overflow-hidden shadow-[0_10px_32px_rgba(20,74,61,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)]">
                {/* Full-bleed Architectural Sanctuary Cover */}
                <div className="relative h-44 sm:h-54 w-full bg-[#144A3D] overflow-hidden">
                  <FoodImage
                    src={restaurant.coverImage || GENERATED_ASSETS.hero}
                    alt={restaurant.name}
                    fallbackTitle={restaurant.name}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C261F]/80 via-[#0C261F]/25 to-transparent" />
                  <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-[#0C261F]/70 backdrop-blur-md border border-[#E6D5B8]/30 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#F5ECD9] inline-flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-[#7CC4AE]' : 'bg-stone-400'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Sanctuary Open' : 'Orders Paused'}</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#B08D57]/90 backdrop-blur-md font-mono text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-white">
                      {restaurant.cuisine || 'House Selection'}
                    </span>
                  </div>
                </div>

                {/* Floating Alabaster Folio Card */}
                <div className="relative z-10 -mt-10 mx-3 sm:mx-5 mb-3 rounded-2xl bg-white dark:bg-[#171B19] border border-[#DCD7CB] dark:border-white/[0.1] border-l-[4px] border-l-[#144A3D] dark:border-l-[#7CC4AE] shadow-[0_8px_28px_rgba(19,41,35,0.08)] dark:shadow-none overflow-hidden">
                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <h1 className="font-display text-2xl sm:text-[27px] font-black text-[#132923] dark:text-[#F3F0E8] leading-[1.35] break-words">
                          {restaurant.name}
                        </h1>
                        {(restaurant.city || cleanShopPhone) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#546761] dark:text-[#A9BCB5]">
                            {restaurant.city && (
                              <span className="font-medium leading-[1.55]">{restaurant.city}</span>
                            )}
                            {cleanShopPhone && (
                              <a
                                href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                                className="inline-flex items-center gap-1 font-mono font-bold text-[#144A3D] dark:text-[#7CC4AE] hover:underline tabular-nums"
                              >
                                <Phone className="w-3 h-3 shrink-0" />
                                <span>{cleanShopPhone}</span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {restaurant.tagline && (
                      <p className="text-xs sm:text-[12.5px] text-[#455650] dark:text-[#C5D3CE] leading-[1.85] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}

                    {/* Architectural Live Menu Summary Strip */}
                    <div className="grid grid-cols-3 divide-x divide-[#E6E2D8] dark:divide-white/[0.08] border-t border-[#E6E2D8] dark:border-white/[0.08] pt-2.5 text-center">
                      <div>
                        <span className="block font-mono text-sm font-black text-[#144A3D] dark:text-[#7CC4AE] tabular-nums leading-none">
                          {allowedMenuItems.length}
                        </span>
                        <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#7A847F] dark:text-[#96A59F] mt-1">
                          Menu Items
                        </span>
                      </div>
                      <div>
                        <span className="block font-mono text-sm font-black text-[#144A3D] dark:text-[#7CC4AE] tabular-nums leading-none">
                          {groupedSections.length}
                        </span>
                        <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#7A847F] dark:text-[#96A59F] mt-1">
                          Sections
                        </span>
                      </div>
                      <div>
                        <span className="block font-mono text-sm font-black text-[#B08D57] tabular-nums leading-none">
                          {isCurrentChannelEnabled ? 'LIVE' : 'OFF'}
                        </span>
                        <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#7A847F] dark:text-[#96A59F] mt-1">
                          Ordering
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'riviera') {
            return (
              <section className="bg-[#FDFAF4] dark:bg-[#0D1520] border border-[#134E8E]/25 dark:border-[#7CB2F5]/30 rounded-[28px] overflow-hidden shadow-[0_10px_30px_rgba(19,78,142,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.42)]">
                {/* Amalfi Coast Awning Stripe Ribbon */}
                <div className="h-3 w-full bg-[repeating-linear-gradient(90deg,#134E8E_0,#134E8E_20px,#FDFAF4_20px,#FDFAF4_40px)] dark:bg-[repeating-linear-gradient(90deg,#7CB2F5_0,#7CB2F5_20px,#0D1520_20px,#0D1520_40px)]" />

                <div className="p-3.5 sm:p-5 space-y-3.5 bg-white dark:bg-[#142030]">
                  {/* Framed Postcard Cover Image */}
                  <div className="relative h-40 sm:h-50 w-full rounded-2xl overflow-hidden bg-[#134E8E] border border-[#134E8E]/20">
                    <FoodImage
                      src={restaurant.coverImage || GENERATED_ASSETS.hero}
                      alt={restaurant.name}
                      fallbackTitle={restaurant.name}
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D2847]/78 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#FDFAF4]/95 text-[#134E8E] font-mono text-[9.5px] font-black uppercase tracking-[0.14em] inline-flex items-center gap-1.5 shadow-xs">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-[#D89A2B]' : 'bg-stone-400'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Terrace Open' : 'Orders Paused'}</span>
                      </span>
                    </div>
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-[#D89A2B] text-[#0D1520] font-mono text-[9.5px] font-black uppercase tracking-[0.12em] shadow-xs">
                      {allowedMenuItems.length} Dishes
                    </span>
                  </div>

                  {/* Postcard Identity Row */}
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        {restaurant.cuisine && (
                          <span className="font-mono text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#D89A2B]">
                            {restaurant.cuisine}
                          </span>
                        )}
                        <h1 className="font-display text-2xl sm:text-[28px] font-black text-[#102A47] dark:text-[#F6F9FD] leading-[1.32] break-words">
                          {restaurant.name}
                        </h1>
                      </div>

                      {restaurant.city && (
                        <span className="px-2.5 py-1 rounded-lg border border-dashed border-[#134E8E]/35 dark:border-[#7CB2F5]/40 text-[10.5px] font-bold text-[#134E8E] dark:text-[#7CB2F5] shrink-0">
                          {restaurant.city}
                        </span>
                      )}
                    </div>

                    <div className="border-t border-dotted border-[#134E8E]/30 dark:border-[#7CB2F5]/30 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#3C5878] dark:text-[#B9CCE3]">
                      {restaurant.tagline ? (
                        <p className="leading-[1.8] whitespace-pre-wrap break-words flex-1 min-w-[200px]">
                          {restaurant.tagline}
                        </p>
                      ) : (
                        <span className="font-mono text-[10.5px] uppercase tracking-wider opacity-75">
                          Coastal Dining · Fresh Daily
                        </span>
                      )}

                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1 font-mono font-bold text-[#134E8E] dark:text-[#7CB2F5] hover:underline tabular-nums shrink-0"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'nocturne') {
            const nocturneInitial = (restaurant.name || 'N').trim().slice(0, 1).toUpperCase();
            return (
              <section className="bg-[#F7F3F2] dark:bg-[#0D0C10] border border-[#DF9B80]/40 rounded-[28px] overflow-hidden shadow-[0_14px_38px_rgba(17,16,21,0.16)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.5)]">
                <div className="relative bg-[#121116] text-[#FAF4F1] p-5 sm:p-6 overflow-hidden">
                  {/* Soft Rose-Copper Ambient Glow */}
                  <div className="absolute -top-12 -right-12 w-52 h-52 rounded-full bg-[#DF9B80]/18 blur-3xl pointer-events-none" />
                  <div className="absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-[#7A4458]/22 blur-3xl pointer-events-none" />

                  <div className="relative flex items-center gap-4 sm:gap-5">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] text-[#DF9B80]">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled
                              ? 'bg-[#DF9B80] shadow-[0_0_8px_rgba(223,155,128,0.85)]'
                              : 'bg-stone-500'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'After Dark · Open' : 'Orders Paused'}</span>
                      </div>

                      <h1 className="font-display text-2xl sm:text-[30px] font-black text-[#FAF4F1] leading-[1.3] break-words">
                        {restaurant.name}
                      </h1>

                      {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#CFC3BE]">
                          {(restaurant.cuisine || restaurant.city) && (
                            <span className="font-medium leading-[1.55]">
                              {restaurant.cuisine}
                              {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                              {restaurant.city}
                            </span>
                          )}
                          {cleanShopPhone && (
                            <a
                              href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                              className="inline-flex items-center gap-1 font-mono font-bold text-[#F0BFA9] hover:underline tabular-nums"
                            >
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{cleanShopPhone}</span>
                            </a>
                          )}
                        </div>
                      )}

                      {restaurant.tagline && (
                        <p className="text-xs text-[#BFAFB0] leading-[1.85] whitespace-pre-wrap break-words line-clamp-3">
                          {restaurant.tagline}
                        </p>
                      )}
                    </div>

                    {/* Floating Vinyl-Coaster Cover Disc */}
                    <div className="relative w-22 h-22 sm:w-28 sm:h-28 rounded-full p-1 ring-2 ring-[#DF9B80]/55 bg-[#1B1821] shadow-[0_8px_24px_rgba(0,0,0,0.45)] shrink-0">
                      <div className="w-full h-full rounded-full overflow-hidden bg-[#262029] flex items-center justify-center">
                        {restaurant.coverImage ? (
                          <FoodImage
                            src={restaurant.coverImage}
                            alt={restaurant.name}
                            fallbackTitle={restaurant.name}
                            className="w-full h-full object-cover object-center"
                          />
                        ) : (
                          <span className="font-display text-3xl font-black text-[#DF9B80]">
                            {nocturneInitial}
                          </span>
                        )}
                      </div>
                      <span className="absolute bottom-0 right-0 px-1.5 py-0.5 rounded-full bg-[#DF9B80] text-[#121116] font-mono text-[8.5px] font-black tabular-nums leading-none shadow-xs">
                        {allowedMenuItems.length}
                      </span>
                    </div>
                  </div>

                  {/* Subtle Speakeasy Bottom Rule */}
                  <div className="relative mt-4 pt-2.5 border-t border-white/[0.1] flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#C8B2AA]">
                    <span className="tabular-nums">{groupedSections.length} Collections</span>
                    <span className="text-[#DF9B80]">House Selection</span>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'palazzo') {
            const palazzoInitial = (restaurant.name || 'P').trim().slice(0, 1).toUpperCase();
            return (
              <section className="relative bg-gradient-to-br from-[#FAF8F5] via-white to-[#F0EBE3] dark:from-[#1A1714] dark:via-[#1F1C18] dark:to-[#141210] border border-[#9E7342]/45 rounded-[28px] overflow-hidden shadow-[0_12px_36px_rgba(31,28,26,0.09)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
                {/* Outer Double-Bevel Venetian Frame */}
                <div className="p-2.5 sm:p-3">
                  <div className="relative rounded-[20px] border border-[#9E7342]/35 dark:border-[#D8AE78]/30 bg-white/90 dark:bg-[#1D1A17]/90 px-4 py-5 sm:px-7 sm:py-6 text-center space-y-3">
                    {/* Top Venetian Oval Crest */}
                    <div className="flex items-center justify-center gap-3">
                      <span className="h-px flex-1 max-w-[70px] bg-gradient-to-r from-transparent to-[#9E7342]/65 dark:to-[#D8AE78]/65" />
                      <div className="w-12 h-14 rounded-full border-2 border-[#9E7342] dark:border-[#D8AE78] bg-[#FAF6F0] dark:bg-[#141210] p-0.5 flex items-center justify-center shrink-0">
                        <div className="w-full h-full rounded-full border border-[#9E7342]/45 dark:border-[#D8AE78]/45 flex items-center justify-center font-display text-xl font-black text-[#9E7342] dark:text-[#D8AE78]">
                          {palazzoInitial}
                        </div>
                      </div>
                      <span className="h-px flex-1 max-w-[70px] bg-gradient-to-l from-transparent to-[#9E7342]/65 dark:to-[#D8AE78]/65" />
                    </div>

                    <div className="space-y-1.5">
                      <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.26em] text-[#9E7342] dark:text-[#D8AE78]">
                        {isCurrentChannelEnabled ? 'Grand Brasserie' : 'Orders Paused'}
                      </span>
                      <h1 className="font-display text-2xl sm:text-[31px] font-black tracking-tight text-[#1F1C1A] dark:text-[#F7F2EA] leading-[1.3] break-words">
                        {restaurant.name}
                      </h1>
                    </div>

                    {(restaurant.cuisine || restaurant.city || cleanShopPhone) && (
                      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#635648] dark:text-[#CBBBA7]">
                        {(restaurant.cuisine || restaurant.city) && (
                          <span className="font-medium leading-[1.55]">
                            {restaurant.cuisine}
                            {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                            {restaurant.city}
                          </span>
                        )}
                        {cleanShopPhone && (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#9E7342] dark:text-[#D8AE78] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs sm:text-[13px] text-[#52463A] dark:text-[#D8CBBA] leading-[1.9] whitespace-pre-wrap break-words max-w-md mx-auto">
                        {restaurant.tagline}
                      </p>
                    )}

                    {restaurant.coverImage && (
                      <div className="pt-1">
                        <div className="relative h-32 sm:h-42 max-w-lg mx-auto rounded-t-[999px] rounded-b-xl overflow-hidden border border-[#9E7342]/40 bg-[#EAE2D6] dark:bg-[#2A2520]">
                          <FoodImage
                            src={restaurant.coverImage}
                            alt={restaurant.name}
                            fallbackTitle={restaurant.name}
                            className="w-full h-full object-cover object-center"
                          />
                        </div>
                      </div>
                    )}

                    <div className="pt-1 flex items-center justify-center gap-3 font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#9E7342] dark:text-[#D8AE78]">
                      <span className="tabular-nums">{allowedMenuItems.length} Plates</span>
                      <span className="w-1.5 h-1.5 rotate-45 border border-current" />
                      <span className="tabular-nums">{groupedSections.length} Chapters</span>
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'aurora') {
            return (
              <section className="relative rounded-[28px] overflow-hidden border border-[#176B63]/20 dark:border-[#66D6C7]/25 bg-gradient-to-br from-[#EAF4F2] via-[#F3F7F6] to-[#E6F1F5] dark:from-[#0D1A1D] dark:via-[#0B1214] dark:to-[#102227] shadow-[0_12px_34px_rgba(23,107,99,0.09)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
                {/* Full-bleed Atmospheric Glasshouse Cover */}
                <div className="relative h-56 sm:h-68 w-full overflow-hidden bg-[#176B63]">
                  <FoodImage
                    src={restaurant.coverImage || GENERATED_ASSETS.hero}
                    alt={restaurant.name}
                    fallbackTitle={restaurant.name}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A1F21]/70 via-[#0A1F21]/18 to-transparent" />

                  {/* Floating Top Glass Status Bar */}
                  <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-white/82 dark:bg-[#0E181B]/78 backdrop-blur-md border border-white/60 dark:border-white/15 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#112A2E] dark:text-[#ECF8F6] inline-flex items-center gap-1.5 shadow-xs">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled
                            ? 'bg-[#176B63] dark:bg-[#66D6C7] shadow-[0_0_6px_rgba(102,214,199,0.9)]'
                            : 'bg-slate-400'
                        }`}
                      />
                      <span>{isCurrentChannelEnabled ? 'Conservatory Open' : 'Orders Paused'}</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/82 dark:bg-[#0E181B]/78 backdrop-blur-md border border-white/60 dark:border-white/15 font-mono text-[9.5px] font-extrabold text-[#176B63] dark:text-[#66D6C7] tabular-nums shadow-xs">
                      {allowedMenuItems.length} items
                    </span>
                  </div>

                  {/* Floating Frosted-Glass Bottom Identity Overlay */}
                  <div className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4 rounded-2xl bg-white/84 dark:bg-[#0E181B]/82 backdrop-blur-xl border border-white/75 dark:border-white/[0.14] px-4 py-3.5 sm:px-5 sm:py-4 shadow-[0_8px_28px_rgba(17,42,46,0.14)] space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <h1 className="font-display text-2xl sm:text-[28px] font-black text-[#112A2E] dark:text-[#ECF8F6] leading-[1.3] break-words">
                        {restaurant.name}
                      </h1>
                      {restaurant.cuisine && (
                        <span className="px-2 py-0.5 rounded-full bg-[#176B63]/12 dark:bg-[#66D6C7]/15 text-[#176B63] dark:text-[#66D6C7] font-mono text-[9px] font-extrabold uppercase tracking-wider shrink-0 mt-1">
                          {restaurant.cuisine}
                        </span>
                      )}
                    </div>

                    {(restaurant.city || cleanShopPhone) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#3C5B60] dark:text-[#A9C7C9]">
                        {restaurant.city && (
                          <span className="font-medium leading-[1.55]">{restaurant.city}</span>
                        )}
                        {cleanShopPhone && (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#176B63] dark:text-[#66D6C7] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {restaurant.tagline && (
                      <p className="text-xs text-[#2B464A] dark:text-[#C4DCDE] leading-[1.8] whitespace-pre-wrap break-words line-clamp-2">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'deco') {
            const decoInitial = (restaurant.name || 'G').trim().slice(0, 1).toUpperCase();
            return (
              <section className="relative rounded-2xl overflow-hidden bg-[#FBF7EF] dark:bg-[#0B1A20] border border-[#B89143]/55 dark:border-[#DFBC70]/45 shadow-[0_14px_38px_rgba(16,40,48,0.12)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.52)]">
                {/* Art Deco Theatre Marquee Frame */}
                <div className="p-2.5 sm:p-3.5">
                  <div className="relative rounded-xl border border-[#B89143]/40 dark:border-[#DFBC70]/30 overflow-hidden bg-[#102830] dark:bg-[#0E2229]">
                    {/* Stepped Brass Corner Brackets */}
                    <span aria-hidden="true" className="pointer-events-none absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-[#DFBC70]/85 z-20" />
                    <span aria-hidden="true" className="pointer-events-none absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-[#DFBC70]/85 z-20" />
                    <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-[#DFBC70]/85 z-20" />
                    <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-[#DFBC70]/85 z-20" />

                    {/* Sunburst Crown & Cover Image */}
                    <div className="relative h-48 sm:h-60 w-full overflow-hidden">
                      <FoodImage
                        src={restaurant.coverImage || GENERATED_ASSETS.hero}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover object-center opacity-85"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#102830] via-[#102830]/42 to-[#102830]/28" />
                      {/* Geometric Art Deco Sunburst Fan Overlay */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 240 60"
                        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-56 sm:w-64 h-14 text-[#DFBC70]/50"
                        fill="none"
                      >
                        <path d="M120 56 L120 4 M120 56 L80 10 M120 56 L160 10 M120 56 L42 26 M120 56 L198 26 M120 56 L12 46 M120 56 L228 46" stroke="currentColor" strokeWidth="1" />
                        <path d="M62 56 A58 58 0 0 1 178 56" stroke="currentColor" strokeWidth="1.2" />
                        <path d="M84 56 A36 36 0 0 1 156 56" stroke="currentColor" strokeWidth="0.9" />
                      </svg>
                    </div>

                    {/* Centered Diamond Monogram & Marquee Title */}
                    <div className="relative px-4 sm:px-8 pb-6 -mt-8 text-center">
                      <div className="inline-flex items-center justify-center w-14 h-14 rotate-45 bg-[#102830] dark:bg-[#0B1A20] border-2 border-[#DFBC70] shadow-[0_6px_22px_rgba(0,0,0,0.45)] mb-4">
                        <span className="-rotate-45 font-serif text-xl sm:text-2xl font-bold text-[#DFBC70] leading-none">
                          {decoInitial}
                        </span>
                      </div>

                      <div className="flex items-center justify-center gap-3 mb-2">
                        <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#DFBC70]/80" />
                        <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.26em] text-[#DFBC70]">
                          {restaurant.cuisine || 'Grand Playbill'}
                        </span>
                        <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#DFBC70]/80" />
                      </div>

                      <h1 className="font-display text-2xl sm:text-[32px] font-black tracking-[0.02em] text-[#FBF7EF] leading-[1.3] break-words">
                        {restaurant.name}
                      </h1>

                      {restaurant.tagline && (
                        <p className="mt-2.5 max-w-xl mx-auto text-xs sm:text-[13px] text-[#DED6C5] leading-[1.8] whitespace-pre-wrap break-words">
                          {restaurant.tagline}
                        </p>
                      )}

                      {/* Unboxed Metadata Ribbon */}
                      <div className="mt-4 pt-3 border-t border-[#DFBC70]/25 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-[#E8DFCE]">
                        <span>{isCurrentChannelEnabled ? 'Open Tonight' : 'Orders Paused'}</span>
                        <span aria-hidden="true" className="text-[#DFBC70] text-[9px]">◆</span>
                        <span className="tabular-nums">{allowedMenuItems.length} Dishes</span>
                        {restaurant.city && (
                          <>
                            <span aria-hidden="true" className="text-[#DFBC70] text-[9px]">◆</span>
                            <span className="font-sans font-medium">{restaurant.city}</span>
                          </>
                        )}
                        {cleanShopPhone && (
                          <>
                            <span aria-hidden="true" className="text-[#DFBC70] text-[9px]">◆</span>
                            <a
                              href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                              className="inline-flex items-center gap-1 font-bold text-[#DFBC70] hover:underline tabular-nums"
                            >
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{cleanShopPhone}</span>
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'rosewood') {
            const roseInitial = (restaurant.name || 'M').trim().slice(0, 1).toUpperCase();
            return (
              <section className="relative rounded-[28px] overflow-hidden bg-[#FBF5F4] dark:bg-[#1A1013] border border-[#B8787B]/28 dark:border-[#E6ACB0]/22 shadow-[0_14px_38px_rgba(74,31,42,0.08)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.48)]">
                {/* Asymmetric Parisian Editorial Split Cover */}
                <div className="p-5 sm:p-7 grid grid-cols-[1.15fr_0.85fr] sm:grid-cols-[1.2fr_0.8fr] items-center gap-4 sm:gap-7">
                  {/* Left: Sculpted Serif Masthead */}
                  <div className="min-w-0 space-y-2.5 sm:space-y-3">
                    <div className="flex items-center gap-2 text-[#B8787B] dark:text-[#E6ACB0]">
                      <span className="h-px w-6 bg-[#B8787B]/70 dark:bg-[#E6ACB0]/65 shrink-0" />
                      <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] truncate">
                        {restaurant.cuisine || 'Grand Salon'}
                      </span>
                    </div>

                    <h1 className="font-display text-[22px] sm:text-[32px] font-black text-[#4A1F2A] dark:text-[#FAF1F2] leading-[1.3] break-words">
                      {restaurant.name}
                    </h1>

                    {restaurant.tagline && (
                      <p className="text-xs sm:text-[13px] text-[#704C54] dark:text-[#D5B9BE] leading-[1.8] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}

                    {/* Clean Unboxed Salon Metadata */}
                    <div className="pt-2 border-t border-[#B8787B]/20 dark:border-white/[0.08] flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#76545B] dark:text-[#C8ABB1]">
                      <span className={isCurrentChannelEnabled ? 'font-semibold text-[#4A1F2A] dark:text-[#E6ACB0]' : ''}>
                        {isCurrentChannelEnabled ? 'Open' : 'Paused'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{allowedMenuItems.length} items</span>
                      {restaurant.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{restaurant.city}</span>
                        </>
                      )}
                      {cleanShopPhone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#4A1F2A] dark:text-[#E6ACB0] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: Tall Arch-Portrait Cover Window & Wax-Seal Monogram */}
                  <div className="relative flex justify-end">
                    <div className="w-full max-w-[180px] sm:max-w-[220px] aspect-[3/4] rounded-t-full rounded-b-[22px] p-1.5 bg-white dark:bg-[#24161A] border border-[#B8787B]/40 dark:border-[#E6ACB0]/35 shadow-[0_12px_28px_rgba(74,31,42,0.12)] dark:shadow-[0_14px_32px_rgba(0,0,0,0.45)]">
                      <div className="w-full h-full rounded-t-full rounded-b-[16px] overflow-hidden bg-[#EFE0DF] dark:bg-[#3A2229]">
                        <FoodImage
                          src={restaurant.coverImage || GENERATED_ASSETS.hero}
                          alt={restaurant.name}
                          fallbackTitle={restaurant.name}
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                    </div>

                    {/* Tilted Wax-Seal Medallion */}
                    <div
                      aria-hidden="true"
                      className="absolute -bottom-2 -left-1 sm:left-2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#4A1F2A] dark:bg-[#E6ACB0] text-[#FBF5F4] dark:text-[#1A1013] border-2 border-[#FBF5F4] dark:border-[#1A1013] shadow-[0_6px_16px_rgba(74,31,42,0.28)] flex items-center justify-center -rotate-6"
                    >
                      <span className="font-serif text-base sm:text-lg font-bold leading-none">
                        {roseInitial}
                      </span>
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'sumi') {
            const sumiStamp = (restaurant.name || '和').trim().slice(0, 1).toUpperCase();
            return (
              <section className="relative overflow-hidden bg-[#F6F2E9] dark:bg-[#171614] border-y-2 border-x border-[#1B1A17]/80 dark:border-[#E8E1D3]/35 shadow-[0_10px_28px_rgba(27,26,23,0.08)] dark:shadow-[0_16px_38px_rgba(0,0,0,0.48)]">
                {/* Washi Woodblock Scroll Masthead */}
                <div className="px-4 sm:px-7 pt-5 sm:pt-7 pb-4 space-y-4">
                  <div className="flex items-start justify-between gap-4 border-b border-[#1B1A17]/20 dark:border-[#E8E1D3]/18 pb-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      {/* Vermilion Hanko Seal */}
                      <div className="w-11 h-11 sm:w-12 sm:h-12 bg-[#B5332A] dark:bg-[#C9443B] text-[#FAF6EE] flex items-center justify-center shrink-0 border border-[#8E251E] shadow-xs mt-0.5">
                        <span className="font-serif text-lg sm:text-xl font-bold leading-none">
                          {sumiStamp}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.26em] text-[#B5332A] dark:text-[#E2746C]">
                          {restaurant.cuisine || 'Kaiseki Gallery'}
                        </span>
                        <h1 className="font-display text-2xl sm:text-[30px] font-black text-[#1B1A17] dark:text-[#F3EDE0] leading-[1.3] break-words">
                          {restaurant.name}
                        </h1>
                      </div>
                    </div>

                    <div className="text-right shrink-0 hidden sm:block space-y-0.5">
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#5C574D] dark:text-[#ABA396]">
                        {isCurrentChannelEnabled ? 'Now Open' : 'Paused'}
                      </span>
                      <span className="block font-mono text-xs font-bold text-[#1B1A17] dark:text-[#F3EDE0] tabular-nums">
                        {String(allowedMenuItems.length).padStart(2, '0')} Plates
                      </span>
                    </div>
                  </div>

                  {/* Panoramic Gallery-Matted Cover */}
                  <div className="p-1.5 border border-[#1B1A17]/22 dark:border-[#E8E1D3]/20 bg-white/60 dark:bg-[#201E1B]">
                    <div className="relative aspect-[21/9] sm:aspect-[24/9] w-full overflow-hidden bg-[#DDD6C7] dark:bg-[#2A2722]">
                      <FoodImage
                        src={restaurant.coverImage || GENERATED_ASSETS.hero}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  </div>

                  {/* Quiet Caption & Unboxed Metadata */}
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 pt-0.5">
                    {restaurant.tagline ? (
                      <p className="text-xs sm:text-[13px] text-[#3F3B34] dark:text-[#CEC6B8] leading-[1.8] whitespace-pre-wrap break-words max-w-2xl">
                        {restaurant.tagline}
                      </p>
                    ) : (
                      <span />
                    )}

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-[#5C574D] dark:text-[#ABA396] shrink-0">
                      <span className="sm:hidden">{isCurrentChannelEnabled ? 'Open' : 'Paused'}</span>
                      <span aria-hidden="true" className="sm:hidden">·</span>
                      <span className="sm:hidden tabular-nums">{allowedMenuItems.length} plates</span>
                      {restaurant.city && (
                        <>
                          <span aria-hidden="true" className="sm:hidden">·</span>
                          <span className="font-sans font-medium text-[#1B1A17] dark:text-[#F3EDE0]">{restaurant.city}</span>
                        </>
                      )}
                      {cleanShopPhone && (
                        <>
                          {restaurant.city && <span aria-hidden="true">·</span>}
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-bold text-[#B5332A] dark:text-[#E2746C] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'solstice') {
            return (
              <section className="relative rounded-[30px] overflow-hidden bg-[#FAF6EE] dark:bg-[#141A22] border border-[#D87A4A]/26 dark:border-[#E6A15C]/22 shadow-[0_14px_38px_rgba(216,122,74,0.1)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.5)]">
                {/* Sunlit Mediterranean Dome Arch Cover */}
                <div className="px-4 sm:px-7 pt-5 sm:pt-7 pb-5 text-center space-y-4">
                  <div className="relative mx-auto max-w-2xl">
                    <div className="relative aspect-[16/9] sm:aspect-[2/1] w-full rounded-t-[140px] sm:rounded-t-[200px] rounded-b-2xl p-1.5 bg-gradient-to-b from-[#E6A15C]/65 via-[#D87A4A]/35 to-transparent">
                      <div className="relative w-full h-full rounded-t-[134px] sm:rounded-t-[194px] rounded-b-[12px] overflow-hidden bg-[#D87A4A]">
                        <FoodImage
                          src={restaurant.coverImage || GENERATED_ASSETS.hero}
                          alt={restaurant.name}
                          fallbackTitle={restaurant.name}
                          className="w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1C2B3A]/45 via-transparent to-[#E6A15C]/18" />
                      </div>
                    </div>

                    {/* Sun-Disc Apex Crest */}
                    <div
                      aria-hidden="true"
                      className="w-9 h-9 rounded-full bg-gradient-to-b from-[#F4C27D] to-[#D87A4A] border-4 border-[#FAF6EE] dark:border-[#141A22] shadow-[0_4px_14px_rgba(216,122,74,0.38)] mx-auto -mt-4.5 relative z-10"
                    />
                  </div>

                  {/* Aegean Identity Block */}
                  <div className="space-y-2 max-w-xl mx-auto">
                    <span className="inline-block font-mono text-[9.5px] font-bold uppercase tracking-[0.26em] text-[#C26336] dark:text-[#F0B376]">
                      {restaurant.cuisine || 'Golden Hour Terrace'}
                    </span>

                    <h1 className="font-display text-2xl sm:text-[32px] font-black text-[#1C2B3A] dark:text-[#F7F1E8] leading-[1.3] break-words">
                      {restaurant.name}
                    </h1>

                    {restaurant.tagline && (
                      <p className="text-xs sm:text-[13px] text-[#52606E] dark:text-[#BCC5CF] leading-[1.8] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}

                    {/* Clean Unboxed Sunlit Metadata */}
                    <div className="pt-2.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-[#5A6775] dark:text-[#AEB9C5]">
                      <span className={isCurrentChannelEnabled ? 'font-bold text-[#C26336] dark:text-[#F0B376]' : ''}>
                        {isCurrentChannelEnabled ? 'Terrace Open' : 'Orders Paused'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{allowedMenuItems.length} dishes</span>
                      {restaurant.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{restaurant.city}</span>
                        </>
                      )}
                      {cleanShopPhone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#1C2B3A] dark:text-[#F0B376] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'cinema') {
            return (
              <section className="relative rounded-2xl overflow-hidden bg-[#F5F1E8] dark:bg-[#111013] border border-[#141317]/22 dark:border-white/[0.12] shadow-[0_14px_38px_rgba(17,16,19,0.12)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.55)]">
                {/* Matte-Black Widescreen Film Bezel */}
                <div className="bg-[#141317] p-2 sm:p-3 flex items-stretch gap-2 sm:gap-2.5">
                  {/* Left Film Sprockets */}
                  <div aria-hidden="true" className="hidden sm:flex flex-col justify-between py-1.5 shrink-0">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <span key={idx} className="w-2.5 h-3 rounded-[2px] bg-[#F5F1E8]/18 border border-white/10" />
                    ))}
                  </div>

                  {/* Panoramic Frame */}
                  <div className="relative flex-1 aspect-[16/9] sm:aspect-[21/9] rounded-sm overflow-hidden bg-[#242129]">
                    <FoodImage
                      src={restaurant.coverImage || GENERATED_ASSETS.hero}
                      alt={restaurant.name}
                      fallbackTitle={restaurant.name}
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#141317]/80 via-[#141317]/15 to-transparent" />
                    <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[9.5px] font-mono font-bold uppercase tracking-[0.2em] text-[#F5F1E8]/90">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCurrentChannelEnabled ? 'bg-[#E45864]' : 'bg-slate-400'
                          }`}
                        />
                        <span>{isCurrentChannelEnabled ? 'Now Showing' : 'Paused'}</span>
                      </span>
                      <span className="tabular-nums">24 FPS · Reel 01</span>
                    </div>
                  </div>

                  {/* Right Film Sprockets */}
                  <div aria-hidden="true" className="hidden sm:flex flex-col justify-between py-1.5 shrink-0">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <span key={idx} className="w-2.5 h-3 rounded-[2px] bg-[#F5F1E8]/18 border border-white/10" />
                    ))}
                  </div>
                </div>

                {/* Ticket-Stub Footer Strip with Dashed Tear Line */}
                <div className="px-4 sm:px-6 py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-center">
                  <div className="min-w-0 space-y-1.5">
                    <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.24em] text-[#B92634] dark:text-[#E45864]">
                      {restaurant.cuisine || 'Arthouse Brasserie'}
                    </span>
                    <h1 className="font-display text-2xl sm:text-[30px] font-black text-[#141317] dark:text-[#F5F1E8] leading-[1.3] break-words">
                      {restaurant.name}
                    </h1>
                    {restaurant.tagline && (
                      <p className="text-xs sm:text-[13px] text-[#4E4A52] dark:text-[#C5C0C8] leading-[1.8] whitespace-pre-wrap break-words">
                        {restaurant.tagline}
                      </p>
                    )}
                  </div>

                  <div className="sm:pl-5 sm:border-l sm:border-dashed border-t border-dashed sm:border-t-0 pt-3 sm:pt-0 border-[#141317]/25 dark:border-white/20 flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <div className="text-left sm:text-right">
                      <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#76717A] dark:text-[#98929D]">
                        Admit Table
                      </span>
                      <span className="block font-mono text-base sm:text-lg font-black text-[#141317] dark:text-[#F5F1E8] tabular-nums">
                        {allowedMenuItems.length} Dishes
                      </span>
                    </div>
                    {(restaurant.city || cleanShopPhone) && (
                      <div className="text-right text-[11px] space-y-0.5 text-[#4E4A52] dark:text-[#C5C0C8]">
                        {restaurant.city && <p className="font-medium leading-[1.45]">{restaurant.city}</p>}
                        {cleanShopPhone && (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#B92634] dark:text-[#E45864] hover:underline tabular-nums"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'chalet') {
            const chaletInitial = (restaurant.name || 'N').trim().slice(0, 1).toUpperCase();
            return (
              <section className="relative rounded-3xl overflow-hidden bg-[#F4EFE6] dark:bg-[#161310] border border-[#9C5E2D]/25 dark:border-[#D69862]/20 shadow-[0_14px_36px_rgba(30,67,53,0.08)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.48)]">
                {/* Architectural L-Split Timber Lodge Header */}
                <div className="flex items-stretch">
                  {/* Left Deep Pine Spine Rail */}
                  <div className="w-11 sm:w-13 bg-[#1E4335] dark:bg-[#1D3E32] text-[#F4EFE6] flex flex-col items-center justify-between py-4 shrink-0">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-[#D69862]/75 flex items-center justify-center font-serif text-xs sm:text-sm font-bold text-[#E6B88A]">
                      {chaletInitial}
                    </div>
                    <span
                      className="font-mono text-[9px] font-bold uppercase tracking-[0.26em] text-[#D8E5DF]/80"
                      style={{ writingMode: 'vertical-rl' }}
                    >
                      {restaurant.cuisine || 'Alpine Lodge'}
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D69862]" />
                  </div>

                  {/* Right Oat-Linen Content & Hearth Cover */}
                  <div className="flex-1 min-w-0 p-3.5 sm:p-5 space-y-4">
                    <div className="p-1.5 rounded-2xl bg-[#E6DDD0] dark:bg-[#241F19] border border-[#9C5E2D]/20 dark:border-white/[0.06]">
                      <div className="relative aspect-[16/9] sm:aspect-[22/9] w-full rounded-xl overflow-hidden bg-[#2A231C]">
                        <FoodImage
                          src={restaurant.coverImage || GENERATED_ASSETS.hero}
                          alt={restaurant.name}
                          fallbackTitle={restaurant.name}
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h1 className="font-display text-2xl sm:text-[30px] font-black text-[#1E4335] dark:text-[#F4EFE6] leading-[1.3] break-words">
                        {restaurant.name}
                      </h1>
                      {restaurant.tagline && (
                        <p className="text-xs sm:text-[13px] text-[#554A3E] dark:text-[#CBC0B1] leading-[1.8] whitespace-pre-wrap break-words">
                          {restaurant.tagline}
                        </p>
                      )}
                    </div>

                    {/* Clean 3-Column Hairline Rule Bar */}
                    <div className="pt-3 border-t border-[#9C5E2D]/25 dark:border-white/[0.1] grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#9C5E2D] dark:text-[#D69862]">
                          Status
                        </span>
                        <span className="font-bold text-[#1E4335] dark:text-[#78B89E]">
                          {isCurrentChannelEnabled ? 'Open' : 'Paused'}
                        </span>
                      </div>
                      <div className="min-w-0 border-l border-[#9C5E2D]/20 dark:border-white/[0.08] pl-2.5">
                        <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#9C5E2D] dark:text-[#D69862]">
                          Menu
                        </span>
                        <span className="font-mono font-bold text-[#2B241E] dark:text-[#F4EFE6] tabular-nums">
                          {allowedMenuItems.length} items
                        </span>
                      </div>
                      <div className="min-w-0 border-l border-[#9C5E2D]/20 dark:border-white/[0.08] pl-2.5">
                        <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#9C5E2D] dark:text-[#D69862]">
                          {cleanShopPhone ? 'Call' : 'Location'}
                        </span>
                        {cleanShopPhone ? (
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#1E4335] dark:text-[#F4EFE6] hover:underline tabular-nums truncate max-w-full"
                          >
                            <Phone className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{cleanShopPhone}</span>
                          </a>
                        ) : (
                          <span className="font-medium text-[#2B241E] dark:text-[#F4EFE6] truncate block">
                            {restaurant.city || 'Main Hall'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'opera') {
            return (
              <section className="relative rounded-3xl overflow-hidden bg-[#FBF8F3] dark:bg-[#120A0E] border border-[#B88D4A]/35 dark:border-[#E2BA74]/25 shadow-[0_14px_38px_rgba(90,27,44,0.09)] dark:shadow-[0_20px_48px_rgba(0,0,0,0.52)]">
                {/* Theatrical Velvet Proscenium Stage Arch */}
                <div className="bg-[#5A1B2C] dark:bg-[#240D15] px-4 pt-6 pb-5 sm:px-8 sm:pt-8 sm:pb-6 relative overflow-hidden">
                  {/* Subtle Champagne Hairline Frame */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-2.5 sm:inset-3.5 rounded-2xl border border-[#E2BA74]/30"
                  />

                  <div className="relative z-10 max-w-xl mx-auto flex flex-col items-center text-center space-y-4">
                    {/* Opera Arch Photo Frame */}
                    <div className="p-1.5 rounded-t-[160px] rounded-b-xl border border-[#E2BA74]/55 bg-[#461322] dark:bg-[#1A0910] w-full max-w-[340px] sm:max-w-[400px]">
                      <div className="relative aspect-[16/10] w-full rounded-t-[152px] rounded-b-lg overflow-hidden bg-[#260B14]">
                        <FoodImage
                          src={restaurant.coverImage || GENERATED_ASSETS.hero}
                          alt={restaurant.name}
                          fallbackTitle={restaurant.name}
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                    </div>

                    {/* Diamond Ornament & Cuisine */}
                    <div className="flex items-center justify-center gap-2.5 text-[#E2BA74]">
                      <span className="w-8 sm:w-12 h-px bg-[#E2BA74]/50" />
                      <span className="w-1.5 h-1.5 rotate-45 bg-[#E2BA74] shrink-0" />
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.26em] text-[#F4E3C2]">
                        {restaurant.cuisine || 'Grand Supper'}
                      </span>
                      <span className="w-1.5 h-1.5 rotate-45 bg-[#E2BA74] shrink-0" />
                      <span className="w-8 sm:w-12 h-px bg-[#E2BA74]/50" />
                    </div>

                    <div className="space-y-1.5">
                      <h1 className="font-serif text-2xl sm:text-[32px] font-bold tracking-tight text-[#FBF8F3] leading-[1.28] break-words">
                        {restaurant.name}
                      </h1>
                      {restaurant.tagline && (
                        <p className="text-xs sm:text-[13px] text-[#EDD8DF] leading-[1.8] max-w-md mx-auto whitespace-pre-wrap break-words">
                          {restaurant.tagline}
                        </p>
                      )}
                    </div>

                    {/* Clean Unboxed Metadata Line */}
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-[11px] font-medium text-[#F4E3C2]/90">
                      <span className={isCurrentChannelEnabled ? 'text-[#E2BA74] font-semibold' : 'text-rose-300 font-semibold'}>
                        {isCurrentChannelEnabled ? 'Open Now' : 'Paused'}
                      </span>
                      <span aria-hidden="true" className="text-[#E2BA74]/55">·</span>
                      <span className="font-mono tabular-nums">{allowedMenuItems.length} dishes</span>
                      {cleanShopPhone ? (
                        <>
                          <span aria-hidden="true" className="text-[#E2BA74]/55">·</span>
                          <a
                            href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                            className="inline-flex items-center gap-1 font-mono hover:underline tabular-nums"
                          >
                            <Phone className="w-2.5 h-2.5 shrink-0" />
                            <span>{cleanShopPhone}</span>
                          </a>
                        </>
                      ) : restaurant.city ? (
                        <>
                          <span aria-hidden="true" className="text-[#E2BA74]/55">·</span>
                          <span>{restaurant.city}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          if (activeMenuDesign === 'delft') {
            return (
              <section className="relative rounded-3xl overflow-hidden bg-white dark:bg-[#132032] border border-[#1B3E80]/22 dark:border-[#8AB4F8]/22 shadow-[0_12px_34px_rgba(27,62,128,0.08)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.46)]">
                {/* Double Royal Cobalt Glazed Border Header */}
                <div className="p-2.5 sm:p-3.5 bg-[#F6F8FB] dark:bg-[#0D1520]">
                  <div className="rounded-2xl bg-white dark:bg-[#132032] border border-[#1B3E80]/30 dark:border-[#8AB4F8]/30 p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
                      {/* Porcelain Medallion Cover Frame */}
                      <div className="relative mx-auto sm:mx-0 shrink-0 p-1.5 rounded-full border border-[#1B3E80]/40 dark:border-[#8AB4F8]/40 bg-[#EDF2F9] dark:bg-[#1A2B44]">
                        <div className="w-32 h-32 sm:w-38 sm:h-38 rounded-full overflow-hidden border-2 border-white dark:border-[#0D1520] bg-[#D6E1F2] dark:bg-[#1E3352]">
                          <FoodImage
                            src={restaurant.coverImage || GENERATED_ASSETS.hero}
                            alt={restaurant.name}
                            fallbackTitle={restaurant.name}
                            className="w-full h-full object-cover object-center"
                          />
                        </div>
                      </div>

                      {/* Glazed Plaque Typography */}
                      <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5">
                        <div className="inline-flex items-center gap-2 text-[#1B3E80] dark:text-[#8AB4F8]">
                          <span className="w-2 h-2 bg-[#1B3E80] dark:bg-[#8AB4F8] shrink-0" />
                          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em]">
                            {restaurant.cuisine || 'Fine Salon'}
                          </span>
                        </div>

                        <h1 className="font-serif text-2xl sm:text-[31px] font-bold text-[#142333] dark:text-[#EDF4F4] leading-[1.28] break-words">
                          {restaurant.name}
                        </h1>

                        {restaurant.tagline && (
                          <p className="text-xs sm:text-[13px] text-[#526578] dark:text-[#A4B9CC] leading-[1.8] whitespace-pre-wrap break-words max-w-xl">
                            {restaurant.tagline}
                          </p>
                        )}

                        <div className="pt-3 border-t border-dotted border-[#1B3E80]/30 dark:border-[#8AB4F8]/30 flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5 text-[11px]">
                          <span className={`font-bold ${isCurrentChannelEnabled ? 'text-[#1B3E80] dark:text-[#8AB4F8]' : 'text-rose-600 dark:text-rose-400'}`}>
                            {isCurrentChannelEnabled ? 'Open' : 'Paused'}
                          </span>
                          <span aria-hidden="true" className="text-[#1B3E80]/35 dark:text-[#8AB4F8]/35">/</span>
                          <span className="font-mono font-semibold text-[#142333] dark:text-[#EDF4F4] tabular-nums">
                            {allowedMenuItems.length} dishes
                          </span>
                          {cleanShopPhone ? (
                            <>
                              <span aria-hidden="true" className="text-[#1B3E80]/35 dark:text-[#8AB4F8]/35">/</span>
                              <a
                                href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                                className="inline-flex items-center gap-1 font-mono font-semibold text-[#1B3E80] dark:text-[#8AB4F8] hover:underline tabular-nums"
                              >
                                <Phone className="w-2.5 h-2.5 shrink-0" />
                                <span>{cleanShopPhone}</span>
                              </a>
                            </>
                          ) : restaurant.city ? (
                            <>
                              <span aria-hidden="true" className="text-[#1B3E80]/35 dark:text-[#8AB4F8]/35">/</span>
                              <span className="font-medium text-[#526578] dark:text-[#A4B9CC]">{restaurant.city}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {renderTableAndStaffBar('default')}
              </section>
            );
          }

          /* Default: Classic Bistro Hero Card */
          return (
            <section className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(20,23,32,0.05)] dark:shadow-none">
              {/* Editorial Cover with Shop Identity */}
              <div className="relative h-36 sm:h-44 w-full bg-[#141720] overflow-hidden">
                <FoodImage
                  src={restaurant.coverImage || GENERATED_ASSETS.hero}
                  alt={restaurant.name}
                  fallbackTitle={restaurant.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/95 via-[#0B0D11]/35 to-transparent" />

                {/* Bottom Shop Title, Open State & Cuisine Overlay */}
                <div className="absolute inset-x-0 bottom-0 px-4 pb-3.5 pt-10 sm:px-5 sm:pb-4 text-[#F5F3EE]">
                  <div className="flex items-baseline justify-between gap-2.5">
                    <h1 className="font-display text-lg sm:text-2xl font-extrabold text-white truncate leading-[1.72]">
                      {restaurant.name}
                    </h1>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        isCurrentChannelEnabled ? 'text-emerald-300' : 'text-white/70'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCurrentChannelEnabled ? 'bg-emerald-400' : 'bg-white/50'
                        }`}
                      />
                      <span>
                        {isCurrentChannelEnabled ? 'Open now' : 'Paused'}
                      </span>
                    </span>
                  </div>

                  {(restaurant.cuisine || restaurant.city) && (
                    <p className="text-[11.5px] sm:text-xs font-medium text-white/80 truncate mt-1.5 leading-[1.7]">
                      {restaurant.cuisine}
                      {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                      {restaurant.city}
                    </p>
                  )}
                </div>
              </div>

              {(restaurant.tagline || cleanShopPhone) && (
                <div className="px-4 py-3 sm:px-5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0]/65 dark:bg-[#1B1F29]/45 space-y-2">
                  {restaurant.tagline && (
                    <p className="text-xs text-[#4A4E59] dark:text-[#C8CCD6] line-clamp-2 leading-relaxed whitespace-pre-wrap break-words">
                      {restaurant.tagline}
                    </p>
                  )}
                  {cleanShopPhone && (
                    <a
                      href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 active:opacity-80 transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="font-mono tabular-nums tracking-tight">{cleanShopPhone}</span>
                    </a>
                  )}
                </div>
              )}

              {tableAndStaffBarContent}
            </section>
          );
        })()}

        {/* Live Table Service Call Status Banner */}
        {isOrderingEffectiveActive && activeTableServiceCall && (
          <div
            className={`rounded-2xl border px-4 py-3 sm:px-5 flex items-center justify-between gap-3 transition-colors ${
              activeTableServiceCall.status === 'acknowledged'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-900 dark:text-emerald-100'
                : 'bg-amber-500/10 border-amber-500/25 text-amber-950 dark:text-amber-100'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  activeTableServiceCall.status === 'acknowledged'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500 text-[#0B0D11]'
                }`}
              >
                {activeTableServiceCall.status === 'acknowledged' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate leading-[1.7]">
                  {activeTableServiceCall.status === 'acknowledged'
                    ? t.serviceAckStatus
                    : t.servicePendingStatus}
                </p>
                <p className="text-[11px] opacity-80 truncate">
                  {getServiceTypeLabel(activeTableServiceCall.serviceType)}
                  {activeTableServiceCall.note ? ` · ${activeTableServiceCall.note}` : ''}
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] font-bold shrink-0 opacity-75">
              {activeTableServiceCall.tableCode}
            </span>
          </div>
        )}

        {/* Compact Live Order Progress Strip or Paid History Banner on Menu Tab (Owner Dashboard Session Only) */}
        {isOwnerSession && customerTab === 'menu' && latestActiveOrder && latestActiveAccent ? (
          <button
            type="button"
            onClick={() => setCustomerTab('orders')}
            className="w-full text-left bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 rounded-2xl px-4 py-3 sm:px-5 space-y-2.5 active:scale-[0.99] transition-all shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none cursor-pointer"
          >
            {(() => {
              const latestIsDelivery = isOnlineMode || isOnlineDeliveryOrder(latestActiveOrder);
              const shopPhoneClean = (restaurant.phone || '').trim();
              return (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${latestActiveAccent.iconBg}`}
                      >
                        {latestActiveOrder.status === 'preparing' ? (
                          <ChefHat className="w-4 h-4" />
                        ) : latestActiveOrder.status === 'served' ? (
                          latestIsDelivery ? (
                            <Bike className="w-4 h-4" />
                          ) : (
                            <Banknote className="w-4 h-4" />
                          )
                        ) : (
                          <Clock className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className={`text-xs font-bold truncate leading-[1.7] ${latestActiveAccent.text}`}>
                          {getOrderStatusDisplayLabel(latestActiveOrder.status, latestIsDelivery)}
                          {!latestIsDelivery && latestActiveOrder.status === 'served' ? ' · Unpaid' : ''}
                          {latestIsDelivery &&
                          latestActiveOrder.status === 'served' &&
                          latestActiveOrder.riderName
                            ? ` · ${latestActiveOrder.riderName}`
                            : ''}
                        </p>
                        <p className="text-[11px] text-[#646873] dark:text-[#9499A6] font-mono truncate tabular-nums">
                          {activeGuestOrders.length > 1
                            ? `${activeGuestOrders.length} active orders · ${formatCurrency(unpaidBillTotal, restaurant.currency)}`
                            : `${latestActiveOrder.orderNumber} · ${formatCurrency(latestActiveOrder.totalAmount, latestActiveOrder.currency)}`}
                          {latestIsDelivery && shopPhoneClean && !latestActiveOrder.riderPhone
                            ? ' · Tap to track or call shop'
                            : ''}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] shrink-0" />
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {STATUS_STEPS.map((step, idx) => {
                      const activeIdx = STATUS_STEPS.indexOf(latestActiveOrder.status);
                      const done = idx <= activeIdx;
                      return (
                        <div
                          key={step}
                          className={`h-1.5 rounded-full transition-colors ${
                            done ? latestActiveAccent.bar : 'bg-[#ECEAE3] dark:bg-[#1B1F29]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </button>
        ) : isOwnerSession && customerTab === 'menu' && historyGuestOrders.length > 0 ? (
          <button
            type="button"
            onClick={() => setCustomerTab('orders')}
            className="w-full text-left bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-emerald-500/40 rounded-2xl px-4 py-3 sm:px-5 flex items-center justify-between gap-3 active:scale-[0.99] transition-all shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0">
                <Banknote className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] truncate leading-[1.7]">
                  {`${historyGuestOrders.length} Paid Customer History record(s)`}
                </p>
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                  Tap to review or clear for a new customer
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] shrink-0" />
          </button>
        ) : null}

        {!isOrderingEffectiveActive ? (
          <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-[0_2px_12px_rgba(20,23,32,0.04)] dark:shadow-none">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center mx-auto">
              {isOnlineMode && !onlineLinkLoaded ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <PauseCircle className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1.5 max-w-sm mx-auto">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#141720] dark:text-[#F5F3EE]">
                {!restaurant.isActive
                  ? t.shopClosedTitle
                  : !isCurrentChannelEnabled
                    ? isOnlineMode
                      ? 'Online Link Ordering Paused'
                      : 'QR Table Ordering Paused'
                    : isShopPausedByPlan
                      ? 'Location Temporarily Paused'
                      : isOnlineMode
                        ? !onlineLinkLoaded
                          ? 'Checking Order Link...'
                          : isOnlineLinkExpiredNow
                            ? 'Order Link Expired'
                            : isOnlineLinkDisabled
                              ? 'Order Link Temporarily Disabled'
                              : 'Invalid Order Link'
                        : isTableDisabledByOwner
                          ? 'Table Temporarily Unavailable'
                          : 'Table QR Temporarily Paused'}
              </h2>
              <p className="text-xs sm:text-sm text-[#646873] dark:text-[#9499A6] leading-relaxed">
                {!restaurant.isActive
                  ? 'Both QR table ordering and online link ordering are temporarily paused by this restaurant. Please check back shortly.'
                  : !isCurrentChannelEnabled
                    ? isOnlineMode
                      ? 'Online link ordering is temporarily paused by this restaurant. Please check back shortly or contact the shop directly.'
                      : 'QR table ordering is temporarily paused by this restaurant. Please order directly with our staff or check back shortly.'
                    : isShopPausedByPlan
                      ? 'This restaurant location is temporarily paused until the owner renews their Pro subscription or adjusts active shop limits.'
                      : isOnlineMode
                        ? !onlineLinkLoaded
                          ? 'Please wait a moment while we verify this online ordering link.'
                          : isOnlineLinkExpiredNow
                            ? 'This online ordering link has expired. Please contact the restaurant to request a new link.'
                            : isOnlineLinkDisabled
                              ? 'This online ordering link is temporarily disabled by the restaurant. Please check back later or contact us.'
                              : 'This online ordering link could not be found or has been removed.'
                        : isTableDisabledByOwner
                          ? `Table ${targetTableRecord?.code || initialTableCode || selectedTable} is temporarily unavailable for QR ordering. Please ask our staff for assistance or choose another table.`
                          : `QR ordering for Table ${initialTableCode || selectedTable} is temporarily paused under the restaurant’s current Free plan table limit.`}
              </p>
            </div>

            {isOwnerSession && (
              <div className="max-w-sm mx-auto px-3.5 py-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-xs text-[#4A4E59] dark:text-[#C8CCD6] leading-relaxed">
                {!restaurant.isActive
                  ? 'Owner Preview — Guests see this paused notice until you turn on QR or Link ordering in Settings.'
                  : !isCurrentChannelEnabled
                    ? isOnlineMode
                      ? 'Owner Preview — Online link customers see this paused notice until you re-enable Link Online Ordering in Settings.'
                      : 'Owner Preview — Guests scanning table QR codes see this paused notice until you re-enable QR Table Ordering in Settings.'
                    : isOnlineMode
                      ? 'Owner Preview — Customers see this notice until you extend expiry or re-enable this link in Links.'
                      : isTableDisabledByOwner
                        ? 'Owner Preview — Guests scanning this table QR see this notice until you re-enable the table in Tables.'
                        : 'Owner Notice — Your data is safe. Renew Pro Plan (or pause/remove extras in Settings) to re-enable guest ordering here.'}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1 max-w-sm mx-auto">
              {canGoBackToOwner ? (
                <button
                  type="button"
                  onClick={() =>
                    onReturnToDashboard?.(
                      !restaurant.isActive || !isCurrentChannelEnabled
                        ? 'settings'
                        : isOnlineMode
                          ? 'links'
                          : isTableDisabledByOwner
                            ? 'tables'
                            : 'settings'
                    )
                  }
                  className="w-full sm:w-auto flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>
                    {!restaurant.isActive || !isCurrentChannelEnabled
                      ? 'Open in Settings'
                      : isOnlineMode
                        ? 'Open in Links'
                        : isTableDisabledByOwner
                          ? 'Open in Tables'
                          : 'Open in Settings'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRefreshNonce((n) => n + 1)}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                  <span>Check Again</span>
                </button>
              )}
            </div>
          </div>
        ) : customerTab === 'orders' ? (
          /* Customer Order Status & Payment History View */
          <div className="flex-1 flex flex-col space-y-3 sm:space-y-4">
            {trackedOrders.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl p-6 sm:p-8 text-center space-y-3 shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none">
                <div className="w-12 h-12 rounded-2xl bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] flex items-center justify-center mx-auto">
                  <ReceiptText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                    No orders placed yet
                  </h2>
                  <p className="text-xs text-[#646873] dark:text-[#9499A6] mt-1 leading-relaxed max-w-xs mx-auto">
                    Once you place an order, track every kitchen step through payment here.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomerTab('menu')}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  <span>Browse Menu</span>
                </button>
              </div>
            ) : (
              <>
                {/* Running Unpaid Bill Obsidian & Gold Summary Card */}
                {activeGuestOrders.length > 0 && (
                  <div className="bg-[#141720] dark:bg-[#1B1F29] border border-transparent dark:border-amber-400/25 text-[#F5F3EE] rounded-2xl p-4 sm:p-5 space-y-1.5 shadow-[0_8px_24px_rgba(20,23,32,0.16)] dark:shadow-none">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs font-semibold text-[#C8CCD6]">
                        Current Unpaid Bill
                      </span>
                      <span className="font-mono text-2xl font-extrabold tabular-nums text-amber-400">
                        {formatCurrency(unpaidBillTotal, restaurant.currency)}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#9499A6] leading-relaxed">
                      {`${activeGuestOrders.length} active order(s) · Moves to payment history once settled.`}
                    </p>
                  </div>
                )}

                {/* Active Orders Section (Pending -> Preparing -> Ready -> Served) */}
                {activeGuestOrders.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                        Live Order Status
                      </h2>
                      <span className="font-mono text-xs font-bold text-[#646873] dark:text-[#9499A6] tabular-nums">
                        {activeGuestOrders.length}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {activeGuestOrders.map((order) => {
                        const isDelivery = isOnlineMode || isOnlineDeliveryOrder(order);
                        const shopPhone = (restaurant.phone || '').trim();
                        const riderPhone = (order.riderPhone || '').trim();
                        const activeIdx = STATUS_STEPS.indexOf(order.status);
                        const timeStr = formatOrderClockTime(order);
                        const accent = getStatusAccent(order.status);
                        return (
                          <article
                            key={order.id}
                            className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-3.5 shadow-[0_1px_3px_rgba(20,23,32,0.04)] dark:shadow-none"
                          >
                            {/* Order Header */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 px-2 py-0.5 rounded-lg border ${
                                    isDelivery
                                      ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20'
                                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] border-[#E5E3DC] dark:border-white/[0.08]'
                                  }`}
                                >
                                  {isDelivery && <Bike className="w-3 h-3 shrink-0" />}
                                  <span>
                                    {isDelivery ? 'Delivery' : t.tableLabel} {order.tableCode}
                                  </span>
                                </span>

                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 whitespace-nowrap ${accent.text}`}
                                >
                                  {order.status === 'preparing' ? (
                                    <ChefHat className="w-3.5 h-3.5 shrink-0" />
                                  ) : order.status === 'served' ? (
                                    isDelivery ? (
                                      <Bike className="w-3.5 h-3.5 shrink-0" />
                                    ) : (
                                      <Banknote className="w-3.5 h-3.5 shrink-0" />
                                    )
                                  ) : (
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span>{getOrderStatusDisplayLabel(order.status, isDelivery)}</span>
                                </span>
                              </div>

                              <div className="space-y-0.5">
                                <div className="flex items-baseline gap-x-1.5 gap-y-0.5 flex-wrap">
                                  <span className="font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums whitespace-nowrap">
                                    {order.orderNumber}
                                  </span>
                                  {timeStr && (
                                    <span className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E] tabular-nums whitespace-nowrap">
                                      · {timeStr}
                                    </span>
                                  )}
                                </div>
                                {order.guestLabel?.trim() && (
                                  <p className="text-[11px] text-[#7C808B] dark:text-[#7A808E] break-words">
                                    {order.guestLabel.trim()}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* 5-Step Progress Bar */}
                            <div className="space-y-2">
                              <div className="grid grid-cols-5 gap-1.5">
                                {STATUS_STEPS.map((step, idx) => {
                                  const completed = idx <= activeIdx;
                                  return (
                                    <div key={step} className="space-y-1">
                                      <div
                                        className={`h-1.5 rounded-full transition-colors ${
                                          completed ? accent.bar : 'bg-[#ECEAE3] dark:bg-[#1B1F29]'
                                        }`}
                                      />
                                      <p
                                        className={`text-[10px] leading-[1.7] truncate text-center ${
                                          completed
                                            ? 'text-[#141720] dark:text-[#F5F3EE] font-semibold'
                                            : 'text-[#7C808B] dark:text-[#7A808E]'
                                        }`}
                                      >
                                        {getCompactStepLabel(step, isDelivery)}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                              {isDelivery && order.status === 'served' ? (
                                <div className="bg-indigo-500/10 border border-indigo-500/25 rounded-xl p-3 space-y-2.5">
                                  <div className="flex items-start gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                      <Bike className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                                        {order.riderName
                                          ? `Out for Delivery · ${order.riderName}`
                                          : 'Your order is on the way!'}
                                      </p>
                                      <p className="text-[11px] text-indigo-800/80 dark:text-indigo-200/80 mt-1 leading-[1.7]">
                                        {riderPhone
                                          ? 'Please keep your phone nearby. You can call the rider directly below.'
                                          : 'Please keep your phone nearby for our delivery rider.'}
                                      </p>
                                    </div>
                                  </div>
                                  {(riderPhone || shopPhone) && (
                                    <div className={`grid gap-2 ${riderPhone && shopPhone ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                      {riderPhone && (
                                        <a
                                          href={`tel:${riderPhone}`}
                                          className="min-h-[40px] px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                                        >
                                          <Phone className="w-3.5 h-3.5 shrink-0" />
                                          <span>Call Rider</span>
                                        </a>
                                      )}
                                      {shopPhone && (
                                        <a
                                          href={`tel:${shopPhone}`}
                                          className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                                            riderPhone
                                              ? 'bg-white dark:bg-[#13161D] border border-indigo-500/30 text-indigo-800 dark:text-indigo-200'
                                              : 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-bold'
                                          }`}
                                        >
                                          <Phone className="w-3.5 h-3.5 shrink-0" />
                                          <span>Call Shop</span>
                                        </a>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ) : isDelivery && shopPhone ? (
                                <a
                                  href={`tel:${shopPhone}`}
                                  className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/50 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] inline-flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <Phone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                  <span>Call Shop ({shopPhone})</span>
                                </a>
                              ) : order.status === 'served' ? (
                                <p className="text-[11px] text-indigo-800 dark:text-indigo-200 bg-indigo-500/10 border border-indigo-500/25 rounded-xl px-3 py-2">
                                  Dishes served. Please settle your bill at the counter or with staff.
                                </p>
                              ) : null}
                            </div>

                            {/* Itemized Dishes (Read-Only) */}
                            <ul className="pt-2.5 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2 text-xs">
                              {order.items.map((item, idx) => {
                                const hasItemPromo =
                                  typeof item.originalPrice === 'number' &&
                                  item.originalPrice > item.price;
                                return (
                                  <li
                                    key={`${item.itemId}-${idx}`}
                                    className="flex items-start justify-between gap-2.5"
                                  >
                                    <div className="flex items-start gap-2 min-w-0">
                                      <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] tabular-nums shrink-0">
                                        {item.quantity}×
                                      </span>
                                      <div className="min-w-0 pt-0.5">
                                        <span className="text-[#141720] dark:text-[#F5F3EE] font-semibold">
                                          {item.name}
                                        </span>
                                        {item.note && (
                                          <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5 whitespace-pre-wrap break-words">
                                            {item.note}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                    <div className="text-right shrink-0 pt-0.5">
                                      <span className="font-mono text-[#4A4E59] dark:text-[#C8CCD6] tabular-nums">
                                        {formatCurrency(item.price * item.quantity, order.currency)}
                                      </span>
                                      {hasItemPromo && item.originalPrice !== undefined && (
                                        <span className="block font-mono text-[10px] line-through text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                                          {formatCurrency(
                                            item.originalPrice * item.quantity,
                                            order.currency
                                          )}
                                        </span>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>

                            {order.note && !order.note.startsWith('DLV|') && (
                              <p className="text-[11px] text-amber-900 dark:text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 whitespace-pre-wrap break-words">
                                <span className="font-semibold">{t.orderNoteLabel}:</span>{' '}
                                {order.note}
                              </p>
                            )}

                            {(() => {
                              const { discountTotal, hasDiscount } = getOrderDiscountSummary(order);
                              return (
                                <div className="pt-2.5 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-1">
                                  {hasDiscount && (
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                        Promo Discount
                                      </span>
                                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                                        -{formatCurrency(discountTotal, order.currency)}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                                    <span className="text-[#646873] dark:text-[#9499A6]">{t.totalLabel}</span>
                                    <span className="font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                                      {formatCurrency(order.totalAmount, order.currency)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Owner-Only Per-Order Customer History Removal (Preserves Owner History) */}
                            {isOwnerSession && (
                              <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-end">
                                {confirmDeleteHistoryId === order.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => setConfirmDeleteHistoryId(null)}
                                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-lg cursor-pointer"
                                    >
                                      {t.cancel}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => handleDeleteSingleCustomerHistory(order.id)}
                                      className="min-h-[34px] px-3 py-1 text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg cursor-pointer"
                                    >
                                      {deletingHistoryId === order.id ? 'Removing...' : 'Remove'}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteHistoryId(order.id)}
                                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3 shrink-0" />
                                    <span>Remove from guest view</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Paid & Completed Customer History Section */}
                {historyGuestOrders.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                        Payment History
                      </h2>
                      <span className="font-mono text-xs text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                        {historyGuestOrders.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {historyGuestOrders.map((order) => {
                        const isDelivery = isOnlineMode || isOnlineDeliveryOrder(order);
                        const isCancelled = order.status === 'cancelled';
                        const timeStr = formatOrderClockTime(order);
                        return (
                          <article
                            key={order.id}
                            className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-4 space-y-2.5 shadow-[0_1px_2px_rgba(20,23,32,0.03)] dark:shadow-none"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 px-2 py-0.5 rounded-lg border ${
                                    isDelivery
                                      ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20'
                                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                                  }`}
                                >
                                  {isDelivery && <Bike className="w-3 h-3 shrink-0" />}
                                  <span>
                                    {isDelivery ? 'Delivery' : t.tableLabel} {order.tableCode}
                                  </span>
                                </span>

                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 whitespace-nowrap ${
                                    isCancelled ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                                  }`}
                                >
                                  {isCancelled ? (
                                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                                  ) : (
                                    <Banknote className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span>{getOrderStatusDisplayLabel(order.status, isDelivery)}</span>
                                </span>
                              </div>

                              <div className="space-y-0.5">
                                <div className="flex items-baseline gap-x-1.5 gap-y-0.5 flex-wrap">
                                  <span className="font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums whitespace-nowrap">
                                    {order.orderNumber}
                                  </span>
                                  {timeStr && (
                                    <span className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E] tabular-nums whitespace-nowrap">
                                      · {timeStr}
                                    </span>
                                  )}
                                </div>
                                {(order.guestLabel?.trim() || order.riderName) && (
                                  <p className="text-[11px] text-[#7C808B] dark:text-[#7A808E] flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                    {order.guestLabel?.trim() && (
                                      <span className="break-words">
                                        {order.guestLabel.trim()}
                                      </span>
                                    )}
                                    {order.guestLabel?.trim() && order.riderName && (
                                      <span aria-hidden="true">·</span>
                                    )}
                                    {order.riderName && (
                                      <span className="text-indigo-600 dark:text-indigo-400 font-medium whitespace-nowrap">
                                        Rider: {order.riderName}
                                      </span>
                                    )}
                                  </p>
                                )}
                              </div>
                            </div>

                            <ul className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-1.5 text-xs">
                              {order.items.map((item, idx) => {
                                const hasItemPromo =
                                  typeof item.originalPrice === 'number' &&
                                  item.originalPrice > item.price;
                                return (
                                  <li
                                    key={`${item.itemId}-${idx}`}
                                    className="flex items-start justify-between gap-2.5"
                                  >
                                    <div className="min-w-0 text-[#4A4E59] dark:text-[#C8CCD6]">
                                      <span className="font-mono text-[#7C808B] dark:text-[#7A808E] mr-1.5 tabular-nums">
                                        {item.quantity}×
                                      </span>
                                      <span>{item.name}</span>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="font-mono text-[#646873] dark:text-[#9499A6] tabular-nums">
                                        {formatCurrency(item.price * item.quantity, order.currency)}
                                      </span>
                                      {hasItemPromo && item.originalPrice !== undefined && (
                                        <span className="ml-1.5 font-mono text-[10px] line-through text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                                          {formatCurrency(
                                            item.originalPrice * item.quantity,
                                            order.currency
                                          )}
                                        </span>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>

                            {(() => {
                              const { discountTotal, hasDiscount } = getOrderDiscountSummary(order);
                              return (
                                <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-1">
                                  {hasDiscount && (
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                        Promo Saved
                                      </span>
                                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                                        -{formatCurrency(discountTotal, order.currency)}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-[#7C808B] dark:text-[#7A808E]">
                                      {isCancelled ? t.totalLabel : 'Total Paid'}
                                    </span>
                                    <span className="font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                                      {formatCurrency(order.totalAmount, order.currency)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Owner-Only Per-Order Customer History Removal */}
                            {isOwnerSession && (
                              <div className="pt-2 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-end">
                                {confirmDeleteHistoryId === order.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => setConfirmDeleteHistoryId(null)}
                                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-lg cursor-pointer"
                                    >
                                      {t.cancel}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingHistoryId === order.id}
                                      onClick={() => handleDeleteSingleCustomerHistory(order.id)}
                                      className="min-h-[34px] px-3 py-1 text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteHistoryId(order.id)}
                                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Remove</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Order More CTA + Owner Clear All / Guest Read-Only Note */}
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setCustomerTab('menu')}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.1] hover:border-amber-500/60 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Order More Dishes</span>
                  </button>

                  {isOwnerSession ? (
                    confirmClearTableHistory ? (
                      <div className="w-full px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                          {`Clear all ${trackedOrders.length} items?`}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={clearingTableHistory}
                            onClick={() => setConfirmClearTableHistory(false)}
                            className="min-h-[34px] px-3 py-1 text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] bg-white dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg cursor-pointer"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            disabled={clearingTableHistory}
                            onClick={handleClearTableCustomerHistory}
                            className="min-h-[34px] px-3 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg cursor-pointer"
                          >
                            {clearingTableHistory ? 'Clearing...' : 'Clear All'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearTableHistory(true)}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-white dark:bg-[#13161D] hover:bg-rose-500/10 border border-[#E5E3DC] dark:border-white/[0.08] hover:border-rose-500/30 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All</span>
                      </button>
                    )
                  ) : (
                    <p className="text-[11px] text-[#7C808B] dark:text-[#7A808E] text-center px-2 pt-0.5 leading-relaxed">
                      Order history is read-only. Only the restaurant owner can clear records.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Sticky Frosted Search & Swipeable Category Bar */}
            <section
              ref={searchStickyRef}
              className={`sticky top-[env(safe-area-inset-top)] z-20 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 py-2 !mt-1 sm:!mt-2 bg-[#F5F4F0]/92 dark:bg-[#0B0D11]/92 backdrop-blur-md space-y-3 border-b transition-colors ${
                isSearchPinned
                  ? 'border-[#E5E3DC] dark:border-white/[0.08] shadow-[0_4px_14px_rgba(20,23,32,0.06)] dark:shadow-none'
                  : 'border-transparent'
              }`}
            >
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchMenuPlaceholder}
                  aria-label={t.searchMenuPlaceholder}
                  className="w-full h-9 pl-9 pr-8 text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label={t.close}
                    onClick={() => setSearchQuery('')}
                    className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {categories.length > 0 &&
                (activeMenuDesign === 'editorial' ||
                activeMenuDesign === 'minimal' ||
                activeMenuDesign === 'notebook' ? (
                  <div className="flex items-center gap-5 overflow-x-auto no-scrollbar border-b border-[#E5E3DC] dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('ALL')}
                      className={`pb-2.5 pt-1 text-xs font-bold border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedCategory === 'ALL'
                          ? 'border-[#141720] dark:border-amber-400 text-[#141720] dark:text-amber-400'
                          : 'border-transparent text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                      }`}
                    >
                      {t.allCategories}
                    </button>
                    {promoCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('PROMO')}
                        className={`pb-2.5 pt-1 text-xs font-bold border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                          selectedCategory === 'PROMO'
                            ? 'border-rose-600 text-rose-600 dark:text-rose-400'
                            : 'border-transparent text-rose-600/80 dark:text-rose-400/80 hover:text-rose-600 dark:hover:text-rose-400'
                        }`}
                      >
                        <span>Promo</span>
                        <span className="font-mono text-[10.5px] tabular-nums">{promoCount}</span>
                      </button>
                    )}
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`pb-2.5 pt-1 text-xs font-bold border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedCategory === cat
                            ? 'border-[#141720] dark:border-amber-400 text-[#141720] dark:text-amber-400'
                            : 'border-transparent text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('ALL')}
                      className={`min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                        selectedCategory === 'ALL'
                          ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] shadow-xs'
                          : 'bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-[#4A4E59] dark:text-[#C8CCD6] hover:border-amber-500/40'
                      }`}
                    >
                      {t.allCategories}
                    </button>
                    {promoCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('PROMO')}
                        className={`min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] inline-flex items-center gap-1.5 ${
                          selectedCategory === 'PROMO'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15'
                        }`}
                      >
                        <span>Promo</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-90">
                          {promoCount}
                        </span>
                      </button>
                    )}
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                          selectedCategory === cat
                            ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] shadow-xs'
                            : 'bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-[#4A4E59] dark:text-[#C8CCD6] hover:border-amber-500/40'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                ))}
            </section>

            {/* Menu Sections Grouped by Category */}
            {groupedSections.length === 0 ? (
              <div className="!mt-1 sm:!mt-2 flex-1 flex items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl p-6 sm:p-8 text-center text-sm text-[#646873] dark:text-[#9499A6]">
                No menu items match your filter.
              </div>
            ) : activeMenuDesign === 'editorial' ? (
              <div className="!mt-2 sm:!mt-3 space-y-8 sm:space-y-10">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-4">
                    <div className="flex items-center gap-3 px-1">
                      <div className="flex-1 h-px bg-[#E5E3DC] dark:bg-white/[0.08]" />
                      <h2 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-[0.08em] text-[#141720] dark:text-[#F5F3EE] leading-[1.7] text-center">
                        {section.category}
                      </h2>
                      <div className="flex-1 h-px bg-[#E5E3DC] dark:bg-white/[0.08]" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden flex flex-col transition-all shadow-[0_4px_18px_rgba(20,23,32,0.05)] dark:shadow-none ${
                              item.isAvailable ? 'hover:border-amber-500/45' : 'opacity-60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[16/10] w-full bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden block shrink-0 cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/55 via-transparent to-transparent" />
                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                                  {item.isPopular && (
                                    <span className="px-2.5 py-1 rounded-full bg-[#0B0D11]/75 backdrop-blur-md text-amber-300 text-[10.5px] font-bold leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-2 py-1 rounded-full bg-rose-600 text-white font-mono text-[10.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <div className="p-4 sm:p-5 flex-1 flex flex-col gap-3">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left flex-1 space-y-1.5 cursor-pointer"
                              >
                                <h3 className="font-display text-base sm:text-[17px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.7] break-words">
                                  {item.name}
                                </h3>
                                {item.nameEn && (
                                  <p className="text-xs italic text-[#7C808B] dark:text-[#9499A6] leading-[1.7]">
                                    {item.nameEn}
                                  </p>
                                )}
                                {item.description && (
                                  <p className="text-xs sm:text-[12.5px] text-[#646873] dark:text-[#9499A6] leading-[1.85] line-clamp-2 break-words pt-0.5">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="pt-3.5 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                                    <span className="font-mono text-base font-extrabold tabular-nums text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-xs line-through tabular-nums text-[#7C808B] dark:text-[#7A808E] whitespace-nowrap">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-mono text-base font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-full p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-8 h-8 rounded-full bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shadow-xs cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="w-8 text-center font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-8 h-8 rounded-full bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] hover:opacity-90 active:scale-[0.97] rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>{t.addToOrder}</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'grid' ? (
              <div className="!mt-1.5 sm:!mt-2 space-y-5">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-2.5">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.7]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-semibold text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden flex flex-col shadow-[0_1px_3px_rgba(20,23,32,0.04)] dark:shadow-none ${
                              item.isAvailable ? 'hover:border-amber-500/40' : 'opacity-60'
                            }`}
                          >
                            <div className="relative aspect-square w-full bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden shrink-0">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="w-full h-full block cursor-pointer"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-lg bg-rose-600 text-white font-mono text-[10px] font-bold tabular-nums leading-none shadow-xs">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                              {item.isPopular && !hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#0B0D11]/75 backdrop-blur-sm text-amber-300 text-[10px] font-bold leading-none">
                                  {t.popularTag}
                                </span>
                              )}

                              {item.isAvailable && (
                                qtyInCart > 0 ? (
                                  <div className="absolute bottom-2 right-2 inline-flex items-center bg-[#141720]/95 dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] rounded-full p-0.5 shadow-md">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/15 dark:hover:bg-black/10 cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-6 text-center font-mono text-xs font-extrabold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/15 dark:hover:bg-black/10 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${item.name}`}
                                    onClick={() => addToCart(item, 1, '')}
                                    className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-white/95 dark:bg-[#13161D]/95 text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.14] hover:bg-amber-500 hover:text-[#0B0D11] hover:border-amber-500 flex items-center justify-center shadow-md active:scale-95 transition-all cursor-pointer"
                                  >
                                    <Plus className="w-4 h-4 stroke-[2.5]" />
                                  </button>
                                )
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="p-2.5 sm:p-3 text-left flex-1 flex flex-col justify-between gap-1.5 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <h3 className="text-[13px] sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.68] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {item.nameEn && (
                                  <p className="text-[11px] text-[#7C808B] dark:text-[#9499A6] truncate leading-[1.65] mt-0.5">
                                    {item.nameEn}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-baseline justify-between gap-1">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <div className="flex flex-wrap items-baseline gap-1.5">
                                    <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[10px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                                {!item.isAvailable && (
                                  <span className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'minimal' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-1">
                    <div className="flex items-baseline justify-between pb-2 border-b border-[#141720]/15 dark:border-white/[0.14]">
                      <h2 className="font-display text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.7]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="divide-y divide-[#E5E3DC] dark:divide-white/[0.08]">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`py-4 flex items-start justify-between gap-4 ${
                              item.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="w-full text-left space-y-1 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                  <h3 className="text-[15px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.7] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="text-[10.5px] font-mono font-semibold text-amber-700 dark:text-amber-400">
                                      · {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {item.nameEn && (
                                  <p className="text-[11.5px] text-[#7C808B] dark:text-[#9499A6] leading-[1.65]">
                                    {item.nameEn}
                                  </p>
                                )}
                                {item.description && (
                                  <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-[1.8] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex flex-wrap items-center gap-3 pt-1">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="font-mono text-sm font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[11px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-mono text-sm font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center border border-[#D8D4CA] dark:border-white/[0.15] rounded-lg p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-7 h-7 rounded flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-7 h-7 rounded flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>{t.addToOrder}</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="w-20 h-20 rounded-xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'spotlight' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6 sm:space-y-7">
                {groupedSections.map((section) => {
                  const [featuredItem, ...restItems] = section.items;
                  return (
                    <section key={section.category} className="space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <h2 className="font-display text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.6]">
                          {section.category}
                        </h2>
                        <span className="font-mono text-[11px] font-semibold text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                          {section.items.length}
                        </span>
                      </div>

                      {featuredItem && (() => {
                        const qtyInCart = getItemCountInCart(featuredItem.id);
                        return (
                          <article
                            key={featuredItem.id}
                            className={`bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_3px_16px_rgba(20,23,32,0.05)] dark:shadow-none transition-all ${
                              featuredItem.isAvailable ? 'hover:border-amber-500/45' : 'opacity-60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(featuredItem)}
                              className="relative aspect-[16/9] sm:aspect-[21/9] w-full bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden block cursor-pointer"
                            >
                              <FoodImage
                                src={featuredItem.imageUrl}
                                alt={featuredItem.name}
                                fallbackTitle={featuredItem.name}
                                className="w-full h-full object-cover object-center"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/55 via-transparent to-transparent" />
                              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                                <span className="px-2.5 py-1 rounded-full bg-amber-500 text-[#0B0D11] text-[10px] font-bold uppercase tracking-wide leading-none">
                                  Featured
                                </span>
                                {hasValidPromoPrice(featuredItem.price, featuredItem.promoPrice) && (
                                  <span className="px-2 py-1 rounded-full bg-rose-600 text-white font-mono text-[10px] font-bold tabular-nums leading-none">
                                    -{getItemDiscountPercent(featuredItem.price, featuredItem.promoPrice)}%
                                  </span>
                                )}
                              </div>
                            </button>

                            <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => openDishSheet(featuredItem)}
                                className="text-left min-w-0 flex-1 space-y-1 cursor-pointer"
                              >
                                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.55] break-words">
                                  {featuredItem.name}
                                </h3>
                                {featuredItem.description && (
                                  <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-[1.75] line-clamp-2 break-words">
                                    {featuredItem.description}
                                  </p>
                                )}
                                <div className="flex items-baseline gap-2 pt-0.5">
                                  {hasValidPromoPrice(featuredItem.price, featuredItem.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-sm sm:text-base font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                        {formatCurrency(featuredItem.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-xs line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                        {formatCurrency(featuredItem.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-sm sm:text-base font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                      {formatCurrency(featuredItem.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>
                              </button>

                              <div className="shrink-0">
                                {featuredItem.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-xl p-0.5">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(featuredItem.id)}
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="w-7 text-center font-mono text-xs font-bold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(featuredItem, 1, '')}
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(featuredItem, 1, '')}
                                      className="h-9 px-4 rounded-xl bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>{t.addToOrder}</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {restItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
                          {restItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden flex flex-col transition-all ${
                                  item.isAvailable ? 'hover:border-amber-500/45' : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center"
                                  />
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[10px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left cursor-pointer"
                                  >
                                    <h3 className="text-xs sm:text-[13px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.55] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                  </button>

                                  <div className="flex items-center justify-between gap-1.5">
                                    <div className="min-w-0">
                                      {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                        <div className="flex flex-col leading-tight">
                                          <span className="font-mono text-xs font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                            {formatCurrency(item.promoPrice, restaurant.currency)}
                                          </span>
                                          <span className="font-mono text-[10px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                            {formatCurrency(item.price, restaurant.currency)}
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="font-mono text-xs font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <button
                                          type="button"
                                          onClick={() => addToCart(item, 1, '')}
                                          aria-label={`Add ${item.name}`}
                                          className="h-7 min-w-[28px] px-2 rounded-lg bg-amber-500 text-[#0B0D11] font-mono text-[11px] font-extrabold tabular-nums inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
                                        >
                                          {qtyInCart}
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => addToCart(item, 1, '')}
                                          aria-label={`Add ${item.name}`}
                                          className="w-7 h-7 rounded-lg bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                                        Out
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'express' ? (
              <div className="!mt-1.5 sm:!mt-2 space-y-4">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-1.5">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-[#646873] dark:text-[#9499A6] leading-[1.6]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-semibold text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`px-3 py-2.5 sm:px-4 sm:py-3 flex items-center gap-3 ${
                              item.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <h3 className="text-[13px] sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.5] truncate">
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[9px] font-bold uppercase leading-none shrink-0">
                                    Hot
                                  </span>
                                )}
                                {hasValidPromoPrice(item.price, item.promoPrice) && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600/12 text-rose-600 dark:text-rose-400 font-mono text-[9px] font-bold tabular-nums leading-none shrink-0">
                                    -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                  </span>
                                )}
                              </div>

                              <div className="flex items-baseline gap-2">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[10.5px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>
                            </button>

                            <div className="shrink-0">
                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-xl p-0.5">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    aria-label={`Add ${item.name}`}
                                    className="w-8 h-8 rounded-xl bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] inline-flex items-center justify-center hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                )
                              ) : (
                                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'gallery' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-2.5">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="font-display text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.6]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-semibold text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                        {section.items.length} items
                      </span>
                    </div>

                    <div className="-mx-3.5 px-3.5 sm:-mx-6 sm:px-6 flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`w-[172px] sm:w-[200px] shrink-0 snap-start bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable ? 'hover:border-amber-500/45' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[4/5] w-full bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/55 via-transparent to-transparent" />

                              <span className="absolute top-2 right-2 px-2 py-1 rounded-full bg-white/92 dark:bg-[#0B0D11]/85 backdrop-blur-md font-mono text-[10.5px] font-extrabold tabular-nums text-[#141720] dark:text-amber-300 shadow-xs">
                                {formatCurrency(
                                  hasValidPromoPrice(item.price, item.promoPrice)
                                    ? item.promoPrice
                                    : item.price,
                                  restaurant.currency
                                )}
                              </span>

                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-2 left-2 flex flex-col gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-[#0B0D11] text-[9.5px] font-bold uppercase leading-none w-fit">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[9.5px] font-bold tabular-nums leading-none w-fit">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-0.5 cursor-pointer"
                              >
                                <h3 className="text-xs sm:text-[13px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.55] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {hasValidPromoPrice(item.price, item.promoPrice) && (
                                  <p className="font-mono text-[10px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </p>
                                )}
                              </button>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="w-full h-8 flex items-center justify-between bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-xl px-1">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="font-mono text-xs font-bold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-full h-8 rounded-xl bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] text-[11px] font-bold inline-flex items-center justify-center gap-1 hover:opacity-90 active:scale-[0.97] transition-all cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Add</span>
                                  </button>
                                )
                              ) : (
                                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 text-center py-1">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'notebook' ? (
              <div className="!mt-2 sm:!mt-3 space-y-4 sm:space-y-5">
                {groupedSections.map((section) => (
                  <section
                    key={section.category}
                    className="bg-[#FAF8F2] dark:bg-[#15181F] border border-[#DFD9CB] dark:border-white/[0.1] rounded-3xl p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex items-center gap-3 pb-2 border-b border-double border-[#CFC8B7] dark:border-white/[0.16]">
                      <h2 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] text-[#141720] dark:text-amber-300 leading-[1.6]">
                        {section.category}
                      </h2>
                      <div className="flex-1 h-px bg-[#DFD9CB] dark:bg-white/[0.08]" />
                      <span className="font-mono text-[10.5px] font-semibold text-[#7A7466] dark:text-[#9C978B] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="space-y-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`space-y-1 ${item.isAvailable ? '' : 'opacity-55'}`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="w-full text-left flex items-baseline gap-2 cursor-pointer group"
                            >
                              <span className="text-[14px] sm:text-[15px] font-bold text-[#141720] dark:text-[#F5F3EE] group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors leading-[1.6] break-words max-w-[65%]">
                                {item.name}
                              </span>
                              <span className="flex-1 border-b border-dotted border-[#B8B09E] dark:border-white/25 min-w-[16px] -translate-y-1" />
                              <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#141720] dark:text-amber-300 whitespace-nowrap shrink-0">
                                {formatCurrency(
                                  hasValidPromoPrice(item.price, item.promoPrice)
                                    ? item.promoPrice
                                    : item.price,
                                  restaurant.currency
                                )}
                              </span>
                            </button>

                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1 space-y-0.5">
                                {item.description && (
                                  <p className="text-xs text-[#6E685B] dark:text-[#A49E92] leading-[1.75] break-words">
                                    {item.description}
                                  </p>
                                )}
                                {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                  <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono">
                                    {item.isPopular && (
                                      <span className="font-bold text-amber-700 dark:text-amber-400">
                                        ★ {t.popularTag}
                                      </span>
                                    )}
                                    {hasValidPromoPrice(item.price, item.promoPrice) && (
                                      <span className="line-through text-[#8D8677] dark:text-[#7E7A70] tabular-nums">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="shrink-0 pt-0.5">
                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center border border-[#CFC8B7] dark:border-white/[0.15] rounded-lg p-0.5 bg-white/70 dark:bg-black/20">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CFC8B7] dark:border-white/[0.14] hover:border-amber-600 dark:hover:border-amber-400 text-[11px] font-bold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-700 dark:hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'split' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center gap-2.5 px-1">
                      <span className="w-1 h-4 rounded-full bg-amber-500 shrink-0" />
                      <h2 className="font-display text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.6]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-semibold text-[#7C808B] dark:text-[#7A808E] tabular-nums ml-auto">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {section.items.map((item, idx) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        const reversed = idx % 2 === 1;
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden flex ${
                              reversed ? 'flex-row-reverse' : 'flex-row'
                            } shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable ? 'hover:border-amber-500/45' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-[42%] sm:w-[36%] min-h-[126px] sm:min-h-[144px] bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-2 left-2 flex flex-col gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-[#0B0D11] text-[9.5px] font-bold uppercase leading-none w-fit">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[9.5px] font-bold tabular-nums leading-none w-fit">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <div className="flex-1 min-w-0 p-3 sm:p-4 flex flex-col justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-1 cursor-pointer"
                              >
                                <h3 className="text-sm sm:text-[15px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.55] break-words line-clamp-2">
                                  {item.name}
                                </h3>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#646873] dark:text-[#9499A6] leading-[1.7] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="min-w-0">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <div className="flex items-baseline gap-1.5 flex-wrap">
                                      <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10.5px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-xl p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="h-7 px-3 rounded-lg bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-90 active:scale-[0.97] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'zen' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="font-display text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.6]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-semibold text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#141720] shadow-[0_4px_16px_rgba(11,13,17,0.14)] group ${
                              item.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="absolute inset-0 w-full h-full block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/92 via-[#0B0D11]/35 to-[#0B0D11]/10" />
                            </button>

                            {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                              <div className="absolute top-3 left-3 flex items-center gap-1.5 pointer-events-none">
                                {item.isPopular && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-[#0B0D11] text-[10px] font-bold uppercase leading-none">
                                    {t.popularTag}
                                  </span>
                                )}
                                {hasValidPromoPrice(item.price, item.promoPrice) && (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white font-mono text-[10px] font-bold tabular-nums leading-none">
                                    -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 flex items-end justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer"
                              >
                                <h3 className="font-display text-sm sm:text-base font-extrabold text-white leading-[1.5] line-clamp-2 break-words drop-shadow-xs">
                                  {item.name}
                                </h3>
                                <div className="flex items-baseline gap-2">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums text-amber-300">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10.5px] line-through tabular-nums text-white/60">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums text-amber-300">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>
                              </button>

                              <div className="shrink-0">
                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#0B0D11]/85 backdrop-blur-md border border-white/15 rounded-xl p-0.5 text-white">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/15 cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/15 cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      aria-label={`Add ${item.name}`}
                                      className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0B0D11] inline-flex items-center justify-center shadow-md active:scale-95 transition-all cursor-pointer"
                                    >
                                      <Plus className="w-4 h-4 stroke-[2.5]" />
                                    </button>
                                  )
                                ) : (
                                  <span className="px-2 py-1 rounded-lg bg-black/70 text-[10.5px] font-semibold text-rose-300">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'polaroid' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-center gap-3 px-1">
                      <div className="flex-1 h-px bg-[#E5E3DC] dark:bg-white/[0.08]" />
                      <h2 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.1em] text-[#141720] dark:text-[#F5F3EE] leading-[1.6] text-center">
                        {section.category}
                      </h2>
                      <div className="flex-1 h-px bg-[#E5E3DC] dark:bg-white/[0.08]" />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-2 pb-3 flex flex-col gap-2.5 shadow-[0_3px_12px_rgba(20,23,32,0.05)] dark:shadow-none transition-all ${
                              item.isAvailable ? 'hover:border-amber-500/45' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-2 left-2 flex items-center gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-[#0B0D11] text-[9px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[9px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="text-center space-y-1 px-0.5 flex-1 cursor-pointer"
                            >
                              <h3 className="text-xs sm:text-[13px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.5] line-clamp-2 break-words">
                                {item.name}
                              </h3>
                              <div className="flex items-baseline justify-center gap-1.5 flex-wrap">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="font-mono text-xs font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[10px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-xs font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>
                            </button>

                            {item.isAvailable ? (
                              qtyInCart > 0 ? (
                                <div className="w-full h-8 flex items-center justify-between bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-xl px-1">
                                  <button
                                    type="button"
                                    aria-label="Decrease"
                                    onClick={() => decrementItemFromMenu(item.id)}
                                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="font-mono text-xs font-bold tabular-nums">
                                    {qtyInCart}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="Increase"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => addToCart(item, 1, '')}
                                  className="w-full h-8 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-amber-500 hover:text-[#0B0D11] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500 text-[#141720] dark:text-[#F5F3EE] text-[11px] font-bold inline-flex items-center justify-center gap-1 active:scale-[0.97] transition-all cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add</span>
                                </button>
                              )
                            ) : (
                              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 text-center py-1">
                                {t.soldOutTag}
                              </span>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'ribbon' ? (
              <div className="!mt-2 sm:!mt-3 space-y-5">
                {groupedSections.map((section) => (
                  <section
                    key={section.category}
                    className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none"
                  >
                    <div className="px-4 py-3 sm:px-5 bg-[#FAF9F6] dark:bg-[#171B23] border-b border-dashed border-[#D8D3C8] dark:border-white/[0.12] flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.5]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                        {section.items.length} dishes
                      </span>
                    </div>

                    <div className="divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
                      {section.items.map((item, idx) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        const numLabel = String(idx + 1).padStart(2, '0');
                        return (
                          <article
                            key={item.id}
                            className={`px-3.5 py-3 sm:px-5 sm:py-3.5 flex items-start gap-3 ${
                              item.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <span className="font-mono text-xs font-extrabold text-amber-700 dark:text-amber-400 tabular-nums pt-0.5 w-6 shrink-0">
                              {numLabel}
                            </span>

                            <div className="flex-1 min-w-0 space-y-1.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="w-full text-left space-y-0.5 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[13.5px] sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.55] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[9px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-600/12 text-rose-600 dark:text-rose-400 font-mono text-[9px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#646873] dark:text-[#9499A6] leading-[1.7] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center gap-3 flex-wrap">
                                <div className="flex items-baseline gap-1.5">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10.5px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-lg p-0.5">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] text-[11px] font-bold hover:opacity-90 active:scale-[0.97] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'tasting' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex flex-col items-center text-center gap-1 px-2">
                      <div className="flex items-center gap-3 w-full">
                        <div className="flex-1 h-px bg-[#DFD9CB] dark:bg-white/[0.1]" />
                        <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.55]">
                          {section.category}
                        </h2>
                        <div className="flex-1 h-px bg-[#DFD9CB] dark:bg-white/[0.1]" />
                      </div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-700/80 dark:text-amber-400/80 tabular-nums">
                        {section.items.length} selections
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-[#FAF8F3] dark:bg-[#13161D] border border-[#E2DDD0] dark:border-white/[0.08] rounded-3xl p-3.5 flex flex-col gap-3 transition-all ${
                              item.isAvailable ? 'hover:border-amber-500/45' : 'opacity-55'
                            }`}
                          >
                            <div className="flex items-start gap-3.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] ring-2 ring-amber-500/25 border-2 border-white dark:border-[#13161D] shadow-sm shrink-0 block cursor-pointer"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover object-center"
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="flex-1 min-w-0 text-left space-y-1 cursor-pointer pt-0.5"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[14px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.55] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-mono text-[9px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-rose-600/12 text-rose-600 dark:text-rose-400 font-mono text-[9px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                                {item.nameEn && item.nameEn !== item.name && (
                                  <p className="text-[11px] font-medium text-[#7C808B] dark:text-[#8E95A5] leading-[1.5] line-clamp-1">
                                    {item.nameEn}
                                  </p>
                                )}
                                {item.description && (
                                  <p className="text-[11.5px] text-[#5F6470] dark:text-[#9CA3B3] leading-[1.7] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>
                            </div>

                            <div className="pt-2.5 border-t border-dotted border-[#D8D1C0] dark:border-white/[0.1] flex items-center justify-between gap-2">
                              <div className="flex items-baseline gap-1.5 flex-wrap">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="font-mono text-[13px] font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[10.5px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-white dark:bg-[#1B1F29] border border-[#DDD6C6] dark:border-white/[0.1] rounded-full p-0.5">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="inline-flex items-center gap-1 h-7.5 px-3 rounded-full bg-white dark:bg-[#1B1F29] border border-[#D7CFC0] dark:border-white/[0.12] hover:border-amber-500 hover:bg-amber-500 hover:text-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] text-[11px] font-bold active:scale-[0.97] transition-all cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Add</span>
                                  </button>
                                )
                              ) : (
                                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'mosaic' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-1.5 h-5 rounded-full bg-amber-500 shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.55]">
                          {section.category}
                        </h2>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] font-mono text-[10.5px] font-bold tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {section.items.map((item, idx) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        const isWide = idx % 3 === 0;

                        if (isWide) {
                          return (
                            <article
                              key={item.id}
                              className={`col-span-2 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden flex flex-row shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none transition-all ${
                                item.isAvailable ? 'hover:border-amber-500/45' : 'opacity-55'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="relative w-[38%] sm:w-[34%] min-h-[124px] bg-[#ECEAE3] dark:bg-[#1B1F29] shrink-0 block cursor-pointer overflow-hidden"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover object-center"
                                />
                                {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                                    {item.isPopular && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-[#0B0D11] text-[9px] font-bold uppercase leading-none">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    {hasValidPromoPrice(item.price, item.promoPrice) && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[9px] font-bold tabular-nums leading-none">
                                        -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                      </span>
                                    )}
                                  </div>
                                )}
                              </button>

                              <div className="flex-1 min-w-0 p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="text-left space-y-1 cursor-pointer"
                                >
                                  <h3 className="text-[14px] sm:text-[15px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.55] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.description && (
                                    <p className="text-[11.5px] text-[#646873] dark:text-[#9499A6] leading-[1.7] line-clamp-2 break-words">
                                      {item.description}
                                    </p>
                                  )}
                                </button>

                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-baseline gap-1.5">
                                    {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                      <>
                                        <span className="font-mono text-[13px] font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                          {formatCurrency(item.promoPrice, restaurant.currency)}
                                        </span>
                                        <span className="font-mono text-[10.5px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      </>
                                    ) : (
                                      <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {item.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-xl p-0.5">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(item.id)}
                                          className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] text-[11px] font-bold hover:opacity-90 active:scale-[0.97] transition-all cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        <span>Add</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </article>
                          );
                        }

                        return (
                          <article
                            key={item.id}
                            className={`col-span-1 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable ? 'hover:border-amber-500/45' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[4/3] w-full bg-[#ECEAE3] dark:bg-[#1B1F29] block cursor-pointer overflow-hidden"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-2 left-2 flex items-center gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-[#0B0D11] text-[9px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[9px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left cursor-pointer"
                              >
                                <h3 className="text-[12.5px] sm:text-[13px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.5] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                              </button>

                              <div className="flex items-center justify-between gap-1.5">
                                <div className="min-w-0 flex flex-col">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-xs font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-lg p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-5.5 h-5.5 rounded flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4 text-center font-mono text-[10.5px] font-bold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-5.5 h-5.5 rounded flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-7.5 h-7.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] hover:bg-amber-500 hover:text-[#0B0D11] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500 text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center active:scale-[0.95] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'slate' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-[#12161E] text-amber-400 border border-white/[0.08] tabular-nums">
                        {String(section.items.length).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-[#141821] text-[#F5F3EE] border border-white/[0.09] rounded-3xl p-3 sm:p-3.5 flex flex-col gap-3 shadow-[0_4px_16px_rgba(12,15,22,0.12)] transition-all ${
                              item.isAvailable ? 'hover:border-amber-400/50' : 'opacity-55'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="relative w-20 h-20 rounded-2xl overflow-hidden bg-[#1E2330] border border-white/[0.08] shrink-0 block cursor-pointer"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover object-center"
                                />
                                {hasValidPromoPrice(item.price, item.promoPrice) && (
                                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[9px] font-bold tabular-nums leading-none">
                                    -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[14px] font-bold text-[#F5F3EE] leading-[1.55] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono text-[9px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#A4AAB9] leading-[1.7] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>
                            </div>

                            <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
                              <div className="flex items-baseline gap-1.5 flex-wrap">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="font-mono text-[13.5px] font-extrabold tabular-nums text-amber-400">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[10.5px] line-through tabular-nums text-[#7C8292]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-[13.5px] font-extrabold tabular-nums text-amber-400">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#1F2430] border border-white/[0.12] rounded-xl p-0.5">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-6 h-6 rounded-lg flex items-center justify-center text-[#F5F3EE] hover:bg-white/10 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums text-[#F5F3EE]">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-6 h-6 rounded-lg flex items-center justify-center text-[#F5F3EE] hover:bg-white/10 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="inline-flex items-center gap-1 h-7.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B0D11] text-[11px] font-extrabold active:scale-[0.97] transition-all cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Add</span>
                                  </button>
                                )
                              ) : (
                                <span className="text-[11px] font-semibold text-rose-400">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'lookbook' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[#E5E3DC] dark:border-white/[0.08] px-0.5">
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#141720] dark:text-[#F5F3EE] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-semibold text-[#7C808B] dark:text-[#8E95A5] tabular-nums">
                        {String(section.items.length).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-5 sm:gap-x-4 sm:gap-y-6">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`flex flex-col gap-2 ${item.isAvailable ? '' : 'opacity-55'}`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] block cursor-pointer group"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                              />

                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-2 left-2 flex items-center gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-[#0B0D11] text-[9px] font-bold uppercase leading-none shadow-sm">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[9px] font-bold tabular-nums leading-none shadow-sm">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="absolute bottom-2 left-2 px-2 py-1 rounded-full bg-white/95 dark:bg-[#0B0D11]/88 backdrop-blur-sm border border-black/[0.06] dark:border-white/[0.1] shadow-sm flex items-baseline gap-1">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="font-mono text-[11px] font-extrabold tabular-nums text-amber-700 dark:text-amber-400 leading-none">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[9px] line-through tabular-nums text-[#7C808B] dark:text-[#8E95A5] leading-none">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-[11px] font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE] leading-none">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>
                            </button>

                            <div className="flex items-start justify-between gap-2 px-0.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer"
                              >
                                <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.5] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {item.description && (
                                  <p className="hidden sm:block text-[11px] text-[#646873] dark:text-[#9499A6] leading-[1.6] line-clamp-1">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.1] rounded-full p-0.5 shrink-0">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-5.5 h-5.5 rounded-full flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] cursor-pointer"
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="w-4 text-center font-mono text-[10.5px] font-bold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-5.5 h-5.5 rounded-full flex items-center justify-center text-[#141720] dark:text-[#F5F3EE] cursor-pointer"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${item.name}`}
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-7 h-7 rounded-full bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] flex items-center justify-center hover:opacity-90 active:scale-[0.95] transition-all cursor-pointer shrink-0"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                )
                              ) : (
                                <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 shrink-0 pt-1">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'nordic' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#1D4ED8] dark:bg-sky-400 shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#0F2447] dark:text-[#EEF4FF] leading-[1.55]">
                          {section.category}
                        </h2>
                      </div>
                      <span className="font-mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-[#EFF4FF] dark:bg-blue-950/70 text-[#1D4ED8] dark:text-sky-300 border border-[#D4E2FA] dark:border-blue-800/50 tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#131B2A] border border-[#D8E2F0] dark:border-blue-900/45 rounded-3xl p-3 flex items-stretch justify-between gap-3 shadow-[0_2px_10px_rgba(15,36,71,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#1D4ED8]/45 dark:hover:border-sky-400/50'
                                : 'opacity-55'
                            }`}
                          >
                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-1 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[14px] font-bold text-[#0F2447] dark:text-[#EEF4FF] leading-[1.5] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-[#EFF4FF] dark:bg-blue-950 text-[#1D4ED8] dark:text-sky-300 border border-[#D4E2FA] dark:border-blue-800/60 font-mono text-[9px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-rose-600/12 text-rose-600 dark:text-rose-400 font-mono text-[9px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#506484] dark:text-[#9CB0CF] leading-[1.7] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="inline-flex items-baseline gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F5FB] dark:bg-[#1B263B]">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-xs font-extrabold tabular-nums text-[#1D4ED8] dark:text-sky-300">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10px] line-through tabular-nums text-[#6E82A3] dark:text-[#768CAE]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs font-extrabold tabular-nums text-[#0F2447] dark:text-[#EEF4FF]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#EFF4FF] dark:bg-[#1B263B] border border-[#C9DAFA] dark:border-blue-800/60 rounded-full p-0.5">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#1D4ED8] dark:text-sky-300 hover:bg-blue-600/10 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums text-[#0F2447] dark:text-[#EEF4FF]">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#1D4ED8] dark:text-sky-300 hover:bg-blue-600/10 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="inline-flex items-center gap-1 h-7.5 px-3 rounded-full bg-[#EFF4FF] dark:bg-blue-500/20 hover:bg-[#1D4ED8] hover:text-white dark:hover:bg-sky-400 dark:hover:text-[#0B1730] border border-[#CFDEFA] dark:border-blue-500/35 text-[#1D4ED8] dark:text-sky-300 text-[11px] font-bold active:scale-[0.97] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="w-24 sm:w-26 min-h-[104px] rounded-2xl overflow-hidden bg-[#E5EDF8] dark:bg-[#1C283E] shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'pop' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center gap-2.5 px-0.5">
                      <span className="inline-flex items-center px-3 py-1 rounded-xl bg-[#141720] dark:bg-[#E14D3A] text-white border-2 border-[#141720] dark:border-[#F5F3EE]/80 font-display text-xs sm:text-sm font-black leading-[1.4] shadow-[2px_2px_0_#E14D3A] dark:shadow-[2px_2px_0_rgba(245,243,238,0.2)]">
                        {section.category}
                      </span>
                      <div className="flex-1 h-0.5 bg-[#141720]/15 dark:bg-white/[0.15]" />
                      <span className="font-mono text-xs font-black text-[#141720] dark:text-[#FFF6F3] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#211A1C] border-2 border-[#141720] dark:border-[#F5F3EE]/75 rounded-2xl p-3 flex items-stretch gap-3 shadow-[3px_3px_0_#141720] dark:shadow-[3px_3px_0_rgba(245,243,238,0.2)] transition-all ${
                              item.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-24 h-24 rounded-xl overflow-visible shrink-0 block cursor-pointer"
                            >
                              <div className="w-full h-full rounded-xl overflow-hidden border-2 border-[#141720] dark:border-[#F5F3EE]/70 bg-[#F9EAE6] dark:bg-[#2C2124]">
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover object-center"
                                />
                              </div>

                              <div className="absolute -bottom-1.5 -left-1.5 px-2 py-0.5 rounded-lg bg-[#E14D3A] text-white border-2 border-[#141720] dark:border-[#F5F3EE]/80 font-mono text-[10.5px] font-black tabular-nums leading-tight shadow-[1.5px_1.5px_0_#141720] whitespace-nowrap">
                                {formatCurrency(
                                  hasValidPromoPrice(item.price, item.promoPrice)
                                    ? item.promoPrice
                                    : item.price,
                                  restaurant.currency
                                )}
                              </div>

                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-md bg-[#141720] text-[#FDE047] border border-[#141720] font-mono text-[9px] font-black tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 pl-0.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-1 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[14px] font-black text-[#141720] dark:text-[#FFF6F3] leading-[1.45] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#FDE047] text-[#141720] border border-[#141720] font-mono text-[8.5px] font-black uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] font-medium text-[#544644] dark:text-[#CBBAB7] leading-[1.65] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <span className="font-mono text-[10.5px] font-bold line-through tabular-nums text-[#7C6D6B] dark:text-[#9D8D8B]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                ) : (
                                  <span />
                                )}

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#FFF6F3] dark:bg-[#2C2124] border-2 border-[#141720] dark:border-[#F5F3EE]/75 rounded-xl p-0.5 shadow-[2px_2px_0_#141720]">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#FFF6F3] hover:bg-black/5 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-xs font-black tabular-nums text-[#141720] dark:text-[#FFF6F3]">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[#141720] dark:text-[#FFF6F3] hover:bg-black/5 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="inline-flex items-center gap-1 h-7.5 px-3 rounded-xl bg-[#E14D3A] text-white border-2 border-[#141720] dark:border-[#F5F3EE]/80 text-[11px] font-black uppercase tracking-wide shadow-[2px_2px_0_#141720] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] font-black text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'sakura' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-center gap-3 px-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C24163]/50 dark:bg-rose-400/50" />
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#501B2B] dark:text-[#FCEEF2] leading-[1.55] text-center">
                        {section.category}
                      </h2>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C24163]/50 dark:bg-rose-400/50" />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#22191D] border border-[#EED8DD] dark:border-rose-900/45 rounded-3xl p-2 flex flex-col gap-2.5 shadow-[0_2px_10px_rgba(194,65,99,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#C24163]/45 dark:hover:border-rose-400/50'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-square w-full rounded-2xl overflow-hidden bg-[#F7E6EB] dark:bg-[#2E2126] block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/95 dark:bg-[#1B1417]/88 backdrop-blur-sm border border-[#EED8DD]/80 dark:border-white/[0.1] shadow-xs flex items-baseline gap-1">
                                <span className="font-mono text-[10.5px] font-extrabold tabular-nums text-[#A83252] dark:text-rose-300 leading-none">
                                  {formatCurrency(
                                    hasValidPromoPrice(item.price, item.promoPrice)
                                      ? item.promoPrice
                                      : item.price,
                                    restaurant.currency
                                  )}
                                </span>
                              </div>
                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute bottom-2 left-2 flex items-center gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-[#C24163] text-white text-[8.5px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-[#501B2B] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="px-1 text-left flex-1 space-y-0.5 cursor-pointer"
                            >
                              <h3 className="text-[12.5px] sm:text-[13px] font-bold text-[#501B2B] dark:text-[#FCEEF2] leading-[1.5] line-clamp-2 break-words">
                                {item.name}
                              </h3>
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="block font-mono text-[10px] line-through tabular-nums text-[#9B727F] dark:text-[#9E7C87]">
                                  {formatCurrency(item.price, restaurant.currency)}
                                </span>
                              )}
                            </button>

                            {item.isAvailable ? (
                              qtyInCart > 0 ? (
                                <div className="w-full h-8 flex items-center justify-between bg-[#FDF2F5] dark:bg-[#2E2126] border border-[#EBC7D1] dark:border-rose-800/50 rounded-full px-1">
                                  <button
                                    type="button"
                                    aria-label="Decrease"
                                    onClick={() => decrementItemFromMenu(item.id)}
                                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#A83252] dark:text-rose-300 hover:bg-[#C24163]/10 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="font-mono text-xs font-bold tabular-nums text-[#501B2B] dark:text-[#FCEEF2]">
                                    {qtyInCart}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="Increase"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#A83252] dark:text-rose-300 hover:bg-[#C24163]/10 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => addToCart(item, 1, '')}
                                  className="w-full h-8 rounded-full bg-[#FBEBEF] dark:bg-rose-500/20 hover:bg-[#C24163] hover:text-white dark:hover:bg-rose-400 dark:hover:text-[#1B1417] text-[#A83252] dark:text-rose-300 border border-[#EED2DA] dark:border-rose-500/30 text-[11px] font-bold inline-flex items-center justify-center gap-1 active:scale-[0.97] transition-all cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add</span>
                                </button>
                              )
                            ) : (
                              <span className="block text-[11px] font-semibold text-rose-600 dark:text-rose-400 text-center py-1">
                                {t.soldOutTag}
                              </span>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'saffron' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-0.5 border-b border-[#E9D6C5] dark:border-orange-900/40 pb-1.5">
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#431407] dark:text-[#FFF3EB] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-bold text-[#C2410C] dark:text-orange-400 tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#211914] border border-[#E9D6C5] dark:border-orange-900/45 rounded-3xl overflow-hidden shadow-[0_3px_12px_rgba(154,52,18,0.05)] dark:shadow-none flex flex-col transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#C2410C]/45 dark:hover:border-orange-400/50'
                                : 'opacity-55'
                            }`}
                          >
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="relative aspect-[16/10] w-full bg-[#EFE0D2] dark:bg-[#2D221B] block cursor-pointer overflow-hidden"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover object-center"
                                />
                                {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                                    {item.isPopular && (
                                      <span className="px-2 py-0.5 rounded-md bg-[#431407]/90 text-[#FFF3EB] text-[9.5px] font-bold uppercase leading-none backdrop-blur-sm">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    {hasValidPromoPrice(item.price, item.promoPrice) && (
                                      <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[9.5px] font-bold tabular-nums leading-none">
                                        -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                      </span>
                                    )}
                                  </div>
                                )}
                              </button>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="absolute -bottom-4 right-3.5 h-9 inline-flex items-center bg-[#C2410C] text-white border-2 border-white dark:border-[#211914] rounded-full px-1 shadow-md">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-black/15 cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-5 text-center font-mono text-xs font-extrabold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-black/15 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${item.name}`}
                                    onClick={() => addToCart(item, 1, '')}
                                    className="absolute -bottom-4 right-3.5 w-9 h-9 rounded-full bg-[#C2410C] hover:bg-[#9A3412] text-white border-2 border-white dark:border-[#211914] shadow-md flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                )
                              ) : (
                                <span className="absolute -bottom-3 right-3.5 px-2.5 py-1 rounded-full bg-[#431407] text-[#FFF3EB] border-2 border-white dark:border-[#211914] text-[10px] font-bold">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="p-4 pt-5 text-left flex-1 flex flex-col justify-between gap-2 cursor-pointer"
                            >
                              <div className="space-y-1 pr-10">
                                <h3 className="text-[14.5px] font-bold text-[#431407] dark:text-[#FFF3EB] leading-[1.5] break-words">
                                  {item.name}
                                </h3>
                                {item.description && (
                                  <p className="text-xs text-[#735140] dark:text-[#CBAF9E] leading-[1.7] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-baseline gap-2 pt-1">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="font-mono text-sm font-extrabold tabular-nums text-[#C2410C] dark:text-orange-400">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[11px] line-through tabular-nums text-[#9B7A69] dark:text-[#8E7162]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-sm font-extrabold tabular-nums text-[#9A3412] dark:text-orange-300">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'lavender' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full bg-[#6D28D9] dark:bg-violet-400 shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#2E1065] dark:text-[#F5F1FD] leading-[1.55]">
                          {section.category}
                        </h2>
                      </div>
                      <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#EFEAF9] dark:bg-violet-950/70 text-[#5B21B6] dark:text-violet-300 tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#1C1726] border border-[#E7E0F4] dark:border-violet-900/45 rounded-2xl p-3 flex items-center gap-3 shadow-[0_2px_10px_rgba(76,29,149,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#6D28D9]/45 dark:hover:border-violet-400/50'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-16 h-16 sm:w-18 sm:h-18 rounded-xl overflow-hidden bg-[#ECE5F8] dark:bg-[#272035] shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-rose-600 text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3 className="text-[13.5px] sm:text-sm font-bold text-[#2E1065] dark:text-[#F5F1FD] leading-[1.5] break-words">
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-[#6D28D9]/12 dark:bg-violet-500/20 text-[#5B21B6] dark:text-violet-300 font-mono text-[8.5px] font-bold uppercase leading-none">
                                    {t.popularTag}
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className="text-[11.5px] text-[#665680] dark:text-[#ACA0C6] leading-[1.65] line-clamp-2 break-words">
                                  {item.description}
                                </p>
                              )}
                            </button>

                            <div className="flex flex-col items-end justify-center gap-1.5 shrink-0">
                              <div className="text-right leading-tight">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="block font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#6D28D9] dark:text-violet-300">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="block font-mono text-[9.5px] line-through tabular-nums text-[#8A7DA0] dark:text-[#7F7296]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#2E1065] dark:text-[#F5F1FD]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#F3EEFC] dark:bg-[#282038] border border-[#D8CDEF] dark:border-violet-800/60 rounded-xl p-0.5">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-5.5 h-5.5 rounded-lg flex items-center justify-center text-[#5B21B6] dark:text-violet-300 cursor-pointer"
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="w-4.5 text-center font-mono text-[10.5px] font-bold tabular-nums text-[#2E1065] dark:text-[#F5F1FD]">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-5.5 h-5.5 rounded-lg flex items-center justify-center text-[#5B21B6] dark:text-violet-300 cursor-pointer"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${item.name}`}
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-7.5 h-7.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] dark:bg-violet-500 dark:hover:bg-violet-400 text-white dark:text-[#15121D] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                )
                              ) : (
                                <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'citrus' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="inline-flex items-center gap-2">
                        <span className="w-3 h-3 rounded-sm bg-[#F5C542] border border-[#2B2118]/20 shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-black text-[#2B2118] dark:text-[#FEF7E0] leading-[1.55]">
                          {section.category}
                        </h2>
                      </span>
                      <span className="font-mono text-[10.5px] font-extrabold px-2 py-0.5 rounded-md bg-[#FFF4D2] dark:bg-[#2B2316] text-[#85580A] dark:text-amber-300 tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`rounded-2xl overflow-hidden border border-[#EEDB9E] dark:border-amber-900/45 flex flex-col shadow-[0_2px_10px_rgba(180,120,10,0.06)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#D9A21B] dark:hover:border-amber-400/55'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[4/3] w-full bg-[#F7E9BF] dark:bg-[#2D2416] block cursor-pointer overflow-hidden"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-2 left-2 flex items-center gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#2B2118] text-[#F5C542] text-[8.5px] font-extrabold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[8.5px] font-extrabold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <div className="bg-[#FFF4D2] dark:bg-[#261F14] p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-0.5 cursor-pointer"
                              >
                                <h3 className="text-[12.5px] sm:text-[13.5px] font-extrabold text-[#2B2118] dark:text-[#FEF7E0] leading-[1.45] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                              </button>

                              <div className="flex items-center justify-between gap-1.5">
                                <div className="min-w-0 leading-tight">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="block font-mono text-xs font-black tabular-nums text-[#9A3412] dark:text-amber-300">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="block font-mono text-[9.5px] line-through tabular-nums text-[#7C6848] dark:text-[#9D8D70]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs font-black tabular-nums text-[#2B2118] dark:text-[#FEF7E0]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-white dark:bg-[#1B170F] border border-[#2B2118]/20 dark:border-amber-700/50 rounded-lg p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-5.5 h-5.5 rounded flex items-center justify-center text-[#2B2118] dark:text-amber-200 cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4 text-center font-mono text-[10.5px] font-extrabold tabular-nums text-[#2B2118] dark:text-amber-100">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-5.5 h-5.5 rounded flex items-center justify-center text-[#2B2118] dark:text-amber-200 cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-7.5 h-7.5 rounded-lg bg-[#2B2118] dark:bg-[#F5C542] text-[#F5C542] dark:text-[#2B2118] flex items-center justify-center hover:opacity-90 active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'obsidian' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-br-md rounded-tl-md bg-[#0F766E] dark:bg-teal-400 shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#134E4A] dark:text-[#E6F7F5] leading-[1.55]">
                          {section.category}
                        </h2>
                      </div>
                      <span className="font-mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-[#E1F3F2] dark:bg-teal-950/70 text-[#0F766E] dark:text-teal-300 tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#132426] border border-[#CBE4E2] dark:border-teal-900/50 rounded-3xl overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(15,118,110,0.05)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#0F766E]/50 dark:hover:border-teal-400/50'
                                : 'opacity-55'
                            }`}
                          >
                            <div className="flex items-start gap-3 pr-3.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="relative w-24 h-24 sm:w-26 sm:h-26 rounded-br-[28px] overflow-hidden bg-[#D9EFEE] dark:bg-[#1B3336] shrink-0 block cursor-pointer"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover object-center"
                                />
                                {hasValidPromoPrice(item.price, item.promoPrice) && (
                                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[9px] font-bold tabular-nums leading-none">
                                    -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="flex-1 min-w-0 pt-3 text-left space-y-1 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[14px] font-bold text-[#134E4A] dark:text-[#E6F7F5] leading-[1.5] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-[#0F766E]/12 dark:bg-teal-400/20 text-[#0F766E] dark:text-teal-300 font-mono text-[8.5px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#4C6E6B] dark:text-[#98B9B6] leading-[1.7] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>
                            </div>

                            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                              <div className="flex items-baseline gap-1.5 flex-wrap">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="font-mono text-[13.5px] font-extrabold tabular-nums text-[#0F766E] dark:text-teal-300">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[10px] line-through tabular-nums text-[#6E8B88] dark:text-[#739491]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-[13.5px] font-extrabold tabular-nums text-[#134E4A] dark:text-[#E6F7F5]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#E7F5F4] dark:bg-[#1B3336] border border-[#BFE2DF] dark:border-teal-700/60 rounded-full p-0.5">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#0F766E] dark:text-teal-300 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums text-[#134E4A] dark:text-[#E6F7F5]">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#0F766E] dark:text-teal-300 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="inline-flex items-center gap-1 h-7.5 px-3 rounded-full bg-[#0F766E] hover:bg-[#115E59] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#0B2624] text-[11px] font-bold active:scale-[0.97] transition-all cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Add</span>
                                  </button>
                                )
                              ) : (
                                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'espresso' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section
                    key={section.category}
                    className="bg-white dark:bg-[#221C17] border border-[#DED2C2] dark:border-stone-700/60 rounded-3xl overflow-hidden shadow-[0_2px_10px_rgba(62,39,35,0.04)] dark:shadow-none"
                  >
                    <div className="px-4 py-3 sm:px-5 bg-[#F6F1EA] dark:bg-[#1B1612] border-b border-[#DED2C2] dark:border-stone-700/60 flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#3E2723] dark:text-[#F5EADC] leading-[1.5]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[10.5px] font-bold text-[#7A5C48] dark:text-[#C8AD90] tabular-nums">
                        {String(section.items.length).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="divide-y divide-[#EDE4D8] dark:divide-stone-700/45">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        const effectivePrice = hasValidPromoPrice(item.price, item.promoPrice)
                          ? item.promoPrice
                          : item.price;
                        return (
                          <article
                            key={item.id}
                            className={`px-3.5 py-3 sm:px-5 sm:py-3.5 flex items-center gap-3 ${
                              item.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[#EAE0D3] dark:bg-[#2E261F] shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3 className="text-[13.5px] sm:text-sm font-bold text-[#3E2723] dark:text-[#F5EADC] leading-[1.5] break-words">
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#EFE4D5] dark:bg-stone-700 text-[#5D4037] dark:text-[#EBD6BE] font-mono text-[8.5px] font-bold uppercase leading-none">
                                    {t.popularTag}
                                  </span>
                                )}
                                {hasValidPromoPrice(item.price, item.promoPrice) && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600/12 text-rose-600 dark:text-rose-400 font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                    -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className="text-[11.5px] text-[#7A5C48] dark:text-[#BEA68F] leading-[1.65] line-clamp-1 sm:line-clamp-2 break-words">
                                  {item.description}
                                </p>
                              )}
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="block font-mono text-[10px] line-through tabular-nums text-[#9E8470] dark:text-[#96816D]">
                                  {formatCurrency(item.price, restaurant.currency)}
                                </span>
                              )}
                            </button>

                            <div className="shrink-0">
                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#3E2723] dark:bg-[#D7B899] text-[#F8EFE4] dark:text-[#231912] rounded-full p-0.5 shadow-xs">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-6.5 h-6.5 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-5 text-center font-mono text-xs font-extrabold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-6.5 h-6.5 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#3E2723] hover:bg-[#5D4037] dark:bg-[#D7B899] dark:hover:bg-[#E5CAAE] text-[#F8EFE4] dark:text-[#231912] font-mono text-[11px] font-extrabold tabular-nums active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
                                  >
                                    <span>{formatCurrency(effectivePrice, restaurant.currency)}</span>
                                    <Plus className="w-3 h-3 shrink-0" />
                                  </button>
                                )
                              ) : (
                                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'monochrome' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="border border-[#0A0A0A] dark:border-white/70 bg-white dark:bg-[#0C0C0D]">
                    <div className="px-3.5 py-2.5 sm:px-4 border-b border-[#0A0A0A] dark:border-white/40 flex items-baseline justify-between gap-2">
                      <h2 className="font-display text-sm sm:text-[15px] font-black uppercase tracking-[0.04em] text-[#0A0A0A] dark:text-white leading-[1.5]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-bold text-[#0A0A0A]/70 dark:text-white/70 tabular-nums">
                        [{String(section.items.length).padStart(2, '0')}]
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-[#0A0A0A]/20 dark:bg-white/25">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#0C0C0D] p-2.5 sm:p-3 flex flex-col gap-2.5 ${
                              item.isAvailable ? '' : 'opacity-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-square w-full overflow-hidden bg-[#F1F1F1] dark:bg-[#19191B] block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A] font-mono text-[8.5px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 bg-rose-600 text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="text-left flex-1 space-y-0.5 cursor-pointer"
                            >
                              <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#0A0A0A] dark:text-white leading-[1.45] line-clamp-2 break-words">
                                {item.name}
                              </h3>
                              {item.description && (
                                <p className="hidden sm:block text-[11px] text-[#52525B] dark:text-[#A1A1AA] leading-[1.6] line-clamp-1">
                                  {item.description}
                                </p>
                              )}
                            </button>

                            <div className="pt-2 border-t border-[#0A0A0A]/15 dark:border-white/20 flex items-center justify-between gap-1.5">
                              <div className="min-w-0 leading-tight">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="block font-mono text-xs font-extrabold tabular-nums text-[#0A0A0A] dark:text-white">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="block font-mono text-[9.5px] line-through tabular-nums text-[#71717A]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-xs font-extrabold tabular-nums text-[#0A0A0A] dark:text-white">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center border border-[#0A0A0A] dark:border-white/75 shrink-0">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-6 h-6 flex items-center justify-center text-[#0A0A0A] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="w-4.5 text-center font-mono text-[10.5px] font-bold tabular-nums text-[#0A0A0A] dark:text-white">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-6 h-6 flex items-center justify-center text-[#0A0A0A] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${item.name}`}
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-7 h-7 bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] flex items-center justify-center hover:opacity-85 active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                )
                              ) : (
                                <span className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 shrink-0">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'jade' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center gap-3 px-1">
                      <div className="flex-1 h-px bg-[#C8A252]/55" />
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#8C1D18] dark:text-[#F0D284] leading-[1.55] text-center">
                        {section.category}
                      </h2>
                      <div className="flex-1 h-px bg-[#C8A252]/55" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#231918] border border-[#DEC99A] dark:border-[#C8A252]/40 rounded-xl p-3 flex items-stretch gap-3 shadow-[0_2px_10px_rgba(140,29,24,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#8C1D18]/50 dark:hover:border-[#F0D284]/60'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-lg overflow-hidden bg-[#F2E4CE] dark:bg-[#352622] border border-[#C8A252]/65 shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-sm bg-[#8C1D18] text-[#F0D284] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-0.5 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[14px] font-bold text-[#4A1715] dark:text-[#FCEFE3] leading-[1.5] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-sm bg-[#C8A252]/20 text-[#8C1D18] dark:text-[#F0D284] border border-[#C8A252]/40 font-mono text-[8.5px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#734C41] dark:text-[#CBB29D] leading-[1.65] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-dotted border-[#DEC99A] dark:border-[#C8A252]/25">
                                <div className="flex items-baseline gap-1.5">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#8C1D18] dark:text-[#F0D284]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10px] line-through tabular-nums text-[#947664] dark:text-[#8E7767]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#8C1D18] dark:text-[#F0D284]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#FBF6EF] dark:bg-[#191211] border border-[#C8A252]/70 rounded-md p-0.5">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded flex items-center justify-center text-[#8C1D18] dark:text-[#F0D284] cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums text-[#4A1715] dark:text-[#FCEFE3]">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded flex items-center justify-center text-[#8C1D18] dark:text-[#F0D284] cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="inline-flex items-center gap-1 h-7.5 px-2.5 rounded-md bg-[#8C1D18] hover:bg-[#721612] text-[#FBF6EF] border border-[#C8A252]/65 text-[11px] font-bold active:scale-[0.96] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'indigo' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-2 h-2 rounded-xs bg-[#4338CA] dark:bg-indigo-400 shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#1E1B4B] dark:text-[#F0F1FE] leading-[1.55]">
                          {section.category}
                        </h2>
                      </div>
                      <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-[#E8EAFA] dark:bg-indigo-950 text-[#312E81] dark:text-indigo-300 tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        const effectivePrice = hasValidPromoPrice(item.price, item.promoPrice)
                          ? item.promoPrice
                          : item.price;
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#181A2E] border border-[#D7D9F2] dark:border-indigo-900/50 rounded-2xl p-2 flex flex-col gap-2 shadow-[0_2px_10px_rgba(49,46,129,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#4338CA]/50 dark:hover:border-indigo-400/55'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#E5E7FA] dark:bg-[#232642] block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {(item.isPopular || hasValidPromoPrice(item.price, item.promoPrice)) && (
                                <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#312E81] text-white text-[8.5px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="px-0.5 text-left flex-1 space-y-0.5 cursor-pointer"
                            >
                              <h3 className="text-[12.5px] sm:text-[13px] font-bold text-[#1E1B4B] dark:text-[#F0F1FE] leading-[1.45] line-clamp-2 break-words">
                                {item.name}
                              </h3>
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="block font-mono text-[9.5px] line-through tabular-nums text-[#7C80A3] dark:text-[#8387AC]">
                                  {formatCurrency(item.price, restaurant.currency)}
                                </span>
                              )}
                            </button>

                            {item.isAvailable ? (
                              qtyInCart > 0 ? (
                                <div className="h-8 rounded-xl bg-[#312E81] dark:bg-[#4338CA] text-white flex items-center justify-between px-1">
                                  <button
                                    type="button"
                                    aria-label="Decrease"
                                    onClick={() => decrementItemFromMenu(item.id)}
                                    className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-white/15 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="font-mono text-xs font-extrabold tabular-nums">
                                    {qtyInCart}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="Increase"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-white/15 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => addToCart(item, 1, '')}
                                  className="h-8 w-full rounded-xl overflow-hidden flex items-stretch border border-[#CFD3F0] dark:border-indigo-700/60 active:scale-[0.97] transition-transform cursor-pointer"
                                >
                                  <span className="flex-1 bg-[#F1F2FC] dark:bg-[#232642] text-[#1E1B4B] dark:text-[#E8EAFC] font-mono text-[10.5px] font-extrabold tabular-nums flex items-center justify-center px-1.5 truncate">
                                    {formatCurrency(effectivePrice, restaurant.currency)}
                                  </span>
                                  <span className="w-8 bg-[#312E81] hover:bg-[#4338CA] dark:bg-indigo-400 dark:hover:bg-indigo-300 text-white dark:text-[#111221] flex items-center justify-center shrink-0">
                                    <Plus className="w-3.5 h-3.5" />
                                  </span>
                                </button>
                              )
                            ) : (
                              <span className="block text-[11px] font-semibold text-rose-600 dark:text-rose-400 text-center py-1">
                                {t.soldOutTag}
                              </span>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'sand' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2 px-1 border-b border-[#DED8CE] dark:border-stone-700/55 pb-1.5">
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#2F2A24] dark:text-[#F5F1EA] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-semibold text-[#8A6D46] dark:text-[#D5BC99] tabular-nums">
                        {section.items.length} selections
                      </span>
                    </div>

                    <div className="space-y-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-[#FCFBF8] dark:bg-[#1E1C19] border border-[#E2DCD1] dark:border-stone-700/55 rounded-3xl p-3.5 sm:p-4 flex items-start gap-3.5 sm:gap-4 shadow-[0_2px_10px_rgba(63,58,50,0.03)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#8A6D46]/50 dark:hover:border-[#D5BC99]/50'
                                : 'opacity-55'
                            }`}
                          >
                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-1 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[14.5px] sm:text-[15.5px] font-bold text-[#2F2A24] dark:text-[#F5F1EA] leading-[1.5] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#8A6D46]/12 dark:bg-[#D5BC99]/18 text-[#6E5636] dark:text-[#D5BC99] font-mono text-[9px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-rose-600/12 text-rose-600 dark:text-rose-400 font-mono text-[9px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-xs text-[#645C50] dark:text-[#B8B0A3] leading-[1.75] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-2.5 flex-wrap pt-0.5">
                                <div className="flex items-baseline gap-2">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-[13.5px] font-extrabold tabular-nums text-[#6E5636] dark:text-[#D5BC99]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10.5px] line-through tabular-nums text-[#8F8678] dark:text-[#8A8275]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-[13.5px] font-extrabold tabular-nums text-[#2F2A24] dark:text-[#F5F1EA]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#F2EEE6] dark:bg-[#292622] border border-[#D8D0C2] dark:border-stone-600 rounded-full p-0.5">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6.5 h-6.5 rounded-full flex items-center justify-center text-[#3F3A32] dark:text-[#EAE3D7] cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-xs font-bold tabular-nums text-[#2F2A24] dark:text-[#F5F1EA]">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6.5 h-6.5 rounded-full flex items-center justify-center text-[#3F3A32] dark:text-[#EAE3D7] cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="inline-flex items-center gap-1 h-7.5 px-3 rounded-full bg-transparent hover:bg-[#2F2A24] hover:text-[#F5F1EA] dark:hover:bg-[#D5BC99] dark:hover:text-[#161513] border border-[#BDB3A2] dark:border-stone-500 text-[#3F3A32] dark:text-[#EAE3D7] text-[11px] font-bold active:scale-[0.96] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Select</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="w-26 h-24 sm:w-34 sm:h-28 rounded-2xl overflow-hidden bg-[#E7E1D7] dark:bg-[#2C2924] shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'olive' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-[#2B311D] dark:text-[#F2F0E8] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[11px] font-bold text-[#4D5D2E] dark:text-[#9CB268] tabular-nums">
                        {section.items.length} dishes
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#21231C] border border-[#E2E0D4] dark:border-stone-700/50 border-l-4 border-l-[#4D5D2E] dark:border-l-[#9CB268] rounded-2xl p-3 flex items-stretch gap-3 shadow-[0_2px_10px_rgba(77,93,46,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#4D5D2E]/50 dark:hover:border-[#9CB268]/60'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-20 h-20 rounded-xl overflow-hidden bg-[#E9E8DC] dark:bg-[#313429] shrink-0 block cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-rose-600 text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-0.5 cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="text-[14px] font-bold text-[#2B311D] dark:text-[#F2F0E8] leading-[1.5] break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-[#4D5D2E]/12 dark:bg-[#9CB268]/20 text-[#4D5D2E] dark:text-[#C4D695] font-mono text-[8.5px] font-bold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#5D6150] dark:text-[#B5B6A9] leading-[1.65] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-baseline gap-1.5">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#4D5D2E] dark:text-[#B9CC82]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10px] line-through tabular-nums text-[#848678] dark:text-[#86887B]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#2B311D] dark:text-[#F2F0E8]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#F1F0E8] dark:bg-[#2C2F25] border border-[#D4D3C3] dark:border-stone-600 rounded-full p-0.5">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#2B311D] dark:text-[#F2F0E8] cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums text-[#2B311D] dark:text-[#F2F0E8]">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#2B311D] dark:text-[#F2F0E8] cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="inline-flex items-center gap-1 h-7.5 px-3 rounded-full bg-[#4D5D2E] hover:bg-[#3F4C25] dark:bg-[#9CB268] dark:hover:bg-[#AFC37D] text-[#F8F7F2] dark:text-[#171813] text-[11px] font-bold active:scale-[0.96] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'vermilion' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center gap-2.5 border-b border-[#1C1917]/15 dark:border-white/[0.12] pb-1.5 px-0.5">
                      <span className="w-2 h-2 rounded-xs bg-[#D93829] dark:bg-[#FF786B] shrink-0" />
                      <h2 className="font-display text-sm sm:text-[15px] font-black text-[#1C1917] dark:text-[#FBF8F3] leading-[1.55] flex-1">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[10.5px] font-bold text-[#D93829] dark:text-[#FF786B] tabular-nums">
                        {String(section.items.length).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                      {section.items.map((item, idx) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#231B19] border border-[#E6DDD1] dark:border-stone-700/55 rounded-2xl overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(28,25,23,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#D93829]/50 dark:hover:border-[#FF786B]/55'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[16/10] w-full bg-[#EFE7DC] dark:bg-[#332724] block cursor-pointer overflow-hidden border-b border-[#1C1917]/10 dark:border-white/[0.08]"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-xs bg-[#D93829] text-white font-mono text-[9px] font-extrabold tabular-nums leading-none">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-xs bg-[#1C1917] text-[#FBF8F3] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-0.5 cursor-pointer"
                              >
                                <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#1C1917] dark:text-[#FBF8F3] leading-[1.45] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="inline-block px-1.5 py-0.5 rounded-xs bg-[#D93829]/10 dark:bg-[#FF786B]/15 text-[#D93829] dark:text-[#FF786B] font-mono text-[8px] font-extrabold uppercase leading-none">
                                    {t.popularTag}
                                  </span>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-1.5">
                                <div className="min-w-0 leading-tight">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="block font-mono text-xs font-extrabold tabular-nums text-[#D93829] dark:text-[#FF786B]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="block font-mono text-[9.5px] line-through tabular-nums text-[#78716C] dark:text-[#9C928B]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs font-extrabold tabular-nums text-[#1C1917] dark:text-[#FBF8F3]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#FBF4F3] dark:bg-[#312321] border border-[#D93829]/35 rounded-full p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-5.5 h-5.5 rounded-full flex items-center justify-center text-[#D93829] dark:text-[#FF786B] cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4 text-center font-mono text-[10.5px] font-extrabold tabular-nums text-[#1C1917] dark:text-[#FBF8F3]">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-5.5 h-5.5 rounded-full flex items-center justify-center text-[#D93829] dark:text-[#FF786B] cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-7.5 h-7.5 rounded-full bg-[#D93829] hover:bg-[#B82D20] text-white flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'copper' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center gap-2.5 px-0.5">
                      <span className="w-2 h-2 rotate-45 bg-[#B4532A] dark:bg-[#E0895F] shrink-0" />
                      <h2 className="font-display text-sm sm:text-[15px] font-black text-[#2B1D16] dark:text-[#F7EFE7] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="flex-1 border-b border-dashed border-[#B4532A]/30 dark:border-[#E0895F]/25" />
                      <span className="font-mono text-[10.5px] font-bold text-[#B4532A] dark:text-[#E0895F] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#221B17] border border-[#E5D7C8] dark:border-stone-700/55 rounded-t-[28px] rounded-b-xl overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(180,83,42,0.05)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#B4532A]/55 dark:hover:border-[#E0895F]/55'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[4/3] w-full bg-[#EFE1D2] dark:bg-[#342822] block cursor-pointer overflow-hidden"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-full bg-[#B4532A] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="px-2.5 sm:px-3 pt-2.5 pb-2 flex-1 flex flex-col justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-0.5 cursor-pointer"
                              >
                                <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#2B1D16] dark:text-[#F7EFE7] leading-[1.45] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="inline-block px-1.5 py-0.5 rounded-full bg-[#B4532A]/10 dark:bg-[#E0895F]/15 text-[#B4532A] dark:text-[#E0895F] font-mono text-[8px] font-extrabold uppercase leading-none">
                                    {t.popularTag}
                                  </span>
                                )}
                              </button>

                              <div className="pt-2 border-t border-dashed border-[#B4532A]/30 dark:border-[#E0895F]/25 flex items-center justify-between gap-1.5">
                                <div className="min-w-0 leading-tight">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="block font-mono text-xs font-extrabold tabular-nums text-[#B4532A] dark:text-[#E0895F]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="block font-mono text-[9.5px] line-through tabular-nums text-[#8C7A6B] dark:text-[#A39387]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs font-extrabold tabular-nums text-[#2B1D16] dark:text-[#F7EFE7]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#FAF3EC] dark:bg-[#2F241E] border border-[#B4532A]/40 dark:border-[#E0895F]/40 rounded-full p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-5.5 h-5.5 rounded-full flex items-center justify-center text-[#B4532A] dark:text-[#E0895F] cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4 text-center font-mono text-[10.5px] font-extrabold tabular-nums text-[#2B1D16] dark:text-[#F7EFE7]">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-5.5 h-5.5 rounded-full flex items-center justify-center text-[#B4532A] dark:text-[#E0895F] cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="h-7 px-2.5 rounded-full border border-[#B4532A] dark:border-[#E0895F] text-[#B4532A] dark:text-[#E0895F] hover:bg-[#B4532A] hover:text-white dark:hover:bg-[#E0895F] dark:hover:text-[#161210] inline-flex items-center justify-center gap-0.5 font-mono text-[10px] font-bold active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'harbor' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-[#CFE0E6] dark:border-slate-700/60 pb-1.5 px-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-1.5 h-4 rounded-full bg-[#0F5C73] dark:bg-[#5CC1D8] shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-black text-[#0D2229] dark:text-[#ECF6F9] leading-[1.55] truncate">
                          {section.category}
                        </h2>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#E3F1F5] dark:bg-[#16303A] font-mono text-[10px] font-bold text-[#0F5C73] dark:text-[#5CC1D8] tabular-nums shrink-0">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#13222A] border border-[#D4E3E9] dark:border-slate-700/55 rounded-2xl overflow-hidden flex items-stretch shadow-[0_2px_10px_rgba(15,92,115,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#0F5C73]/45 dark:hover:border-[#5CC1D8]/45'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-28 sm:w-32 min-h-[108px] self-stretch bg-[#DDECF1] dark:bg-[#1D3944] border-r border-[#0F5C73]/15 dark:border-[#5CC1D8]/15 shrink-0 cursor-pointer overflow-hidden"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-[#0F5C73] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="flex-1 min-w-0 p-3 flex flex-col justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-1 cursor-pointer min-w-0"
                              >
                                <div className="flex items-start gap-1.5 flex-wrap">
                                  <h3 className="text-[13.5px] sm:text-sm font-bold text-[#0D2229] dark:text-[#ECF6F9] leading-[1.45] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="inline-block px-1.5 py-0.5 rounded-md bg-[#0F5C73]/10 dark:bg-[#5CC1D8]/15 text-[#0F5C73] dark:text-[#5CC1D8] font-mono text-[8px] font-extrabold uppercase leading-none shrink-0 mt-0.5">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#4C6D79] dark:text-[#9CBDC8] leading-[1.55] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E6F0F4] dark:border-slate-700/45">
                                <div className="min-w-0 leading-tight">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <div className="flex items-baseline gap-1.5 flex-wrap">
                                      <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#0F5C73] dark:text-[#5CC1D8]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10px] line-through tabular-nums text-[#7C98A3] dark:text-[#6E8E9B]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#0D2229] dark:text-[#ECF6F9]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#E8F3F7] dark:bg-[#19333E] border border-[#0F5C73]/30 dark:border-[#5CC1D8]/35 rounded-full p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#0F5C73] dark:text-[#5CC1D8] cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4.5 text-center font-mono text-[11px] font-extrabold tabular-nums text-[#0D2229] dark:text-[#ECF6F9]">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#0F5C73] dark:text-[#5CC1D8] cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-8 h-8 rounded-full bg-[#0F5C73] hover:bg-[#0B495B] dark:bg-[#5CC1D8] dark:hover:bg-[#76CDE0] text-white dark:text-[#0C161B] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-4 h-4" />
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'pistachio' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <div className="inline-flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#2E7D4F] dark:bg-[#7BD49A] shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-black text-[#1C3B26] dark:text-[#ECF8EE] leading-[1.55] truncate">
                          {section.category}
                        </h2>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#E5F4E7] dark:bg-[#223526] font-mono text-[10px] font-bold text-[#2E7D4F] dark:text-[#7BD49A] tabular-nums shrink-0">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#1A241B] border border-[#CBE0CC] dark:border-emerald-900/50 rounded-3xl p-2 flex flex-col gap-2 shadow-[0_2px_10px_rgba(46,125,79,0.05)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#2E7D4F]/55 dark:hover:border-[#7BD49A]/55'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-square w-full rounded-2xl bg-[#E0F0E2] dark:bg-[#263628] block cursor-pointer overflow-hidden"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[#2E7D4F] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                              {item.isPopular && (
                                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-white/95 dark:bg-[#121812]/90 text-[#2E7D4F] dark:text-[#7BD49A] font-mono text-[8px] font-extrabold uppercase leading-none shadow-xs">
                                  {t.popularTag}
                                </span>
                              )}
                            </button>

                            <div className="px-1 flex-1 flex flex-col justify-between gap-2 text-center">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-center cursor-pointer"
                              >
                                <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#1C3B26] dark:text-[#ECF8EE] leading-[1.45] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                              </button>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="w-full inline-flex items-center justify-between bg-[#2E7D4F] dark:bg-[#7BD49A] text-white dark:text-[#121812] rounded-full px-1 py-0.5">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/10"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="font-mono text-[11px] font-extrabold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/10"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${item.name}`}
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-full h-8 rounded-full bg-[#E6F4E8] dark:bg-[#233627] hover:bg-[#2E7D4F] dark:hover:bg-[#7BD49A] text-[#1C5E37] dark:text-[#8BE0A8] hover:text-white dark:hover:text-[#121812] border border-[#2E7D4F]/25 dark:border-[#7BD49A]/30 inline-flex items-center justify-center gap-1.5 font-mono text-[11px] font-extrabold tabular-nums active:scale-[0.97] transition-all cursor-pointer"
                                  >
                                    <span>
                                      {formatCurrency(
                                        hasValidPromoPrice(item.price, item.promoPrice)
                                          ? item.promoPrice
                                          : item.price,
                                        restaurant.currency
                                      )}
                                    </span>
                                    <Plus className="w-3 h-3 shrink-0" />
                                  </button>
                                )
                              ) : (
                                <div className="h-8 rounded-full bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center">
                                  <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'amber' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-2.5">
                    <div className="flex items-center gap-2 border-b border-[#E5A13E]/40 pb-1.5 px-0.5">
                      <span className="w-1.5 h-3.5 rounded-xs bg-[#E5A13E] shrink-0" />
                      <h2 className="font-display text-sm sm:text-[15px] font-black text-[#1C1917] dark:text-[#FBF6EC] leading-[1.55] flex-1">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[10.5px] font-bold text-[#B87615] dark:text-[#F3C068] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#1D1A17] border border-[#E6DAC6] dark:border-stone-700/60 rounded-2xl p-3 flex items-stretch gap-3 shadow-[0_2px_8px_rgba(26,23,20,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#E5A13E]/70 dark:hover:border-[#E5A13E]/60'
                                : 'opacity-55'
                            }`}
                          >
                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-1 cursor-pointer min-w-0"
                              >
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="font-mono text-xs font-black tabular-nums text-[#B87615] dark:text-[#F3C068]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10px] line-through tabular-nums text-[#9A8F82]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs font-black tabular-nums text-[#B87615] dark:text-[#F3C068]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-xs bg-[#1A1714] dark:bg-[#E5A13E]/15 text-[#F3C068] font-mono text-[8px] font-extrabold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>

                                <h3 className="text-[13.5px] sm:text-sm font-bold text-[#1C1917] dark:text-[#FBF6EC] leading-[1.45] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#665C52] dark:text-[#B8AA99] leading-[1.55] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between pt-0.5">
                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#1A1714] text-[#FBF6EC] border border-[#E5A13E]/50 rounded-lg p-0.5">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded flex items-center justify-center text-[#F3C068] cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-[11px] font-extrabold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded flex items-center justify-center text-[#F3C068] cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="h-7 px-2.5 rounded-lg bg-[#1A1714] hover:bg-[#2E2721] dark:bg-[#E5A13E] dark:hover:bg-[#F3C068] text-[#F3C068] dark:text-[#1A1714] inline-flex items-center gap-1 font-mono text-[10.5px] font-extrabold active:scale-[0.95] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-23 h-23 sm:w-25 sm:h-25 rounded-xl bg-[#EFE6D8] dark:bg-[#2F2924] border border-[#E6DAC6] dark:border-stone-700/50 shrink-0 self-center cursor-pointer overflow-hidden"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded-xs bg-[#E5A13E] text-[#1A1714] font-mono text-[8px] font-extrabold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'berry' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center gap-2.5 px-1">
                      <span className="w-2 h-2 rounded-full bg-[#7B1E43] dark:bg-[#F07AA7] shrink-0" />
                      <h2 className="font-display text-sm sm:text-[15px] font-black text-[#3A1624] dark:text-[#FBF0F4] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="flex-1 h-px bg-[#E7CFD8] dark:bg-rose-900/45" />
                      <span className="font-mono text-[10.5px] font-bold text-[#7B1E43] dark:text-[#F07AA7] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#24171E] border border-[#E7CFD8] dark:border-rose-900/45 rounded-3xl p-3 flex items-center gap-3.5 shadow-[0_2px_10px_rgba(123,30,67,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#7B1E43]/45 dark:hover:border-[#F07AA7]/45'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-19 h-25 sm:w-21 sm:h-27 rounded-full bg-[#F2E0E7] dark:bg-[#3A222E] ring-2 ring-[#E7CFD8] dark:ring-rose-900/55 shrink-0 cursor-pointer overflow-hidden"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute bottom-2 inset-x-1 text-center px-1 py-0.5 rounded-full bg-[#7B1E43] text-white font-mono text-[8px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="flex-1 min-w-0 self-stretch py-0.5 flex flex-col justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-1 cursor-pointer min-w-0"
                              >
                                <div className="flex items-start gap-1.5 flex-wrap">
                                  <h3 className="text-[13.5px] sm:text-sm font-bold text-[#3A1624] dark:text-[#FBF0F4] leading-[1.45] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-[#7B1E43]/10 dark:bg-[#F07AA7]/15 text-[#7B1E43] dark:text-[#F07AA7] font-mono text-[8px] font-extrabold uppercase leading-none shrink-0 mt-0.5">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11.5px] text-[#6E4455] dark:text-[#CEB0BD] leading-[1.55] line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0 leading-tight">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <div className="flex items-baseline gap-1.5 flex-wrap">
                                      <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#7B1E43] dark:text-[#F07AA7]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-[10px] line-through tabular-nums text-[#A1818E]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="font-mono text-xs sm:text-[13px] font-extrabold tabular-nums text-[#3A1624] dark:text-[#FBF0F4]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#7B1E43] dark:bg-[#F07AA7] text-white dark:text-[#181014] rounded-full p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4.5 text-center font-mono text-[11px] font-extrabold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="h-7.5 px-3 rounded-full border border-[#7B1E43] dark:border-[#F07AA7] text-[#7B1E43] dark:text-[#F07AA7] hover:bg-[#7B1E43] hover:text-white dark:hover:bg-[#F07AA7] dark:hover:text-[#181014] inline-flex items-center gap-1 font-mono text-[10.5px] font-bold active:scale-[0.95] transition-all cursor-pointer shrink-0"
                                    >
                                      <span>Order</span>
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'cocoa' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between border-b-2 border-[#5B3A29]/20 dark:border-[#D9A787]/20 pb-1.5 px-0.5">
                      <h2 className="font-display text-sm sm:text-[15px] font-black text-[#3E271B] dark:text-[#F4EAE0] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[10.5px] font-bold text-[#C2412D] dark:text-[#F28B77] tabular-nums">
                        {String(section.items.length).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#221E19] border border-[#DDD2C3] dark:border-stone-700/55 rounded-2xl p-2.5 flex flex-col gap-2.5 shadow-[0_2px_10px_rgba(91,58,41,0.05)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#5B3A29]/50 dark:hover:border-[#D9A787]/45'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[4/3] w-full rounded-xl bg-[#E6DBCC] dark:bg-[#332C24] overflow-hidden cursor-pointer block"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              <span className="absolute bottom-0 left-0 px-2.5 py-1 rounded-tr-xl bg-[#3E271B] dark:bg-[#161411] text-[#FAF5EE] font-mono text-xs font-extrabold tabular-nums">
                                {formatCurrency(
                                  hasValidPromoPrice(item.price, item.promoPrice)
                                    ? item.promoPrice
                                    : item.price,
                                  restaurant.currency
                                )}
                              </span>
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-[#C2412D] text-white font-mono text-[9px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="px-0.5 flex items-start justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left min-w-0 flex-1 space-y-0.5 cursor-pointer"
                              >
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h3 className="text-[13.5px] sm:text-sm font-bold text-[#3E271B] dark:text-[#F4EAE0] leading-[1.45] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="px-1.5 py-0.5 rounded-xs bg-[#C2412D]/12 text-[#C2412D] dark:text-[#F28B77] font-mono text-[8px] font-extrabold uppercase leading-none shrink-0">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                {hasValidPromoPrice(item.price, item.promoPrice) && (
                                  <span className="block font-mono text-[10px] line-through tabular-nums text-[#8F7A6B]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                                {item.description && (
                                  <p className="text-[11.5px] text-[#6B5344] dark:text-[#C5B2A3] leading-[1.55] line-clamp-2 break-words pt-0.5">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#F4ECE1] dark:bg-[#2E2720] border border-[#5B3A29]/30 dark:border-[#D9A787]/35 rounded-full p-0.5 shrink-0 mt-0.5">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#5B3A29] dark:text-[#D9A787] cursor-pointer"
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="w-4.5 text-center font-mono text-[11px] font-extrabold tabular-nums text-[#3E271B] dark:text-[#F4EAE0]">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#5B3A29] dark:text-[#D9A787] cursor-pointer"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${item.name}`}
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-8.5 h-8.5 rounded-full bg-[#5B3A29] hover:bg-[#462C1E] dark:bg-[#D9A787] dark:hover:bg-[#E4BB9F] text-[#FAF5EE] dark:text-[#161411] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer shrink-0 mt-0.5"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                )
                              ) : (
                                <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400 shrink-0 mt-1">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'mint' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-center gap-3 px-1">
                      <span className="h-px flex-1 bg-[#CFE2DF] dark:bg-teal-900/50" />
                      <h2 className="font-display text-sm sm:text-[15px] font-black text-[#163A36] dark:text-[#E7F5F3] leading-[1.55] shrink-0">
                        {section.category}
                      </h2>
                      <span className="h-px flex-1 bg-[#CFE2DF] dark:bg-teal-900/50" />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#162121] border border-[#CFE2DF] dark:border-teal-900/50 rounded-2xl overflow-hidden flex flex-col items-center text-center shadow-[0_2px_10px_rgba(31,110,102,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#1F6E66]/50 dark:hover:border-[#66C9BE]/50'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[5/4] w-full bg-[#DCECE9] dark:bg-[#213333] block cursor-pointer overflow-hidden"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[#1F6E66] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="p-2.5 sm:p-3 flex-1 w-full flex flex-col items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="w-full flex flex-col items-center gap-1 cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-1">
                                  <span className="w-1 h-1 rounded-full bg-[#1F6E66]/60 dark:bg-[#66C9BE]/60" />
                                  <span className="w-1 h-1 rounded-full bg-[#1F6E66]/60 dark:bg-[#66C9BE]/60" />
                                </span>
                                <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#163A36] dark:text-[#E7F5F3] leading-[1.45] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-[#1F6E66]/10 dark:bg-[#66C9BE]/15 text-[#1F6E66] dark:text-[#66C9BE] font-mono text-[8px] font-extrabold uppercase leading-none">
                                    {t.popularTag}
                                  </span>
                                )}
                              </button>

                              <div className="w-full pt-2 border-t border-[#E6F1EF] dark:border-teal-900/40 flex flex-col items-center gap-1.5">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <div className="flex items-baseline justify-center gap-1.5 flex-wrap">
                                    <span className="font-mono text-xs font-extrabold tabular-nums text-[#1F6E66] dark:text-[#66C9BE]">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[9.5px] line-through tabular-nums text-[#7C9794]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-mono text-xs font-extrabold tabular-nums text-[#163A36] dark:text-[#E7F5F3]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#1F6E66] dark:bg-[#66C9BE] text-white dark:text-[#0F1616] rounded-full p-0.5">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4.5 text-center font-mono text-[10.5px] font-extrabold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="h-6.5 px-3 rounded-full border border-[#1F6E66]/45 dark:border-[#66C9BE]/45 text-[#1F6E66] dark:text-[#66C9BE] hover:bg-[#1F6E66] hover:text-white dark:hover:bg-[#66C9BE] dark:hover:text-[#0F1616] inline-flex items-center gap-1 font-mono text-[10px] font-bold active:scale-[0.95] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'bronze' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center justify-between border-b-2 border-[#1B2430]/80 dark:border-[#FF8B52]/40 pb-1.5 px-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#E65D1F] dark:bg-[#FF8B52] shrink-0" />
                        <h2 className="font-display text-sm sm:text-[15px] font-black text-[#1B2430] dark:text-[#FFF8EB] leading-[1.55] truncate">
                          {section.category}
                        </h2>
                      </div>
                      <span className="font-mono text-[10.5px] font-extrabold text-[#E65D1F] dark:text-[#FF9E6B] tabular-nums">
                        {String(section.items.length).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#231F1B] border border-[#1B2430]/20 dark:border-stone-700/60 border-b-[3px] border-b-[#1B2430] dark:border-b-[#FF8B52]/70 rounded-2xl p-3 flex items-center gap-3 transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#E65D1F]/60 dark:hover:border-[#FF8B52]/70'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-[#F3E5CE] dark:bg-[#3A3027] ring-2 ring-[#E65D1F] dark:ring-[#FF8B52] p-0.5 shrink-0 cursor-pointer overflow-hidden"
                            >
                              <div className="w-full h-full rounded-full overflow-hidden">
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover object-center"
                                />
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
                            >
                              <div className="flex items-start gap-1.5 flex-wrap">
                                <h3 className="text-[13.5px] sm:text-sm font-black text-[#1B2430] dark:text-[#FFF8EB] leading-[1.4] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="px-1.5 py-0.5 rounded-xs bg-[#E65D1F] text-white font-mono text-[8px] font-extrabold uppercase leading-none shrink-0 mt-0.5">
                                    {t.popularTag}
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className="text-[11.5px] text-[#545D6A] dark:text-[#C5B8A8] leading-[1.5] line-clamp-2 break-words">
                                  {item.description}
                                </p>
                              )}
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="inline-block font-mono text-[9px] font-extrabold text-[#E65D1F] dark:text-[#FF9E6B]">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}% OFF
                                </span>
                              )}
                            </button>

                            <div className="flex flex-col items-end justify-center gap-1.5 shrink-0">
                              <div className="text-right leading-tight">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <>
                                    <span className="block font-mono text-xs font-black tabular-nums text-[#E65D1F] dark:text-[#FF9E6B]">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="block font-mono text-[9.5px] line-through tabular-nums text-[#888D96]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-xs font-black tabular-nums text-[#1B2430] dark:text-[#FFF8EB]">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}
                              </div>

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#1B2430] dark:bg-[#FF8B52] text-white dark:text-[#181512] rounded-lg p-0.5">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-5.5 h-5.5 rounded flex items-center justify-center cursor-pointer"
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="w-4 text-center font-mono text-[10.5px] font-extrabold tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-5.5 h-5.5 rounded flex items-center justify-center cursor-pointer"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${item.name}`}
                                    onClick={() => addToCart(item, 1, '')}
                                    className="w-8 h-8 rounded-lg bg-[#E65D1F] hover:bg-[#C94D16] dark:bg-[#FF8B52] dark:hover:bg-[#FFA070] text-white dark:text-[#181512] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                )
                              ) : (
                                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'terracotta' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-3">
                    <div className="flex items-center gap-2.5 px-1">
                      <span className="w-4 h-1 rounded-full bg-[#B85D3B] dark:bg-[#E89270] shrink-0" />
                      <h2 className="font-display text-sm sm:text-[15px] font-black text-[#33211A] dark:text-[#FAF0E8] leading-[1.55] flex-1">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[10.5px] font-bold text-[#B85D3B] dark:text-[#E89270] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`relative bg-white dark:bg-[#231B17] border border-[#E5D3C5] dark:border-stone-700/55 rounded-2xl overflow-hidden flex items-stretch shadow-[0_2px_10px_rgba(184,93,59,0.04)] dark:shadow-none transition-all ${
                              item.isAvailable
                                ? 'hover:border-[#B85D3B]/55 dark:hover:border-[#E89270]/55'
                                : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative w-26 sm:w-30 min-h-[108px] self-stretch bg-[#EBD7C9] dark:bg-[#3A2B24] rounded-tr-[24px] overflow-hidden shrink-0 cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-[#B85D3B] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="flex-1 min-w-0 p-3 flex flex-col justify-between gap-2">
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="text-left min-w-0 flex-1 space-y-0.5 cursor-pointer"
                                >
                                  <h3 className="text-[13.5px] sm:text-sm font-bold text-[#33211A] dark:text-[#FAF0E8] leading-[1.45] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="inline-block px-1.5 py-0.5 rounded-full bg-[#B85D3B]/10 dark:bg-[#E89270]/15 text-[#B85D3B] dark:text-[#E89270] font-mono text-[8px] font-extrabold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </button>

                                <div className="text-right shrink-0 px-2 py-1 -mt-3 -mr-3 rounded-bl-xl bg-[#F6EAE1] dark:bg-[#33261F] leading-tight">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="block font-mono text-[11px] font-extrabold tabular-nums text-[#B85D3B] dark:text-[#E89270]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="block font-mono text-[9px] line-through tabular-nums text-[#967D70]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-[11px] font-extrabold tabular-nums text-[#33211A] dark:text-[#FAF0E8]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-end justify-between gap-2">
                                {item.description ? (
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left min-w-0 flex-1 cursor-pointer"
                                  >
                                    <p className="text-[11.5px] text-[#6E5042] dark:text-[#CEB4A5] leading-[1.5] line-clamp-2 break-words">
                                      {item.description}
                                    </p>
                                  </button>
                                ) : (
                                  <span className="flex-1" />
                                )}

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#B85D3B] dark:bg-[#E89270] text-white dark:text-[#171210] rounded-full p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4.5 text-center font-mono text-[11px] font-extrabold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="h-7 px-3 rounded-full bg-[#B85D3B] hover:bg-[#9C4C2E] dark:bg-[#E89270] dark:hover:bg-[#F0A486] text-white dark:text-[#171210] inline-flex items-center gap-1 font-mono text-[10.5px] font-bold active:scale-[0.95] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'cobalt' ? (
              <div className="!mt-2 sm:!mt-3 space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-2">
                    <div className="flex items-center justify-between border-b-2 border-[#1E40AF] dark:border-[#6B92FF] pb-1 px-0.5">
                      <h2 className="font-display text-sm sm:text-[15px] font-black text-[#111827] dark:text-[#F5F7FC] leading-[1.55]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF] dark:text-[#6B92FF] tabular-nums">
                        [{String(section.items.length).padStart(2, '0')}]
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-[#111827]/15 dark:bg-white/[0.14] border border-[#111827]/15 dark:border-white/[0.14]">
                      {section.items.map((item, idx) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#161B24] flex flex-col ${
                              item.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="relative aspect-[16/10] w-full bg-[#E5EAF6] dark:bg-[#1E2A45] block cursor-pointer overflow-hidden border-b border-[#111827]/10 dark:border-white/[0.08]"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover object-center"
                              />
                              <span className="absolute top-0 left-0 px-1.5 py-0.5 bg-[#1E40AF] dark:bg-[#6B92FF] text-white dark:text-[#101319] font-mono text-[9px] font-black tabular-nums leading-none">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {hasValidPromoPrice(item.price, item.promoPrice) && (
                                <span className="absolute top-0 right-0 px-1.5 py-0.5 bg-[#111827] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                  -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="text-left space-y-1 cursor-pointer"
                              >
                                <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#111827] dark:text-[#F5F7FC] leading-[1.45] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="inline-block px-1 py-0.5 border border-[#1E40AF]/40 dark:border-[#6B92FF]/45 text-[#1E40AF] dark:text-[#6B92FF] font-mono text-[8px] font-extrabold uppercase leading-none">
                                    {t.popularTag}
                                  </span>
                                )}
                              </button>

                              <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#111827]/10 dark:border-white/[0.08]">
                                <div className="min-w-0 leading-tight">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <>
                                      <span className="block font-mono text-xs font-extrabold tabular-nums text-[#1E40AF] dark:text-[#6B92FF]">
                                        {formatCurrency(item.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="block font-mono text-[9.5px] line-through tabular-nums text-[#6B7280]">
                                        {formatCurrency(item.price, restaurant.currency)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-mono text-xs font-extrabold tabular-nums text-[#111827] dark:text-[#F5F7FC]">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#1E40AF] dark:bg-[#6B92FF] text-white dark:text-[#101319] p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-5.5 h-5.5 flex items-center justify-center cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4 text-center font-mono text-[10.5px] font-extrabold tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-5.5 h-5.5 flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-7.5 h-7.5 bg-[#1E40AF] hover:bg-[#17338C] dark:bg-[#6B92FF] dark:hover:bg-[#89A8FF] text-white dark:text-[#101319] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeMenuDesign === 'atelier' ? (
              <div className="!mt-2.5 sm:!mt-3.5 space-y-8">
                {groupedSections.map((section, sectionIdx) => {
                  const [leadItem, ...restItems] = section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* Refined Fine-Dining Section Header */}
                      <div className="text-center space-y-1.5 px-2">
                        <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.26em] text-[#A8823B] dark:text-[#E3C582]">
                          Course {String(sectionIdx + 1).padStart(2, '0')} · {section.items.length}{' '}
                          {section.items.length === 1 ? 'Dish' : 'Dishes'}
                        </span>
                        <div className="flex items-center justify-center gap-3">
                          <span className="h-px flex-1 max-w-[72px] bg-gradient-to-r from-transparent to-[#C8A25A]/60" />
                          <h2 className="font-display text-base sm:text-lg font-black text-[#1A1815] dark:text-[#FBF6EC] leading-[1.45]">
                            {section.category}
                          </h2>
                          <span className="h-px flex-1 max-w-[72px] bg-gradient-to-l from-transparent to-[#C8A25A]/60" />
                        </div>
                      </div>

                      {/* Signature Course Feature Card */}
                      {leadItem && (() => {
                        const qtyInCart = getItemCountInCart(leadItem.id);
                        return (
                          <article
                            key={leadItem.id}
                            className={`relative rounded-3xl overflow-hidden bg-[#121110] border border-[#C8A25A]/55 shadow-[0_12px_32px_rgba(18,17,16,0.16)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] ${
                              leadItem.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(leadItem)}
                              className="relative aspect-[16/10] sm:aspect-[21/9] w-full block overflow-hidden cursor-pointer text-left"
                            >
                              <FoodImage
                                src={leadItem.imageUrl}
                                alt={leadItem.name}
                                fallbackTitle={leadItem.name}
                                className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C0B] via-[#0D0C0B]/45 to-transparent" />
                              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#121110]/80 backdrop-blur-md border border-[#E3C582]/55 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#E3C582]">
                                01 · Featured
                              </span>
                              {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) && (
                                <span className="absolute top-3 right-3 px-2 py-1 rounded-full bg-[#C8A25A] text-[#121110] font-mono text-[9.5px] font-black tabular-nums">
                                  -{getItemDiscountPercent(leadItem.price, leadItem.promoPrice)}%
                                </span>
                              )}

                              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 space-y-1">
                                <h3 className="font-display text-lg sm:text-2xl font-black text-[#FBF6EC] leading-[1.35] break-words">
                                  {leadItem.name}
                                </h3>
                                {leadItem.description && (
                                  <p className="text-xs sm:text-[13px] text-[#DED3BF] leading-[1.65] line-clamp-2 break-words max-w-xl">
                                    {leadItem.description}
                                  </p>
                                )}
                              </div>
                            </button>

                            <div className="px-4 py-3 sm:px-5 bg-[#121110] border-t border-[#C8A25A]/30 flex items-center justify-between gap-3">
                              <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                                {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) ? (
                                  <>
                                    <span className="font-mono text-sm sm:text-base font-black text-[#E3C582] tabular-nums">
                                      {formatCurrency(leadItem.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-xs line-through text-[#9A8F7C] tabular-nums">
                                      {formatCurrency(leadItem.price, restaurant.currency)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-sm sm:text-base font-black text-[#E3C582] tabular-nums">
                                    {formatCurrency(leadItem.price, restaurant.currency)}
                                  </span>
                                )}
                                {leadItem.isPopular && (
                                  <span className="px-1.5 py-0.5 rounded border border-[#E3C582]/40 font-mono text-[8.5px] font-bold uppercase text-[#E3C582]">
                                    {t.popularTag}
                                  </span>
                                )}
                              </div>

                              {leadItem.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#C8A25A] text-[#121110] rounded-full p-0.5 shrink-0">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(leadItem.id)}
                                      className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/10"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-5.5 text-center font-mono text-xs font-black tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(leadItem, 1, '')}
                                      className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/10"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Add ${leadItem.name}`}
                                    onClick={() => addToCart(leadItem, 1, '')}
                                    className="h-8.5 px-4 rounded-full bg-gradient-to-r from-[#C8A25A] to-[#E3C582] hover:brightness-105 text-[#121110] inline-flex items-center gap-1.5 font-mono text-[11px] font-black uppercase tracking-wider active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                  >
                                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                    <span>Order</span>
                                  </button>
                                )
                              ) : (
                                <span className="text-xs font-bold text-rose-400 shrink-0">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })()}

                      {/* Framed Museum Gallery Grid for Remaining Dishes */}
                      {restItems.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {restItems.map((item, idx) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`bg-white dark:bg-[#151311] border border-[#DDD2BE] dark:border-[#C8A25A]/25 rounded-2xl p-2 shadow-[0_3px_14px_rgba(18,17,16,0.04)] dark:shadow-none flex flex-col transition-all ${
                                  item.isAvailable
                                    ? 'hover:border-[#C8A25A]/75'
                                    : 'opacity-55'
                                }`}
                              >
                                <div className="flex-1 rounded-xl border border-[#EFE7D8] dark:border-white/[0.06] p-2.5 flex items-stretch gap-3">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="relative w-23 h-23 sm:w-25 sm:h-25 rounded-xl bg-[#EAE2D3] dark:bg-[#24201B] border border-[#C8A25A]/30 shrink-0 self-center cursor-pointer overflow-hidden"
                                  >
                                    <FoodImage
                                      src={item.imageUrl}
                                      alt={item.name}
                                      fallbackTitle={item.name}
                                      className="w-full h-full object-cover object-center"
                                    />
                                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#121110]/85 text-[#E3C582] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      {String(idx + 2).padStart(2, '0')}
                                    </span>
                                  </button>

                                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => openDishSheet(item)}
                                      className="text-left space-y-1 cursor-pointer min-w-0"
                                    >
                                      <div className="flex items-start gap-1.5 flex-wrap">
                                        <h3 className="text-[13.5px] sm:text-sm font-bold text-[#1A1815] dark:text-[#FBF6EC] leading-[1.45] line-clamp-2 break-words">
                                          {item.name}
                                        </h3>
                                        {item.isPopular && (
                                          <span className="px-1.5 py-0.5 rounded bg-[#C8A25A]/15 text-[#9B752E] dark:text-[#E3C582] font-mono text-[8px] font-extrabold uppercase leading-none shrink-0 mt-0.5">
                                            {t.popularTag}
                                          </span>
                                        )}
                                      </div>
                                      {item.description && (
                                        <p className="text-[11.5px] text-[#6A5F4D] dark:text-[#C0B4A1] leading-[1.55] line-clamp-2 break-words">
                                          {item.description}
                                        </p>
                                      )}
                                    </button>

                                    <div className="pt-1.5 border-t border-dotted border-[#C8A25A]/40 flex items-center justify-between gap-2">
                                      <div className="min-w-0 leading-tight">
                                        {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                          <div className="flex items-baseline gap-1.5 flex-wrap">
                                            <span className="font-mono text-xs sm:text-[13px] font-black text-[#9B752E] dark:text-[#E3C582] tabular-nums">
                                              {formatCurrency(item.promoPrice, restaurant.currency)}
                                            </span>
                                            <span className="font-mono text-[9.5px] line-through text-[#998E7B] tabular-nums">
                                              {formatCurrency(item.price, restaurant.currency)}
                                            </span>
                                          </div>
                                        ) : (
                                          <span className="font-mono text-xs sm:text-[13px] font-black text-[#1A1815] dark:text-[#FBF6EC] tabular-nums">
                                            {formatCurrency(item.price, restaurant.currency)}
                                          </span>
                                        )}
                                      </div>

                                      {item.isAvailable ? (
                                        qtyInCart > 0 ? (
                                          <div className="inline-flex items-center bg-[#121110] dark:bg-[#C8A25A] text-[#E3C582] dark:text-[#121110] rounded-full p-0.5 shrink-0">
                                            <button
                                              type="button"
                                              aria-label="Decrease"
                                              onClick={() => decrementItemFromMenu(item.id)}
                                              className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                            >
                                              <Minus className="w-2.5 h-2.5" />
                                            </button>
                                            <span className="w-4.5 text-center font-mono text-[10.5px] font-black tabular-nums">
                                              {qtyInCart}
                                            </span>
                                            <button
                                              type="button"
                                              aria-label="Increase"
                                              onClick={() => addToCart(item, 1, '')}
                                              className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                            >
                                              <Plus className="w-2.5 h-2.5" />
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            aria-label={`Add ${item.name}`}
                                            onClick={() => addToCart(item, 1, '')}
                                            className="h-7 px-2.5 rounded-full bg-[#121110] hover:bg-[#2A2622] dark:bg-[#C8A25A] dark:hover:bg-[#E3C582] text-[#E3C582] dark:text-[#121110] inline-flex items-center gap-1 font-mono text-[10px] font-bold active:scale-[0.95] transition-all cursor-pointer shrink-0"
                                          >
                                            <Plus className="w-3 h-3" />
                                            <span>Add</span>
                                          </button>
                                        )
                                      ) : (
                                        <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                          {t.soldOutTag}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'kyoto' ? (
              <div className="!mt-2.5 sm:!mt-3.5 space-y-8">
                {groupedSections.map((section, sectionIdx) => {
                  const showWideLead = section.items.length >= 3;
                  const leadItem = showWideLead ? section.items[0] : null;
                  const gridItems = showWideLead ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-3.5">
                      {/* Architectural Folio Section Header */}
                      <div className="flex items-center justify-between gap-3 px-0.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-[11px] font-black text-[#B08D57] tabular-nums shrink-0">
                            {String(sectionIdx + 1).padStart(2, '0')}
                          </span>
                          <span className="w-px h-4 bg-[#144A3D]/35 dark:bg-[#7CC4AE]/40 shrink-0" />
                          <h2 className="font-display text-[15px] sm:text-base font-black text-[#132923] dark:text-[#F3F0E8] leading-[1.5] truncate">
                            {section.category}
                          </h2>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#171B19] border border-[#DCD7CB] dark:border-white/[0.1] font-mono text-[10px] font-bold text-[#144A3D] dark:text-[#7CC4AE] tabular-nums shrink-0">
                          {section.items.length}
                        </span>
                      </div>

                      {/* Split 50/50 Architectural Lead Card */}
                      {leadItem && (() => {
                        const qtyInCart = getItemCountInCart(leadItem.id);
                        return (
                          <article
                            key={leadItem.id}
                            className={`bg-white dark:bg-[#171B19] border border-[#DCD7CB] dark:border-white/[0.1] rounded-3xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 shadow-[0_6px_24px_rgba(19,41,35,0.06)] dark:shadow-none ${
                              leadItem.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(leadItem)}
                              className="relative aspect-[16/10] sm:aspect-auto sm:min-h-[210px] bg-[#DDE4DF] dark:bg-[#222C28] block overflow-hidden cursor-pointer"
                            >
                              <FoodImage
                                src={leadItem.imageUrl}
                                alt={leadItem.name}
                                fallbackTitle={leadItem.name}
                                className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                              />
                              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/92 dark:bg-[#101211]/88 backdrop-blur-md text-[#144A3D] dark:text-[#7CC4AE] font-mono text-[9px] font-extrabold uppercase tracking-[0.12em]">
                                Highlight
                              </span>
                              {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) && (
                                <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#B08D57] text-white font-mono text-[9px] font-black tabular-nums">
                                  -{getItemDiscountPercent(leadItem.price, leadItem.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(leadItem)}
                                className="text-left space-y-2 cursor-pointer"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="w-6 h-0.5 bg-[#B08D57] rounded-full" />
                                  {leadItem.isPopular && (
                                    <span className="font-mono text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#B08D57]">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </div>
                                <h3 className="font-display text-lg sm:text-xl font-black text-[#132923] dark:text-[#F3F0E8] leading-[1.38] break-words">
                                  {leadItem.name}
                                </h3>
                                {leadItem.description && (
                                  <p className="text-xs sm:text-[13px] text-[#4E615B] dark:text-[#B5C6BF] leading-[1.7] line-clamp-3 break-words">
                                    {leadItem.description}
                                  </p>
                                )}
                              </button>

                              <div className="pt-3 border-t border-[#EAE6DD] dark:border-white/[0.08] flex items-center justify-between gap-3">
                                <div className="leading-tight">
                                  {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) ? (
                                    <div className="flex items-baseline gap-2 flex-wrap">
                                      <span className="font-mono text-sm sm:text-base font-black text-[#144A3D] dark:text-[#7CC4AE] tabular-nums">
                                        {formatCurrency(leadItem.promoPrice, restaurant.currency)}
                                      </span>
                                      <span className="font-mono text-xs line-through text-[#8E9692] tabular-nums">
                                        {formatCurrency(leadItem.price, restaurant.currency)}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="font-mono text-sm sm:text-base font-black text-[#132923] dark:text-[#F3F0E8] tabular-nums">
                                      {formatCurrency(leadItem.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {leadItem.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#144A3D] dark:bg-[#7CC4AE] text-white dark:text-[#101211] rounded-full p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(leadItem.id)}
                                        className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5.5 text-center font-mono text-xs font-black tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(leadItem, 1, '')}
                                        className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${leadItem.name}`}
                                      onClick={() => addToCart(leadItem, 1, '')}
                                      className="h-9 px-4 rounded-full bg-[#144A3D] hover:bg-[#0E382E] dark:bg-[#7CC4AE] dark:hover:bg-[#93D1BE] text-white dark:text-[#101211] inline-flex items-center gap-1.5 font-mono text-[11px] font-bold active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Add</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Architectural Folio Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                        {gridItems.map((item) => {
                          const qtyInCart = getItemCountInCart(item.id);
                          return (
                            <article
                              key={item.id}
                              className={`bg-white dark:bg-[#171B19] border border-[#DCD7CB] dark:border-white/[0.1] rounded-2xl overflow-hidden flex flex-col shadow-[0_3px_14px_rgba(19,41,35,0.04)] dark:shadow-none transition-all ${
                                item.isAvailable
                                  ? 'hover:border-[#144A3D]/45 dark:hover:border-[#7CC4AE]/45'
                                  : 'opacity-55'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="relative aspect-[4/3] w-full bg-[#DDE4DF] dark:bg-[#222C28] block overflow-hidden cursor-pointer"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                                />
                                {/* Frosted Glass Floating Price Plaque */}
                                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-lg bg-white/92 dark:bg-[#101211]/88 backdrop-blur-md text-[#132923] dark:text-[#F3F0E8] font-mono text-[10.5px] font-black tabular-nums shadow-xs">
                                  {formatCurrency(
                                    hasValidPromoPrice(item.price, item.promoPrice)
                                      ? item.promoPrice
                                      : item.price,
                                    restaurant.currency
                                  )}
                                </span>
                                {hasValidPromoPrice(item.price, item.promoPrice) && (
                                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-[#B08D57] text-white font-mono text-[8.5px] font-black tabular-nums leading-none">
                                    -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="text-left space-y-1 cursor-pointer"
                                >
                                  <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#132923] dark:text-[#F3F0E8] leading-[1.45] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.isPopular && (
                                    <span className="inline-block px-1.5 py-0.5 rounded bg-[#B08D57]/15 text-[#8F6F3D] dark:text-[#D9B87E] font-mono text-[8px] font-extrabold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                </button>

                                <div className="pt-2 border-t border-[#ECE8DF] dark:border-white/[0.08]">
                                  {item.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="w-full inline-flex items-center justify-between bg-[#144A3D] dark:bg-[#7CC4AE] text-white dark:text-[#101211] rounded-full px-1 py-0.5">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(item.id)}
                                          className="w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="font-mono text-[11px] font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Add ${item.name}`}
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-full h-7.5 rounded-full bg-[#F4F1EA] dark:bg-[#222926] hover:bg-[#144A3D] dark:hover:bg-[#7CC4AE] text-[#144A3D] dark:text-[#7CC4AE] hover:text-white dark:hover:text-[#101211] border border-[#144A3D]/20 dark:border-[#7CC4AE]/25 inline-flex items-center justify-center gap-1 font-mono text-[10.5px] font-bold active:scale-[0.97] transition-all cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        <span>Select</span>
                                      </button>
                                    )
                                  ) : (
                                    <div className="h-7.5 rounded-full bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center">
                                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                        {t.soldOutTag}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'riviera' ? (
              <div className="!mt-2.5 sm:!mt-3.5 space-y-8">
                {groupedSections.map((section, sectionIdx) => {
                  const showFeature = section.items.length >= 2;
                  const leadItem = showFeature ? section.items[0] : null;
                  const restItems = showFeature ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-3.5">
                      <div className="flex items-center gap-3 px-0.5">
                        <span className="px-2 py-0.5 rounded-md bg-[#134E8E] dark:bg-[#7CB2F5] text-white dark:text-[#0D1520] font-mono text-[10px] font-black tabular-nums shrink-0">
                          {String(sectionIdx + 1).padStart(2, '0')}
                        </span>
                        <h2 className="font-display text-[15px] sm:text-base font-black text-[#102A47] dark:text-[#F6F9FD] leading-[1.5]">
                          {section.category}
                        </h2>
                        <span className="flex-1 border-b border-dotted border-[#134E8E]/35 dark:border-[#7CB2F5]/35" />
                        <span className="font-mono text-[10.5px] font-bold text-[#D89A2B] tabular-nums shrink-0">
                          {section.items.length}
                        </span>
                      </div>

                      {/* Coastal Postcard Feature Dish */}
                      {leadItem && (() => {
                        const qtyInCart = getItemCountInCart(leadItem.id);
                        return (
                          <article
                            key={leadItem.id}
                            className={`bg-white dark:bg-[#142030] border border-[#134E8E]/22 dark:border-white/[0.1] rounded-3xl overflow-hidden shadow-[0_6px_22px_rgba(19,78,142,0.07)] dark:shadow-none ${
                              leadItem.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <div className="p-2.5 sm:p-3 grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
                              <button
                                type="button"
                                onClick={() => openDishSheet(leadItem)}
                                className="sm:col-span-6 relative aspect-[16/10] w-full rounded-2xl bg-[#DCE7F2] dark:bg-[#1E324B] overflow-hidden block cursor-pointer"
                              >
                                <FoodImage
                                  src={leadItem.imageUrl}
                                  alt={leadItem.name}
                                  fallbackTitle={leadItem.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                                />
                                <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#134E8E]/92 backdrop-blur-md text-white font-mono text-[8.5px] font-black uppercase tracking-[0.14em]">
                                  House Pick
                                </span>
                                {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) && (
                                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#D89A2B] text-[#0D1520] font-mono text-[9px] font-black tabular-nums">
                                    -{getItemDiscountPercent(leadItem.price, leadItem.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="sm:col-span-6 px-1 sm:px-2 flex flex-col justify-between gap-3">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(leadItem)}
                                  className="text-left space-y-1.5 cursor-pointer"
                                >
                                  {leadItem.isPopular && (
                                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#D89A2B]/15 text-[#A57116] dark:text-[#F0BD5E] font-mono text-[8.5px] font-extrabold uppercase leading-none">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  <h3 className="font-display text-lg sm:text-xl font-black text-[#102A47] dark:text-[#F6F9FD] leading-[1.35] break-words">
                                    {leadItem.name}
                                  </h3>
                                  {leadItem.description && (
                                    <p className="text-xs sm:text-[13px] text-[#3C5878] dark:text-[#B9CCE3] leading-[1.68] line-clamp-3 break-words">
                                      {leadItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-2.5 border-t border-dotted border-[#134E8E]/25 flex items-center justify-between gap-3">
                                  <div className="leading-tight">
                                    {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) ? (
                                      <div className="flex items-baseline gap-2 flex-wrap">
                                        <span className="font-mono text-sm sm:text-base font-black text-[#134E8E] dark:text-[#7CB2F5] tabular-nums">
                                          {formatCurrency(leadItem.promoPrice, restaurant.currency)}
                                        </span>
                                        <span className="font-mono text-xs line-through text-[#8095AD] tabular-nums">
                                          {formatCurrency(leadItem.price, restaurant.currency)}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="font-mono text-sm sm:text-base font-black text-[#102A47] dark:text-[#F6F9FD] tabular-nums">
                                        {formatCurrency(leadItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {leadItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#134E8E] dark:bg-[#7CB2F5] text-white dark:text-[#0D1520] rounded-full p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(leadItem.id)}
                                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(leadItem, 1, '')}
                                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Add ${leadItem.name}`}
                                        onClick={() => addToCart(leadItem, 1, '')}
                                        className="h-8.5 px-4 rounded-full bg-[#134E8E] hover:bg-[#0E3C70] dark:bg-[#7CB2F5] dark:hover:bg-[#95C2F8] text-white dark:text-[#0D1520] inline-flex items-center gap-1.5 font-mono text-[11px] font-bold active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Coastal Porcelain 2-Col Grid with Straddling Lemon Button */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                        {restItems.map((item) => {
                          const qtyInCart = getItemCountInCart(item.id);
                          return (
                            <article
                              key={item.id}
                              className={`bg-white dark:bg-[#142030] border border-[#134E8E]/20 dark:border-white/[0.09] rounded-2xl p-2 flex flex-col gap-2 shadow-[0_2px_10px_rgba(19,78,142,0.04)] dark:shadow-none transition-all ${
                                item.isAvailable
                                  ? 'hover:border-[#134E8E]/50 dark:hover:border-[#7CB2F5]/50'
                                  : 'opacity-55'
                              }`}
                            >
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full rounded-xl bg-[#DCE7F2] dark:bg-[#1E324B] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                                  />
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-[#134E8E] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                {item.isAvailable && (
                                  qtyInCart > 0 ? (
                                    <div className="absolute -bottom-3 right-1.5 inline-flex items-center bg-[#134E8E] dark:bg-[#7CB2F5] text-white dark:text-[#0D1520] rounded-full p-0.5 shadow-md ring-2 ring-white dark:ring-[#142030]">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-5.5 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Minus className="w-2.5 h-2.5" />
                                      </button>
                                      <span className="w-4 text-center font-mono text-[10.5px] font-black tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-5.5 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Add ${item.name}`}
                                      onClick={() => addToCart(item, 1, '')}
                                      className="absolute -bottom-3 right-1.5 w-8 h-8 rounded-full bg-[#D89A2B] hover:bg-[#C2881F] text-[#0D1520] flex items-center justify-center shadow-md ring-2 ring-white dark:ring-[#142030] active:scale-[0.92] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-4 h-4 stroke-[2.5]" />
                                    </button>
                                  )
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="px-1 pt-2 pb-1 text-left flex-1 flex flex-col justify-between gap-1.5 cursor-pointer"
                              >
                                <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#102A47] dark:text-[#F6F9FD] leading-[1.45] line-clamp-2 break-words">
                                  {item.name}
                                </h3>
                                <div className="w-full flex items-center justify-between gap-1.5 border-t border-dotted border-[#134E8E]/25 pt-1.5">
                                  {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                    <span className="font-mono text-xs font-black text-[#134E8E] dark:text-[#7CB2F5] tabular-nums">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                  ) : (
                                    <span className="font-mono text-xs font-black text-[#102A47] dark:text-[#F6F9FD] tabular-nums">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                  )}
                                  {!item.isAvailable ? (
                                    <span className="text-[9.5px] font-bold text-rose-600 dark:text-rose-400">
                                      {t.soldOutTag}
                                    </span>
                                  ) : item.isPopular ? (
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#D89A2B] shrink-0" title={t.popularTag} />
                                  ) : null}
                                </div>
                              </button>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'nocturne' ? (
              <div className="!mt-2.5 sm:!mt-3.5 space-y-8">
                {groupedSections.map((section, sectionIdx) => {
                  const [headliner, ...tracks] = section.items;
                  return (
                    <section key={section.category} className="space-y-3.5">
                      {/* Vinyl Tracklist Section Header */}
                      <div className="flex items-center gap-2.5 px-0.5">
                        <span className="w-2 h-2 rounded-full bg-[#DF9B80] shadow-[0_0_8px_rgba(223,155,128,0.75)] shrink-0" />
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#B86E52] dark:text-[#DF9B80] shrink-0">
                          Side {String(sectionIdx + 1).padStart(2, '0')}
                        </span>
                        <h2 className="font-display text-[15px] sm:text-base font-black text-[#1A1619] dark:text-[#FAF4F1] leading-[1.5] truncate">
                          {section.category}
                        </h2>
                        <span className="flex-1 h-px bg-[#DF9B80]/30" />
                        <span className="font-mono text-[10.5px] font-bold text-[#9A7A6F] tabular-nums shrink-0">
                          {String(section.items.length).padStart(2, '0')}
                        </span>
                      </div>

                      {/* Smoked-Glass Headliner Feature Card */}
                      {headliner && (() => {
                        const qtyInCart = getItemCountInCart(headliner.id);
                        return (
                          <article
                            key={headliner.id}
                            className={`relative rounded-3xl overflow-hidden bg-[#17151C] text-[#FAF4F1] border border-[#DF9B80]/35 p-4 sm:p-5 shadow-[0_10px_28px_rgba(18,17,22,0.18)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] ${
                              headliner.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <div className="flex items-center gap-4">
                              <div className="flex-1 min-w-0 space-y-2">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(headliner)}
                                  className="text-left space-y-1.5 cursor-pointer block w-full"
                                >
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono text-[9px] font-black uppercase tracking-[0.18em] text-[#DF9B80]">
                                      01 · Headliner
                                    </span>
                                    {headliner.isPopular && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#DF9B80]/15 text-[#F0BFA9] font-mono text-[8px] font-bold uppercase leading-none">
                                        {t.popularTag}
                                      </span>
                                    )}
                                  </div>
                                  <h3 className="font-display text-lg sm:text-xl font-black text-[#FAF4F1] leading-[1.35] break-words">
                                    {headliner.name}
                                  </h3>
                                  {headliner.description && (
                                    <p className="text-xs sm:text-[13px] text-[#C8BAB6] leading-[1.65] line-clamp-2 break-words">
                                      {headliner.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-1 flex items-center gap-3 flex-wrap">
                                  {headliner.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#DF9B80] text-[#121116] rounded-full p-0.5">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(headliner.id)}
                                          className="w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(headliner, 1, '')}
                                          className="w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Add ${headliner.name}`}
                                        onClick={() => addToCart(headliner, 1, '')}
                                        className="h-8.5 px-4 rounded-full bg-gradient-to-r from-[#DF9B80] to-[#F0BFA9] hover:brightness-105 text-[#121116] inline-flex items-center gap-1.5 font-mono text-[11px] font-black tabular-nums active:scale-[0.96] transition-all cursor-pointer"
                                      >
                                        <span>
                                          {formatCurrency(
                                            hasValidPromoPrice(headliner.price, headliner.promoPrice)
                                              ? headliner.promoPrice
                                              : headliner.price,
                                            restaurant.currency
                                          )}
                                        </span>
                                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-xs font-bold text-rose-400">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(headliner.price, headliner.promoPrice) && (
                                    <span className="font-mono text-xs line-through text-[#8D7D78] tabular-nums">
                                      {formatCurrency(headliner.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => openDishSheet(headliner)}
                                className="relative w-25 h-25 sm:w-32 sm:h-32 rounded-2xl bg-[#27222B] ring-1 ring-[#DF9B80]/45 shrink-0 cursor-pointer overflow-hidden"
                              >
                                <FoodImage
                                  src={headliner.imageUrl}
                                  alt={headliner.name}
                                  fallbackTitle={headliner.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                />
                                {hasValidPromoPrice(headliner.price, headliner.promoPrice) && (
                                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#DF9B80] text-[#121116] font-mono text-[8.5px] font-black tabular-nums leading-none">
                                    -{getItemDiscountPercent(headliner.price, headliner.promoPrice)}%
                                  </span>
                                )}
                              </button>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Speakeasy Lounge Portrait Plates */}
                      {tracks.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {tracks.map((item, idx) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`bg-white dark:bg-[#17151C] border border-[#E5D8D4] dark:border-white/[0.09] rounded-2xl overflow-hidden flex items-stretch shadow-[0_3px_12px_rgba(18,17,22,0.04)] dark:shadow-none transition-all ${
                                  item.isAvailable
                                    ? 'hover:border-[#DF9B80]/70'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative w-24 sm:w-28 min-h-[108px] self-stretch bg-[#EDE3DF] dark:bg-[#27222B] shrink-0 cursor-pointer overflow-hidden"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center"
                                  />
                                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#121116]/82 text-[#DF9B80] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                    {String(idx + 2).padStart(2, '0')}
                                  </span>
                                </button>

                                <div className="flex-1 min-w-0 p-3 flex flex-col justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left space-y-1 cursor-pointer min-w-0"
                                  >
                                    <div className="flex items-start gap-1.5 flex-wrap">
                                      <h3 className="text-[13.5px] sm:text-sm font-bold text-[#1A1619] dark:text-[#FAF4F1] leading-[1.45] line-clamp-2 break-words">
                                        {item.name}
                                      </h3>
                                      {item.isPopular && (
                                        <span className="px-1.5 py-0.5 rounded bg-[#DF9B80]/15 text-[#A55F45] dark:text-[#F0BFA9] font-mono text-[8px] font-extrabold uppercase leading-none shrink-0 mt-0.5">
                                          {t.popularTag}
                                        </span>
                                      )}
                                    </div>
                                    {item.description && (
                                      <p className="text-[11.5px] text-[#6B5A56] dark:text-[#BFB0AC] leading-[1.55] line-clamp-2 break-words">
                                        {item.description}
                                      </p>
                                    )}
                                  </button>

                                  <div className="pt-1.5 border-t border-dotted border-[#DF9B80]/40 flex items-center justify-between gap-2">
                                    <div className="min-w-0 leading-tight">
                                      {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                        <div className="flex items-baseline gap-1.5 flex-wrap">
                                          <span className="font-mono text-xs sm:text-[13px] font-black text-[#A55F45] dark:text-[#DF9B80] tabular-nums">
                                            {formatCurrency(item.promoPrice, restaurant.currency)}
                                          </span>
                                          <span className="font-mono text-[9.5px] line-through text-[#9A8B87] tabular-nums">
                                            {formatCurrency(item.price, restaurant.currency)}
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="font-mono text-xs sm:text-[13px] font-black text-[#1A1619] dark:text-[#FAF4F1] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <div className="inline-flex items-center bg-[#121116] dark:bg-[#DF9B80] text-[#DF9B80] dark:text-[#121116] rounded-full p-0.5 shrink-0">
                                          <button
                                            type="button"
                                            aria-label="Decrease"
                                            onClick={() => decrementItemFromMenu(item.id)}
                                            className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                          >
                                            <Minus className="w-2.5 h-2.5" />
                                          </button>
                                          <span className="w-4.5 text-center font-mono text-[10.5px] font-black tabular-nums">
                                            {qtyInCart}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Increase"
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Add ${item.name}`}
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-8 h-8 rounded-full bg-[#121116] hover:bg-[#2A242D] dark:bg-[#DF9B80] dark:hover:bg-[#F0BFA9] text-[#DF9B80] dark:text-[#121116] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'palazzo' ? (
              <div className="!mt-2.5 sm:!mt-3.5 space-y-8">
                {groupedSections.map((section, sectionIdx) => {
                  const showFeaturedPlate = section.items.length >= 2;
                  const leadItem = showFeaturedPlate ? section.items[0] : null;
                  const restItems = showFeaturedPlate ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* Venetian Cartouche Header */}
                      <div className="flex flex-col items-center gap-1 text-center px-2">
                        <div className="inline-flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.24em] text-[#9E7342] dark:text-[#D8AE78]">
                          <span>Chapter {String(sectionIdx + 1).padStart(2, '0')}</span>
                        </div>
                        <div className="flex items-center justify-center gap-3 w-full">
                          <span className="h-px flex-1 max-w-[80px] bg-[#9E7342]/45 dark:bg-[#D8AE78]/40" />
                          <span className="w-1.5 h-1.5 rotate-45 bg-[#9E7342] dark:bg-[#D8AE78] shrink-0" />
                          <h2 className="font-display text-base sm:text-lg font-black text-[#1F1C1A] dark:text-[#F7F2EA] leading-[1.45]">
                            {section.category}
                          </h2>
                          <span className="w-1.5 h-1.5 rotate-45 bg-[#9E7342] dark:bg-[#D8AE78] shrink-0" />
                          <span className="h-px flex-1 max-w-[80px] bg-[#9E7342]/45 dark:bg-[#D8AE78]/40" />
                        </div>
                      </div>

                      {/* Arched-Photo Split Brasserie Showcase */}
                      {leadItem && (() => {
                        const qtyInCart = getItemCountInCart(leadItem.id);
                        return (
                          <article
                            key={leadItem.id}
                            className={`bg-gradient-to-br from-white via-[#FCFAF7] to-[#F3EDE4] dark:from-[#1E1B18] dark:via-[#1B1815] dark:to-[#161310] border border-[#9E7342]/40 rounded-3xl p-2.5 sm:p-3 shadow-[0_8px_28px_rgba(31,28,26,0.07)] dark:shadow-none ${
                              leadItem.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            <div className="rounded-[20px] border border-[#9E7342]/22 p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                              <button
                                type="button"
                                onClick={() => openDishSheet(leadItem)}
                                className="sm:col-span-5 relative aspect-[4/3] sm:aspect-square w-full rounded-t-[999px] rounded-b-2xl border border-[#9E7342]/35 bg-[#EAE2D6] dark:bg-[#2A2520] overflow-hidden block cursor-pointer"
                              >
                                <FoodImage
                                  src={leadItem.imageUrl}
                                  alt={leadItem.name}
                                  fallbackTitle={leadItem.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                                />
                                {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) && (
                                  <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#9E7342] text-white font-mono text-[9px] font-black tabular-nums whitespace-nowrap">
                                    -{getItemDiscountPercent(leadItem.price, leadItem.promoPrice)}% OFF
                                  </span>
                                )}
                              </button>

                              <div className="sm:col-span-7 flex flex-col justify-between gap-3.5 text-left">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(leadItem)}
                                  className="space-y-1.5 cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono text-[9.5px] font-extrabold uppercase tracking-[0.2em] text-[#9E7342] dark:text-[#D8AE78]">
                                      Maître Selection
                                    </span>
                                    {leadItem.isPopular && (
                                      <span className="px-1.5 py-0.5 rounded border border-[#9E7342]/40 font-mono text-[8px] font-bold uppercase text-[#9E7342] dark:text-[#D8AE78]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                  </div>
                                  <h3 className="font-display text-lg sm:text-2xl font-black text-[#1F1C1A] dark:text-[#F7F2EA] leading-[1.35] break-words">
                                    {leadItem.name}
                                  </h3>
                                  {leadItem.description && (
                                    <p className="text-xs sm:text-[13px] text-[#5B4E42] dark:text-[#CBBBA7] leading-[1.75] line-clamp-3 break-words">
                                      {leadItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-3 border-t border-dotted border-[#9E7342]/40 flex items-center justify-between gap-3">
                                  <div className="leading-tight">
                                    {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) ? (
                                      <div className="flex items-baseline gap-2 flex-wrap">
                                        <span className="font-mono text-base font-black text-[#9E7342] dark:text-[#D8AE78] tabular-nums">
                                          {formatCurrency(leadItem.promoPrice, restaurant.currency)}
                                        </span>
                                        <span className="font-mono text-xs line-through text-[#998A79] tabular-nums">
                                          {formatCurrency(leadItem.price, restaurant.currency)}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="font-mono text-base font-black text-[#1F1C1A] dark:text-[#F7F2EA] tabular-nums">
                                        {formatCurrency(leadItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {leadItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#9E7342] dark:bg-[#D8AE78] text-white dark:text-[#141210] rounded-full p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(leadItem.id)}
                                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(leadItem, 1, '')}
                                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Add ${leadItem.name}`}
                                        onClick={() => addToCart(leadItem, 1, '')}
                                        className="h-9 px-4 rounded-full bg-[#1F1C1A] hover:bg-[#36312C] dark:bg-[#D8AE78] dark:hover:bg-[#E4C295] text-[#F7F2EA] dark:text-[#141210] inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add to Table</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Beveled Brasserie Ledger Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                        {restItems.map((item) => {
                          const qtyInCart = getItemCountInCart(item.id);
                          return (
                            <article
                              key={item.id}
                              className={`bg-white dark:bg-[#1D1A17] border border-[#9E7342]/28 rounded-2xl p-1.5 shadow-[0_3px_12px_rgba(31,28,26,0.04)] dark:shadow-none flex flex-col transition-all ${
                                item.isAvailable
                                  ? 'hover:border-[#9E7342]/65'
                                  : 'opacity-55'
                              }`}
                            >
                              <div className="flex-1 rounded-xl border border-[#EFE9DF] dark:border-white/[0.06] p-1.5 flex flex-col gap-2">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full rounded-t-[18px] rounded-b-lg bg-[#EAE2D6] dark:bg-[#2A2520] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                                  />
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[#9E7342] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="px-1 flex-1 flex flex-col justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left space-y-0.5 cursor-pointer"
                                  >
                                    <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#1F1C1A] dark:text-[#F7F2EA] leading-[1.45] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                    {item.isPopular && (
                                      <span className="inline-block font-mono text-[8px] font-extrabold uppercase tracking-wider text-[#9E7342] dark:text-[#D8AE78]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                  </button>

                                  <div className="pt-1.5 border-t border-dotted border-[#9E7342]/35 flex items-center justify-between gap-1.5">
                                    <div className="min-w-0 leading-tight">
                                      {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                        <span className="font-mono text-xs font-black text-[#9E7342] dark:text-[#D8AE78] tabular-nums">
                                          {formatCurrency(item.promoPrice, restaurant.currency)}
                                        </span>
                                      ) : (
                                        <span className="font-mono text-xs font-black text-[#1F1C1A] dark:text-[#F7F2EA] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <div className="inline-flex items-center bg-[#9E7342] dark:bg-[#D8AE78] text-white dark:text-[#141210] rounded-full p-0.5 shrink-0">
                                          <button
                                            type="button"
                                            aria-label="Decrease"
                                            onClick={() => decrementItemFromMenu(item.id)}
                                            className="w-5.5 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                          >
                                            <Minus className="w-2.5 h-2.5" />
                                          </button>
                                          <span className="w-4 text-center font-mono text-[10.5px] font-black tabular-nums">
                                            {qtyInCart}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Increase"
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-5.5 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Add ${item.name}`}
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-7.5 h-7.5 rounded-full bg-[#1F1C1A] hover:bg-[#3A332D] dark:bg-[#D8AE78] dark:hover:bg-[#E4C295] text-[#F7F2EA] dark:text-[#141210] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'aurora' ? (
              <div className="!mt-2.5 sm:!mt-3.5 space-y-8">
                {groupedSections.map((section, sectionIdx) => {
                  const spotlightCount = section.items.length >= 4 ? 2 : section.items.length >= 2 ? 1 : 0;
                  const spotlightItems = section.items.slice(0, spotlightCount);
                  const bentoItems = section.items.slice(spotlightCount);
                  return (
                    <section key={section.category} className="space-y-3.5">
                      {/* Frosted Glass Section Tab Header */}
                      <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-white/75 dark:bg-[#132024]/75 backdrop-blur-md border border-[#176B63]/15 dark:border-white/[0.08]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-[#176B63] dark:bg-[#66D6C7] shadow-[0_0_8px_rgba(23,107,99,0.5)] shrink-0" />
                          <span className="font-mono text-[10px] font-bold text-[#176B63] dark:text-[#66D6C7] tabular-nums shrink-0">
                            {String(sectionIdx + 1).padStart(2, '0')}
                          </span>
                          <h2 className="font-display text-[15px] sm:text-base font-black text-[#112A2E] dark:text-[#ECF8F6] leading-[1.45] truncate">
                            {section.category}
                          </h2>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#176B63]/10 dark:bg-[#66D6C7]/15 font-mono text-[10px] font-bold text-[#176B63] dark:text-[#66D6C7] tabular-nums shrink-0">
                          {section.items.length}
                        </span>
                      </div>

                      {/* Full-Photo Frosted Overlay Spotlight Cards */}
                      {spotlightItems.length > 0 && (
                        <div
                          className={`grid gap-3.5 ${
                            spotlightItems.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                          }`}
                        >
                          {spotlightItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`relative rounded-3xl overflow-hidden border border-white/70 dark:border-white/[0.12] bg-[#DCEAE8] dark:bg-[#1A2E33] shadow-[0_10px_28px_rgba(17,42,46,0.1)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)] ${
                                  item.isAvailable ? '' : 'opacity-60'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className={`relative w-full block cursor-pointer overflow-hidden ${
                                    spotlightItems.length === 1
                                      ? 'aspect-[16/10] sm:aspect-[21/9]'
                                      : 'aspect-[16/10]'
                                  }`}
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A1F21]/55 via-transparent to-transparent" />
                                  {item.isPopular && (
                                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-[#0E181B]/80 backdrop-blur-md text-[#176B63] dark:text-[#66D6C7] font-mono text-[9px] font-black uppercase tracking-wider">
                                      {t.popularTag}
                                    </span>
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#176B63] text-white font-mono text-[9px] font-black tabular-nums">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                {/* Floating Frosted Glass Action Capsule */}
                                <div className="absolute inset-x-2.5 bottom-2.5 rounded-2xl bg-white/88 dark:bg-[#0E181B]/86 backdrop-blur-xl border border-white/75 dark:border-white/[0.14] px-3 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_6px_20px_rgba(17,42,46,0.14)]">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="min-w-0 flex-1 text-left cursor-pointer"
                                  >
                                    <h3 className="text-[13.5px] sm:text-[15px] font-black text-[#112A2E] dark:text-[#ECF8F6] leading-[1.35] truncate">
                                      {item.name}
                                    </h3>
                                    <div className="flex items-baseline gap-1.5 mt-0.5">
                                      <span className="font-mono text-xs font-black text-[#176B63] dark:text-[#66D6C7] tabular-nums">
                                        {formatCurrency(
                                          hasValidPromoPrice(item.price, item.promoPrice)
                                            ? item.promoPrice
                                            : item.price,
                                          restaurant.currency
                                        )}
                                      </span>
                                      {hasValidPromoPrice(item.price, item.promoPrice) && (
                                        <span className="font-mono text-[9.5px] line-through text-[#6A8387] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>
                                  </button>

                                  {item.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#176B63] dark:bg-[#66D6C7] text-white dark:text-[#0B1214] rounded-full p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(item.id)}
                                          className="w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="w-4.5 text-center font-mono text-[11px] font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-6.5 h-6.5 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Add ${item.name}`}
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-8.5 h-8.5 rounded-full bg-[#176B63] hover:bg-[#11524C] dark:bg-[#66D6C7] dark:hover:bg-[#82E0D3] text-white dark:text-[#0B1214] flex items-center justify-center active:scale-[0.93] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-4 h-4" />
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}

                      {/* Frosted Glasshouse Bento Tiles */}
                      {bentoItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                          {bentoItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`rounded-2xl overflow-hidden bg-white/80 dark:bg-[#132024]/80 backdrop-blur-md border border-[#176B63]/16 dark:border-white/[0.1] flex flex-col shadow-[0_3px_14px_rgba(17,42,46,0.05)] dark:shadow-none transition-all ${
                                  item.isAvailable
                                    ? 'hover:border-[#176B63]/45 dark:hover:border-[#66D6C7]/45'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full bg-[#DCEAE8] dark:bg-[#1E3438] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                                  />
                                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/86 dark:bg-[#0E181B]/82 backdrop-blur-md text-[#112A2E] dark:text-[#ECF8F6] font-mono text-[10px] font-black tabular-nums">
                                    {formatCurrency(
                                      hasValidPromoPrice(item.price, item.promoPrice)
                                        ? item.promoPrice
                                        : item.price,
                                      restaurant.currency
                                    )}
                                  </span>
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-[#176B63] text-white font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="p-2.5 sm:p-3 flex-1 flex items-end justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="min-w-0 flex-1 text-left self-start space-y-0.5 cursor-pointer"
                                  >
                                    <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#112A2E] dark:text-[#ECF8F6] leading-[1.45] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                    {item.isPopular && (
                                      <span className="inline-block font-mono text-[8px] font-extrabold uppercase text-[#176B63] dark:text-[#66D6C7]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                  </button>

                                  {item.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#176B63] dark:bg-[#66D6C7] text-white dark:text-[#0B1214] rounded-full p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(item.id)}
                                          className="w-5.5 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-2.5 h-2.5" />
                                        </button>
                                        <span className="w-4 text-center font-mono text-[10.5px] font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-5.5 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-2.5 h-2.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Add ${item.name}`}
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-7.5 h-7.5 rounded-full bg-[#176B63] hover:bg-[#11524C] dark:bg-[#66D6C7] dark:hover:bg-[#82E0D3] text-white dark:text-[#0B1214] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'deco' ? (
              <div className="!mt-3 sm:!mt-4 space-y-9">
                {groupedSections.map((section, sectionIdx) => {
                  const hasStageCard = section.items.length >= 2;
                  const stageItem = hasStageCard ? section.items[0] : null;
                  const gridItems = hasStageCard ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* Playbill Act Header */}
                      <div className="flex flex-col items-center text-center gap-1.5 px-2">
                        <div className="flex items-center justify-center gap-3 w-full">
                          <span className="h-px flex-1 max-w-[110px] bg-gradient-to-r from-transparent via-[#B89143]/60 to-[#B89143]" />
                          <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.26em] text-[#9A752A] dark:text-[#DFBC70] tabular-nums">
                            Act {String(sectionIdx + 1).padStart(2, '0')}
                          </span>
                          <span className="h-px flex-1 max-w-[110px] bg-gradient-to-l from-transparent via-[#B89143]/60 to-[#B89143]" />
                        </div>
                        <h2 className="font-display text-lg sm:text-xl font-black text-[#102830] dark:text-[#F7F1E5] leading-[1.4] break-words">
                          {section.category}
                        </h2>
                        <span className="font-mono text-[10px] text-[#6E6A61] dark:text-[#A9B5B8] tabular-nums">
                          {section.items.length} selections
                        </span>
                      </div>

                      {/* Headliner Stage Spread Card */}
                      {stageItem && (() => {
                        const qtyInCart = getItemCountInCart(stageItem.id);
                        return (
                          <article
                            className={`rounded-xl bg-[#102830] dark:bg-[#10242B] border border-[#B89143]/65 dark:border-[#DFBC70]/55 p-2 shadow-[0_12px_30px_rgba(16,40,48,0.16)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.48)] ${
                              stageItem.isAvailable ? '' : 'opacity-65'
                            }`}
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-[1.08fr_1fr] border border-[#DFBC70]/30 rounded-lg overflow-hidden">
                              <button
                                type="button"
                                onClick={() => openDishSheet(stageItem)}
                                className="relative aspect-[16/10] sm:aspect-auto sm:min-h-[210px] w-full overflow-hidden bg-[#1A3944] block cursor-pointer"
                              >
                                <FoodImage
                                  src={stageItem.imageUrl}
                                  alt={stageItem.name}
                                  fallbackTitle={stageItem.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                />
                                <div className="absolute inset-0 ring-1 ring-inset ring-[#DFBC70]/25 pointer-events-none" />
                                {hasValidPromoPrice(stageItem.price, stageItem.promoPrice) && (
                                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 bg-[#DFBC70] text-[#102830] font-mono text-[9.5px] font-black tabular-nums">
                                    -{getItemDiscountPercent(stageItem.price, stageItem.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(stageItem)}
                                  className="text-left space-y-2 cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 text-[#DFBC70]">
                                    <span className="w-1.5 h-1.5 rotate-45 bg-[#DFBC70] shrink-0" />
                                    <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em]">
                                      {stageItem.isPopular ? t.popularTag : 'Headliner'}
                                    </span>
                                  </div>
                                  <h3 className="font-display text-lg sm:text-[21px] font-black text-[#FBF7EF] leading-[1.38] break-words">
                                    {stageItem.name}
                                  </h3>
                                  {stageItem.description && (
                                    <p className="text-xs text-[#D5CEC0] leading-[1.8] line-clamp-3 break-words">
                                      {stageItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-3 border-t border-[#DFBC70]/25 flex items-center justify-between gap-3">
                                  <div className="flex flex-col">
                                    <span className="font-mono text-base sm:text-lg font-black text-[#DFBC70] tabular-nums">
                                      {formatCurrency(
                                        hasValidPromoPrice(stageItem.price, stageItem.promoPrice)
                                          ? stageItem.promoPrice
                                          : stageItem.price,
                                        restaurant.currency
                                      )}
                                    </span>
                                    {hasValidPromoPrice(stageItem.price, stageItem.promoPrice) && (
                                      <span className="font-mono text-[10.5px] line-through text-[#9AAFB5] tabular-nums">
                                        {formatCurrency(stageItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {stageItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#DFBC70] text-[#102830] p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(stageItem.id)}
                                          className="w-7 h-7 flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(stageItem, 1, '')}
                                          className="w-7 h-7 flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => addToCart(stageItem, 1, '')}
                                        className="px-4 py-2 bg-[#DFBC70] hover:bg-[#E7CA88] text-[#102830] font-mono text-[11px] font-black uppercase tracking-[0.14em] inline-flex items-center gap-1.5 active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="font-mono text-[10.5px] font-bold uppercase text-rose-300 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Stepped Playbill Gallery Grid */}
                      {gridItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                          {gridItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`bg-white dark:bg-[#10242B] border border-[#B89143]/40 dark:border-[#DFBC70]/30 p-1.5 flex flex-col shadow-[0_4px_16px_rgba(16,40,48,0.06)] dark:shadow-none transition-colors ${
                                  item.isAvailable
                                    ? 'hover:border-[#B89143] dark:hover:border-[#DFBC70]'
                                    : 'opacity-55'
                                }`}
                              >
                                <div className="border border-[#B89143]/22 dark:border-[#DFBC70]/18 flex-1 flex flex-col">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="relative aspect-[4/3] w-full bg-[#E9E2D4] dark:bg-[#1B3741] overflow-hidden block cursor-pointer"
                                  >
                                    <FoodImage
                                      src={item.imageUrl}
                                      alt={item.name}
                                      fallbackTitle={item.name}
                                      className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                    />
                                    {item.isPopular && (
                                      <span
                                        title={t.popularTag}
                                        className="absolute top-2 left-2 w-4.5 h-4.5 rotate-45 bg-[#102830] border border-[#DFBC70] flex items-center justify-center"
                                      >
                                        <span className="-rotate-45 w-1.5 h-1.5 bg-[#DFBC70]" />
                                      </span>
                                    )}
                                    {hasValidPromoPrice(item.price, item.promoPrice) && (
                                      <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-[#102830] text-[#DFBC70] border border-[#DFBC70]/70 font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                        -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                      </span>
                                    )}
                                  </button>

                                  <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() => openDishSheet(item)}
                                      className="text-left space-y-1 cursor-pointer"
                                    >
                                      <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#102830] dark:text-[#F7F1E5] leading-[1.45] line-clamp-2 break-words">
                                        {item.name}
                                      </h3>
                                      {item.isPopular && (
                                        <span className="block font-mono text-[8.5px] font-bold uppercase tracking-[0.14em] text-[#9A752A] dark:text-[#DFBC70]">
                                          {t.popularTag}
                                        </span>
                                      )}
                                    </button>

                                    <div className="pt-2 border-t border-[#B89143]/25 dark:border-[#DFBC70]/20 flex items-center justify-between gap-1.5">
                                      <div className="min-w-0">
                                        <span className="block font-mono text-xs sm:text-[13px] font-black text-[#102830] dark:text-[#DFBC70] tabular-nums truncate">
                                          {formatCurrency(
                                            hasValidPromoPrice(item.price, item.promoPrice)
                                              ? item.promoPrice
                                              : item.price,
                                            restaurant.currency
                                          )}
                                        </span>
                                        {hasValidPromoPrice(item.price, item.promoPrice) && (
                                          <span className="block font-mono text-[9px] line-through text-[#7B807C] tabular-nums">
                                            {formatCurrency(item.price, restaurant.currency)}
                                          </span>
                                        )}
                                      </div>

                                      {item.isAvailable ? (
                                        qtyInCart > 0 ? (
                                          <div className="inline-flex items-center bg-[#102830] dark:bg-[#DFBC70] text-[#FBF7EF] dark:text-[#102830] p-0.5 shrink-0">
                                            <button
                                              type="button"
                                              aria-label="Decrease"
                                              onClick={() => decrementItemFromMenu(item.id)}
                                              className="w-5.5 h-5.5 flex items-center justify-center cursor-pointer"
                                            >
                                              <Minus className="w-2.5 h-2.5" />
                                            </button>
                                            <span className="w-4 text-center font-mono text-[10.5px] font-black tabular-nums">
                                              {qtyInCart}
                                            </span>
                                            <button
                                              type="button"
                                              aria-label="Increase"
                                              onClick={() => addToCart(item, 1, '')}
                                              className="w-5.5 h-5.5 flex items-center justify-center cursor-pointer"
                                            >
                                              <Plus className="w-2.5 h-2.5" />
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            aria-label={`Add ${item.name}`}
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-7.5 h-7.5 bg-[#102830] hover:bg-[#1A3F4B] dark:bg-[#DFBC70] dark:hover:bg-[#E7CA88] text-[#DFBC70] dark:text-[#102830] flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer shrink-0"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                          </button>
                                        )
                                      ) : (
                                        <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                          {t.soldOutTag}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'rosewood' ? (
              <div className="!mt-3 sm:!mt-4 space-y-9">
                {groupedSections.map((section, sectionIdx) => {
                  const hasPairing = section.items.length >= 2;
                  const pairingItem = hasPairing ? section.items[0] : null;
                  const salonItems = hasPairing ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* Salon Chapter Header */}
                      <div className="border-b border-[#B8787B]/30 dark:border-[#E6ACB0]/22 pb-2 flex items-end justify-between gap-3 px-0.5">
                        <div className="min-w-0 space-y-0.5">
                          <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] text-[#B8787B] dark:text-[#E6ACB0] tabular-nums block">
                            Chapter {String(sectionIdx + 1).padStart(2, '0')}
                          </span>
                          <h2 className="font-display text-lg sm:text-[21px] font-black text-[#4A1F2A] dark:text-[#FAF1F2] leading-[1.35] break-words">
                            {section.category}
                          </h2>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-[#946B72] dark:text-[#C8ABB1] tabular-nums shrink-0 pb-0.5">
                          {String(section.items.length).padStart(2, '0')}
                        </span>
                      </div>

                      {/* Signature Pairing Feature Card */}
                      {pairingItem && (() => {
                        const qtyInCart = getItemCountInCart(pairingItem.id);
                        return (
                          <article
                            className={`rounded-[26px] bg-[#F6ECEB] dark:bg-[#24161A] border border-[#B8787B]/26 dark:border-[#E6ACB0]/22 p-3 sm:p-4 shadow-[0_10px_28px_rgba(74,31,42,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)] ${
                              pairingItem.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-[1.1fr_1fr] gap-4 sm:gap-5 items-center">
                              <button
                                type="button"
                                onClick={() => openDishSheet(pairingItem)}
                                className="relative aspect-[16/10] w-full rounded-[20px] overflow-hidden bg-[#EAD7D6] dark:bg-[#3A2229] block cursor-pointer"
                              >
                                <FoodImage
                                  src={pairingItem.imageUrl}
                                  alt={pairingItem.name}
                                  fallbackTitle={pairingItem.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                />
                                {hasValidPromoPrice(pairingItem.price, pairingItem.promoPrice) && (
                                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#4A1F2A] text-[#FBF5F4] font-mono text-[9.5px] font-black tabular-nums">
                                    -{getItemDiscountPercent(pairingItem.price, pairingItem.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="px-1 sm:pr-2 space-y-3">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(pairingItem)}
                                  className="text-left space-y-1.5 cursor-pointer block w-full"
                                >
                                  <div className="flex items-center gap-2 text-[#B8787B] dark:text-[#E6ACB0]">
                                    <span className="h-px w-5 bg-[#B8787B]/75 dark:bg-[#E6ACB0]/70" />
                                    <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em]">
                                      {pairingItem.isPopular ? t.popularTag : 'House Pairing'}
                                    </span>
                                  </div>
                                  <h3 className="font-display text-lg sm:text-[22px] font-black text-[#4A1F2A] dark:text-[#FAF1F2] leading-[1.36] break-words">
                                    {pairingItem.name}
                                  </h3>
                                  {pairingItem.description && (
                                    <p className="text-xs sm:text-[13px] text-[#704C54] dark:text-[#D5B9BE] leading-[1.8] line-clamp-3 break-words">
                                      {pairingItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-2.5 border-t border-[#B8787B]/20 dark:border-white/[0.08] flex items-center justify-between gap-3">
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-base sm:text-lg font-black text-[#4A1F2A] dark:text-[#E6ACB0] tabular-nums">
                                      {formatCurrency(
                                        hasValidPromoPrice(pairingItem.price, pairingItem.promoPrice)
                                          ? pairingItem.promoPrice
                                          : pairingItem.price,
                                        restaurant.currency
                                      )}
                                    </span>
                                    {hasValidPromoPrice(pairingItem.price, pairingItem.promoPrice) && (
                                      <span className="font-mono text-[10.5px] line-through text-[#9E7E84] tabular-nums">
                                        {formatCurrency(pairingItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {pairingItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#4A1F2A] dark:bg-[#E6ACB0] text-[#FBF5F4] dark:text-[#1A1013] rounded-full p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(pairingItem.id)}
                                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(pairingItem, 1, '')}
                                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Add ${pairingItem.name}`}
                                        onClick={() => addToCart(pairingItem, 1, '')}
                                        className="px-4 py-2 rounded-full bg-[#4A1F2A] hover:bg-[#5E2836] dark:bg-[#E6ACB0] dark:hover:bg-[#F0C1C5] text-[#FBF5F4] dark:text-[#1A1013] text-xs font-bold inline-flex items-center gap-1.5 active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Salon Porcelain Cards Grid */}
                      {salonItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                          {salonItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`rounded-[22px] bg-white dark:bg-[#24161A] border border-[#B8787B]/22 dark:border-[#E6ACB0]/16 p-2 sm:p-2.5 flex flex-col items-center text-center shadow-[0_6px_20px_rgba(74,31,42,0.045)] dark:shadow-none transition-all ${
                                  item.isAvailable
                                    ? 'hover:border-[#B8787B]/55 dark:hover:border-[#E6ACB0]/50'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-square w-full rounded-[16px] bg-[#F4E6E5] dark:bg-[#3A2229] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                  />
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-[#4A1F2A] text-[#FBF5F4] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="w-full pt-2.5 pb-1 px-1 flex-1 flex flex-col items-center justify-between gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="space-y-1 cursor-pointer w-full"
                                  >
                                    {item.isPopular && (
                                      <span className="block font-mono text-[8.5px] font-bold uppercase tracking-[0.18em] text-[#B8787B] dark:text-[#E6ACB0]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#4A1F2A] dark:text-[#FAF1F2] leading-[1.45] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                    <div className="flex items-center justify-center gap-1.5">
                                      <span className="font-mono text-xs sm:text-[13px] font-black text-[#4A1F2A] dark:text-[#E6ACB0] tabular-nums">
                                        {formatCurrency(
                                          hasValidPromoPrice(item.price, item.promoPrice)
                                            ? item.promoPrice
                                            : item.price,
                                          restaurant.currency
                                        )}
                                      </span>
                                      {hasValidPromoPrice(item.price, item.promoPrice) && (
                                        <span className="font-mono text-[9px] line-through text-[#9E7E84] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>
                                  </button>

                                  {item.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#4A1F2A] dark:bg-[#E6ACB0] text-[#FBF5F4] dark:text-[#1A1013] rounded-full p-0.5">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(item.id)}
                                          className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-2.5 h-2.5" />
                                        </button>
                                        <span className="w-4.5 text-center font-mono text-[10.5px] font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-2.5 h-2.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Add ${item.name}`}
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-8 h-8 rounded-full bg-[#FBF5F4] hover:bg-[#4A1F2A] text-[#4A1F2A] hover:text-[#FBF5F4] dark:bg-[#3A2229] dark:hover:bg-[#E6ACB0] dark:text-[#E6ACB0] dark:hover:text-[#1A1013] border border-[#B8787B]/35 dark:border-[#E6ACB0]/30 flex items-center justify-center active:scale-[0.94] transition-all cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'sumi' ? (
              <div className="!mt-3 sm:!mt-4 space-y-9">
                {groupedSections.map((section, sectionIdx) => {
                  const hasCourse = section.items.length >= 2;
                  const courseItem = hasCourse ? section.items[0] : null;
                  const ledgerItems = hasCourse ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* Minimal Gallery Plate Header */}
                      <div className="border-t border-[#1B1A17] dark:border-[#E8E1D3]/65 pt-2.5 flex items-baseline justify-between gap-3">
                        <div className="flex items-baseline gap-2.5 min-w-0">
                          <span className="font-mono text-[10.5px] font-bold text-[#B5332A] dark:text-[#E2746C] tabular-nums shrink-0">
                            {String(sectionIdx + 1).padStart(2, '0')}
                          </span>
                          <h2 className="font-display text-lg sm:text-[20px] font-black text-[#1B1A17] dark:text-[#F3EDE0] leading-[1.35] break-words">
                            {section.category}
                          </h2>
                        </div>
                        <span className="font-mono text-[10.5px] text-[#6B6559] dark:text-[#A9A193] tabular-nums shrink-0">
                          {section.items.length} plates
                        </span>
                      </div>

                      {/* Kaiseki Featured Course Plate */}
                      {courseItem && (() => {
                        const qtyInCart = getItemCountInCart(courseItem.id);
                        return (
                          <article
                            className={`bg-white/75 dark:bg-[#201E1B] border border-[#1B1A17]/18 dark:border-[#E8E1D3]/16 ${
                              courseItem.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-[1.1fr_1fr]">
                              <button
                                type="button"
                                onClick={() => openDishSheet(courseItem)}
                                className="relative aspect-[16/10] sm:aspect-auto sm:min-h-[200px] w-full bg-[#DDD6C7] dark:bg-[#2A2722] overflow-hidden block cursor-pointer"
                              >
                                <FoodImage
                                  src={courseItem.imageUrl}
                                  alt={courseItem.name}
                                  fallbackTitle={courseItem.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                                />
                                {hasValidPromoPrice(courseItem.price, courseItem.promoPrice) && (
                                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 bg-[#B5332A] text-[#FAF6EE] font-mono text-[9.5px] font-bold tabular-nums">
                                    -{getItemDiscountPercent(courseItem.price, courseItem.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(courseItem)}
                                  className="text-left space-y-2 cursor-pointer"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="w-2 h-2 bg-[#B5332A] dark:bg-[#E2746C] shrink-0" />
                                    <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#B5332A] dark:text-[#E2746C]">
                                      {courseItem.isPopular ? t.popularTag : 'First Course'}
                                    </span>
                                  </div>
                                  <h3 className="font-display text-lg sm:text-[21px] font-black text-[#1B1A17] dark:text-[#F3EDE0] leading-[1.38] break-words">
                                    {courseItem.name}
                                  </h3>
                                  {courseItem.description && (
                                    <p className="text-xs sm:text-[13px] text-[#4C473F] dark:text-[#CBC3B5] leading-[1.8] line-clamp-3 break-words">
                                      {courseItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-3 border-t border-dashed border-[#1B1A17]/22 dark:border-[#E8E1D3]/22 flex items-center justify-between gap-3">
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-base sm:text-lg font-black text-[#1B1A17] dark:text-[#F3EDE0] tabular-nums">
                                      {formatCurrency(
                                        hasValidPromoPrice(courseItem.price, courseItem.promoPrice)
                                          ? courseItem.promoPrice
                                          : courseItem.price,
                                        restaurant.currency
                                      )}
                                    </span>
                                    {hasValidPromoPrice(courseItem.price, courseItem.promoPrice) && (
                                      <span className="font-mono text-[10.5px] line-through text-[#878073] tabular-nums">
                                        {formatCurrency(courseItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {courseItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#1B1A17] dark:bg-[#F3EDE0] text-[#F6F2E9] dark:text-[#171614] shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(courseItem.id)}
                                          className="w-7.5 h-7.5 flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(courseItem, 1, '')}
                                          className="w-7.5 h-7.5 flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => addToCart(courseItem, 1, '')}
                                        className="px-4 py-2 bg-[#1B1A17] hover:bg-[#B5332A] dark:bg-[#F3EDE0] dark:hover:bg-[#E2746C] text-[#F6F2E9] dark:text-[#171614] font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Order</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[11px] font-bold text-[#B5332A] dark:text-[#E2746C] shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Washi Gallery Ledger Grid */}
                      {ledgerItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                          {ledgerItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`bg-white/75 dark:bg-[#201E1B] border border-[#1B1A17]/16 dark:border-[#E8E1D3]/14 flex flex-col transition-colors ${
                                  item.isAvailable
                                    ? 'hover:border-[#1B1A17]/55 dark:hover:border-[#E8E1D3]/45'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full bg-[#DDD6C7] dark:bg-[#2A2722] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                                  />
                                  {item.isPopular && (
                                    <span
                                      title={t.popularTag}
                                      className="absolute top-2 left-2 w-2.5 h-2.5 bg-[#B5332A] border border-[#FAF6EE]"
                                    />
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-[#B5332A] text-[#FAF6EE] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left space-y-1 cursor-pointer"
                                  >
                                    <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#1B1A17] dark:text-[#F3EDE0] leading-[1.45] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                    {item.isPopular && (
                                      <span className="block font-mono text-[8.5px] font-bold uppercase tracking-[0.14em] text-[#B5332A] dark:text-[#E2746C]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                  </button>

                                  <div className="pt-2 border-t border-[#1B1A17]/15 dark:border-[#E8E1D3]/14 flex items-center justify-between gap-1.5">
                                    <div className="min-w-0">
                                      <span className="block font-mono text-xs sm:text-[13px] font-black text-[#1B1A17] dark:text-[#F3EDE0] tabular-nums truncate">
                                        {formatCurrency(
                                          hasValidPromoPrice(item.price, item.promoPrice)
                                            ? item.promoPrice
                                            : item.price,
                                          restaurant.currency
                                        )}
                                      </span>
                                      {hasValidPromoPrice(item.price, item.promoPrice) && (
                                        <span className="block font-mono text-[9px] line-through text-[#878073] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <div className="inline-flex items-center bg-[#1B1A17] dark:bg-[#F3EDE0] text-[#F6F2E9] dark:text-[#171614] shrink-0">
                                          <button
                                            type="button"
                                            aria-label="Decrease"
                                            onClick={() => decrementItemFromMenu(item.id)}
                                            className="w-5.5 h-5.5 flex items-center justify-center cursor-pointer"
                                          >
                                            <Minus className="w-2.5 h-2.5" />
                                          </button>
                                          <span className="w-4 text-center font-mono text-[10.5px] font-black tabular-nums">
                                            {qtyInCart}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Increase"
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-5.5 h-5.5 flex items-center justify-center cursor-pointer"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Add ${item.name}`}
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-7 h-7 bg-[#1B1A17] hover:bg-[#B5332A] dark:bg-[#F3EDE0] dark:hover:bg-[#E2746C] text-[#F6F2E9] dark:text-[#171614] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-bold text-[#B5332A] dark:text-[#E2746C] shrink-0">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'solstice' ? (
              <div className="!mt-3 sm:!mt-4 space-y-9">
                {groupedSections.map((section, sectionIdx) => {
                  const hasSunsetCard = section.items.length >= 2;
                  const sunsetItem = hasSunsetCard ? section.items[0] : null;
                  const archItems = hasSunsetCard ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* Terrace Chapter Header */}
                      <div className="flex items-center gap-3 px-0.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-b from-[#F4C27D] to-[#D87A4A] shrink-0" />
                        <h2 className="font-display text-lg sm:text-[20px] font-black text-[#1C2B3A] dark:text-[#F7F1E8] leading-[1.35] shrink-0 max-w-[70%] truncate">
                          {section.category}
                        </h2>
                        <span className="h-px flex-1 bg-[#D87A4A]/25 dark:bg-[#E6A15C]/20" />
                        <span className="font-mono text-[10.5px] font-bold text-[#C26336] dark:text-[#F0B376] tabular-nums shrink-0">
                          {String(sectionIdx + 1).padStart(2, '0')} · {section.items.length}
                        </span>
                      </div>

                      {/* Chef's Sunset Table Feature Card */}
                      {sunsetItem && (() => {
                        const qtyInCart = getItemCountInCart(sunsetItem.id);
                        return (
                          <article
                            className={`rounded-[26px] bg-[#F4ECE0] dark:bg-[#1C2530] border border-[#D87A4A]/22 dark:border-[#E6A15C]/18 p-3.5 sm:p-5 shadow-[0_10px_28px_rgba(216,122,74,0.08)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.42)] ${
                              sunsetItem.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-[0.95fr_1.15fr] gap-4 sm:gap-6 items-center">
                              <button
                                type="button"
                                onClick={() => openDishSheet(sunsetItem)}
                                className="relative aspect-[4/3] sm:aspect-[5/4] w-full rounded-t-[100px] rounded-b-2xl overflow-hidden bg-[#E5D7C3] dark:bg-[#2B3746] block cursor-pointer"
                              >
                                <FoodImage
                                  src={sunsetItem.imageUrl}
                                  alt={sunsetItem.name}
                                  fallbackTitle={sunsetItem.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                />
                                {hasValidPromoPrice(sunsetItem.price, sunsetItem.promoPrice) && (
                                  <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-full bg-[#C26336] text-[#FAF6EE] font-mono text-[9.5px] font-black tabular-nums">
                                    -{getItemDiscountPercent(sunsetItem.price, sunsetItem.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="space-y-3">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(sunsetItem)}
                                  className="text-left space-y-1.5 cursor-pointer block w-full"
                                >
                                  <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] text-[#C26336] dark:text-[#F0B376]">
                                    {sunsetItem.isPopular ? t.popularTag : 'Sunset Pick'}
                                  </span>
                                  <h3 className="font-display text-lg sm:text-[22px] font-black text-[#1C2B3A] dark:text-[#F7F1E8] leading-[1.36] break-words">
                                    {sunsetItem.name}
                                  </h3>
                                  {sunsetItem.description && (
                                    <p className="text-xs sm:text-[13px] text-[#52606E] dark:text-[#BCC5CF] leading-[1.8] line-clamp-3 break-words">
                                      {sunsetItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-2.5 border-t border-[#D87A4A]/20 dark:border-white/[0.08] flex items-center justify-between gap-3">
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-base sm:text-lg font-black text-[#1C2B3A] dark:text-[#F0B376] tabular-nums">
                                      {formatCurrency(
                                        hasValidPromoPrice(sunsetItem.price, sunsetItem.promoPrice)
                                          ? sunsetItem.promoPrice
                                          : sunsetItem.price,
                                        restaurant.currency
                                      )}
                                    </span>
                                    {hasValidPromoPrice(sunsetItem.price, sunsetItem.promoPrice) && (
                                      <span className="font-mono text-[10.5px] line-through text-[#89939E] tabular-nums">
                                        {formatCurrency(sunsetItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {sunsetItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#1C2B3A] dark:bg-[#E6A15C] text-[#FAF6EE] dark:text-[#141A22] rounded-full p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(sunsetItem.id)}
                                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(sunsetItem, 1, '')}
                                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => addToCart(sunsetItem, 1, '')}
                                        className="px-4 py-2 rounded-full bg-[#1C2B3A] hover:bg-[#C26336] dark:bg-[#E6A15C] dark:hover:bg-[#F2B87D] text-[#FAF6EE] dark:text-[#141A22] text-xs font-bold inline-flex items-center gap-1.5 active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Limestone Mini-Dome Arch Grid */}
                      {archItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                          {archItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`rounded-[22px] bg-white dark:bg-[#1C2530] border border-[#1C2B3A]/10 dark:border-white/[0.08] p-2 sm:p-2.5 flex flex-col shadow-[0_6px_18px_rgba(28,43,58,0.05)] dark:shadow-none transition-all ${
                                  item.isAvailable
                                    ? 'hover:border-[#D87A4A]/50 dark:hover:border-[#E6A15C]/45'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full rounded-t-[48px] rounded-b-xl bg-[#EFE4D3] dark:bg-[#2B3746] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                  />
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-full bg-[#C26336] text-[#FAF6EE] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="pt-2.5 px-1 pb-0.5 flex-1 flex flex-col justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left space-y-0.5 cursor-pointer"
                                  >
                                    {item.isPopular && (
                                      <span className="block font-mono text-[8.5px] font-bold uppercase tracking-[0.16em] text-[#C26336] dark:text-[#F0B376]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#1C2B3A] dark:text-[#F7F1E8] leading-[1.45] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                  </button>

                                  <div className="flex items-center justify-between gap-1.5 pt-1">
                                    <div className="min-w-0">
                                      <span className="block font-mono text-xs sm:text-[13px] font-black text-[#1C2B3A] dark:text-[#F0B376] tabular-nums truncate">
                                        {formatCurrency(
                                          hasValidPromoPrice(item.price, item.promoPrice)
                                            ? item.promoPrice
                                            : item.price,
                                          restaurant.currency
                                        )}
                                      </span>
                                      {hasValidPromoPrice(item.price, item.promoPrice) && (
                                        <span className="block font-mono text-[9px] line-through text-[#89939E] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <div className="inline-flex items-center bg-[#D87A4A] dark:bg-[#E6A15C] text-[#FAF6EE] dark:text-[#141A22] rounded-full p-0.5 shrink-0">
                                          <button
                                            type="button"
                                            aria-label="Decrease"
                                            onClick={() => decrementItemFromMenu(item.id)}
                                            className="w-5.5 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                          >
                                            <Minus className="w-2.5 h-2.5" />
                                          </button>
                                          <span className="w-4 text-center font-mono text-[10.5px] font-black tabular-nums">
                                            {qtyInCart}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Increase"
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-5.5 h-5.5 rounded-full flex items-center justify-center cursor-pointer"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Add ${item.name}`}
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-7.5 h-7.5 rounded-full bg-gradient-to-b from-[#E6A15C] to-[#C26336] text-[#FAF6EE] flex items-center justify-center active:scale-[0.94] transition-transform cursor-pointer shrink-0 shadow-xs"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'cinema' ? (
              <div className="!mt-3 sm:!mt-4 space-y-9">
                {groupedSections.map((section, sectionIdx) => {
                  const hasMatinee = section.items.length >= 2;
                  const matineeItem = hasMatinee ? section.items[0] : null;
                  const stubItems = hasMatinee ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* REEL Feature Header */}
                      <div className="border-b-2 border-[#141317] dark:border-[#F5F1E8]/60 pb-2 flex items-end justify-between gap-3">
                        <div className="flex items-baseline gap-2.5 min-w-0">
                          <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-[#B92634] dark:text-[#E45864] tabular-nums shrink-0">
                            Reel {String(sectionIdx + 1).padStart(2, '0')}
                          </span>
                          <h2 className="font-display text-lg sm:text-[20px] font-black text-[#141317] dark:text-[#F5F1E8] leading-[1.35] truncate">
                            {section.category}
                          </h2>
                        </div>
                        <span className="font-mono text-[10.5px] font-bold text-[#6E6973] dark:text-[#A49EA9] tabular-nums shrink-0">
                          {section.items.length}
                        </span>
                      </div>

                      {/* Matinee Feature Poster Card */}
                      {matineeItem && (() => {
                        const qtyInCart = getItemCountInCart(matineeItem.id);
                        return (
                          <article
                            className={`rounded-xl overflow-hidden bg-[#141317] text-[#F5F1E8] border border-[#141317] dark:border-white/[0.12] shadow-[0_12px_30px_rgba(20,19,23,0.16)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] ${
                              matineeItem.isAvailable ? '' : 'opacity-65'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(matineeItem)}
                              className="relative aspect-[16/9] sm:aspect-[21/9] w-full overflow-hidden bg-[#242129] block cursor-pointer"
                            >
                              <FoodImage
                                src={matineeItem.imageUrl}
                                alt={matineeItem.name}
                                fallbackTitle={matineeItem.name}
                                className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#141317]/75 via-transparent to-transparent" />
                              <span className="absolute top-3 left-3 px-2 py-0.5 bg-[#B92634] text-[#F5F1E8] font-mono text-[9px] font-black uppercase tracking-[0.18em]">
                                {matineeItem.isPopular ? t.popularTag : 'Feature'}
                              </span>
                              {hasValidPromoPrice(matineeItem.price, matineeItem.promoPrice) && (
                                <span className="absolute top-3 right-3 px-2 py-0.5 bg-[#F5F1E8] text-[#141317] font-mono text-[9.5px] font-black tabular-nums">
                                  -{getItemDiscountPercent(matineeItem.price, matineeItem.promoPrice)}%
                                </span>
                              )}
                            </button>

                            <div className="p-4 sm:p-5 border-t border-dashed border-white/25 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                              <button
                                type="button"
                                onClick={() => openDishSheet(matineeItem)}
                                className="text-left space-y-1.5 min-w-0 flex-1 cursor-pointer"
                              >
                                <h3 className="font-display text-lg sm:text-[22px] font-black text-[#F5F1E8] leading-[1.35] break-words">
                                  {matineeItem.name}
                                </h3>
                                {matineeItem.description && (
                                  <p className="text-xs sm:text-[13px] text-[#C8C2CC] leading-[1.8] line-clamp-2 break-words">
                                    {matineeItem.description}
                                  </p>
                                )}
                              </button>

                              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                                <div className="text-left sm:text-right">
                                  <span className="block font-mono text-base sm:text-lg font-black text-[#F5F1E8] tabular-nums">
                                    {formatCurrency(
                                      hasValidPromoPrice(matineeItem.price, matineeItem.promoPrice)
                                        ? matineeItem.promoPrice
                                        : matineeItem.price,
                                      restaurant.currency
                                    )}
                                  </span>
                                  {hasValidPromoPrice(matineeItem.price, matineeItem.promoPrice) && (
                                    <span className="block font-mono text-[10.5px] line-through text-[#98929D] tabular-nums">
                                      {formatCurrency(matineeItem.price, restaurant.currency)}
                                    </span>
                                  )}
                                </div>

                                {matineeItem.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#E45864] text-[#111013] shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(matineeItem.id)}
                                        className="w-7.5 h-7.5 flex items-center justify-center cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(matineeItem, 1, '')}
                                        className="w-7.5 h-7.5 flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(matineeItem, 1, '')}
                                      className="px-4 py-2 bg-[#B92634] hover:bg-[#D13544] text-[#F5F1E8] font-mono text-[11px] font-black uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Ticket</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="font-mono text-[10.5px] font-bold uppercase text-rose-300 shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Ticket-Stub Dining Grid */}
                      {stubItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                          {stubItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`rounded-lg overflow-hidden bg-white dark:bg-[#1A181D] border border-[#141317]/18 dark:border-white/[0.1] flex flex-col shadow-[0_4px_14px_rgba(20,19,23,0.05)] dark:shadow-none transition-colors ${
                                  item.isAvailable
                                    ? 'hover:border-[#B92634] dark:hover:border-[#E45864]'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full bg-[#E1DBD0] dark:bg-[#2B262D] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                  />
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-[#B92634] text-[#F5F1E8] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left space-y-0.5 cursor-pointer"
                                  >
                                    {item.isPopular && (
                                      <span className="block font-mono text-[8.5px] font-black uppercase tracking-[0.16em] text-[#B92634] dark:text-[#E45864]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#141317] dark:text-[#F5F1E8] leading-[1.45] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                  </button>

                                  <div className="relative pt-2.5 border-t border-dashed border-[#141317]/22 dark:border-white/20 flex items-center justify-between gap-1.5">
                                    <div className="min-w-0">
                                      <span className="block font-mono text-xs sm:text-[13px] font-black text-[#141317] dark:text-[#F5F1E8] tabular-nums truncate">
                                        {formatCurrency(
                                          hasValidPromoPrice(item.price, item.promoPrice)
                                            ? item.promoPrice
                                            : item.price,
                                          restaurant.currency
                                        )}
                                      </span>
                                      {hasValidPromoPrice(item.price, item.promoPrice) && (
                                        <span className="block font-mono text-[9px] line-through text-[#857F8A] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <div className="inline-flex items-center bg-[#B92634] dark:bg-[#E45864] text-[#F5F1E8] dark:text-[#111013] shrink-0">
                                          <button
                                            type="button"
                                            aria-label="Decrease"
                                            onClick={() => decrementItemFromMenu(item.id)}
                                            className="w-5.5 h-5.5 flex items-center justify-center cursor-pointer"
                                          >
                                            <Minus className="w-2.5 h-2.5" />
                                          </button>
                                          <span className="w-4 text-center font-mono text-[10.5px] font-black tabular-nums">
                                            {qtyInCart}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Increase"
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-5.5 h-5.5 flex items-center justify-center cursor-pointer"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Add ${item.name}`}
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-7 h-7 bg-[#B92634] hover:bg-[#141317] dark:bg-[#E45864] dark:hover:bg-[#F5F1E8] text-[#F5F1E8] dark:text-[#111013] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-bold text-[#B92634] dark:text-[#E45864] shrink-0">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'chalet' ? (
              <div className="!mt-3 sm:!mt-4 space-y-9">
                {groupedSections.map((section, sectionIdx) => {
                  const hasHearthBoard = section.items.length >= 2;
                  const hearthItem = hasHearthBoard ? section.items[0] : null;
                  const birchItems = hasHearthBoard ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* Timber Plank Header */}
                      <div className="flex items-center gap-2.5 px-0.5">
                        <span className="w-1.5 h-6 rounded-full bg-[#9C5E2D] dark:bg-[#D69862] shrink-0" />
                        <h2 className="font-display text-lg sm:text-[20px] font-black text-[#1E4335] dark:text-[#F4EFE6] leading-[1.35] truncate">
                          {section.category}
                        </h2>
                        <span className="h-px flex-1 bg-[#9C5E2D]/22 dark:bg-[#D69862]/20" />
                        <span className="font-mono text-[10.5px] font-bold text-[#7D6C5A] dark:text-[#B9AA98] tabular-nums shrink-0">
                          {String(sectionIdx + 1).padStart(2, '0')} · {section.items.length}
                        </span>
                      </div>

                      {/* Hearth Signature Board Card */}
                      {hearthItem && (() => {
                        const qtyInCart = getItemCountInCart(hearthItem.id);
                        return (
                          <article
                            className={`rounded-3xl bg-[#ECE4D5] dark:bg-[#1F1A15] border border-[#9C5E2D]/24 dark:border-[#D69862]/20 p-2.5 sm:p-4 shadow-[0_8px_24px_rgba(30,67,53,0.06)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.42)] ${
                              hearthItem.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-[1.08fr_1fr] gap-4 sm:gap-5 items-center">
                              <button
                                type="button"
                                onClick={() => openDishSheet(hearthItem)}
                                className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#D9CEBC] dark:bg-[#312920] block cursor-pointer"
                              >
                                <FoodImage
                                  src={hearthItem.imageUrl}
                                  alt={hearthItem.name}
                                  fallbackTitle={hearthItem.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                />
                                {hasValidPromoPrice(hearthItem.price, hearthItem.promoPrice) && (
                                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-[#1E4335] text-[#F4EFE6] font-mono text-[9.5px] font-black tabular-nums">
                                    -{getItemDiscountPercent(hearthItem.price, hearthItem.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="px-1.5 sm:pr-2 space-y-3">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(hearthItem)}
                                  className="text-left space-y-1.5 cursor-pointer block w-full"
                                >
                                  <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#9C5E2D] dark:text-[#D69862]">
                                    {hearthItem.isPopular ? t.popularTag : 'Hearth Pick'}
                                  </span>
                                  <h3 className="font-display text-lg sm:text-[21px] font-black text-[#1E4335] dark:text-[#F4EFE6] leading-[1.36] break-words">
                                    {hearthItem.name}
                                  </h3>
                                  {hearthItem.description && (
                                    <p className="text-xs sm:text-[13px] text-[#554A3E] dark:text-[#CBC0B1] leading-[1.8] line-clamp-3 break-words">
                                      {hearthItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-2.5 border-t border-[#9C5E2D]/20 dark:border-white/[0.08] flex items-center justify-between gap-3">
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-base sm:text-lg font-black text-[#1E4335] dark:text-[#78B89E] tabular-nums">
                                      {formatCurrency(
                                        hasValidPromoPrice(hearthItem.price, hearthItem.promoPrice)
                                          ? hearthItem.promoPrice
                                          : hearthItem.price,
                                        restaurant.currency
                                      )}
                                    </span>
                                    {hasValidPromoPrice(hearthItem.price, hearthItem.promoPrice) && (
                                      <span className="font-mono text-[10.5px] line-through text-[#8D7F70] tabular-nums">
                                        {formatCurrency(hearthItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {hearthItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#1E4335] dark:bg-[#78B89E] text-[#F4EFE6] dark:text-[#161310] rounded-xl p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(hearthItem.id)}
                                          className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-black tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(hearthItem, 1, '')}
                                          className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => addToCart(hearthItem, 1, '')}
                                        className="px-4 py-2 rounded-xl bg-[#1E4335] hover:bg-[#2A5C49] dark:bg-[#78B89E] dark:hover:bg-[#93CAB3] text-[#F4EFE6] dark:text-[#161310] text-xs font-bold inline-flex items-center gap-1.5 active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Carved Birch Cards Grid */}
                      {birchItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                          {birchItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`rounded-2xl bg-[#FDFBF7] dark:bg-[#1F1A15] border border-[#9C5E2D]/20 dark:border-white/[0.08] p-2 sm:p-2.5 flex flex-col shadow-[0_4px_14px_rgba(30,67,53,0.045)] dark:shadow-none transition-all ${
                                  item.isAvailable
                                    ? 'hover:border-[#1E4335]/50 dark:hover:border-[#78B89E]/45'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full rounded-xl bg-[#E5DCCB] dark:bg-[#312920] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                  />
                                  {item.isPopular && (
                                    <span
                                      title={t.popularTag}
                                      className="absolute top-2 left-2 w-2.5 h-2.5 rounded-full bg-[#9C5E2D] border-2 border-[#FDFBF7]"
                                    />
                                  )}
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-[#1E4335] text-[#F4EFE6] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="pt-2.5 px-0.5 pb-0.5 flex-1 flex flex-col justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left space-y-0.5 cursor-pointer"
                                  >
                                    {item.isPopular && (
                                      <span className="block font-mono text-[8.5px] font-bold uppercase tracking-[0.14em] text-[#9C5E2D] dark:text-[#D69862]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    <h3 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#1E4335] dark:text-[#F4EFE6] leading-[1.45] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                  </button>

                                  <div className="pt-2 border-t border-[#9C5E2D]/16 dark:border-white/[0.07] flex items-center justify-between gap-1.5">
                                    <div className="min-w-0">
                                      <span className="block font-mono text-xs sm:text-[13px] font-black text-[#1E4335] dark:text-[#78B89E] tabular-nums truncate">
                                        {formatCurrency(
                                          hasValidPromoPrice(item.price, item.promoPrice)
                                            ? item.promoPrice
                                            : item.price,
                                          restaurant.currency
                                        )}
                                      </span>
                                      {hasValidPromoPrice(item.price, item.promoPrice) && (
                                        <span className="block font-mono text-[9px] line-through text-[#8D7F70] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <div className="inline-flex items-center bg-[#1E4335] dark:bg-[#78B89E] text-[#F4EFE6] dark:text-[#161310] rounded-lg p-0.5 shrink-0">
                                          <button
                                            type="button"
                                            aria-label="Decrease"
                                            onClick={() => decrementItemFromMenu(item.id)}
                                            className="w-5.5 h-5.5 rounded-md flex items-center justify-center cursor-pointer"
                                          >
                                            <Minus className="w-2.5 h-2.5" />
                                          </button>
                                          <span className="w-4 text-center font-mono text-[10.5px] font-black tabular-nums">
                                            {qtyInCart}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Increase"
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-5.5 h-5.5 rounded-md flex items-center justify-center cursor-pointer"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Add ${item.name}`}
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-7.5 h-7.5 rounded-lg bg-[#1E4335] hover:bg-[#9C5E2D] dark:bg-[#78B89E] dark:hover:bg-[#D69862] text-[#F4EFE6] dark:text-[#161310] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'opera' ? (
              <div className="!mt-4 sm:!mt-5 space-y-10 bg-[#FBF8F3] dark:bg-[#120A0E] rounded-3xl px-2.5 py-5 sm:px-5 sm:py-6 border border-[#B88D4A]/22 dark:border-[#E2BA74]/18">
                {groupedSections.map((section, sectionIdx) => {
                  const hasStageFeature = section.items.length >= 2;
                  const stageItem = hasStageFeature ? section.items[0] : null;
                  const folioItems = hasStageFeature ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-5">
                      {/* Centered Theatrical Act Header */}
                      <div className="flex flex-col items-center text-center gap-1.5 px-2">
                        <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.26em] text-[#B88D4A] dark:text-[#E2BA74] tabular-nums">
                          Act {String(sectionIdx + 1).padStart(2, '0')} · {section.items.length}
                        </span>
                        <div className="flex items-center justify-center gap-3 w-full max-w-md">
                          <span className="h-px flex-1 bg-[#B88D4A]/35 dark:bg-[#E2BA74]/28" />
                          <h2 className="font-serif text-xl sm:text-[23px] font-bold text-[#5A1B2C] dark:text-[#F7EFEA] leading-[1.3] shrink-0 max-w-[70%] truncate">
                            {section.category}
                          </h2>
                          <span className="h-px flex-1 bg-[#B88D4A]/35 dark:bg-[#E2BA74]/28" />
                        </div>
                      </div>

                      {/* Candlelight Table Feature Card */}
                      {stageItem && (() => {
                        const qtyInCart = getItemCountInCart(stageItem.id);
                        return (
                          <article
                            className={`rounded-t-[44px] sm:rounded-t-3xl sm:rounded-l-[48px] rounded-b-2xl bg-white dark:bg-[#1C1016] border border-[#B88D4A]/35 dark:border-[#E2BA74]/25 overflow-hidden shadow-[0_8px_24px_rgba(90,27,44,0.06)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.42)] ${
                              stageItem.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-[1.05fr_1fr] items-stretch">
                              <button
                                type="button"
                                onClick={() => openDishSheet(stageItem)}
                                className="relative aspect-[16/10] sm:aspect-auto sm:min-h-[210px] w-full bg-[#EADFE2] dark:bg-[#341A24] overflow-hidden block cursor-pointer"
                              >
                                <FoodImage
                                  src={stageItem.imageUrl}
                                  alt={stageItem.name}
                                  fallbackTitle={stageItem.name}
                                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                />
                                {hasValidPromoPrice(stageItem.price, stageItem.promoPrice) && (
                                  <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 bg-[#5A1B2C] text-[#FBF8F3] font-mono text-[9.5px] font-bold tabular-nums border border-[#E2BA74]/55">
                                    -{getItemDiscountPercent(stageItem.price, stageItem.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="p-4 sm:p-6 flex flex-col justify-between gap-4">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(stageItem)}
                                  className="text-left space-y-1.5 cursor-pointer block w-full"
                                >
                                  <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] text-[#B88D4A] dark:text-[#E2BA74]">
                                    {stageItem.isPopular ? t.popularTag : 'Feature Course'}
                                  </span>
                                  <h3 className="font-serif text-lg sm:text-[22px] font-bold text-[#24141A] dark:text-[#F7EFEA] leading-[1.35] break-words">
                                    {stageItem.name}
                                  </h3>
                                  {stageItem.description && (
                                    <p className="text-xs sm:text-[13px] text-[#785D66] dark:text-[#C4A8B2] leading-[1.8] line-clamp-3 break-words">
                                      {stageItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-3 border-t border-[#B88D4A]/25 dark:border-[#E2BA74]/20 flex items-center justify-between gap-3">
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-base sm:text-lg font-bold text-[#5A1B2C] dark:text-[#E2BA74] tabular-nums">
                                      {formatCurrency(
                                        hasValidPromoPrice(stageItem.price, stageItem.promoPrice)
                                          ? stageItem.promoPrice
                                          : stageItem.price,
                                        restaurant.currency
                                      )}
                                    </span>
                                    {hasValidPromoPrice(stageItem.price, stageItem.promoPrice) && (
                                      <span className="font-mono text-[10.5px] line-through text-[#9A7E87] tabular-nums">
                                        {formatCurrency(stageItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {stageItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#5A1B2C] dark:bg-[#E2BA74] text-[#FBF8F3] dark:text-[#120A0E] rounded-lg p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(stageItem.id)}
                                          className="w-7 h-7 rounded flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-bold tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(stageItem, 1, '')}
                                          className="w-7 h-7 rounded flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => addToCart(stageItem, 1, '')}
                                        className="px-4 py-2 rounded-lg bg-[#5A1B2C] hover:bg-[#702237] dark:bg-[#E2BA74] dark:hover:bg-[#EBC98E] text-[#FBF8F3] dark:text-[#120A0E] text-xs font-bold inline-flex items-center gap-1.5 active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Arched Supper Folio Cards */}
                      {folioItems.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                          {folioItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`rounded-t-[36px] rounded-b-xl bg-white dark:bg-[#1C1016] border border-[#B88D4A]/30 dark:border-[#E2BA74]/22 p-2 sm:p-2.5 flex flex-col transition-all ${
                                  item.isAvailable
                                    ? 'hover:border-[#5A1B2C]/55 dark:hover:border-[#E2BA74]/55'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative aspect-[4/3] w-full rounded-t-[28px] rounded-b-lg bg-[#EADFE2] dark:bg-[#341A24] overflow-hidden block cursor-pointer"
                                >
                                  <FoodImage
                                    src={item.imageUrl}
                                    alt={item.name}
                                    fallbackTitle={item.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.04]"
                                  />
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-[#5A1B2C] text-[#FBF8F3] font-mono text-[8.5px] font-bold tabular-nums leading-none border border-[#E2BA74]/50">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="pt-2.5 px-0.5 pb-0.5 flex-1 flex flex-col justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left space-y-0.5 cursor-pointer"
                                  >
                                    {item.isPopular && (
                                      <span className="block font-mono text-[8.5px] font-bold uppercase tracking-[0.16em] text-[#B88D4A] dark:text-[#E2BA74]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    <h3 className="font-serif text-[13px] sm:text-[14px] font-bold text-[#24141A] dark:text-[#F7EFEA] leading-[1.42] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                  </button>

                                  <div className="pt-2 border-t border-[#B88D4A]/20 dark:border-[#E2BA74]/18 flex items-center justify-between gap-1.5">
                                    <div className="min-w-0">
                                      <span className="block font-mono text-xs sm:text-[13px] font-bold text-[#5A1B2C] dark:text-[#E2BA74] tabular-nums truncate">
                                        {formatCurrency(
                                          hasValidPromoPrice(item.price, item.promoPrice)
                                            ? item.promoPrice
                                            : item.price,
                                          restaurant.currency
                                        )}
                                      </span>
                                      {hasValidPromoPrice(item.price, item.promoPrice) && (
                                        <span className="block font-mono text-[9px] line-through text-[#9A7E87] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <div className="inline-flex items-center bg-[#5A1B2C] dark:bg-[#E2BA74] text-[#FBF8F3] dark:text-[#120A0E] rounded-md p-0.5 shrink-0">
                                          <button
                                            type="button"
                                            aria-label="Decrease"
                                            onClick={() => decrementItemFromMenu(item.id)}
                                            className="w-5.5 h-5.5 rounded flex items-center justify-center cursor-pointer"
                                          >
                                            <Minus className="w-2.5 h-2.5" />
                                          </button>
                                          <span className="w-4 text-center font-mono text-[10.5px] font-bold tabular-nums">
                                            {qtyInCart}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Increase"
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-5.5 h-5.5 rounded flex items-center justify-center cursor-pointer"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Add ${item.name}`}
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-7.5 h-7.5 rounded-md bg-[#5A1B2C] hover:bg-[#B88D4A] dark:bg-[#E2BA74] dark:hover:bg-[#F7EFEA] text-[#FBF8F3] dark:text-[#120A0E] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : activeMenuDesign === 'delft' ? (
              <div className="!mt-3 sm:!mt-4 space-y-9">
                {groupedSections.map((section, sectionIdx) => {
                  const hasMedallionLead = section.items.length >= 2;
                  const leadItem = hasMedallionLead ? section.items[0] : null;
                  const plateItems = hasMedallionLead ? section.items.slice(1) : section.items;
                  return (
                    <section key={section.category} className="space-y-4">
                      {/* Kiln Ledger Section Header */}
                      <div className="flex items-center gap-2.5 px-0.5">
                        <span className="w-2.5 h-2.5 bg-[#1B3E80] dark:bg-[#8AB4F8] shrink-0" />
                        <h2 className="font-serif text-lg sm:text-[21px] font-bold text-[#142333] dark:text-[#EDF4F4] leading-[1.35] truncate">
                          {section.category}
                        </h2>
                        <span className="flex-1 border-b border-dotted border-[#1B3E80]/35 dark:border-[#8AB4F8]/35 translate-y-0.5" />
                        <span className="font-mono text-[10.5px] font-bold text-[#1B3E80] dark:text-[#8AB4F8] tabular-nums shrink-0">
                          {String(sectionIdx + 1).padStart(2, '0')} / {section.items.length}
                        </span>
                      </div>

                      {/* Master Tasting Plate (Circular Porcelain Ring Feature) */}
                      {leadItem && (() => {
                        const qtyInCart = getItemCountInCart(leadItem.id);
                        return (
                          <article
                            className={`rounded-2xl bg-white dark:bg-[#132032] border border-[#1B3E80]/26 dark:border-[#8AB4F8]/26 p-4 sm:p-6 shadow-[0_6px_22px_rgba(27,62,128,0.06)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.38)] ${
                              leadItem.isAvailable ? '' : 'opacity-60'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
                              <button
                                type="button"
                                onClick={() => openDishSheet(leadItem)}
                                className="relative mx-auto sm:mx-0 shrink-0 p-1.5 rounded-full border border-[#1B3E80]/40 dark:border-[#8AB4F8]/40 bg-[#EDF2F9] dark:bg-[#1A2B44] cursor-pointer block"
                              >
                                <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full overflow-hidden border-2 border-white dark:border-[#0D1520] bg-[#D6E1F2] dark:bg-[#1E3352]">
                                  <FoodImage
                                    src={leadItem.imageUrl}
                                    alt={leadItem.name}
                                    fallbackTitle={leadItem.name}
                                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.05]"
                                  />
                                </div>
                                {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) && (
                                  <span className="absolute bottom-1 right-1 px-2 py-0.5 rounded-md bg-[#1B3E80] dark:bg-[#8AB4F8] text-white dark:text-[#0D1520] font-mono text-[9.5px] font-bold tabular-nums">
                                    -{getItemDiscountPercent(leadItem.price, leadItem.promoPrice)}%
                                  </span>
                                )}
                              </button>

                              <div className="flex-1 min-w-0 space-y-3">
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(leadItem)}
                                  className="text-left space-y-1.5 cursor-pointer block w-full"
                                >
                                  <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] text-[#1B3E80] dark:text-[#8AB4F8]">
                                    {leadItem.isPopular ? t.popularTag : 'Signature Plate'}
                                  </span>
                                  <h3 className="font-serif text-xl sm:text-[23px] font-bold text-[#142333] dark:text-[#EDF4F4] leading-[1.32] break-words">
                                    {leadItem.name}
                                  </h3>
                                  {leadItem.description && (
                                    <p className="text-xs sm:text-[13px] text-[#526578] dark:text-[#A4B9CC] leading-[1.8] line-clamp-3 break-words">
                                      {leadItem.description}
                                    </p>
                                  )}
                                </button>

                                <div className="pt-3 border-t border-dotted border-[#1B3E80]/28 dark:border-[#8AB4F8]/28 flex items-center justify-between gap-3">
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-base sm:text-lg font-bold text-[#1B3E80] dark:text-[#8AB4F8] tabular-nums">
                                      {formatCurrency(
                                        hasValidPromoPrice(leadItem.price, leadItem.promoPrice)
                                          ? leadItem.promoPrice
                                          : leadItem.price,
                                        restaurant.currency
                                      )}
                                    </span>
                                    {hasValidPromoPrice(leadItem.price, leadItem.promoPrice) && (
                                      <span className="font-mono text-[10.5px] line-through text-[#7B8FA3] tabular-nums">
                                        {formatCurrency(leadItem.price, restaurant.currency)}
                                      </span>
                                    )}
                                  </div>

                                  {leadItem.isAvailable ? (
                                    qtyInCart > 0 ? (
                                      <div className="inline-flex items-center bg-[#1B3E80] dark:bg-[#8AB4F8] text-white dark:text-[#0D1520] rounded-lg p-0.5 shrink-0">
                                        <button
                                          type="button"
                                          aria-label="Decrease"
                                          onClick={() => decrementItemFromMenu(leadItem.id)}
                                          className="w-7 h-7 rounded flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-5 text-center font-mono text-xs font-bold tabular-nums">
                                          {qtyInCart}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label="Increase"
                                          onClick={() => addToCart(leadItem, 1, '')}
                                          className="w-7 h-7 rounded flex items-center justify-center cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => addToCart(leadItem, 1, '')}
                                        className="px-4 py-2 rounded-lg bg-[#1B3E80] hover:bg-[#143066] dark:bg-[#8AB4F8] dark:hover:bg-[#A6C5FA] text-white dark:text-[#0D1520] text-xs font-bold inline-flex items-center gap-1.5 active:scale-[0.96] transition-all cursor-pointer shrink-0"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add</span>
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                      {t.soldOutTag}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })()}

                      {/* Porcelain Medallion Grid Cards */}
                      {plateItems.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                          {plateItems.map((item) => {
                            const qtyInCart = getItemCountInCart(item.id);
                            return (
                              <article
                                key={item.id}
                                className={`rounded-2xl bg-white dark:bg-[#132032] border border-[#1B3E80]/20 dark:border-[#8AB4F8]/18 p-3 sm:p-3.5 flex items-center gap-3.5 transition-all ${
                                  item.isAvailable
                                    ? 'hover:border-[#1B3E80]/55 dark:hover:border-[#8AB4F8]/50'
                                    : 'opacity-55'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => openDishSheet(item)}
                                  className="relative shrink-0 p-1 rounded-full border border-[#1B3E80]/30 dark:border-[#8AB4F8]/32 bg-[#EDF2F9] dark:bg-[#1A2B44] cursor-pointer block"
                                >
                                  <div className="w-20 h-20 rounded-full overflow-hidden border border-white dark:border-[#0D1520] bg-[#D6E1F2] dark:bg-[#1E3352]">
                                    <FoodImage
                                      src={item.imageUrl}
                                      alt={item.name}
                                      fallbackTitle={item.name}
                                      className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.06]"
                                    />
                                  </div>
                                  {hasValidPromoPrice(item.price, item.promoPrice) && (
                                    <span className="absolute -bottom-0.5 right-0 px-1.5 py-0.5 rounded bg-[#1B3E80] dark:bg-[#8AB4F8] text-white dark:text-[#0D1520] font-mono text-[8.5px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  )}
                                </button>

                                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 self-stretch">
                                  <button
                                    type="button"
                                    onClick={() => openDishSheet(item)}
                                    className="text-left space-y-0.5 cursor-pointer"
                                  >
                                    {item.isPopular && (
                                      <span className="block font-mono text-[8.5px] font-bold uppercase tracking-[0.16em] text-[#1B3E80] dark:text-[#8AB4F8]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    <h3 className="font-serif text-[14px] font-bold text-[#142333] dark:text-[#EDF4F4] leading-[1.38] line-clamp-2 break-words">
                                      {item.name}
                                    </h3>
                                  </button>

                                  <div className="pt-2 border-t border-dotted border-[#1B3E80]/22 dark:border-[#8AB4F8]/22 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className="block font-mono text-[13px] font-bold text-[#1B3E80] dark:text-[#8AB4F8] tabular-nums truncate">
                                        {formatCurrency(
                                          hasValidPromoPrice(item.price, item.promoPrice)
                                            ? item.promoPrice
                                            : item.price,
                                          restaurant.currency
                                        )}
                                      </span>
                                      {hasValidPromoPrice(item.price, item.promoPrice) && (
                                        <span className="block font-mono text-[9px] line-through text-[#7B8FA3] tabular-nums">
                                          {formatCurrency(item.price, restaurant.currency)}
                                        </span>
                                      )}
                                    </div>

                                    {item.isAvailable ? (
                                      qtyInCart > 0 ? (
                                        <div className="inline-flex items-center bg-[#1B3E80] dark:bg-[#8AB4F8] text-white dark:text-[#0D1520] rounded-md p-0.5 shrink-0">
                                          <button
                                            type="button"
                                            aria-label="Decrease"
                                            onClick={() => decrementItemFromMenu(item.id)}
                                            className="w-6 h-6 rounded flex items-center justify-center cursor-pointer"
                                          >
                                            <Minus className="w-2.5 h-2.5" />
                                          </button>
                                          <span className="w-4 text-center font-mono text-[10.5px] font-bold tabular-nums">
                                            {qtyInCart}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Increase"
                                            onClick={() => addToCart(item, 1, '')}
                                            className="w-6 h-6 rounded flex items-center justify-center cursor-pointer"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Add ${item.name}`}
                                          onClick={() => addToCart(item, 1, '')}
                                          className="w-7.5 h-7.5 rounded-md bg-[#1B3E80] hover:bg-[#143066] dark:bg-[#8AB4F8] dark:hover:bg-[#A6C5FA] text-white dark:text-[#0D1520] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    ) : (
                                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="!mt-1 sm:!mt-2 space-y-4 sm:space-y-5">
                {groupedSections.map((section) => (
                  <section key={section.category} className="space-y-2.5">
                    <div className="flex items-baseline justify-between px-1">
                      <h2 className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.7]">
                        {section.category}
                      </h2>
                      <span className="font-mono text-xs font-semibold text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                        {section.items.length}
                      </span>
                    </div>

                    {/* Mobile Editorial Dish Rows (< 640px) */}
                    <div className="sm:hidden bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06] shadow-[0_1px_3px_rgba(20,23,32,0.04)] dark:shadow-none">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`p-3.5 flex flex-col gap-3 ${
                              item.isAvailable ? '' : 'opacity-55'
                            }`}
                          >
                            {/* Top Row: Thumbnail + Editorial Copy */}
                            <div className="flex items-start gap-3.5">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="w-[86px] h-[86px] rounded-2xl overflow-hidden bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC]/70 dark:border-white/[0.06] shrink-0 block cursor-pointer"
                              >
                                <FoodImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fallbackTitle={item.name}
                                  className="w-full h-full object-cover"
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="flex-1 min-w-0 min-h-[86px] text-left flex flex-col justify-between cursor-pointer"
                              >
                                <div>
                                  {(item.isPopular || !item.isAvailable) && (
                                    <div className="flex items-center gap-1.5 text-[11px] font-semibold mb-0.5">
                                      {item.isPopular && (
                                        <span className="text-amber-700 dark:text-amber-400 leading-[1.65]">
                                          {t.popularTag}
                                        </span>
                                      )}
                                      {item.isPopular && !item.isAvailable && (
                                        <span aria-hidden="true" className="text-[#D8D4CA] dark:text-white/25">
                                          ·
                                        </span>
                                      )}
                                      {!item.isAvailable && (
                                        <span className="text-rose-600 dark:text-rose-400 leading-[1.65]">
                                          {t.soldOutTag}
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  <h3 className="text-[15px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.7] line-clamp-2 break-words">
                                    {item.name}
                                  </h3>
                                  {item.nameEn && (
                                    <p className="text-[11.5px] text-[#646873] dark:text-[#9499A6] leading-[1.7] truncate mt-1">
                                      {item.nameEn}
                                    </p>
                                  )}
                                  {item.description && (
                                    <p className="text-[12px] text-[#646873] dark:text-[#9499A6] leading-[1.82] line-clamp-2 break-words mt-1.5">
                                      {item.description}
                                    </p>
                                  )}
                                </div>
                              </button>
                            </div>

                            {/* Sleek Bottom Action Row: Monospace Price + Tactile Stepper / Add Button */}
                            <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3">
                              {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                                  <span className="font-mono text-[15px] font-extrabold tabular-nums text-amber-700 dark:text-amber-400 whitespace-nowrap leading-none">
                                    {formatCurrency(item.promoPrice, restaurant.currency)}
                                  </span>
                                  <span className="font-mono text-xs line-through tabular-nums text-[#7C808B] dark:text-[#7A808E] whitespace-nowrap leading-none">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500/12 text-rose-600 dark:text-rose-400 font-mono text-[10px] font-bold tabular-nums leading-none">
                                    -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                  </span>
                                </div>
                              ) : (
                                <span className="font-mono text-[15px] font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap leading-none">
                                  {formatCurrency(item.price, restaurant.currency)}
                                </span>
                              )}

                              {item.isAvailable ? (
                                qtyInCart > 0 ? (
                                  <div className="inline-flex items-center bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl p-0.5 shrink-0">
                                    <button
                                      type="button"
                                      aria-label="Decrease"
                                      onClick={() => decrementItemFromMenu(item.id)}
                                      className="w-9 h-8 rounded-lg bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shadow-xs active:scale-95 transition-transform cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-8 text-center font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Increase"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="w-9 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, 1, '')}
                                    className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.1] hover:bg-amber-500 hover:text-[#0B0D11] hover:border-amber-500 active:scale-[0.97] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>{t.addToOrder}</span>
                                  </button>
                                )
                              ) : (
                                <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                  {t.soldOutTag}
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {/* Tablet & Desktop Culinary Grid View (>= 640px) */}
                    <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {section.items.map((item) => {
                        const qtyInCart = getItemCountInCart(item.id);
                        return (
                          <article
                            key={item.id}
                            className={`bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden flex flex-col transition-all duration-150 shadow-[0_1px_3px_rgba(20,23,32,0.04)] dark:shadow-none ${
                              item.isAvailable ? 'hover:border-amber-500/40' : 'opacity-60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openDishSheet(item)}
                              className="aspect-[4/3] w-full bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden text-left block shrink-0 cursor-pointer"
                            >
                              <FoodImage
                                src={item.imageUrl}
                                alt={item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover"
                              />
                            </button>

                            <div className="p-4 flex-1 flex flex-col">
                              <button
                                type="button"
                                onClick={() => openDishSheet(item)}
                                className="w-full text-left flex-1 flex flex-col cursor-pointer"
                              >
                                {(item.isPopular || !item.isAvailable) && (
                                  <div className="flex flex-wrap items-center gap-1.5 text-xs mb-1">
                                    {item.isPopular && (
                                      <span className="text-amber-700 dark:text-amber-400 font-semibold leading-[1.65]">
                                        {t.popularTag}
                                      </span>
                                    )}
                                    {item.isPopular && !item.isAvailable && (
                                      <span aria-hidden="true" className="text-[#D8D4CA] dark:text-white/25">
                                        ·
                                      </span>
                                    )}
                                    {!item.isAvailable && (
                                      <span className="text-rose-600 dark:text-rose-400 font-semibold leading-[1.65]">
                                        {t.soldOutTag}
                                      </span>
                                    )}
                                  </div>
                                )}

                                <h3 className="text-[15px] font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.7] break-words">
                                  {item.name}
                                </h3>
                                {item.nameEn && (
                                  <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-[1.75] break-words mt-1">
                                    {item.nameEn}
                                  </p>
                                )}
                                {item.description && (
                                  <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-[1.85] mt-1.5 line-clamp-2 break-words">
                                    {item.description}
                                  </p>
                                )}
                              </button>

                              <div className="mt-4 pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-2">
                                {hasValidPromoPrice(item.price, item.promoPrice) ? (
                                  <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
                                    <span className="font-mono text-sm font-extrabold tabular-nums text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                      {formatCurrency(item.promoPrice, restaurant.currency)}
                                    </span>
                                    <span className="font-mono text-[11px] line-through tabular-nums text-[#7C808B] dark:text-[#7A808E] whitespace-nowrap">
                                      {formatCurrency(item.price, restaurant.currency)}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/12 text-rose-600 dark:text-rose-400 font-mono text-[10px] font-bold tabular-nums leading-none">
                                      -{getItemDiscountPercent(item.price, item.promoPrice)}%
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-mono text-sm font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
                                    {formatCurrency(item.price, restaurant.currency)}
                                  </span>
                                )}

                                {item.isAvailable ? (
                                  qtyInCart > 0 ? (
                                    <div className="inline-flex items-center bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl p-0.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() => decrementItemFromMenu(item.id)}
                                        className="w-8 h-8 rounded-lg bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shadow-xs cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="w-7 text-center font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                                        {qtyInCart}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() => addToCart(item, 1, '')}
                                        className="w-8 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addToCart(item, 1, '')}
                                      className="min-h-[38px] inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.1] hover:bg-amber-500 hover:text-[#0B0D11] hover:border-amber-500 active:scale-[0.97] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>{t.addToOrder}</span>
                                    </button>
                                  )
                                ) : (
                                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap shrink-0">
                                    {t.soldOutTag}
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}

            {/* Unobtrusive Guest Legal Notice Footer */}
            <footer className="pt-6 pb-2 text-center">
              <p className="text-[11px] text-[#7C808B] dark:text-[#7A808E] leading-relaxed">
                {POLICY_BUNDLES.en.guestOrderNotice.footerPrefix}{' '}
                <button
                  type="button"
                  onClick={() => setGuestLegalDoc('terms')}
                  className="underline decoration-[#C9C6BC] dark:decoration-white/25 hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors cursor-pointer"
                >
                  {POLICY_BUNDLES.en.guestOrderNotice.termsLink}
                </button>{' '}
                {POLICY_BUNDLES.en.guestOrderNotice.andWord}{' '}
                <button
                  type="button"
                  onClick={() => setGuestLegalDoc('privacy')}
                  className="underline decoration-[#C9C6BC] dark:decoration-white/25 hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors cursor-pointer"
                >
                  {POLICY_BUNDLES.en.guestOrderNotice.privacyLink}
                </button>
                {POLICY_BUNDLES.en.guestOrderNotice.footerSuffix}
              </p>
            </footer>
          </>
        )}
      </div>

      {/* Floating Burnished Gold Thumb-Zone Cart Bar (Stacked Cleanly Above Bottom Nav) */}
      {isOrderingEffectiveActive && totalItemsInCart > 0 && (
        <div className="fixed inset-x-0 z-30 px-3.5 sm:px-4 pointer-events-none bottom-[calc(4.0625rem+max(0.5rem,env(safe-area-inset-bottom)))] sm:bottom-[calc(4.3125rem+max(0.5rem,env(safe-area-inset-bottom)))]">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full min-h-[54px] px-4 py-3 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-[#0B0D11] rounded-2xl shadow-[0_10px_30px_rgba(245,158,11,0.3)] flex items-center justify-between gap-4 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-[#141720] text-[#F5F3EE] font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                  {totalItemsInCart}
                </span>
                <span className="text-sm font-extrabold whitespace-nowrap inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 shrink-0 text-[#0B0D11]/80" />
                  <span>{t.viewCart}</span>
                </span>
              </div>
              <span className="font-mono text-sm font-extrabold tabular-nums whitespace-nowrap">
                {formatCurrency(cartSubtotal, restaurant.currency)}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Bottom Navigation Bar (Matched Height with Owner Dashboard) */}
      {isOrderingEffectiveActive && (
        <nav
          role="tablist"
          aria-label="Menu and orders"
          className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#13161D]/95 backdrop-blur-xl border-t border-[#E5E3DC] dark:border-white/[0.08] pb-safe"
        >
          <div className="max-w-4xl mx-auto min-h-[52px] grid grid-cols-2">
            <button
              type="button"
              role="tab"
              aria-selected={customerTab === 'menu'}
              onClick={() => {
                setCustomerTab('menu');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 text-[11px] transition-colors cursor-pointer ${
                customerTab === 'menu'
                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                  : 'text-[#7C808B] dark:text-[#9499A6] font-medium hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              {customerTab === 'menu' && (
                <span className="absolute top-0 inset-x-10 sm:inset-x-20 h-0.5 rounded-full bg-amber-500 dark:bg-amber-400" />
              )}
              <div className="relative flex items-center justify-center w-7 h-6">
                <UtensilsCrossed
                  className="w-[18px] h-[18px]"
                  strokeWidth={customerTab === 'menu' ? 2.25 : 1.85}
                />
              </div>
              <span className="truncate max-w-full leading-tight">
                Menu
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={customerTab === 'orders'}
              onClick={() => {
                setCustomerTab('orders');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 text-[11px] transition-colors cursor-pointer ${
                customerTab === 'orders'
                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                  : 'text-[#7C808B] dark:text-[#9499A6] font-medium hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              {customerTab === 'orders' && (
                <span className="absolute top-0 inset-x-10 sm:inset-x-20 h-0.5 rounded-full bg-amber-500 dark:bg-amber-400" />
              )}
              <div className="relative flex items-center justify-center w-7 h-6">
                <ReceiptText
                  className="w-[18px] h-[18px]"
                  strokeWidth={customerTab === 'orders' ? 2.25 : 1.85}
                />
                {trackedOrders.length > 0 && (
                  <span
                    className={`absolute -top-1 -right-2 font-mono text-[9px] font-bold ring-2 ring-white dark:ring-[#13161D] rounded-full min-w-[16px] h-[16px] px-1 flex items-center justify-center tabular-nums ${
                      activeGuestOrders.length > 0
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE]'
                    }`}
                  >
                    {trackedOrders.length}
                  </span>
                )}
              </div>
              <span className="truncate max-w-full leading-tight">
                Orders & History
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* Dish Detail & Cooking Note Native Bottom Sheet */}
      <BottomSheet
        open={Boolean(activeDish)}
        onClose={() => setActiveDish(null)}
        handleStyle="overlay"
        maxWidthClass="sm:max-w-lg"
        ariaLabel={activeDish?.name}
      >
        {activeDish && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="relative aspect-[16/10] bg-[#ECEAE3] dark:bg-[#1B1F29] shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <FoodImage
                src={activeDish.imageUrl}
                alt={activeDish.name}
                fallbackTitle={activeDish.name}
              />
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setActiveDish(null)}
                className="absolute top-3.5 right-3.5 z-30 w-10 h-10 rounded-full bg-white/95 dark:bg-[#13161D]/90 text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.1] flex items-center justify-center shadow-sm hover:opacity-90 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-4">
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-0.5">
                  {activeDish.category}
                </p>
                <h3 className="text-lg font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.7]">
                  {activeDish.name}
                </h3>
                {activeDish.nameEn && (
                  <p className="text-xs text-[#646873] dark:text-[#9499A6] mt-0.5">
                    {activeDish.nameEn}
                  </p>
                )}
                {hasValidPromoPrice(activeDish.price, activeDish.promoPrice) ? (
                  <div className="flex flex-wrap items-baseline gap-2 mt-2">
                    <span className="font-mono text-base font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                      {formatCurrency(activeDish.promoPrice, restaurant.currency)}
                    </span>
                    <span className="font-mono text-xs line-through tabular-nums text-[#7C808B] dark:text-[#7A808E]">
                      {formatCurrency(activeDish.price, restaurant.currency)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/12 text-rose-600 dark:text-rose-400 font-mono text-[11px] font-bold tabular-nums">
                      -{getItemDiscountPercent(activeDish.price, activeDish.promoPrice)}% OFF
                    </span>
                  </div>
                ) : (
                  <p className="font-mono text-base font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE] mt-2">
                    {formatCurrency(activeDish.price, restaurant.currency)}
                  </p>
                )}
                {activeDish.description && (
                  <p className="text-sm text-[#4A4E59] dark:text-[#C8CCD6] mt-2 leading-relaxed whitespace-pre-wrap break-words">
                    {activeDish.description}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
                  {t.dishNoteLabel}
                </label>
                <textarea
                  ref={dishNoteTextareaRef}
                  rows={1}
                  enterKeyHint="enter"
                  maxLength={BLUEPRINT_LIMITS.ITEM_NOTE_MAX}
                  value={dishNote}
                  onChange={(e) => setDishNote(e.target.value)}
                  placeholder={t.dishNotePlaceholder}
                  className="w-full min-h-[48px] max-h-[148px] px-3.5 py-2.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 resize-none transition-[border-color] duration-150"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="inline-flex items-center bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl p-1">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setDishQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-lg bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shadow-xs cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                    {dishQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setDishQty((q) => Math.min(20, q + 1))}
                    className="w-10 h-10 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addToCart(activeDish, dishQty, dishNote);
                    setActiveDish(null);
                  }}
                  className="flex-1 min-h-[48px] py-3 px-4 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  {t.addToCartConfirm} ·{' '}
                  <span className="font-mono tabular-nums">
                    {formatCurrency(
                      getEffectiveItemPrice(activeDish) * dishQty,
                      restaurant.currency
                    )}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
      </BottomSheet>

      {/* Cart & Checkout Bottom Sheet (Phone) / Side Drawer (Desktop) */}
      <BottomSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        desktopVariant="drawer"
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={t.cartTitle}
      >
        <div
          data-sheet-drag-handle="true"
          className="px-4 py-2.5 sm:px-5 sm:py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing sm:cursor-default"
        >
          <div className="min-w-0">
            <h2 className="text-[15px] sm:text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
              {isOnlineMode ? 'Your Delivery Order' : t.cartTitle}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#646873] dark:text-[#9499A6] truncate">
              {isOnlineMode ? (
                <>
                  Online Order ·{' '}
                  <span className="font-mono font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {onlineLink?.code || 'ONLINE'}
                  </span>
                </>
              ) : (
                <>
                  {t.tableLabel}:{' '}
                  <span className="font-mono font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {selectedTable || 'COUNTER'}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setCartOpen(false)}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:opacity-80 text-[#4A4E59] dark:text-[#C8CCD6] flex items-center justify-center cursor-pointer transition-opacity shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePlaceOrder} className="flex-1 flex flex-col overflow-hidden min-h-0">
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-4 space-y-3.5 min-h-0">
            {cart.length === 0 ? (
              <p className="text-sm text-[#646873] dark:text-[#9499A6] text-center py-10">
                {t.cartEmpty}
              </p>
            ) : (
              <>
                <ul className="divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
                  {cart.map((entry, idx) => (
                    <li key={`${entry.item.id}-${idx}`} className="py-2.5 first:pt-0">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] leading-[1.7]">
                            {entry.item.name}
                          </p>
                          {entry.note && (
                            <p className="text-xs text-[#646873] dark:text-[#9499A6] mt-0.5 whitespace-pre-wrap break-words">
                              {entry.note}
                            </p>
                          )}
                          <div className="flex flex-wrap items-baseline gap-1.5 mt-0.5">
                            <span className="font-mono text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] tabular-nums">
                              {formatCurrency(
                                getEffectiveItemPrice(entry.item) * entry.quantity,
                                restaurant.currency
                              )}
                            </span>
                            {hasValidPromoPrice(entry.item.price, entry.item.promoPrice) && (
                              <span className="font-mono text-[11px] line-through text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                                {formatCurrency(
                                  entry.item.price * entry.quantity,
                                  restaurant.currency
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="inline-flex items-center bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl p-0.5 shrink-0">
                          <button
                            type="button"
                            aria-label="Decrease"
                            onClick={() => updateCartEntryQty(idx, -1)}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shadow-xs cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 sm:w-7 text-center font-mono text-xs font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase"
                            onClick={() => updateCartEntryQty(idx, 1)}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2.5">
                  {!isOnlineMode && fromOwnerApp && tables.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                        {t.selectTable}
                      </label>
                      <CustomSelect
                        ariaLabel={t.selectTable}
                        value={selectedTable}
                        onChange={setSelectedTable}
                        wrapperClassName="w-full"
                        triggerClassName="w-full min-h-[44px] px-3.5 py-1.5 bg-[#F5F4F0] dark:bg-[#1B1F29] text-base sm:text-sm"
                        showSublabelInTrigger
                        options={[
                          ...(selectedTable && !tables.some((tbl) => tbl.code === selectedTable)
                            ? [{ value: selectedTable, label: selectedTable }]
                            : []),
                          ...tables.map((tbl) => ({
                            value: tbl.code,
                            label: tbl.code,
                            sublabel:
                              tbl.label &&
                              tbl.label.trim().toLowerCase() !== tbl.code.trim().toLowerCase()
                                ? tbl.label
                                : tbl.zone || undefined,
                          })),
                        ]}
                      />
                    </div>
                  )}

                  {isOnlineMode && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>Delivery Details</span>
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                            Customer Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.GUEST_LABEL_MAX}
                            value={guestName}
                            onChange={(e) => {
                              setGuestName(e.target.value);
                              if (submitError) setSubmitError(null);
                            }}
                            placeholder="Your full name"
                            className="w-full min-h-[42px] px-3 text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                            Phone Number <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Phone className="w-3.5 h-3.5 text-[#7C808B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="tel"
                              required
                              inputMode="tel"
                              maxLength={BLUEPRINT_LIMITS.DELIVERY_PHONE_MAX}
                              value={deliveryPhone}
                              onChange={(e) => {
                                setDeliveryPhone(e.target.value);
                                if (submitError) setSubmitError(null);
                              }}
                              placeholder="09xxxxxxxxx"
                              className="w-full min-h-[42px] pl-8.5 pr-3 text-base sm:text-sm font-mono bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                          Address <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                          ref={deliveryAddressTextareaRef}
                          rows={2}
                          required
                          enterKeyHint="enter"
                          maxLength={BLUEPRINT_LIMITS.ORDER_NOTE_MAX}
                          value={deliveryAddress}
                          onChange={(e) => {
                            setDeliveryAddress(e.target.value);
                            if (submitError) setSubmitError(null);
                          }}
                          placeholder="Street, building, township or paste Google Maps link"
                          className="w-full min-h-[64px] max-h-[144px] px-3 py-2 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 resize-none"
                        />
                        {parsedDeliveryAddress?.mapsUrl ? (
                          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-400">
                            <span className="inline-flex items-center gap-1 font-semibold truncate">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Google Maps link detected</span>
                            </span>
                            <a
                              href={parsedDeliveryAddress.mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold underline shrink-0"
                            >
                              Open Map
                            </a>
                          </div>
                        ) : (
                          <p className="mt-1 text-[11px] text-[#7C808B] dark:text-[#7A808E]">
                            Type your address or paste a Google Maps location link.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {!isOnlineMode && (
                    <div>
                      <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                        {t.guestNameLabel}
                      </label>
                      <textarea
                        ref={guestNameTextareaRef}
                        rows={1}
                        enterKeyHint="enter"
                        maxLength={BLUEPRINT_LIMITS.GUEST_LABEL_MAX}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder={t.guestNamePlaceholder}
                        className="w-full min-h-[48px] max-h-[144px] px-3 py-2 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 resize-none transition-[border-color] duration-150"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                      {isOnlineMode ? 'Delivery Note (Optional)' : t.orderNoteLabel}
                    </label>
                    <textarea
                      ref={orderNoteTextareaRef}
                      rows={1}
                      enterKeyHint="enter"
                      maxLength={isOnlineMode ? BLUEPRINT_LIMITS.DELIVERY_NOTE_MAX : BLUEPRINT_LIMITS.ORDER_NOTE_MAX}
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder={
                        isOnlineMode
                          ? 'Landmark, floor, call on arrival, or kitchen note...'
                          : t.orderNotePlaceholder
                      }
                      className="w-full min-h-[48px] max-h-[144px] px-3 py-2 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 resize-none transition-[border-color] duration-150"
                    />
                  </div>
                </div>

                {submitError && (
                  <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-2.5">
                    {submitError}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="px-4 py-2.5 pb-safe sm:px-5 sm:py-3.5 border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] space-y-2 shrink-0">
            {cartSavings > 0 && (
              <div className="flex items-center justify-between gap-2 text-[11px] leading-none">
                <span className="text-[#646873] dark:text-[#9499A6] font-mono tabular-nums truncate">
                  Subtotal {formatCurrency(cartOriginalSubtotal, restaurant.currency)}
                </span>
                <span className="text-rose-600 dark:text-rose-400 font-mono font-semibold tabular-nums shrink-0">
                  Save -{formatCurrency(cartSavings, restaurant.currency)}
                </span>
              </div>
            )}
            <div className="flex items-center gap-3">
              <div className="min-w-0 shrink-0">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-[#646873] dark:text-[#9499A6] leading-tight">
                  {t.totalLabel}
                </span>
                <span className="font-mono text-base sm:text-lg font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE] leading-tight whitespace-nowrap">
                  {formatCurrency(cartSubtotal, restaurant.currency)}
                </span>
              </div>
              <button
                type="submit"
                disabled={cart.length === 0 || submitting}
                className="flex-1 min-h-[44px] sm:min-h-[48px] py-2.5 px-4 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
              >
                {submitting ? t.placingOrder : t.placeOrderBtn}
              </button>
            </div>
            <p className="text-[10px] text-[#7C808B] dark:text-[#7A808E] text-center leading-tight truncate">
              <button
                type="button"
                onClick={() => setGuestLegalDoc('terms')}
                className="underline decoration-[#C9C6BC] dark:decoration-white/25 hover:text-[#141720] dark:hover:text-[#F5F3EE] cursor-pointer"
              >
                {POLICY_BUNDLES.en.guestOrderNotice.termsLink}
              </button>{' '}
              ·{' '}
              <button
                type="button"
                onClick={() => setGuestLegalDoc('privacy')}
                className="underline decoration-[#C9C6BC] dark:decoration-white/25 hover:text-[#141720] dark:hover:text-[#F5F3EE] cursor-pointer"
              >
                {POLICY_BUNDLES.en.guestOrderNotice.privacyLink}
              </button>{' '}
              apply to orders
            </p>
          </div>
        </form>
      </BottomSheet>

      {/* Live Order Receipt & 5-Step Kitchen/Payment Status Bottom Sheet */}
      <BottomSheet
        open={Boolean(receiptOpen && receiptOrder)}
        onClose={() => setReceiptOpen(false)}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={t.orderConfirmedTitle}
      >
        {receiptOrder && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="p-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {t.orderConfirmedTitle}
                  </h2>
                  <p className="text-xs text-[#646873] dark:text-[#9499A6] font-mono">
                    {receiptOrder.orderNumber} · {t.tableLabel} {receiptOrder.tableCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setReceiptOpen(false)}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:opacity-80 text-[#4A4E59] dark:text-[#C8CCD6] flex items-center justify-center cursor-pointer transition-opacity"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-5">
              {receiptOrder.status === 'cancelled' ? (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-sm font-semibold text-rose-700 dark:text-rose-300">
                  {getStatusLabel('cancelled')}
                </div>
              ) : (
                (() => {
                  const isDelivery = isOnlineMode || isOnlineDeliveryOrder(receiptOrder);
                  const shopPhone = (restaurant.phone || '').trim();
                  const riderPhone = (receiptOrder.riderPhone || '').trim();
                  const accent = getStatusAccent(receiptOrder.status);
                  return (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#4A4E59] dark:text-[#C8CCD6]">
                        <span className={`inline-flex items-center gap-1.5 font-bold ${accent.text}`}>
                          {receiptOrder.status === 'preparing' ? (
                            <ChefHat className="w-4 h-4" />
                          ) : receiptOrder.status === 'served' && isDelivery ? (
                            <Bike className="w-4 h-4" />
                          ) : receiptOrder.status === 'paid' || receiptOrder.status === 'served' ? (
                            <Banknote className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                          <span>{getOrderStatusDisplayLabel(receiptOrder.status, isDelivery)}</span>
                        </span>
                        <span className="font-mono text-[#7C808B] dark:text-[#7A808E]">
                          {STATUS_STEPS.indexOf(receiptOrder.status) + 1} / {STATUS_STEPS.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {STATUS_STEPS.map((step, idx) => {
                          const activeIdx = STATUS_STEPS.indexOf(receiptOrder.status);
                          const completed = idx <= activeIdx;
                          return (
                            <div key={step} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  completed ? accent.bar : 'bg-[#ECEAE3] dark:bg-[#1B1F29]'
                                }`}
                              />
                              <p
                                className={`text-[10px] leading-[1.7] truncate text-center ${
                                  completed
                                    ? 'text-[#141720] dark:text-[#F5F3EE] font-semibold'
                                    : 'text-[#7C808B] dark:text-[#7A808E]'
                                }`}
                              >
                                {getCompactStepLabel(step, isDelivery)}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-xs text-[#646873] dark:text-[#9499A6]">
                        {isDelivery
                          ? 'Your order status updates live here from preparation to delivery.'
                          : t.orderLiveNote}
                      </p>
                      {isDelivery && (riderPhone || shopPhone) && (
                        <div className={`grid gap-2 ${riderPhone && shopPhone ? 'grid-cols-2' : 'grid-cols-1'}`}>
                          {riderPhone && (
                            <a
                              href={`tel:${riderPhone}`}
                              className="min-h-[40px] px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5 shrink-0" />
                              <span>Call Rider</span>
                            </a>
                          )}
                          {shopPhone && (
                            <a
                              href={`tel:${shopPhone}`}
                              className="min-h-[40px] px-3 py-2 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>Call Shop</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()
              )}

              <div className="border-t border-[#EFECE6] dark:border-white/[0.06] pt-4">
                <ul className="space-y-2 text-sm">
                  {receiptOrder.items.map((item, idx) => {
                    const hasItemPromo =
                      typeof item.originalPrice === 'number' &&
                      item.originalPrice > item.price;
                    return (
                      <li
                        key={`${item.itemId}-${idx}`}
                        className="flex items-start justify-between gap-3"
                      >
                        <div>
                          <span className="font-mono text-xs font-semibold text-[#646873] dark:text-[#9499A6] mr-2">
                            {item.quantity}×
                          </span>
                          <span className="text-[#141720] dark:text-[#F5F3EE] font-medium">
                            {item.name}
                          </span>
                          {item.note && (
                            <p className="text-xs text-[#646873] dark:text-[#9499A6] ml-6 whitespace-pre-wrap break-words">
                              {item.note}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-xs tabular-nums text-[#4A4E59] dark:text-[#C8CCD6]">
                            {formatCurrency(item.price * item.quantity, receiptOrder.currency)}
                          </span>
                          {hasItemPromo && item.originalPrice !== undefined && (
                            <span className="block font-mono text-[10px] line-through text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                              {formatCurrency(
                                item.originalPrice * item.quantity,
                                receiptOrder.currency
                              )}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {(() => {
                  const { originalSubtotal, discountTotal, hasDiscount } =
                    getOrderDiscountSummary(receiptOrder);
                  return (
                    <div className="mt-4 pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-1.5">
                      {hasDiscount && (
                        <>
                          <div className="flex items-center justify-between text-xs text-[#646873] dark:text-[#9499A6]">
                            <span>Subtotal</span>
                            <span className="font-mono tabular-nums">
                              {formatCurrency(originalSubtotal, receiptOrder.currency)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs font-semibold text-rose-600 dark:text-rose-400">
                            <span>Promo Discount</span>
                            <span className="font-mono tabular-nums">
                              -{formatCurrency(discountTotal, receiptOrder.currency)}
                            </span>
                          </div>
                        </>
                      )}
                      <div className="flex items-center justify-between font-bold text-sm text-[#141720] dark:text-[#F5F3EE]">
                        <span>{t.totalLabel}</span>
                        <span className="font-mono tabular-nums">
                          {formatCurrency(receiptOrder.totalAmount, receiptOrder.currency)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setReceiptOpen(false)}
                  className="w-full min-h-[46px] py-3 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] hover:opacity-90 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                >
                  {t.close}
                </button>
                {canGoBackToOwner ? (
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptOpen(false);
                      onReturnToDashboard?.('orders');
                    }}
                    className="w-full min-h-[46px] py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                  >
                    View Orders
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptOpen(false);
                      setCustomerTab('orders');
                    }}
                    className="w-full min-h-[46px] py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
                  >
                    Track Orders
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </BottomSheet>

      {/* Table Service Call Bottom Sheet */}
      <BottomSheet
        open={serviceSheetOpen}
        onClose={() => setServiceSheetOpen(false)}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={t.serviceSheetTitle}
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div>
            <h2 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
              {t.serviceSheetTitle}
            </h2>
            <p className="text-xs text-[#646873] dark:text-[#9499A6] mt-0.5">
              {t.tableLabel}:{' '}
              <span className="font-mono font-bold text-[#141720] dark:text-[#F5F3EE]">
                {selectedTable || 'COUNTER'}
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setServiceSheetOpen(false)}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:opacity-80 text-[#4A4E59] dark:text-[#C8CCD6] flex items-center justify-center cursor-pointer transition-opacity"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSendServiceCall} className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-4">
          <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
            {t.serviceSheetSubtitle}
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { type: 'call_staff' as const, icon: Bell },
                { type: 'request_bill' as const, icon: Banknote },
                { type: 'water_tissue' as const, icon: Droplets },
                { type: 'clean_table' as const, icon: Sparkles },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = selectedServiceType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setSelectedServiceType(opt.type)}
                  className={`p-3 rounded-xl border text-left flex flex-col gap-2 transition-all active:scale-[0.98] cursor-pointer ${
                    active
                      ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] border-[#141720] dark:border-amber-400 shadow-xs'
                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-amber-400 dark:text-[#0B0D11]' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  />
                  <span className="text-xs font-semibold leading-snug">
                    {getServiceTypeLabel(opt.type)}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSelectedServiceType('custom')}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all active:scale-[0.99] cursor-pointer ${
              selectedServiceType === 'custom'
                ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] border-[#141720] dark:border-amber-400 shadow-xs'
                : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40'
            }`}
          >
            <MessageSquare
              className={`w-4 h-4 shrink-0 ${
                selectedServiceType === 'custom'
                  ? 'text-amber-400 dark:text-[#0B0D11]'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            />
            <span className="text-xs font-semibold">
              {getServiceTypeLabel('custom')}
            </span>
          </button>

          <div>
            <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
              {t.serviceNoteLabel}
            </label>
            <textarea
              ref={serviceNoteTextareaRef}
              rows={1}
              enterKeyHint="enter"
              maxLength={BLUEPRINT_LIMITS.SERVICE_NOTE_MAX}
              value={serviceNote}
              onChange={(e) => setServiceNote(e.target.value)}
              placeholder={t.serviceNotePlaceholder}
              className="w-full min-h-[48px] max-h-[164px] px-3.5 py-2.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 resize-none transition-[border-color] duration-150"
            />
          </div>

          {serviceCooldownSeconds > 0 && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              {`Your request is already active. Please wait ${serviceCooldownSeconds}s before sending another call.`}
            </div>
          )}

          {serviceError && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
              {serviceError}
            </p>
          )}

          <button
            type="submit"
            disabled={sendingService || serviceCooldownSeconds > 0}
            className="w-full min-h-[48px] py-3 px-4 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span>{sendingService ? t.sendingService : t.sendServiceBtn}</span>
          </button>
        </form>
      </BottomSheet>

      {/* Read-Only Guest Terms & Privacy Notice BottomSheet */}
      <BottomSheet
        open={guestLegalDoc !== null}
        onClose={() => setGuestLegalDoc(null)}
        maxWidthClass="sm:max-w-lg"
        handleStyle="bar"
        ariaLabel={POLICY_BUNDLES[guestLegalLang].guestOrderNotice.sheetTitle}
      >
        {guestLegalDoc && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.08] flex items-start justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 truncate">
                  {POLICY_BUNDLES[guestLegalLang].guestOrderNotice.sheetSubtitle}
                </p>
                <h2 className="font-display text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] mt-1 leading-[1.7]">
                  {POLICY_BUNDLES[guestLegalLang].documents[guestLegalDoc].title}
                </h2>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setGuestLegalDoc(null)}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:opacity-80 text-[#4A4E59] dark:text-[#C8CCD6] flex items-center justify-center cursor-pointer shrink-0 transition-opacity"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-2.5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11]/60 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-1.5">
                {(['terms', 'privacy'] as const).map((docKey) => (
                  <button
                    key={docKey}
                    type="button"
                    onClick={() => setGuestLegalDoc(docKey)}
                    className={`min-h-[32px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      guestLegalDoc === docKey
                        ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.1] shadow-xs'
                        : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {docKey === 'terms'
                      ? POLICY_BUNDLES[guestLegalLang].guestOrderNotice.termsLink
                      : POLICY_BUNDLES[guestLegalLang].guestOrderNotice.privacyLink}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg p-0.5 shrink-0">
                {LANDING_LANGUAGES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setGuestLegalLang(item.code)}
                    className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors cursor-pointer uppercase ${
                      guestLegalLang === item.code
                        ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                        : 'text-[#646873] dark:text-[#9499A6]'
                    }`}
                  >
                    {item.code}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 overflow-y-auto overscroll-contain space-y-4 flex-1">
              {POLICY_BUNDLES[guestLegalLang].documents[guestLegalDoc].clauses.map((clause) => (
                <div key={clause.heading} className="space-y-1">
                  <h3 className="font-display text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {clause.heading}
                  </h3>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.8]">
                    {clause.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.08] bg-[#F5F4F0] dark:bg-[#0B0D11] flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setGuestLegalDoc(null)}
                className="min-h-[42px] px-5 py-2 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
              >
                {POLICY_BUNDLES[guestLegalLang].guestOrderNotice.closeLabel}
              </button>
            </div>
          </>
        )}
      </BottomSheet>
    </div>
  );
}
