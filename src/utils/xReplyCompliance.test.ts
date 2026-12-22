import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildXSearchUrls,
  classifyXUrl,
  computeXWeightedLength,
  evaluateXReplyCompliance,
  mergeBotVerdict,
  sanitizeXUrl,
} from './xReplyCompliance.ts';

describe('xReplyCompliance', () => {
  it('allows only x.com/twitter.com HTTPS/HTTP URLs and normalizes them to https://x.com', () => {
    assert.equal(
      sanitizeXUrl('https://twitter.com/apmtradinglab/status/1899999999999999999?s=20'),
      'https://x.com/apmtradinglab/status/1899999999999999999'
    );
    assert.equal(sanitizeXUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeXUrl('https://evil-example.com/apmtradinglab'), null);
    assert.equal(sanitizeXUrl('https://x.com.evil.com/user'), null);
  });

  it('classifies X posts vs profile pages and rejects reserved system paths', () => {
    const post = classifyXUrl('https://x.com/GoldAnalyst/status/1845678901234567890');
    assert.ok(post);
    assert.equal(post.kind, 'post');
    assert.equal(post.handle, '@GoldAnalyst');

    const page = classifyXUrl('https://twitter.com/fxstreetnews');
    assert.ok(page);
    assert.equal(page.kind, 'page');
    assert.equal(page.handle, '@fxstreetnews');

    assert.equal(classifyXUrl('https://x.com/settings'), null);
    assert.equal(classifyXUrl('https://x.com/home'), null);
  });

  it('builds safe live, top, and user search URLs on x.com', () => {
    const urls = buildXSearchUrls('XAUUSD risk management', 'en');
    assert.match(urls.livePostsUrl, /^https:\/\/x\.com\/search\?/);
    assert.match(urls.livePostsUrl, /f=live/);
    assert.match(urls.topPostsUrl, /f=top/);
    assert.match(urls.pagesUrl, /f=user/);
    assert.match(decodeURIComponent(urls.livePostsUrl), /lang:en/);
  });

  it('approves clean, short educational replies', () => {
    const res = evaluateXReplyCompliance(
      'Great breakdown on XAUUSD. Sizing each trade to 1% max risk before placing the stop loss makes emotional swings much easier to manage.'
    );
    assert.equal(res.ok, true);
    assert.equal(res.verdict, 'APPROVATO');
    assert.equal(res.violations.length, 0);
  });

  it('blocks profit promises, DM signal spam, wrong PU Prime entity, and legacy domain', () => {
    assert.equal(
      evaluateXReplyCompliance('Guaranteed profit! DM me for signals and 100% win rate!').verdict,
      'BLOCCATO'
    );
    assert.equal(
      evaluateXReplyCompliance('PU Prime Saint Lucia 2023-00231 offers zero rischio').verdict,
      'BLOCCATO'
    );
    assert.equal(
      evaluateXReplyCompliance('Check https://apmtradinglab.com for free setups').verdict,
      'BLOCCATO'
    );
  });

  it('warns on PU Prime mention without full St. Vincent disclosure and accepts accurate disclosure', () => {
    const incomplete = evaluateXReplyCompliance(
      'We track market charts alongside PU Prime demo accounts for educational study.'
    );
    assert.equal(incomplete.verdict, 'CAUTELA');

    const accurate = evaluateXReplyCompliance(
      'Educational note: PU Prime LLC (St. Vincent, reg. 271 LLC 2020) is non-EU/CONSOB; CFD trading carries high risk.'
    );
    assert.equal(accurate.verdict, 'APPROVATO');
  });

  it('blocks replies exceeding 280 weighted X chars and counts URLs as max 23 chars', () => {
    const longUrl = 'https://apm-trading-lab.ai.studio/academy/module-1/very-long-educational-slug-here';
    assert.ok(computeXWeightedLength(longUrl) <= 23);
    const tooLong = 'A'.repeat(285);
    assert.equal(evaluateXReplyCompliance(tooLong).verdict, 'BLOCCATO');
  });

  it('never lets lenient AI verdict override a deterministic BLOCCATO verdict', () => {
    assert.equal(mergeBotVerdict('BLOCCATO', 'APPROVATO'), 'BLOCCATO');
    assert.equal(mergeBotVerdict('CAUTELA', 'APPROVATO'), 'CAUTELA');
    assert.equal(mergeBotVerdict('APPROVATO', 'CAUTELA'), 'CAUTELA');
    assert.equal(mergeBotVerdict('APPROVATO', 'BLOCCATO'), 'BLOCCATO');
  });
});
