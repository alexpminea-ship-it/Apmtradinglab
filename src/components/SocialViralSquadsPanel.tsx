import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  InstagramBrandIcon,
  TikTokBrandIcon,
  XBrandIcon,
  YouTubeBrandIcon,
} from './SocialBrandIcons';

type SocialPlatformId = 'instagram' | 'tiktok' | 'youtube' | 'x';
type ViralGoal = 'viral_reach' | 'followers' | 'site_traffic' | 'saves_shares';

interface GroundedCitation {
  url: string;
  title?: string;
}

interface SquadAgentBrief {
  id: string;
  nameIt: string;
  roleIt: string;
  taskIt: string;
  opinion: 'SPINGI' | 'OK' | 'ATTENZIONE' | 'VETO';
  noteIt: string;
}

interface SquadContentPiece {
  id: string;
  formatLabel: string;
  title: string;
  hook: string;
  scriptOrBody: string;
  slidesOrBeats: string[];
  caption: string;
  pinnedComment: string;
  hashtags: string[];
  cta: string;
  utmUrl: string;
  bestTimeIt: string;
  viralScore: number;
  whyItCanGoViralIt: string;
  complianceOk: boolean;
  complianceNoteIt: string;
}

interface PlatformViralSquadResult {
  platform: SocialPlatformId;
  label: string;
  handle: string;
  profileUrl: string;
  priorityRank: number;
  pushScore: number;
  pushBadgeIt: string;
  strategySummaryIt: string;
  whereToPushIt: string;
  weeklyCadenceIt: string;
  avoidIt: string;
  bots: SquadAgentBrief[];
  contentPack: SquadContentPiece[];
}

interface ViralSquadsReport {
  generatedAtIso: string;
  topic: string;
  goal: ViralGoal;
  language: 'en' | 'it' | 'es';
  usedLiveWebSearch: boolean;
  topPlatform: SocialPlatformId;
  executivePlanIt: string;
  whereToPushHardestIt: string;
  crossPostFlowIt: string;
  squads: PlatformViralSquadResult[];
  citations: GroundedCitation[];
}

const STORAGE_REPORT_KEY = 'apm_viral_squads_report_v1';
const STORAGE_PUBLISHED_KEY = 'apm_viral_squads_published_v1';
const STORAGE_HINTS_KEY = 'apm_viral_squads_hints_v1';

const TOPIC_QUICK_IDEAS = [
  '3 errori con lo Stop Loss sull’Oro (XAUUSD)',
  'Come calcolare lotti giusti e rischiare solo l’1%',
  'Perché i principianti perdono sulle notizie CPI/Fed',
  'Checklist di 5 secondi prima di aprire un trade demo',
  'Psicologia del trading: come evitare il revenge trading',
];

const SQUAD_PREVIEW_CARDS: Array<{
  platform: SocialPlatformId;
  label: string;
  colorCls: string;
  bots: string[];
  summary: string;
}> = [
  {
    platform: 'instagram',
    label: 'Instagram',
    colorCls: 'text-[#F472B6]',
    bots: ['Bot Trend IG', 'Bot Hook IG', 'Bot Reel & Caroselli', 'Bot Regole IG'],
    summary: 'Prepara Reel 9:16 e caroselli salvabili da 4:5 con orari migliori.',
  },
  {
    platform: 'tiktok',
    label: 'TikTok',
    colorCls: 'text-[#2DD4BF]',
    bots: ['Bot Trend TikTok', 'Bot Hook 1° Sec', 'Bot Video Veloci', 'Bot Regole TT'],
    summary: 'Tagli rapidi anti-skip, frasi d’urto educative e spinta nei commenti.',
  },
  {
    platform: 'youtube',
    label: 'YouTube',
    colorCls: 'text-[#EF4444]',
    bots: ['Bot Ricerca YT', 'Bot Titolo & Cover', 'Bot Shorts & Video', 'Bot SEO & Regole YT'],
    summary: 'Shorts da 30s + scalette video lunghi cercabili su Google e YouTube.',
  },
  {
    platform: 'x',
    label: 'X (Twitter)',
    colorCls: 'text-[#F1F6FF]',
    bots: ['Bot Trend X', 'Bot Hook & Thread', 'Bot Repliche X', 'Bot Regole X'],
    summary: 'Post da 240 char, mini-thread salvabili e repliche controllate ai post reali.',
  },
];

