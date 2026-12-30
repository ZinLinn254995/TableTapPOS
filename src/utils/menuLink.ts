export function buildTableMenuUrl(restaurantId: string, tableCode?: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  params.set('shop', restaurantId);
  if (tableCode && tableCode.trim()) {
    params.set('table', tableCode.trim());
  }
  return `${base}?${params.toString()}`;
}

export function buildOnlineOrderUrl(restaurantId: string, linkId: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  params.set('shop', restaurantId);
  params.set('online', linkId.trim());
  return `${base}?${params.toString()}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for restricted browsers/iframes
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

const prewarmedShops = new Set<string>();

export function prewarmSharePreview(
  restaurantId: string,
  options?: { onlineLinkId?: string; tableCode?: string }
): void {
  if (typeof window === 'undefined' || !restaurantId) return;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return;

  const key = `${restaurantId}:${options?.onlineLinkId || ''}:${options?.tableCode || ''}`;
  if (prewarmedShops.has(key)) return;
  prewarmedShops.add(key);

  const params = new URLSearchParams();
  params.set('shop', restaurantId);
  if (options?.onlineLinkId) {
    params.set('online', options.onlineLinkId.trim());
  } else if (options?.tableCode && options.tableCode.trim()) {
    params.set('table', options.tableCode.trim());
  }

  void fetch(`/api/preview?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
    keepalive: true,
  }).catch(() => {
    prewarmedShops.delete(key);
  });
}
