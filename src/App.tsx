import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import type { Lang } from './types';
import { ensureOwnerProfile } from './services/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CustomerMenuView } from './components/CustomerMenuView';
import { OwnerDashboardView, type DashboardTab } from './components/OwnerDashboardView';
import { OfflineIndicator } from './components/OfflineIndicator';

type AppRoute =
  | { view: 'owner'; tab?: DashboardTab }
  | { view: 'menu'; shopId: string; tableCode?: string; fromOwnerApp: boolean; returnTab?: DashboardTab };

function parseInitialRoute(historyState?: unknown): AppRoute {
  const params = new URLSearchParams(window.location.search);
  const shopId = params.get('shop');
  if (shopId) {
    const tableCode = params.get('table') || undefined;
    const stateObj =
      historyState && typeof historyState === 'object'
        ? (historyState as { fromOwnerApp?: boolean; returnTab?: DashboardTab })
        : null;
    return {
      view: 'menu',
      shopId,
      tableCode,
      fromOwnerApp: Boolean(stateObj?.fromOwnerApp),
      returnTab: stateObj?.returnTab,
    };
  }
  return { view: 'owner' };
}

function loadSavedLang(): Lang {
  try {
    const saved = localStorage.getItem('sarpwe_lang');
    if (saved === 'en' || saved === 'my') return saved;
  } catch {
    // ignore
  }
  return 'my';
}

function TableTapApp() {
  const [route, setRoute] = useState<AppRoute>(() => parseInitialRoute(window.history.state));
  const [lang, setLang] = useState<Lang>(loadSavedLang);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const url = new URL(window.location.href);
    url.search = '';
    if (nextRoute.view === 'menu') {
      url.searchParams.set('shop', nextRoute.shopId);
      if (nextRoute.tableCode) {
        url.searchParams.set('table', nextRoute.tableCode);
      }
      window.history.pushState(
        { fromOwnerApp: nextRoute.fromOwnerApp, returnTab: nextRoute.returnTab },
        '',
        url.toString()
      );
    } else {
      window.history.pushState({ tab: nextRoute.tab }, '', url.toString());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      }
    });
    return unsubscribe;
  }, []);

  function toggleLang() {
    setLang((prev) => {
      const next: Lang = prev === 'my' ? 'en' : 'my';
      try {
        localStorage.setItem('sarpwe_lang', next);
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function handleOwnerSignIn() {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(
          lang === 'my'
            ? 'Google Account ဝင်ရောက်ရာတွင် အမှားဖြစ်သွားပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။'
            : msg
        );
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleOwnerSignOut() {
    await signOut(auth);
    navigate({ view: 'owner' });
  }

  return (
    <>
      {route.view === 'menu' ? (
        <CustomerMenuView
          restaurantId={route.shopId}
          initialTableCode={route.tableCode}
          lang={lang}
          onToggleLang={toggleLang}
          fromOwnerApp={route.fromOwnerApp}
          currentUserUid={user?.uid ?? null}
          onReturnToDashboard={
            route.fromOwnerApp
              ? (targetTab) =>
                  navigate({
                    view: 'owner',
                    tab: targetTab || route.returnTab || 'tables',
                  })
              : undefined
          }
        />
      ) : (
        <OwnerDashboardView
          user={user}
          authReady={authReady}
          signingIn={signingIn}
          authError={authError}
          lang={lang}
          initialTab={route.tab}
          onToggleLang={toggleLang}
          onSignIn={handleOwnerSignIn}
          onSignOut={handleOwnerSignOut}
          onPreviewCustomerMenu={(shopId, tableCode, returnTab) =>
            navigate({
              view: 'menu',
              shopId,
              tableCode,
              fromOwnerApp: true,
              returnTab,
            })
          }
        />
      )}
      <OfflineIndicator lang={lang} />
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
