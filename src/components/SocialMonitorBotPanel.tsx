import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  InstagramBrandIcon,
  TikTokBrandIcon,
  XBrandIcon,
  YouTubeBrandIcon,
} from './SocialBrandIcons';
import { XReplyFinderPanel } from './XReplyFinderPanel';
import { SocialViralSquadsPanel } from './SocialViralSquadsPanel';

type SocialPlatformId = 'instagram' | 'x' | 'youtube' | 'tiktok';
type SocialMonitorGoal = 'growth' | 'traffic_to_site' | 'engagement' | 'midas_room';
type ActionPriority = 'high' | 'medium' | 'low';

interface SocialProfileDraft {
  id: SocialPlatformId;
  label: string;
  handle: string;
  url: string;
  followers: string;
  postsCount: string;
  avgViews: string;
  recentTopics: string;
  notes: string;
}

interface GroundedCitation {
  url: string;
  title?: string;
}

interface PlatformAuditResult {
  id: SocialPlatformId;
  label: string;
  handle: string;
  url: string;
  visibilityStatus: 'public_indexed' | 'limited_access' | 'owner_metrics_only';
  healthScore: number;
  observedSummary: string;
  strengths: string[];
  gaps: string[];
  bestFormats: string[];
  postingCadence: string;
  nextActions: string[];
}

interface ActionPlanItem {
  id: string;
  dayWindow: string;
  platform: SocialPlatformId | 'all';
  priority: ActionPriority;
  title: string;
  description: string;
  expectedImpact: string;
  contentIdea: string;
}

interface PublicProbeResult {
  id: SocialPlatformId;
  url: string;
  reachable: boolean;
  httpStatus?: number;
  title?: string;
  description?: string;
  note?: string;
}

interface SocialActionPlanReport {
  analyzedAtIso: string;
  goal: SocialMonitorGoal;
  language: string;
  scanMode?: 'lite_single_call' | 'live_web_search';
  overallSummary: string;
  topBottleneck: string;
  quickWin: string;
  crossPlatformSynergy: string;
  platforms: PlatformAuditResult[];
  actionPlan: ActionPlanItem[];
  citations: GroundedCitation[];
  probes: PublicProbeResult[];
  groundingSummary: string;
}

const STORAGE_DRAFTS_KEY = 'apm_social_monitor_drafts_v1';
const STORAGE_REPORT_KEY = 'apm_social_monitor_report_v1';
const STORAGE_DONE_KEY = 'apm_social_monitor_done_v1';

const INITIAL_PROFILES: SocialProfileDraft[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@apmtradinglab',
    url: 'https://www.instagram.com/apmtradinglab/',
    followers: '',
    postsCount: '',
    avgViews: '',
    recentTopics: '',
    notes: '',
  },
  {
    id: 'x',
    label: 'X (Twitter)',
    handle: '@apmtradinglab',
    url: 'https://x.com/apmtradinglab',
    followers: '',
    postsCount: '',
    avgViews: '',
    recentTopics: '',
    notes: '',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    handle: '@apmtradinglab',
    url: 'https://www.youtube.com/@apmtradinglab',
    followers: '',
    postsCount: '',
    avgViews: '',
    recentTopics: '',
    notes: '',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    handle: '@apmtradinglab',
    url: 'https://www.tiktok.com/@apmtradinglab',
    followers: '',
    postsCount: '',
    avgViews: '',
    recentTopics: '',
    notes: '',
  },
];

function renderPlatformIcon(id: SocialPlatformId | 'all', className = 'h-4 w-4') {
  switch (id) {
    case 'instagram':
      return <InstagramBrandIcon className={`${className} text-[#F472B6]`} />;
    case 'x':
      return <XBrandIcon className={`${className} text-[#F1F6FF]`} />;
    case 'youtube':
      return <YouTubeBrandIcon className={`${className} text-[#EF4444]`} />;
    case 'tiktok':
      return <TikTokBrandIcon className={`${className} text-[#2DD4BF]`} />;
    default:
      return <Globe className={`${className} text-[#59F6DB]`} />;
  }
}

