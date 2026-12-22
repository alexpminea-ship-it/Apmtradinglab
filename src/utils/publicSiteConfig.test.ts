import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_PARTNER_BROKERS } from '../data/marketData.ts';
import {
  buildPublicSiteConfigPayload,
  sanitizePublicSiteConfigDoc,
} from './publicSiteConfig.ts';
import { DEFAULT_SOCIAL_LINKS } from './socialLinks.ts';

test('buildPublicSiteConfigPayload produces Firestore-valid bounded fields and sanitizes URLs', () => {
  const payload = buildPublicSiteConfigPayload({
    socialLinks: {
      telegramHandle: 'midas_room',
      telegramUrl: 't.me/midas_room',
      instagramHandle: 'safetradeit',
      instagramUrl: 'https://www.instagram.com/safetradeit',
      signalRoomTagline: '  Sala Segnali Ufficiale  ',
    },
    partners: [
      {
        ...DEFAULT_PARTNER_BROKERS[0],
        name: 'PU Prime — Ufficiale',
        partnerUrl: 'https://www.puprime.partners/forex-trading-account/?affid=MTQ3MTI3NA==',
        highlights: Array.from({ length: 12 }, (_, i) => `Punto ${i + 1}`),
      },
    ],
    updatedBy: 'Alex.P.Minea@Gmail.com',
  });

  assert.equal(payload.id, 'public_site');
  assert.equal(payload.telegramHandle, '@midas_room');
  assert.equal(payload.telegramUrl, 'https://t.me/midas_room');
  assert.equal(payload.instagramHandle, '@apmtradinglab');
  assert.equal(payload.instagramUrl, 'https://www.instagram.com/apmtradinglab/');
  assert.equal(payload.signalRoomTagline, 'Sala Segnali Ufficiale');
  assert.equal(payload.partnerHighlights.length, 8);
  assert.equal(payload.updatedBy, 'alex.p.minea@gmail.com');
});

test('sanitizePublicSiteConfigDoc round-trips Owner public settings cleanly for all visitors', () => {
  const payload = buildPublicSiteConfigPayload({
    socialLinks: {
      ...DEFAULT_SOCIAL_LINKS,
      telegramHandle: 'MIDAS MARKET',
      telegramUrl: 'https://t.me/MidasMarketBot',
      signalRoomTagline: 'Canale verificato MIDAS MARKET',
    },
    partners: [
      {
        ...DEFAULT_PARTNER_BROKERS[0],
        ctaLabel: 'Registrati su PU Prime',
      },
    ],
    updatedBy: 'alex.p.minea@gmail.com',
  });

  const hydrated = sanitizePublicSiteConfigDoc(
    payload as unknown as Record<string, unknown>,
    '2026-12-21T12:00:00.000Z'
  );

  assert.equal(hydrated.socialLinks.telegramHandle, 'MIDAS MARKET');
  assert.equal(hydrated.socialLinks.telegramUrl, 'https://t.me/MidasMarketBot');
  assert.equal(hydrated.socialLinks.signalRoomTagline, 'Canale verificato MIDAS MARKET');
  assert.equal(hydrated.partners.length, 1);
  assert.equal(hydrated.partners[0].ctaLabel, 'Registrati su PU Prime');
  assert.equal(hydrated.updatedAtIso, '2026-12-21T12:00:00.000Z');
});
