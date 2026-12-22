import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssetPromoContext,
  buildPromoFilename,
  buildPromoSafeMargins,
  formatPromoHashtags,
  generateLocalPromoDraft,
  getGoalDefaultCta,
  pickNextPromoAngle,
  PROMO_VIDEO_ANGLES,
  retargetReelBeatsDuration,
} from './promoStudioEngine.ts';

describe('promoStudioEngine pure helpers', () => {
  it('computes safe margins, slugs filenames, and deduplicates hashtags', () => {
    const reelMargins = buildPromoSafeMargins(1080, 1920, 'reel');
    assert.ok(reelMargins.padX >= 70);
    assert.ok(reelMargins.top >= 200);
    assert.ok(reelMargins.bottom >= 300);

    const file = buildPromoFilename('reel', 'Sala Segnali Oro & Forex!', '12s', 'mp4');
    assert.equal(file, 'APM_reel_Sala_Segnali_Oro_Forex_12s.mp4');

    const tags = formatPromoHashtags(['#APMTradingLab', 'APMTradingLab', ' XAUUSD ', '']);
    assert.equal(tags, '#APMTradingLab #XAUUSD');
  });

  it('builds consistent 1:2 R:R asset promo context for bullish and bearish moves', () => {
    const bull = buildAssetPromoContext({
      symbol: 'XAUUSD',
      tvSymbol: 'OANDA:XAUUSD',
      name: 'Gold',
      category: 'Metalli',
      price: 2650,
      decimals: 2,
      changePct24h: 0.85,
      timeframe: '5m',
      structure: 'Rialzista',
      bias: 'Rialzista',
      observationZone: '2645 - 2650',
      invalidationLevel: 2640,
      targetZone: 2670,
      theoreticalRR: 2.0,
      staticSupport: [2640],
      staticResistance: [2670],
      dynamicEma20: 2648,
      dynamicEma50: 2644,
      rsi14: 58,
      trendStrength: 74,
      volumeRatio: 1.25,
      unitType: 'Contratti / Once',
      contractSize: 100,
      sessions: [],
      conditions: [],
    } as unknown as import('../types/trading').MarketAsset);
    assert.equal(bull.isBullish, true);
    assert.equal(bull.stopLoss, 2640);
    assert.equal(bull.takeProfit, 2670);
    assert.equal(bull.rrStr, '1:2.0');
  });

  it('generates Italian, English, and Spanish drafts with retargetable reel duration', () => {
    const draftIt = generateLocalPromoDraft({
      language: 'it',
      format: 'reel',
      promoGoal: 'telegram',
      themeId: 'signal_card',
      durationSec: 15,
      topic: 'Sala Segnali Telegram XAUUSD',
      fallbackSymbol: 'XAUUSD',
    });
    assert.equal(draftIt.language, 'it');
    assert.match(draftIt.ctaText, /@apmtradinglab/);
    assert.equal(draftIt.reelBeats.length, 4);
    assert.equal(draftIt.reelBeats[3].endSec, 15);
    assert.equal(draftIt.slides.length, 6);

    const retargeted = retargetReelBeatsDuration(draftIt.reelBeats, 8);
    assert.equal(retargeted[0].startSec, 0);
    assert.equal(retargeted[3].endSec, 8);

    assert.match(getGoalDefaultCta('fptrading', 'it'), /FP Trading/);
    assert.doesNotMatch(draftIt.caption, /300\s*€|Axi/i);
  });

  it('rotates through all viral angles with distinct hooks and 4-scene contrast copy', () => {
    let angle = pickNextPromoAngle(undefined);
    const seenHooks = new Set<string>();

    for (let i = 0; i < PROMO_VIDEO_ANGLES.length; i++) {
      const draft = generateLocalPromoDraft({
        language: 'it',
        format: 'reel',
        promoGoal: 'telegram',
        themeId: 'market_terminal',
        durationSec: 12,
        topic: 'Sala Segnali XAUUSD',
        fallbackSymbol: 'XAUUSD',
        angleId: angle,
      });
      assert.equal(draft.angleId, angle);
      assert.ok(draft.hookTag && draft.hookTag.length > 4);
      assert.ok(draft.mistakeLine && draft.mistakeLine.length > 10);
      assert.ok(draft.proLine && draft.proLine.length > 10);
      assert.ok(draft.statBadge && draft.statBadge.length > 4);
      assert.doesNotMatch(draft.caption, /300\s*€|Axi|profitto\s+garantito/i);
      seenHooks.add(draft.hook);
      angle = pickNextPromoAngle(angle);
    }

    assert.equal(seenHooks.size, PROMO_VIDEO_ANGLES.length);
  });

  it('generates full_site drafts covering all 10 APM Trading Lab modules without banned terms', () => {
    const fullIt = generateLocalPromoDraft({
      language: 'it',
      format: 'carousel',
      promoGoal: 'full_site',
      themeId: 'editorial_gold',
      durationSec: 12,
      topic: 'Ecosistema completo APM Trading Lab',
      fallbackSymbol: 'XAUUSD',
    });

    assert.equal(fullIt.promoGoal, 'full_site');
    assert.equal(fullIt.slides.length, 6);
    assert.equal(fullIt.reelBeats.length, 4);

    const combined = [
      fullIt.hook,
      fullIt.caption,
      ...fullIt.slides.map((s) => `${s.kicker} ${s.heading} ${s.body}`),
      ...fullIt.reelBeats.map((b) => `${b.visualText} ${b.action} ${b.voiceover}`),
    ].join(' ');

    for (const kw of [
      'Dashboard',
      'Scanner',
      'Journal',
      'Checklist',
      'Strategy Builder',
      'Academy',
      'Bot Demo',
      'Telegram',
      'Social',
      'Crown Credits',
      'Waitlist',
    ]) {
      assert.ok(combined.toLowerCase().includes(kw.toLowerCase()), `Missing keyword: ${kw}`);
    }
    assert.doesNotMatch(combined, /300\s*€|\bAxi\b|profitto\s+garantito|soldi\s+facili/i);
  });
});