function getVisibilityLabel(status: PlatformAuditResult['visibilityStatus'], isEn: boolean): {
  text: string;
  tone: string;
} {
  if (status === 'public_indexed') {
    return {
      text: isEn ? 'Publicly indexed' : 'Indicizzato pubblicamente',
      tone: 'text-[#57EDC4]',
    };
  }
  if (status === 'owner_metrics_only') {
    return {
      text: isEn ? 'Owner metrics used' : 'Analisi su dati inseriti',
      tone: 'text-[#59F6DB]',
    };
  }
  return {
    text: isEn ? 'Limited public access' : 'Visibilità pubblica parziale',
    tone: 'text-[#FCD34D]',
  };
}

function getPriorityStyle(priority: ActionPriority): { label: string; cls: string } {
  if (priority === 'high') {
    return {
      label: 'ALTA',
      cls: 'bg-[#EF4444]/15 border-[#EF4444]/35 text-[#FF8AA3]',
    };
  }
  if (priority === 'low') {
    return {
      label: 'BASSA',
      cls: 'bg-white/[0.06] border-white/[0.12] text-[#A3B4CD]',
    };
  }
  return {
    label: 'MEDIA',
    cls: 'bg-[#F59E0B]/15 border-[#F59E0B]/35 text-[#FCD34D]',
  };
}

interface SocialMonitorBotPanelProps {
  authUser: User | null;
  lang: AppLanguage;
  onOpenContentStudio?: () => void;
}