function renderPlatformIcon(id: SocialPlatformId, className = 'h-4 w-4') {
  switch (id) {
    case 'instagram':
      return <InstagramBrandIcon className={`${className} text-[#F472B6]`} />;
    case 'tiktok':
      return <TikTokBrandIcon className={`${className} text-[#2DD4BF]`} />;
    case 'youtube':
      return <YouTubeBrandIcon className={`${className} text-[#EF4444]`} />;
    case 'x':
      return <XBrandIcon className={`${className} text-[#F1F6FF]`} />;
  }
}

function getBotOpinionBadge(opinion: SquadAgentBrief['opinion']): { label: string; cls: string } {
  switch (opinion) {
    case 'SPINGI':
      return { label: 'SPINGI', cls: 'bg-[#59F6DB]/20 border-[#59F6DB]/50 text-[#59F6DB]' };
    case 'OK':
      return { label: 'OK', cls: 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#57EDC4]' };
    case 'VETO':
      return { label: 'VETO', cls: 'bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FF8AA3]' };
    default:
      return { label: 'ATTENZIONE', cls: 'bg-[#F59E0B]/15 border-[#F59E0B]/35 text-[#FCD34D]' };
  }
}

interface SocialViralSquadsPanelProps {
  authUser: User | null;
  onOpenContentStudio?: () => void;
  onOpenXRepliesTab: () => void;
}

export const SocialViralSquadsPanel: React.FC<SocialViralSquadsPanelProps> = ({
  authUser,
  onOpenContentStudio,
  onOpenXRepliesTab,
}) => {
  const [topic, setTopic] = useState(TOPIC_QUICK_IDEAS[0]);
  const [goal, setGoal] = useState<ViralGoal>('viral_reach');
  const [language, setLanguage] = useState<'en' | 'it' | 'es'>('en');
  const [useLiveWebSearch, setUseLiveWebSearch] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [hints, setHints] = useState<Record<SocialPlatformId, string>>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_HINTS_KEY);
      if (saved) return JSON.parse(saved) as Record<SocialPlatformId, string>;
    } catch {
      // Ignore storage error
    }
    return { instagram: '', tiktok: '', youtube: '', x: '' };
  });

  const [report, setReport] = useState<ViralSquadsReport | null>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_REPORT_KEY);
      return saved ? (JSON.parse(saved) as ViralSquadsReport) : null;
    } catch {
      return null;
    }
  });

  const [publishedIds, setPublishedIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_PUBLISHED_KEY);
      const parsed = saved ? (JSON.parse(saved) as string[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [busyAll, setBusyAll] = useState(false);
  const [busyPlatform, setBusyPlatform] = useState<SocialPlatformId | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<SocialPlatformId | 'all'>('all');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_HINTS_KEY, JSON.stringify(hints));
    } catch {
      // Ignore quota errors
    }
  }, [hints]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PUBLISHED_KEY, JSON.stringify(publishedIds));
    } catch {
      // Ignore quota errors
    }
  }, [publishedIds]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const togglePublished = (pieceId: string) => {
    setPublishedIds((prev) =>
      prev.includes(pieceId) ? prev.filter((id) => id !== pieceId) : [...prev, pieceId]
    );
  };

  const formatFullPieceForCopy = (sq: PlatformViralSquadResult, piece: SquadContentPiece) => {
    const beatsBlock = piece.slidesOrBeats.length
      ? `\n\nSLIDE / SCALETTA:\n${piece.slidesOrBeats.map((b, i) => `${i + 1}. ${b}`).join('\n')}`
      : '';
    const tags = piece.hashtags.length ? `\n\n${piece.hashtags.join(' ')}` : '';
    return `${piece.title} (${sq.label} · ${piece.formatLabel})\n\nHOOK:\n${piece.hook}\n\nTESTO / SCRIPT:\n${piece.scriptOrBody}${beatsBlock}\n\nCAPTION:\n${piece.caption}\n\nCOMMENTO FISSATO:\n${piece.pinnedComment}${tags}\n\nCTA:\n${piece.cta}\n${piece.utmUrl}`;
  };

  const runSquads = async (targetPlatform: SocialPlatformId | 'all') => {
    setErrorMsg('');
    if (!authUser) {
      setErrorMsg('Accedi con il tuo account Google Owner per attivare le 4 squadre bot.');
      return;
    }

    if (targetPlatform === 'all') setBusyAll(true);
    else setBusyPlatform(targetPlatform);

    try {
      const idToken = await authUser.getIdToken();
      const resp = await fetch('/api/social-monitor/squad-pack', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          targetPlatform,
          language,
          goal,
          topic: topic.trim() || TOPIC_QUICK_IDEAS[0],
          useLiveWebSearch,
          platformHints: hints,
        }),
      });
      const json = (await resp.json()) as {
        success?: boolean;
        report?: ViralSquadsReport;
        error?: string;
      };
      if (!resp.ok || !json.report) {
        throw new Error(json.error || `Errore HTTP ${resp.status}`);
      }

      if (targetPlatform === 'all' || !report) {
        setReport(json.report);
        try {
          window.localStorage.setItem(STORAGE_REPORT_KEY, JSON.stringify(json.report));
        } catch {
          // Ignore quota error
        }
      } else {
        const refreshed = json.report.squads[0];
        if (refreshed) {
          const mergedSquads = report.squads
            .map((sq) => (sq.platform === targetPlatform ? refreshed : sq))
            .sort((a, b) => b.pushScore - a.pushScore)
            .map((sq, idx) => ({ ...sq, priorityRank: idx + 1 }));
          const updated: ViralSquadsReport = {
            ...report,
            generatedAtIso: json.report.generatedAtIso,
            topPlatform: mergedSquads[0]?.platform ?? report.topPlatform,
            squads: mergedSquads,
          };
          setReport(updated);
          try {
            window.localStorage.setItem(STORAGE_REPORT_KEY, JSON.stringify(updated));
          } catch {
            // Ignore quota error
          }
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Errore durante la generazione delle squadre bot.'
      );
    } finally {
      setBusyAll(false);
      setBusyPlatform(null);
    }
  };

  const visibleSquads = report
    ? selectedFilter === 'all'
      ? report.squads
      : report.squads.filter((s) => s.platform === selectedFilter)
    : [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/35 p-4 sm:p-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
          <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
          <span>4 Squadre Bot Dedicate · 16 Specialisti</span>
        </div>
        <h3 className="text-lg font-display font-semibold text-[#F1F6FF]">
          Una squadra di bot per ogni social: analizza, prepara Reel/Post e ti dice dove spingere di più
        </h3>
        <p className="text-xs text-[#A3B4CD] leading-relaxed max-w-3xl">
          Instagram, TikTok, YouTube e X hanno ognuno 4 bot dedicati: trovano idee, scrivono ganci forti, preparano script/caroselli/thread e controllano le regole prima della pubblicazione. Ti indicano anche dove spingere prima per crescere più veloce.
        </p>
      </div>

      {/* 4 Squads Quick Roster (always visible so Alex sees every team immediately) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {SQUAD_PREVIEW_CARDS.map((card) => {
          const live = report?.squads.find((s) => s.platform === card.platform);
          return (
            <div
              key={card.platform}
              className={`rounded-xl bg-[#0E1728] border p-3.5 space-y-2 ${
                live?.priorityRank === 1
                  ? 'border-[#59F6DB]/60'
                  : 'border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {renderPlatformIcon(card.platform, 'h-4 w-4')}
                  <span className="text-xs font-bold text-[#F1F6FF] truncate">
                    Squadra {card.label}
                  </span>
                </div>
                {live && (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                      live.priorityRank === 1
                        ? 'bg-[#59F6DB]/20 text-[#59F6DB] border border-[#59F6DB]/50'
                        : 'bg-white/[0.06] text-[#A3B4CD] border border-white/[0.10]'
                    }`}
                  >
                    #{live.priorityRank} · {live.pushScore}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#A3B4CD] leading-snug">{card.summary}</p>
              <div className="text-[10px] text-[#A3B4CD] space-y-0.5 pt-1 border-t border-white/[0.06]">
                {card.bots.map((b) => (
                  <div key={b}>• {b}</div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Control Bar */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 sm:p-5 space-y-4">
        <div className="space-y-2">
          <label htmlFor="viral-topic" className="block text-xs font-semibold text-[#F1F6FF]">
            Su quale tema vuoi far lavorare le 4 squadre?
          </label>
          <input
            id="viral-topic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Es. 3 errori con lo Stop Loss sull’Oro (XAUUSD)"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#060B15] border border-white/[0.12] text-sm text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
          />
          <div className="flex flex-wrap gap-2">
            {TOPIC_QUICK_IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => setTopic(idea)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                  topic === idea
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                    : 'bg-[#060B15] border-white/[0.08] text-[#A3B4CD] hover:text-white'
                }`}
              >
                {idea}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-white/[0.06]">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[#A3B4CD]">Obiettivo principale</span>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value as ViralGoal)}
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            >
              <option value="viral_reach">Andare virali (nuove persone / views)</option>
              <option value="followers">Aumentare follower fedeli</option>
              <option value="saves_shares">Più salvataggi e condivisioni</option>
              <option value="site_traffic">Portare visite al sito APM</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[#A3B4CD]">Lingua dei post / Reel</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'it' | 'es')}
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            >
              <option value="en">Inglese (EN · pubblico globale)</option>
              <option value="it">Italiano (IT)</option>
              <option value="es">Spagnolo (ES)</option>
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setShowHints((v) => !v)}
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs font-medium text-[#A3B4CD] hover:text-white inline-flex items-center justify-between gap-2"
            >
              <span>Dove stai già andando meglio?</span>
              {showHints ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {showHints && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.06]">
            {SQUAD_PREVIEW_CARDS.map((card) => (
              <label key={card.platform} className="space-y-1 text-[11px]">
                <span className="text-[#A3B4CD] inline-flex items-center gap-1.5 font-semibold">
                  {renderPlatformIcon(card.platform, 'h-3 w-3')}
                  <span>Risultati reali su {card.label} (facoltativo)</span>
                </span>
                <input
                  type="text"
                  value={hints[card.platform] || ''}
                  onChange={(e) =>
                    setHints((prev) => ({ ...prev, [card.platform]: e.target.value }))
                  }
                  placeholder="Es. ultimo Reel 1200 views, 15 salvataggi"
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#060B15] border border-white/[0.10] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
                />
              </label>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
          <label className="inline-flex items-center gap-2 text-xs text-[#A3B4CD] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useLiveWebSearch}
              onChange={(e) => setUseLiveWebSearch(e.target.checked)}
              className="h-4 w-4 rounded border-white/25 bg-[#060B15] accent-[#59F6DB]"
            />
            <span>
              Cerca prima i trend sul web in tempo reale (usa più quota API)
            </span>
          </label>

          <button
            type="button"
            onClick={() => void runSquads('all')}
            disabled={busyAll || busyPlatform !== null}
            className="min-h-[46px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
          >
            {busyAll ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Flame className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {busyAll
                ? 'Le 4 squadre stanno preparando tutto...'
                : 'Attiva tutte e 4 le Squadre Virali'}
            </span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/35 px-4 py-3 text-xs text-[#FF8AA3] flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">{errorMsg}</p>
        </div>
      )}

      {/* Results */}
      {report ? (
        <div className="space-y-5">
          {/* Executive Push Priority Banner */}
          <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/40 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#59F6DB]">
                <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Dove spingere di più adesso (classifica reale delle 4 squadre)</span>
              </div>
              <span className="text-[11px] font-mono text-[#A3B4CD]">
                {new Date(report.generatedAtIso).toLocaleTimeString('it-IT', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            <p className="text-sm text-[#F1F6FF] leading-relaxed">{report.whereToPushHardestIt}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2 border-t border-white/[0.06]">
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#59F6DB]">
                  Strategia veloce
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">{report.executivePlanIt}</p>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#57EDC4]">
                  Come moltiplicare 1 idea su 4 social
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">{report.crossPostFlowIt}</p>
              </div>
            </div>

            {/* Filter Chips */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setSelectedFilter('all')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border ${
                  selectedFilter === 'all'
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                    : 'bg-[#060B15] border-white/[0.08] text-[#A3B4CD]'
                }`}
              >
                Tutti e 4 ({report.squads.length})
              </button>
              {report.squads.map((sq) => (
                <button
                  key={sq.platform}
                  type="button"
                  onClick={() => setSelectedFilter(sq.platform)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 ${
                    selectedFilter === sq.platform
                      ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                      : 'bg-[#060B15] border-white/[0.08] text-[#A3B4CD]'
                  }`}
                >
                  {renderPlatformIcon(sq.platform, 'h-3.5 w-3.5')}
                  <span>
                    #{sq.priorityRank} {sq.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Each Platform Squad Card */}
          {visibleSquads.map((sq) => (
            <section
              key={sq.platform}
              className={`rounded-xl bg-[#0E1728] border p-4 sm:p-5 space-y-4 ${
                sq.priorityRank === 1 ? 'border-[#59F6DB]/55' : 'border-white/[0.10]'
              }`}
            >
              {/* Squad Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-11 w-11 shrink-0 rounded-xl bg-[#060B15] border border-white/[0.12] flex items-center justify-center">
                    {renderPlatformIcon(sq.platform, 'h-5 w-5')}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${
                          sq.priorityRank === 1
                            ? 'bg-[#59F6DB]/20 border-[#59F6DB]/55 text-[#59F6DB]'
                            : 'bg-white/[0.06] border-white/[0.12] text-[#F1F6FF]'
                        }`}
                      >
                        #{sq.priorityRank} · {sq.pushBadgeIt}
                      </span>
                      <span className="text-xs font-mono text-[#A3B4CD]">
                        Spinta {sq.pushScore}/100 · {sq.weeklyCadenceIt}
                      </span>
                    </div>
                    <h4 className="text-base font-display font-semibold text-[#F1F6FF]">
                      Squadra {sq.label} <span className="text-xs font-mono text-[#59F6DB]">{sq.handle}</span>
                    </h4>
                    <p className="text-xs text-[#F1F6FF] leading-relaxed">{sq.strategySummaryIt}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyPlatform === sq.platform || busyAll}
                    onClick={() => void runSquads(sq.platform)}
                    className="min-h-[40px] px-3 rounded-lg bg-[#060B15] border border-white/[0.14] hover:border-[#59F6DB]/60 text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {busyPlatform === sq.platform ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                    )}
                    <span>Rigenera</span>
                  </button>
                  <a
                    href={sq.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3 rounded-lg bg-[#060B15] border border-white/[0.14] text-xs font-semibold text-[#A3B4CD] hover:text-white inline-flex items-center gap-1.5"
                  >
                    <span>Apri profilo</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Where to Push vs Avoid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-[#22C55E]/[0.06] border border-[#22C55E]/25 p-3 space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#57EDC4]">
                    Dove spingere forte qui
                  </div>
                  <p className="text-[#F1F6FF] leading-relaxed">{sq.whereToPushIt}</p>
                </div>
                <div className="rounded-lg bg-[#EF4444]/[0.06] border border-[#EF4444]/25 p-3 space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#FF8AA3]">
                    Cosa evitare per non bruciare il canale
                  </div>
                  <p className="text-[#F1F6FF] leading-relaxed">{sq.avoidIt}</p>
                </div>
              </div>

              {/* 4 Bots in this Squad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {sq.bots.map((bot) => {
                  const badge = getBotOpinionBadge(bot.opinion);
                  return (
                    <div
                      key={bot.id}
                      className="rounded-lg bg-[#060B15] border border-white/[0.06] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-[#F1F6FF]">{bot.nameIt}</span>
                          <span className="text-[10px] text-[#A3B4CD] ml-1.5">{bot.roleIt}</span>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold shrink-0 ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#A3B4CD] leading-relaxed">{bot.noteIt}</p>
                    </div>
                  );
                })}
              </div>

              {/* Ready-to-Post Content Pack */}
              <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#59F6DB]">
                    Contenuti pronti da pubblicare ({sq.contentPack.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {sq.platform === 'x' && (
                      <button
                        type="button"
                        onClick={onOpenXRepliesTab}
                        className="min-h-[36px] px-3 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/45 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5"
                      >
                        <XBrandIcon className="h-3.5 w-3.5" />
                        <span>Cerca post su X per replicare</span>
                      </button>
                    )}
                    {onOpenContentStudio && (
                      <button
                        type="button"
                        onClick={onOpenContentStudio}
                        className="min-h-[36px] px-3 rounded-lg bg-[#060B15] border border-[#59F6DB]/35 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Genera Video/PNG in Reel &amp; Post</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {sq.contentPack.map((piece) => {
                    const isPublished = publishedIds.includes(piece.id);
                    return (
                      <article
                        key={piece.id}
                        className={`rounded-xl bg-[#060B15] border p-4 space-y-3 flex flex-col ${
                          isPublished ? 'border-[#22C55E]/40 opacity-80' : 'border-white/[0.10]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.10] text-[#59F6DB]">
                              {piece.formatLabel}
                            </span>
                            <span className="text-[#57EDC4] font-bold">
                              Potenziale virale {piece.viralScore}/100
                            </span>
                          </div>
                          <h5 className="text-sm font-semibold text-[#F1F6FF]">{piece.title}</h5>
                          <p className="text-[11px] text-[#A3B4CD]">
                            Orario consigliato: <strong className="text-[#F1F6FF]">{piece.bestTimeIt}</strong> ·{' '}
                            {piece.whyItCanGoViralIt}
                          </p>
                        </div>

                        <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] p-3 space-y-1">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-[#59F6DB]">
                            Hook iniziale (ferma lo scroll)
                          </div>
                          <p className="text-xs font-semibold text-[#F1F6FF] leading-relaxed">
                            “{piece.hook}”
                          </p>
                        </div>

                        {piece.slidesOrBeats.length > 0 && (
                          <div className="space-y-1 text-xs">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#A3B4CD]">
                              Scaletta / Slide
                            </div>
                            <ul className="space-y-1 text-[#A3B4CD]">
                              {piece.slidesOrBeats.map((b, i) => (
                                <li key={i} className="leading-snug">
                                  {i + 1}. {b}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {piece.caption && (
                          <div className="space-y-1 text-xs">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#A3B4CD]">
                              Caption / Testo pronto
                            </div>
                            <p className="text-[#F1F6FF] leading-relaxed whitespace-pre-line">
                              {piece.caption}
                            </p>
                          </div>
                        )}

                        {piece.pinnedComment && (
                          <div className="text-[11px] text-[#A3B4CD]">
                            <strong className="text-[#59F6DB]">Commento fissato:</strong>{' '}
                            {piece.pinnedComment}
                          </div>
                        )}

                        {piece.hashtags.length > 0 && (
                          <div className="text-[11px] font-mono text-[#7DD3FC] break-words">
                            {piece.hashtags.join(' ')}
                          </div>
                        )}

                        <div className="text-[11px] inline-flex items-center gap-1.5 text-[#57EDC4]">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{piece.complianceNoteIt}</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 mt-auto border-t border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(piece.id, formatFullPieceForCopy(sq, piece))
                            }
                            className="min-h-[42px] px-3 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/45 text-xs font-semibold text-[#59F6DB] inline-flex items-center justify-center gap-1.5"
                          >
                            {copiedKey === piece.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#57EDC4]" aria-hidden="true" />
                                <span>Pacchetto copiato!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copia tutto</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => togglePublished(piece.id)}
                            className={`min-h-[42px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                              isPublished
                                ? 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#57EDC4]'
                                : 'bg-[#0E1728] border-white/[0.12] text-[#A3B4CD] hover:text-white'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isPublished ? 'Pubblicato ✓' : 'Segna pubblicato'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          ))}

          {report.citations.length > 0 && (
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#A3B4CD]">
                Fonti web controllate dai bot
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {report.citations.map((c) => (
                  <a
                    key={c.url}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#7DD3FC] hover:text-white underline underline-offset-4 break-all"
                  >
                    <span>{c.title || c.url.replace(/^https?:\/\//i, '').slice(0, 48)}</span>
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
            Pronti a spingere sui 4 social
          </p>
          <p className="text-xs text-[#A3B4CD] max-w-lg mx-auto leading-relaxed">
            Scegli un tema qui sopra e premi <strong className="text-[#59F6DB]">Attiva tutte e 4 le Squadre Virali</strong>: ogni squadra ti dirà dove spingere di più e ti preparerà Reel, Caroselli, Shorts e Post/Thread già controllati secondo le regole.
          </p>
        </div>
      )}
    </div>
  );
};
