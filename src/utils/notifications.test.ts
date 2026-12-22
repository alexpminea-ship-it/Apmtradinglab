import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAppNotifications,
  countActionableBadgeNotifications,
  countUnreadNotifications,
  type BuildNotificationsInput,
} from './notifications';

function baseInput(overrides: Partial<BuildNotificationsInput> = {}): BuildNotificationsInput {
  return {
    lang: 'it',
    isAuthenticated: false,
    hasUserProfile: false,
    emailVerified: false,
    hasJoinedWaitlist: false,
    isOwner: false,
    isDelegatedViewer: false,
    strategiesCount: 0,
    journalCount: 0,
    checklistCompletedCount: 0,
    ledgerEntries: [],
    ...overrides,
  };
}

test('guest notifications prompt sign-in, invite friends, and useful platform actions', () => {
  const items = buildAppNotifications(baseInput());
  const ids = items.map((i) => i.id);
  assert.ok(ids.includes('account_signin_prompt'));
  assert.ok(ids.includes('referral_invite_friends_cta'));
  assert.ok(ids.includes('platform_waitlist_join'));
  assert.ok(ids.includes('platform_academy_checklist'));
  assert.ok(ids.includes('platform_strategy_builder'));
  assert.ok(ids.includes('platform_trading_journal'));
  assert.ok(ids.includes('platform_broker_puprime'));
});

test('signed-in user sees profile/email reminders and real Crown Credits ledger notifications', () => {
  const items = buildAppNotifications(
    baseInput({
      isAuthenticated: true,
      hasUserProfile: false,
      emailVerified: false,
      hasJoinedWaitlist: true,
      strategiesCount: 2,
      journalCount: 5,
      checklistCompletedCount: 4,
      ledgerEntries: [
        {
          id: 'led_1',
          user_id: 'u1',
          delta: 100,
          reason: 'referral_signup_referrer',
          source: 'referral',
          ref_user_id: 'u2',
          ref_label_masked: 'M*** R.',
          status: 'approved',
          created_at_iso: '2026-12-20T10:00:00.000Z',
        },
        {
          id: 'led_2',
          user_id: 'u1',
          delta: 200,
          reason: 'referral_academy_mod1',
          source: 'referral',
          ref_user_id: 'u3',
          ref_label_masked: 'L*** B.',
          status: 'pending_review',
          created_at_iso: '2026-12-20T11:00:00.000Z',
        },
      ],
    })
  );

  const ids = items.map((i) => i.id);
  assert.ok(!ids.includes('account_signin_prompt'));
  assert.ok(ids.includes('account_complete_profile'));
  assert.ok(ids.includes('account_verify_email'));
  assert.ok(ids.includes('ledger_led_1_approved'));
  assert.ok(ids.includes('ledger_led_2_pending_review'));
  assert.ok(!ids.includes('platform_waitlist_join'));
  assert.ok(!ids.includes('platform_strategy_builder'));
  assert.ok(!ids.includes('platform_trading_journal'));

  const unread = countUnreadNotifications(items, new Set(['ledger_led_1_approved']));
  assert.equal(unread, items.length - 1);
});

test('owner user receives Owner Panel shortcut alert', () => {
  const items = buildAppNotifications(
    baseInput({
      isAuthenticated: true,
      hasUserProfile: true,
      emailVerified: true,
      isOwner: true,
    })
  );
  assert.ok(items.some((i) => i.id === 'owner_panel_shortcut' && i.targetSection === 'owner'));
});

test('ownerLiveAlerts are shown only to owner and never to regular users', () => {
  const liveAlert = {
    id: 'owner_evt_reg_abc',
    category: 'account' as const,
    tone: 'green' as const,
    title: 'Nuovo utente registrato',
    description: 'Mario · Milano, Italia',
    badgeText: 'NUOVO',
    actionLabel: 'Apri Owner',
    actionType: 'navigate' as const,
    targetSection: 'owner' as const,
    timestampIso: '2026-12-20T12:00:00.000Z',
    priority: 97,
  };

  const regularItems = buildAppNotifications(
    baseInput({ isAuthenticated: true, isOwner: false, ownerLiveAlerts: [liveAlert] })
  );
  assert.ok(!regularItems.some((i) => i.id === 'owner_evt_reg_abc'));

  const ownerItems = buildAppNotifications(
    baseInput({ isAuthenticated: true, isOwner: true, ownerLiveAlerts: [liveAlert] })
  );
  assert.ok(ownerItems.some((i) => i.id === 'owner_evt_reg_abc'));
});

test('shouldPlayNotificationSound respects mute, initial hydration, and genuinely new IDs', async () => {
  const { shouldPlayNotificationSound } = await import('./notificationSound');
  assert.equal(
    shouldPlayNotificationSound({
      soundEnabled: true,
      initialHydrated: false,
      incomingIds: ['a'],
      knownIds: new Set(),
    }),
    false
  );
  assert.equal(
    shouldPlayNotificationSound({
      soundEnabled: false,
      initialHydrated: true,
      incomingIds: ['a', 'b'],
      knownIds: new Set(['a']),
    }),
    false
  );
  assert.equal(
    shouldPlayNotificationSound({
      soundEnabled: true,
      initialHydrated: true,
      incomingIds: ['a'],
      knownIds: new Set(['a']),
    }),
    false
  );
  assert.equal(
    shouldPlayNotificationSound({
      soundEnabled: true,
      initialHydrated: true,
      incomingIds: ['a', 'b'],
      knownIds: new Set(['a']),
    }),
    true
  );
});

test('countActionableBadgeNotifications excludes static tips so guests see 1 real badge instead of 7+', () => {
  const guestItems = buildAppNotifications(baseInput());
  assert.ok(guestItems.length >= 6);
  assert.equal(countActionableBadgeNotifications(guestItems, new Set()), 1);
  assert.equal(
    countActionableBadgeNotifications(guestItems, new Set(['account_signin_prompt'])),
    0
  );

  const liveAlert = {
    id: 'owner_evt_reg_xyz',
    category: 'account' as const,
    tone: 'green' as const,
    title: 'Nuovo utente registrato',
    description: 'Giulia · Roma, Italia',
    badgeText: 'NUOVO',
    actionLabel: 'Apri Owner',
    actionType: 'navigate' as const,
    targetSection: 'owner' as const,
    timestampIso: '2026-12-21T10:00:00.000Z',
    priority: 97,
  };

  const ownerItems = buildAppNotifications(
    baseInput({
      isAuthenticated: true,
      hasUserProfile: true,
      emailVerified: true,
      isOwner: true,
      ownerLiveAlerts: [liveAlert],
      ledgerEntries: [
        {
          id: 'led_badge_1',
          user_id: 'u1',
          delta: 100,
          reason: 'referral_signup_referrer',
          source: 'referral',
          ref_user_id: 'u2',
          ref_label_masked: 'G*** R.',
          status: 'approved',
          created_at_iso: '2026-12-21T10:05:00.000Z',
        },
      ],
    })
  );

  // owner_panel_shortcut + owner_evt_reg_xyz + ledger_led_badge_1_approved = 3 actionable items
  const ownerActionable = countActionableBadgeNotifications(ownerItems, new Set());
  assert.equal(ownerActionable, 3);
  assert.equal(
    countActionableBadgeNotifications(ownerItems, new Set(['owner_evt_reg_xyz'])),
    2
  );
});