export const SocialMonitorBotPanel: React.FC<SocialMonitorBotPanelProps> = ({
  authUser,
  lang,
  onOpenContentStudio,
}) => {
  const isEn = lang === 'en';
  const [subTab, setSubTab] = useState<'squads' | 'x_replies' | 'radar'>('squads');

  const [profiles, setProfiles] = useState<SocialProfileDraft[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_DRAFTS_KEY);
      if (!saved) return INITIAL_PROFILES;
      const parsed = JSON.parse(saved) as SocialProfileDraft[];
      if (!Array.isArray(parsed) || parsed.length !== 4) return INITIAL_PROFILES;
      return INITIAL_PROFILES.map((def) => {
        const hit = parsed.find((p) => p.id === def.id);
        return hit ? { ...def, ...hit } : def;
      });
    } catch {
      return INITIAL_PROFILES;
    }
  });

  const [goal, setGoal] = useState<SocialMonitorGoal>('growth');
  const [useLiveWebSearch, setUseLiveWebSearch] = useState(false);
  const [extraContext, setExtraContext] = useState('');
  const [metricsExpanded, setMetricsExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [report, setReport] = useState<SocialActionPlanReport | null>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_REPORT_KEY);
      return saved ? (JSON.parse(saved) as SocialActionPlanReport) : null;
    } catch {
      return null;
    }
  });

  const [doneIds, setDoneIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_DONE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_DRAFTS_KEY, JSON.stringify(profiles));
    } catch {
      // Ignore quota issues
    }
  }, [profiles]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_DONE_KEY, JSON.stringify(doneIds));
    } catch {
      // Ignore quota issues
    }
  }, [doneIds]);

  useEffect(() => {
    if (report) return;
    void fetch('/api/social-monitor/profiles')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { latestReport?: SocialActionPlanReport | null } | null) => {
        if (data?.latestReport) {
          setReport(data.latestReport);
        }
      })
      .catch(() => undefined);
  }, [report]);

  const updateProfileField = (
    id: SocialPlatformId,
    field: keyof SocialProfileDraft,
    value: string
  ) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  };

  const toggleActionDone = (id: string) => {
    setDoneIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const completedCount = useMemo(() => {
    if (!report) return 0;
    return report.actionPlan.filter((a) => doneIds.includes(a.id)).length;
  }, [report, doneIds]);

  const handleAnalyzeSocials = async () => {
    setErrorMsg('');
    if (!authUser) {
      setErrorMsg(
        isEn
          ? 'Sign in with Google to run the AI social analysis.'
          : 'Accedi con il tuo account Google per avviare la scansione AI dei social.'
      );
      return;
    }

    setBusy(true);
    try {
      const idToken = await authUser.getIdToken();
      const resp = await fetch('/api/social-monitor/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          language: lang,
          goal,
          useLiveWebSearch,
          extraContext: extraContext.trim(),
          profiles,
        }),
      });
      const json = (await resp.json()) as {
        success?: boolean;
        report?: SocialActionPlanReport;
        error?: string;
      };
      if (!resp.ok || !json.report) {
        throw new Error(json.error || `Errore HTTP ${resp.status}`);
      }
      setReport(json.report);
      setDoneIds([]);
      try {
        window.localStorage.setItem(STORAGE_REPORT_KEY, JSON.stringify(json.report));
      } catch {
        // Ignore quota errors
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossibile completare l’analisi dei social collegati.'
      );
    } finally {
      setBusy(false);
    }
  };

  const goalOptions: Array<{ id: SocialMonitorGoal; label: string }> = [
    { id: 'growth', label: isEn ? 'Follower Growth' : 'Crescita Follower' },
    { id: 'traffic_to_site', label: isEn ? 'Website Traffic' : 'Traffico al Sito' },
    { id: 'engagement', label: isEn ? 'Engagement & Saves' : 'Engagement & Salvataggi' },
    { id: 'midas_room', label: 'MIDAS MARKET (Telegram)' },
  ];

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher: 4-Social Viral Squads, X Reply Finder, 4-Social Radar */}
      <div
        role="tablist"
        aria-label={isEn ? 'Social AI tools' : 'Strumenti Social AI'}
        className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#0E1728] border border-white/[0.08]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'squads'}
          onClick={() => setSubTab('squads')}
          className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
            subTab === 'squads'
              ? 'bg-[#59F6DB]/15 border border-[#59F6DB]/50 text-[#59F6DB]'
              : 'border border-transparent text-[#A3B4CD] hover:text-[#F1F6FF]'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isEn ? 'Viral Squads (4)' : 'Squadre Virali (4 Social)'}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'x_replies'}
          onClick={() => setSubTab('x_replies')}
          className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
            subTab === 'x_replies'
              ? 'bg-[#59F6DB]/15 border border-[#59F6DB]/50 text-[#59F6DB]'
              : 'border border-transparent text-[#A3B4CD] hover:text-[#F1F6FF]'
          }`}
        >
          <XBrandIcon className="h-4 w-4 shrink-0" />
          <span>{isEn ? 'X · Replies & Rules' : 'X · Trova Post & Repliche'}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'radar'}
          onClick={() => setSubTab('radar')}
          className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
            subTab === 'radar'
              ? 'bg-[#59F6DB]/15 border border-[#59F6DB]/50 text-[#59F6DB]'
              : 'border border-transparent text-[#A3B4CD] hover:text-[#F1F6FF]'
          }`}
        >
          <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isEn ? '4-Social Radar' : 'Radar 4 Social'}</span>
        </button>
      </div>

      {subTab === 'squads' ? (
        <SocialViralSquadsPanel
          authUser={authUser}
          onOpenContentStudio={onOpenContentStudio}
          onOpenXRepliesTab={() => setSubTab('x_replies')}
        />
      ) : subTab === 'x_replies' ? (
        <XReplyFinderPanel authUser={authUser} />
      ) : (
        <>
      {/* Header & Trigger Bar */}
      <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/30 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Social Radar AI' : 'Radar Social AI · Piano d’Azione'}</span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-[#A3B4CD] normal-case tracking-normal font-sans">
              4 {isEn ? 'channels connected' : 'canali collegati'}
            </span>
          </div>
          <h3 className="text-lg font-display font-semibold text-[#F1F6FF]">
            {isEn
              ? 'Analyze Connected Socials & Build Action Plan'
              : 'Analisi Bot sui Social Collegati & Piano d’Azione'}
          </h3>
          <p className="text-xs text-[#A3B4CD] leading-relaxed max-w-3xl">
            {isEn
              ? 'The bot inspects Instagram, X, YouTube, and TikTok (@apmtradinglab) via live web search and public metadata — plus any optional stats you add below — then produces a concrete 7-day execution plan without inventing metrics.'
              : 'Il bot controlla Instagram, X, YouTube e TikTok (@apmtradinglab) sul web in tempo reale — integrando eventuali numeri reali che vuoi inserire — e genera un piano operativo a 7 giorni basato su ciò che vede, senza inventare metriche.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleAnalyzeSocials()}
          disabled={busy}
          className="min-h-[44px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {busy
              ? isEn
                ? 'Analyzing 4 socials...'
                : 'Analisi 4 social in corso...'
              : isEn
                ? 'Analyze Socials & Build Plan'
                : 'Analizza 4 Social & Crea Piano'}
          </span>
        </button>
      </div>

      {/* Connected 4 Accounts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {profiles.map((profile) => {
          const audit = report?.platforms.find((p) => p.id === profile.id);
          const vis = audit ? getVisibilityLabel(audit.visibilityStatus, isEn) : null;
          return (
            <div
              key={profile.id}
              className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 shrink-0 rounded-lg bg-[#060B15] border border-white/[0.10] flex items-center justify-center">
                    {renderPlatformIcon(profile.id, 'h-4 w-4')}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F1F6FF] truncate">
                      {profile.label}
                    </div>
                    <div className="text-[11px] font-mono text-[#59F6DB] truncate">
                      {profile.handle}
                    </div>
                  </div>
                </div>
                <a
                  href={profile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Apri ${profile.label} ${profile.handle}`}
                  className="h-7 w-7 shrink-0 rounded-md border border-white/[0.10] bg-[#060B15] text-[#A3B4CD] hover:text-white flex items-center justify-center"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/[0.06]">
                <span className={vis ? vis.tone : 'text-[#A3B4CD]'}>
                  {vis ? vis.text : isEn ? 'Ready to scan' : 'Pronto per la scansione'}
                </span>
                {audit && (
                  <span className="font-mono font-bold tabular-nums text-[#F1F6FF]">
                    {audit.healthScore}/100
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Goal Selector & Optional Real Metrics Drawer */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3B4CD] mr-1">
              <Target className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{isEn ? 'Primary goal:' : 'Obiettivo:'}</span>
            </span>
            {goalOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGoal(opt.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  goal === opt.id
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB] font-semibold'
                    : 'bg-[#060B15] border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setMetricsExpanded((v) => !v)}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#060B15] border border-white/[0.10] text-xs font-medium text-[#A3B4CD] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap self-start md:self-auto"
          >
            <span>
              {isEn ? 'Add real stats (optional)' : 'Dati reali opzionali (follower/views)'}
            </span>
            {metricsExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Scan Mode Toggle: Default 1-call lightweight mode to preserve Gemini quota */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
          <div className="text-xs text-[#A3B4CD] leading-relaxed">
            <span className="font-semibold text-[#F1F6FF]">
              {useLiveWebSearch
                ? isEn
                  ? 'Live Web Search mode (2 AI calls)'
                  : 'Ricerca Web Live attiva (2 chiamate AI)'
                : isEn
                  ? 'Lightweight mode active (1 AI call · saves quota)'
                  : 'Modalità Leggera attiva (1 chiamata AI · risparmia quota)'}
            </span>
            <span className="text-[#A3B4CD] ml-1.5">
              {useLiveWebSearch
                ? isEn
                  ? 'Uses Google Search grounding (higher API quota usage).'
                  : 'Usa Google Search live sui profili (consuma più quota API).'
                : isEn
                  ? 'Reads live public profile metadata + your optional stats with minimal quota.'
                  : 'Legge i metadati pubblici dei 4 profili + i tuoi dati opzionali consumando il minimo di quota.'}
            </span>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#F1F6FF] cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={useLiveWebSearch}
              onChange={(e) => setUseLiveWebSearch(e.target.checked)}
              className="h-4 w-4 rounded border-white/25 bg-[#060B15] accent-[#59F6DB]"
            />
            <span>{isEn ? 'Enable Live Web Search' : 'Attiva Ricerca Web Live'}</span>
          </label>
        </div>

        {metricsExpanded && (
          <div className="space-y-4 pt-3 border-t border-white/[0.06]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg bg-[#060B15] border border-white/[0.08] p-3 space-y-2.5"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F6FF]">
                    {renderPlatformIcon(p.id, 'h-3.5 w-3.5')}
                    <span>{p.label}</span>
                    <span className="font-mono font-normal text-[#A3B4CD]">{p.handle}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={p.followers}
                      onChange={(e) => updateProfileField(p.id, 'followers', e.target.value)}
                      placeholder="Follower"
                      className="min-h-[34px] px-2.5 rounded-md bg-[#0E1728] border border-white/[0.08] text-xs text-[#F1F6FF] font-mono outline-none focus:border-[#59F6DB]"
                    />
                    <input
                      type="text"
                      value={p.postsCount}
                      onChange={(e) => updateProfileField(p.id, 'postsCount', e.target.value)}
                      placeholder="N° post"
                      className="min-h-[34px] px-2.5 rounded-md bg-[#0E1728] border border-white/[0.08] text-xs text-[#F1F6FF] font-mono outline-none focus:border-[#59F6DB]"
                    />
                    <input
                      type="text"
                      value={p.avgViews}
                      onChange={(e) => updateProfileField(p.id, 'avgViews', e.target.value)}
                      placeholder="Views medie"
                      className="min-h-[34px] px-2.5 rounded-md bg-[#0E1728] border border-white/[0.08] text-xs text-[#F1F6FF] font-mono outline-none focus:border-[#59F6DB]"
                    />
                  </div>
                  <input
                    type="text"
                    value={p.recentTopics}
                    onChange={(e) => updateProfileField(p.id, 'recentTopics', e.target.value)}
                    placeholder="Ultimi contenuti pubblicati o note (es. Reel su Oro, zero caroselli)"
                    className="w-full min-h-[34px] px-2.5 rounded-md bg-[#0E1728] border border-white/[0.08] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
                  />
                </div>
              ))}
            </div>
            <input
              type="text"
              value={extraContext}
              onChange={(e) => setExtraContext(e.target.value)}
              placeholder="Contesto extra per i bot (es. tempo disponibile al giorno, rubriche preferite, mercati focus)"
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            />
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/35 px-4 py-3 text-xs text-[#FF8AA3] flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1.5">
            <p className="leading-relaxed">{errorMsg}</p>
            {/429|quota|rate-limit/i.test(errorMsg) && (
              <a
                href="https://aistudio.google.com/rate-limit"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#59F6DB] hover:text-white underline underline-offset-4"
              >
                <span>
                  {isEn ? 'Check Google AI Studio quota' : 'Controlla quota su Google AI Studio'}
                </span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Results: Summary + Per-Platform Audits + 7-Day Action Plan */}
      {report ? (
        <div className="space-y-5">
          {/* Executive Summary */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A3B4CD]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#59F6DB]">
                  {isEn ? 'AI Strategy Diagnosis' : 'Diagnosi Strategica Bot AI'}
                </span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-[#A3B4CD]">
                  {report.scanMode === 'live_web_search'
                    ? isEn
                      ? 'Live Web Search'
                      : 'Ricerca Web Live'
                    : isEn
                      ? 'Lightweight 1-Call'
                      : 'Modalità Leggera (1 chiamata)'}
                </span>
              </div>
              <span className="font-mono tabular-nums">
                {new Date(report.analyzedAtIso).toLocaleString()}
              </span>
            </div>
            <p className="text-sm text-[#F1F6FF] leading-relaxed">{report.overallSummary}</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-white/[0.06] text-xs">
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#FF8AA3]">
                  {isEn ? 'Main Bottleneck' : 'Collo di bottiglia'}
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">{report.topBottleneck}</p>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#57EDC4]">
                  {isEn ? 'Fastest Quick Win' : 'Azione Rapida'}
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">{report.quickWin}</p>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#59F6DB]">
                  {isEn ? 'Cross-Platform Synergy' : 'Sinergia tra i 4 Social'}
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">{report.crossPlatformSynergy}</p>
              </div>
            </div>
          </div>

          {/* Per-Platform Diagnosis Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {report.platforms.map((plat) => {
              const vis = getVisibilityLabel(plat.visibilityStatus, isEn);
              return (
                <article
                  key={plat.id}
                  className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 shrink-0 rounded-lg bg-[#060B15] border border-white/[0.10] flex items-center justify-center">
                        {renderPlatformIcon(plat.id, 'h-4 w-4')}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-[#F1F6FF]">
                          <span>{plat.label}</span>
                          <span className="font-mono text-xs text-[#59F6DB]">{plat.handle}</span>
                        </div>
                        <div className={`text-[11px] ${vis.tone}`}>
                          {vis.text} · {plat.postingCadence}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-mono font-bold tabular-nums text-[#F1F6FF]">
                        {plat.healthScore}
                      </div>
                      <div className="text-[10px] font-mono text-[#A3B4CD]">/100</div>
                    </div>
                  </div>

                  <p className="text-xs text-[#A3B4CD] leading-relaxed">{plat.observedSummary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.06] text-xs">
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#57EDC4]">
                        {isEn ? 'Strengths' : 'Punti di forza'}
                      </div>
                      <ul className="space-y-1 text-[#A3B4CD]">
                        {plat.strengths.map((s, idx) => (
                          <li key={idx}>• {s}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#FF8AA3]">
                        {isEn ? 'Gaps to fix' : 'Lacune da colmare'}
                      </div>
                      <ul className="space-y-1 text-[#A3B4CD]">
                        {plat.gaps.map((g, idx) => (
                          <li key={idx}>• {g}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {plat.nextActions.length > 0 && (
                    <div className="pt-2 border-t border-white/[0.06] space-y-1 text-xs">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#59F6DB]">
                        {isEn ? 'Recommended formats & moves' : 'Prossime mosse'} ·{' '}
                        <span className="normal-case text-[#A3B4CD]">
                          {plat.bestFormats.join(', ')}
                        </span>
                      </div>
                      <ul className="space-y-1 text-[#F1F6FF]">
                        {plat.nextActions.map((a, idx) => (
                          <li key={idx}>→ {a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* 7-Day Interactive Action Plan */}
          <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/30 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-base font-display font-semibold text-[#F1F6FF]">
                  {isEn ? '7-Day Action Plan' : 'Piano d’Azione Operativo (7 Giorni)'}
                </h4>
                <p className="text-xs text-[#A3B4CD]">
                  {completedCount}/{report.actionPlan.length}{' '}
                  {isEn ? 'tasks completed' : 'azioni completate'}
                </p>
              </div>
              {onOpenContentStudio && (
                <button
                  type="button"
                  onClick={onOpenContentStudio}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#060B15] border border-[#59F6DB]/35 hover:border-[#59F6DB]/70 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5"
                >
                  <span>{isEn ? 'Create in Reel & Post' : 'Crea in Reel & Post'}</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-white/[0.06] rounded-lg bg-[#060B15] border border-white/[0.08]">
              {report.actionPlan.map((task) => {
                const done = doneIds.includes(task.id);
                const prio = getPriorityStyle(task.priority);
                return (
                  <div
                    key={task.id}
                    className={`p-3.5 flex items-start gap-3 transition-opacity ${
                      done ? 'opacity-60' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleActionDone(task.id)}
                      aria-label={done ? 'Segna come da fare' : 'Segna come completato'}
                      className={`mt-0.5 h-5 w-5 shrink-0 rounded border flex items-center justify-center transition-colors ${
                        done
                          ? 'bg-[#22C55E]/20 border-[#22C55E] text-[#57EDC4]'
                          : 'border-white/25 hover:border-[#59F6DB]'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-[11px] text-[#59F6DB]">
                          {task.dayWindow}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#A3B4CD] uppercase font-mono">
                          {renderPlatformIcon(task.platform, 'h-3 w-3')}
                          <span>{task.platform}</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold ${prio.cls}`}
                        >
                          {prio.label}
                        </span>
                      </div>
                      <div
                        className={`text-sm font-semibold ${
                          done ? 'line-through text-[#A3B4CD]' : 'text-[#F1F6FF]'
                        }`}
                      >
                        {task.title}
                      </div>
                      <p className="text-xs text-[#A3B4CD] leading-relaxed">{task.description}</p>
                      <div className="text-[11px] text-[#A3B4CD] pt-0.5">
                        <strong className="text-[#59F6DB]">
                          {isEn ? 'Content idea:' : 'Idea contenuto:'}
                        </strong>{' '}
                        {task.contentIdea}{' '}
                        <span className="text-white/25" aria-hidden="true">·</span>{' '}
                        <strong className="text-[#57EDC4]">
                          {isEn ? 'Impact:' : 'Impatto:'}
                        </strong>{' '}
                        {task.expectedImpact}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Grounded Web Sources */}
          {report.citations.length > 0 && (
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#A3B4CD]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
                <span>
                  {isEn ? 'Live web sources checked by the bot' : 'Fonti web verificate dal bot'}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {report.citations.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#7DD3FC] hover:text-white underline underline-offset-4 break-all"
                  >
                    <span>{src.title || src.url.replace(/^https?:\/\//i, '').slice(0, 48)}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#F1F6FF]">
            {isEn
              ? 'No social scan completed yet'
              : 'Nessuna analisi social eseguita ancora'}
          </p>
          <p className="text-xs text-[#A3B4CD] max-w-lg mx-auto leading-relaxed">
            {isEn
              ? 'Click "Analyze Socials & Build Plan" above. The bots will inspect Instagram, X, YouTube, and TikTok (@apmtradinglab) and create a tailored 7-day execution checklist.'
              : 'Premi "Analizza 4 Social & Crea Piano" qui sopra: i bot controlleranno Instagram, X, YouTube e TikTok (@apmtradinglab) e prepareranno il piano d’azione operativo a 7 giorni.'}
          </p>
        </div>
      )}
        </>
      )}
    </div>
  );
};
