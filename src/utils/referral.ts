import type { AppLanguage } from '../types/trading';

const INCOMING_REF_STORAGE_KEY = 'apm_incoming_ref_v1';
const GUEST_REF_STORAGE_KEY = 'apm_guest_ref_code_v1';
const REF_CODE_REGEX = /^[A-Z0-9_-]{4,32}$/;
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeReferralCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toUpperCase();
  if (!REF_CODE_REGEX.test(clean)) return null;
  return clean;
}

/**
 * Deterministic, collision-resistant personal referral code for a Firebase UID.
 * Always produces the same `APM-XXXXXX` code for the same user across devices.
 */
export function buildUserReferralCode(uid: string): string {
  const cleanUid = (uid || '').trim();
  if (!cleanUid) return 'APM-GUEST0';
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < cleanUid.length; i += 1) {
    const ch = cleanUid.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  let combined = ((h1 >>> 0) * 4294967296) + (h2 >>> 0);
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += REF_ALPHABET[combined % REF_ALPHABET.length];
    combined = Math.floor(combined / REF_ALPHABET.length);
  }
  return `APM-${code}`;
}

function generateRandomReferralCode(): string {
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i += 1) {
      suffix += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      suffix += REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)];
    }
  }
  return `APM-${suffix}`;
}

/**
 * Gives every public visitor a stable personal referral code stored locally
 * so anyone can immediately share and invite friends even before signing in.
 */
export function getOrCreateGuestReferralCode(): string {
  try {
    if (typeof window !== 'undefined') {
      const existing = normalizeReferralCode(
        window.localStorage.getItem(GUEST_REF_STORAGE_KEY)
      );
      if (existing) return existing;
      const fresh = generateRandomReferralCode();
      window.localStorage.setItem(GUEST_REF_STORAGE_KEY, fresh);
      return fresh;
    }
  } catch {
    // ignore storage errors
  }
  return generateRandomReferralCode();
}

export function resolveActiveReferralCode(params: {
  userUid?: string | null;
  waitlistCode?: string | null;
}): string {
  if (params.userUid && params.userUid.trim().length > 0) {
    return buildUserReferralCode(params.userUid);
  }
  const normalizedWaitlist = normalizeReferralCode(params.waitlistCode);
  if (normalizedWaitlist) return normalizedWaitlist;
  return getOrCreateGuestReferralCode();
}

export function buildReferralShareUrl(origin: string, code: string): string {
  const safeOrigin = (origin || '').replace(/\/+$/, '');
  const safeCode = normalizeReferralCode(code) ?? 'APM-LAB';
  return `${safeOrigin}/?ref=${encodeURIComponent(safeCode)}`;
}

export function buildReferralShareText(url: string, lang: AppLanguage): string {
  if (lang === 'en') {
    return `Explore APM Trading Lab — free educational trading academy, interactive risk calculator, and multi-market demo desk: ${url}`;
  }
  if (lang === 'es') {
    return `Descubre APM Trading Lab — academia gratuita de trading, calculadora de riesgo y simulador demo multimercado: ${url}`;
  }
  return `Scopri APM Trading Lab — accademia di trading da zero a esperto, calcolatore di rischio e ambiente demo multi-mercato: ${url}`;
}

export function buildWhatsAppShareHref(url: string, lang: AppLanguage): string {
  const text = buildReferralShareText(url, lang);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildTelegramShareHref(url: string, lang: AppLanguage): string {
  const text =
    lang === 'en'
      ? 'Explore APM Trading Lab — free trading academy & interactive risk calculator'
      : lang === 'es'
        ? 'Descubre APM Trading Lab — academia de trading y calculadora de riesgo'
        : 'Scopri APM Trading Lab — accademia di trading e calcolatore di rischio';
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

export function captureIncomingReferralFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('ref') ?? params.get('invite');
    const valid = normalizeReferralCode(raw);
    if (valid && typeof window !== 'undefined') {
      window.localStorage.setItem(INCOMING_REF_STORAGE_KEY, valid);
    }
    return valid;
  } catch {
    return null;
  }
}

export function getCapturedReferralCode(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(INCOMING_REF_STORAGE_KEY);
    return normalizeReferralCode(raw);
  } catch {
    return null;
  }
}

export function clearCapturedReferralCode(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(INCOMING_REF_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function makeReferralEventId(referrerCode: string, subjectKey: string): string {
  const cleanRef = referrerCode.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase().slice(0, 20);
  let hash = 0x811c9dc5;
  const normalizedSubject = subjectKey.trim().toLowerCase();
  for (let i = 0; i < normalizedSubject.length; i += 1) {
    hash ^= normalizedSubject.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const suffix = (hash >>> 0).toString(36).padStart(7, '0');
  return `ref_${cleanRef}_${suffix}`.slice(0, 80);
}
