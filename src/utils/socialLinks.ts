export interface SocialLinksConfig {
  telegramHandle: string;
  telegramUrl: string;
  instagramHandle: string;
  instagramUrl: string;
  signalRoomTagline: string;
}

import { emitDataSync } from './dataSyncBus';

const STORAGE_KEY = 'apm_trading_lab_social_links_v1';

export const OFFICIAL_SOCIAL_HANDLE = '@apmtradinglab';

export const OFFICIAL_SOCIAL_PROFILES = [
  {
    id: 'instagram' as const,
    label: 'Instagram',
    handle: OFFICIAL_SOCIAL_HANDLE,
    url: 'https://www.instagram.com/apmtradinglab/',
  },
  {
    id: 'tiktok' as const,
    label: 'TikTok',
    handle: OFFICIAL_SOCIAL_HANDLE,
    url: 'https://www.tiktok.com/@apmtradinglab',
  },
  {
    id: 'x' as const,
    label: 'X',
    handle: OFFICIAL_SOCIAL_HANDLE,
    url: 'https://x.com/apmtradinglab',
  },
  {
    id: 'youtube' as const,
    label: 'YouTube',
    handle: OFFICIAL_SOCIAL_HANDLE,
    url: 'https://www.youtube.com/@apmtradinglab',
  },
] as const;

export const MIDAS_INSTAGRAM_HANDLE = OFFICIAL_SOCIAL_HANDLE;
export const MIDAS_INSTAGRAM_URL = 'https://www.instagram.com/apmtradinglab/';

export const DEFAULT_SOCIAL_LINKS: SocialLinksConfig = {
  telegramHandle: 'MIDAS MARKET',
  telegramUrl: '',
  instagramHandle: MIDAS_INSTAGRAM_HANDLE,
  instagramUrl: MIDAS_INSTAGRAM_URL,
  signalRoomTagline:
    'Sala Segnali Ufficiale MIDAS MARKET — Il Valore della Strategia. Avvia il Bot MIDAS MARKET su Telegram per ricevere tutte le istruzioni e accedere alla sala privata.',
};

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function normalizeSocialHandle(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.toUpperCase() === 'MIDAS MARKET') return 'MIDAS MARKET';
  const cleaned = trimmed.replace(/^@+/, '').replace(/\s+/g, '');
  return cleaned ? `@${cleaned}` : '';
}

export function isLegacySafetradeValue(raw: string): boolean {
  return /safetradeit/i.test(raw || '');
}

export function loadSocialLinks(): SocialLinksConfig {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_SOCIAL_LINKS };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SOCIAL_LINKS };
    const parsed = JSON.parse(raw) as Partial<SocialLinksConfig>;
    const rawTgUrl = sanitizeExternalUrl(parsed.telegramUrl || '');
    const telegramUrl = /apmtradinglab/i.test(rawTgUrl) ? '' : rawTgUrl;
    const rawIgUrl = sanitizeExternalUrl(parsed.instagramUrl || '');
    const instagramUrl =
      !rawIgUrl || isLegacySafetradeValue(rawIgUrl)
        ? DEFAULT_SOCIAL_LINKS.instagramUrl
        : rawIgUrl;
    const rawTgHandle = (parsed.telegramHandle || '').trim();
    const telegramHandle =
      !rawTgHandle || /apmtradinglab/i.test(rawTgHandle)
        ? DEFAULT_SOCIAL_LINKS.telegramHandle
        : normalizeSocialHandle(rawTgHandle) || DEFAULT_SOCIAL_LINKS.telegramHandle;
    const rawIgHandle = normalizeSocialHandle(parsed.instagramHandle || '');
    const instagramHandle =
      !rawIgHandle || isLegacySafetradeValue(rawIgHandle)
        ? DEFAULT_SOCIAL_LINKS.instagramHandle
        : rawIgHandle;
    const rawTagline = typeof parsed.signalRoomTagline === 'string' ? parsed.signalRoomTagline.trim() : '';
    const signalRoomTagline =
      rawTagline && !/Bot APM/i.test(rawTagline)
        ? rawTagline.slice(0, 220)
        : DEFAULT_SOCIAL_LINKS.signalRoomTagline;
    return {
      telegramHandle,
      telegramUrl,
      instagramHandle,
      instagramUrl,
      signalRoomTagline,
    };
  } catch {
    return { ...DEFAULT_SOCIAL_LINKS };
  }
}

export function saveSocialLinks(next: SocialLinksConfig): SocialLinksConfig {
  const normalized: SocialLinksConfig = {
    telegramHandle: normalizeSocialHandle(next.telegramHandle) || DEFAULT_SOCIAL_LINKS.telegramHandle,
    telegramUrl: sanitizeExternalUrl(next.telegramUrl),
    instagramHandle: normalizeSocialHandle(next.instagramHandle),
    instagramUrl: sanitizeExternalUrl(next.instagramUrl),
    signalRoomTagline:
      next.signalRoomTagline.trim().slice(0, 220) || DEFAULT_SOCIAL_LINKS.signalRoomTagline,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      emitDataSync(STORAGE_KEY);
    } catch {
      // Ignore storage quota issues
    }
  }
  return normalized;
}

export function resetSocialLinks(): SocialLinksConfig {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      emitDataSync(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return { ...DEFAULT_SOCIAL_LINKS };
}
