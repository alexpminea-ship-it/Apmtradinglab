import assert from 'node:assert/strict';
import test from 'node:test';
import type { TrackingEventRecord } from '../types/trading';
import {
  buildUserActivityMap,
  buildUserCohortSummary,
  buildVisitorInsightsSummary,
  buildVisitorJourneys,
  classifyTrafficSource,
  computeDeltaPct,
  computePeriodComparison,
  detectSocialClickIdSource,
  filterEventsByRange,
  formatSessionDuration,
  parseReferrerIdentifier,
  parseUserAgentSummary,
  resolveExactSourceApp,
} from './visitorTelemetry';

test('classifyTrafficSource maps social referrers, UTMs, and referral codes accurately', () => {
  assert.equal(classifyTrafficSource({ referrerHost: 'l.instagram.com' }), 'instagram');
  assert.equal(classifyTrafficSource({ referrerHost: 't.me' }), 'telegram');
  assert.equal(classifyTrafficSource({ referrerHost: 'www.tiktok.com' }), 'tiktok');
  assert.equal(classifyTrafficSource({ referrerHost: 'www.google.it' }), 'google');
  assert.equal(classifyTrafficSource({ referrerHost: 't.co' }), 'x');
  assert.equal(classifyTrafficSource({ utmSource: 'instagram', utmMedium: 'reel' }), 'instagram');
  assert.equal(classifyTrafficSource({ refCode: 'APM-9XK4P2' }), 'referral_link');
  assert.equal(classifyTrafficSource({ referrerHost: 'direct' }), 'direct');
  assert.equal(classifyTrafficSource({ referrerHost: 'tradingview.com' }), 'other');
});

test('parseUserAgentSummary identifies mobile in-app browsers and desktop OS', () => {
  assert.deepEqual(
    parseUserAgentSummary('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Instagram 350.0'),
    { os: 'iOS', browser: 'Instagram App' }
  );
  assert.deepEqual(
    parseUserAgentSummary('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36'),
    { os: 'Android', browser: 'Chrome' }
  );
  assert.deepEqual(
    parseUserAgentSummary('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/126.0'),
    { os: 'Windows', browser: 'Edge' }
  );
});

test('buildVisitorInsightsSummary computes countries, cities, channels, returning visitors, and peak hour', () => {
  const now = new Date('2026-12-20T18:00:00.000Z').getTime();
  const baseEvent: TrackingEventRecord = {
    id: 'e1',
    eventType: 'visit',
    visitorId: 'vis_1',
    sessionId: 'ses_1',
    userId: 'guest',
    section: 'analisi',
    detail: 'landing',
    language: 'it',
    deviceType: 'mobile',
    referrerHost: 'l.instagram.com',
    countryCode: 'IT',
    countryName: 'Italia',
    city: 'Milano',
    region: 'Lombardia',
    sourceChannel: 'instagram',
    utmCampaign: 'reel_dicembre',
    landingPath: '/analisi',
    timezone: 'Europe/Rome',
    os: 'iOS',
    browser: 'Instagram App',
    isReturning: false,
    createdAtIso: new Date('2026-12-20T14:15:00.000Z').toISOString(),
  };
  const events: TrackingEventRecord[] = [
    baseEvent,
    {
      ...baseEvent,
      id: 'e2',
      visitorId: 'vis_2',
      sessionId: 'ses_2',
      city: 'Roma',
      region: 'Lazio',
      sourceChannel: 'telegram',
      referrerHost: 't.me',
      utmCampaign: '',
      refCode: 'APM-ABC123',
      isReturning: true,
      createdAtIso: new Date('2026-12-20T14:40:00.000Z').toISOString(),
    },
    {
      ...baseEvent,
      id: 'e3',
      visitorId: 'vis_3',
      sessionId: 'ses_3',
      countryCode: 'CH',
      countryName: 'Svizzera',
      city: 'Lugano',
      region: 'Ticino',
      sourceChannel: 'instagram',
      createdAtIso: new Date('2026-12-10T09:10:00.000Z').toISOString(),
    },
  ];

  const last24h = filterEventsByRange(events, '24h', now);
  assert.equal(last24h.length, 2);

  const summary = buildVisitorInsightsSummary(events, now);
  assert.equal(summary.totalVisits, 3);
  assert.equal(summary.uniqueVisitors, 3);
  assert.equal(summary.newVisitors, 2);
  assert.equal(summary.returningVisitors, 1);
  assert.equal(summary.topChannel?.channel, 'instagram');
  assert.equal(summary.topCountry?.code, 'IT');
  assert.equal(summary.cities.length, 3);
  assert.equal(summary.campaigns[0]?.label, 'reel_dicembre');
  assert.equal(summary.refCodes[0]?.code, 'APM-ABC123');
  assert.equal(summary.peakHour?.count, 2);
  assert.equal(summary.landingPages[0]?.path, '/analisi');
  assert.equal(summary.timezones[0]?.label, 'Europe/Rome');
  assert.equal(summary.weekdayHourHeatmap.length, 7);
  assert.equal(summary.weekdayHourHeatmap[0].length, 24);
  assert.equal(summary.maxHeatmapCell, 2);
  assert.equal(formatSessionDuration(1000, 126000), '2m 05s');
});

