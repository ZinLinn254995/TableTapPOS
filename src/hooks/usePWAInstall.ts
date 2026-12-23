import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PWAInstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

declare global {
  interface Window {
    __ttDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

let moduleDeferredPrompt: BeforeInstallPromptEvent | null = null;
let listenersInitialized = false;
const subscribers = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

function notifySubscribers(next: BeforeInstallPromptEvent | null) {
  moduleDeferredPrompt = next;
  if (typeof window !== 'undefined') {
    window.__ttDeferredPrompt = next;
  }
  subscribers.forEach((cb) => cb(next));
}

function getCapturedPrompt(): BeforeInstallPromptEvent | null {
  if (moduleDeferredPrompt) return moduleDeferredPrompt;
  if (typeof window !== 'undefined' && window.__ttDeferredPrompt) {
    moduleDeferredPrompt = window.__ttDeferredPrompt;
    return moduleDeferredPrompt;
  }
  return null;
}

function ensureGlobalListeners() {
  if (listenersInitialized || typeof window === 'undefined') return;
  listenersInitialized = true;

  if (window.__ttDeferredPrompt && !moduleDeferredPrompt) {
    moduleDeferredPrompt = window.__ttDeferredPrompt;
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    notifySubscribers(e as BeforeInstallPromptEvent);
  });

  window.addEventListener('tt:beforeinstallprompt', () => {
    notifySubscribers(window.__ttDeferredPrompt ?? null);
  });

  window.addEventListener('appinstalled', () => {
    notifySubscribers(null);
  });

  window.addEventListener('tt:appinstalled', () => {
    notifySubscribers(null);
  });
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const userAgent = window.navigator.userAgent.toLowerCase();
  return (
    /iphone|ipad|ipod/.test(userAgent) ||
    (userAgent.includes('macintosh') && navigator.maxTouchPoints > 1)
  );
}

ensureGlobalListeners();

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    getCapturedPrompt()
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [isIOS] = useState<boolean>(() => detectIOS());

  useEffect(() => {
    ensureGlobalListeners();

    const handlePromptChange = (next: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(next);
    };
    subscribers.add(handlePromptChange);

    // Sync in case beforeinstallprompt fired between initial render and effect
    const current = getCapturedPrompt();
    if (current) {
      setDeferredPrompt(current);
    }

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
      }
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      notifySubscribers(null);
    };

    mediaQuery.addEventListener?.('change', handleDisplayModeChange);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('tt:appinstalled', handleAppInstalled);

    return () => {
      subscribers.delete(handlePromptChange);
      mediaQuery.removeEventListener?.('change', handleDisplayModeChange);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('tt:appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<PWAInstallOutcome> => {
    const promptEvent = getCapturedPrompt() ?? deferredPrompt;
    if (!promptEvent) return 'unavailable';

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // A BeforeInstallPromptEvent can only be prompted once in Chromium
      notifySubscribers(null);
      if (outcome === 'accepted') {
        setIsInstalled(true);
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      notifySubscribers(null);
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}
