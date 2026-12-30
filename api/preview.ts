interface PreviewRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
  url?: string;
}

interface PreviewResponse {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
}

interface FirestoreStringValue {
  stringValue?: string;
  booleanValue?: boolean;
}

interface FirestoreDocumentResponse {
  fields?: Record<string, FirestoreStringValue | undefined>;
}

const DEFAULT_HOST = 'tabletappos.vercel.app';
const DEFAULT_PROJECT_ID = 'gen-lang-client-0615205997';
const DEFAULT_DATABASE_ID = 'ai-studio-95652cfb-f90d-4a82-b0ad-45cb1fb74f4f';
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_HOST_REGEX = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;
const FETCH_TIMEOUT_MS = 2200;
const SHOP_PREVIEW_CACHE_TTL_MS = 15 * 1000;
const SHOP_PREVIEW_CACHE_MAX = 200;

interface CachedShopPreview {
  name: string;
  tagline: string;
  cuisine: string;
  city: string;
  coverImage: string;
  isActive: boolean;
}

const shopPreviewCache = new Map<string, { data: CachedShopPreview; cachedAt: number }>();

type PreviewLang = 'my' | 'en' | 'th';

const PREVIEW_LANG_DOC_PREFIX = 'sys-pl-';
const PREVIEW_LANG_CACHE_TTL_MS = 5 * 1000;
const PREVIEW_LANG_CACHE_MAX = 500;
const previewLangCache = new Map<string, { lang: PreviewLang | null; cachedAt: number }>();

const PREVIEW_COPY: Record<
  PreviewLang,
  {
    ogLocale: string;
    onlineSuffix: string;
    tableSuffix: (table: string) => string;
    menuSuffix: string;
    onlineAction: string;
    menuAction: string;
    defaultTitle: string;
    defaultDesc: string;
  }
> = {
  en: {
    ogLocale: 'en_US',
    onlineSuffix: 'Online Order',
    tableSuffix: (table) => `Table ${table} Menu`,
    menuSuffix: 'Digital Menu',
    onlineAction: 'Browse the menu and place your online order now — no app download required.',
    menuAction: 'Scan, browse the menu, and order straight from your phone.',
    defaultTitle: 'Table Tap — Digital Menu & Online Ordering',
    defaultDesc:
      'Browse the menu, customize your order, and order straight from your phone — no app download required.',
  },
  my: {
    ogLocale: 'my_MM',
    onlineSuffix: 'အွန်လိုင်းမှာယူရန်',
    tableSuffix: (table) => `စားပွဲ ${table} မီနူး`,
    menuSuffix: 'ဒစ်ဂျစ်တယ်မီနူး',
    onlineAction: 'မီနူးကြည့်ပြီး အွန်လိုင်းမှ တိုက်ရိုက်မှာယူနိုင်ပါသည် — App ဒေါင်းစရာမလိုပါ။',
    menuAction: 'QR စကန်ဖတ်ပြီး မီနူးကြည့်ကာ ဖုန်းမှ တိုက်ရိုက်မှာယူနိုင်ပါသည်။',
    defaultTitle: 'Table Tap — ဒစ်ဂျစ်တယ်မီနူးနှင့် အွန်လိုင်းအော်ဒါ',
    defaultDesc: 'မီနူးကြည့်ပြီး ဖုန်းမှ တိုက်ရိုက်မှာယူနိုင်ပါသည် — App ဒေါင်းစရာမလိုပါ။',
  },
  th: {
    ogLocale: 'th_TH',
    onlineSuffix: 'สั่งออนไลน์',
    tableSuffix: (table) => `เมนูโต๊ะ ${table}`,
    menuSuffix: 'เมนูดิจิทัล',
    onlineAction: 'ดูเมนูและสั่งอาหารออนไลน์ได้ทันที — ไม่ต้องดาวน์โหลดแอป',
    menuAction: 'สแกนดูเมนูและสั่งอาหารจากมือถือได้ทันที',
    defaultTitle: 'Table Tap — เมนูดิจิทัลและสั่งออนไลน์',
    defaultDesc: 'ดูเมนูและสั่งอาหารจากมือถือได้ทันที — ไม่ต้องดาวน์โหลดแอป',
  },
};

