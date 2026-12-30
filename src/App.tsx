import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  ensureOwnerProfile,
  ensureOwnerSubscription,
  recordOwnerActivity,
} from './services/firestoreService';
import { useTheme } from './hooks/useTheme';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CustomerMenuView } from './components/CustomerMenuView';
import { OwnerDashboardView, type DashboardTab } from './components/OwnerDashboardView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { normalizeMenuDesignId, type MenuDefaultTheme, type MenuDesignId } from './types';

type AppRoute =
  | { view: 'owner'; tab?: DashboardTab; tabSeq?: number; openUpgradeReason?: string; upgradeSeq?: number }
  | {
      view: 'menu';
      shopId: string;
      tableCode?: string;
      onlineLinkId?: string;
      fromOwnerApp: boolean;
      returnTab?: DashboardTab;
      previewDesign?: MenuDesignId;
    };

function parseInitialRoute(historyState?: unknown): AppRoute {
  const params = new URLSearchParams(window.location.search);
  const pathMatch = window.location.pathname.match(
    /^\/o\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)(?:\/(?:my|en|th))?\/?$/
  );
  const shopId = pathMatch?.[1] || params.get('shop');
  if (shopId) {
    const tableCode = pathMatch ? undefined : params.get('table') || undefined;
    const onlineLinkId = pathMatch?.[2] || params.get('online') || undefined;
    const stateObj =
      historyState && typeof historyState === 'object'
        ? (historyState as { fromOwnerApp?: boolean; returnTab?: DashboardTab; previewDesign?: string })
        : null;
    const designParam = params.get('design');
    const previewDesign = designParam
      ? normalizeMenuDesignId(designParam)
      : stateObj?.previewDesign
        ? normalizeMenuDesignId(stateObj.previewDesign)
        : undefined;
    return {
      view: 'menu',
      shopId,
      tableCode,
      onlineLinkId,
      fromOwnerApp: Boolean(stateObj?.fromOwnerApp),
      returnTab: stateObj?.returnTab,
      previewDesign,
    };
  }
  return { view: 'owner' };
}

