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
  type MenuItem,
  type Order,
  type Restaurant,
  type ServiceRequest,
  type ThemeMode,
} from '../types';
import { getServiceTypeLabel, t } from '../i18n';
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
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  initialTab?: DashboardTab;
  tabSyncSeq?: number;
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
  themeMode,
  onChangeTheme,
  initialTab,
  tabSyncSeq,
  onSignIn,
  onSignOut,
  onPreviewCustomerMenu,
}: OwnerDashboardViewProps) {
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
      return 'Just now';
    }
    const diffSec = Math.max(0, Math.floor((relativeNow - call.createdAt.toMillis()) / 1000));
    if (diffSec < 45) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    return `${diffHr}h ago`;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#646873] dark:text-[#9499A6]">
          <div className="w-4 h-4 rounded-full border-2 border-[#D8D4CA] dark:border-white/15 border-t-amber-500 animate-spin" />
          <span>Loading...</span>
        </div>
      </div>
    );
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

  if (loadingShops && restaurants.length === 0) {
    return (
      <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#646873] dark:text-[#9499A6]">
          <div className="w-4 h-4 rounded-full border-2 border-[#D8D4CA] dark:border-white/15 border-t-amber-500 animate-spin" />
          <span>Loading your workspace...</span>
        </div>
      </div>
    );
  }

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
      label: 'Orders',
      icon: ClipboardList,
      count: activeOrdersCount,
      urgentCount: pendingOrdersCount,
    },
    { id: 'tables', label: 'Tables', icon: LayoutGrid, count: tables.length },
    { id: 'menu', label: 'Menu', icon: UtensilsCrossed, count: menuItems.length },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex">
      {/* Desktop Sidebar (260px) — Modern Bistro Slate */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white dark:bg-[#13161D] border-r border-[#E5E3DC] dark:border-white/[0.08] shrink-0 sticky top-0 h-screen">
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
            {restaurants.map((shop) => (
              <option key={shop.id} value={shop.id} className="bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE]">
                {shop.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCreatingNewShop(true)}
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
          <button
            type="button"
            onClick={handleToggleSound}
            className={`w-full min-h-[38px] inline-flex items-center justify-between px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/15'
                : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? t.soundOn : t.soundOff}</span>
            </span>
            <span className="text-[10px] font-mono uppercase opacity-80">
              {soundEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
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
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Frosted Header: Logo + Brand (Left) & Active Shop (Right) */}
        <header className="sticky top-0 z-20 shrink-0 bg-white/88 dark:bg-[#13161D]/88 backdrop-blur-xl border-b border-[#E5E3DC] dark:border-white/[0.08] px-3.5 sm:px-6 lg:px-8 pt-safe">
          <div className="max-w-[1200px] h-14 flex items-center justify-between gap-3">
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

            <div className="flex items-center min-w-0">
              {activeShop && (
                <p className="text-xs sm:text-[13px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] truncate max-w-[180px] sm:max-w-[280px] text-right">
                  {activeShop.name}
                </p>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col px-3.5 pt-3 pb-[calc(4.0625rem+max(0.5rem,env(safe-area-inset-bottom)))] sm:px-6 sm:pt-4 sm:pb-[calc(4.3125rem+max(0.5rem,env(safe-area-inset-bottom)))] lg:px-8 lg:pt-6 lg:pb-8 max-w-[1200px] w-full">
          {/* Persistent Live Alert Strip (New Orders + Active Service Calls) */}
          {activeShop &&
            (activeServiceRequests.length > 0 ||
              freshOrderAlert !== null ||
              (pendingOrdersCount > 0 && activeTab !== 'orders')) && (
              <section aria-label={t.liveAlertsTitle} className="mb-3 space-y-2.5">
                {(freshOrderAlert !== null || (pendingOrdersCount > 0 && activeTab !== 'orders')) && (
                  <div className="bg-[#141720] dark:bg-[#1B1F29] border border-transparent dark:border-amber-400/30 text-[#F5F3EE] rounded-2xl p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_6px_22px_rgba(20,23,32,0.14)] dark:shadow-none">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-500 text-[#0B0D11] flex items-center justify-center shrink-0 shadow-xs">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold truncate">
                          {freshOrderAlert
                            ? `New Order Arrived · ${freshOrderAlert.orderNumber} (${freshOrderAlert.tableCode})`
                            : `${pendingOrdersCount} ${t.newOrderAlert}`}
                        </p>
                        <p className="text-[11px] text-[#C8CCD6] truncate">
                          {`${pendingOrdersCount} pending order(s) waiting for confirmation`}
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
                          className="min-h-[36px] px-3.5 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {t.viewOrdersBtn}
                        </button>
                      )}
                      {freshOrderAlert && (
                        <button
                          type="button"
                          aria-label={t.close}
                          onClick={() => setFreshOrderAlert(null)}
                          className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {activeServiceRequests.length > 0 && (
                  <div className="bg-white dark:bg-[#13161D] border border-amber-500/45 dark:border-amber-400/35 rounded-2xl overflow-hidden divide-y divide-[#EFECE6] dark:divide-white/[0.06] shadow-[0_4px_16px_rgba(245,158,11,0.08)] dark:shadow-none">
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
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
                                  : 'bg-amber-500 text-[#0B0D11]'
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
                                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] tabular-nums">
                                  {req.tableCode}
                                </span>
                                <span className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                                  {getServiceTypeLabel(req.serviceType)}
                                </span>
                                <span className="text-[11px] font-mono text-[#7C808B] dark:text-[#9499A6] tabular-nums">
                                  · {formatRelativeTime(req)}
                                </span>
                              </div>
                              {req.note && (
                                <p className="text-xs text-[#646873] dark:text-[#C8CCD6] mt-0.5 break-words">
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
                                className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/25 rounded-xl transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                {t.onTheWayBtn}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateServiceCall(req.id, 'completed')}
                              className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#F5F3EE] dark:text-[#0B0D11] bg-[#141720] dark:bg-amber-400 hover:opacity-90 rounded-xl transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap"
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
            />
          )}

          {activeShop && activeTab === 'menu' && (
            <OwnerMenuPanel
              restaurant={activeShop}
              ownerId={user.uid}
              items={menuItems}
              onRefresh={loadShopSubdata}
            />
          )}

          {activeShop && activeTab === 'tables' && (
            <OwnerTablesQrPanel
              restaurant={activeShop}
              ownerId={user.uid}
              tables={tables}
              orders={foodOrders}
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
              themeMode={themeMode}
              onChangeTheme={onChangeTheme}
              onSelectShop={(shopId) => setSelectedShopId(shopId)}
              onCreateNewShop={() => setCreatingNewShop(true)}
              onShopUpdated={loadShops}
              onPreviewMenu={() =>
                onPreviewCustomerMenu(activeShop.id, tables[0]?.code, 'settings')
              }
              onSignOut={onSignOut}
            />
          )}
        </main>

        {/* Clean Compact Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Owner navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#13161D]/95 backdrop-blur-xl border-t border-[#E5E3DC] dark:border-white/[0.08] pb-safe"
        >
          <div className="min-h-[52px] grid grid-cols-4">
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
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 text-[11px] transition-colors cursor-pointer ${
                    active
                      ? 'text-amber-600 dark:text-amber-400 font-semibold'
                      : 'text-[#7C808B] dark:text-[#9499A6] font-medium hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                  }`}
                >
                  {active && (
                    <span className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                  )}
                  <div className="relative flex items-center justify-center w-7 h-6">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.25 : 1.85} />
                    {hasUrgent && (
                      <span className="absolute -top-1 -right-2 font-mono text-[9px] font-bold bg-amber-500 text-[#0B0D11] ring-2 ring-white dark:ring-[#13161D] rounded-full min-w-[16px] h-[16px] px-1 flex items-center justify-center tabular-nums">
                        {item.urgentCount}
                      </span>
                    )}
                  </div>
                  <span className="truncate max-w-full leading-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