test('funnel, engagement, channelPerformance, and period comparison work accurately', () => {
  const now = new Date('2026-12-20T18:00:00.000Z').getTime();
  const events: TrackingEventRecord[] = [
    // Current 24h: session 1 (instagram) visits, explores academy, registers, clicks PU Prime
    {
      id: 'c1',
      eventType: 'visit',
      visitorId: 'v1',
      sessionId: 's1',
      userId: 'u1',
      section: 'analisi',
      detail: 'landing',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      countryCode: 'IT',
      countryName: 'Italia',
      sourceChannel: 'instagram',
      isReturning: false,
      createdAtIso: '2026-12-20T10:00:00.000Z',
    },
    {
      id: 'c2',
      eventType: 'section_view',
      visitorId: 'v1',
      sessionId: 's1',
      userId: 'u1',
      section: 'academy',
      detail: 'academy',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T10:02:00.000Z',
    },
    {
      id: 'c3',
      eventType: 'user_registered',
      visitorId: 'v1',
      sessionId: 's1',
      userId: 'u1',
      section: 'account',
      detail: 'google_signup',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T10:03:00.000Z',
    },
    {
      id: 'c4',
      eventType: 'partner_click',
      visitorId: 'v1',
      sessionId: 's1',
      userId: 'u1',
      section: 'broker',
      detail: 'PU Prime',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T10:05:00.000Z',
    },
    // Current 24h: session 2 (direct) bounces
    {
      id: 'c5',
      eventType: 'visit',
      visitorId: 'v2',
      sessionId: 's2',
      userId: 'guest',
      section: 'dashboard',
      detail: 'landing',
      language: 'en',
      deviceType: 'desktop',
      referrerHost: 'direct',
      sourceChannel: 'direct',
      isReturning: true,
      createdAtIso: '2026-12-20T11:00:00.000Z',
    },
    // Previous 24h window (Dec 19 10:00)
    {
      id: 'p1',
      eventType: 'visit',
      visitorId: 'v3',
      sessionId: 's3',
      userId: 'guest',
      section: 'analisi',
      detail: 'landing',
      language: 'it',
      deviceType: 'desktop',
      referrerHost: 't.me',
      sourceChannel: 'telegram',
      createdAtIso: '2026-12-19T10:00:00.000Z',
    },
  ];

  const cur = filterEventsByRange(events, '24h', now);
  const summary = buildVisitorInsightsSummary(cur, now);

  assert.equal(summary.engagement.totalSessions, 2);
  assert.equal(summary.engagement.bounceRatePct, 50);
  assert.equal(summary.engagement.avgDurationSec, 300); // 5 min session s1
  assert.equal(summary.engagement.avgEventsPerSession, 2.5);
  assert.equal(summary.engagement.avgSectionsPerSession, 2.5);

  const funnelMap = new Map(summary.funnel.map((s) => [s.key, s.count]));
  assert.equal(funnelMap.get('visitors'), 2);
  assert.equal(funnelMap.get('explorers'), 1);
  assert.equal(funnelMap.get('registered'), 1);
  assert.equal(funnelMap.get('broker_clicks'), 1);

  const igPerf = summary.channelPerformance.find((c) => c.channel === 'instagram');
  assert.ok(igPerf);
  assert.equal(igPerf.visits, 1);
  assert.equal(igPerf.events, 4);
  assert.equal(igPerf.actions, 2);
  assert.equal(igPerf.conversionPct, 100);
  assert.equal(igPerf.mobilePct, 100);

  const comp = computePeriodComparison(events, '24h', now);
  assert.ok(comp);
  assert.equal(comp.visitsPrev, 1);
  assert.equal(comp.visitsDeltaPct, 100);
  assert.equal(computeDeltaPct(5, 0), null);

  assert.equal(computePeriodComparison(events, 'all', now), null);

  const journeys = buildVisitorJourneys(cur);
  assert.equal(journeys.length, 2);
  const j1 = journeys.find((j) => j.sessionId === 's1');
  assert.ok(j1);
  assert.equal(j1.steps.length, 4);
  assert.equal(j1.hasRegistered, true);
  assert.equal(j1.hasPartnerClick, true);
  assert.equal(j1.distinctSections, 4);

  const actMap = buildUserActivityMap(cur);
  assert.equal(actMap.get('u1')?.eventsCount, 4);
  assert.equal(actMap.get('u1')?.partnerClicks, 1);
});

