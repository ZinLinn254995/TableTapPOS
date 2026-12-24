import { useCallback, useEffect, useState } from 'react';
import type { MenuDefaultTheme, ThemeMode } from '../types';

const OWNER_THEME_STORAGE_KEY = 'sarpwe_theme';
const MENU_THEME_STORAGE_KEY = 'sarpwe_menu_theme';
const MENU_SHOP_THEME_PREFIX = 'sarpwe_menu_theme_';
const MENU_SHOP_DEFAULT_PREFIX = 'sarpwe_menu_default_';

export type ThemeScope = 'owner' | 'menu';

export interface UseThemeOptions {
  shopId?: string | null;
  menuDefaultTheme?: MenuDefaultTheme | null;
}

export function loadSavedMenuThemeOverride(shopId: string): ThemeMode | null {
  if (!shopId) return null;
  try {
    const saved = localStorage.getItem(`${MENU_SHOP_THEME_PREFIX}${shopId}`);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveMenuThemeOverride(shopId: string, mode: ThemeMode): void {
  if (!shopId) return;
  try {
    localStorage.setItem(`${MENU_SHOP_THEME_PREFIX}${shopId}`, mode);
  } catch {
    // ignore storage errors
  }
}

export function clearMenuThemeOverride(shopId: string): void {
  if (!shopId) return;
  try {
    localStorage.removeItem(`${MENU_SHOP_THEME_PREFIX}${shopId}`);
  } catch {
    // ignore storage errors
  }
}

export function loadCachedMenuDefaultTheme(shopId: string): MenuDefaultTheme | null {
  if (!shopId) return null;
  try {
    const saved = localStorage.getItem(`${MENU_SHOP_DEFAULT_PREFIX}${shopId}`);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function cacheMenuDefaultTheme(shopId: string, defaultTheme: MenuDefaultTheme): void {
  if (!shopId) return;
  try {
    localStorage.setItem(`${MENU_SHOP_DEFAULT_PREFIX}${shopId}`, defaultTheme);
  } catch {
    // ignore storage errors
  }
}

export function loadSavedThemeMode(scope: ThemeScope = 'owner'): ThemeMode {
  const storageKey = scope === 'menu' ? MENU_THEME_STORAGE_KEY : OWNER_THEME_STORAGE_KEY;
  const fallback: ThemeMode = scope === 'menu' ? 'light' : 'dark';
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function applyThemeToDocument(resolved: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = resolved === 'dark';
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = resolved;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDark ? '#0B0D11' : '#F5F4F0');
  }
}

export function useTheme(scope: ThemeScope = 'owner', options?: UseThemeOptions) {
  const shopId = options?.shopId ?? null;
  const menuDefaultTheme = options?.menuDefaultTheme ?? null;

  const [ownerThemeMode, setOwnerThemeMode] = useState<ThemeMode>(() => loadSavedThemeMode('owner'));
  const [menuOverrideByShop, setMenuOverrideByShop] = useState<Record<string, ThemeMode | null>>({});
  const [fallbackMenuThemeMode, setFallbackMenuThemeMode] = useState<ThemeMode>(() =>
    loadSavedThemeMode('menu')
  );

  let themeMode: ThemeMode;
  if (scope === 'owner') {
    themeMode = ownerThemeMode;
  } else if (shopId) {
    const stateOverride =
      shopId in menuOverrideByShop ? menuOverrideByShop[shopId] : loadSavedMenuThemeOverride(shopId);
    if (stateOverride) {
      themeMode = stateOverride;
    } else if (menuDefaultTheme) {
      themeMode = menuDefaultTheme;
    } else {
      themeMode = loadCachedMenuDefaultTheme(shopId) ?? 'light';
    }
  } else {
    themeMode = fallbackMenuThemeMode;
  }

  const resolvedTheme: 'light' | 'dark' = themeMode === 'dark' ? 'dark' : 'light';

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  const setThemeMode = useCallback(
    (nextMode: ThemeMode) => {
      if (scope === 'menu') {
        if (shopId) {
          setMenuOverrideByShop((prev) => ({ ...prev, [shopId]: nextMode }));
          saveMenuThemeOverride(shopId, nextMode);
        } else {
          setFallbackMenuThemeMode(nextMode);
          try {
            localStorage.setItem(MENU_THEME_STORAGE_KEY, nextMode);
          } catch {
            // ignore storage errors
          }
        }
      } else {
        setOwnerThemeMode(nextMode);
        try {
          localStorage.setItem(OWNER_THEME_STORAGE_KEY, nextMode);
        } catch {
          // ignore storage errors
        }
      }
    },
    [scope, shopId]
  );

  const resetShopMenuOverride = useCallback((targetShopId: string) => {
    if (!targetShopId) return;
    clearMenuThemeOverride(targetShopId);
    setMenuOverrideByShop((prev) => ({ ...prev, [targetShopId]: null }));
  }, []);

  return {
    themeMode,
    resolvedTheme,
    setThemeMode,
    resetShopMenuOverride,
  };
}
