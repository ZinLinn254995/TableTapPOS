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
  isLinkOrderingEnabled,
  isOnlineDeliveryOrder,
  isOrderLinkExpired,
  isQrOrderingEnabled,
  MENU_DESIGNS,
  normalizeMenuDesignId,
  type CartEntry,
  type DiningTable,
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
  subscribeToCustomerHistory,
  subscribeToRestaurant,
  subscribeToRestaurantMenuDesign,
  subscribeToRestaurantOrderingChannels,
} from '../services/firestoreService';
import { FoodImage } from './FoodImage';
import { BottomSheet } from './BottomSheet';
import { CustomSelect } from './CustomSelect';
import { ThemeSelector } from './ThemeSelector';
import type { DashboardTab } from './OwnerDashboardView';
import { buildTableMenuUrl, copyTextToClipboard } from '../utils/menuLink';

interface CustomerMenuViewProps {
  restaurantId: string;
  initialTableCode?: string;
  onlineLinkId?: string;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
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
    allowLiveServiceCalls: boolean;
    hidePoweredByBadge: boolean;
    maxTablesPerShop: number;
    maxMenuItemsPerShop: number;
    isShopAllowedByPlan: boolean;
  }>({
    loaded: false,
    planKey: 'free',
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
  const [guestLegalDoc, setGuestLegalDoc] = useState<'terms' | 'privacy' | null>(null);
  const [guestLegalLang, setGuestLegalLang] = useState<LandingLang>(() => getInitialLandingLang());

  const isOwnerSession = Boolean(
    fromOwnerApp && currentUserUid && restaurant && restaurant.ownerId === currentUserUid
  );
  const isProPlanShop = planFeatures.planKey === 'pro';
  const appliedMenuDesign: MenuDesignId = isProPlanShop ? savedMenuDesign : 'classic';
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
      .then(({ plan, planKey, isShopAllowedByPlan }) => {
        if (active) {
          setPlanFeatures({
            loaded: true,
            planKey,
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

  async function handleApplyActiveDesign() {
    if (!isOwnerSession || !restaurant || !isProPlanShop || applyingDesign) return;
    const targetDesign = activeMenuDesign;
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
              onChangeTheme={onChangeTheme}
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
          const isUsingApplied = activeMenuDesign === appliedMenuDesign;
          return (
            <section
              aria-label="Live Menu Design Preview"
              className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-2.5 sm:px-3.5 sm:py-2.5 space-y-2 shadow-[0_2px_10px_rgba(20,23,32,0.04)] dark:shadow-none"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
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
                        {design.isPro && !isProPlanShop && (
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

                <div className="flex items-center gap-2 ml-auto shrink-0">
                  {isProPlanShop ? (
                    designSaveNotice === 'saved' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Applied</span>
                      </span>
                    ) : isUsingApplied ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        <Check className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={applyingDesign}
                        onClick={() => void handleApplyActiveDesign()}
                        className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-[11.5px] font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        {applyingDesign ? 'Saving...' : `Apply ${currentMeta.name}`}
                      </button>
                    )
                  ) : currentMeta.isPro ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenUpgrade?.(
                          `Upgrade to Pro Plan to apply the ${currentMeta.name} menu design for your customers.`
                        )
                      }
                      className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-[11.5px] font-bold transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                      <span>Upgrade to Apply</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] whitespace-nowrap">
                      Default · Active
                    </span>
                  )}
                </div>
              </div>

              {!isProPlanShop && currentMeta.isPro && (
                <p className="text-[11px] text-[#646873] dark:text-[#9499A6] leading-[1.6] px-0.5">
                  Live preview with your real menu — customers still see <span className="font-semibold text-[#141720] dark:text-[#F5F3EE]">Classic</span> until you upgrade to Pro.
                </p>
              )}
              {designSaveNotice === 'error' && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 px-0.5">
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
          const tableAndStaffBarContent = (
            <div className="px-4 py-3 sm:px-5 flex items-center justify-between gap-2.5 sm:gap-3 bg-white dark:bg-[#13161D]">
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
                    className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl border transition-all active:scale-[0.97] whitespace-nowrap cursor-pointer ${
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
                <div className="relative h-24 sm:h-32 w-full bg-[#141720] overflow-hidden">
                  <FoodImage
                    src={restaurant.coverImage || GENERATED_ASSETS.hero}
                    alt={restaurant.name}
                    fallbackTitle={restaurant.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11]/70 to-transparent" />
                  <span
                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10.5px] font-bold backdrop-blur-md inline-flex items-center gap-1.5 ${
                      isCurrentChannelEnabled
                        ? 'bg-[#0B0D11]/65 text-emerald-300'
                        : 'bg-[#0B0D11]/65 text-white/75'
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
                <div className="px-4 sm:px-5 pb-3 border-b border-[#EFECE6] dark:border-white/[0.06]">
                  <div className="flex items-end gap-3 -mt-7 relative z-10">
                    <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden border-[3px] border-white dark:border-[#13161D] bg-[#ECEAE3] dark:bg-[#1B1F29] shadow-md shrink-0">
                      <FoodImage
                        src={restaurant.coverImage || GENERATED_ASSETS.hero}
                        alt={restaurant.name}
                        fallbackTitle={restaurant.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 pb-0.5 flex-1">
                      <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate leading-[1.7]">
                        {restaurant.name}
                      </h1>
                      {(restaurant.cuisine || restaurant.city) && (
                        <p className="text-[11.5px] text-[#646873] dark:text-[#9499A6] truncate leading-[1.6]">
                          {restaurant.cuisine}
                          {restaurant.cuisine && restaurant.city ? ' · ' : ''}
                          {restaurant.city}
                        </p>
                      )}
                    </div>
                  </div>
                  {(restaurant.tagline || cleanShopPhone) && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      {restaurant.tagline && (
                        <p className="text-xs text-[#646873] dark:text-[#9499A6] line-clamp-1 leading-[1.7] flex-1 min-w-0">
                          {restaurant.tagline}
                        </p>
                      )}
                      {cleanShopPhone && (
                        <a
                          href={dialableShopPhone ? `tel:${dialableShopPhone}` : undefined}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 transition-colors shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="font-mono tabular-nums">{cleanShopPhone}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
                {tableAndStaffBarContent}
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
                                          <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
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
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchMenuPlaceholder}
                  className="w-full h-9 pl-9 pr-8 text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label={t.close}
                    onClick={() => setSearchQuery('')}
                    className="w-6 h-6 rounded-full bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {categories.length > 0 &&
                (activeMenuDesign === 'editorial' || activeMenuDesign === 'minimal' ? (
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
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.ITEM_NOTE_MAX}
                  value={dishNote}
                  onChange={(e) => setDishNote(e.target.value)}
                  placeholder={t.dishNotePlaceholder}
                  className="w-full min-h-[48px] px-3.5 py-1.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 transition-colors"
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
                            <p className="text-xs text-[#646873] dark:text-[#9499A6] mt-0.5">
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
                            <p className="text-xs text-[#646873] dark:text-[#9499A6] ml-6">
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
