import { DEFAULT_PARTNER_BROKERS } from '../data/marketData.ts';
import type { PartnerBroker } from '../types/trading.ts';
import {
  DEFAULT_SOCIAL_LINKS,
  isLegacySafetradeValue,
  normalizeSocialHandle,
  sanitizeExternalUrl,
  type SocialLinksConfig,
} from './socialLinks.ts';

export interface PublicSiteConfigSnapshot {
  socialLinks: SocialLinksConfig;
  partners: PartnerBroker[];
  updatedBy: string;
  updatedAtIso: string;
}

export interface PublicSiteConfigFirestorePayload {
  id: 'public_site';
  telegramHandle: string;
  telegramUrl: string;
  instagramHandle: string;
  instagramUrl: string;
  signalRoomTagline: string;
  partnerId: string;
  partnerCategoryTitle: string;
  partnerName: string;
  partnerMinDepositLabel: string;
  partnerPlatforms: string;
  partnerRegulationNote: string;
  partnerHighlights: string[];
  partnerUrl: string;
  partnerCtaLabel: string;
  updatedBy: string;
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function sanitizePartnerId(value: unknown): string {
  const fallback = DEFAULT_PARTNER_BROKERS[0]?.id ?? 'partner-fpmarkets';
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function sanitizePublicSiteConfigDoc(
  raw: Record<string, unknown> | null | undefined,
  updatedAtIso = new Date().toISOString()
): PublicSiteConfigSnapshot {
  const defaultPartner = DEFAULT_PARTNER_BROKERS[0];
  if (!raw || typeof raw !== 'object') {
    return {
      socialLinks: { ...DEFAULT_SOCIAL_LINKS },
      partners: DEFAULT_PARTNER_BROKERS.map((p) => ({
        ...p,
        highlights: [...p.highlights],
      })),
      updatedBy: 'alex.p.minea@gmail.com',
      updatedAtIso,
    };
  }

  const rawTgHandle = typeof raw.telegramHandle === 'string' ? raw.telegramHandle : '';
  const telegramHandle =
    normalizeSocialHandle(rawTgHandle).slice(0, 80) || DEFAULT_SOCIAL_LINKS.telegramHandle;
  const telegramUrl = sanitizeExternalUrl(
    typeof raw.telegramUrl === 'string' ? raw.telegramUrl : ''
  ).slice(0, 300);

  const rawIgHandle = typeof raw.instagramHandle === 'string' ? raw.instagramHandle : '';
  const normalizedIgHandle = normalizeSocialHandle(rawIgHandle).slice(0, 80);
  const instagramHandle =
    !normalizedIgHandle || isLegacySafetradeValue(normalizedIgHandle)
      ? DEFAULT_SOCIAL_LINKS.instagramHandle
      : normalizedIgHandle;
  const normalizedIgUrl = sanitizeExternalUrl(
    typeof raw.instagramUrl === 'string' ? raw.instagramUrl : ''
  ).slice(0, 300);
  const instagramUrl =
    !normalizedIgUrl || isLegacySafetradeValue(normalizedIgUrl)
      ? DEFAULT_SOCIAL_LINKS.instagramUrl
      : normalizedIgUrl;

  const signalRoomTagline = clampString(
    raw.signalRoomTagline,
    240,
    DEFAULT_SOCIAL_LINKS.signalRoomTagline
  );

  const rawHighlights = Array.isArray(raw.partnerHighlights)
    ? raw.partnerHighlights
        .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
        .map((h) => h.trim().slice(0, 220))
        .slice(0, 8)
    : [];

  const partnerUrl =
    sanitizeExternalUrl(typeof raw.partnerUrl === 'string' ? raw.partnerUrl : '').slice(
      0,
      300
    ) || defaultPartner.partnerUrl;

  const primaryPartner: PartnerBroker = {
    id: sanitizePartnerId(raw.partnerId),
    categoryTitle: clampString(
      raw.partnerCategoryTitle,
      140,
      defaultPartner.categoryTitle
    ),
    name: clampString(raw.partnerName, 120, defaultPartner.name),
    minDepositLabel: clampString(
      raw.partnerMinDepositLabel,
      140,
      defaultPartner.minDepositLabel
    ),
    platforms: clampString(raw.partnerPlatforms, 180, defaultPartner.platforms),
    regulationNote: clampString(
      raw.partnerRegulationNote,
      220,
      defaultPartner.regulationNote
    ),
    highlights:
      rawHighlights.length > 0 ? rawHighlights : [...defaultPartner.highlights],
    partnerUrl,
    ctaLabel: clampString(raw.partnerCtaLabel, 100, defaultPartner.ctaLabel),
  };

  return {
    socialLinks: {
      telegramHandle,
      telegramUrl,
      instagramHandle,
      instagramUrl,
      signalRoomTagline,
    },
    partners: [primaryPartner],
    updatedBy: clampString(raw.updatedBy, 160, 'alex.p.minea@gmail.com'),
    updatedAtIso,
  };
}

export function buildPublicSiteConfigPayload(input: {
  socialLinks: SocialLinksConfig;
  partners: PartnerBroker[];
  updatedBy: string;
}): PublicSiteConfigFirestorePayload {
  const defaultPartner = DEFAULT_PARTNER_BROKERS[0];
  const primary = input.partners[0] ?? defaultPartner;

  const normalizedHighlights = (Array.isArray(primary.highlights)
    ? primary.highlights
    : defaultPartner.highlights
  )
    .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
    .map((h) => h.trim().slice(0, 220))
    .slice(0, 8);

  const safeUpdatedBy = clampString(
    input.updatedBy.toLowerCase(),
    160,
    'alex.p.minea@gmail.com'
  );

  return {
    id: 'public_site',
    telegramHandle:
      normalizeSocialHandle(input.socialLinks.telegramHandle).slice(0, 80) ||
      DEFAULT_SOCIAL_LINKS.telegramHandle,
    telegramUrl: sanitizeExternalUrl(input.socialLinks.telegramUrl).slice(0, 300),
    instagramHandle: (() => {
      const h = normalizeSocialHandle(input.socialLinks.instagramHandle).slice(0, 80);
      return !h || isLegacySafetradeValue(h) ? DEFAULT_SOCIAL_LINKS.instagramHandle : h;
    })(),
    instagramUrl: (() => {
      const u = sanitizeExternalUrl(input.socialLinks.instagramUrl).slice(0, 300);
      return isLegacySafetradeValue(u) ? DEFAULT_SOCIAL_LINKS.instagramUrl : u;
    })(),
    signalRoomTagline: clampString(
      input.socialLinks.signalRoomTagline,
      240,
      DEFAULT_SOCIAL_LINKS.signalRoomTagline
    ),
    partnerId: sanitizePartnerId(primary.id),
    partnerCategoryTitle: clampString(
      primary.categoryTitle,
      140,
      defaultPartner.categoryTitle
    ),
    partnerName: clampString(primary.name, 120, defaultPartner.name),
    partnerMinDepositLabel: clampString(
      primary.minDepositLabel,
      140,
      defaultPartner.minDepositLabel
    ),
    partnerPlatforms: clampString(primary.platforms, 180, defaultPartner.platforms),
    partnerRegulationNote: clampString(
      primary.regulationNote,
      220,
      defaultPartner.regulationNote
    ),
    partnerHighlights:
      normalizedHighlights.length > 0
        ? normalizedHighlights
        : [...defaultPartner.highlights],
    partnerUrl:
      sanitizeExternalUrl(primary.partnerUrl).slice(0, 300) || defaultPartner.partnerUrl,
    partnerCtaLabel: clampString(primary.ctaLabel, 100, defaultPartner.ctaLabel),
    updatedBy: safeUpdatedBy,
  };
}
