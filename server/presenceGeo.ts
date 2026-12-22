import crypto from 'node:crypto';
import type { Express, Request } from 'express';

export interface GeoCountryResult {
  countryCode: string;
  countryName: string;
  city?: string;
  region?: string;
  source: 'header' | 'ip' | 'unknown';
}

interface CacheItem {
  expiresAt: number;
  value: GeoCountryResult;
}

const GEO_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const GEO_CACHE_MAX_ENTRIES = 500;
const ipGeoCache = new Map<string, CacheItem>();

const PROXY_COUNTRY_HEADERS = [
  'x-appengine-country',
  'cf-ipcountry',
  'x-vercel-ip-country',
  'x-country-code',
  'x-geo-country',
  'fastly-client-country',
  'cloudfront-viewer-country',
] as const;

const PROXY_CITY_HEADERS = [
  'x-appengine-city',
  'cf-ipcity',
  'x-vercel-ip-city',
] as const;

const PROXY_REGION_HEADERS = [
  'x-appengine-region',
  'x-vercel-ip-country-region',
] as const;

function sanitizePlaceName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const clean = decoded
    .replace(/[\r\n\t<>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 56);
  if (clean.length < 2 || /^(unknown|\?|n\/a|none)$/i.test(clean)) return '';
  return clean;
}

const INVALID_COUNTRY_CODES = new Set(['ZZ', 'XX', 'T1', 'A1', 'A2']);

const italianRegionFormatter =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['it'], { type: 'region' })
    : null;

export function normalizeCountryCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || INVALID_COUNTRY_CODES.has(code)) {
    return null;
  }
  return code;
}

export function resolveItalianCountryName(code: string, fallbackName?: string): string {
  try {
    const localized = italianRegionFormatter?.of(code);
    if (localized && localized !== code && localized.length >= 2) {
      return localized.slice(0, 56);
    }
  } catch {
    // ignore Intl fallback errors
  }
  const cleanFallback = String(fallbackName ?? '').trim().slice(0, 56);
  return cleanFallback.length >= 2 ? cleanFallback : code;
}

function isPrivateOrLocalIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase().replace(/^::ffff:/, '');
  if (!cleaned) return true;
  if (
    cleaned === '::1' ||
    cleaned === 'localhost' ||
    cleaned.startsWith('127.') ||
    cleaned.startsWith('10.') ||
    cleaned.startsWith('192.168.') ||
    cleaned.startsWith('169.254.') ||
    cleaned.startsWith('fc') ||
    cleaned.startsWith('fd') ||
    cleaned.startsWith('fe80:')
  ) {
    return true;
  }
  const m172 = /^172\.(\d{1,3})\./.exec(cleaned);
  if (m172) {
    const secondOctet = Number(m172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
}

function extractClientPublicIp(req: Request): string | null {
  const forwarded = req.headers['x-forwarded-for'];
  const candidates: string[] = [];

  if (typeof forwarded === 'string') {
    for (const part of forwarded.split(',')) {
      const trimmed = part.trim();
      if (trimmed) candidates.push(trimmed);
    }
  } else if (Array.isArray(forwarded)) {
    for (const entry of forwarded) {
      for (const part of entry.split(',')) {
        const trimmed = part.trim();
        if (trimmed) candidates.push(trimmed);
      }
    }
  }

  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    candidates.push(realIp.trim());
  }

  if (req.socket?.remoteAddress) {
    candidates.push(req.socket.remoteAddress);
  }

  for (const raw of candidates) {
    const normalized = raw.replace(/^::ffff:/, '').trim();
    if (!isPrivateOrLocalIp(normalized) && /^[0-9a-fA-F:.]{3,45}$/.test(normalized)) {
      return normalized;
    }
  }
  return null;
}

function hashIpForCache(ip: string): string {
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 24);
}

function setGeoCache(cacheKey: string, value: GeoCountryResult): void {
  if (ipGeoCache.size >= GEO_CACHE_MAX_ENTRIES) {
    const oldestKey = ipGeoCache.keys().next().value;
    if (oldestKey) ipGeoCache.delete(oldestKey);
  }
  ipGeoCache.set(cacheKey, {
    expiresAt: Date.now() + GEO_CACHE_TTL_MS,
    value,
  });
}

async function lookupCountryByIp(ip: string): Promise<GeoCountryResult | null> {
  const cacheKey = hashIpForCache(ip);
  const cached = ipGeoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const providers: Array<{
    url: string;
    parse: (json: Record<string, unknown>) => {
      code: string | null;
      name?: string;
      city?: string;
      region?: string;
    };
  }> = [
    {
      url: `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code,country,region,city`,
      parse: (json) => ({
        code: json.success === false ? null : normalizeCountryCode(json.country_code),
        name: typeof json.country === 'string' ? json.country : undefined,
        region: sanitizePlaceName(json.region),
        city: sanitizePlaceName(json.city),
      }),
    },
    {
      url: `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(ip)}.json`,
      parse: (json) => ({
        code: normalizeCountryCode(json.country_code ?? json.country),
        name: typeof json.country === 'string' ? json.country : typeof json.name === 'string' ? json.name : undefined,
        region: sanitizePlaceName(json.region),
        city: sanitizePlaceName(json.city),
      }),
    },
  ];

  for (const provider of providers) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    try {
      const response = await fetch(provider.url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'APMTradingLab/1.0',
        },
        signal: controller.signal,
      });
      if (!response.ok) continue;
      const json = (await response.json()) as Record<string, unknown>;
      const parsed = provider.parse(json);
      if (parsed.code) {
        const result: GeoCountryResult = {
          countryCode: parsed.code,
          countryName: resolveItalianCountryName(parsed.code, parsed.name),
          ...(parsed.city ? { city: parsed.city } : {}),
          ...(parsed.region ? { region: parsed.region } : {}),
          source: 'ip',
        };
        setGeoCache(cacheKey, result);
        return result;
      }
    } catch {
      // Try next provider silently
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

export function registerPresenceGeoRoutes(app: Express): void {
  app.get('/api/presence/geo', async (req, res) => {
    res.setHeader('Cache-Control', 'private, max-age=1800');

    // 1. Instant lookup from trusted reverse-proxy country/city/region headers
    for (const headerName of PROXY_COUNTRY_HEADERS) {
      const rawHeader = req.headers[headerName];
      const headerValue = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
      const code = normalizeCountryCode(headerValue);
      if (code) {
        let city = '';
        for (const h of PROXY_CITY_HEADERS) {
          const val = req.headers[h];
          city = sanitizePlaceName(Array.isArray(val) ? val[0] : val);
          if (city) break;
        }
        let region = '';
        for (const h of PROXY_REGION_HEADERS) {
          const val = req.headers[h];
          region = sanitizePlaceName(Array.isArray(val) ? val[0] : val);
          if (region) break;
        }
        res.json({
          countryCode: code,
          countryName: resolveItalianCountryName(code),
          ...(city ? { city } : {}),
          ...(region ? { region } : {}),
          source: 'header',
        } satisfies GeoCountryResult);
        return;
      }
    }

    // 2. Fallback to privacy-preserving server-side IP country lookup (never returns/logs IP)
    const publicIp = extractClientPublicIp(req);
    if (publicIp) {
      const resolved = await lookupCountryByIp(publicIp);
      if (resolved) {
        res.json(resolved);
        return;
      }
    }

    res.json({
      countryCode: 'ZZ',
      countryName: '',
      source: 'unknown',
    } satisfies GeoCountryResult);
  });
}
