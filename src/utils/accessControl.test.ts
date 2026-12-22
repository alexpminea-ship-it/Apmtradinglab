import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LAUNCH_CONFIG,
  canAccessMarket,
  canAccessSection,
  filterAssetsByLaunchAccess,
  sanitizeLaunchConfig,
} from './accessControl';
import { MARKET_ASSETS } from '../data/marketData';
import type { AppLaunchConfig } from '../types/trading';
import {
  encodeDelegatedEmailId,
  isPreauthorizedDelegatedEmail,
  normalizeDelegateEmail,
} from './admin';

describe('accessControl - Pre-launch & Full Launch gating', () => {
  const partialConfig: AppLaunchConfig = {
    id: 'launch',
    fullLaunch: false,
    unlockedSections: ['analisi', 'academy'],
    unlockedMarkets: ['Forex', 'Metalli'],
    updatedBy: 'alex.p.minea@gmail.com',
    updatedAtIso: '2026-12-13T00:00:00.000Z',
  };

  it('blocks unregistered visitors from trading and admin sections while keeping waitlist, academy, broker disclosure, account, and legal open', () => {
    const ctx = {
      isOwner: false,
      hasPrelaunchAccess: false,
      launchConfig: partialConfig,
    };

    assert.equal(canAccessSection('dashboard', ctx), true);
    assert.equal(canAccessSection('waitlist', ctx), true);
    assert.equal(canAccessSection('academy', ctx), true);
    assert.equal(canAccessSection('broker', ctx), true);
    assert.equal(canAccessSection('account', ctx), true);
    assert.equal(canAccessSection('legale', ctx), true);

    assert.equal(canAccessSection('analisi', ctx), false);
    assert.equal(canAccessSection('calcolatore', ctx), true);
    assert.equal(canAccessSection('strategia', ctx), false);
    assert.equal(canAccessSection('journal', ctx), false);
    assert.equal(canAccessSection('impostazioni', ctx), false);
    assert.equal(canAccessSection('owner', ctx), false);
    assert.equal(canAccessSection('bot', ctx), false);

    assert.equal(canAccessMarket('Tutti', ctx), false);
    assert.equal(canAccessMarket('Forex', ctx), false);
    assert.equal(filterAssetsByLaunchAccess(MARKET_ASSETS, ctx).length, 0);
  });

  it('allows waitlist-registered users to see only selected sections and selected market categories in pre-launch', () => {
    const ctx = {
      isOwner: false,
      hasPrelaunchAccess: true,
      launchConfig: partialConfig,
    };

    assert.equal(canAccessSection('analisi', ctx), true);
    assert.equal(canAccessSection('academy', ctx), true);
    assert.equal(canAccessSection('broker', ctx), true);
    assert.equal(canAccessSection('social', ctx), false);
    assert.equal(canAccessSection('calcolatore', ctx), true);
    assert.equal(canAccessSection('strategia', ctx), false);
    assert.equal(canAccessSection('journal', ctx), false);
    assert.equal(canAccessSection('owner', ctx), false);
    assert.equal(canAccessSection('bot', ctx), false);

    assert.equal(canAccessMarket('Tutti', ctx), true);
    assert.equal(canAccessMarket('Forex', ctx), true);
    assert.equal(canAccessMarket('Metalli', ctx), true);
    assert.equal(canAccessMarket('Crypto', ctx), false);
    assert.equal(canAccessMarket('Azioni', ctx), false);
    assert.equal(canAccessMarket('Materie Prime', ctx), false);

    const visibleAssets = filterAssetsByLaunchAccess(MARKET_ASSETS, ctx);
    assert.ok(visibleAssets.length > 0);
    assert.ok(
      visibleAssets.every(
        (a) => a.category === 'Forex' || a.category === 'Metalli'
      )
    );
  });

  it('unlocks all sections and all market categories for everyone when fullLaunch is active', () => {
    const fullConfig: AppLaunchConfig = {
      ...partialConfig,
      fullLaunch: true,
    };
    const ctx = {
      isOwner: false,
      hasPrelaunchAccess: false,
      launchConfig: fullConfig,
    };

    assert.equal(canAccessSection('analisi', ctx), true);
    assert.equal(canAccessSection('calcolatore', ctx), true);
    assert.equal(canAccessSection('strategia', ctx), true);
    assert.equal(canAccessSection('journal', ctx), true);
    assert.equal(canAccessSection('social', ctx), true);
    assert.equal(canAccessSection('academy', ctx), true);
    assert.equal(canAccessSection('broker', ctx), true);
    assert.equal(canAccessSection('impostazioni', ctx), false);
    assert.equal(canAccessSection('owner', ctx), false);
    assert.equal(canAccessSection('bot', ctx), false);

    assert.equal(canAccessMarket('Crypto', ctx), true);
    assert.equal(canAccessMarket('Azioni', ctx), true);
    assert.equal(
      filterAssetsByLaunchAccess(MARKET_ASSETS, ctx).length,
      MARKET_ASSETS.length
    );
  });

  it('grants verified owner unconditional access even in pre-launch', () => {
    const ctx = {
      isOwner: true,
      hasPrelaunchAccess: false,
      launchConfig: {
        ...DEFAULT_LAUNCH_CONFIG,
        unlockedSections: [],
        unlockedMarkets: [],
      },
    };

    assert.equal(canAccessSection('owner', ctx), true);
    assert.equal(canAccessSection('bot', ctx), true);
    assert.equal(canAccessSection('impostazioni', ctx), true);
    assert.equal(canAccessSection('analisi', ctx), true);
    assert.equal(canAccessSection('journal', ctx), true);
    assert.equal(canAccessMarket('Crypto', ctx), true);
    assert.equal(
      filterAssetsByLaunchAccess(MARKET_ASSETS, ctx).length,
      MARKET_ASSETS.length
    );
  });

  it('sanitizeLaunchConfig filters invalid values and enforces unique bounds', () => {
    const sanitized = sanitizeLaunchConfig({
      fullLaunch: false,
      unlockedSections: ['analisi', 'invalid_sec' as never, 'analisi'],
      unlockedMarkets: ['Crypto', 'InvalidMarket' as never, 'Crypto'],
    });
    assert.deepEqual(sanitized.unlockedSections, ['analisi']);
    assert.deepEqual(sanitized.unlockedMarkets, ['Crypto']);
  });

  it('grants delegated viewer full-site access, owner panel, and bot while keeping impostazioni owner-only', () => {
    const ctx = {
      isOwner: false,
      isDelegatedViewer: true,
      hasPrelaunchAccess: false,
      launchConfig: {
        ...DEFAULT_LAUNCH_CONFIG,
        fullLaunch: false,
        unlockedSections: [],
        unlockedMarkets: [],
      },
    };

    assert.equal(canAccessSection('owner', ctx), true);
    assert.equal(canAccessSection('bot', ctx), true);
    assert.equal(canAccessSection('analisi', ctx), true);
    assert.equal(canAccessSection('calcolatore', ctx), true);
    assert.equal(canAccessSection('strategia', ctx), true);
    assert.equal(canAccessSection('journal', ctx), true);
    assert.equal(canAccessSection('social', ctx), true);
    assert.equal(canAccessSection('impostazioni', ctx), false);

    assert.equal(canAccessMarket('Crypto', ctx), true);
    assert.equal(canAccessMarket('Azioni', ctx), true);
    assert.equal(
      filterAssetsByLaunchAccess(MARKET_ASSETS, ctx).length,
      MARKET_ASSETS.length
    );
  });
});

