import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractXUrlsFromText,
  filterVerifiedXCitations,
  normalizeXAnalyzeRequest,
  normalizeXSearchRequest,
  sanitizeSmartKitPayload,
  sanitizeXSearchOpportunities,
} from './socialXReplies.ts';

describe('socialXReplies server helpers', () => {
  it('normalizes search and analyze requests with safe defaults and X URL validation', () => {
    const req = normalizeXSearchRequest({
      query: '  gold   xauusd  ',
      mode: 'posts',
      language: 'it',
      tone: 'domanda',
    });
    assert.equal(req.query, 'gold xauusd');
    assert.equal(req.mode, 'posts');
    assert.equal(req.language, 'it');
    assert.equal(req.tone, 'domanda');
    assert.equal(req.useLiveWebSearch, false);

    const badUrl = normalizeXAnalyzeRequest({
      postUrl: 'https://phishing.example.com/status/123456',
      postText: 'Gold reaction after CPI',
      language: 'en',
    });
    assert.equal(badUrl.postUrl, null);
    assert.equal(badUrl.authorHandle, '@utente_x');

    const goodUrl = normalizeXAnalyzeRequest({
      postUrl: 'https://twitter.com/MacroTrader/status/1890001234567890123',
      postText: 'Gold test of key support',
    });
    assert.equal(goodUrl.postUrl, 'https://x.com/MacroTrader/status/1890001234567890123');
    assert.equal(goodUrl.authorHandle, '@MacroTrader');
  });

  it('filters verified X citations strictly and ignores @apmtradinglab self links and non-X hosts', () => {
    const citations = [
      { url: 'https://evil.com/x', title: 'Evil' },
      { url: 'https://x.com/apmtradinglab', title: 'Self' },
      { url: 'https://x.com/GoldAnalyst/status/1890001234567890123', title: 'Gold post' },
      { url: 'https://twitter.com/fxstreetnews', title: 'FXStreet' },
      { url: 'https://x.com/settings', title: 'Settings' },
    ];
    const postsOnly = filterVerifiedXCitations(citations, 'posts');
    assert.equal(postsOnly.length, 1);
    assert.equal(postsOnly[0].kind, 'post');
    assert.equal(postsOnly[0].handle, '@GoldAnalyst');

    const both = filterVerifiedXCitations(citations, 'both');
    assert.equal(both.length, 2);
  });

  it('extracts deduplicated X URLs safely from grounded text', () => {
    const hits = extractXUrlsFromText(
      'Check https://twitter.com/fxnews/status/1890001234567890123. And duplicate https://x.com/fxnews/status/1890001234567890123!'
    );
    assert.equal(hits.length, 1);
    assert.equal(hits[0].url, 'https://x.com/fxnews/status/1890001234567890123');
  });

  it('drops hallucinated/ungrounded URLs and enforces deterministic VETO over lenient AI verdicts', () => {
    const verified = [
      {
        url: 'https://x.com/GoldAnalyst/status/1890001234567890123',
        title: 'Gold post',
        kind: 'post' as const,
        handle: '@GoldAnalyst',
      },
    ];
    const opportunities = sanitizeXSearchOpportunities(
      [
        {
          url: 'https://x.com/FakeInventedAccount/status/9999999999999999999',
          summaryIt: 'Fake post',
          relevanceScore: 95,
          suggestedReply: 'Nice post!',
          saferRewrite: 'Nice post!',
          verdict: 'APPROVATO',
          botReviews: [],
        },
        {
          url: 'https://x.com/GoldAnalyst/status/1890001234567890123',
          summaryIt: 'Post reale su gestione rischio oro',
          relevanceScore: 120,
          suggestedReply: 'Guaranteed profit! DM me for signals right now!',
          saferRewrite: 'Clear reminder: sizing risk to 1% makes volatile sessions easier to handle.',
          verdict: 'APPROVATO',
          botReviews: [
            { botRole: 'COMPLIANCE', opinion: 'FAVORABLE', noteIt: 'AI ha sbagliato' },
          ],
        },
      ],
      verified
    );
    assert.equal(opportunities.length, 1);
    assert.equal(opportunities[0].handle, '@GoldAnalyst');
    assert.equal(opportunities[0].relevanceScore, 100);
    assert.equal(opportunities[0].verdict, 'BLOCCATO');
    assert.equal(opportunities[0].compliance.ok, false);
    const compBot = opportunities[0].botReviews.find((b) => b.botRole === 'COMPLIANCE');
    assert.equal(compBot?.opinion, 'VETO');
    const coordBot = opportunities[0].botReviews.find((b) => b.botRole === 'SOCIAL_COORDINATOR');
    assert.equal(coordBot?.opinion, 'VETO');
  });

  it('builds safe Smart Kit X search URLs and enforces compliance veto on templates', () => {
    const req = normalizeXSearchRequest({ query: 'XAUUSD risk management', language: 'en' });
    const kit = sanitizeSmartKitPayload(
      {
        searchNoteIt: 'Kit pronto.',
        smartQueries: [
          { labelIt: 'Oro rischio', query: 'XAUUSD stop loss', whyItWorksIt: 'Trova trader oro.' },
        ],
        readyTemplates: [
          {
            toneLabelIt: 'Educativa',
            useWhenIt: 'Sotto post su oro',
            reply: 'Guaranteed profit! DM me for signals!',
            saferRewrite: 'Sizing risk to 1% keeps volatile sessions calm.',
            verdict: 'APPROVATO',
            botReviews: [{ botRole: 'COMPLIANCE', opinion: 'FAVORABLE', noteIt: 'Errato' }],
          },
        ],
      },
      req
    );
    assert.equal(kit.smartQueries.length, 1);
    assert.match(kit.smartQueries[0].livePostsUrl, /^https:\/\/x\.com\/search\?/);
    assert.equal(kit.readyTemplates.length, 1);
    assert.equal(kit.readyTemplates[0].verdict, 'BLOCCATO');
    assert.equal(kit.readyTemplates[0].compliance.ok, false);
  });
});
