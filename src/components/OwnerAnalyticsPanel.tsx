import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  ArrowRight,
  Bot,
  Check,
  Clock,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Lock,
  Monitor,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getTranslations,
  tExperience,
  tMarket,
} from '../i18n/translations';
import {
  deleteOwnerTrackingEvent,
  fetchOwnerTrackingEvents,
  fetchOwnerUsers,
  subscribeRecentTrackingEvents,
} from '../services/trackingService';
import { computePreLaunchFunnelMetrics } from '../utils/preLaunchFunnel';
import type { SaveLaunchConfigInput } from '../services/launchConfigService';
import {
  buildWaitlistCsv,
  deleteWaitlistEntry,
  fetchWaitlistSubscribers,
  updateWaitlistStatus,
} from '../services/waitlistService';
import {
  addDelegatedViewer,
  listDelegatedViewers,
  removeDelegatedViewer,
  setDelegatedViewerActive,
} from '../services/delegatedAccessService';
import {
  fetchAllBotAccessRequests,
  reviewBotAccessRequest,
} from '../services/botAccessService';
import {
  countryCodeToFlag,
  formatCountryLabel,
  formatPresenceAgo,
  PRESENCE_ACTIVE_WINDOW_MS,
  PRESENCE_HEARTBEAT_MS,
  selectCurrentlyActivePeople,
  selectRecentlyLeftPeople,
  subscribeActivePresence,
  summarizeActiveCountries,
  summarizeActiveSections,
} from '../services/presenceService';
import type {
  ActivePresenceRecord,
  AppLanguage,
  AppLaunchConfig,
  AssetClass,
  BotAccessRequestRecord,
  DelegatedViewerRecord,
  OwnerUserRecord,
  PresenceSection,
  TrackableSection,
  TrackingEventRecord,
  TrackingEventType,
  TrafficSourceChannel,
  UnlockableSection,
  WaitlistStatus,
  WaitlistSubscriberRecord,
} from '../types/trading';
import {
  ALL_MARKET_CLASSES,
  ALL_UNLOCKABLE_SECTIONS,
} from '../utils/accessControl';
import {
  buildCsvDocument,
  isOwnerAdmin,
  summarizeOwnerAnalytics,
} from '../utils/admin';
import {
  buildUserActivityMap,
  buildUserCohortSummary,
  filterEventsByRange,
  formatSessionDuration,
  getTrafficChannelLabel,
  resolveExactSourceApp,
  TRAFFIC_CHANNEL_VALUES,
  type VisitorRangeKey,
} from '../utils/visitorTelemetry';
import { buildUserReferralCode } from '../utils/referral';
import {
  deleteSiteFeedback,
  fetchOwnerSiteFeedback,
  setSiteFeedbackPublic,
  syncPublicFeedbackStats,
  updateSiteFeedbackStatus,
  type FeedbackStatus,
  type SiteFeedbackRecord,
} from '../services/feedbackService';
import { ReferralInviteCard } from './ReferralInviteCard';
import { OwnerBotArchitectureGuide } from './OwnerBotArchitectureGuide';
import { OwnerFeedbackTab } from './OwnerFeedbackTab';
import { OwnerMidasRequestsCard } from './OwnerMidasRequestsCard';
import { OwnerReferralAdminTab } from './OwnerReferralAdminTab';
import { OwnerSessionsExplorer } from './OwnerSessionsExplorer';
import { OwnerTrafficInsightsSection } from './OwnerTrafficInsightsSection';
import { PuPrimeManualDesk } from './PuPrimeManualDesk';
import type { MarketAsset } from '../types/trading';
import type { OwnerMt5Controller } from '../hooks/useOwnerAutoBot';

export type OwnerTab =
  | 'overview'
  | 'puprime_setup'
  | 'live'
  | 'journeys'
  | 'referral'
  | 'bot_requests'
  | 'feedback'
  | 'users'
  | 'events'
  | 'waitlist'
  | 'access'
  | 'bot_logic';

interface OwnerAnalyticsPanelProps {
  authUser: User | null;
  lang: AppLanguage;
  initialTab?: OwnerTab;
  launchConfig: AppLaunchConfig;
  onSaveLaunchConfig: (input: SaveLaunchConfigInput) => Promise<void>;
  isDelegatedViewer?: boolean;
  assets?: MarketAsset[];
  mt5?: OwnerMt5Controller;
}

const SECTION_ORDER: TrackableSection[] = [
  'analisi',
  'calcolatore',
  'strategia',
  'journal',
  'social',
  'academy',
  'broker',
  'account',
  'legale',
  'impostazioni',
  'waitlist',
  'bot_preview',
  'referral',
  'premium',
];

function formatIso(iso: string): string {
  if (!iso || iso.startsWith('1970-')) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

function formatIsoWithSeconds(iso: string): string {
  if (!iso || iso.startsWith('1970-')) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso.slice(0, 19);
  }
}

function formatClockTime(ms: number, withSeconds = false): string {
  if (!ms || ms <= 0) return '—';
  try {
    return new Date(ms).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      ...(withSeconds ? { second: '2-digit' } : {}),
    });
  } catch {
    return '—';
  }
}

function playSubtleArrivalChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 350);
  } catch {
    // Audio cue is optional and must never disrupt the dashboard
  }
}

function resolveEventChannel(ev: TrackingEventRecord): TrafficSourceChannel {
  return resolveExactSourceApp(ev).channel;
}

function getPresenceSectionLabel(section: PresenceSection, lang: AppLanguage): string {
  const labels: Record<PresenceSection, { it: string; en: string; es: string }> = {
    dashboard: { it: 'Dashboard', en: 'Dashboard', es: 'Panel' },
    analisi: { it: 'Grafici & Mercati', en: 'Charts & Markets', es: 'Gráficos y Mercados' },
    calcolatore: { it: 'Calcolatore Rischio', en: 'Risk Calculator', es: 'Calculadora' },
    strategia: { it: 'Strategie', en: 'Strategies', es: 'Estrategias' },
    journal: { it: 'Trading Journal', en: 'Trading Journal', es: 'Diario' },
    social: { it: 'Social Demo', en: 'Social Demo', es: 'Social Demo' },
    academy: { it: 'Academy', en: 'Academy', es: 'Academia' },
    broker: { it: 'Broker PU Prime', en: 'PU Prime Broker', es: 'Broker PU Prime' },
    account: { it: 'Account', en: 'Account', es: 'Cuenta' },
    legale: { it: 'Legale', en: 'Legal', es: 'Legal' },
    impostazioni: { it: 'Impostazioni', en: 'Settings', es: 'Ajustes' },
    waitlist: { it: "Lista d'Attesa", en: 'Waitlist', es: 'Lista de Espera' },
    bot_preview: { it: 'Anteprima Bot Demo', en: 'Bot Preview Demo', es: 'Vista Previa Bot' },
    referral: { it: 'Invite Friends', en: 'Invite Friends', es: 'Invite Friends' },
    premium: { it: 'Premium Unlocks', en: 'Premium Unlocks', es: 'Premium Unlocks' },
    bot: { it: 'Bot Trading', en: 'Trading Bot', es: 'Bot Trading' },
    owner: { it: 'Pannello Owner', en: 'Owner Panel', es: 'Panel Owner' },
  };
  return labels[section]?.[lang] ?? section;
}

