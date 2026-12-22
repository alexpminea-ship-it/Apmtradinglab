import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActionPlanPrompt,
  buildProbeObservationsSummary,
  buildSocialScanPrompt,
  DEFAULT_SOCIAL_MONITOR_PROFILES,
  extractGroundedCitations,
  extractMetaTagsFromHtml,
  formatGeminiApiError,
  normalizeSocialMonitorRequest,
  sanitizeSocialActionPlan,
} from './socialMonitor.ts';

describe('socialMonitor pure helpers', () => {
  it('connects all 4 required @apmtradinglab social accounts by default', () => {
    assert.equal(DEFAULT_SOCIAL_MONITOR_PROFILES.length, 4);
    const ids = DEFAULT_SOCIAL_MONITOR_PROFILES.map((p) => p.id);
    assert.deepEqual(ids, ['instagram', 'x', 'youtube', 'tiktok']);
    for (const p of DEFAULT_SOCIAL_MONITOR_PROFILES) {
      assert.equal(p.handle, '@apmtradinglab');
      assert.match(p.url, /^https:\/\//);
    }
  });

  it('normalizes handles, defaults useLiveWebSearch to false, and preserves optional owner metrics', () => {
    const req = normalizeSocialMonitorRequest({
      language: 'it',
      goal: 'traffic_to_site',
      profiles: [
        { id: 'instagram', handle: 'apmtradinglab', followers: '1250', avgViews: '480' },
        { id: 'youtube', handle: '@apmtradinglab', notes: '2 video lunghi' },
      ],
    });
    assert.equal(req.language, 'it');
    assert.equal(req.goal, 'traffic_to_site');
    assert.equal(req.useLiveWebSearch, false);
    assert.equal(req.profiles.find((p) => p.id === 'instagram')?.followers, '1250');
    assert.equal(req.profiles.find((p) => p.id === 'youtube')?.notes, '2 video lunghi');
    assert.equal(req.profiles.find((p) => p.id === 'tiktok')?.handle, '@apmtradinglab');

    const reqLive = normalizeSocialMonitorRequest({ useLiveWebSearch: true });
    assert.equal(reqLive.useLiveWebSearch, true);
  });

  it('extracts title and description from HTML safely', () => {
    const meta = extractMetaTagsFromHtml(
      `<html><head><title>APM Trading Lab &amp; Charts</title><meta property="og:description" content="Analisi tecnica educativa &quot;Gold &amp; FX&quot;"></head></html>`
    );
    assert.equal(meta.title, 'APM Trading Lab & Charts');
    assert.equal(meta.description, 'Analisi tecnica educativa "Gold & FX"');
  });

  it('builds a concise probe observation summary for single-call lightweight scans', () => {
    const req = normalizeSocialMonitorRequest({
      profiles: [{ id: 'instagram', followers: '900' }],
    });
    const summary = buildProbeObservationsSummary(req, [
      {
        id: 'youtube',
        url: 'https://www.youtube.com/@apmtradinglab',
        reachable: true,
        httpStatus: 200,
        title: 'APM Trading Lab YouTube',
      },
    ]);
    assert.match(summary, /followers=900/);
    assert.match(summary, /APM Trading Lab YouTube/);
    assert.match(summary, /TikTok @apmtradinglab/);
  });

  it('formats Gemini 429 quota and 403 permission errors into actionable Italian messages', () => {
    const quotaErr = formatGeminiApiError(
      new Error('429 You exceeded your current quota, please check your plan and billing details.')
    );
    assert.equal(quotaErr.statusCode, 429);
    assert.match(quotaErr.message, /429/);
    assert.match(quotaErr.message, /Settings > Secrets/);
    assert.match(quotaErr.message, /aistudio\.google\.com\/rate-limit/);

    const permErr = formatGeminiApiError(new Error('PERMISSION_DENIED: API_KEY_INVALID'));
    assert.equal(permErr.statusCode, 403);
    assert.match(permErr.message, /Settings > Secrets/);
  });

  it('extracts deduplicated grounded url_citation links from interaction steps', () => {
    const steps = [
      {
        type: 'model_output',
        content: [
          {
            type: 'text',
            annotations: [
              { type: 'url_citation', url: 'https://www.youtube.com/@apmtradinglab', title: 'YouTube' },
              { type: 'url_citation', url: 'https://www.youtube.com/@apmtradinglab', title: 'Dup' },
              { type: 'url_citation', url: 'https://x.com/apmtradinglab', title: 'X' },
              { type: 'other', url: 'javascript:alert(1)' },
            ],
          },
        ],
      },
    ];
    const citations = extractGroundedCitations(steps);
    assert.equal(citations.length, 2);
    assert.equal(citations[0].url, 'https://www.youtube.com/@apmtradinglab');
    assert.equal(citations[1].url, 'https://x.com/apmtradinglab');
  });

  it('sanitizes AI action plans, records scanMode, clamps health scores, and strips banned claims', () => {
    const req = normalizeSocialMonitorRequest({ language: 'it', goal: 'growth' });
    const scanPrompt = buildSocialScanPrompt(req, [
      { id: 'youtube', url: 'https://www.youtube.com/@apmtradinglab', reachable: true, httpStatus: 200, title: 'APM Trading Lab' },
    ]);
    assert.match(scanPrompt, /@apmtradinglab/);
    assert.match(scanPrompt, /HTTP 200/);

    const { systemInstruction } = buildActionPlanPrompt(req, 'Osservazione reale', []);
    assert.match(systemInstruction, /apm-trading-lab\.ai\.studio/);

    const sanitized = sanitizeSocialActionPlan(
      {
        overallSummary: 'Piano operativo con apmtradinglab.com e bonus 100% €300.',
        topBottleneck: 'Bassa frequenza video',
        quickWin: 'Ottimizza bio',
        crossPlatformSynergy: 'Riutilizza Shorts su TikTok e Reels',
        platforms: [
          {
            id: 'instagram',
            visibilityStatus: 'limited_access',
            healthScore: 145,
            observedSummary: 'Accesso pubblico parziale, zero rischio garantito.',
            strengths: ['Branding coerente'],
            gaps: ['Mancano reel costanti'],
            bestFormats: ['Reels'],
            postingCadence: '4/settimana',
            nextActions: ['Pubblica carosello educativo'],
          },
        ],
        actionPlan: [
          {
            dayWindow: 'Giorno 1-2',
            platform: 'tiktok',
            priority: 'high',
            title: 'Serie clip analisi Oro',
            description: 'Spiega liquidità in 30s e manda al sito.',
            expectedImpact: 'Più reach organica',
            contentIdea: 'Hook: perché il 90% entra troppo presto su XAUUSD',
          },
        ],
      },
      req,
      [{ url: 'https://www.tiktok.com/@apmtradinglab', title: 'TikTok' }],
      [],
      'Grounding OK',
      '2026-12-20T16:30:00.000Z'
    );

    assert.equal(sanitized.scanMode, 'lite_single_call');
    assert.equal(sanitized.platforms.length, 4);
    const ig = sanitized.platforms.find((p) => p.id === 'instagram')!;
    assert.equal(ig.healthScore, 100);
    assert.doesNotMatch(ig.observedSummary, /zero rischio/i);
    assert.doesNotMatch(sanitized.overallSummary, /€300|bonus 100%|apmtradinglab\.com/i);
    assert.equal(sanitized.actionPlan.length, 1);
    assert.equal(sanitized.actionPlan[0].platform, 'tiktok');
    assert.equal(sanitized.actionPlan[0].priority, 'high');
    assert.equal(sanitized.citations.length, 1);
  });
});
