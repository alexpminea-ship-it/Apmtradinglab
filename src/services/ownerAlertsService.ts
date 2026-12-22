import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { AppLanguage } from '../types/trading';
import type { AppNotificationItem } from '../utils/notifications';

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function pick(lang: AppLanguage, it: string, en: string, es: string): string {
  if (lang === 'en') return en;
  if (lang === 'es') return es;
  return it;
}

export interface SubscribeOwnerAlertsParams {
  lang: AppLanguage;
  onAlertsUpdate: (alerts: AppNotificationItem[]) => void;
  onNewLiveAlert: (alert: AppNotificationItem) => void;
}

/**
 * Lightweight Owner-only real-time listeners (bounded to 5–15 recent docs)
 * for new registered users, waitlist signups, PU Prime clicks, feedback, and referrals.
 * Never plays sounds for initial snapshot hydration — only on genuine new arrivals.
 */
export function subscribeOwnerLiveAlerts({
  lang,
  onAlertsUpdate,
  onNewLiveAlert,
}: SubscribeOwnerAlertsParams): () => void {
  const trackingMap = new Map<string, AppNotificationItem>();
  const waitlistMap = new Map<string, AppNotificationItem>();
  const feedbackMap = new Map<string, AppNotificationItem>();
  const referralMap = new Map<string, AppNotificationItem>();

  const seenTracking = new Set<string>();
  const seenWaitlist = new Set<string>();
  const seenFeedback = new Set<string>();
  const seenReferrals = new Set<string>();

  let initTracking = false;
  let initWaitlist = false;
  let initFeedback = false;
  let initReferrals = false;

  const emitAll = () => {
    const merged = [
      ...trackingMap.values(),
      ...waitlistMap.values(),
      ...feedbackMap.values(),
      ...referralMap.values(),
    ]
      .sort((a, b) => {
        const ta = a.timestampIso ? Date.parse(a.timestampIso) : 0;
        const tb = b.timestampIso ? Date.parse(b.timestampIso) : 0;
        return tb - ta;
      })
      .slice(0, 14);
    onAlertsUpdate(merged);
  };

  const unsubs: Unsubscribe[] = [];

  // 1) Tracking events: new registered users, partner broker clicks, saved strategies
  try {
    const trackingQ = query(
      collection(db, 'tracking_events'),
      orderBy('createdAt', 'desc'),
      limit(80)
    );
    unsubs.push(
      onSnapshot(
        trackingQ,
        (snap) => {
          trackingMap.clear();
          const newlyAdded: AppNotificationItem[] = [];

          for (const d of snap.docs) {
            const data = d.data() as Record<string, unknown>;
            const eventType = String(data.eventType ?? '');
            if (
              eventType !== 'user_registered' &&
              eventType !== 'partner_click' &&
              eventType !== 'strategy_saved'
            ) {
              continue;
            }
            const createdIso = toIsoString(data.createdAt);
            const detail = String(data.detail ?? '').trim();
            const country = String(data.countryName ?? '').trim();
            const city = String(data.city ?? '').trim();
            const location = [city, country].filter(Boolean).join(', ');
            const channel = String(data.sourceChannel ?? '').trim();
            const metaParts = [location, channel && channel !== 'direct' ? channel : '']
              .filter(Boolean)
              .join(' · ');

            let item: AppNotificationItem | null = null;
            if (eventType === 'user_registered') {
              item = {
                id: `owner_evt_reg_${d.id}`,
                category: 'account',
                tone: 'green',
                title: pick(
                  lang,
                  'Nuovo utente registrato',
                  'New registered user',
                  'Nuevo usuario registrado'
                ),
                description:
                  [detail || 'Account gratuito creato', metaParts]
                    .filter(Boolean)
                    .join(' · '),
                badgeText: pick(lang, 'NUOVO', 'NEW', 'NUEVO'),
                actionLabel: pick(lang, 'Apri Owner', 'Open Owner', 'Abrir Owner'),
                actionType: 'navigate',
                targetSection: 'owner',
                timestampIso: createdIso,
                priority: 97,
              };
            } else if (eventType === 'partner_click') {
              item = {
                id: `owner_evt_broker_${d.id}`,
                category: 'account',
                tone: 'gold',
                title: pick(
                  lang,
                  'Click link broker PU Prime',
                  'PU Prime broker link click',
                  'Clic en enlace PU Prime'
                ),
                description:
                  [detail || 'Apertura pagina affiliato', metaParts]
                    .filter(Boolean)
                    .join(' · '),
                badgeText: 'BROKER',
                actionLabel: pick(lang, 'Vedi traffico', 'View traffic', 'Ver tráfico'),
                actionType: 'navigate',
                targetSection: 'owner',
                timestampIso: createdIso,
                priority: 94,
              };
            } else if (eventType === 'strategy_saved') {
              item = {
                id: `owner_evt_strat_${d.id}`,
                category: 'account',
                tone: 'neutral',
                title: pick(
                  lang,
                  'Nuova strategia salvata',
                  'New strategy saved',
                  'Nueva estrategia guardada'
                ),
                description: detail || pick(lang, 'Strategy Builder', 'Strategy Builder', 'Strategy Builder'),
                badgeText: 'LAB',
                actionLabel: pick(lang, 'Apri Owner', 'Open Owner', 'Abrir Owner'),
                actionType: 'navigate',
                targetSection: 'owner',
                timestampIso: createdIso,
                priority: 86,
              };
            }

            if (item) {
              trackingMap.set(item.id, item);
              if (initTracking && !seenTracking.has(d.id)) {
                newlyAdded.push(item);
              }
            }
            seenTracking.add(d.id);
          }

          if (!initTracking) {
            initTracking = true;
          } else {
            for (const alert of newlyAdded) {
              onNewLiveAlert(alert);
            }
          }
          emitAll();
        },
        () => {
          // Silent ignore if unauthorized/offline
        }
      )
    );
  } catch {
    // ignore listener setup error
  }

  // 2) Waitlist signups
  try {
    const waitlistQ = query(
      collection(db, 'waitlist'),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
    unsubs.push(
      onSnapshot(
        waitlistQ,
        (snap) => {
          waitlistMap.clear();
          const newlyAdded: AppNotificationItem[] = [];

          for (const d of snap.docs) {
            const data = d.data() as Record<string, unknown>;
            const name = String(data.name ?? 'Visitatore').trim();
            const market = String(data.preferredMarket ?? '').trim();
            const item: AppNotificationItem = {
              id: `owner_evt_wl_${d.id}`,
              category: 'account',
              tone: 'gold',
              title: pick(
                lang,
                `Nuovo iscritto waitlist: ${name}`,
                `New waitlist signup: ${name}`,
                `Nueva inscripción waitlist: ${name}`
              ),
              description: market
                ? pick(
                    lang,
                    `Interesse principale: ${market}`,
                    `Primary interest: ${market}`,
                    `Interés principal: ${market}`
                  )
                : pick(lang, 'Iscrizione completata', 'Signup completed', 'Registro completado'),
              badgeText: 'WAITLIST',
              actionLabel: pick(lang, 'Apri Owner', 'Open Owner', 'Abrir Owner'),
              actionType: 'navigate',
              targetSection: 'owner',
              timestampIso: toIsoString(data.createdAt),
              priority: 96,
            };
            waitlistMap.set(item.id, item);
            if (initWaitlist && !seenWaitlist.has(d.id)) {
              newlyAdded.push(item);
            }
            seenWaitlist.add(d.id);
          }

          if (!initWaitlist) {
            initWaitlist = true;
          } else {
            for (const alert of newlyAdded) {
              onNewLiveAlert(alert);
            }
          }
          emitAll();
        },
        () => {}
      )
    );
  } catch {
    // ignore
  }

  // 3) New site feedback / star ratings
  try {
    const feedbackQ = query(
      collection(db, 'site_feedback'),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
    unsubs.push(
      onSnapshot(
        feedbackQ,
        (snap) => {
          feedbackMap.clear();
          const newlyAdded: AppNotificationItem[] = [];

          for (const d of snap.docs) {
            const data = d.data() as Record<string, unknown>;
            const rating = Number(data.rating ?? 0);
            const author = String(data.authorName ?? 'Utente').trim();
            const message = String(data.message ?? '').trim().slice(0, 90);
            const item: AppNotificationItem = {
              id: `owner_evt_fb_${d.id}`,
              category: 'account',
              tone: 'amber',
              title: pick(
                lang,
                `Nuovo feedback (${rating}/5) · ${author}`,
                `New feedback (${rating}/5) · ${author}`,
                `Nuevo feedback (${rating}/5) · ${author}`
              ),
              description: message || pick(lang, 'Nuovo messaggio ricevuto', 'New feedback submitted', 'Nuevo mensaje recibido'),
              badgeText: `${rating}★`,
              actionLabel: pick(lang, 'Leggi feedback', 'Read feedback', 'Ver feedback'),
              actionType: 'navigate',
              targetSection: 'owner',
              timestampIso: toIsoString(data.createdAt),
              priority: 93,
            };
            feedbackMap.set(item.id, item);
            if (initFeedback && !seenFeedback.has(d.id)) {
              newlyAdded.push(item);
            }
            seenFeedback.add(d.id);
          }

          if (!initFeedback) {
            initFeedback = true;
          } else {
            for (const alert of newlyAdded) {
              onNewLiveAlert(alert);
            }
          }
          emitAll();
        },
        () => {}
      )
    );
  } catch {
    // ignore
  }

  // 4) New referrals
  try {
    const refQ = query(
      collection(db, 'referrals'),
      orderBy('created_at', 'desc'),
      limit(5)
    );
    unsubs.push(
      onSnapshot(
        refQ,
        (snap) => {
          referralMap.clear();
          const newlyAdded: AppNotificationItem[] = [];

          for (const d of snap.docs) {
            const data = d.data() as Record<string, unknown>;
            const masked = String(data.invitee_masked ?? 'Tr***');
            const code = String(data.referrer_code ?? '');
            const status = String(data.status ?? 'verified');
            const item: AppNotificationItem = {
              id: `owner_evt_ref_${d.id}`,
              category: 'referral',
              tone: status === 'pending_review' ? 'amber' : 'green',
              title: pick(
                lang,
                `Nuovo referral · ${masked}`,
                `New referral · ${masked}`,
                `Nuevo referido · ${masked}`
              ),
              description: code
                ? pick(
                    lang,
                    `Codice ${code} · Stato: ${status}`,
                    `Code ${code} · Status: ${status}`,
                    `Código ${code} · Estado: ${status}`
                  )
                : status,
              badgeText: status === 'pending_review' ? 'REVIEW' : 'REF',
              actionLabel: pick(lang, 'Modera referral', 'Review referral', 'Revisar referido'),
              actionType: 'navigate',
              targetSection: 'owner',
              timestampIso: toIsoString(data.created_at),
              priority: status === 'pending_review' ? 96 : 91,
            };
            referralMap.set(item.id, item);
            if (initReferrals && !seenReferrals.has(d.id)) {
              newlyAdded.push(item);
            }
            seenReferrals.add(d.id);
          }

          if (!initReferrals) {
            initReferrals = true;
          } else {
            for (const alert of newlyAdded) {
              onNewLiveAlert(alert);
            }
          }
          emitAll();
        },
        () => {}
      )
    );
  } catch {
    // ignore
  }

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}
