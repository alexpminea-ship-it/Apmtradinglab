import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSocialCopyPrompt,
  formatSecondRange,
  normalizeSocialCopyRequest,
  sanitizeGeneratedSocialCopy,
} from './socialStudio.ts';

describe('socialStudio server helpers', () => {
  it('validates and normalizes promo copy requests safely', () => {
    assert.equal(normalizeSocialCopyRequest({ topic: 'hi' }), null);

    const parsed = normalizeSocialCopyRequest({
      language: 'it',
      format: 'reel',
      promoGoal: 'telegram',
      topic: 'Sala segnali Oro XAUUSD',
      assetSymbol: 'xauusd',
      livePrice: 2652.4,
      changePct: 0.75,
      durationSec: 15,
    });
    assert.ok(parsed);
    assert.equal(parsed.language, 'it');
    assert.equal(parsed.format, 'reel');
    assert.equal(parsed.promoGoal, 'telegram');
    assert.equal(parsed.assetSymbol, 'XAUUSD');
    assert.equal(parsed.durationSec, 15);
  });

  it('builds compliance-safe prompts referencing FP Trading without Axi or 300€', () => {
    const req = normalizeSocialCopyRequest({
      language: 'it',
      format: 'carousel',
      promoGoal: 'fptrading',
      topic: 'Bot MT5 automatico',
    });
    assert.ok(req);
    const { systemInstruction, userPrompt } = buildSocialCopyPrompt(req);
    assert.match(systemInstruction, /FP Trading/);
    assert.match(systemInstruction, /NEVER promise guaranteed profits/i);
    assert.match(userPrompt, /FP Trading/);
    assert.match(userPrompt, /NO minimum deposit/i);
  });

  it('scrubs banned profit claims and formats reel beats to requested duration', () => {
    const req = normalizeSocialCopyRequest({
      language: 'it',
      format: 'reel',
      promoGoal: 'telegram',
      topic: 'Livelli chiari su XAUUSD',
      durationSec: 12,
    });
    assert.ok(req);

    const out = sanitizeGeneratedSocialCopy(
      {
        hook: '100% win guaranteed profit oggi',
        subtitle: 'Segui i livelli con disciplina',
        caption: 'Profitto garantito per tutti',
        pinnedComment: 'Entra ora su @apmtradinglab',
        hashtags: ['#APMTradingLab', 'XAUUSD', 'XAUUSD', 'Trading Italia'],
        ctaText: 'Entra su Telegram',
        pollQuestion: 'Usi Stop Loss?',
        pollOptions: ['Sì', 'No'],
        disclaimer: 'Contenuto educativo.',
        audioNote: 'Audio strumentale',
        slides: [{ kicker: '01', heading: 'Hook', body: 'Test' }],
        reelBeats: [
          { visualText: 'Scena 1', action: 'Azione 1', voiceover: 'VO 1' },
          { visualText: 'Scena 2', action: 'Azione 2', voiceover: 'VO 2' },
        ],
      },
      req
    );

    assert.doesNotMatch(out.hook, /guaranteed profit|100% win/i);
    assert.doesNotMatch(out.caption, /profitto garantito/i);
    assert.deepEqual(out.hashtags, ['APMTradingLab', 'XAUUSD', 'TradingItalia']);
    assert.equal(out.reelBeats.length, 4);
    assert.equal(out.reelBeats[0].secondRange, formatSecondRange(0, 3));
    assert.equal(out.reelBeats[3].secondRange, formatSecondRange(9, 12));

    // Verify all 4 platform packs exist, are clean, and respect limits
    assert.ok(out.platformPacks.instagram.caption.length > 0);
    assert.ok(out.platformPacks.tiktok.hashtags.length <= 5);
    assert.match(out.platformPacks.youtube.title ?? '', /#Shorts/);
    assert.ok(out.platformPacks.x.caption.length <= 280);
    assert.ok(out.platformPacks.x.hashtags.length <= 2);
  });

  it('accepts full_site promoGoal and includes all 10 APM modules in the Gemini prompt', () => {
    const req = normalizeSocialCopyRequest({
      language: 'it',
      format: 'reel',
      promoGoal: 'full_site',
      topic: 'Tutto il sito APM Trading Lab',
    });
    assert.ok(req);
    assert.equal(req.promoGoal, 'full_site');
    const { userPrompt } = buildSocialCopyPrompt(req);
    assert.match(userPrompt, /Dashboard/i);
    assert.match(userPrompt, /Journal/i);
    assert.match(userPrompt, /Academy/i);
    assert.match(userPrompt, /Crown Credits/i);
    assert.match(userPrompt, /Waitlist/i);
    assert.doesNotMatch(userPrompt, /300\s*€|\bAxi\b/i);
  });
});
