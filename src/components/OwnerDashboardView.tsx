import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  LayoutGrid,
  LogOut,
  Plus,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  type DiningTable,
  type Lang,
  type MenuItem,
  type Order,
  type Restaurant,
  type ServiceRequest,
  type ThemeMode,
} from '../types';
import { copy, getServiceTypeLabel } from '../i18n';
import {
  fetchOwnerMenuItems,
  fetchOwnerRestaurants,
  fetchOwnerTables,
  isServiceCallOrder,
  orderToServiceRequest,
  subscribeToOwnerOrders,
  updateServiceRequestStatus,
} from '../services/firestoreService';
import {
  getAlertSoundEnabled,
  playNewOrderChime,
  playServiceCallChime,
  setAlertSoundEnabled,
  unlockAlertAudio,
} from '../utils/alertSound';
import { CreateShopForm, OwnerSignInScreen } from './OwnerAuthAndOnboarding';
import { OwnerOrdersPanel } from './OwnerOrdersPanel';
import { OwnerMenuPanel } from './OwnerMenuPanel';
import { OwnerTablesQrPanel } from './OwnerTablesQrPanel';
import { OwnerSettingsPanel } from './OwnerSettingsPanel';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSelector } from './ThemeSelector';

export type DashboardTab = 'orders' | 'menu' | 'tables' | 'settings';

interface OwnerDashboardViewProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  lang: Lang;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  initialTab?: DashboardTab;
  tabSyncSeq?: number;
  onToggleLang: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onPreviewCustomerMenu: (
    restaurantId: string,
    tableCode?: string,
    returnTab?: DashboardTab
  ) => void;
}