test('buildUserCohortSummary aggregates activation rate, recency, and profile distributions', () => {
  const now = new Date('2026-12-20T18:00:00.000Z').getTime();
  const cohort = buildUserCohortSummary(
    [
      {
        experienceLevel: 'Principiante',
        preferredMarket: 'Metalli',
        strategiesCount: 2,
        acceptedEducationalTerms: true,
        createdAtIso: '2026-12-18T12:00:00.000Z',
      },
      {
        experienceLevel: 'Intermedio',
        preferredMarket: 'Forex',
        strategiesCount: 0,
        acceptedEducationalTerms: true,
        createdAtIso: '2026-12-01T12:00:00.000Z',
      },
      {
        experienceLevel: 'Principiante',
        preferredMarket: 'Metalli',
        strategiesCount: 1,
        acceptedEducationalTerms: false,
        createdAtIso: '2026-10-01T12:00:00.000Z',
      },
    ],
    now
  );

  assert.equal(cohort.totalUsers, 3);
  assert.equal(cohort.newLast7d, 1);
  assert.equal(cohort.newLast30d, 2);
  assert.equal(cohort.activatedUsers, 2);
  assert.equal(cohort.activationRatePct, 67);
  assert.equal(cohort.totalStrategies, 3);
  assert.equal(cohort.avgStrategiesPerUser, 1);
  assert.equal(cohort.termsAcceptedCount, 2);
  assert.equal(cohort.byExperience[0]?.label, 'Principiante');
  assert.equal(cohort.byMarket[0]?.label, 'Metalli');
});