function parsePreviewLang(raw: string): PreviewLang | null {
  const clean = raw.trim().toLowerCase();
  if (clean === 'my' || clean === 'mm') return 'my';
  if (clean === 'th') return 'th';
  if (clean === 'en') return 'en';
  return null;
}

function readEnv(key: string): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key];
}

function getHeader(headers: PreviewRequest['headers'], name: string): string {
  const value = headers?.[name] ?? headers?.[name.toLowerCase()];
  if (Array.isArray(value)) return value[0] ?? '';
  return typeof value === 'string' ? value : '';
}

function getQueryParam(query: PreviewRequest['query'], rawUrl: string | undefined, key: string): string {
  const fromObj = query?.[key];
  if (Array.isArray(fromObj)) return fromObj[0] ?? '';
  if (typeof fromObj === 'string') return fromObj;
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl, `https://${DEFAULT_HOST}`);
      return parsed.searchParams.get(key) ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clampText(raw: string, maxLen: number): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '169.254.169.254' ||
    lower.endsWith('.local') ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)
  );
}

function inferImageType(imageUrl: string): string {
  const clean = imageUrl.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function resolvePreviewImage(
  rawCover: string,
  origin: string
): { url: string; width: string; height: string; type: string } {
  const fallback = {
    url: `${origin}/og-banner.jpg`,
    width: '1376',
    height: '768',
    type: 'image/jpeg',
  };
  const trimmed = rawCover.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    const url = `${origin}${trimmed}`;
    return { url, width: '', height: '', type: inferImageType(url) };
  }

  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !isBlockedHostname(parsed.hostname)
    ) {
      const url = parsed.toString();
      return { url, width: '', height: '', type: inferImageType(url) };
    }
  } catch {
    return fallback;
  }

  return fallback;
}

function resolveOrigin(req: PreviewRequest): string {
  const rawHost = getHeader(req.headers, 'x-forwarded-host').split(',')[0]?.trim() ||
    getHeader(req.headers, 'host').trim();
  const safeHost = rawHost && SAFE_HOST_REGEX.test(rawHost) ? rawHost : DEFAULT_HOST;
  const rawProto = getHeader(req.headers, 'x-forwarded-proto').split(',')[0]?.trim();
  const isLocal = safeHost.startsWith('localhost') || safeHost.startsWith('127.0.0.1');
  const proto = isLocal && rawProto === 'http' ? 'http' : 'https';
  return `${proto}://${safeHost}`;
}

