import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlatformUtmUrl,
  normalizeSquadRequest,
  sanitizeViralSquadsReport,
  sanitizeViralText,
} from './socialViralSquads.ts';

describe('socialViralSquads pure helpers', () => {
  it('normalizes squad requests and preserves platform-specific owner hints', () => {
    const req = normalizeSquadRequest({
      targetPlatform: 'tiktok',
      language: 'it',
      goal: 'saves_shares',
      topic: 'Gestione rischio XAUUSD',
      useLiveWebSearch: true,
      platformHints: {
        tiktok: 'Ultimo video 3200 views',
        instagram: 'Reel statici bassi',
      },
    });
    assert.equal(req.targetPlatform, 'tiktok');
    assert.equal(req.language, 'it');
    assert.equal(req.goal, 'saves_shares');
    assert.equal(req.useLiveWebSearch, true);
    assert.equal(req.platformHints.tiktok, 'Ultimo video 3200 views');
    assert.equal(req.platformHints.instagram, 'Reel statici bassi');
  });

  it('strips banned promises, legacy domains, and flags unsafe content', () => {
    const bad = sanitizeViralText(
      'Guaranteed profit! Check apmtradinglab.com for €300 bonus 100% and Saint Lucia 2023-00231'
    );
    assert.equal(bad.flagged, true);
    assert.doesNotMatch(bad.clean, /guaranteed profit|apmtradinglab\.com|€300|bonus 100%|saint lucia|2023-00231/i);
    assert.match(bad.clean, /apm-trading-lab\.ai\.studio/);
  });

  it('builds valid UTM URLs pointing to the live pre-launch domain', () => {
    const url = buildPlatformUtmUrl('instagram', 'reel_1');
    assert.match(url, /^https:\/\/apm-trading-lab\.ai\.studio\/\?/);
    assert.match(url, /utm_source=instagram/);
    assert.match(url, /utm_campaign=viral_squad/);
  });

  it('ranks squads by pushScore descending and builds safe defaults for all 4 platforms', () => {
    const req = normalizeSquadRequest({ targetPlatform: 'all', language: 'en', topic: 'Gold risk' });
    const report = sanitizeViralSquadsReport(
      {
        executivePlanIt: 'Spingi forte sui video brevi.',
        whereToPushHardestIt: 'Parti da TikTok e Reel IG.',
        crossPostFlowIt: '1 idea su 4 social.',
        squads: [
          { platform: 'x', pushScore: 70, bots: [], contentPack: [] },
          {
            platform: 'tiktok',
            pushScore: 94,
            pushBadgeIt: 'SPINGI ORA',
            bots: [{ id: 'tt_hook', opinion: 'SPINGI', noteIt: 'Hook molto forte!' }],
            contentPack: [
              {
                formatLabel: 'Video 9:16',
                title: '3 stop loss mistakes on Gold',
                hook: 'Stop moving your stop loss when Gold spikes.',
                scriptOrBody: 'Beat 1 -> Beat 2 -> Beat 3',
                slidesOrBeats: ['0-2s Hook', '2-8s Example', '8-15s Rule'],
                caption: 'Guaranteed profit? Never. Size risk to 1%.',
                pinnedComment: 'What is your max daily loss?',
                hashtags: ['#trading', '#xauusd', '#riskmanagement'],
                cta: 'Free checklist on apm-trading-lab.ai.studio',
                bestTimeIt: '19:00 CET',
                viralScore: 92,
                whyItCanGoViralIt: 'Tocca un errore comune.',
              },
            ],
          },
          { platform: 'instagram', pushScore: 88, bots: [], contentPack: [] },
          { platform: 'youtube', pushScore: 78, bots: [], contentPack: [] },
        ],
      },
      req,
      []
    );
    assert.equal(report.squads.length, 4);
    assert.equal(report.topPlatform, 'tiktok');
    assert.equal(report.squads[0].platform, 'tiktok');
    assert.equal(report.squads[0].priorityRank, 1);
    assert.equal(report.squads[1].platform, 'instagram');
    assert.equal(report.squads[1].priorityRank, 2);
    assert.equal(report.squads[0].bots.length, 4);
    assert.equal(report.squads[0].contentPack[0].complianceOk, false);
    assert.doesNotMatch(report.squads[0].contentPack[0].caption, /guaranteed profit/i);
  });
});
