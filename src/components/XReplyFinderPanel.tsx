import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { XBrandIcon } from './SocialBrandIcons';
import {
  buildXSearchUrls,
  evaluateXReplyCompliance,
  mergeBotVerdict,
  sanitizeXUrl,
  X_TOPIC_PRESETS,
  type XBotReviewEntry,
  type XOpportunityKind,
  type XReplyComplianceResult,
  type XReplyLanguage,
  type XReplyTone,
  type XReplyVerdict,
  type XSearchMode,
} from '../utils/xReplyCompliance';

interface GroundedCitation {
  url: string;
  title?: string;
}

interface XReplyOpportunity {
  id: string;
  kind: XOpportunityKind;
  handle: string;
  title: string;
  url: string;
  summaryIt: string;
  relevanceScore: number;
  suggestedReply: string;
  saferRewrite: string;
  verdict: XReplyVerdict;
  botReviews: XBotReviewEntry[];
  compliance: XReplyComplianceResult;
}

interface XSmartQueryItem {
  id: string;
  labelIt: string;
  query: string;
  whyItWorksIt: string;
  livePostsUrl: string;
  topPostsUrl: string;
  pagesUrl: string;
}

interface XReadyReplyTemplate {
  id: string;
  toneLabelIt: string;
  useWhenIt: string;
  reply: string;
  saferRewrite: string;
  verdict: XReplyVerdict;
  botReviews: XBotReviewEntry[];
  compliance: XReplyComplianceResult;
}

interface XSearchResult {
  searchedAtIso: string;
  query: string;
  language: XReplyLanguage;
  mode: XSearchMode;
  tone: XReplyTone;
  modeUsed?: 'smart_kit' | 'live_google_search' | 'fallback_from_429';
  directSearchUrls: {
    livePostsUrl: string;
    topPostsUrl: string;
    pagesUrl: string;
    effectiveQuery: string;
  };
  searchNoteIt: string;
  opportunities: XReplyOpportunity[];
  smartQueries?: XSmartQueryItem[];
  readyTemplates?: XReadyReplyTemplate[];
  allCitations: GroundedCitation[];
}

interface XAnalyzeResult {
  analyzedAtIso: string;
  postUrl: string | null;
  authorHandle: string;
  draftReply: string;
  saferRewrite: string;
  verdict: XReplyVerdict;
  summaryIt: string;
  botReviews: XBotReviewEntry[];
  compliance: XReplyComplianceResult;
}

interface RepliedHistoryItem {
  url: string;
  handle: string;
  replyPreview: string;
  repliedAtIso: string;
}

const STORAGE_LAST_SEARCH = 'apm_x_reply_last_search_v1';
const STORAGE_HISTORY = 'apm_x_reply_history_v1';

function getVerdictStyle(verdict: XReplyVerdict): {
  label: string;
  cls: string;
  icon: React.ReactNode;
} {
  if (verdict === 'APPROVATO') {
    return {
      label: 'APPROVATO · SICURO',
      cls: 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#57EDC4]',
      icon: <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    };
  }
  if (verdict === 'BLOCCATO') {
    return {
      label: 'BLOCCATO · VETO BOT',
      cls: 'bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FF8AA3]',
      icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    };
  }
  return {
    label: 'CAUTELA · CONTROLLA',
    cls: 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FCD34D]',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  };
}

function getOpinionBadge(opinion: XBotReviewEntry['opinion']): {
  label: string;
  cls: string;
} {
  if (opinion === 'FAVORABLE') {
    return { label: 'OK', cls: 'text-[#57EDC4] bg-[#22C55E]/15 border-[#22C55E]/30' };
  }
  if (opinion === 'VETO') {
    return { label: 'VETO', cls: 'text-[#FF8AA3] bg-[#EF4444]/15 border-[#EF4444]/35' };
  }
  return { label: 'ATTENZIONE', cls: 'text-[#FCD34D] bg-[#F59E0B]/15 border-[#F59E0B]/30' };
}

interface XReplyFinderPanelProps {
  authUser: User | null;
}