async function fetchPublicShop(
  shopId: string,
  bypassCache = false
): Promise<CachedShopPreview | null> {
  const now = Date.now();
  const cached = shopPreviewCache.get(shopId);
  if (!bypassCache && cached && now - cached.cachedAt < SHOP_PREVIEW_CACHE_TTL_MS) {
    return cached.data;
  }

  const projectId = readEnv('FIREBASE_PROJECT_ID') || DEFAULT_PROJECT_ID;
  const databaseId = readEnv('FIREBASE_DATABASE_ID') || DEFAULT_DATABASE_ID;

  if (!VALID_ID_REGEX.test(projectId) || !VALID_ID_REGEX.test(databaseId)) {
    return null;
  }

  const fieldMask = [
    'name',
    'tagline',
    'cuisine',
    'city',
    'coverImage',
    'isActive',
  ]
    .map((f) => `mask.fieldPaths=${encodeURIComponent(f)}`)
    .join('&');

  const endpoint =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}/documents/restaurants/${encodeURIComponent(shopId)}?${fieldMask}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return cached?.data ?? null;

    const doc = (await response.json()) as FirestoreDocumentResponse;
    const fields = doc?.fields;
    if (!fields) return null;

    const name = fields.name?.stringValue?.trim() ?? '';
    if (!name) return null;

    const shop: CachedShopPreview = {
      name,
      tagline: fields.tagline?.stringValue?.trim() ?? '',
      cuisine: fields.cuisine?.stringValue?.trim() ?? '',
      city: fields.city?.stringValue?.trim() ?? '',
      coverImage: fields.coverImage?.stringValue?.trim() ?? '',
      isActive: fields.isActive?.booleanValue !== false,
    };

    if (shopPreviewCache.size >= SHOP_PREVIEW_CACHE_MAX) {
      const oldestKey = shopPreviewCache.keys().next().value;
      if (oldestKey) shopPreviewCache.delete(oldestKey);
    }
    shopPreviewCache.set(shopId, { data: shop, cachedAt: now });
    return shop;
  } catch {
    return cached?.data ?? null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOrderLinkPreviewLang(
  shopId: string,
  onlineId: string,
  bypassCache = false
): Promise<PreviewLang | null> {
  const cacheKey = `${shopId}:${onlineId}`;
  const now = Date.now();
  const cached = previewLangCache.get(cacheKey);
  if (!bypassCache && cached && now - cached.cachedAt < PREVIEW_LANG_CACHE_TTL_MS) {
    return cached.lang;
  }

  const projectId = readEnv('FIREBASE_PROJECT_ID') || DEFAULT_PROJECT_ID;
  const databaseId = readEnv('FIREBASE_DATABASE_ID') || DEFAULT_DATABASE_ID;
  if (!VALID_ID_REGEX.test(projectId) || !VALID_ID_REGEX.test(databaseId)) {
    return null;
  }

  const docId = `${PREVIEW_LANG_DOC_PREFIX}${onlineId}`;
  const endpoint =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}/documents/restaurants/${encodeURIComponent(shopId)}` +
    `/orderLinks/${encodeURIComponent(docId)}?mask.fieldPaths=label`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (response.status === 404) {
      if (previewLangCache.size >= PREVIEW_LANG_CACHE_MAX) {
        const oldestKey = previewLangCache.keys().next().value;
        if (oldestKey) previewLangCache.delete(oldestKey);
      }
      previewLangCache.set(cacheKey, { lang: null, cachedAt: now });
      return null;
    }
    if (!response.ok) return cached?.lang ?? null;

    const doc = (await response.json()) as FirestoreDocumentResponse;
    const lang = parsePreviewLang(doc?.fields?.label?.stringValue ?? '');
    if (previewLangCache.size >= PREVIEW_LANG_CACHE_MAX) {
      const oldestKey = previewLangCache.keys().next().value;
      if (oldestKey) previewLangCache.delete(oldestKey);
    }
    previewLangCache.set(cacheKey, { lang, cachedAt: now });
    return lang;
  } catch {
    return cached?.lang ?? null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: PreviewRequest, res: PreviewResponse): Promise<void> {
  const origin = resolveOrigin(req);
  const rawShop = getQueryParam(req.query, req.url, 'shop').trim();
  const rawOnline = getQueryParam(req.query, req.url, 'online').trim();
  const rawTable = getQueryParam(req.query, req.url, 'table').trim();
  const queryLang = parsePreviewLang(getQueryParam(req.query, req.url, 'lang'));
  const bypassCache =
    getQueryParam(req.query, req.url, 'fresh') === '1' ||
    Boolean(getQueryParam(req.query, req.url, 'v').trim());

  const validShopId =
    VALID_ID_REGEX.test(rawShop) && !rawShop.startsWith('sys-') ? rawShop : '';
  const validOnlineId = VALID_ID_REGEX.test(rawOnline) ? rawOnline : '';
  const safeTable = clampText(rawTable, 32);

  let resolvedLang: PreviewLang = queryLang ?? 'en';
  let siteName = 'Table Tap';
  let title = PREVIEW_COPY[resolvedLang].defaultTitle;
  let description = PREVIEW_COPY[resolvedLang].defaultDesc;
  let image = {
    url: `${origin}/og-banner.jpg`,
    width: '1376',
    height: '768',
    type: 'image/jpeg',
  };
  let imageAlt = 'Table Tap Digital Menu and Online Ordering';

  if (validShopId) {
    const [shop, savedLinkLang] = await Promise.all([
      fetchPublicShop(validShopId, bypassCache),
      validOnlineId
        ? fetchOrderLinkPreviewLang(validShopId, validOnlineId, bypassCache)
        : Promise.resolve(null),
    ]);
    resolvedLang = savedLinkLang ?? queryLang ?? 'en';
    const copy = PREVIEW_COPY[resolvedLang];
    title = copy.defaultTitle;
    description = copy.defaultDesc;

    if (shop && shop.isActive) {
      siteName = 'Table Tap';
      const suffix = validOnlineId
        ? copy.onlineSuffix
        : safeTable
          ? copy.tableSuffix(safeTable)
          : copy.menuSuffix;
      title = clampText(`${shop.name} — ${suffix}`, 140);

      const metaParts = [shop.cuisine, shop.city].filter(Boolean).join(' · ');
      const actionLine = validOnlineId ? copy.onlineAction : copy.menuAction;

      const rawDesc = shop.tagline
        ? metaParts
          ? `${shop.tagline} (${metaParts}) — ${actionLine}`
          : `${shop.tagline} — ${actionLine}`
        : metaParts
          ? `${metaParts} — ${actionLine}`
          : actionLine;

      description = clampText(rawDesc, 320);
      image = resolvePreviewImage(shop.coverImage, origin);
      imageAlt = clampText(`${shop.name} — ${suffix}`, 160);
    }
  }

  const canonicalUrl =
    validShopId && validOnlineId
      ? `${origin}/o/${encodeURIComponent(validShopId)}/${encodeURIComponent(validOnlineId)}/${resolvedLang}`
      : (() => {
          const shareParams = new URLSearchParams();
          if (validShopId) shareParams.set('shop', validShopId);
          if (safeTable) shareParams.set('table', safeTable);
          if (queryLang) shareParams.set('lang', queryLang);
          const qs = shareParams.toString();
          return qs ? `${origin}/?${qs}` : `${origin}/`;
        })();

  const ogLocale = PREVIEW_COPY[resolvedLang].ogLocale;
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeSiteName = escapeHtml(siteName);
  const safeUrl = escapeHtml(canonicalUrl);
  const safeImgUrl = escapeHtml(image.url);
  const safeImgAlt = escapeHtml(imageAlt);

  const html = `<!doctype html>
<html lang="${resolvedLang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <link rel="canonical" href="${safeUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="${ogLocale}" />
    <meta property="og:site_name" content="${safeSiteName}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:image" content="${safeImgUrl}" />
    ${image.url.startsWith('https://') ? `<meta property="og:image:secure_url" content="${safeImgUrl}" />` : ''}
    <meta property="og:image:type" content="${escapeHtml(image.type)}" />
    ${image.width ? `<meta property="og:image:width" content="${escapeHtml(image.width)}" />` : ''}
    ${image.height ? `<meta property="og:image:height" content="${escapeHtml(image.height)}" />` : ''}
    <meta property="og:image:alt" content="${safeImgAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImgUrl}" />
  </head>
  <body>
    <main>
      <h1>${safeTitle}</h1>
      <p>${safeDesc}</p>
      <p><a href="${safeUrl}">Open menu</a></p>
    </main>
  </body>
</html>`;

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Vary', 'User-Agent');
  res.setHeader(
    'Cache-Control',
    bypassCache ? 'no-store, max-age=0' : 'public, s-maxage=0, must-revalidate'
  );
  if ((req.method || 'GET').toUpperCase() === 'HEAD') {
    res.end();
    return;
  }
  res.end(html);
}
