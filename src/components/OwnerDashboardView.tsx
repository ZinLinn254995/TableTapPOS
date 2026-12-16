import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  ExternalLink,
  LayoutGrid,
  LogOut,
  Plus,
  Settings,
  UtensilsCrossed,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  type DiningTable,
  type Lang,
  type MenuItem,
  type Order,
  type Restaurant,
} from '../types';
import { copy } from '../i18n';
import {
  fetchOwnerMenuItems,
  fetchOwnerRestaurants,
  fetchOwnerTables,
  subscribeToOwnerOrders,
} from '../services/firestoreService';
import { CreateShopForm, OwnerSignInScreen } from './OwnerAuthAndOnboarding';
import { OwnerOrdersPanel } from './OwnerOrdersPanel';
import { OwnerMenuPanel } from './OwnerMenuPanel';
import { OwnerTablesQrPanel } from './OwnerTablesQrPanel';
import { OwnerSettingsPanel } from './OwnerSettingsPanel';
import { PWAInstallButton } from './PWAInstallButton';

export type DashboardTab = 'orders' | 'menu' | 'tables' | 'settings';

interface OwnerDashboardViewProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  lang: Lang;
  initialTab?: DashboardTab;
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
  initialTab,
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
  }, [initialTab]);

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const activeShop = restaurants.find((r) => r.id === selectedShopId) || restaurants[0] || null;

  const loadShops = useCallback(async () => {
    if (!uid) return;
    setLoadingShops(true);
    try {
      const list = await fetchOwnerRestaurants(uid);
      setRestaurants(list);
      if (list.length > 0) {
        setSelectedShopId((prev) => prev || list[0].id);
      }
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
    if (!uid || !activeShop) return;
    const [itemsData, tablesData] = await Promise.all([
      fetchOwnerMenuItems(activeShop.id, uid),
      fetchOwnerTables(activeShop.id, uid),
    ]);
    setMenuItems(itemsData);
    setTables(tablesData);
  }, [uid, activeShop]);

  useEffect(() => {
    if (!authReady || !uid || !activeShop) return;
    void loadShopSubdata();
  }, [authReady, uid, activeShop, loadShopSubdata]);

  // Real-time orders listener strictly gated on authReady && uid && activeShop
  useEffect(() => {
    if (!authReady || !uid || !activeShop) {
      setOrders([]);
      return;
    }
    const unsubscribe = subscribeToOwnerOrders(activeShop.id, (liveOrders) => {
      setOrders(liveOrders);
    });
    return unsubscribe;
  }, [authReady, uid, activeShop]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-500">
          <div className="w-4 h-4 rounded-full border-2 border-zinc-300 border-t-zinc-950 animate-spin" />
          <span>{lang === 'my' ? 'ဖွင့်နေသည်...' : 'Loading...'}</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <OwnerSignInScreen
        lang={lang}
        signingIn={signingIn}
        authError={authError}
        onSignIn={onSignIn}
        onToggleLang={onToggleLang}
      />
    );
  }

  if (loadingShops && restaurants.length === 0) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-500">
          <div className="w-4 h-4 rounded-full border-2 border-zinc-300 border-t-zinc-950 animate-spin" />
          <span>
            {lang === 'my' ? 'ဆိုင်အချက်အလက်များ ဖတ်ယူနေသည်...' : 'Loading your workspace...'}
          </span>
        </div>
      </div>
    );
  }

  if (restaurants.length === 0 || creatingNewShop) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] flex flex-col">
        <main className="flex-1 p-5 sm:p-10">
          <div className="max-w-xl mx-auto mb-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img src="/icon.svg?v=2" alt={t.brand} className="w-7 h-7 rounded-lg" />
              <span className="font-display text-lg font-bold tracking-tight text-zinc-950">
                {t.brand}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={onToggleLang}
                className="px-2.5 py-1.5 font-semibold text-zinc-600 hover:text-zinc-950 bg-white border border-zinc-200/80 rounded-lg cursor-pointer transition-colors"
              >
                {lang === 'my' ? 'EN' : 'မြန်မာ'}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="px-2.5 py-1.5 font-semibold text-zinc-700 hover:text-zinc-950 cursor-pointer"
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

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const activeOrdersCount = orders.filter(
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
    <div className="min-h-screen bg-[#F4F5F7] text-zinc-950 flex">
      {/* Desktop Sidebar (256px) — Crisp POS Studio */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-zinc-200/80 shrink-0 sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg?v=2" alt={t.brand} className="w-7 h-7 rounded-lg" />
            <span className="font-display text-lg font-extrabold tracking-tight text-zinc-950">
              {t.brand}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="px-2 py-1 text-[11px] font-semibold text-zinc-600 hover:text-zinc-950 bg-zinc-100 hover:bg-zinc-200/70 rounded-md cursor-pointer transition-colors"
          >
            {lang === 'my' ? 'EN' : 'မြန်မာ'}
          </button>
        </div>

        <div className="p-4 border-b border-zinc-100 space-y-2">
          <label className="block text-[11px] font-semibold text-zinc-500">
            {lang === 'my' ? 'လက်ရှိဆိုင်' : 'Active Restaurant'}
          </label>
          <select
            value={activeShop?.id || ''}
            onChange={(e) => setSelectedShopId(e.target.value)}
            className="w-full px-3 py-2 text-sm font-semibold text-zinc-950 bg-[#F4F5F7] border border-zinc-200/90 rounded-xl focus:outline-none focus:border-zinc-950 transition-colors"
          >
            {restaurants.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCreatingNewShop(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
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
                    ? 'bg-zinc-950 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {hasUrgent ? (
                  <span
                    className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                      active ? 'bg-amber-400 text-zinc-950' : 'bg-amber-500 text-white'
                    }`}
                  >
                    {item.urgentCount}
                  </span>
                ) : typeof item.count === 'number' && item.count > 0 ? (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-white/75' : 'text-zinc-400'
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-100 space-y-2.5">
          {activeShop && (
            <button
              type="button"
              onClick={() => onPreviewCustomerMenu(activeShop.id, tables[0]?.code, activeTab)}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200/80 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.previewCustomerMenu}</span>
            </button>
          )}
          <PWAInstallButton lang={lang} variant="sidebar" showFallbackGuide />
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-950 truncate">{user.displayName}</p>
              <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              aria-label={t.signOut}
              onClick={onSignOut}
              className="p-2 text-zinc-400 hover:text-zinc-950 hover:bg-zinc-100 rounded-lg shrink-0 cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Transparent Top Header: Logo + App Name (Left) & Active Shop Name (Right) */}
        <header className="px-4 sm:px-8 pt-3.5 pb-1 shrink-0 pt-safe">
          <div className="max-w-[1200px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 shrink-0">
              <img
                src="/icon.svg?v=2"
                alt={t.brand}
                className="w-7 h-7 rounded-lg shrink-0"
              />
              <span className="font-display text-[15px] sm:text-base font-extrabold tracking-tight text-zinc-950 whitespace-nowrap">
                {t.brand}
              </span>
            </div>

            {activeShop && (
              <p className="text-xs sm:text-[13px] font-semibold text-zinc-700 truncate max-w-[180px] sm:max-w-[280px] text-right">
                {activeShop.name}
              </p>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 pt-2.5 pb-28 sm:px-8 sm:pt-4 sm:pb-28 lg:pb-10 max-w-[1200px] w-full">
          {activeShop && activeTab === 'orders' && (
            <OwnerOrdersPanel
              restaurant={activeShop}
              orders={orders}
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
              orders={orders}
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
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[68px] pt-1.5 pb-safe bg-white/95 backdrop-blur-xl border-t border-zinc-200/80 shadow-[0_-4px_20px_rgba(9,9,11,0.04)] grid grid-cols-4"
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
                  active ? 'text-zinc-950 font-semibold' : 'text-zinc-400 font-medium'
                }`}
              >
                <div
                  className={`relative px-4 py-1 rounded-full transition-all ${
                    active ? 'bg-zinc-950 text-white' : 'bg-transparent text-zinc-500'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.25 : 1.9} />
                  {hasUrgent && (
                    <span className="absolute -top-1.5 -right-0.5 font-mono text-[10px] font-bold bg-amber-500 text-white ring-2 ring-white rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center tabular-nums">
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