export const XReplyFinderPanel: React.FC<XReplyFinderPanelProps> = ({ authUser }) => {
  const [query, setQuery] = useState('XAUUSD gold trading risk management');
  const [mode, setMode] = useState<XSearchMode>('both');
  const [language, setLanguage] = useState<XReplyLanguage>('en');
  const [tone, setTone] = useState<XReplyTone>('educativo');
  const [useLiveWebSearch, setUseLiveWebSearch] = useState(false);

  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResult, setSearchResult] = useState<XSearchResult | null>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_LAST_SEARCH);
      return saved ? (JSON.parse(saved) as XSearchResult) : null;
    } catch {
      return null;
    }
  });

  // Editable draft replies per opportunity id
  const [draftsById, setDraftsById] = useState<Record<string, string>>({});
  const [recheckingId, setRecheckingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Manual analyzer state
  const [manualUrl, setManualUrl] = useState('');
  const [manualPostText, setManualPostText] = useState('');
  const [manualDraft, setManualDraft] = useState('');
  const [manualBusy, setManualBusy] = useState(false);
  const [manualError, setManualError] = useState('');
  const [manualResult, setManualResult] = useState<XAnalyzeResult | null>(null);

  // Replied history (to avoid double replies / spam)
  const [history, setHistory] = useState<RepliedHistoryItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_HISTORY);
      const parsed = saved ? (JSON.parse(saved) as RepliedHistoryItem[]) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 25) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history.slice(0, 25)));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  useEffect(() => {
    if (!searchResult) return;
    setDraftsById((prev) => {
      const next = { ...prev };
      for (const opp of searchResult.opportunities) {
        if (next[opp.id] === undefined) {
          next[opp.id] = opp.suggestedReply;
        }
      }
      return next;
    });
  }, [searchResult]);

  const directUrls = useMemo(
    () => buildXSearchUrls(query, language),
    [query, language]
  );

  const manualLiveCompliance = useMemo(
    () => (manualDraft.trim() ? evaluateXReplyCompliance(manualDraft) : null),
    [manualDraft]
  );

  const repliedUrlSet = useMemo(
    () => new Set(history.map((h) => h.url)),
    [history]
  );

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const markAsReplied = (url: string, handle: string, replyText: string) => {
    const safeUrl = sanitizeXUrl(url) || url;
    if (!safeUrl) return;
    setHistory((prev) => {
      if (prev.some((h) => h.url === safeUrl)) return prev;
      return [
        {
          url: safeUrl,
          handle,
          replyPreview: replyText.trim().slice(0, 140),
          repliedAtIso: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, 25);
    });
  };

  const removeHistoryItem = (url: string) => {
    setHistory((prev) => prev.filter((h) => h.url !== url));
  };

  const handleSearchOnX = async () => {
    setSearchError('');
    if (!authUser) {
      setSearchError('Accedi con il tuo account Google Owner per avviare la ricerca su X.');
      return;
    }
    if (!query.trim()) {
      setSearchError('Scrivi un argomento o scegli un pulsante rapido qui sopra.');
      return;
    }

    setSearching(true);
    try {
      const idToken = await authUser.getIdToken();
      const resp = await fetch('/api/social-monitor/x-search-replies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          query: query.trim(),
          mode,
          language,
          tone,
          useLiveWebSearch,
        }),
      });
      const json = (await resp.json()) as {
        success?: boolean;
        result?: XSearchResult;
        error?: string;
      };
      if (!resp.ok || !json.result) {
        throw new Error(json.error || `Errore HTTP ${resp.status}`);
      }
      setSearchResult(json.result);
      const nextDrafts: Record<string, string> = {};
      for (const opp of json.result.opportunities) {
        nextDrafts[opp.id] = opp.suggestedReply;
      }
      for (const tpl of json.result.readyTemplates ?? []) {
        nextDrafts[tpl.id] = tpl.reply;
      }
      setDraftsById(nextDrafts);
      try {
        window.localStorage.setItem(STORAGE_LAST_SEARCH, JSON.stringify(json.result));
      } catch {
        // Ignore quota errors
      }
    } catch (err) {
      setSearchError(
        err instanceof Error
          ? err.message
          : 'Impossibile cercare su X in questo momento.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleRecheckOpportunity = async (opp: XReplyOpportunity) => {
    if (!authUser) {
      setSearchError('Accedi con il tuo account Google Owner per far ricontrollare ai Bot.');
      return;
    }
    const currentDraft = draftsById[opp.id] ?? opp.suggestedReply;
    setRecheckingId(opp.id);
    setSearchError('');
    try {
      const idToken = await authUser.getIdToken();
      const resp = await fetch('/api/social-monitor/x-analyze-reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          postUrl: opp.url,
          authorHandle: opp.handle,
          postText: `${opp.title} — ${opp.summaryIt}`,
          draftReply: currentDraft,
          language,
          tone,
        }),
      });
      const json = (await resp.json()) as {
        success?: boolean;
        result?: XAnalyzeResult;
        error?: string;
      };
      if (!resp.ok || !json.result) {
        throw new Error(json.error || `Errore HTTP ${resp.status}`);
      }
      const checked = json.result;
      setSearchResult((prev) => {
        if (!prev) return prev;
        const updated: XSearchResult = {
          ...prev,
          opportunities: prev.opportunities.map((item) =>
            item.id === opp.id
              ? {
                  ...item,
                  suggestedReply: checked.draftReply,
                  saferRewrite: checked.saferRewrite,
                  verdict: checked.verdict,
                  botReviews: checked.botReviews,
                  compliance: checked.compliance,
                }
              : item
          ),
        };
        try {
          window.localStorage.setItem(STORAGE_LAST_SEARCH, JSON.stringify(updated));
        } catch {
          // Ignore quota errors
        }
        return updated;
      });
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Errore durante la rianalisi dei Bot.'
      );
    } finally {
      setRecheckingId(null);
    }
  };

  const handleManualAnalyze = async () => {
    setManualError('');
    if (!authUser) {
      setManualError('Accedi con il tuo account Google Owner per far analizzare il post dai Bot.');
      return;
    }
    if (!manualPostText.trim() && !manualDraft.trim()) {
      setManualError('Incolla almeno il testo del post di X oppure la tua bozza di risposta.');
      return;
    }
    if (manualUrl.trim() && !sanitizeXUrl(manualUrl.trim())) {
      setManualError('Il link inserito non sembra un indirizzo valido di x.com o twitter.com.');
      return;
    }

    setManualBusy(true);
    try {
      const idToken = await authUser.getIdToken();
      const resp = await fetch('/api/social-monitor/x-analyze-reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          postUrl: manualUrl.trim() || undefined,
          postText: manualPostText.trim(),
          draftReply: manualDraft.trim(),
          language,
          tone,
        }),
      });
      const json = (await resp.json()) as {
        success?: boolean;
        result?: XAnalyzeResult;
        error?: string;
      };
      if (!resp.ok || !json.result) {
        throw new Error(json.error || `Errore HTTP ${resp.status}`);
      }
      setManualResult(json.result);
      if (!manualDraft.trim() && json.result.draftReply) {
        setManualDraft(json.result.draftReply);
      }
    } catch (err) {
      setManualError(
        err instanceof Error ? err.message : 'Impossibile completare il controllo dei Bot.'
      );
    } finally {
      setManualBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/30 p-4 sm:p-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
          <XBrandIcon className="h-3.5 w-3.5 text-[#F1F6FF]" />
          <span>X · Trova Post, Pagine &amp; Repliche Sicure</span>
        </div>
        <h3 className="text-lg font-display font-semibold text-[#F1F6FF]">
          Cerca su X e fai controllare ogni risposta ai Bot prima di postare
        </h3>
        <p className="text-xs text-[#A3B4CD] leading-relaxed max-w-3xl">
          I 4 bot (Trend, Community, Compliance [VETO], Coordinatore) cercano pagine e post pubblici reali su X, scrivono una bozza educativa e la controllano secondo le regole prima che tu la copi. Nessun invio automatico o spam: sei sempre tu a confermare su X.
        </p>
      </div>

      {/* Search Controls */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 sm:p-5 space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="x-search-query"
            className="block text-xs font-semibold text-[#F1F6FF]"
          >
            Cosa vuoi far cercare su X?
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search
                className="h-4 w-4 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="x-search-query"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSearchOnX();
                }}
                placeholder="Es. XAUUSD risk management, EURUSD stop loss..."
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#060B15] border border-white/[0.12] text-sm text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleSearchOnX()}
              disabled={searching}
              className="min-h-[44px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{searching ? 'Ricerca su X e analisi Bot...' : 'Cerca su X & Analizza'}</span>
            </button>
          </div>
          <p className="text-[11px] text-[#A3B4CD]">
            Scrivi un argomento (es. Oro, Gestione Rischio, CPI) oppure il nome di una pagina trading.
          </p>
        </div>

        {/* Preset Topic Buttons */}
        <div className="flex flex-wrap gap-2">
          {X_TOPIC_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setQuery(preset.query)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                query.trim().toLowerCase() === preset.query.toLowerCase()
                  ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                  : 'bg-[#060B15] border-white/[0.08] text-[#A3B4CD] hover:text-white hover:border-white/25'
              }`}
            >
              {preset.labelIt}
            </button>
          ))}
        </div>

        {/* Options Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.06]">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[#A3B4CD]">Cosa trovare</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as XSearchMode)}
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            >
              <option value="both">Post e Pagine (consigliato)</option>
              <option value="posts">Solo Post / Discussioni</option>
              <option value="pages">Solo Pagine / Profili</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[#A3B4CD]">Lingua della risposta</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as XReplyLanguage)}
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            >
              <option value="en">Inglese (EN · pubblico globale)</option>
              <option value="it">Italiano (IT)</option>
              <option value="es">Spagnolo (ES)</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[#A3B4CD]">Stile della replica</span>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as XReplyTone)}
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            >
              <option value="educativo">Educativo e utile</option>
              <option value="domanda">Domanda intelligente</option>
              <option value="dato_tecnico">Nota tecnica / rischio</option>
            </select>
          </label>
        </div>

        {/* Live Search Opt-in Toggle */}
        <div className="pt-2 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="text-[#A3B4CD] leading-relaxed">
            <strong className="text-[#F1F6FF]">
              {useLiveWebSearch
                ? 'Modalità Ricerca Google Live attiva'
                : 'Modalità Affidabile attiva (consigliata)'}
            </strong>
            <span className="text-[#A3B4CD] ml-1.5">
              {useLiveWebSearch
                ? 'Tenta prima Google Search sui post indicizzati; se raggiunge il limite 429 passa da sola al Kit diretto su X.'
                : 'Prepara subito ricerche mirate live su X e 3 bozze controllate dai 4 Bot, senza errori di quota 429.'}
            </span>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#F1F6FF] cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={useLiveWebSearch}
              onChange={(e) => setUseLiveWebSearch(e.target.checked)}
              className="h-4 w-4 rounded border-white/25 bg-[#060B15] accent-[#59F6DB]"
            />
            <span>Prova anche Google Search live</span>
          </label>
        </div>

        {/* Direct Live X Search Links */}
        <div className="pt-3 border-t border-white/[0.06] space-y-2">
          <p className="text-[11px] text-[#A3B4CD]">
            Apri la ricerca diretta in tempo reale su X (utile per i post appena usciti negli ultimi minuti):
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <a
              href={directUrls.livePostsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] hover:border-[#59F6DB]/50 text-xs font-medium text-[#F1F6FF] inline-flex items-center justify-center gap-1.5"
            >
              <XBrandIcon className="h-3.5 w-3.5" />
              <span>Post recenti su X</span>
              <ExternalLink className="h-3 w-3 text-[#A3B4CD]" aria-hidden="true" />
            </a>
            <a
              href={directUrls.topPostsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] hover:border-[#59F6DB]/50 text-xs font-medium text-[#F1F6FF] inline-flex items-center justify-center gap-1.5"
            >
              <XBrandIcon className="h-3.5 w-3.5" />
              <span>Top discussioni su X</span>
              <ExternalLink className="h-3 w-3 text-[#A3B4CD]" aria-hidden="true" />
            </a>
            <a
              href={directUrls.pagesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] hover:border-[#59F6DB]/50 text-xs font-medium text-[#F1F6FF] inline-flex items-center justify-center gap-1.5"
            >
              <XBrandIcon className="h-3.5 w-3.5" />
              <span>Pagine / Profili su X</span>
              <ExternalLink className="h-3 w-3 text-[#A3B4CD]" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {searchError && (
        <div className="rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/35 px-4 py-3 text-xs text-[#FF8AA3] flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">{searchError}</p>
        </div>
      )}

      {/* Search Results */}
      {searchResult && (
        <div className="space-y-4">
          <div
            className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              searchResult.modeUsed === 'fallback_from_429'
                ? 'bg-[#F59E0B]/10 border-[#F59E0B]/35'
                : 'bg-[#080E1B] border-white/[0.08]'
            }`}
          >
            <div className="space-y-1 min-w-0">
              <div
                className={`text-[11px] font-mono uppercase tracking-wider ${
                  searchResult.modeUsed === 'fallback_from_429'
                    ? 'text-[#FCD34D]'
                    : 'text-[#59F6DB]'
                }`}
              >
                {searchResult.modeUsed === 'live_google_search'
                  ? `Esito ricerca Google live · ${searchResult.opportunities.length} risultati X verificati`
                  : searchResult.modeUsed === 'fallback_from_429'
                    ? 'Modalità Affidabile attiva (Google Search quota 429)'
                    : `Kit Ricerca Live X pronto · ${(searchResult.smartQueries ?? []).length} ricerche · ${(searchResult.readyTemplates ?? []).length} bozze`}
              </div>
              <p className="text-xs text-[#F1F6FF] leading-relaxed">{searchResult.searchNoteIt}</p>
            </div>
            <span className="text-[11px] font-mono text-[#A3B4CD] shrink-0">
              {new Date(searchResult.searchedAtIso).toLocaleTimeString('it-IT', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>

          {/* Smart Live X Search Queries (Default Reliable Mode) */}
          {(searchResult.smartQueries ?? []).length > 0 && (
            <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/25 p-4 sm:p-5 space-y-3">
              <div className="space-y-0.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#59F6DB]">
                  1. Apri queste ricerche mirate su X (post reali di oggi)
                </div>
                <p className="text-xs text-[#A3B4CD]">
                  Ogni pulsante apre X già filtrato sull’argomento. Trova un post recente e rispondi con le bozze controllate qui sotto (oppure incollalo nel box in basso).
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(searchResult.smartQueries ?? []).map((sq) => (
                  <div
                    key={sq.id}
                    className="rounded-lg bg-[#060B15] border border-white/[0.08] p-3.5 space-y-2.5"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#F1F6FF]">{sq.labelIt}</div>
                      <div className="text-[11px] font-mono text-[#59F6DB] break-words">
                        “{sq.query}”
                      </div>
                      <p className="text-[11px] text-[#A3B4CD] leading-snug">{sq.whyItWorksIt}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={sq.livePostsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-3 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/40 text-[11px] font-semibold text-[#59F6DB] inline-flex items-center gap-1"
                      >
                        <span>Post recenti</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      <a
                        href={sq.topPostsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-3 rounded-lg bg-[#0E1728] border border-white/[0.12] text-[11px] font-medium text-[#F1F6FF] inline-flex items-center gap-1"
                      >
                        <span>Top</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      <a
                        href={sq.pagesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-3 rounded-lg bg-[#0E1728] border border-white/[0.12] text-[11px] font-medium text-[#F1F6FF] inline-flex items-center gap-1"
                      >
                        <span>Pagine</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Ready-to-Use Bot-Reviewed Reply Templates */}
          {(searchResult.readyTemplates ?? []).length > 0 && (
            <div className="space-y-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#59F6DB] px-1">
                2. Bozze di risposta pronte (già controllate dai 4 Bot)
              </div>
              {(searchResult.readyTemplates ?? []).map((tpl) => {
                const currentDraft = draftsById[tpl.id] ?? tpl.reply;
                const liveCheck = evaluateXReplyCompliance(currentDraft);
                const effectiveVerdict = mergeBotVerdict(liveCheck.verdict, tpl.verdict);
                const verdictUi = getVerdictStyle(effectiveVerdict);
                return (
                  <article
                    key={tpl.id}
                    className="rounded-xl bg-[#0E1728] border border-white/[0.10] p-4 sm:p-5 space-y-3.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-sm font-semibold text-[#F1F6FF]">{tpl.toneLabelIt}</h4>
                        <p className="text-xs text-[#A3B4CD] leading-snug">{tpl.useWhenIt}</p>
                      </div>
                      <span
                        className={`self-start shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold inline-flex items-center gap-1.5 ${verdictUi.cls}`}
                      >
                        {verdictUi.icon}
                        <span>{verdictUi.label}</span>
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor={`tpl-draft-${tpl.id}`}
                          className="font-semibold text-[#A3B4CD]"
                        >
                          Testo modificabile prima di copiare
                        </label>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            liveCheck.charCount > liveCheck.maxChars
                              ? 'text-[#FF8AA3] font-bold'
                              : 'text-[#A3B4CD]'
                          }`}
                        >
                          {liveCheck.charCount}/{liveCheck.maxChars}
                        </span>
                      </div>
                      <textarea
                        id={`tpl-draft-${tpl.id}`}
                        rows={3}
                        value={currentDraft}
                        onChange={(e) =>
                          setDraftsById((prev) => ({ ...prev, [tpl.id]: e.target.value }))
                        }
                        className="w-full p-3 rounded-xl bg-[#060B15] border border-white/[0.12] text-sm text-[#F1F6FF] leading-relaxed outline-none focus:border-[#59F6DB]"
                      />
                      {liveCheck.violations.length > 0 && (
                        <div className="rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/35 px-3 py-2 text-xs text-[#FF8AA3] space-y-0.5">
                          {liveCheck.violations.map((v, i) => (
                            <p key={i}>⛔ {v}</p>
                          ))}
                        </div>
                      )}
                      {liveCheck.violations.length === 0 && liveCheck.warnings.length > 0 && (
                        <div className="rounded-lg bg-[#F59E0B]/12 border border-[#F59E0B]/35 px-3 py-2 text-xs text-[#FCD34D] space-y-0.5">
                          {liveCheck.warnings.map((w, i) => (
                            <p key={i}>⚠️ {w}</p>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {tpl.botReviews.map((bot) => {
                        const badge = getOpinionBadge(bot.opinion);
                        return (
                          <div
                            key={bot.botRole}
                            className="rounded-lg bg-[#060B15] border border-white/[0.06] p-2.5 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#F1F6FF] truncate">
                                {bot.botName}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold shrink-0 ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#A3B4CD] leading-snug">{bot.noteIt}</p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={!liveCheck.ok}
                        onClick={() => void copyText(tpl.id, currentDraft)}
                        className="min-h-[42px] px-4 rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/45 hover:bg-[#59F6DB]/25 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {copiedKey === tpl.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#57EDC4]" aria-hidden="true" />
                            <span>Copiata!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copia risposta</span>
                          </>
                        )}
                      </button>
                      {tpl.saferRewrite && tpl.saferRewrite.trim() !== currentDraft.trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftsById((prev) => ({ ...prev, [tpl.id]: tpl.saferRewrite }))
                          }
                          className="min-h-[42px] px-4 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/35 text-xs font-semibold text-[#57EDC4]"
                        >
                          Usa versione più sicura
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {searchResult.opportunities.map((opp) => {
            const currentDraft = draftsById[opp.id] ?? opp.suggestedReply;
            const liveCheck = evaluateXReplyCompliance(currentDraft);
            const effectiveVerdict = mergeBotVerdict(liveCheck.verdict, opp.verdict);
            const verdictUi = getVerdictStyle(effectiveVerdict);
            const alreadyReplied = repliedUrlSet.has(opp.url);
            const isBlockedCopy = !liveCheck.ok;

            return (
              <article
                key={opp.id}
                className={`rounded-xl bg-[#0E1728] border p-4 sm:p-5 space-y-4 ${
                  alreadyReplied
                    ? 'border-[#22C55E]/35 opacity-80'
                    : effectiveVerdict === 'BLOCCATO'
                      ? 'border-[#EF4444]/40'
                      : 'border-white/[0.10]'
                }`}
              >
                {/* Opportunity Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.10] font-mono text-[#F1F6FF]">
                        {opp.kind === 'post' ? 'POST / THREAD' : 'PAGINA / PROFILO'}
                      </span>
                      <span className="font-mono font-bold text-[#59F6DB]">{opp.handle}</span>
                      <span className="text-[#A3B4CD] font-mono">
                        Attinenza {opp.relevanceScore}/100
                      </span>
                      {alreadyReplied && (
                        <span className="px-2 py-0.5 rounded bg-[#22C55E]/15 border border-[#22C55E]/35 text-[#57EDC4] font-semibold">
                          GIÀ RISPOSTO
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-[#F1F6FF] break-words">
                      {opp.title}
                    </h4>
                    <p className="text-xs text-[#A3B4CD] leading-relaxed">{opp.summaryIt}</p>
                  </div>

                  <span
                    className={`self-start shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold inline-flex items-center gap-1.5 ${verdictUi.cls}`}
                  >
                    {verdictUi.icon}
                    <span>{verdictUi.label}</span>
                  </span>
                </div>

                {/* Editable Reply Box */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={`draft-${opp.id}`}
                      className="font-semibold text-[#F1F6FF]"
                    >
                      Bozza risposta (puoi modificarla qui)
                    </label>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        liveCheck.charCount > liveCheck.maxChars
                          ? 'text-[#FF8AA3] font-bold'
                          : 'text-[#A3B4CD]'
                      }`}
                    >
                      {liveCheck.charCount}/{liveCheck.maxChars}
                    </span>
                  </div>
                  <textarea
                    id={`draft-${opp.id}`}
                    rows={3}
                    value={currentDraft}
                    onChange={(e) =>
                      setDraftsById((prev) => ({ ...prev, [opp.id]: e.target.value }))
                    }
                    className="w-full p-3 rounded-xl bg-[#060B15] border border-white/[0.12] text-sm text-[#F1F6FF] leading-relaxed outline-none focus:border-[#59F6DB]"
                  />

                  {liveCheck.violations.length > 0 && (
                    <div className="rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/35 px-3 py-2 text-xs text-[#FF8AA3] space-y-0.5">
                      {liveCheck.violations.map((v, i) => (
                        <p key={i}>⛔ {v}</p>
                      ))}
                    </div>
                  )}
                  {liveCheck.violations.length === 0 && liveCheck.warnings.length > 0 && (
                    <div className="rounded-lg bg-[#F59E0B]/12 border border-[#F59E0B]/35 px-3 py-2 text-xs text-[#FCD34D] space-y-0.5">
                      {liveCheck.warnings.map((w, i) => (
                        <p key={i}>⚠️ {w}</p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Safer Alternative */}
                {opp.saferRewrite && opp.saferRewrite.trim() !== currentDraft.trim() && (
                  <div className="rounded-lg bg-[#060B15] border border-[#22C55E]/25 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#57EDC4]">
                        Alternativa ancora più sicura
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftsById((prev) => ({ ...prev, [opp.id]: opp.saferRewrite }))
                        }
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/35 text-xs font-semibold text-[#57EDC4] hover:bg-[#22C55E]/25"
                      >
                        Usa questa versione
                      </button>
                    </div>
                    <p className="text-xs text-[#F1F6FF] leading-relaxed">{opp.saferRewrite}</p>
                  </div>
                )}

                {/* 4-Bot Review Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.06]">
                  {opp.botReviews.map((bot) => {
                    const badge = getOpinionBadge(bot.opinion);
                    return (
                      <div
                        key={bot.botRole}
                        className="rounded-lg bg-[#060B15] border border-white/[0.06] p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#F1F6FF] truncate">
                            {bot.botName}
                          </span>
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

                {/* Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleRecheckOpportunity(opp)}
                    disabled={recheckingId === opp.id}
                    className="min-h-[44px] px-3 rounded-xl bg-[#060B15] border border-white/[0.14] hover:border-[#59F6DB]/60 text-xs font-semibold text-[#F1F6FF] inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {recheckingId === opp.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                    )}
                    <span>Rianalizza coi Bot</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBlockedCopy}
                    onClick={() => void copyText(opp.id, currentDraft)}
                    title={
                      isBlockedCopy
                        ? 'Correggi gli avvisi bloccanti prima di copiare'
                        : 'Copia la risposta approvata'
                    }
                    className="min-h-[44px] px-3 rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/45 hover:bg-[#59F6DB]/25 text-xs font-semibold text-[#59F6DB] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {copiedKey === opp.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#57EDC4]" aria-hidden="true" />
                        <span>Copiata!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copia risposta</span>
                      </>
                    )}
                  </button>

                  <a
                    href={opp.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3 rounded-xl bg-[#060B15] border border-white/[0.14] hover:border-white/40 text-xs font-semibold text-[#F1F6FF] inline-flex items-center justify-center gap-1.5"
                  >
                    <XBrandIcon className="h-3.5 w-3.5" />
                    <span>Apri su X</span>
                    <ExternalLink className="h-3 w-3 text-[#A3B4CD]" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      alreadyReplied
                        ? removeHistoryItem(opp.url)
                        : markAsReplied(opp.url, opp.handle, currentDraft)
                    }
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                      alreadyReplied
                        ? 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#57EDC4]'
                        : 'bg-[#060B15] border-white/[0.12] text-[#A3B4CD] hover:text-white'
                    }`}
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{alreadyReplied ? 'Risposto ✓' : 'Segna risposto'}</span>
                  </button>
                </div>
              </article>
            );
          })}

          {searchResult.allCitations.length > 0 && (
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#A3B4CD]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
                <span>Fonti reali trovate da Google Search</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {searchResult.allCitations.map((cit) => (
                  <a
                    key={cit.url}
                    href={cit.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#7DD3FC] hover:text-white underline underline-offset-4 break-all"
                  >
                    <span>{cit.title || cit.url.replace(/^https?:\/\//i, '').slice(0, 50)}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manual Paste & Pre-Post Bot Check */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.10] p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
            Controllo rapido prima di postare
          </div>
          <h4 className="text-base font-display font-semibold text-[#F1F6FF]">
            Hai già trovato un post su X? Incollalo qui e fallo controllare ai Bot
          </h4>
          <p className="text-xs text-[#A3B4CD] leading-relaxed">
            Perfetto per i post appena pubblicati su X: incolla il testo (e se vuoi il link). Se lasci vuota la tua risposta, la scrivono i bot restando nelle regole.
          </p>
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="manual-x-url" className="block text-xs font-semibold text-[#A3B4CD]">
              Link del post o della pagina su X (facoltativo)
            </label>
            <input
              id="manual-x-url"
              type="url"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="https://x.com/nomepagina/status/..."
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs text-[#F1F6FF] font-mono outline-none focus:border-[#59F6DB]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="manual-x-post" className="block text-xs font-semibold text-[#A3B4CD]">
              Testo del post che hai trovato su X
            </label>
            <textarea
              id="manual-x-post"
              rows={3}
              value={manualPostText}
              onChange={(e) => setManualPostText(e.target.value)}
              placeholder="Copia e incolla qui il tweet a cui vuoi rispondere..."
              className="w-full p-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-sm text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="manual-x-draft" className="font-semibold text-[#A3B4CD]">
                La tua bozza di risposta (facoltativa — se vuota la creano i Bot)
              </label>
              {manualLiveCompliance && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    manualLiveCompliance.charCount > 280 ? 'text-[#FF8AA3] font-bold' : 'text-[#A3B4CD]'
                  }`}
                >
                  {manualLiveCompliance.charCount}/280
                </span>
              )}
            </div>
            <textarea
              id="manual-x-draft"
              rows={3}
              value={manualDraft}
              onChange={(e) => setManualDraft(e.target.value)}
              placeholder="Scrivi cosa vorresti rispondere oppure lascia vuoto..."
              className="w-full p-3 rounded-lg bg-[#060B15] border border-white/[0.12] text-sm text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            />
            {manualLiveCompliance && manualLiveCompliance.violations.length > 0 && (
              <div className="rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/35 px-3 py-2 text-xs text-[#FF8AA3] space-y-0.5">
                {manualLiveCompliance.violations.map((v, i) => (
                  <p key={i}>⛔ {v}</p>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleManualAnalyze()}
            disabled={manualBusy}
            className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {manualBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{manualBusy ? 'Controllo dei 4 Bot...' : 'Fai analizzare ai Bot'}</span>
          </button>
        </div>

        {manualError && (
          <div className="rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/35 px-3 py-2.5 text-xs text-[#FF8AA3]">
            {manualError}
          </div>
        )}

        {manualResult && (
          <div className="rounded-xl bg-[#060B15] border border-[#59F6DB]/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#F1F6FF]">
                Verdetto dei Bot per <span className="font-mono text-[#59F6DB]">{manualResult.authorHandle}</span>
              </div>
              {(() => {
                const ui = getVerdictStyle(manualResult.verdict);
                return (
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold inline-flex items-center gap-1.5 ${ui.cls}`}
                  >
                    {ui.icon}
                    <span>{ui.label}</span>
                  </span>
                );
              })()}
            </div>

            <p className="text-xs text-[#F1F6FF] leading-relaxed">{manualResult.summaryIt}</p>

            {/* Draft & Safer version */}
            <div className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-3 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#A3B4CD]">
                Testo analizzato ({manualResult.compliance.charCount}/280 caratteri)
              </div>
              <p className="text-sm text-[#F1F6FF] leading-relaxed">{manualResult.draftReply}</p>
            </div>

            {manualResult.saferRewrite && (
              <div className="rounded-lg bg-[#0E1728] border border-[#22C55E]/30 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#57EDC4]">
                    Versione sicura consigliata dai Bot
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText('manual_safe', manualResult.saferRewrite)}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/35 text-xs font-semibold text-[#57EDC4] inline-flex items-center gap-1"
                  >
                    {copiedKey === 'manual_safe' ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copiata!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copia sicura</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm text-[#F1F6FF] leading-relaxed">{manualResult.saferRewrite}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {manualResult.botReviews.map((bot) => {
                const badge = getOpinionBadge(bot.opinion);
                return (
                  <div
                    key={bot.botRole}
                    className="rounded-lg bg-[#0E1728] border border-white/[0.06] p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#F1F6FF] truncate">
                        {bot.botName}
                      </span>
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

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={!manualResult.compliance.ok}
                onClick={() => void copyText('manual_draft', manualResult.draftReply)}
                className="min-h-[42px] px-4 rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/45 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {copiedKey === 'manual_draft' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#57EDC4]" aria-hidden="true" />
                    <span>Copiata!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copia testo analizzato</span>
                  </>
                )}
              </button>
              {manualResult.postUrl && (
                <a
                  href={manualResult.postUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl bg-[#0E1728] border border-white/[0.14] text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5"
                >
                  <XBrandIcon className="h-3.5 w-3.5" />
                  <span>Apri post su X</span>
                  <ExternalLink className="h-3 w-3 text-[#A3B4CD]" aria-hidden="true" />
                </a>
              )}
              {manualResult.postUrl && (
                <button
                  type="button"
                  onClick={() =>
                    markAsReplied(
                      manualResult.postUrl!,
                      manualResult.authorHandle,
                      manualResult.compliance.ok ? manualResult.draftReply : manualResult.saferRewrite
                    )
                  }
                  className="min-h-[42px] px-4 rounded-xl bg-[#0E1728] border border-white/[0.14] text-xs font-semibold text-[#A3B4CD] hover:text-white inline-flex items-center gap-1.5"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Segna già risposto</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Kid-Proof Rules Reminder */}
      <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#59F6DB]">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Le 4 regole semplici dei Bot per X</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#A3B4CD]">
          <p>• Zero promesse di guadagno, segnali o “scrivimi in DM”.</p>
          <p>• Massimo 280 caratteri, tono umano e utile, max 2 hashtag.</p>
          <p>• Se nomini PU Prime: solo LLC St. Vincent (271 LLC 2020), non EU/CONSOB, alto rischio CFD.</p>
          <p>• I bot controllano e propongono, ma sei sempre TU a pubblicare su X (zero spam).</p>
        </div>
      </div>

      {/* History of already-replied posts */}
      {history.length > 0 && (
        <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#A3B4CD]">
              Storico repliche fatte ({history.length}) — evita risposte doppie
            </h4>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="text-[11px] text-[#A3B4CD] hover:text-[#FF8AA3] underline underline-offset-4"
            >
              Svuota storico
            </button>
          </div>
          <div className="divide-y divide-white/[0.06] rounded-lg bg-[#060B15] border border-white/[0.06]">
            {history.map((item) => (
              <div
                key={item.url}
                className="p-3 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-[#59F6DB]">{item.handle}</span>
                    <span className="text-[10px] font-mono text-[#A3B4CD]">
                      {new Date(item.repliedAtIso).toLocaleDateString('it-IT')}
                    </span>
                  </div>
                  <p className="text-[#A3B4CD] truncate">{item.replyPreview}</p>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#7DD3FC] hover:text-white"
                  >
                    <span>Apri su X</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => removeHistoryItem(item.url)}
                  aria-label={`Rimuovi ${item.handle} dallo storico`}
                  className="h-8 w-8 shrink-0 rounded-lg border border-white/[0.08] text-[#A3B4CD] hover:text-[#FF8AA3] flex items-center justify-center"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