test('parseReferrerIdentifier, detectSocialClickIdSource, and in-app browsers identify exact apps', () => {
  assert.equal(parseReferrerIdentifier('android-app://org.telegram.messenger/'), 'app:telegram');
  assert.equal(parseReferrerIdentifier('android-app://com.instagram.android/'), 'app:instagram');
  assert.equal(parseReferrerIdentifier('android-app://com.instagram.barcelona/'), 'app:threads');
  assert.equal(parseReferrerIdentifier('android-app://com.zhiliaoapp.musically/'), 'app:tiktok');
  assert.equal(parseReferrerIdentifier('android-app://com.whatsapp/'), 'app:whatsapp');
  assert.equal(parseReferrerIdentifier('android-app://com.facebook.orca/'), 'app:messenger');
  assert.equal(parseReferrerIdentifier('https://ig.me/m/apmtrading'), 'ig.me');
  assert.equal(parseReferrerIdentifier('https://www.threads.net/@apmtrading'), 'www.threads.net');
  assert.equal(parseReferrerIdentifier(''), 'direct');

  assert.equal(detectSocialClickIdSource(new URLSearchParams('igshid=abc123')), 'instagram_share');
  assert.equal(detectSocialClickIdSource(new URLSearchParams('igsh=xyz')), 'instagram_share');
  assert.equal(detectSocialClickIdSource(new URLSearchParams('ttclid=tt1')), 'tiktok_click');
  assert.equal(detectSocialClickIdSource(new URLSearchParams('fbclid=fb1')), 'meta_fbclid');
  assert.equal(detectSocialClickIdSource(new URLSearchParams('twclid=tw1')), 'x_click');
  assert.equal(detectSocialClickIdSource(new URLSearchParams('gclid=g1')), 'google_ads');
  assert.equal(detectSocialClickIdSource(new URLSearchParams('foo=bar')), '');

  assert.deepEqual(
    parseUserAgentSummary('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Barcelona 300.0'),
    { os: 'iOS', browser: 'Threads App' }
  );
  assert.deepEqual(
    parseUserAgentSummary('Mozilla/5.0 (Linux; Android 14) WhatsApp/2.24.0'),
    { os: 'Android', browser: 'WhatsApp App' }
  );
  assert.deepEqual(
    parseUserAgentSummary('Mozilla/5.0 (Linux; Android 14) Discord/240.0'),
    { os: 'Android', browser: 'Discord App' }
  );
  assert.deepEqual(
    parseUserAgentSummary('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) MessengerForiOS/460.0'),
    { os: 'iOS', browser: 'Messenger App' }
  );
  assert.deepEqual(
    parseUserAgentSummary('Mozilla/5.0 (Linux; Android 14) TwitterAndroid/10.50'),
    { os: 'Android', browser: 'X App' }
  );

  // Fallback to in-app browser UA when referrer is stripped
  assert.equal(
    classifyTrafficSource({ referrerHost: 'direct', browser: 'Telegram App' }),
    'telegram'
  );
  assert.equal(
    classifyTrafficSource({ referrerHost: 'direct', browser: 'WhatsApp App' }),
    'whatsapp'
  );
  assert.equal(
    classifyTrafficSource({ referrerHost: 'direct', browser: 'Discord App' }),
    'other'
  );
  assert.equal(
    classifyTrafficSource({ referrerHost: 'app:threads' }),
    'instagram'
  );
});

test('resolveExactSourceApp and exactSources aggregate exact social/app arrivals with method', () => {
  const igApp = resolveExactSourceApp({
    sourceChannel: 'direct',
    referrerHost: 'direct',
    browser: 'Instagram App',
  });
  assert.equal(igApp.label, 'Instagram App');
  assert.equal(igApp.channel, 'instagram');
  assert.equal(igApp.method, 'in_app');

  const metaClick = resolveExactSourceApp({
    sourceChannel: 'facebook',
    utmSource: 'meta_fbclid',
    browser: 'Messenger App',
  });
  assert.equal(metaClick.label, 'Messenger App');
  assert.equal(metaClick.method, 'in_app');

  const tgRef = resolveExactSourceApp({
    sourceChannel: 'telegram',
    referrerHost: 'app:telegram',
  });
  assert.equal(tgRef.label, 'Telegram (t.me / Web)');
  assert.equal(tgRef.method, 'referrer');

  const discordUtm = resolveExactSourceApp({
    sourceChannel: 'other',
    utmSource: 'discord',
  });
  assert.equal(discordUtm.label, 'Discord');
  assert.equal(discordUtm.channel, 'other');
  assert.equal(discordUtm.method, 'utm');

  const now = new Date('2026-12-20T18:00:00.000Z').getTime();
  const summary = buildVisitorInsightsSummary(
    [
      {
        id: 'x1',
        eventType: 'visit',
        visitorId: 'v1',
        sessionId: 's1',
        userId: 'guest',
        section: 'analisi',
        detail: 'landing',
        language: 'it',
        deviceType: 'mobile',
        referrerHost: 'direct',
        browser: 'Instagram App',
        sourceChannel: 'direct',
        createdAtIso: '2026-12-20T15:00:00.000Z',
      },
      {
        id: 'x2',
        eventType: 'visit',
        visitorId: 'v2',
        sessionId: 's2',
        userId: 'guest',
        section: 'analisi',
        detail: 'landing',
        language: 'it',
        deviceType: 'mobile',
        referrerHost: 'app:telegram',
        sourceChannel: 'telegram',
        createdAtIso: '2026-12-20T15:10:00.000Z',
      },
      {
        id: 'x3',
        eventType: 'visit',
        visitorId: 'v3',
        sessionId: 's3',
        userId: 'guest',
        section: 'analisi',
        detail: 'landing',
        language: 'it',
        deviceType: 'desktop',
        referrerHost: 'direct',
        utmSource: 'instagram_share',
        sourceChannel: 'instagram',
        createdAtIso: '2026-12-20T15:20:00.000Z',
      },
    ],
    now
  );

  assert.equal(summary.exactSources.length, 3);
  assert.ok(summary.exactSources.some((r) => r.id === 'instagram_app' && r.mobileCount === 1 && r.method === 'in_app'));
  assert.ok(summary.exactSources.some((r) => r.id === 'instagram_share' && r.desktopCount === 1 && r.method === 'click_id'));
  assert.ok(summary.exactSources.some((r) => r.id === 'telegram' && r.method === 'referrer'));
});

