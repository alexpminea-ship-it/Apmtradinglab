import type { OwnerUserRecord, TrackingEventRecord } from '../types/trading.ts';

export interface PreLaunchFunnelMetrics {
  visits: number;
  uniqueVisitors: number;
  avgDwellSeconds: number | null;
  firstStepCompleted: number;
  signupPromptSkipped: number;
  googleLogins: number;
  referralShares: number;
  registeredUsers: number;
  referredRegistrations: number;
  referralInvitesVisited: number;
  nextDayReturns: number;
  visitToGooglePct: number | null;
  googleToReferralSharePct: number | null;
  inviteToRegistrationPct: number | null;
  registrationToFirstStepPct: number | null;
  topExitSections: Array<{ section: string; count: number }>;
}

function pct(num: number, den: number): number | null {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null;
  return Number(((num / den) * 100).toFixed(1));
}

/**
 * Pure pre-launch conversion & retention funnel computation.
 * Strictly zero fake numbers: returns `null` (rendered as `—`) whenever the
 * denominator is 0. Reads structured `detail` prefixes stored in allowed
 * Firestore `tracking_events` types so security rules never reject events.
 */
export function computePreLaunchFunnelMetrics(
  events: ReadonlyArray<TrackingEventRecord>,
  users: ReadonlyArray<OwnerUserRecord>
): PreLaunchFunnelMetrics {
  const visitVisitors = new Set<string>();
  const inviteVisitors = new Set<string>();
  const firstStepVisitors = new Set<string>();
  const firstStepUsers = new Set<string>();
  const skippedVisitors = new Set<string>();
  const googleLoginUsers = new Set<string>();
  const referralShareUsers = new Set<string>();
  const nextDayVisitors = new Set<string>();
  const dwellBySession = new Map<string, number>();
  const exitSectionCounts = new Map<string, number>();
  const referredRegUsers = new Set<string>();

  let visits = 0;

  for (const ev of events) {
    const detail = (ev.detail || '').trim().toLowerCase();
    const vid = (ev.visitorId || '').trim();
    const uid = (ev.userId || '').trim();
    const sid = (ev.sessionId || '').trim();

    if (ev.eventType === 'visit') {
      visits += 1;
      if (vid) visitVisitors.add(vid);
      if (ev.refCode && vid) inviteVisitors.add(vid);
      if (ev.isReturning && vid) nextDayVisitors.add(vid);
    }

    if (ev.eventType === 'user_login' || ev.eventType === 'user_registered') {
      if (uid && uid !== 'guest') googleLoginUsers.add(uid);
      if (ev.refCode && uid && uid !== 'guest') referredRegUsers.add(uid);
    }

    if (detail.startsWith('milestone:')) {
      if (vid) firstStepVisitors.add(vid);
      if (uid && uid !== 'guest') firstStepUsers.add(uid);
    } else if (detail.startsWith('signup_skipped:')) {
      if (vid) skippedVisitors.add(vid);
    } else if (detail.startsWith('referral_shared:')) {
      if (uid && uid !== 'guest') referralShareUsers.add(uid);
      else if (vid) referralShareUsers.add(vid);
    } else if (detail.startsWith('next_day_return')) {
      if (vid) nextDayVisitors.add(vid);
    } else if (detail.startsWith('dwell:')) {
      const match = /^dwell:(\d+)/.exec(detail);
      if (match && sid) {
        const secs = Math.min(7200, Math.max(0, Number(match[1])));
        const prev = dwellBySession.get(sid) ?? 0;
        if (secs > prev) dwellBySession.set(sid, secs);
      }
    } else if (detail.startsWith('exit:')) {
      const sec = detail.slice(5).split('|')[0] || ev.section;
      if (sec) {
        exitSectionCounts.set(sec, (exitSectionCounts.get(sec) ?? 0) + 1);
      }
    }
  }

  const dwellValues = Array.from(dwellBySession.values()).filter((v) => v > 0);
  const avgDwellSeconds =
    dwellValues.length > 0
      ? Math.round(dwellValues.reduce((a, b) => a + b, 0) / dwellValues.length)
      : null;

  const uniqueVisitors = visitVisitors.size;
  const googleCount = Math.max(googleLoginUsers.size, 0);
  const registeredUsers = users.length;
  const firstStepCompleted = firstStepVisitors.size;
  const referralShares = referralShareUsers.size;
  const referralInvitesVisited = inviteVisitors.size;
  const referredRegistrations = referredRegUsers.size;

  const topExitSections = Array.from(exitSectionCounts.entries())
    .map(([section, count]) => ({ section, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    visits,
    uniqueVisitors,
    avgDwellSeconds,
    firstStepCompleted,
    signupPromptSkipped: skippedVisitors.size,
    googleLogins: googleCount,
    referralShares,
    registeredUsers,
    referredRegistrations,
    referralInvitesVisited,
    nextDayReturns: nextDayVisitors.size,
    visitToGooglePct: pct(googleCount, uniqueVisitors),
    googleToReferralSharePct: pct(referralShares, googleCount),
    inviteToRegistrationPct: pct(referredRegistrations, referralInvitesVisited),
    registrationToFirstStepPct: pct(firstStepUsers.size, registeredUsers || googleCount),
    topExitSections,
  };
}
