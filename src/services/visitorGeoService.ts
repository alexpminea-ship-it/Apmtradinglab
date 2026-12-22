import type { AppLanguage } from '../types/trading';
import { sanitizeShortText } from '../utils/visitorTelemetry';

const COUNTRY_STORAGE_KEY = 'apm_presence_country_v1';

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Europe/Rome': 'IT',
  'Europe/Vatican': 'IT',
  'Europe/San_Marino': 'SM',
  'Europe/Zurich': 'CH',
  'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Vienna': 'AT',
  'Europe/Lisbon': 'PT',
  'Europe/Warsaw': 'PL',
  'Europe/Bucharest': 'RO',
  'Europe/Tirane': 'AL',
  'Europe/Athens': 'GR',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK',
  'Europe/Helsinki': 'FI',
  'Europe/Prague': 'CZ',
  'Europe/Budapest': 'HU',
  'Europe/Sofia': 'BG',
  'Europe/Zagreb': 'HR',
  'Europe/Belgrade': 'RS',
  'Europe/Istanbul': 'TR',
  'Europe/Moscow': 'RU',
  'Europe/Kiev': 'UA',
  'Europe/Kyiv': 'UA',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Mexico_City': 'MX',
  'America/Sao_Paulo': 'BR',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Santiago': 'CL',
  'Asia/Dubai': 'AE',
  'Asia/Riyadh': 'SA',
  'Asia/Tokyo': 'JP',
  'Asia/Singapore': 'SG',
  'Asia/Hong_Kong': 'HK',
  'Asia/Seoul': 'KR',
  'Asia/Kolkata': 'IN',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
};

export interface ResolvedVisitorGeo {
  countryCode: string;
  countryName: string;
  city?: string;
  region?: string;
}

let cachedGeo: ResolvedVisitorGeo | null = null;
let inflightGeoPromise: Promise<ResolvedVisitorGeo> | null = null;

export function sanitizeCountryCode(raw: unknown): string {
  const code = String(raw ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : 'ZZ';
}

export function formatCountryLabel(
  countryCode?: string,
  countryName?: string,
  lang: AppLanguage = 'it'
): string {
  const code = sanitizeCountryCode(countryCode);
  if (code !== 'ZZ' && typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
    try {
      const displayNames = new Intl.DisplayNames([lang], { type: 'region' });
      const localized = displayNames.of(code);
      if (localized && localized !== code && localized.length >= 2) {
        return localized.slice(0, 56);
      }
    } catch {
      // Fall through to stored countryName
    }
  }
  const cleanName = String(countryName ?? '').trim().slice(0, 56);
  if (cleanName.length >= 2 && cleanName.toLowerCase() !== 'unknown') {
    return cleanName;
  }
  if (code !== 'ZZ') return code;
  return lang === 'en' ? 'Unknown' : lang === 'es' ? 'Desconocido' : 'Sconosciuto';
}

export function countryCodeToFlag(countryCode?: string): string {
  const code = sanitizeCountryCode(countryCode);
  if (code === 'ZZ') return '🌍';
  const base = 0x1f1e6;
  const first = code.charCodeAt(0) - 65;
  const second = code.charCodeAt(1) - 65;
  if (first < 0 || first > 25 || second < 0 || second > 25) return '🌍';
  return String.fromCodePoint(base + first, base + second);
}

function inferCountryFromBrowser(): ResolvedVisitorGeo {
  if (typeof Intl !== 'undefined') {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const fromTz = tz ? TIMEZONE_TO_COUNTRY[tz] : undefined;
      if (fromTz) {
        return {
          countryCode: fromTz,
          countryName: formatCountryLabel(fromTz, '', 'it'),
        };
      }
    } catch {
      // ignore
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    const parts = navigator.language.split(/[-_]/);
    const regionPart = parts.length >= 2 ? parts[parts.length - 1].toUpperCase() : '';
    if (/^[A-Z]{2}$/.test(regionPart)) {
      return {
        countryCode: regionPart,
        countryName: formatCountryLabel(regionPart, '', 'it'),
      };
    }
  }

  return { countryCode: 'ZZ', countryName: 'Sconosciuto' };
}

function readCachedGeoFromSession(): ResolvedVisitorGeo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(COUNTRY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ResolvedVisitorGeo>;
    const code = sanitizeCountryCode(parsed.countryCode);
    if (code === 'ZZ') return null;
    const city = sanitizeShortText(parsed.city, 56);
    const region = sanitizeShortText(parsed.region, 56);
    return {
      countryCode: code,
      countryName: formatCountryLabel(code, parsed.countryName, 'it'),
      ...(city ? { city } : {}),
      ...(region ? { region } : {}),
    };
  } catch {
    return null;
  }
}

function writeCachedGeoToSession(value: ResolvedVisitorGeo): void {
  if (typeof window === 'undefined' || value.countryCode === 'ZZ') return;
  try {
    window.sessionStorage.setItem(COUNTRY_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export async function resolveVisitorGeo(): Promise<ResolvedVisitorGeo> {
  if (cachedGeo) return cachedGeo;

  const fromStorage = readCachedGeoFromSession();
  if (fromStorage) {
    cachedGeo = fromStorage;
    return fromStorage;
  }

  if (inflightGeoPromise) {
    return inflightGeoPromise;
  }

  inflightGeoPromise = (async () => {
    try {
      if (typeof fetch === 'function') {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 2500);
        try {
          const res = await fetch('/api/presence/geo', {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          if (res.ok) {
            const data = (await res.json()) as {
              countryCode?: string;
              countryName?: string;
              city?: string;
              region?: string;
            };
            const code = sanitizeCountryCode(data.countryCode);
            if (code !== 'ZZ') {
              const city = sanitizeShortText(data.city, 56);
              const region = sanitizeShortText(data.region, 56);
              const resolved: ResolvedVisitorGeo = {
                countryCode: code,
                countryName: formatCountryLabel(code, data.countryName, 'it'),
                ...(city ? { city } : {}),
                ...(region ? { region } : {}),
              };
              cachedGeo = resolved;
              writeCachedGeoToSession(resolved);
              return resolved;
            }
          }
        } finally {
          window.clearTimeout(timer);
        }
      }
    } catch {
      // Silent fallback to browser timezone/locale
    }

    const fallback = inferCountryFromBrowser();
    cachedGeo = fallback;
    writeCachedGeoToSession(fallback);
    return fallback;
  })();

  try {
    return await inflightGeoPromise;
  } finally {
    inflightGeoPromise = null;
  }
}
