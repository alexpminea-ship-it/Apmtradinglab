import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computePreLaunchFunnelMetrics } from './preLaunchFunnel.ts';
import type { OwnerUserRecord, TrackingEventRecord } from '../types/trading.ts';

function makeEvent(overrides: Partial<TrackingEventRecord>): TrackingEventRecord {
  return {
    id: 'e1',
    eventType: 'visit',
    visitorId: 'vis_1',
    sessionId: 'ses_1',
    userId: 'guest',
    section: 'dashboard',
    detail: 'landing',
    language: 'en',
    deviceType: 'mobile',
    referrerHost: 'direct',
    createdAtIso: '2026-12-21T10:00:00.000Z',
    ...overrides,
  };
}

function makeUser(uid: string): OwnerUserRecord {
  return {
    uid,
    displayName: 'User',
    email: 'u@example.com',
    experienceLevel: 'Principiante',
    preferredMarket: 'Forex',
    acceptedEducationalTerms: true,
    strategiesCount: 0,
    createdAtIso: '2026-12-21T10:00:00.000Z',
    updatedAtIso: '2026-12-21T10:00:00.000Z',
  };
}

describe('computePreLaunchFunnelMetrics', () => {
  it('returns nulls (no fake numbers) when empty', () => {
    const out = computePreLaunchFunnelMetrics([], []);
    assert.equal(out.visits, 0);
    assert.equal(out.avgDwellSeconds, null);
    assert.equal(out.visitToGooglePct, null);
    assert.equal(out.googleToReferralSharePct, null);
    assert.equal(out.inviteToRegistrationPct, null);
    assert.equal(out.registrationToFirstStepPct, null);
    assert.deepEqual(out.topExitSections, []);
  });

  it('computes real conversion ratios, dwell time, next-day returns, and exit sections', () => {
    const events: TrackingEventRecord[] = [
      makeEvent({ id: '1', visitorId: 'v1', sessionId: 's1', eventType: 'visit', refCode: 'ALEX1' }),
      makeEvent({ id: '2', visitorId: 'v2', sessionId: 's2', eventType: 'visit', isReturning: true }),
      makeEvent({ id: '3', visitorId: 'v1', sessionId: 's1', eventType: 'section_view', detail: 'dwell:90' }),
      makeEvent({ id: '4', visitorId: 'v2', sessionId: 's2', eventType: 'section_view', detail: 'dwell:30' }),
      makeEvent({ id: '5', visitorId: 'v1', sessionId: 's1', userId: 'u1', eventType: 'section_view', detail: 'milestone:chart_setup_done' }),
      makeEvent({ id: '6', visitorId: 'v2', sessionId: 's2', eventType: 'section_view', detail: 'signup_skipped:market_quiz_done' }),
      makeEvent({ id: '7', visitorId: 'v1', sessionId: 's1', userId: 'u1', eventType: 'user_login', refCode: 'ALEX1' }),
      makeEvent({ id: '8', visitorId: 'v1', sessionId: 's1', userId: 'u1', eventType: 'section_view', detail: 'referral_shared:whatsapp' }),
      makeEvent({ id: '9', visitorId: 'v2', sessionId: 's2', eventType: 'section_view', detail: 'exit:bot_preview', section: 'bot_preview' }),
    ];
    const out = computePreLaunchFunnelMetrics(events, [makeUser('u1')]);
    assert.equal(out.visits, 2);
    assert.equal(out.uniqueVisitors, 2);
    assert.equal(out.avgDwellSeconds, 60);
    assert.equal(out.firstStepCompleted, 1);
    assert.equal(out.signupPromptSkipped, 1);
    assert.equal(out.googleLogins, 1);
    assert.equal(out.nextDayReturns, 1);
    assert.equal(out.visitToGooglePct, 50);
    assert.equal(out.googleToReferralSharePct, 100);
    assert.equal(out.inviteToRegistrationPct, 100);
    assert.equal(out.registrationToFirstStepPct, 100);
    assert.deepEqual(out.topExitSections, [{ section: 'bot_preview', count: 1 }]);
  });
});
