import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import type { Lang } from './types';
import { ensureOwnerProfile } from './services/firestoreService';
import { useTheme } from './hooks/useTheme';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CustomerMenuView } from './components/CustomerMenuView';
import { OwnerDashboardView, type DashboardTab } from './components/OwnerDashboardView';
import { OfflineIndicator } from './components/OfflineIndicator';

type AppRoute =
  | { view: 'owner'; tab?: DashboardTab; tabSeq?: number }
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
  const { themeMode, setThemeMode } = useTheme();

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
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (!code.includes('popup-closed-by-user') && !msg.includes('popup-closed-by-user')) {
        if (code.includes('unauthorized-domain') || msg.includes('unauthorized-domain')) {
          const host = typeof window !== 'undefined' ? window.location.hostname : '';
          setAuthError(
            lang === 'my'
              ? `ဤ Domain (${host}) ကို Firebase Authorized domains ထဲတွင် ထည့်သွင်းရန် လိုအပ်ပါသည်။`
              : `Unauthorized domain (${host}). Add this hostname to Firebase Authentication → Settings → Authorized domains.`
          );
        } else if (code.includes('popup-blocked') || msg.includes('popup-blocked')) {
          setAuthError(
            lang === 'my'
              ? 'Browser မှ Sign-in Popup ကို ပိတ်ထားပါသည်။ Pop-up ခွင့်ပြုပြီး ထပ်မံကြိုးစားပါ။'
              : 'Sign-in popup was blocked by your browser. Please allow popups and try again.'
          );
        } else if (code.includes('network-request-failed') || msg.includes('network-request-failed')) {
          setAuthError(
            lang === 'my'
              ? 'အင်တာနက်ချိတ်ဆက်မှု မတည်ငြိမ်ပါ။ ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်မံကြိုးစားကြည့်ပါ။'
              : 'Network error during Google sign-in. Please check your internet connection and retry.'
          );
        } else {
          setAuthError(
            lang === 'my'
              ? `Google Account ဝင်ရောက်ရာတွင် အမှားဖြစ်သွားပါသည် (${code || msg})။ ထပ်မံကြိုးစားကြည့်ပါ။`
              : msg
          );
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
            lang={lang}
            themeMode={themeMode}
            onChangeTheme={setThemeMode}
            initialTab={route.view === 'owner' ? route.tab : undefined}
            tabSyncSeq={route.view === 'owner' ? route.tabSeq : undefined}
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
        </div>
      )}

      {route.view === 'menu' && (
        <CustomerMenuView
          restaurantId={route.shopId}
          initialTableCode={route.tableCode}
          lang={lang}
          themeMode={themeMode}
          onChangeTheme={setThemeMode}
          onToggleLang={toggleLang}
          fromOwnerApp={route.fromOwnerApp}
          currentUserUid={user?.uid ?? null}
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