function TableTapApp() {
  const [route, setRoute] = useState<AppRoute>(() => parseInitialRoute(window.history.state));
  const [menuDefaultThemeByShop, setMenuDefaultThemeByShop] = useState<
    Record<string, MenuDefaultTheme>
  >({});
  const activeMenuShopId = route.view === 'menu' ? route.shopId : null;
  const activeMenuDefaultTheme = activeMenuShopId
    ? (menuDefaultThemeByShop[activeMenuShopId] ?? null)
    : null;
  const { themeMode, setThemeMode, resetShopMenuOverride } = useTheme(
    route.view === 'menu' ? 'menu' : 'owner',
    {
      shopId: activeMenuShopId,
      menuDefaultTheme: activeMenuDefaultTheme,
    }
  );
  const handleMenuDefaultThemeResolved = useCallback(
    (shopId: string, defaultTheme: MenuDefaultTheme, resetOverride?: boolean) => {
      setMenuDefaultThemeByShop((prev) =>
        prev[shopId] === defaultTheme ? prev : { ...prev, [shopId]: defaultTheme }
      );
      if (resetOverride) {
        resetShopMenuOverride(shopId);
      }
    },
    [resetShopMenuOverride]
  );

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.search = '';
    if (nextRoute.view === 'menu') {
      url.searchParams.set('shop', nextRoute.shopId);
      if (nextRoute.onlineLinkId) {
        url.searchParams.set('online', nextRoute.onlineLinkId);
      } else if (nextRoute.tableCode) {
        url.searchParams.set('table', nextRoute.tableCode);
      }
      if (nextRoute.previewDesign) {
        url.searchParams.set('design', nextRoute.previewDesign);
      }
      window.history.pushState(
        {
          fromOwnerApp: nextRoute.fromOwnerApp,
          returnTab: nextRoute.returnTab,
          previewDesign: nextRoute.previewDesign,
        },
        '',
        url.toString()
      );
    } else {
      window.history.pushState({ tab: nextRoute.tab }, '', url.toString());
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => setRoute(parseInitialRoute(event.state));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void ensureOwnerProfile(firebaseUser).catch(() => {
          // Handled inside ensureOwnerProfile
        });
        void ensureOwnerSubscription(firebaseUser).catch(() => {
          // Non-blocking Google Name & Gmail sync
        });
        void recordOwnerActivity(firebaseUser);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void recordOwnerActivity(user);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [user]);

  async function handleOwnerSignIn() {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (!code.includes('popup-closed-by-user') && !msg.includes('popup-closed-by-user')) {
        if (code.includes('unauthorized-domain') || msg.includes('unauthorized-domain')) {
          const host = typeof window !== 'undefined' ? window.location.hostname : '';
          setAuthError(
            `Unauthorized domain (${host}). Add this hostname to Firebase Authentication → Settings → Authorized domains.`
          );
        } else if (code.includes('popup-blocked') || msg.includes('popup-blocked')) {
          setAuthError('Sign-in popup was blocked by your browser. Please allow popups and try again.');
        } else if (code.includes('network-request-failed') || msg.includes('network-request-failed')) {
          setAuthError('Network error during Google sign-in. Please check your internet connection and retry.');
        } else {
          setAuthError(msg);
        }
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleOwnerSignOut() {
    await signOut(auth);
    navigate({ view: 'owner' });
  }

  const keepOwnerMounted = route.view === 'owner' || route.fromOwnerApp;

  return (
    <>
      {keepOwnerMounted && (
        <div
          className={route.view === 'menu' ? 'hidden' : undefined}
          aria-hidden={route.view === 'menu' || undefined}
        >
          <OwnerDashboardView
            user={user}
            authReady={authReady}
            signingIn={signingIn}
            authError={authError}
            themeMode={themeMode}
            onChangeTheme={setThemeMode}
            initialTab={route.view === 'owner' ? route.tab : undefined}
            tabSyncSeq={route.view === 'owner' ? route.tabSeq : undefined}
            openUpgradeReason={route.view === 'owner' ? route.openUpgradeReason : undefined}
            upgradeSyncSeq={route.view === 'owner' ? route.upgradeSeq : undefined}
            onSignIn={handleOwnerSignIn}
            onSignOut={handleOwnerSignOut}
            onPreviewCustomerMenu={(shopId, tableCode, returnTab, onlineLinkId, previewDesign) =>
              navigate({
                view: 'menu',
                shopId,
                tableCode,
                onlineLinkId,
                fromOwnerApp: true,
                returnTab,
                previewDesign,
              })
            }
          />
        </div>
      )}

      {route.view === 'menu' && (
        <CustomerMenuView
          restaurantId={route.shopId}
          initialTableCode={route.tableCode}
          onlineLinkId={route.onlineLinkId}
          themeMode={themeMode}
          onChangeTheme={setThemeMode}
          onMenuDefaultThemeResolved={handleMenuDefaultThemeResolved}
          fromOwnerApp={route.fromOwnerApp}
          currentUserUid={user?.uid ?? null}
          initialPreviewDesign={route.previewDesign}
          onOpenUpgrade={
            route.fromOwnerApp
              ? (reason) =>
                  navigate({
                    view: 'owner',
                    tab: 'settings',
                    tabSeq: Date.now(),
                    openUpgradeReason: reason,
                    upgradeSeq: Date.now(),
                  })
              : undefined
          }
          onReturnToDashboard={
            route.fromOwnerApp
              ? (targetTab) =>
                  navigate({
                    view: 'owner',
                    tab: targetTab || route.returnTab || 'tables',
                    tabSeq: Date.now(),
                  })
              : undefined
          }
        />
      )}
      <OfflineIndicator />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TableTapApp />
    </ErrorBoundary>
  );
}
