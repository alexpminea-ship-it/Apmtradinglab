import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssetPromoContext,
  generateLocalPromoDraft,
} from './promoStudioEngine.ts';
import {
  applySingleBotOptimization,
  auditReelWithBotSquad,
  buildPlatformCopyPacks,
  optimizeDraftWithAllBots,
  scanAntiBanViolations,
  scrubAntiBanText,
} from './reelBotAnalyzer.ts';

describe('reelBotAnalyzer 6-bot squad & multi-platform anti-ban engine', () => {
  it('detects and scrubs anti-ban risky phrases and obsolete broker mentions', () => {
    const dirty = 'Profitto garantito 100% win su Axi con 300€! Scrivimi su whatsapp per soldi facili.';
    const flagged = scanAntiBanViolations(dirty);
    assert.ok(flagged.length >= 4);

    const cleaned = scrubAntiBanText(dirty);
    assert.doesNotMatch(cleaned, /profitto garantito|100% win|soldi facili|whatsapp|300\s*€|\bAxi\b/i);
    assert.match(cleaned, /FP Trading/);
  });

  it('builds tailored ready-to-post packs for Instagram, TikTok, YouTube Shorts, and X <= 280 chars', () => {
    const ctx = buildAssetPromoContext(undefined, 'XAUUSD');
    const draft = generateLocalPromoDraft({
      language: 'it',
      format: 'reel',
      promoGoal: 'telegram',
      themeId: 'market_terminal',
      durationSec: 12,
      topic: 'Sala Segnali XAUUSD con livelli chiari Entry, SL, TP',
      fallbackSymbol: 'XAUUSD',
    });

    const packs = buildPlatformCopyPacks(draft, ctx);
    assert.ok(packs.instagram.caption.length > 40);
    assert.ok(packs.instagram.hashtags.length >= 4 && packs.instagram.hashtags.length <= 8);

    assert.ok(packs.tiktok.hashtags.length >= 3 && packs.tiktok.hashtags.length <= 5);

    assert.ok(packs.youtube.title && packs.youtube.title.length <= 90);
    assert.match(packs.youtube.title ?? '', /#Shorts/);
    assert.match(packs.youtube.caption, /Disclaimer:/);

    assert.ok(packs.x.caption.length > 0 && packs.x.caption.length <= 280);
    assert.ok(packs.x.threadReply && packs.x.threadReply.length <= 280);
    assert.ok(packs.x.hashtags.length <= 2);
  });

  it('triggers VETO on risky content and lifts VETO + boosts score via 6-bot auto-optimize', () => {
    const ctx = buildAssetPromoContext(undefined, 'XAUUSD');
    const badDraft = generateLocalPromoDraft({
      language: 'it',
      format: 'reel',
      promoGoal: 'telegram',
      themeId: 'editorial_gold',
      durationSec: 8,
      topic: 'Segnali',
      fallbackSymbol: 'XAUUSD',
    });
    badDraft.hook = 'Ciao oggi parliamo di profitto garantito 100% win';
    badDraft.caption = 'Soldi facili senza rischi su Axi';
    badDraft.pinnedComment = '';
    badDraft.platformPacks = buildPlatformCopyPacks(
      { ...badDraft, hook: 'Profitto garantito', subtitle: 'zero rischio' },
      ctx
    );

    const before = auditReelWithBotSquad(badDraft, ctx);
    assert.equal(before.bots.length, 6);
    assert.equal(before.hasVeto, true);
    assert.equal(before.readyToPublish, false);

    // Per-bot fix clears compliance veto
    const fixedCompliance = applySingleBotOptimization(badDraft, 'compliance_shield', ctx);
    const afterCompliance = auditReelWithBotSquad(fixedCompliance, ctx);
    assert.equal(afterCompliance.hasVeto, false);

    // Full 6-bot optimization raises overall score and upgrades candle theme
    const optimized = optimizeDraftWithAllBots(badDraft, ctx);
    const afterAll = auditReelWithBotSquad(optimized, ctx);
    assert.equal(afterAll.hasVeto, false);
    assert.ok(afterAll.overallScore >= 85);
    assert.ok(optimized.themeId === 'market_terminal' || optimized.themeId === 'signal_card');
    assert.equal(afterAll.readyToPublish, true);
  });

  it('generates anti-ban multi-platform packs covering all 10 APM pillars for full_site', () => {
    const ctx = buildAssetPromoContext(undefined, 'XAUUSD');
    const draft = generateLocalPromoDraft({
      language: 'it',
      format: 'reel',
      promoGoal: 'full_site',
      themeId: 'editorial_gold',
      durationSec: 12,
      topic: 'Ecosistema completo APM Trading Lab',
      fallbackSymbol: 'XAUUSD',
    });

    const packs = buildPlatformCopyPacks(draft, ctx);
    draft.platformPacks = packs;

    assert.match(packs.instagram.caption, /Dashboard Multi-Conto/i);
    assert.match(packs.instagram.caption, /Crown Credits/i);
    assert.match(packs.instagram.caption, /Waitlist/i);
    assert.match(packs.youtube.caption, /Strategy Builder/i);
    assert.match(packs.youtube.caption, /Disclaimer:/);
    assert.ok(packs.x.caption.length > 0 && packs.x.caption.length <= 280);
    assert.ok(packs.x.threadReply && packs.x.threadReply.length <= 280);

    const report = auditReelWithBotSquad(draft, ctx);
    assert.equal(report.hasVeto, false);
    assert.ok(report.overallScore >= 80);

    const hookFixed = applySingleBotOptimization(draft, 'hook_master', ctx);
    assert.match(hookFixed.hook, /10|sito|ecosistema|apm/i);
  });
});
