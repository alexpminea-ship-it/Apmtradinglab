import assert from 'node:assert/strict';
import test from 'node:test';
import type { ActivePresenceRecord } from '../types/trading.ts';
import {
  countryCodeToFlag,
  formatCountryLabel,
  formatPresenceAgo,
  PRESENCE_ACTIVE_WINDOW_MS,
  PRESENCE_HEARTBEAT_MS,
  PRESENCE_RECENT_WINDOW_MS,
  selectCurrentlyActivePeople,
  selectRecentlyLeftPeople,
  summarizeActiveCountries,
  summarizeActiveSections,
} from './presenceService.ts';

function makeRecord(overrides: Partial<ActivePresenceRecord>): ActivePresenceRecord {
  const now = 1_750_000_000_000;
  return {
    sessionId: 'sess_default_1',
    visitorId: 'vis_default_1',
    userId: 'guest',
    displayName: 'Visitatore #1234',
    isAuthenticated: false,
    section: 'analisi',
    deviceType: 'desktop',
    language: 'it',
    countryCode: 'IT',
    countryName: 'Italia',
    startedAtMs: now - 30_000,
    lastSeenAtMs: now - 5_000,
    ...overrides,
  };
}

test('presence timing constants support responsive real-time tracking', () => {
  assert.ok(PRESENCE_HEARTBEAT_MS <= 20_000);
  assert.ok(PRESENCE_ACTIVE_WINDOW_MS >= PRESENCE_HEARTBEAT_MS * 2);
  assert.ok(PRESENCE_RECENT_WINDOW_MS >= 10 * 60_000);
});

test('selectCurrentlyActivePeople excludes stale sessions outside active window', () => {
  const now = 1_750_000_000_000;
  const active = selectCurrentlyActivePeople(
    [
      makeRecord({ sessionId: 'sess_fresh_1', visitorId: 'vis_1', lastSeenAtMs: now - 20_000 }),
      makeRecord({
        sessionId: 'sess_stale_1',
        visitorId: 'vis_2',
        lastSeenAtMs: now - PRESENCE_ACTIVE_WINDOW_MS - 5_000,
      }),
    ],
    now
  );

  assert.equal(active.length, 1);
  assert.equal(active[0].sessionId, 'sess_fresh_1');
});

test('selectCurrentlyActivePeople deduplicates multiple tabs by uid or visitorId keeping freshest', () => {
  const now = 1_750_000_000_000;
  const active = selectCurrentlyActivePeople(
    [
      makeRecord({
        sessionId: 'sess_user_tab1',
        visitorId: 'vis_u1',
        userId: 'uid_paolo',
        displayName: 'Paolo',
        isAuthenticated: true,
        section: 'academy',
        lastSeenAtMs: now - 35_000,
      }),
      makeRecord({
        sessionId: 'sess_user_tab2',
        visitorId: 'vis_u1_mobile',
        userId: 'uid_paolo',
        displayName: 'Paolo',
        isAuthenticated: true,
        section: 'broker',
        lastSeenAtMs: now - 8_000,
      }),
      makeRecord({
        sessionId: 'sess_guest_tab1',
        visitorId: 'vis_guest_99',
        lastSeenAtMs: now - 30_000,
      }),
      makeRecord({
        sessionId: 'sess_guest_tab2',
        visitorId: 'vis_guest_99',
        section: 'calcolatore',
        lastSeenAtMs: now - 10_000,
      }),
    ],
    now
  );

  assert.equal(active.length, 2);
  assert.equal(active[0].sessionId, 'sess_user_tab2');
  assert.equal(active[0].section, 'broker');
  assert.equal(active[1].sessionId, 'sess_guest_tab2');
  assert.equal(active[1].section, 'calcolatore');
});

test('selectRecentlyLeftPeople excludes active users and expired records', () => {
  const now = 1_750_000_000_000;
  const recent = selectRecentlyLeftPeople(
    [
      makeRecord({
        sessionId: 's_active',
        visitorId: 'v_still_here',
        lastSeenAtMs: now - 10_000,
      }),
      makeRecord({
        sessionId: 's_old_tab',
        visitorId: 'v_still_here',
        lastSeenAtMs: now - 120_000,
      }),
      makeRecord({
        sessionId: 's_left_2m',
        visitorId: 'v_left_2m',
        lastSeenAtMs: now - 120_000,
      }),
      makeRecord({
        sessionId: 's_left_5m',
        visitorId: 'v_left_5m',
        lastSeenAtMs: now - 300_000,
      }),
      makeRecord({
        sessionId: 's_expired',
        visitorId: 'v_expired',
        lastSeenAtMs: now - PRESENCE_RECENT_WINDOW_MS - 10_000,
      }),
    ],
    now
  );

  assert.equal(recent.length, 2);
  assert.equal(recent[0].sessionId, 's_left_2m');
  assert.equal(recent[1].sessionId, 's_left_5m');
});

test('summarizeActiveSections sorts sections by active count descending', () => {
  const sections = summarizeActiveSections([
    makeRecord({ sessionId: 's1', visitorId: 'v1', section: 'academy' }),
    makeRecord({ sessionId: 's2', visitorId: 'v2', section: 'bot_preview' }),
    makeRecord({ sessionId: 's3', visitorId: 'v3', section: 'academy' }),
  ]);

  assert.deepEqual(sections, [
    { section: 'academy', count: 2 },
    { section: 'bot_preview', count: 1 },
  ]);
});

test('countryCodeToFlag, formatCountryLabel, and summarizeActiveCountries aggregate active countries', () => {
  assert.equal(countryCodeToFlag('IT'), '🇮🇹');
  assert.equal(countryCodeToFlag('CH'), '🇨🇭');
  assert.equal(countryCodeToFlag('ZZ'), '🌍');
  assert.equal(formatCountryLabel('ZZ', '', 'it'), 'Sconosciuto');

  const people: ActivePresenceRecord[] = [
    makeRecord({ sessionId: 's1', visitorId: 'v1', countryCode: 'IT', countryName: 'Italia' }),
    makeRecord({ sessionId: 's2', visitorId: 'v2', countryCode: 'IT', countryName: 'Italia' }),
    makeRecord({ sessionId: 's3', visitorId: 'v3', countryCode: 'CH', countryName: 'Svizzera' }),
  ];
  const breakdown = summarizeActiveCountries(people, 'it');
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].countryCode, 'IT');
  assert.equal(breakdown[0].count, 2);
  assert.equal(breakdown[0].flag, '🇮🇹');
  assert.equal(breakdown[1].countryCode, 'CH');
  assert.equal(breakdown[1].count, 1);
});

test('formatPresenceAgo returns localized freshness labels', () => {
  const now = 1_750_000_000_000;
  assert.equal(formatPresenceAgo(now - 3_000, now, 'it'), 'Attivo ora');
  assert.equal(formatPresenceAgo(now - 3_000, now, 'en'), 'Active now');
  assert.equal(formatPresenceAgo(now - 25_000, now, 'it'), '25s fa');
  assert.equal(formatPresenceAgo(now - 75_000, now, 'it'), '1m fa');
});