test('registrationFunnel tracks visits to signup, Google popup starts, abandonments, legacy guest views, and triggers', () => {
  const now = new Date('2026-12-20T18:00:00.000Z').getTime();
  const events: TrackingEventRecord[] = [
    // Visitor 1 (Instagram mobile): visits -> opens registration from hero_primary_cta -> starts Google -> completes signup
    {
      id: 'r1',
      eventType: 'visit',
      visitorId: 'v_reg_1',
      sessionId: 's_reg_1',
      userId: 'guest',
      section: 'dashboard',
      detail: 'landing',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T12:00:00.000Z',
    },
    {
      id: 'r2',
      eventType: 'registration_view',
      visitorId: 'v_reg_1',
      sessionId: 's_reg_1',
      userId: 'guest',
      section: 'account',
      detail: 'hero_primary_cta',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T12:00:30.000Z',
    },
    {
      id: 'r3',
      eventType: 'registration_started',
      visitorId: 'v_reg_1',
      sessionId: 's_reg_1',
      userId: 'guest',
      section: 'account',
      detail: 'google_signin',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T12:00:45.000Z',
    },
    {
      id: 'r4',
      eventType: 'user_registered',
      visitorId: 'v_reg_1',
      sessionId: 's_reg_1',
      userId: 'uid_new_1',
      section: 'account',
      detail: 'Google Auto-Registration',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T12:01:00.000Z',
    },
    // Visitor 2 (Instagram mobile): opens registration from header_cta -> clicks Google -> closes popup (abandoned_auth)
    {
      id: 'r5',
      eventType: 'visit',
      visitorId: 'v_reg_2',
      sessionId: 's_reg_2',
      userId: 'guest',
      section: 'dashboard',
      detail: 'landing',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T13:00:00.000Z',
    },
    {
      id: 'r6',
      eventType: 'registration_view',
      visitorId: 'v_reg_2',
      sessionId: 's_reg_2',
      userId: 'guest',
      section: 'account',
      detail: 'header_cta',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T13:01:00.000Z',
    },
    {
      id: 'r7',
      eventType: 'registration_started',
      visitorId: 'v_reg_2',
      sessionId: 's_reg_2',
      userId: 'guest',
      section: 'account',
      detail: 'google_signin',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T13:01:10.000Z',
    },
    {
      id: 'r8',
      eventType: 'registration_abandoned',
      visitorId: 'v_reg_2',
      sessionId: 's_reg_2',
      userId: 'guest',
      section: 'account',
      detail: 'popup_closed',
      language: 'it',
      deviceType: 'mobile',
      referrerHost: 'l.instagram.com',
      sourceChannel: 'instagram',
      createdAtIso: '2026-12-20T13:01:20.000Z',
    },
    // Visitor 3 (TikTok desktop): historical legacy section_view on account as guest -> never clicks Google (viewed_only)
    {
      id: 'r9',
      eventType: 'visit',
      visitorId: 'v_reg_3',
      sessionId: 's_reg_3',
      userId: 'guest',
      section: 'dashboard',
      detail: 'landing',
      language: 'it',
      deviceType: 'desktop',
      referrerHost: 'www.tiktok.com',
      sourceChannel: 'tiktok',
      createdAtIso: '2026-12-20T14:00:00.000Z',
    },
    {
      id: 'r10',
      eventType: 'section_view',
      visitorId: 'v_reg_3',
      sessionId: 's_reg_3',
      userId: 'guest',
      section: 'account',
      detail: 'account',
      language: 'it',
      deviceType: 'desktop',
      referrerHost: 'www.tiktok.com',
      sourceChannel: 'tiktok',
      createdAtIso: '2026-12-20T14:01:00.000Z',
    },
    // Visitor 4 (Direct desktop): returning user opens account and logs in (NOT abandoned)
    {
      id: 'r11',
      eventType: 'registration_view',
      visitorId: 'v_reg_4',
      sessionId: 's_reg_4',
      userId: 'guest',
      section: 'account',
      detail: 'header_cta',
      language: 'it',
      deviceType: 'desktop',
      referrerHost: 'direct',
      sourceChannel: 'direct',
      createdAtIso: '2026-12-20T15:00:00.000Z',
    },
    {
      id: 'r12',
      eventType: 'user_login',
      visitorId: 'v_reg_4',
      sessionId: 's_reg_4',
      userId: 'uid_existing',
      section: 'account',
      detail: 'google_auth',
      language: 'it',
      deviceType: 'desktop',
      referrerHost: 'direct',
      sourceChannel: 'direct',
      createdAtIso: '2026-12-20T15:00:20.000Z',
    },
    // Visitor 5 (Direct desktop): only browses dashboard, never goes to registration
    {
      id: 'r13',
      eventType: 'visit',
      visitorId: 'v_reg_5',
      sessionId: 's_reg_5',
      userId: 'guest',
      section: 'dashboard',
      detail: 'landing',
      language: 'it',
      deviceType: 'desktop',
      referrerHost: 'direct',
      sourceChannel: 'direct',
      createdAtIso: '2026-12-20T16:00:00.000Z',
    },
  ];

  const summary = buildVisitorInsightsSummary(events, now);
  const rf = summary.registrationFunnel;

  assert.equal(rf.totalUniqueVisitors, 5);
  assert.equal(rf.visitedRegistrationCount, 4);
  assert.equal(rf.startedGoogleAuthCount, 2);
  assert.equal(rf.completedRegistrationsCount, 1);
  assert.equal(rf.abandonedCount, 2); // v_reg_2 (abandoned popup) + v_reg_3 (viewed only); v_reg_4 logged in so excluded
  assert.equal(rf.popupCancelledCount, 1);
  assert.equal(rf.viewedWithoutStartingCount, 1);
  assert.equal(rf.visitToRegPagePct, 80);
  assert.equal(rf.regPageToStartPct, 50);
  assert.equal(rf.regPageToCompletePct, 25);
  assert.equal(rf.overallVisitToSignupPct, 20);
  assert.equal(rf.dropOffRatePct, 50);

  const heroTrig = rf.byEntryTrigger.find((t) => t.trigger === 'hero_primary_cta');
  assert.ok(heroTrig);
  assert.equal(heroTrig.completedSignups, 1);
  assert.equal(heroTrig.conversionPct, 100);

  const igReg = rf.byChannel.find((c) => c.channel === 'instagram');
  assert.ok(igReg);
  assert.equal(igReg.visitedReg, 2);
  assert.equal(igReg.registered, 1);
  assert.equal(igReg.abandoned, 1);

  const mobileDev = rf.byDevice.find((d) => d.deviceType === 'mobile');
  assert.ok(mobileDev);
  assert.equal(mobileDev.visitedReg, 2);
  assert.equal(mobileDev.registered, 1);

  const journeys = buildVisitorJourneys(events);
  assert.equal(journeys.find((j) => j.sessionId === 's_reg_1')?.registrationStatus, 'registered');
  assert.equal(journeys.find((j) => j.sessionId === 's_reg_2')?.registrationStatus, 'abandoned_auth');
  assert.equal(journeys.find((j) => j.sessionId === 's_reg_3')?.registrationStatus, 'viewed_only');
  assert.equal(journeys.find((j) => j.sessionId === 's_reg_4')?.registrationStatus, 'none');
  assert.equal(journeys.find((j) => j.sessionId === 's_reg_5')?.registrationStatus, 'none');
});