describe('admin - delegated email normalization and encoding', () => {
  it('normalizeDelegateEmail trims, lowercases, and rejects invalid inputs', () => {
    assert.equal(
      normalizeDelegateEmail('  Mario.Rossi+1@Example.COM  '),
      'mario.rossi+1@example.com'
    );
    assert.equal(normalizeDelegateEmail(''), null);
    assert.equal(normalizeDelegateEmail('not-an-email'), null);
    assert.equal(normalizeDelegateEmail('bad!char@example.com'), null);
    assert.equal(normalizeDelegateEmail('a@b.c'), null);
    assert.equal(normalizeDelegateEmail(`${'a'.repeat(155)}@example.com`), null);
  });

  it('encodeDelegatedEmailId is deterministic, Firestore-ID-safe, and injective across special characters', () => {
    const samples = [
      'a.b@example.com',
      'a_b@example.com',
      'a-b@example.com',
      'a+b@example.com',
      'a_D_b@example.com',
      'a_H_b@example.com',
      'a_P_b@example.com',
      'a_A_b@example.com',
    ];
    const encoded = samples.map((email) => encodeDelegatedEmailId(email));
    for (const id of encoded) {
      assert.match(id, /^[a-zA-Z0-9_-]+$/);
    }
    assert.equal(new Set(encoded).size, samples.length);
    assert.equal(
      encodeDelegatedEmailId('  Mario.Rossi@Example.com '),
      encodeDelegatedEmailId('mario.rossi@example.com')
    );
  });

  it('isPreauthorizedDelegatedEmail matches preauthorized friends case-insensitively', () => {
    assert.equal(
      isPreauthorizedDelegatedEmail('riccardocavallantirc@gmail.com'),
      true
    );
    assert.equal(
      isPreauthorizedDelegatedEmail('  RiccardoCavallantiRC@Gmail.COM '),
      true
    );
    assert.equal(
      isPreauthorizedDelegatedEmail('qwertypaolo27@gmail.com'),
      true
    );
    assert.equal(
      isPreauthorizedDelegatedEmail('  QwertyPaolo27@Gmail.COM '),
      true
    );
    assert.equal(isPreauthorizedDelegatedEmail('other@gmail.com'), false);
  });
});