function triggerCsvDownload(filename: string, csvText: string): void {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const OwnerAnalyticsPanel: React.FC<OwnerAnalyticsPanelProps> = ({
  authUser,
  lang,
  initialTab = 'overview',
  launchConfig,
  onSaveLaunchConfig,
  isDelegatedViewer = false,
  assets = [],
  mt5,
}) => {
  const isOwner = isOwnerAdmin(authUser);
  const canViewPanel = isOwner || isDelegatedViewer;
  const readOnly = !isOwner && isDelegatedViewer;
  const t = getTranslations(lang);
  const op = t.ownerPanel;

  const [tab, setTab] = useState<OwnerTab>(
    (initialTab === 'access' || initialTab === 'bot_logic') && readOnly ? 'overview' : initialTab
  );

  useEffect(() => {
    setTab(
      (initialTab === 'access' || initialTab === 'bot_logic') && readOnly ? 'overview' : initialTab
    );
  }, [initialTab, readOnly]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [users, setUsers] = useState<OwnerUserRecord[]>([]);
  const [events, setEvents] = useState<TrackingEventRecord[]>([]);
  const [waitlistSubscribers, setWaitlistSubscribers] = useState<WaitlistSubscriberRecord[]>([]);
  const [botRequests, setBotRequests] = useState<BotAccessRequestRecord[]>([]);
  const [siteFeedback, setSiteFeedback] = useState<SiteFeedbackRecord[]>([]);
  const [botReviewBusyUid, setBotReviewBusyUid] = useState<string>('');
  const [rawPresence, setRawPresence] = useState<ActivePresenceRecord[]>([]);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const [liveStatus, setLiveStatus] = useState<'connecting' | 'live' | 'error'>('connecting');
  const [lastLivePushMs, setLastLivePushMs] = useState<number>(0);
  const [liveSectionFilter, setLiveSectionFilter] = useState<PresenceSection | 'all'>('all');
  const [liveSoundEnabled, setLiveSoundEnabled] = useState<boolean>(false);
  const [recentLiveEvents, setRecentLiveEvents] = useState<TrackingEventRecord[]>([]);
  const [liveEventsStatus, setLiveEventsStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [sectionTransitions, setSectionTransitions] = useState<
    Record<string, { from: PresenceSection; to: PresenceSection; atMs: number }>
  >({});
  const prevSectionsRef = useRef<Map<string, PresenceSection>>(new Map());
  const seenSessionIdsRef = useRef<Set<string> | null>(null);
  const liveSoundRef = useRef<boolean>(false);
  liveSoundRef.current = liveSoundEnabled;
  const [delegates, setDelegates] = useState<DelegatedViewerRecord[]>([]);
  const [newDelegateEmail, setNewDelegateEmail] = useState('');
  const [newDelegateLabel, setNewDelegateLabel] = useState('');
  const [delegateBusy, setDelegateBusy] = useState(false);
  const [delegateFeedback, setDelegateFeedback] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userLevelFilter, setUserLevelFilter] = useState<string>('all');
  const [userMarketFilter, setUserMarketFilter] = useState<string>('all');
  const [eventsLimit, setEventsLimit] = useState<number>(400);
  const [analyticsRange, setAnalyticsRange] = useState<VisitorRangeKey>('30d');
  const [eventFilter, setEventFilter] = useState<TrackingEventType | 'all'>('all');
  const [channelFilter, setChannelFilter] = useState<TrafficSourceChannel | 'all'>('all');
  const [eventSearch, setEventSearch] = useState('');
  const [waitlistSearch, setWaitlistSearch] = useState('');
  const [waitlistFilter, setWaitlistFilter] = useState<WaitlistStatus | 'all'>('all');

  const [draftFullLaunch, setDraftFullLaunch] = useState<boolean>(launchConfig.fullLaunch);
  const [draftSections, setDraftSections] = useState<UnlockableSection[]>(launchConfig.unlockedSections);
  const [draftMarkets, setDraftMarkets] = useState<AssetClass[]>(launchConfig.unlockedMarkets);
  const [savingLaunch, setSavingLaunch] = useState(false);
  const [launchFeedback, setLaunchFeedback] = useState('');

  useEffect(() => {
    setDraftFullLaunch(launchConfig.fullLaunch);
    setDraftSections(launchConfig.unlockedSections);
    setDraftMarkets(launchConfig.unlockedMarkets);
  }, [launchConfig]);

  const toggleDraftSection = (sec: UnlockableSection) => {
    setLaunchFeedback('');
    setDraftSections((prev) =>
      prev.includes(sec) ? prev.filter((item) => item !== sec) : [...prev, sec]
    );
  };

  const toggleDraftMarket = (market: AssetClass) => {
    setLaunchFeedback('');
    setDraftMarkets((prev) =>
      prev.includes(market) ? prev.filter((item) => item !== market) : [...prev, market]
    );
  };

  const handleSaveLaunchSettings = async (overrideFullLaunch?: boolean) => {
    if (readOnly) return;
    const nextFull = typeof overrideFullLaunch === 'boolean' ? overrideFullLaunch : draftFullLaunch;
    setDraftFullLaunch(nextFull);
    setSavingLaunch(true);
    setLaunchFeedback('');
    setError('');
    try {
      await onSaveLaunchConfig({
        fullLaunch: nextFull,
        unlockedSections: draftSections,
        unlockedMarkets: draftMarkets,
      });
      setLaunchFeedback(
        nextFull
          ? (lang === 'en' ? 'Full Launch activated for all users.' : 'Lancio Completo attivato per tutti gli utenti.')
          : (lang === 'en' ? 'Pre-Launch access rules saved.' : 'Regole Pre-Lancio e categorie salvate con successo.')
      );
    } catch {
      setError(op.loadError);
    } finally {
      setSavingLaunch(false);
    }
  };

  const loadData = useCallback(async () => {
    if (!canViewPanel) return;
    setLoading(true);
    setError('');
    try {
      const [
        loadedUsers,
        loadedEvents,
        loadedWaitlist,
        loadedDelegates,
        loadedBotRequests,
        loadedFeedback,
      ] = await Promise.all([
        fetchOwnerUsers(60, readOnly),
        fetchOwnerTrackingEvents(eventsLimit, readOnly),
        fetchWaitlistSubscribers(150, readOnly),
        isOwner ? listDelegatedViewers(100) : Promise.resolve([] as DelegatedViewerRecord[]),
        fetchAllBotAccessRequests(100).catch(() => [] as BotAccessRequestRecord[]),
        fetchOwnerSiteFeedback(150).catch(() => [] as SiteFeedbackRecord[]),
      ]);
      setUsers(loadedUsers);
      setEvents(loadedEvents);
      setWaitlistSubscribers(loadedWaitlist);
      setBotRequests(loadedBotRequests);
      setSiteFeedback(loadedFeedback);
      if (isOwner) {
        setDelegates(loadedDelegates);
      }
    } catch {
      setError(op.loadError);
    } finally {
      setLoading(false);
    }
  }, [canViewPanel, isOwner, readOnly, eventsLimit, op.loadError]);

  const handleUpdateFeedbackStatus = async (id: string, status: FeedbackStatus) => {
    if (readOnly) return;
    await updateSiteFeedbackStatus(id, status);
    setSiteFeedback((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status, updatedAtIso: new Date().toISOString() }
          : item
      )
    );
  };

  const handleToggleFeedbackPublic = async (
    item: SiteFeedbackRecord,
    nextPublic: boolean
  ) => {
    if (readOnly) return;
    await setSiteFeedbackPublic(item, nextPublic);
    setSiteFeedback((prev) =>
      prev.map((row) =>
        row.id === item.id
          ? { ...row, isPublic: nextPublic, updatedAtIso: new Date().toISOString() }
          : row
      )
    );
    await syncPublicFeedbackStats(siteFeedback).catch(() => undefined);
  };

  const handleSyncPublicStats = async () => {
    if (readOnly) return;
    await syncPublicFeedbackStats(siteFeedback);
  };

  const handleDeleteFeedback = async (id: string, isPublic?: boolean) => {
    if (readOnly) return;
    await deleteSiteFeedback(id, Boolean(isPublic));
    const next = siteFeedback.filter((item) => item.id !== id);
    setSiteFeedback(next);
    await syncPublicFeedbackStats(next).catch(() => undefined);
  };

  const handleReviewBotRequest = async (
    targetUid: string,
    decision: 'verified' | 'rejected'
  ) => {
    if (!isOwner || !authUser?.email) return;
    setBotReviewBusyUid(targetUid);
    setError('');
    try {
      await reviewBotAccessRequest(targetUid, decision, authUser.email);
      setBotRequests((prev) =>
        prev.map((item) =>
          item.uid === targetUid
            ? {
                ...item,
                status: decision,
                reviewedBy: authUser.email ?? '',
                updatedAtIso: new Date().toISOString(),
              }
            : item
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : op.loadError);
    } finally {
      setBotReviewBusyUid('');
    }
  };

  useEffect(() => {
    if (canViewPanel) {
      void loadData();
    }
  }, [canViewPanel, loadData]);

  useEffect(() => {
    if (!canViewPanel) return;
    setLiveStatus('connecting');
    const unsubscribe = subscribeActivePresence(
      (records) => {
        const now = Date.now();
        setRawPresence(records);
        setPresenceNowMs(now);
        setLastLivePushMs(now);
        setLiveStatus('live');

        // Track live section transitions (e.g. Home -> Academy)
        const prevMap = prevSectionsRef.current;
        const newTransitions: Record<string, { from: PresenceSection; to: PresenceSection; atMs: number }> = {};
        const nextMap = new Map<string, PresenceSection>();
        for (const rec of records) {
          nextMap.set(rec.sessionId, rec.section);
          const prevSec = prevMap.get(rec.sessionId);
          if (prevSec && prevSec !== rec.section && now - rec.lastSeenAtMs <= PRESENCE_ACTIVE_WINDOW_MS) {
            newTransitions[rec.sessionId] = {
              from: prevSec,
              to: rec.section,
              atMs: now,
            };
          }
        }
        prevSectionsRef.current = nextMap;
        if (Object.keys(newTransitions).length > 0) {
          setSectionTransitions((prev) => ({ ...prev, ...newTransitions }));
        }

        // Optional arrival chime for new active visitors (skip initial snapshot & self)
        const activeNow = selectCurrentlyActivePeople(records, now);
        const currentIds = new Set(activeNow.map((p) => p.sessionId));
        if (seenSessionIdsRef.current === null) {
          seenSessionIdsRef.current = currentIds;
        } else {
          const prevIds = seenSessionIdsRef.current;
          let hasNewVisitor = false;
          for (const person of activeNow) {
            const isSelf = Boolean(authUser?.uid && person.userId === authUser.uid);
            if (!isSelf && !prevIds.has(person.sessionId)) {
              hasNewVisitor = true;
              break;
            }
          }
          seenSessionIdsRef.current = currentIds;
          if (hasNewVisitor && liveSoundRef.current) {
            playSubtleArrivalChime();
          }
        }
      },
      () => {
        setLiveStatus('error');
      }
    );
    const ticker = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 1_000);
    return () => {
      unsubscribe();
      window.clearInterval(ticker);
    };
  }, [canViewPanel, authUser?.uid]);

  useEffect(() => {
    if (!canViewPanel || tab !== 'live') {
      setLiveEventsStatus('idle');
      return;
    }
    setLiveEventsStatus('connecting');
    const unsubscribe = subscribeRecentTrackingEvents(
      (rows) => {
        setRecentLiveEvents(rows);
        setLiveEventsStatus('live');
      },
      () => {
        setLiveEventsStatus('error');
      },
      30
    );
    return () => unsubscribe();
  }, [canViewPanel, tab]);

  const handleAddDelegate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setDelegateBusy(true);
    setDelegateFeedback('');
    setError('');
    try {
      const created = await addDelegatedViewer(newDelegateEmail, newDelegateLabel);
      setDelegates((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      setNewDelegateEmail('');
      setNewDelegateLabel('');
      setDelegateFeedback(
        lang === 'en'
          ? `Added ${created.email} with read-only full access + personal bot.`
          : `Email ${created.email} aggiunta con accesso completo in sola lettura e bot personale attivo.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : op.loadError);
    } finally {
      setDelegateBusy(false);
    }
  };

  const handleToggleDelegate = async (item: DelegatedViewerRecord) => {
    if (!isOwner) return;
    setDelegateBusy(true);
    setDelegateFeedback('');
    setError('');
    try {
      const nextActive = !item.active;
      await setDelegatedViewerActive(item.id, nextActive);
      setDelegates((prev) =>
        prev.map((d) => (d.id === item.id ? { ...d, active: nextActive } : d))
      );
    } catch {
      setError(op.loadError);
    } finally {
      setDelegateBusy(false);
    }
  };

  const handleRemoveDelegate = async (item: DelegatedViewerRecord) => {
    if (!isOwner) return;
    setDelegateBusy(true);
    setDelegateFeedback('');
    setError('');
    try {
      const result = await removeDelegatedViewer(item.id);
      if (result === 'disabled') {
        setDelegates((prev) =>
          prev.map((d) => (d.id === item.id ? { ...d, active: false } : d))
        );
        setDelegateFeedback(
          lang === 'en'
            ? `Access disabled for ${item.email}.`
            : `Accesso disattivato per ${item.email}.`
        );
      } else {
        setDelegates((prev) => prev.filter((d) => d.id !== item.id));
        setDelegateFeedback(
          lang === 'en'
            ? `Removed ${item.email}.`
            : `Accesso revocato per ${item.email}.`
        );
      }
    } catch {
      setError(op.loadError);
    } finally {
      setDelegateBusy(false);
    }
  };

  const summary = useMemo(
    () => summarizeOwnerAnalytics(events, users),
    [events, users]
  );

  const userLookup = useMemo(() => {
    const map = new Map<string, OwnerUserRecord>();
    for (const u of users) {
      map.set(u.uid, u);
    }
    return map;
  }, [users]);

  const activePeople = useMemo(
    () => selectCurrentlyActivePeople(rawPresence, presenceNowMs),
    [rawPresence, presenceNowMs]
  );

  const recentlyLeftPeople = useMemo(
    () => selectRecentlyLeftPeople(rawPresence, presenceNowMs),
    [rawPresence, presenceNowMs]
  );

  const activeSections = useMemo(
    () => summarizeActiveSections(activePeople),
    [activePeople]
  );

  const filteredActivePeople = useMemo(
    () =>
      liveSectionFilter === 'all'
        ? activePeople
        : activePeople.filter((p) => p.section === liveSectionFilter),
    [activePeople, liveSectionFilter]
  );

  const activeCountries = useMemo(
    () => summarizeActiveCountries(activePeople, lang),
    [activePeople, lang]
  );

  const activeRegisteredCount = useMemo(
    () => activePeople.filter((p) => p.isAuthenticated).length,
    [activePeople]
  );
  const activeGuestsCount = activePeople.length - activeRegisteredCount;
  const activeMobileCount = useMemo(
    () => activePeople.filter((p) => p.deviceType === 'mobile').length,
    [activePeople]
  );
  const activeDesktopCount = activePeople.length - activeMobileCount;

  const userActivityMap = useMemo(() => buildUserActivityMap(events), [events]);
  const userCohort = useMemo(() => buildUserCohortSummary(users), [users]);

  const userLevelOptions = useMemo(
    () => Array.from(new Set(users.map((u) => u.experienceLevel))).sort(),
    [users]
  );
  const userMarketOptions = useMemo(
    () => Array.from(new Set(users.map((u) => u.preferredMarket))).sort(),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userLevelFilter !== 'all' && u.experienceLevel !== userLevelFilter) return false;
      if (userMarketFilter !== 'all' && u.preferredMarket !== userMarketFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.preferredMarket.toLowerCase().includes(q) ||
        (userActivityMap.get(u.uid)?.city ?? '').toLowerCase().includes(q) ||
        (userActivityMap.get(u.uid)?.countryName ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userLevelFilter, userMarketFilter, userActivityMap]);

  const filteredEvents = useMemo(() => {
    const ranged = filterEventsByRange(events, analyticsRange);
    const q = eventSearch.trim().toLowerCase();
    return ranged.filter((ev) => {
      if (eventFilter !== 'all' && ev.eventType !== eventFilter) return false;
      const ch = resolveEventChannel(ev);
      if (channelFilter !== 'all' && ch !== channelFilter) return false;
      if (!q) return true;
      const matchedUser = ev.userId !== 'guest' ? userLookup.get(ev.userId) : undefined;
      return (
        ev.detail.toLowerCase().includes(q) ||
        ev.section.toLowerCase().includes(q) ||
        ev.referrerHost.toLowerCase().includes(q) ||
        (ev.utmSource ?? '').toLowerCase().includes(q) ||
        (ev.utmCampaign ?? '').toLowerCase().includes(q) ||
        (ev.refCode ?? '').toLowerCase().includes(q) ||
        (ev.city ?? '').toLowerCase().includes(q) ||
        (ev.region ?? '').toLowerCase().includes(q) ||
        (ev.countryName ?? '').toLowerCase().includes(q) ||
        (ev.countryCode ?? '').toLowerCase().includes(q) ||
        (ev.os ?? '').toLowerCase().includes(q) ||
        (ev.browser ?? '').toLowerCase().includes(q) ||
        resolveExactSourceApp(ev, lang).label.toLowerCase().includes(q) ||
        ch.toLowerCase().includes(q) ||
        ev.visitorId.toLowerCase().includes(q) ||
        (matchedUser?.displayName ?? '').toLowerCase().includes(q) ||
        (matchedUser?.email ?? '').toLowerCase().includes(q)
      );
    });
  }, [events, analyticsRange, eventFilter, channelFilter, eventSearch, userLookup, lang]);

  const handleDeleteEvent = async (eventId: string) => {
    if (readOnly) return;
    try {
      await deleteOwnerTrackingEvent(eventId);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    } catch {
      setError(op.loadError);
    }
  };

  const filteredWaitlist = useMemo(() => {
    return waitlistSubscribers.filter((s) => {
      const matchesFilter = waitlistFilter === 'all' || s.status === waitlistFilter;
      const q = waitlistSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.preferredMarket.toLowerCase().includes(q) ||
        s.referralCode.toLowerCase().includes(q) ||
        (s.referredByCode ?? '').toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [waitlistSubscribers, waitlistFilter, waitlistSearch]);

  const handleUpdateWaitlistStatus = async (id: string, newStatus: WaitlistStatus) => {
    if (readOnly) return;
    try {
      await updateWaitlistStatus(id, newStatus);
      setWaitlistSubscribers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: newStatus } : s))
      );
    } catch {
      setError(op.loadError);
    }
  };

  const handleDeleteWaitlistSubscriber = async (id: string) => {
    if (readOnly) return;
    try {
      await deleteWaitlistEntry(id);
      setWaitlistSubscribers((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setError(op.loadError);
    }
  };

  const handleExportWaitlist = () => {
    if (readOnly) return;
    const csv = buildWaitlistCsv(filteredWaitlist);
    triggerCsvDownload('apm-waitlist-subscribers.csv', csv);
  };

  const handleExportUsers = () => {
    const csv = buildCsvDocument(
      [
        'UID',
        op.colUser,
        op.colEmail,
        op.colLevel,
        op.colMarket,
        op.colStrategies,
        'Eventi Tracciati',
        'Click PU Prime',
        'Paese / Città',
        'Ultimo Canale',
        'Ultima Attività',
        op.colRegisteredAt,
      ],
      filteredUsers.map((u) => {
        const act = userActivityMap.get(u.uid);
        const loc = act
          ? [act.countryCode ? formatCountryLabel(act.countryCode, act.countryName, lang) : '', act.city]
              .filter(Boolean)
              .join(' · ')
          : '';
        return [
          u.uid,
          u.displayName,
          u.email,
          u.experienceLevel,
          u.preferredMarket,
          u.strategiesCount,
          act?.eventsCount ?? 0,
          act?.partnerClicks ?? 0,
          loc,
          act?.lastChannel ? getTrafficChannelLabel(act.lastChannel, lang) : '',
          act?.lastSeenAtIso ?? '',
          u.createdAtIso,
        ];
      })
    );
    triggerCsvDownload('apm-users-export.csv', csv);
  };

  const handleExportEvents = () => {
    const csv = buildCsvDocument(
      [
        op.colTime,
        op.colEvent,
        'Canale Origine',
        'Social / App Esatta',
        'Metodo Rilevazione',
        'Referrer',
        'UTM Source',
        'UTM Medium',
        'UTM Campaign',
        'Codice Referral',
        'Paese',
        'Codice Paese',
        'Città',
        'Regione',
        op.colSection,
        op.colDetail,
        'Landing Path',
        op.colVisitor,
        'Tipo Visitatore',
        op.colDeviceLang,
        'OS',
        'Browser',
        'Fuso Orario',
      ],
      filteredEvents.map((ev) => {
        const exact = resolveExactSourceApp(ev, lang);
        return [
          ev.createdAtIso,
          op.eventTypes[ev.eventType],
          getTrafficChannelLabel(exact.channel, lang),
          exact.label,
          exact.methodLabel,
          ev.referrerHost,
          ev.utmSource ?? '',
          ev.utmMedium ?? '',
          ev.utmCampaign ?? '',
          ev.refCode ?? '',
          formatCountryLabel(ev.countryCode, ev.countryName, lang),
          ev.countryCode ?? '',
          ev.city ?? '',
          ev.region ?? '',
          t.nav[ev.section].label,
          ev.detail,
          ev.landingPath ?? '',
          ev.userId === 'guest'
            ? ev.visitorId
            : userLookup.get(ev.userId)?.email ?? ev.userId,
          ev.isReturning === undefined ? '' : ev.isReturning ? 'Ritorno' : 'Nuovo',
          `${ev.deviceType} / ${ev.language}`,
          ev.os ?? '',
          ev.browser ?? '',
          ev.timezone ?? '',
        ];
      })
    );
    triggerCsvDownload('apm-visits-events-export.csv', csv);
  };

  if (!canViewPanel) {
    return null;
  }

  const maxSectionCount = Math.max(
    1,
    ...SECTION_ORDER.map((s) => summary.sectionCounts[s] ?? 0)
  );

  return (
    <section
      aria-label={op.ariaSection}
      className="space-y-6 rounded-xl obsidian-panel border-white/[0.12] p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#59F6DB]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {readOnly
                ? (lang === 'en' ? 'Read-Only Authorized View' : 'Visualizzazione Autorizzata · Solo Lettura')
                : op.badge}
            </span>
          </div>
          <h2 className="text-xl font-semibold text-[#F1F6FF] mt-1">
            {op.title}
          </h2>
          <p className="text-xs text-[#A3B4CD] mt-0.5">{op.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!readOnly && (
            <button
              type="button"
              onClick={() => setTab('bot_logic')}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                tab === 'bot_logic'
                  ? 'bg-[#59F6DB]/20 border-[#59F6DB]/60 text-[#59F6DB]'
                  : 'bg-[#080E1B] border-[#59F6DB]/35 hover:border-[#59F6DB] text-[#59F6DB]'
              }`}
            >
              <Cpu className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{lang === 'en' ? 'Bot Logic (Site vs MT5)' : 'Logica Bot (Sito vs MT5)'}</span>
            </button>
          )}

          {events.length >= eventsLimit && eventsLimit < 1000 && (
            <button
              type="button"
              disabled={loading}
              onClick={() => setEventsLimit(1000)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/60 text-xs font-medium text-[#59F6DB] whitespace-nowrap transition-colors disabled:opacity-50"
            >
              {lang === 'en' ? 'Load deeper history (1000)' : 'Carica storico (1000)'}
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/60 text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-2 whitespace-nowrap transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#59F6DB] ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{op.refreshBtn}</span>
          </button>
        </div>
      </div>

      {readOnly && (
        <div
          role="status"
          className="rounded-xl bg-[#59F6DB]/10 border border-white/[0.12] px-4 py-3 text-xs text-[#59F6DB] flex items-center gap-2.5"
        >
          <ShieldCheck className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
          <span>
            {lang === 'en'
              ? 'Read-Only Mode active: you can inspect analytics and use the full site including your personal isolated bot, without modifying global settings or other users.'
              : 'Modalità Solo Lettura attiva: puoi controllare tutto il sito e usare il tuo bot personale isolato, senza poter modificare impostazioni globali, lista d’attesa o dati altrui.'}
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-3 text-xs text-[#FF8AA3]"
        >
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setTab('live')}
          className="text-left rounded-xl bg-gradient-to-br from-[#22C55E]/15 to-[#080E1B] border border-[#22C55E]/40 hover:border-[#22C55E] p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span className="font-semibold text-[#57EDC4] inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" aria-hidden="true" />
              <span>{lang === 'en' ? 'Online Now' : 'Online Ora'}</span>
            </span>
            <Radio className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-black tabular-nums text-[#57EDC4]">
            {activePeople.length}
          </div>
          <div className="mt-1 text-[10px] text-[#A3B4CD] truncate">
            {activeRegisteredCount} {lang === 'en' ? 'reg' : 'reg'} · {activeGuestsCount}{' '}
            {lang === 'en' ? 'guests' : 'ospiti'}
            {activeCountries.length > 0 ? ` · ${activeCountries[0].flag} ${activeCountries[0].count}` : ''}
          </div>
        </button>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>{op.kpiVisits}</span>
            <Eye className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-[#F1F6FF]">
            {summary.totalVisits}
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>{op.kpiUniqueVisitors}</span>
            <Activity className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-[#F1F6FF]">
            {summary.uniqueVisitors}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTab('waitlist')}
          className="text-left rounded-xl bg-gradient-to-br from-[#59F6DB]/15 to-[#080E1B] border border-[#59F6DB]/40 hover:border-[#59F6DB] p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span className="font-semibold text-[#59F6DB]">{lang === 'en' ? 'Launch Waitlist' : "Lista d'Attesa Lancio"}</span>
            <span className="text-[10px] font-bold text-[#59F6DB]">
              {launchConfig.fullLaunch
                ? (lang === 'en' ? 'FULL LAUNCH' : 'LANCIO COMPLETO')
                : (lang === 'en' ? 'PRE-LAUNCH' : 'PRE-LANCIO')}
            </span>
          </div>
          <div className="mt-1.5 text-2xl font-mono font-black tabular-nums text-[#59F6DB]">
            {waitlistSubscribers.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('users')}
          className="text-left rounded-xl bg-[#080E1B] border border-white/[0.12] hover:border-[#59F6DB] p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>{op.kpiRegisteredUsers}</span>
            <Users className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-[#59F6DB]">
            {summary.totalRegisteredUsers}
          </div>
        </button>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>{op.kpiPartnerClicks}</span>
            <ExternalLink
              className="h-4 w-4 text-[#59F6DB]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-[#59F6DB]">
            {summary.totalPartnerClicks}
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#080E1B] p-1.5 border border-white/[0.08] w-full"
          role="tablist"
        >
          {(
            [
              { id: 'overview', label: op.tabOverview },
              {
                id: 'puprime_setup',
                label: lang === 'en' ? 'PU Prime Manual Setup' : 'PU Prime Setup Manuale',
              },
              {
                id: 'live',
                label:
                  lang === 'en'
                    ? `Online Now (${activePeople.length})`
                    : `Online Ora (${activePeople.length})`,
                liveDot: true,
              },
              {
                id: 'journeys',
                label:
                  lang === 'en'
                    ? 'Session Journeys'
                    : 'Percorsi Sessione',
              },
              {
                id: 'bot_requests',
                label:
                  lang === 'en'
                    ? `PU Prime Bot Checks (${botRequests.length})`
                    : `Verifiche Bot PU Prime (${botRequests.length})`,
              },
              {
                id: 'referral',
                label: 'Referral & Crediti',
              },
              {
                id: 'feedback',
                label:
                  lang === 'en'
                    ? `Ideas & Ratings (${siteFeedback.length})`
                    : `Idee & Valutazioni (${siteFeedback.length})`,
              },
              {
                id: 'waitlist',
                label: `🚀 ${lang === 'en' ? 'Launch Waitlist' : "Lista d'Attesa Lancio"} (${waitlistSubscribers.length})`,
              },
              {
                id: 'users',
                label: `${op.tabUsers} (${users.length})`,
              },
              {
                id: 'events',
                label: `${op.tabEvents} (${events.length})`,
              },
              ...(!readOnly
                ? [
                    {
                      id: 'bot_logic' as OwnerTab,
                      label: lang === 'en'
                        ? 'Bot Logic (Site vs MT5)'
                        : 'Logica Bot (Sito vs MT5)',
                    },
                    {
                      id: 'access' as OwnerTab,
                      label: lang === 'en'
                        ? `Delegated Access (${delegates.length})`
                        : `Accessi Delegati (${delegates.length})`,
                    },
                  ]
                : []),
            ] as Array<{ id: OwnerTab; label: string; liveDot?: boolean }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                tab === item.id
                  ? 'gold-metallic-btn font-semibold'
                  : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              {item.liveDot && (
                <span
                  className={`h-2 w-2 rounded-full ${
                    tab === item.id ? 'bg-[#080E1B]' : 'bg-[#22C55E] animate-pulse'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {!readOnly && tab === 'users' && (
          <button
            type="button"
            onClick={handleExportUsers}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/50 text-xs font-medium text-[#F1F6FF] transition-colors inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
            <span>{op.exportUsersCsv}</span>
          </button>
        )}

        {!readOnly && tab === 'events' && (
          <button
            type="button"
            onClick={handleExportEvents}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/50 text-xs font-medium text-[#F1F6FF] transition-colors inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
            <span>{op.exportEventsCsv}</span>
          </button>
        )}
      </div>

      {loading && events.length === 0 && users.length === 0 ? (
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-6 text-xs text-[#A3B4CD]">
          {op.loading}
        </div>
      ) : null}

      {/* Tab: Online Now (Real-Time Presence, Live Events & Recent Exits) */}
      {tab === 'live' && (
        <div className="space-y-4">
          {/* Real-Time Stream Bar */}
          <div className="rounded-xl bg-[#080E1B] border border-[#22C55E]/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-[#F1F6FF]">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    liveStatus === 'live'
                      ? 'bg-[#22C55E] animate-pulse'
                      : liveStatus === 'error'
                        ? 'bg-rose-400'
                        : 'bg-amber-400 animate-pulse'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {liveStatus === 'live'
                    ? 'Stream Live Attivo'
                    : liveStatus === 'error'
                      ? 'Errore Stream Live'
                      : 'Connessione al feed live...'}
                </span>
              </span>
              <span className="text-[#A3B4CD] font-mono text-[11px]">
                Ping {Math.round(PRESENCE_HEARTBEAT_MS / 1000)}s · Finestra {Math.round(PRESENCE_ACTIVE_WINDOW_MS / 1000)}s
              </span>
              {lastLivePushMs > 0 && (
                <span className="text-[#57EDC4] font-mono text-[11px] inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  <span>Ultimo push {formatClockTime(lastLivePushMs, true)}</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLiveSoundEnabled((prev) => !prev)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                liveSoundEnabled
                  ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                  : 'bg-[#0E1728] border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              {liveSoundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{liveSoundEnabled ? 'Suono arrivi: ON' : 'Suono arrivi: OFF'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Live Summary */}
            <div className="rounded-xl bg-[#080E1B] border border-[#22C55E]/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#F1F6FF]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E] animate-pulse" aria-hidden="true" />
                  <span>Persone Attive Ora</span>
                </div>
                <span className="text-[11px] font-mono text-[#57EDC4]">LIVE</span>
              </div>
              <div className="flex items-baseline gap-3">
                <div className="text-3xl font-mono font-black tabular-nums text-[#57EDC4]">
                  {activePeople.length}
                </div>
                {recentlyLeftPeople.length > 0 && (
                  <span className="text-[11px] font-mono text-[#A3B4CD]">
                    + {recentlyLeftPeople.length} usciti da poco
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08] text-xs">
                <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2">
                  <div className="text-[11px] text-[#A3B4CD]">Registrati</div>
                  <div className="font-mono font-bold text-[#59F6DB] text-base">
                    {activeRegisteredCount}
                  </div>
                </div>
                <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2">
                  <div className="text-[11px] text-[#A3B4CD]">Ospiti</div>
                  <div className="font-mono font-bold text-[#F1F6FF] text-base">
                    {activeGuestsCount}
                  </div>
                </div>
                <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2 flex items-center justify-between">
                  <span className="text-[11px] text-[#A3B4CD] inline-flex items-center gap-1">
                    <Smartphone className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                    Mobile
                  </span>
                  <span className="font-mono font-bold text-[#F1F6FF]">{activeMobileCount}</span>
                </div>
                <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2 flex items-center justify-between">
                  <span className="text-[11px] text-[#A3B4CD] inline-flex items-center gap-1">
                    <Monitor className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                    Desktop
                  </span>
                  <span className="font-mono font-bold text-[#F1F6FF]">{activeDesktopCount}</span>
                </div>
              </div>
            </div>

            {/* Active Countries Breakdown */}
            <div className="lg:col-span-2 rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                  <span>Paesi Collegati in Questo Momento</span>
                </h3>
                <span className="text-[11px] font-mono text-[#A3B4CD]">
                  {activeCountries.length} {activeCountries.length === 1 ? 'paese' : 'paesi'}
                </span>
              </div>

              {activeCountries.length === 0 ? (
                <p className="text-xs text-[#A3B4CD] py-4">
                  Nessuna connessione attiva rilevata in questo momento.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeCountries.map((country) => {
                    const pct = Math.max(
                      6,
                      Math.round((country.count / Math.max(1, activePeople.length)) * 100)
                    );
                    return (
                      <div
                        key={country.countryCode}
                        className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#F1F6FF] inline-flex items-center gap-2 truncate">
                            <span className="text-base leading-none" aria-hidden="true">
                              {country.flag}
                            </span>
                            <span className="truncate">{country.countryName}</span>
                            {country.countryCode !== 'ZZ' && (
                              <span className="text-[10px] font-mono text-[#A3B4CD]">
                                {country.countryCode}
                              </span>
                            )}
                          </span>
                          <span className="font-mono font-bold text-[#59F6DB] shrink-0">
                            {country.count}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#22C55E] to-[#59F6DB]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Live Active People List */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F6FF]">
                    Persone sul Sito in Tempo Reale
                  </h3>
                  <p className="text-[11px] text-[#A3B4CD]">
                    Aggiornamento istantaneo su arrivo, cambio pagina e ritorno nella scheda (tick ogni 1s).
                  </p>
                </div>
              </div>

              {/* Filter by active section */}
              {activeSections.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setLiveSectionFilter('all')}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      liveSectionFilter === 'all'
                        ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB]'
                        : 'bg-[#0E1728] border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
                    }`}
                  >
                    Tutte ({activePeople.length})
                  </button>
                  {activeSections.map((item) => (
                    <button
                      key={item.section}
                      type="button"
                      onClick={() => setLiveSectionFilter(item.section)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        liveSectionFilter === item.section
                          ? 'bg-[#22C55E]/15 border-[#22C55E]/50 text-[#57EDC4]'
                          : 'bg-[#0E1728] border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
                      }`}
                    >
                      {getPresenceSectionLabel(item.section, 'it')} ({item.count})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredActivePeople.length === 0 ? (
              <div className="p-6 text-xs text-[#A3B4CD] text-center">
                {activePeople.length === 0
                  ? 'In attesa di sessioni attive...'
                  : 'Nessuna persona attiva in questa sezione al momento.'}
              </div>
            ) : (
              <>
                {/* Mobile Cards (zero horizontal scroll at 390px) */}
                <div className="md:hidden divide-y divide-white/[0.06]">
                  {filteredActivePeople.map((person) => {
                    const isSelf = Boolean(authUser?.uid && person.userId === authUser.uid);
                    const ownerEmail =
                      !readOnly && person.isAuthenticated
                        ? userLookup.get(person.userId)?.email
                        : undefined;
                    const countryLabel = formatCountryLabel(person.countryCode, person.countryName, 'it');
                    const flag = countryCodeToFlag(person.countryCode);
                    const placeSub = [person.city, person.region].filter(Boolean).join(', ');
                    const exact = resolveExactSourceApp(person, 'it');
                    const isJustArrived = presenceNowMs - person.startedAtMs < 15_000;
                    const tr = sectionTransitions[person.sessionId];
                    const showTransition = Boolean(tr && presenceNowMs - tr.atMs < 12_000);

                    return (
                      <div
                        key={person.sessionId}
                        className={`p-3.5 space-y-2 ${
                          showTransition
                            ? 'bg-[#59F6DB]/[0.06]'
                            : isJustArrived
                              ? 'bg-[#22C55E]/[0.05]'
                              : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="h-2 w-2 rounded-full bg-[#22C55E] shrink-0" aria-hidden="true" />
                              <span className="font-semibold text-[#F1F6FF] truncate">
                                {person.displayName}
                              </span>
                              {isSelf && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#22C55E]/15 text-[#57EDC4] border border-[#22C55E]/30">
                                  Tu
                                </span>
                              )}
                              {isJustArrived && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#22C55E]/20 text-[#57EDC4]">
                                  Nuovo
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                                  person.isAuthenticated
                                    ? 'bg-[#59F6DB]/15 text-[#59F6DB] border-[#59F6DB]/30'
                                    : 'bg-white/[0.04] text-[#A3B4CD] border-white/[0.08]'
                                }`}
                              >
                                {person.isAuthenticated ? 'Registrato' : 'Ospite'}
                              </span>
                            </div>
                            {ownerEmail && (
                              <div className="text-[11px] text-[#A3B4CD] truncate mt-0.5 pl-3.5">
                                {ownerEmail}
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-[11px] text-[#57EDC4]">
                              {formatPresenceAgo(person.lastSeenAtMs, presenceNowMs, 'it')}
                            </div>
                            <div className="font-mono text-[10px] text-[#A3B4CD]">
                              {formatSessionDuration(person.startedAtMs, presenceNowMs)}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {showTransition && tr ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#59F6DB]/15 border border-[#59F6DB]/40 text-[#59F6DB] font-medium">
                              <span>{getPresenceSectionLabel(tr.from, 'it')}</span>
                              <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              <span>{getPresenceSectionLabel(tr.to, 'it')}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#0E1728] border border-white/[0.08] text-[#59F6DB] font-medium">
                              {getPresenceSectionLabel(person.section, 'it')}
                            </span>
                          )}
                          <span className="text-[#F1F6FF]">
                            {flag} {placeSub || countryLabel}
                          </span>
                          <span className="text-[#A3B4CD]">· {exact.label}</span>
                          <span className="text-[#A3B4CD] inline-flex items-center gap-1">
                            {person.deviceType === 'mobile' ? (
                              <Smartphone className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                            ) : (
                              <Monitor className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                            )}
                            {person.language.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0E1728] text-[11px] uppercase tracking-wider text-[#A3B4CD] border-b border-white/[0.08]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Persona</th>
                        <th className="px-4 py-3 font-semibold">Località</th>
                        <th className="px-4 py-3 font-semibold">Origine</th>
                        <th className="px-4 py-3 font-semibold">Pagina Attuale</th>
                        <th className="px-4 py-3 font-semibold">Dispositivo / OS</th>
                        <th className="px-4 py-3 font-semibold text-right">Ingresso / Stato</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredActivePeople.map((person) => {
                        const isSelf = Boolean(authUser?.uid && person.userId === authUser.uid);
                        const ownerEmail =
                          !readOnly && person.isAuthenticated
                            ? userLookup.get(person.userId)?.email
                            : undefined;
                        const countryLabel = formatCountryLabel(
                          person.countryCode,
                          person.countryName,
                          'it'
                        );
                        const flag = countryCodeToFlag(person.countryCode);
                        const placeSub = [person.city, person.region].filter(Boolean).join(', ');
                        const exact = resolveExactSourceApp(person, 'it');
                        const isJustArrived = presenceNowMs - person.startedAtMs < 15_000;
                        const tr = sectionTransitions[person.sessionId];
                        const showTransition = Boolean(tr && presenceNowMs - tr.atMs < 12_000);

                        return (
                          <tr
                            key={person.sessionId}
                            className={`transition-colors ${
                              showTransition
                                ? 'bg-[#59F6DB]/[0.06]'
                                : isJustArrived
                                  ? 'bg-[#22C55E]/[0.05]'
                                  : 'hover:bg-white/[0.02]'
                            }`}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="h-2 w-2 rounded-full bg-[#22C55E] shrink-0"
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-[#F1F6FF] truncate">
                                      {person.displayName}
                                    </span>
                                    {isSelf && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#22C55E]/15 text-[#57EDC4] border border-[#22C55E]/30">
                                        Tu
                                      </span>
                                    )}
                                    {isJustArrived && (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#22C55E]/20 text-[#57EDC4]">
                                        Nuovo
                                      </span>
                                    )}
                                    <span
                                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                                        person.isAuthenticated
                                          ? 'bg-[#59F6DB]/15 text-[#59F6DB] border-[#59F6DB]/30'
                                          : 'bg-white/[0.04] text-[#A3B4CD] border-white/[0.08]'
                                      }`}
                                    >
                                      {person.isAuthenticated ? 'Registrato' : 'Ospite'}
                                    </span>
                                  </div>
                                  {ownerEmail && (
                                    <div className="text-[11px] text-[#A3B4CD] truncate mt-0.5">
                                      {ownerEmail}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5 text-[#F1F6FF]">
                                <span className="text-sm leading-none" aria-hidden="true">
                                  {flag}
                                </span>
                                <span>{countryLabel}</span>
                                {person.countryCode !== 'ZZ' && (
                                  <span className="text-[10px] font-mono text-[#A3B4CD]">
                                    ({person.countryCode})
                                  </span>
                                )}
                              </div>
                              {placeSub && (
                                <div className="text-[11px] text-[#A3B4CD] pl-5">{placeSub}</div>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="text-[#59F6DB] text-xs font-medium">
                                {exact.label}
                              </div>
                              <div className="text-[10px] text-[#A3B4CD] mt-0.5 max-w-[190px] truncate">
                                {exact.methodLabel}
                                {person.refCode
                                  ? ` · ref: ${person.refCode}`
                                  : person.utmCampaign
                                    ? ` · ${person.utmCampaign}`
                                    : person.referrerHost && person.referrerHost !== 'direct'
                                      ? ` · ${person.referrerHost}`
                                      : ''}
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {showTransition && tr ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#59F6DB]/15 border border-[#59F6DB]/40 text-[#59F6DB] font-medium">
                                  <span>{getPresenceSectionLabel(tr.from, 'it')}</span>
                                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                  <span>{getPresenceSectionLabel(tr.to, 'it')}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-1 rounded-md bg-[#0E1728] border border-white/[0.08] text-[#59F6DB] font-medium">
                                  {getPresenceSectionLabel(person.section, 'it')}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-[#A3B4CD]">
                              <div className="inline-flex items-center gap-1.5 text-[#F1F6FF]">
                                {person.deviceType === 'mobile' ? (
                                  <Smartphone className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                                ) : (
                                  <Monitor className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                                )}
                                <span>{person.deviceType === 'mobile' ? 'Mobile' : 'Desktop'}</span>
                                <span className="text-white/25">·</span>
                                <span className="font-mono uppercase text-[11px] text-[#A3B4CD]">
                                  {person.language}
                                </span>
                              </div>
                              {(person.os || person.browser) && (
                                <div className="text-[10px] text-[#A3B4CD] pl-5 mt-0.5">
                                  {[person.os, person.browser].filter(Boolean).join(' · ')}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-right">
                              <div className="font-mono text-[#57EDC4]">
                                {formatPresenceAgo(person.lastSeenAtMs, presenceNowMs, 'it')}
                              </div>
                              <div className="text-[10px] font-mono text-[#A3B4CD] mt-0.5">
                                {formatClockTime(person.startedAtMs, true)} · {formatSessionDuration(person.startedAtMs, presenceNowMs)}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Live Event Stream + Recently Left (2 columns on desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Real-Time Events Stream */}
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
                    <Radio className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
                    <span>Eventi Live (Ultimi 30)</span>
                  </h3>
                  <p className="text-[11px] text-[#A3B4CD]">
                    Arrivi, visite pagina, login e click in diretta senza premere Aggiorna.
                  </p>
                </div>
                <span className="text-[10px] font-mono text-[#57EDC4] shrink-0">
                  {liveEventsStatus === 'live'
                    ? 'PUSH LIVE'
                    : liveEventsStatus === 'error'
                      ? 'ERRORE'
                      : '...'}
                </span>
              </div>

              {recentLiveEvents.length === 0 ? (
                <div className="p-5 text-xs text-[#A3B4CD] text-center">
                  Nessun evento recente disponibile al momento.
                </div>
              ) : (
                <div className="max-h-[360px] overflow-y-auto divide-y divide-white/[0.06]">
                  {recentLiveEvents.map((ev) => {
                    const evMs = Date.parse(ev.createdAtIso);
                    const exact = resolveExactSourceApp(ev, 'it');
                    const flag = ev.countryCode ? countryCodeToFlag(ev.countryCode) : '🌍';
                    const isVeryRecent = Number.isFinite(evMs) && presenceNowMs - evMs < 30_000;
                    return (
                      <div
                        key={ev.id}
                        className={`px-4 py-2.5 flex items-start justify-between gap-3 text-xs ${
                          isVeryRecent ? 'bg-[#22C55E]/[0.04]' : ''
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#59F6DB]">
                              {op.eventTypes[ev.eventType] ?? ev.eventType}
                            </span>
                            <span className="text-[#A3B4CD]">·</span>
                            <span className="text-[#F1F6FF] truncate">
                              {getPresenceSectionLabel(ev.section as PresenceSection, 'it')}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#A3B4CD] truncate">
                            {flag} {ev.city || ev.countryName || '—'} · {exact.label}
                            {ev.detail ? ` · ${ev.detail}` : ''}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-[#A3B4CD] shrink-0 text-right">
                          {Number.isFinite(evMs) ? formatClockTime(evMs, true) : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recently Left (Last 15 minutes, zero extra reads) */}
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                    <span>Usciti di Recente (Ultimi 15 min)</span>
                  </h3>
                  <p className="text-[11px] text-[#A3B4CD]">
                    Ultima pagina vista, provenienza e durata delle sessioni appena chiuse.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#A3B4CD] shrink-0">
                  {recentlyLeftPeople.length}
                </span>
              </div>

              {recentlyLeftPeople.length === 0 ? (
                <div className="p-5 text-xs text-[#A3B4CD] text-center">
                  Nessuna uscita recente negli ultimi 15 minuti.
                </div>
              ) : (
                <div className="max-h-[360px] overflow-y-auto divide-y divide-white/[0.06]">
                  {recentlyLeftPeople.map((person) => {
                    const flag = countryCodeToFlag(person.countryCode);
                    const countryLabel = formatCountryLabel(person.countryCode, person.countryName, 'it');
                    const exact = resolveExactSourceApp(person, 'it');
                    return (
                      <div
                        key={person.sessionId}
                        className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-[#636872] shrink-0" aria-hidden="true" />
                            <span className="font-medium text-[#F1F6FF] truncate">
                              {person.displayName}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[#A3B4CD]">
                              {getPresenceSectionLabel(person.section, 'it')}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#A3B4CD] truncate pl-3.5">
                            {flag} {person.city || countryLabel} · {exact.label} · {formatSessionDuration(person.startedAtMs, person.lastSeenAtMs)}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-[#A3B4CD] shrink-0">
                          {formatPresenceAgo(person.lastSeenAtMs, presenceNowMs, 'it')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Overview */}
      {tab === 'overview' && (() => {
        const funnel = computePreLaunchFunnelMetrics(events, users);
        const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);
        const fmtDwell = (s: number | null) =>
          s === null ? '—' : s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
        return (
        <div className="space-y-5">
          {/* Funnel & Conversione Pre-Lancio (dati reali, zero numeri finti) */}
          <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/30 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
                  PRE-LANCIO Q1 2027 · DATI REALI
                </p>
                <h3 className="text-sm font-semibold text-[#F1F6FF]">
                  Funnel &amp; Conversione Pre-Lancio
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[#A3B4CD]">
                Aggiornato dagli eventi reali
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {[
                { label: 'Visite', value: String(funnel.visits) },
                { label: 'Tempo medio', value: fmtDwell(funnel.avgDwellSeconds) },
                { label: 'Prima tappa completata', value: String(funnel.firstStepCompleted) },
                { label: 'Prompt Google saltato', value: String(funnel.signupPromptSkipped) },
                { label: 'Login Google', value: String(funnel.googleLogins) },
                { label: 'Ritorni giorno dopo', value: String(funnel.nextDayReturns) },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-3 min-w-0"
                >
                  <div className="text-[10px] text-[#A3B4CD] leading-tight">{kpi.label}</div>
                  <div className="text-base font-mono font-bold tabular-nums text-[#F1F6FF] mt-1">
                    {kpi.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { label: 'Visita → Google %', value: fmtPct(funnel.visitToGooglePct) },
                { label: 'Google → Referral condiviso %', value: fmtPct(funnel.googleToReferralSharePct) },
                { label: 'Invito → Registrazione %', value: fmtPct(funnel.inviteToRegistrationPct) },
                { label: 'Registrazione → Prima tappa %', value: fmtPct(funnel.registrationToFirstStepPct) },
              ].map((rate) => (
                <div
                  key={rate.label}
                  className="rounded-lg bg-[#0E1728] border border-[#59F6DB]/20 p-3 min-w-0"
                >
                  <div className="text-[10px] text-[#59F6DB] leading-tight">{rate.label}</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#59F6DB] mt-1">
                    {rate.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-[#A3B4CD]">
              <span className="font-medium text-[#F1F6FF]">Sezioni di uscita:</span>
              {funnel.topExitSections.length === 0 ? (
                <span className="font-mono text-[#A3B4CD]">—</span>
              ) : (
                funnel.topExitSections.map((item) => (
                  <span
                    key={item.section}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#0E1728] border border-white/[0.08] font-mono text-[11px]"
                  >
                    <span>{item.section}</span>
                    <span className="text-[#59F6DB]">{item.count}</span>
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Compact Live Strip on Overview */}
          <div className="rounded-xl bg-[#080E1B] border border-[#22C55E]/25 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E] animate-pulse" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#F1F6FF]">
                  {lang === 'en'
                    ? `Live on Site Right Now (${activePeople.length})`
                    : `Attivi sul Sito in Tempo Reale (${activePeople.length})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTab('live')}
                className="text-xs font-medium text-[#57EDC4] hover:text-[#F1F6FF] transition-colors"
              >
                {lang === 'en' ? 'View live detail →' : 'Apri dettaglio live →'}
              </button>
            </div>

            {activeCountries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {activeCountries.slice(0, 6).map((c) => (
                  <span
                    key={c.countryCode}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0E1728] border border-white/[0.08] text-[#F1F6FF]"
                  >
                    <span aria-hidden="true">{c.flag}</span>
                    <span>{c.countryName}</span>
                    <span className="font-mono font-bold text-[#59F6DB]">{c.count}</span>
                  </span>
                ))}
              </div>
            )}

            {activePeople.length === 0 ? (
              <p className="text-xs text-[#A3B4CD]">
                {lang === 'en'
                  ? 'No active visitors detected in the last minute.'
                  : 'Nessuna persona attiva rilevata nell’ultimo minuto.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {activePeople.slice(0, 6).map((person) => {
                  const flag = countryCodeToFlag(person.countryCode);
                  const countryLabel = formatCountryLabel(
                    person.countryCode,
                    person.countryName,
                    lang
                  );
                  return (
                    <div
                      key={person.sessionId}
                      className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#F1F6FF] truncate">
                          {person.displayName}
                        </div>
                        <div className="text-[11px] text-[#A3B4CD] truncate mt-0.5">
                          {flag} {countryLabel} · {getPresenceSectionLabel(person.section, lang)}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-[#57EDC4] shrink-0">
                        {formatPresenceAgo(person.lastSeenAtMs, presenceNowMs, lang)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Detailed Where & When Visitor Analytics */}
          <OwnerTrafficInsightsSection
            events={events}
            lang={lang}
            range={analyticsRange}
            onRangeChange={setAnalyticsRange}
            onFilterByChannel={(ch) => {
              setChannelFilter(ch);
              setEventSearch('');
              setTab('events');
            }}
            onSearchEvents={(q) => {
              setChannelFilter('all');
              setEventSearch(q);
              setTab('events');
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Sections visited */}
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#F1F6FF]">
                {op.sectionsTitle}
              </h3>
            <div className="space-y-2.5 text-xs">
              {(() => {
                const totalSecViews = Math.max(
                  1,
                  SECTION_ORDER.reduce((acc, s) => acc + (summary.sectionCounts[s] ?? 0), 0)
                );
                return SECTION_ORDER.map((sec) => {
                  const count = summary.sectionCounts[sec] ?? 0;
                  const pct = Math.round((count / maxSectionCount) * 100);
                  const sharePct = Math.round((count / totalSecViews) * 100);
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setEventSearch(sec);
                        setChannelFilter('all');
                        setTab('events');
                      }}
                      className="w-full text-left space-y-1 rounded-md p-0.5 -mx-0.5 hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#A3B4CD]">
                          {t.nav[sec].label}
                        </span>
                        <span className="font-mono font-semibold text-[#F1F6FF] tabular-nums">
                          {count}{' '}
                          <span className="text-[10px] font-normal text-[#A3B4CD]">({sharePct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#B68A1E] via-[#59F6DB] to-[#59F6DB]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                });
              })()}
            </div>
          </div>

          {/* Language & Device Breakdown */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-4">
            <h3 className="text-sm font-semibold text-[#F1F6FF]">
              {op.breakdownTitle}
            </h3>

            <div className="space-y-2 text-xs">
              <div className="text-[11px] font-medium text-[#A3B4CD]">
                {op.languagesLabel}
              </div>
              {(['it', 'en', 'es'] as AppLanguage[]).map((code) => (
                <div
                  key={code}
                  className="flex items-center justify-between py-1.5 border-b border-[#59F6DB]/10"
                >
                  <span className="uppercase font-mono text-[#F1F6FF]">
                    {code}
                  </span>
                  <span className="font-mono font-semibold text-[#59F6DB] tabular-nums">
                    {summary.languageCounts[code]}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-[11px] font-medium text-[#A3B4CD]">
                {op.devicesLabel}
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#59F6DB]/10">
                <span className="text-[#F1F6FF]">{op.desktopLabel}</span>
                <span className="font-mono font-semibold text-[#59F6DB] tabular-nums">
                  {summary.deviceCounts.desktop}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#59F6DB]/10">
                <span className="text-[#F1F6FF]">{op.mobileLabel}</span>
                <span className="font-mono font-semibold text-[#59F6DB] tabular-nums">
                  {summary.deviceCounts.mobile}
                </span>
              </div>
            </div>
          </div>

          {/* Partner Clicks Breakdown */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#F1F6FF]">
              {op.partnerClicksTitle}
            </h3>
            {summary.partnerClickBreakdown.length === 0 ? (
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                {op.noPartnerClicks}
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {summary.partnerClickBreakdown.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 py-2 border-b border-[#59F6DB]/10"
                  >
                    <span className="text-[#F1F6FF] truncate">{item.name}</span>
                    <span className="font-mono font-semibold text-[#59F6DB] tabular-nums shrink-0">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
        );
      })()}

      {/* Tab: Session Journeys */}
      {tab === 'journeys' && (
        <OwnerSessionsExplorer
          events={events}
          userLookup={userLookup}
          lang={lang}
          range={analyticsRange}
          onRangeChange={setAnalyticsRange}
          sectionLabel={(sec) => t.nav[sec].label}
          eventTypeLabel={(evType) => op.eventTypes[evType]}
          readOnly={readOnly}
        />
      )}

      {/* Tab: Registered Users */}
      {tab === 'users' && (
        <div className="space-y-4">
          {/* User Cohort Analytics Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-[#A3B4CD]">
                {lang === 'en' ? 'New Users (7d / 30d)' : 'Nuovi Utenti (7g / 30g)'}
              </div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#59F6DB]">
                {userCohort.newLast7d}
                <span className="text-sm text-[#A3B4CD] mx-1">/</span>
                <span className="text-[#F1F6FF]">{userCohort.newLast30d}</span>
              </div>
            </div>
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-[#A3B4CD]">
                {lang === 'en' ? 'Activated (1+ strategy)' : 'Attivati (≥1 strategia)'}
              </div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#57EDC4]">
                {userCohort.activationRatePct}%
                <span className="text-xs font-normal text-[#A3B4CD] ml-1.5">
                  ({userCohort.activatedUsers}/{userCohort.totalUsers})
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-[#A3B4CD]">
                {lang === 'en' ? 'Total / Avg Strategies' : 'Strategie Totali / Media'}
              </div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#F1F6FF]">
                {userCohort.totalStrategies}
                <span className="text-xs font-normal text-[#59F6DB] ml-1.5">
                  ({userCohort.avgStrategiesPerUser}/u)
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-[#A3B4CD]">
                {lang === 'en' ? 'Terms Accepted' : 'Termini Educativi Accettati'}
              </div>
              <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#F1F6FF]">
                {userCohort.termsAcceptedPct}%
                <span className="text-xs font-normal text-[#A3B4CD] ml-1.5">
                  ({userCohort.termsAcceptedCount})
                </span>
              </div>
            </div>
          </div>

          {users.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2.5">
                <h4 className="text-xs font-semibold text-[#F1F6FF]">
                  {lang === 'en' ? 'Experience Levels' : 'Distribuzione Livello Esperienza'}
                </h4>
                <div className="space-y-2 text-xs">
                  {userCohort.byExperience.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[#F1F6FF]">
                          {tExperience(item.label as OwnerUserRecord['experienceLevel'], lang)}
                        </span>
                        <span className="font-mono tabular-nums text-[#59F6DB]">
                          {item.count} <span className="text-[10px] text-[#A3B4CD]">({item.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded bg-gradient-to-r from-[#B68A1E] to-[#59F6DB]"
                          style={{ width: `${Math.max(4, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2.5">
                <h4 className="text-xs font-semibold text-[#F1F6FF]">
                  {lang === 'en' ? 'Preferred Markets' : 'Distribuzione Mercato Preferito'}
                </h4>
                <div className="space-y-2 text-xs">
                  {userCohort.byMarket.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[#F1F6FF]">
                          {tMarket(item.label as AssetClass, lang)}
                        </span>
                        <span className="font-mono tabular-nums text-[#57EDC4]">
                          {item.count} <span className="text-[10px] text-[#A3B4CD]">({item.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded bg-gradient-to-r from-[#22C55E] to-[#59F6DB]"
                          style={{ width: `${Math.max(4, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search
                className="h-4 w-4 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={op.searchUsersPlaceholder}
                aria-label={op.searchUsersPlaceholder}
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] placeholder-[#8EA2BF]/70 focus:outline-none focus:border-[#59F6DB]"
              />
            </div>

            <select
              value={userLevelFilter}
              onChange={(e) => setUserLevelFilter(e.target.value)}
              aria-label={op.colLevel}
              className="min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              <option value="all">{lang === 'en' ? 'All Levels' : 'Tutti i livelli'}</option>
              {userLevelOptions.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {tExperience(lvl, lang)}
                </option>
              ))}
            </select>

            <select
              value={userMarketFilter}
              onChange={(e) => setUserMarketFilter(e.target.value)}
              aria-label={op.colMarket}
              className="min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              <option value="all">{lang === 'en' ? 'All Markets' : 'Tutti i mercati'}</option>
              {userMarketOptions.map((mkt) => (
                <option key={mkt} value={mkt}>
                  {tMarket(mkt, lang)}
                </option>
              ))}
            </select>

            <span className="text-[11px] font-mono tabular-nums text-[#A3B4CD] ml-auto">
              {filteredUsers.length} {lang === 'en' ? 'users' : 'utenti'}
            </span>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-6 text-xs text-[#A3B4CD] text-center">
              {op.noUsers}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#080E1B]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#A3B4CD]">
                    <th className="py-3 px-4">{op.colUser}</th>
                    <th className="py-3 px-4">{op.colEmail}</th>
                    <th className="py-3 px-4">{op.colLevel}</th>
                    <th className="py-3 px-4">{op.colMarket}</th>
                    <th className="py-3 px-4">{lang === 'en' ? 'Location / Source' : 'Paese / Canale'}</th>
                    <th className="py-3 px-4 text-right">{op.colStrategies}</th>
                    <th className="py-3 px-4 text-right">{lang === 'en' ? 'Activity / Last Seen' : 'Eventi / Ultima Vista'}</th>
                    <th className="py-3 px-4 text-right">{op.colRegisteredAt}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#59F6DB]/10">
                  {filteredUsers.map((u) => {
                    const act = userActivityMap.get(u.uid);
                    return (
                      <tr key={u.uid} className="hover:bg-[#59F6DB]/[0.03] transition-colors">
                        <td className="py-3 px-4 font-medium text-[#F1F6FF] whitespace-nowrap">
                          {u.displayName}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#59F6DB] whitespace-nowrap">
                          {u.email}
                        </td>
                        <td className="py-3 px-4 text-[#A3B4CD] whitespace-nowrap">
                          {tExperience(u.experienceLevel, lang)}
                        </td>
                        <td className="py-3 px-4 text-[#59F6DB] whitespace-nowrap">
                          {tMarket(u.preferredMarket, lang)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {act && (act.countryCode || act.lastChannel) ? (
                            <div>
                              <div className="text-[#F1F6FF]">
                                {act.countryCode ? `${countryCodeToFlag(act.countryCode)} ${formatCountryLabel(act.countryCode, act.countryName, lang)}` : '—'}
                              </div>
                              <div className="text-[10px] text-[#A3B4CD]">
                                {[
                                  act.city,
                                  act.lastChannel ? getTrafficChannelLabel(act.lastChannel, lang) : '',
                                ].filter(Boolean).join(' · ') || '—'}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#A3B4CD]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F1F6FF]">
                          {u.strategiesCount}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {act ? (
                            <div>
                              <div className="font-mono tabular-nums text-[#57EDC4]">
                                {act.eventsCount} ev.{act.partnerClicks > 0 ? ` · ${act.partnerClicks} PU` : ''}
                              </div>
                              <div className="text-[10px] font-mono text-[#A3B4CD]">
                                {formatIso(act.lastSeenAtIso)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#A3B4CD]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[#A3B4CD] whitespace-nowrap">
                          {formatIso(u.createdAtIso)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Visits & Activity Events */}
      {tab === 'events' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-[#080E1B] p-1 border border-white/[0.08]">
              {(
                [
                  { key: '24h', label: lang === 'en' ? '24h' : '24h' },
                  { key: '7d', label: lang === 'en' ? '7d' : '7g' },
                  { key: '30d', label: lang === 'en' ? '30d' : '30g' },
                  { key: 'all', label: lang === 'en' ? 'All' : 'Tutto' },
                ] as Array<{ key: VisitorRangeKey; label: string }>
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setAnalyticsRange(opt.key)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                    analyticsRange === opt.key
                      ? 'gold-metallic-btn font-semibold'
                      : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={eventFilter}
              onChange={(e) =>
                setEventFilter(e.target.value as TrackingEventType | 'all')
              }
              aria-label={op.colEvent}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              <option value="all">{op.eventFilterAll}</option>
              {(
                [
                  'visit',
                  'section_view',
                  'registration_view',
                  'registration_started',
                  'registration_abandoned',
                  'user_registered',
                  'user_login',
                  'partner_click',
                  'strategy_saved',
                ] as TrackingEventType[]
              ).map((evType) => (
                <option key={evType} value={evType}>
                  {op.eventTypes[evType]}
                </option>
              ))}
            </select>

            <select
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value as TrafficSourceChannel | 'all')
              }
              aria-label={lang === 'en' ? 'Traffic source' : 'Canale origine'}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              <option value="all">
                {lang === 'en' ? 'All Sources' : 'Tutti i canali'}
              </option>
              {TRAFFIC_CHANNEL_VALUES.map((ch) => (
                <option key={ch} value={ch}>
                  {getTrafficChannelLabel(ch, lang)}
                </option>
              ))}
            </select>

            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search
                className="h-3.5 w-3.5 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Search city, source, UTM, user...'
                    : 'Cerca città, canale, UTM, ref...'
                }
                aria-label={
                  lang === 'en'
                    ? 'Search events'
                    : 'Cerca negli eventi'
                }
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] placeholder-[#8EA2BF]/70 focus:outline-none focus:border-[#59F6DB]"
              />
            </div>

            <span className="text-[11px] font-mono text-[#A3B4CD] ml-auto">
              {filteredEvents.length} {lang === 'en' ? 'rows' : 'righe'}
            </span>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-6 text-xs text-[#A3B4CD] text-center">
              {op.noEvents}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#080E1B]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#A3B4CD]">
                    <th className="py-3 px-4">{op.colTime}</th>
                    <th className="py-3 px-4">{op.colEvent}</th>
                    <th className="py-3 px-4">{lang === 'en' ? 'Source / UTM' : 'Origine / UTM'}</th>
                    <th className="py-3 px-4">{lang === 'en' ? 'Location' : 'Località'}</th>
                    <th className="py-3 px-4">{op.colSection}</th>
                    <th className="py-3 px-4">{op.colVisitor}</th>
                    <th className="py-3 px-4">{lang === 'en' ? 'Device / OS' : 'Dispositivo / OS'}</th>
                    <th className="py-3 px-4 text-right">{op.colAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#59F6DB]/10">
                  {filteredEvents.map((ev) => {
                    const matchedUser =
                      ev.userId !== 'guest'
                        ? userLookup.get(ev.userId)
                        : undefined;
                    const exact = resolveExactSourceApp(ev, lang);
                    const flag = countryCodeToFlag(ev.countryCode);
                    const countryLabel = ev.countryCode
                      ? formatCountryLabel(ev.countryCode, ev.countryName, lang)
                      : '—';
                    const placeSub = [ev.city, ev.region].filter(Boolean).join(', ');
                    const sourceMeta = ev.refCode
                      ? `ref: ${ev.refCode}`
                      : ev.utmCampaign
                        ? `utm: ${ev.utmCampaign}`
                        : ev.referrerHost && ev.referrerHost !== 'direct'
                          ? ev.referrerHost
                          : '';
                    return (
                      <tr key={ev.id} className="hover:bg-[#59F6DB]/[0.03] transition-colors">
                        <td className="py-3 px-4 font-mono text-[#A3B4CD] whitespace-nowrap">
                          {formatIsoWithSeconds(ev.createdAtIso)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div
                            className={`font-medium ${
                              ev.eventType === 'user_registered' ||
                              ev.eventType === 'partner_click'
                                ? 'text-[#57EDC4]'
                                : ev.eventType === 'registration_abandoned'
                                  ? 'text-[#FF8AA3]'
                                  : ev.eventType === 'registration_view' ||
                                      ev.eventType === 'registration_started'
                                    ? 'text-[#59F6DB]'
                                    : ev.eventType === 'visit'
                                      ? 'text-[#59F6DB]'
                                      : 'text-[#F1F6FF]'
                            }`}
                          >
                            {op.eventTypes[ev.eventType]}
                          </div>
                          {ev.detail && (
                            <div className="text-[10px] text-[#A3B4CD] max-w-[140px] truncate">
                              {ev.detail}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-[#59F6DB] text-xs font-medium">
                            {exact.label}
                          </div>
                          <div className="text-[10px] text-[#A3B4CD] max-w-[180px] truncate mt-0.5">
                            {exact.methodLabel}
                            {sourceMeta ? ` · ${sourceMeta}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {ev.countryCode ? (
                            <>
                              <div className="inline-flex items-center gap-1.5 text-[#F1F6FF]">
                                <span aria-hidden="true">{flag}</span>
                                <span>{countryLabel}</span>
                              </div>
                              {placeSub && (
                                <div className="text-[10px] text-[#A3B4CD] pl-5">{placeSub}</div>
                              )}
                            </>
                          ) : (
                            <span className="text-[#A3B4CD]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[#A3B4CD] whitespace-nowrap">
                          <div>{t.nav[ev.section].label}</div>
                          {ev.landingPath && ev.landingPath !== '/' && (
                            <div className="text-[10px] font-mono text-[#6B6A65] max-w-[120px] truncate">
                              {ev.landingPath}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[#F1F6FF]">
                              {matchedUser
                                ? matchedUser.displayName
                                : ev.userId === 'guest'
                                  ? ev.visitorId.slice(0, 12)
                                  : ev.userId.slice(0, 12)}
                            </span>
                            {typeof ev.isReturning === 'boolean' && (
                              <span
                                className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${
                                  ev.isReturning
                                    ? 'bg-[#22C55E]/10 text-[#57EDC4] border-[#22C55E]/25'
                                    : 'bg-[#59F6DB]/10 text-[#59F6DB] border-[#59F6DB]/25'
                                }`}
                              >
                                {ev.isReturning
                                  ? lang === 'en'
                                    ? 'Return'
                                    : 'Ritorno'
                                  : lang === 'en'
                                    ? 'New'
                                    : 'Nuovo'}
                              </span>
                            )}
                          </div>
                          {matchedUser && (
                            <div className="text-[10px] font-mono text-[#A3B4CD]">
                              {matchedUser.email}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-[#A3B4CD]">
                          <div className="font-mono uppercase text-[10px] text-[#F1F6FF]">
                            {ev.deviceType} · {ev.language}
                          </div>
                          {(ev.os || ev.browser) && (
                            <div className="text-[10px] text-[#A3B4CD] mt-0.5">
                              {[ev.os, ev.browser].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {!readOnly ? (
                            <button
                              type="button"
                              onClick={() => void handleDeleteEvent(ev.id)}
                              aria-label={`${op.deleteEventAria} ${ev.id}`}
                              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-[#A3B4CD] hover:text-[#EF4444]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : (
                            <span className="text-[10px] font-mono text-[#6B6A65]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Launch Waitlist & Pre-Launch Access Control */}
      {tab === 'waitlist' && (
        <div className="space-y-5">
          {/* Launch Phase & Category Selection Control Card */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.12] p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-white/[0.08]">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#59F6DB]">
                  <Rocket className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                  <span>
                    {lang === 'en'
                      ? 'Platform Launch & Access Control'
                      : 'Controllo Lancio & Categorie Sbloccate'}
                  </span>
                </div>
                <p className="text-xs text-[#A3B4CD]">
                  {draftFullLaunch
                    ? (lang === 'en'
                      ? 'Full Launch is ON: all sections and all market categories are open to every visitor.'
                      : 'Modalità Lancio Completo attiva: tutti gli utenti possono vedere ogni sezione e mercato.')
                    : (lang === 'en'
                      ? 'Pre-Launch Mode: unregistered visitors are locked out. Only waitlist subscribers can view the selected categories below.'
                      : 'Modalità Pre-Lancio attiva: chi non è iscritto non vede nulla; chi si iscrive alla lista d’attesa vede solo le categorie selezionate sotto.')}
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-[#060B15] p-1 border border-white/[0.08] shrink-0">
                <button
                  type="button"
                  onClick={() => void handleSaveLaunchSettings(false)}
                  disabled={savingLaunch || readOnly}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50 ${
                    !draftFullLaunch
                      ? 'gold-metallic-btn'
                      : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'en' ? 'Pre-Launch (Partial)' : 'Pre-Lancio (Parziale)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveLaunchSettings(true)}
                  disabled={savingLaunch || readOnly}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50 ${
                    draftFullLaunch
                      ? 'bg-[#22C55E] text-[#060A14] font-bold'
                      : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'en' ? 'Full Launch (All Open)' : 'Lancio Completo (Tutto)'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Select Unlocked App Sections */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#F1F6FF]">
                  {lang === 'en'
                    ? '1. Select Sections Unlocked for Waitlist Subscribers'
                    : '1. Seleziona Sezioni Sbloccate per gli Iscritti'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ALL_UNLOCKABLE_SECTIONS.map((sec) => {
                    const active = draftSections.includes(sec);
                    return (
                      <button
                        key={sec}
                        type="button"
                        disabled={readOnly}
                        onClick={() => toggleDraftSection(sec)}
                        aria-pressed={active}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60 ${
                          active
                            ? 'bg-[#59F6DB]/20 border-[#59F6DB] text-[#59F6DB]'
                            : 'bg-[#060B15] border-white/15 text-[#A3B4CD] hover:text-[#F1F6FF]'
                        }`}
                      >
                        {active ? (
                          <Check className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                        ) : (
                          <Lock className="h-3 w-3 opacity-60" aria-hidden="true" />
                        )}
                        <span>{t.nav[sec].shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Select Unlocked Market Categories */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#F1F6FF]">
                  {lang === 'en'
                    ? '2. Select Market Categories Unlocked in Analysis'
                    : '2. Seleziona Categorie di Mercato Sbloccate'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ALL_MARKET_CLASSES.map((mkt) => {
                    const active = draftMarkets.includes(mkt);
                    return (
                      <button
                        key={mkt}
                        type="button"
                        disabled={readOnly}
                        onClick={() => toggleDraftMarket(mkt)}
                        aria-pressed={active}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60 ${
                          active
                            ? 'bg-[#59F6DB]/20 border-[#59F6DB] text-[#59F6DB]'
                            : 'bg-[#060B15] border-white/15 text-[#A3B4CD] hover:text-[#F1F6FF]'
                        }`}
                      >
                        {active ? (
                          <Check className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                        ) : (
                          <Lock className="h-3 w-3 opacity-60" aria-hidden="true" />
                        )}
                        <span>{tMarket(mkt, lang)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {!readOnly && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLaunchFeedback('');
                      setDraftSections(['analisi', 'academy']);
                      setDraftMarkets(['Forex', 'Metalli']);
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#060B15] border border-white/15 hover:border-[#59F6DB]/40 text-xs text-[#A3B4CD] hover:text-[#F1F6FF] transition-colors"
                  >
                    {lang === 'en' ? 'Preset: Preview (Forex & Metals)' : 'Preset: Anteprima (Forex & Metalli)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLaunchFeedback('');
                      setDraftSections([...ALL_UNLOCKABLE_SECTIONS]);
                      setDraftMarkets([...ALL_MARKET_CLASSES]);
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#060B15] border border-white/15 hover:border-[#59F6DB]/40 text-xs text-[#A3B4CD] hover:text-[#F1F6FF] transition-colors"
                  >
                    {lang === 'en' ? 'Select All' : 'Seleziona Tutte'}
                  </button>
                  {launchFeedback && (
                    <span className="text-xs font-medium text-[#57EDC4]">
                      {launchFeedback}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={savingLaunch}
                  onClick={() => void handleSaveLaunchSettings()}
                  className="min-h-[40px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold whitespace-nowrap disabled:opacity-50"
                >
                  {savingLaunch
                    ? (lang === 'en' ? 'Saving...' : 'Salvataggio...')
                    : (lang === 'en' ? 'Save Selected Categories' : 'Salva Categorie Selezionate')}
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#59F6DB] font-mono">
                  {launchConfig.fullLaunch ? 'FULL LAUNCH' : 'PRE-LAUNCH VIP'}
                </span>
                <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                <h4 className="text-sm font-semibold text-[#F1F6FF]">
                  {lang === 'en' ? 'Official Launch Waitlist' : "Lista d'Attesa Lancio Ufficiale"} ({filteredWaitlist.length})
                </h4>
              </div>
              <p className="text-xs text-[#A3B4CD]">
                {lang === 'en'
                  ? 'All traders registered for early access, prioritized by queue position and referral code.'
                  : 'Tutti i trader pre-iscritti per il lancio, ordinati per posizione in coda e preferenze di mercato.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px]">
                <Search
                  className="h-3.5 w-3.5 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  placeholder={lang === 'en' ? 'Search waitlist...' : 'Cerca per nome, email o ref...'}
                  value={waitlistSearch}
                  onChange={(e) => setWaitlistSearch(e.target.value)}
                  className="w-full min-h-[38px] pl-9 pr-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-xs text-[#F1F6FF] outline-none"
                />
              </div>

              <select
                value={waitlistFilter}
                onChange={(e) => setWaitlistFilter(e.target.value as WaitlistStatus | 'all')}
                className="min-h-[38px] px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-xs text-[#F1F6FF] outline-none"
              >
                <option value="all">{lang === 'en' ? 'All Statuses' : 'Tutti gli Stati'}</option>
                <option value="in_attesa">{lang === 'en' ? 'In Queue' : 'In Attesa'}</option>
                <option value="invitato">{lang === 'en' ? 'Invited' : 'Invitato'}</option>
                <option value="attivo">{lang === 'en' ? 'Activated' : 'Attivo'}</option>
              </select>

              {!readOnly && (
                <button
                  type="button"
                  onClick={handleExportWaitlist}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#060B15] border border-white/[0.12] hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{lang === 'en' ? 'Export CSV' : 'Esporta CSV'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
                className="min-h-[38px] min-w-[38px] rounded-lg bg-[#060B15] border border-white/[0.08] flex items-center justify-center text-[#A3B4CD] hover:text-[#F1F6FF]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {authUser && (
            <ReferralInviteCard
              referralCode={buildUserReferralCode(authUser.uid)}
              userUid={authUser.uid}
              lang={lang}
            />
          )}

          {filteredWaitlist.length === 0 ? (
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-8 text-center text-xs text-[#A3B4CD]">
              {lang === 'en'
                ? 'No subscribers currently match your filter.'
                : "Nessun iscritto alla lista d'attesa corrisponde ai filtri."}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#080E1B]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#A3B4CD]">
                    <th className="py-3 px-4 font-mono">Pos.</th>
                    <th className="py-3 px-4">Nome & Email</th>
                    <th className="py-3 px-4">Mercato / Livello</th>
                    <th className="py-3 px-4 font-mono">Codice Referral</th>
                    <th className="py-3 px-4 font-mono">Invitato Da</th>
                    <th className="py-3 px-4">Note Utente</th>
                    <th className="py-3 px-4">Stato</th>
                    <th className="py-3 px-4 font-mono">Data Iscrizione</th>
                    <th className="py-3 px-4 text-right">Azioni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#59F6DB]/10">
                  {filteredWaitlist.map((sub, idx) => (
                    <tr key={`${sub.id}-${idx}`} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#59F6DB] whitespace-nowrap">
                        #{sub.queueNumber}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#F1F6FF]">{sub.name}</div>
                        <div className="text-[11px] font-mono text-[#A3B4CD]">{sub.email}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-medium text-[#F1F6FF]">
                          {sub.interestedCategories?.length
                            ? sub.interestedCategories.join(', ')
                            : sub.preferredMarket}
                        </span>
                        <span className="text-[10px] text-[#A3B4CD] block">{sub.experienceLevel}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#59F6DB] whitespace-nowrap">
                        {sub.referralCode}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                        {sub.referredByCode ? (
                          <span className="text-emerald-400">{sub.referredByCode}</span>
                        ) : (
                          <span className="text-[#636872]">Diretto</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#A3B4CD] max-w-[200px] truncate" title={sub.notes}>
                        {sub.notes || '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            sub.status === 'attivo'
                              ? 'bg-[#22C55E]/15 text-[#57EDC4] border border-[#22C55E]/30'
                              : sub.status === 'invitato'
                              ? 'bg-[#59F6DB]/15 text-[#59F6DB] border border-white/[0.12]'
                              : 'bg-[#F59E0B]/15 text-[#FCD34D] border border-[#F59E0B]/30'
                          }`}
                        >
                          {sub.status === 'attivo'
                            ? (lang === 'en' ? 'Active' : 'Attivo')
                            : sub.status === 'invitato'
                            ? (lang === 'en' ? 'Invited' : 'Invitato')
                            : (lang === 'en' ? 'In Queue' : 'In Attesa')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#A3B4CD] whitespace-nowrap">
                        {formatIso(sub.createdAtIso)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {!readOnly ? (
                          <div className="inline-flex items-center gap-1.5">
                            {sub.status === 'in_attesa' && (
                              <button
                                type="button"
                                onClick={() => void handleUpdateWaitlistStatus(sub.id, 'invitato')}
                                title="Segna come Invitato VIP"
                                className="px-2 py-1 rounded bg-[#59F6DB]/20 text-[#59F6DB] hover:bg-[#59F6DB]/30 text-[10px] font-bold"
                              >
                                Invita
                              </button>
                            )}
                            {sub.status !== 'attivo' && (
                              <button
                                type="button"
                                onClick={() => void handleUpdateWaitlistStatus(sub.id, 'attivo')}
                                title="Attiva Accesso"
                                className="px-2 py-1 rounded bg-[#22C55E]/20 text-[#57EDC4] hover:bg-[#22C55E]/30 text-[10px] font-bold"
                              >
                                Attiva
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleDeleteWaitlistSubscriber(sub.id)}
                              title="Elimina iscrizione"
                              className="min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded text-[#A3B4CD] hover:text-[#EF4444]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] font-mono text-[#6B6A65]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Delegated Viewer Emails Allowlist (Owner only) */}
      {!readOnly && tab === 'access' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.12] p-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#59F6DB]">
                <UserPlus className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Add Authorized Email (Read-Only + Personal Bot)'
                    : 'Aggiungi Email Autorizzata (Solo Lettura + Bot Personale)'}
                </span>
              </div>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                {lang === 'en'
                  ? 'Authorized Google accounts (verified email required) can use the full site, view analytics in read-only mode, and run their own isolated paper bot inside their profile. They cannot modify global settings, waitlist, MT5 bridge, or Telegram.'
                  : 'Gli account Google autorizzati (con email verificata) vedono e usano tutto il sito, consultano il pannello Owner in sola lettura e possono attivare un proprio bot personale isolato nel loro profilo. Non possono modificare impostazioni globali, lista d’attesa, bridge MT5 o Telegram.'}
              </p>
            </div>

            <form
              onSubmit={(e) => void handleAddDelegate(e)}
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <input
                type="email"
                required
                value={newDelegateEmail}
                onChange={(e) => setNewDelegateEmail(e.target.value)}
                placeholder="nome@esempio.com"
                className="md:col-span-6 min-h-[42px] px-3.5 rounded-xl bg-[#060B15] border border-white/[0.08] text-xs text-[#F1F6FF] placeholder-[#6B6A65] focus:outline-none focus:border-[#59F6DB]"
              />
              <input
                type="text"
                maxLength={60}
                value={newDelegateLabel}
                onChange={(e) => setNewDelegateLabel(e.target.value)}
                placeholder={lang === 'en' ? 'Label (e.g. Partner / Team)' : 'Etichetta (es. Socio / Collaboratore)'}
                className="md:col-span-3 min-h-[42px] px-3.5 rounded-xl bg-[#060B15] border border-white/[0.08] text-xs text-[#F1F6FF] placeholder-[#6B6A65] focus:outline-none focus:border-[#59F6DB]"
              />
              <button
                type="submit"
                disabled={delegateBusy || !newDelegateEmail.trim()}
                className="md:col-span-3 min-h-[42px] px-4 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'en' ? 'Grant Access' : 'Autorizza Email'}</span>
              </button>
            </form>

            {delegateFeedback && (
              <div
                role="status"
                className="rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 px-3.5 py-2 text-xs text-[#57EDC4]"
              >
                {delegateFeedback}
              </div>
            )}
          </div>

          {delegates.length === 0 ? (
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-8 text-center text-xs text-[#A3B4CD]">
              {lang === 'en'
                ? 'No delegated emails added yet.'
                : 'Nessuna email delegata aggiunta al momento.'}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#080E1B]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#A3B4CD]">
                    <th className="py-3 px-4">Email Google</th>
                    <th className="py-3 px-4">{lang === 'en' ? 'Note' : 'Ruolo / Nota'}</th>
                    <th className="py-3 px-4">{lang === 'en' ? 'Permissions' : 'Permessi'}</th>
                    <th className="py-3 px-4">{lang === 'en' ? 'Status' : 'Stato'}</th>
                    <th className="py-3 px-4 font-mono">{lang === 'en' ? 'Added' : 'Aggiunta il'}</th>
                    <th className="py-3 px-4 text-right">{lang === 'en' ? 'Actions' : 'Azioni'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#59F6DB]/10">
                  {delegates.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-[#59F6DB] whitespace-nowrap">
                        {item.email}
                      </td>
                      <td className="py-3 px-4 text-[#F1F6FF] whitespace-nowrap">
                        {item.label || '—'}
                      </td>
                      <td className="py-3 px-4 text-[#A3B4CD] whitespace-nowrap">
                        {lang === 'en' ? 'Read-Only + Personal Bot' : 'Solo Lettura + Bot Personale'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            item.active
                              ? 'bg-[#22C55E]/15 text-[#57EDC4] border border-[#22C55E]/30'
                              : 'bg-[#F59E0B]/15 text-[#FCD34D] border border-[#F59E0B]/30'
                          }`}
                        >
                          {item.active
                            ? (lang === 'en' ? 'Active' : 'Attivo')
                            : (lang === 'en' ? 'Paused' : 'Sospeso')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#A3B4CD] whitespace-nowrap">
                        {formatIso(item.createdAtIso)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={delegateBusy}
                            onClick={() => void handleToggleDelegate(item)}
                            className="px-2.5 py-1 rounded bg-[#0E1728] border border-white/[0.08] hover:border-[#59F6DB]/60 text-[10px] font-semibold text-[#59F6DB] disabled:opacity-50"
                          >
                            {item.active
                              ? (lang === 'en' ? 'Pause' : 'Sospendi')
                              : (lang === 'en' ? 'Enable' : 'Riattiva')}
                          </button>
                          <button
                            type="button"
                            disabled={delegateBusy}
                            onClick={() => void handleRemoveDelegate(item)}
                            title={lang === 'en' ? 'Revoke access' : 'Rimuovi accesso'}
                            className="min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded text-[#A3B4CD] hover:text-[#EF4444] disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: MIDAS MARKET Telegram Requests & PU Prime Affiliate Verification */}
      {tab === 'bot_requests' && (
        <div className="space-y-4">
          <OwnerMidasRequestsCard lang={lang} readOnly={readOnly} />

          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <Bot className="h-5 w-5 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-[#F1F6FF]">
                  {lang === 'en'
                    ? 'PU Prime Affiliate Registrations (Bot Temporarily Locked)'
                    : 'Iscrizioni Affiliazione PU Prime (Bot Bloccato Momentaneamente)'}
                </h3>
                <p className="text-xs text-[#A3B4CD] mt-0.5">
                  {lang === 'en'
                    ? 'Automatic verdicts from the site AI bot plus manual 1-click approve/reject controls for the founder.'
                    : 'Esiti automatici del Bot AI del sito con possibilità di approvazione o revoca manuale in 1 clic da parte del fondatore.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded bg-[#22C55E]/12 border border-[#22C55E]/30 text-[#57EDC4]">
                Verificati: {botRequests.filter((r) => r.status === 'verified').length}
              </span>
              <span className="px-2.5 py-1 rounded bg-[#F59E0B]/12 border border-[#F59E0B]/30 text-[#FCD34D]">
                In Revisione: {botRequests.filter((r) => r.status === 'pending_review').length}
              </span>
            </div>
          </div>

          {botRequests.length === 0 ? (
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-8 text-center text-xs text-[#A3B4CD]">
              {lang === 'en'
                ? 'No PU Prime screenshot verifications submitted yet.'
                : 'Nessuno screenshot di verifica PU Prime inviato finora.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {botRequests.map((req) => (
                <article
                  key={req.uid}
                  className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 grid grid-cols-1 lg:grid-cols-[180px_1fr_auto] gap-4 items-start"
                >
                  {/* Thumbnail */}
                  <div className="rounded-lg bg-[#060B15] border border-white/[0.08] p-2 flex items-center justify-center min-h-[115px] overflow-hidden">
                    {req.screenshotThumb ? (
                      <img
                        src={req.screenshotThumb}
                        alt={`Screenshot ${req.displayName}`}
                        className="max-h-[130px] w-auto object-contain rounded"
                      />
                    ) : (
                      <span className="text-[11px] text-[#6B7280]">
                        Nessuna anteprima
                      </span>
                    )}
                  </div>

                  {/* Details & AI Checks */}
                  <div className="space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#F1F6FF] text-sm">
                        {req.displayName}
                      </span>
                      <span className="font-mono text-[11px] text-[#A3B4CD]">
                        {req.email}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          req.status === 'verified'
                            ? 'bg-[#22C55E]/15 text-[#57EDC4] border border-[#22C55E]/30'
                            : req.status === 'rejected'
                              ? 'bg-[#EF4444]/15 text-[#FF8AA3] border border-[#EF4444]/30'
                              : 'bg-[#F59E0B]/15 text-[#FCD34D] border border-[#F59E0B]/30'
                        }`}
                      >
                        {req.status === 'verified'
                          ? 'Sbloccato'
                          : req.status === 'rejected'
                            ? 'Respinto'
                            : 'Da Verificare'}
                      </span>
                    </div>

                    <p className="text-[#A3B4CD] leading-relaxed">
                      <strong className="text-[#59F6DB]">Verdetto Bot AI ({req.botConfidencePct}%):</strong>{' '}
                      {req.botSummary}
                    </p>

                    <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                      <span className="px-2 py-1 rounded bg-[#0E1728] border border-white/[0.06] text-[#A3B4CD]">
                        Conto FP: <strong className="text-[#F1F6FF]">{req.brokerAccountId || req.botChecks.detectedAccountRef || 'N/D'}</strong>
                      </span>
                      <span className="px-2 py-1 rounded bg-[#0E1728] border border-white/[0.06] text-[#A3B4CD]">
                        Broker:{' '}
                        <strong className={req.botChecks.brokerDetected ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'}>
                          {req.botChecks.brokerDetected ? 'PU Prime' : 'Non rilevato'}
                        </strong>
                      </span>
                      <span className="px-2 py-1 rounded bg-[#0E1728] border border-white/[0.06] text-[#A3B4CD]">
                        Iscrizione:{' '}
                        <strong className={req.botChecks.accountOpened ? 'text-[#57EDC4]' : 'text-[#FCD34D]'}>
                          {req.botChecks.accountOpened ? 'Confermata' : 'Da verificare'}
                        </strong>
                      </span>
                      <span className="px-2 py-1 rounded bg-[#0E1728] border border-white/[0.06] text-[#A3B4CD]">
                        Aggiornato: {formatIso(req.updatedAtIso)}
                      </span>
                    </div>
                  </div>

                  {/* Owner Approve/Reject Controls */}
                  {!readOnly && (
                    <div className="flex lg:flex-col gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={botReviewBusyUid === req.uid || req.status === 'verified'}
                        onClick={() => void handleReviewBotRequest(req.uid, 'verified')}
                        className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/40 hover:bg-[#22C55E]/25 text-xs font-semibold text-[#57EDC4] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approva &amp; Sblocca</span>
                      </button>
                      <button
                        type="button"
                        disabled={botReviewBusyUid === req.uid || req.status === 'rejected'}
                        onClick={() => void handleReviewBotRequest(req.uid, 'rejected')}
                        className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/35 hover:bg-[#EF4444]/20 text-xs font-semibold text-[#FF8AA3] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Rifiuta / Revoca</span>
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'referral' && (
        <OwnerReferralAdminTab readOnly={readOnly} />
      )}

      {tab === 'feedback' && (
        <OwnerFeedbackTab
          items={siteFeedback}
          lang={lang}
          readOnly={readOnly}
          onUpdateStatus={handleUpdateFeedbackStatus}
          onTogglePublic={handleToggleFeedbackPublic}
          onSyncPublicStats={handleSyncPublicStats}
          onDelete={handleDeleteFeedback}
        />
      )}

      {tab === 'bot_logic' && !readOnly && (
        <OwnerBotArchitectureGuide lang={lang} />
      )}

      {tab === 'puprime_setup' && (
        <PuPrimeManualDesk
          authUser={authUser}
          lang={lang}
          assets={assets}
          mt5={!readOnly ? mt5 : undefined}
          canSyncBridge={!readOnly}
        />
      )}
    </section>
  );
};