export function OwnerDashboardView({
  user,
  authReady,
  signingIn,
  authError,
  lang,
  themeMode,
  onChangeTheme,
  initialTab,
  tabSyncSeq,
  onToggleLang,
  onSignIn,
  onSignOut,
  onPreviewCustomerMenu,
}: OwnerDashboardViewProps) {
  const t = copy[lang];
  const uid = user?.uid ?? null;

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loadingShops, setLoadingShops] = useState(false);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [creatingNewShop, setCreatingNewShop] = useState(false);

  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab || 'orders');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, tabSyncSeq]);

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [updatingCallId, setUpdatingCallId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getAlertSoundEnabled());
  const [freshOrderAlert, setFreshOrderAlert] = useState<Order | null>(null);
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const initializedShopRef = useRef<string | null>(null);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const seenCallIdsRef = useRef<Set<string>>(new Set());
  const shopSubdataCacheRef = useRef<Map<string, { menuItems: MenuItem[]; tables: DiningTable[] }>>(
    new Map()
  );

  const activeShop = restaurants.find((r) => r.id === selectedShopId) || restaurants[0] || null;
  const activeShopId = activeShop?.id ?? null;

  const loadShops = useCallback(async () => {
    if (!uid) return;
    setLoadingShops(true);
    try {
      const list = await fetchOwnerRestaurants(uid);
      setRestaurants(list);
      if (list.length > 0) {
        setSelectedShopId((prev) => prev || list[0].id);
      }
    } catch (err) {
      console.error('Failed to load owner restaurants:', err);
    } finally {
      setLoadingShops(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!authReady || !uid) {
      setRestaurants([]);
      return;
    }
    void loadShops();
  }, [authReady, uid, loadShops]);

  const loadShopSubdata = useCallback(async () => {
    if (!uid || !activeShopId) return;
    try {
      const [itemsData, tablesData] = await Promise.all([
        fetchOwnerMenuItems(activeShopId, uid),
        fetchOwnerTables(activeShopId, uid),
      ]);
      shopSubdataCacheRef.current.set(activeShopId, {
        menuItems: itemsData,
        tables: tablesData,
      });
      setMenuItems(itemsData);
      setTables(tablesData);
    } catch (err) {
      console.error('Failed to load shop subdata:', err);
    }
  }, [uid, activeShopId]);

  useEffect(() => {
    if (!authReady || !uid || !activeShopId) return;
    const cached = shopSubdataCacheRef.current.get(activeShopId);
    if (cached) {
      setMenuItems(cached.menuItems);
      setTables(cached.tables);
    }
    void loadShopSubdata();
  }, [authReady, uid, activeShopId, loadShopSubdata]);

  // Unlock Web Audio cleanly on first user interaction
  useEffect(() => {
    const handleUnlock = () => unlockAlertAudio();
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Real-time orders & table service calls listener strictly gated on authReady && uid && activeShopId
  useEffect(() => {
    if (!authReady || !uid || !activeShopId) {
      setOrders([]);
      setFreshOrderAlert(null);
      initializedShopRef.current = null;
      seenOrderIdsRef.current.clear();
      seenCallIdsRef.current.clear();
      return;
    }
    const shopId = activeShopId;
    const unsubscribe = subscribeToOwnerOrders(shopId, (liveOrders) => {
      setOrders(liveOrders);

      const foodOnly = liveOrders.filter((o) => !isServiceCallOrder(o));
      const serviceOnly = liveOrders.filter(isServiceCallOrder);

      if (initializedShopRef.current !== shopId) {
        initializedShopRef.current = shopId;
        seenOrderIdsRef.current = new Set(foodOnly.map((o) => o.id));
        seenCallIdsRef.current = new Set(serviceOnly.map((c) => c.id));
        setFreshOrderAlert(null);
        return;
      }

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

      if (newlyArrivedPendingOrders.length > 0) {
        setFreshOrderAlert(newlyArrivedPendingOrders[0]);
        if (soundEnabledRef.current) {
          playNewOrderChime();
        }
      }

      if (newlyArrivedPendingCalls.length > 0 && soundEnabledRef.current) {
        if (newlyArrivedPendingOrders.length > 0) {
          window.setTimeout(() => playServiceCallChime(), 350);
        } else {
          playServiceCallChime();
        }
      }
    });
    return unsubscribe;
  }, [authReady, uid, activeShopId]);

  const foodOrders = useMemo(
    () => orders.filter((o) => !isServiceCallOrder(o)),
    [orders]
  );

  const serviceRequests = useMemo(
    () => orders.filter(isServiceCallOrder).map(orderToServiceRequest),
    [orders]
  );

  const activeServiceRequests = useMemo(
    () => serviceRequests.filter((r) => r.status !== 'completed'),
    [serviceRequests]
  );

  // Refresh relative timestamps for active service calls every 30s
  useEffect(() => {
    if (activeServiceRequests.length === 0) return;
    setRelativeNow(Date.now());
    const timer = window.setInterval(() => {
      setRelativeNow(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [activeServiceRequests.length]);

  // Auto-clear fresh order banner once it is no longer pending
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
    if (next) {
      unlockAlertAudio();
      playServiceCallChime();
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
      return lang === 'my' ? 'ယခုလေးတင်' : 'Just now';
    }
    const diffSec = Math.max(0, Math.floor((relativeNow - call.createdAt.toMillis()) / 1000));
    if (diffSec < 45) return lang === 'my' ? 'ယခုလေးတင်' : 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return lang === 'my' ? `${diffMin} မိနစ်` : `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    return lang === 'my' ? `${diffHr} နာရီ` : `${diffHr}h ago`;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] dark:bg-zinc-950 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-500 dark:text-zinc-400">
          <div className="w-4 h-4 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-950 dark:border-t-zinc-100 animate-spin" />
          <span>{lang === 'my' ? 'ဖွင့်နေသည်...' : 'Loading...'}</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <OwnerSignInScreen
        lang={lang}
        themeMode={themeMode}
        onChangeTheme={onChangeTheme}
        signingIn={signingIn}
        authError={authError}
        onSignIn={onSignIn}
        onToggleLang={onToggleLang}
      />
    );
  }

  if (loadingShops && restaurants.length === 0) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] dark:bg-zinc-950 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-500 dark:text-zinc-400">
          <div className="w-4 h-4 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-950 dark:border-t-zinc-100 animate-spin" />
          <span>
            {lang === 'my' ? 'ဆိုင်အချက်အလက်များ ဖတ်ယူနေသည်...' : 'Loading your workspace...'}
          </span>
        </div>
      </div>
    );
  }

  if (restaurants.length === 0 || creatingNewShop) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] dark:bg-zinc-950 flex flex-col">
        <main className="flex-1 p-5 sm:p-10">
          <div className="max-w-xl mx-auto mb-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img src="/icon.svg?v=3" alt={t.brand} className="w-7 h-7 rounded-lg" />
              <span className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                {t.brand}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <ThemeSelector
                themeMode={themeMode}
                onChangeTheme={onChangeTheme}
                lang={lang}
                variant="compact"
              />
              <button
                type="button"
                onClick={onToggleLang}
                className="px-2.5 py-1.5 font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-lg cursor-pointer transition-colors"
              >
                {lang === 'my' ? 'EN' : 'မြန်မာ'}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="px-2.5 py-1.5 font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
              >
                {t.signOut}
              </button>
            </div>
          </div>
          <CreateShopForm
            lang={lang}
            ownerId={user.uid}
            onCancel={restaurants.length > 0 ? () => setCreatingNewShop(false) : undefined}
            onCreated={async (created) => {
              setCreatingNewShop(false);
              await loadShops();
              setSelectedShopId(created.id);
            }}
          />
        </main>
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
    icon: typeof ClipboardList;
    count?: number;
    urgentCount?: number;
  }> = [
    {
      id: 'orders',
      label: t.tabOrders,
      icon: ClipboardList,
      count: activeOrdersCount,
      urgentCount: pendingOrdersCount,
    },
    { id: 'tables', label: t.tabTables, icon: LayoutGrid, count: tables.length },
    { id: 'menu', label: t.tabMenu, icon: UtensilsCrossed, count: menuItems.length },
    { id: 'settings', label: t.tabSettings, icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 flex">
      {/* Desktop Sidebar (256px) — Crisp POS Studio */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white dark:bg-zinc-900 border-r border-zinc-200/80 dark:border-zinc-800 shrink-0 sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg?v=3" alt={t.brand} className="w-7 h-7 rounded-lg" />
            <span className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">
              {t.brand}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="px-2 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/70 dark:hover:bg-zinc-700 rounded-md cursor-pointer transition-colors"
          >
            {lang === 'my' ? 'EN' : 'မြန်မာ'}
          </button>
        </div>

        <div className="p-4 border-b border-zinc-100 dark:border-zinc-800 space-y-2">
          <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            {lang === 'my' ? 'လက်ရှိဆိုင်' : 'Active Restaurant'}
          </label>
          <select
            value={activeShop?.id || ''}
            onChange={(e) => setSelectedShopId(e.target.value)}
            className="w-full px-3 py-2 text-sm font-semibold text-zinc-950 dark:text-zinc-50 bg-[#F4F5F7] dark:bg-zinc-800/80 border border-zinc-200/90 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300 transition-colors"
          >
            {restaurants.map((shop) => (
              <option key={shop.id} value={shop.id} className="bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50">
                {shop.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCreatingNewShop(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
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
                    ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {hasUrgent ? (
                  <span
                    className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                      active
                        ? 'bg-amber-400 text-zinc-950'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {item.urgentCount}
                  </span>
                ) : typeof item.count === 'number' && item.count > 0 ? (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active
                        ? 'text-white/75 dark:text-zinc-950/75'
                        : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1">
            <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              {lang === 'my' ? 'အပြင်အဆင်' : 'Theme'}
            </span>
            <ThemeSelector
              themeMode={themeMode}
              onChangeTheme={onChangeTheme}
              lang={lang}
              variant="compact"
            />
          </div>
          <button
            type="button"
            onClick={handleToggleSound}
            className={`w-full min-h-[38px] inline-flex items-center justify-between px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-700 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? t.soundOn : t.soundOff}</span>
            </span>
            <span className="text-[10px] font-mono uppercase opacity-75">
              {soundEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
          {activeShop && (
            <button
              type="button"
              onClick={() => onPreviewCustomerMenu(activeShop.id, tables[0]?.code, activeTab)}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700/80 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.previewCustomerMenu}</span>
            </button>
          )}
          <PWAInstallButton lang={lang} variant="sidebar" showFallbackGuide />
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate">{user.displayName}</p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              aria-label={t.signOut}
              onClick={onSignOut}
              className="p-2 text-zinc-400 dark:text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg shrink-0 cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Header Bar: Logo + App Name (Left) & Active Shop Name (Right) */}
        <header className="sticky top-0 z-20 shrink-0 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800 shadow-[0_1px_3px_rgba(9,9,11,0.04)] dark:shadow-none px-4 sm:px-8 pt-safe">
          <div className="max-w-[1200px] h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              <img
                src="/icon.svg?v=3"
                alt={t.brand}
                className="w-8 h-8 rounded-lg shrink-0 shadow-xs"
              />
              <span className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap">
                {t.brand}
              </span>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              {activeShop && (
                <p className="text-xs sm:text-[13px] font-semibold text-zinc-700 dark:text-zinc-300 truncate max-w-[115px] sm:max-w-[240px] text-right">
                  {activeShop.name}
                </p>
              )}
              <button
                type="button"
                aria-label={soundEnabled ? t.soundOn : t.soundOff}
                title={soundEnabled ? t.soundOn : t.soundOff}
                onClick={handleToggleSound}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/70'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-700'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <div className="lg:hidden shrink-0">
                <PWAInstallButton lang={lang} variant="compact" showFallbackGuide />
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pt-4 pb-28 sm:px-8 sm:pt-5 sm:pb-28 lg:pb-10 max-w-[1200px] w-full">
          {/* Persistent Live Alert Strip (Service Calls across all tabs + New Pending Orders) */}
          {activeShop &&
            (activeServiceRequests.length > 0 ||
              freshOrderAlert !== null ||
              (pendingOrdersCount > 0 && activeTab !== 'orders')) && (
              <section
                aria-label={t.liveAlertsTitle}
                className="mb-5 space-y-2.5"
              >
                {/* New Order Alert Banner (on non-orders tabs when pending > 0, or on orders tab when a brand new order arrives) */}
                {(freshOrderAlert !== null || (pendingOrdersCount > 0 && activeTab !== 'orders')) && (
                  <div className="bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 rounded-2xl p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_16px_rgba(9,9,11,0.14)] dark:shadow-none">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold truncate">
                          {freshOrderAlert
                            ? lang === 'my'
                              ? `အော်ဒါအသစ် ရောက်ရှိပါသည် · ${freshOrderAlert.orderNumber} (${freshOrderAlert.tableCode})`
                              : `New Order Arrived · ${freshOrderAlert.orderNumber} (${freshOrderAlert.tableCode})`
                            : lang === 'my'
                              ? `${t.newOrderAlert} (${pendingOrdersCount} ခု)`
                              : `${pendingOrdersCount} ${t.newOrderAlert}`}
                        </p>
                        <p className="text-[11px] text-white/75 dark:text-zinc-950/75 truncate">
                          {lang === 'my'
                            ? `လက်ခံစစ်ဆေးရန်ကျန်သော အော်ဒါ ${pendingOrdersCount} ခု ရှိနေပါသည်`
                            : `${pendingOrdersCount} pending order(s) waiting for confirmation`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      {activeTab !== 'orders' && (
                        <button
                          type="button"
                          onClick={() => {
                            setFreshOrderAlert(null);
                            setActiveTab('orders');
                          }}
                          className="min-h-[36px] px-3.5 py-1.5 text-xs font-bold bg-amber-400 hover:bg-amber-300 text-zinc-950 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {t.viewOrdersBtn}
                        </button>
                      )}
                      {freshOrderAlert && (
                        <button
                          type="button"
                          aria-label={t.close}
                          onClick={() => setFreshOrderAlert(null)}
                          className="w-8 h-8 rounded-lg bg-white/15 dark:bg-zinc-950/15 hover:bg-white/25 dark:hover:bg-zinc-950/25 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Active Table Service Calls */}
                {activeServiceRequests.length > 0 && (
                  <div className="bg-white dark:bg-zinc-900 border border-amber-300/90 dark:border-amber-800/80 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800 shadow-[0_2px_10px_rgba(245,158,11,0.08)] dark:shadow-none">
                    {activeServiceRequests.map((req) => {
                      const isAck = req.status === 'acknowledged';
                      const isBusy = updatingCallId === req.id;
                      return (
                        <div
                          key={req.id}
                          className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                isAck
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800'
                                  : 'bg-amber-500 text-white'
                              }`}
                            >
                              {isAck ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <Bell className="w-4 h-4" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 tabular-nums">
                                  {req.tableCode}
                                </span>
                                <span className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-zinc-50">
                                  {getServiceTypeLabel(req.serviceType, lang)}
                                </span>
                                <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                                  · {formatRelativeTime(req)}
                                </span>
                              </div>
                              {req.note && (
                                <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 break-words">
                                  {req.note}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            {req.status === 'pending' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateServiceCall(req.id, 'acknowledged')}
                                className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-950/80 border border-amber-200/80 dark:border-amber-800 rounded-xl transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                {t.onTheWayBtn}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateServiceCall(req.id, 'completed')}
                              className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white rounded-xl transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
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
              lang={lang}
            />
          )}

          {activeShop && activeTab === 'menu' && (
            <OwnerMenuPanel
              restaurant={activeShop}
              ownerId={user.uid}
              items={menuItems}
              lang={lang}
              onRefresh={loadShopSubdata}
            />
          )}

          {activeShop && activeTab === 'tables' && (
            <OwnerTablesQrPanel
              restaurant={activeShop}
              ownerId={user.uid}
              tables={tables}
              orders={foodOrders}
              lang={lang}
              onRefresh={loadShopSubdata}
              onTakeTableOrder={(tableCode) =>
                onPreviewCustomerMenu(activeShop.id, tableCode, 'tables')
              }
            />
          )}

          {activeShop && activeTab === 'settings' && (
            <OwnerSettingsPanel
              user={user}
              activeShop={activeShop}
              restaurants={restaurants}
              menuCount={menuItems.length}
              tableCount={tables.length}
              lang={lang}
              themeMode={themeMode}
              onChangeTheme={onChangeTheme}
              onSelectShop={(shopId) => setSelectedShopId(shopId)}
              onCreateNewShop={() => setCreatingNewShop(true)}
              onShopUpdated={loadShops}
              onPreviewMenu={() =>
                onPreviewCustomerMenu(activeShop.id, tables[0]?.code, 'settings')
              }
              onToggleLang={onToggleLang}
              onSignOut={onSignOut}
            />
          )}
        </main>

        {/* Crisp Frosted-Glass Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Owner navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[68px] pt-1.5 pb-safe bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border-t border-zinc-200/80 dark:border-zinc-800 shadow-[0_-4px_20px_rgba(9,9,11,0.04)] dark:shadow-none grid grid-cols-4"
        >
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
                className={`relative flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] transition-colors cursor-pointer ${
                  active
                    ? 'text-zinc-950 dark:text-zinc-50 font-semibold'
                    : 'text-zinc-400 dark:text-zinc-500 font-medium'
                }`}
              >
                <div
                  className={`relative px-4 py-1 rounded-full transition-all ${
                    active
                      ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'bg-transparent text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.25 : 1.9} />
                  {hasUrgent && (
                    <span className="absolute -top-1.5 -right-0.5 font-mono text-[10px] font-bold bg-amber-500 text-white ring-2 ring-white dark:ring-zinc-900 rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center tabular-nums">
                      {item.urgentCount}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full leading-[1.85]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
