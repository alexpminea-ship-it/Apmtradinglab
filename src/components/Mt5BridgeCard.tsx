import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  KeyRound,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { auth } from '../firebase';
import type { OwnerMt5Controller } from '../hooks/useOwnerAutoBot';
import type { AppLanguage, Mt5TransportMode } from '../types/trading';
import { isOwnerAdmin } from '../utils/admin';

interface Mt5BridgeCardProps {
  lang: AppLanguage;
  mt5: OwnerMt5Controller;
}

export const Mt5BridgeCard: React.FC<Mt5BridgeCardProps> = ({ lang, mt5 }) => {
  const isEn = lang === 'en';
  const status = mt5.status;
  const cfg = status?.config;

  const [lotMultiplierDraft, setLotMultiplierDraft] = useState('1');
  const [minLotsDraft, setMinLotsDraft] = useState('0.01');
  const [suffixDraft, setSuffixDraft] = useState('');
  const [aliasesDraft, setAliasesDraft] = useState('');
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [tokenCheckDraft, setTokenCheckDraft] = useState('');
  const [tokenCheckBusy, setTokenCheckBusy] = useState(false);
  const [tokenCheckResult, setTokenCheckResult] = useState<{
    valid: boolean;
    message: string;
  } | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [confirmClearQueue, setConfirmClearQueue] = useState(false);
  const [queueClearedFeedback, setQueueClearedFeedback] = useState('');
  const [liveConfirmOpen, setLiveConfirmOpen] = useState(false);
  const [liveCheck, setLiveCheck] = useState(false);
  const [liveMaxRiskDraft, setLiveMaxRiskDraft] = useState('0.5');
  const [liveMaxDailyDraft, setLiveMaxDailyDraft] = useState('2.5');
  const [symbolFilter, setSymbolFilter] = useState<'ALL' | 'TRADABLE' | 'UNAVAILABLE'>('ALL');
  const [showSymbolsTable, setShowSymbolsTable] = useState(true);

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : '';
  const isDevPreviewHost = originUrl.includes('ais-dev-');

  useEffect(() => {
    if (!cfg) return;
    setLotMultiplierDraft(String(cfg.lotMultiplier));
    setMinLotsDraft(String(cfg.minBrokerLots));
    setSuffixDraft(cfg.symbolSuffix);
    const lines = Object.entries(cfg.symbolAliases)
      .map(([k, v]) => `${k}=${v}`)
      .join(', ');
    setAliasesDraft(lines);
  }, [cfg]);

  const handleToggleEnabled = () => {
    if (!cfg) return;
    void mt5.updateConfig({ enabled: !cfg.enabled });
  };

  const handleModeSelect = (mode: Mt5TransportMode) => {
    void mt5.updateConfig({ mode });
  };

  const handleSaveBrokerMapping = () => {
    const aliases: Record<string, string> = {};
    for (const part of aliasesDraft.split(/[,\n]/)) {
      const [rawK, rawV] = part.split('=');
      if (rawK && rawV) {
        const k = rawK.trim().toUpperCase();
        const v = rawV.trim().toUpperCase();
        if (k && v) aliases[k] = v;
      }
    }
    void mt5.updateConfig({
      lotMultiplier: Math.min(100, Math.max(0.1, Number(lotMultiplierDraft) || 1)),
      minBrokerLots: Math.min(1, Math.max(0.001, Number(minLotsDraft) || 0.01)),
      symbolSuffix: suffixDraft.trim(),
      symbolAliases: aliases,
    });
  };

  const handleCopy = async (text: string, kind: 'token' | 'url') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'token') {
        setCopiedToken(true);
        window.setTimeout(() => setCopiedToken(false), 2000);
      } else {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2000);
      }
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleVerifyToken = async () => {
    const clean = tokenCheckDraft.trim();
    if (!clean) return;
    setTokenCheckBusy(true);
    setTokenCheckResult(null);
    try {
      const res = await mt5.verifyToken(clean);
      const comparison = res.receivedPreview
        ? ` (${res.receivedPreview} vs attivo: ${res.activePreview ?? 'nessuno'} · fonte: ${res.tokenSource})`
        : '';
      setTokenCheckResult({
        valid: res.valid,
        message: res.valid
          ? (isEn
              ? 'Token matches the active server validator!'
              : 'Test Token superato: corrisponde esattamente al token attivo!') + comparison
          : res.tokenConfigured
            ? (isEn
                ? 'Token does NOT match active server token.'
                : 'Test Token fallito: non corrisponde al token attivo sul server.') + comparison
            : isEn
              ? 'No token configured on server yet.'
              : 'Nessun token attivo configurato sul server.',
      });
    } catch (err) {
      setTokenCheckResult({
        valid: false,
        message: err instanceof Error ? err.message : 'Verifica non riuscita',
      });
    } finally {
      setTokenCheckBusy(false);
    }
  };

  const handleConfirmClearQueue = async () => {
    const count = await mt5.clearQueue();
    setConfirmClearQueue(false);
    setQueueClearedFeedback(
      isEn ? `Queue cleared (${count} items removed).` : `Coda comandi svuotata (${count} elementi rimossi).`
    );
    window.setTimeout(() => setQueueClearedFeedback(''), 3500);
  };

  const isConnected = Boolean(status?.connected);
  const executionEnabled = Boolean(cfg?.enabled);
  const account = status?.account ?? null;
  const executionMode = status?.executionMode ?? cfg?.executionMode ?? 'demo';
  const heartbeatAgeSec =
    typeof status?.heartbeatAgeMs === 'number'
      ? Math.round(status.heartbeatAgeMs / 1000)
      : null;

  const handleToggleExecutionMode = () => {
    if (executionMode === 'live') {
      void mt5.updateConfig({ executionMode: 'demo', liveSafetyConfirmed: false });
      setLiveConfirmOpen(false);
      return;
    }
    setLiveMaxRiskDraft(String(cfg?.maxRiskPerTradePct ?? 0.5));
    setLiveMaxDailyDraft(String(cfg?.maxDailyLossPct ?? 2.5));
    setLiveCheck(false);
    setLiveConfirmOpen((prev) => !prev);
  };

  const handleSubmitLiveUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveCheck) return;
    void mt5.updateConfig({
      executionMode: 'live',
      liveSafetyConfirmed: true,
      maxRiskPerTradePct: Math.min(2, Math.max(0.1, Number(liveMaxRiskDraft) || 0.5)),
      maxDailyLossPct: Math.min(5, Math.max(0.5, Number(liveMaxDailyDraft) || 2.5)),
    });
    setLiveConfirmOpen(false);
  };

  if (!isOwnerAdmin(auth.currentUser)) {
    return null;
  }

  return (
    <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/25 p-4 sm:p-5 space-y-5">
      {/* Architecture Diagram + Security Mode Bar */}
      <div className="rounded-xl bg-[#0B0C10] border border-[#59F6DB]/20 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[#59F6DB] inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isEn
                ? 'Hardened Bridge Architecture (AES-256-GCM + Idempotency + Demo Guard)'
                : 'Architettura Bridge Protetta (Token Cifrato AES-256-GCM · Idempotenza · Demo-First)'}
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-2 font-mono">
            {status?.maskedTokenPreview && !status?.tokenRevoked && (
              <span className="px-2 py-0.5 rounded bg-[#060A14] border border-white/10 text-[#59F6DB]">
                Token {status.maskedTokenPreview}
                {status.tokenExpiresAtIso
                  ? ` · Scad. ${status.tokenExpiresAtIso.slice(0, 10)}`
                  : ''}
              </span>
            )}
            {status?.tokenRevoked && (
              <span className="px-2 py-0.5 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF8AA3]">
                Token Revocato
              </span>
            )}
            <span className="px-2 py-0.5 rounded bg-[#060A14] border border-white/10 text-[#8EA2BF]">
              Riconnessioni: {status?.reconnectCount ?? 0}
              {heartbeatAgeSec !== null ? ` · Ping ${heartbeatAgeSec}s fa` : ''}
            </span>
          </div>
        </div>

        {/* Visual Architecture Flow */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center text-[11px] font-mono">
          <div className="rounded-lg bg-[#060A14] border border-[#59F6DB]/25 px-3 py-2 text-center">
            <div className="text-[#59F6DB] font-semibold">1. Squadra 12 Bot</div>
            <div className="text-[10px] text-[#8EA2BF]">Consenso + Doppio Veto</div>
          </div>
          <div className="hidden sm:flex justify-center text-[#59F6DB]">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="rounded-lg bg-[#060A14] border border-[#10B981]/30 px-3 py-2 text-center">
            <div className="text-[#6EE7B7] font-semibold">2. Cloud HTTPS Gate</div>
            <div className="text-[10px] text-[#8EA2BF]">
              X-MT5-Bridge-Token + Idempotenza
            </div>
          </div>
          <div className="hidden sm:flex justify-center text-[#59F6DB]">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="rounded-lg bg-[#060A14] border border-white/15 px-3 py-2 text-center">
            <div className="text-[#F1F6FF] font-semibold">
              3. PC MT5 / PU Prime ({executionMode.toUpperCase()})
            </div>
            <div className="text-[10px] text-[#8EA2BF]">EA v1.20 / MetaApi</div>
          </div>
        </div>

        {/* Demo vs Live Mode Gate Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 text-xs">
          <div className="flex items-center gap-2">
            {executionMode === 'live' ? (
              <span className="inline-flex items-center gap-1.5 text-[#FCD34D] font-semibold">
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Modalità LIVE Attiva (Max {cfg?.maxRiskPerTradePct ?? 0.5}%/trade · Max DD{' '}
                  {cfg?.maxDailyLossPct ?? 2.5}%)
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#6EE7B7] font-semibold">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Modalità DEMO Predefinita (Conti Live bloccati automaticamente)</span>
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={mt5.actionBusy || !cfg}
            onClick={handleToggleExecutionMode}
            className="min-h-[32px] px-3 py-1 rounded-lg bg-[#060A14] border border-white/15 hover:border-[#59F6DB]/50 text-[11px] font-semibold text-[#F1F6FF]"
          >
            {executionMode === 'live' ? 'Torna a Solo Demo' : 'Richiedi Sblocco Live...'}
          </button>
        </div>

        {liveConfirmOpen && (
          <form
            onSubmit={handleSubmitLiveUnlock}
            className="rounded-lg bg-[#060A14] border border-[#F59E0B]/45 p-3 space-y-2.5 text-xs"
          >
            <div className="font-semibold text-[#FCD34D] flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>Conferma esplicita richiesta per sbloccare ordini su conto reale</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-[#8EA2BF]">
                Max Risk / Trade (%)
                <input
                  type="number"
                  min={0.1}
                  max={2}
                  step={0.1}
                  value={liveMaxRiskDraft}
                  onChange={(e) => setLiveMaxRiskDraft(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#0B0C10] border border-white/15 font-mono text-[#F1F6FF]"
                />
              </label>
              <label className="text-[11px] text-[#8EA2BF]">
                Max Daily Drawdown (%)
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={liveMaxDailyDraft}
                  onChange={(e) => setLiveMaxDailyDraft(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#0B0C10] border border-white/15 font-mono text-[#F1F6FF]"
                />
              </label>
            </div>
            <label className="flex items-start gap-2 text-[11px] text-[#F1F6FF] cursor-pointer">
              <input
                type="checkbox"
                checked={liveCheck}
                onChange={(e) => setLiveCheck(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Confermo di aver testato il bridge in Demo e accetto i rischi del trading reale con i limiti sopra indicati.
              </span>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLiveConfirmOpen(false)}
                className="px-3 py-1 rounded bg-white/5 text-[#8EA2BF]"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={!liveCheck}
                className="px-3 py-1 rounded bg-[#F59E0B] text-[#060A14] font-bold disabled:opacity-40"
              >
                Abilita Live
              </button>
            </div>
          </form>
        )}
      </div>
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[#59F6DB]/15">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#8EA2BF]">
            <span className="font-semibold text-[#59F6DB] inline-flex items-center gap-1.5">
              <Server className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? 'MetaTrader 5 Demo Bridge'
                  : 'Collegamento Account Demo MetaTrader 5'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-medium ${
                isConnected ? 'text-[#4ADE80]' : 'text-[#8EA2BF]'
              }`}
            >
              {isConnected
                ? isEn
                  ? 'Terminal Connected'
                  : 'Terminale MT5 Connesso'
                : isEn
                  ? 'Waiting for MT5 Terminal'
                  : 'In attesa di terminale MT5'}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-medium ${
                executionEnabled ? 'text-[#59F6DB]' : 'text-[#8EA2BF]'
              }`}
            >
              {executionEnabled
                ? isEn
                  ? 'Order Mirroring Active'
                  : 'Mirroring Ordini Attivo'
                : isEn
                  ? 'Mirroring Off (Simulator Only)'
                  : 'Mirroring Spento (Solo Simulatore)'}
            </span>
          </div>

          <h4 className="text-base font-semibold text-[#F1F6FF]">
            {isEn
              ? 'Mirror Autonomous Bot Trades onto Real MT5 Demo'
              : 'Gestisci Account Demo MT5 in Parallelo al Bot'}
          </h4>
          <p className="text-xs text-[#8EA2BF] max-w-3xl leading-relaxed">
            {isEn
              ? 'Keep all existing bot simulations running while mirroring every OPEN, Trailing SL, TP+, and CLOSE action directly onto your connected MetaTrader 5 demo account.'
              : 'Il bot continua tutto quello che fa ora (simulatore, equity, calendario e comitato AI) e invia in parallelo ogni apertura, trailing SL, estensione TP e chiusura al tuo conto Demo MetaTrader 5.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={executionEnabled}
            disabled={mt5.actionBusy || !cfg}
            onClick={handleToggleEnabled}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 ${
              executionEnabled
                ? 'bg-[#10B981]/15 border border-[#10B981]/45 text-[#6EE7B7] hover:bg-[#10B981]/25'
                : 'bg-[#0C0D12] border border-[#59F6DB]/35 text-[#F1F6FF] hover:border-[#59F6DB]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                executionEnabled ? 'bg-[#10B981]' : 'bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  executionEnabled ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </span>
            <span>
              {executionEnabled
                ? isEn
                  ? 'MT5 Mirroring: ON'
                  : 'Invio a MT5: ATTIVO'
                : isEn
                  ? 'MT5 Mirroring: OFF'
                  : 'Invio a MT5: DISABILITATO'}
            </span>
          </button>

          <button
            type="button"
            disabled={mt5.loading}
            onClick={() => void mt5.refreshStatus()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0C0D12] border border-[#59F6DB]/25 hover:border-[#59F6DB]/60 text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#59F6DB] ${mt5.loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isEn ? 'Refresh' : 'Aggiorna'}</span>
          </button>
        </div>
      </div>

      {mt5.error && (
        <div
          role="alert"
          className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-3 text-xs text-[#FF8AA3] flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
          <span>{mt5.error}</span>
        </div>
      )}

      {(status?.cloudSaved === false || status?.cloudError) && (
        <div
          role="alert"
          className="rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/40 px-4 py-3 text-xs text-[#FF8AA3] flex items-start gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444] mt-0.5" aria-hidden="true" />
          <div>
            <div className="font-semibold text-[#FECACA]">
              {isEn
                ? 'Firestore bridge sync failed — token not confirmed across instances'
                : 'Salvataggio Firestore fallito: altre istanze cloud potrebbero rifiutare il token'}
            </div>
            {status?.cloudError && <div className="text-[11px] mt-0.5">{status.cloudError}</div>}
          </div>
        </div>
      )}

      {status?.envSecretPresent && (
        <div className="rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 px-4 py-3 text-xs text-[#FCD34D] flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B] mt-0.5" aria-hidden="true" />
          <span>
            {status.tokenRevoked
              ? isEn
                ? 'Token revoked (all tokens blocked). Note: MT5_BRIDGE_SECRET is still present in environment variables — remove it cleanly.'
                : 'Token revocato (nessun token accettato). Nota: MT5_BRIDGE_SECRET è ancora impostato nelle variabili d’ambiente — si consiglia di rimuoverlo dai Secrets.'
              : isEn
                ? 'MT5_BRIDGE_SECRET is set in env as legacy fallback only; your Owner Panel token has priority. Remove MT5_BRIDGE_SECRET to avoid confusion.'
                : 'MT5_BRIDGE_SECRET è presente nelle variabili d’ambiente solo come fallback secondario: il token generato nel Pannello Owner ha sempre priorità. Rimuovi MT5_BRIDGE_SECRET dai Secrets per massima chiarezza.'}
          </span>
        </div>
      )}

      {status?.lastError && (
        <div
          role="alert"
          className="rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-4 py-3 text-xs text-[#FCD34D] flex flex-col md:flex-row md:items-center md:justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex items-start md:items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B] mt-0.5 md:mt-0" aria-hidden="true" />
              <span className="leading-relaxed">{status.lastError}</span>
            </div>
            {status.lastRejectedDetails && (
              <div className="text-[11px] font-mono text-[#F1F6FF]/75 pl-6">
                Ultimo 401: ricevuto {status.lastRejectedDetails.receivedPreview} (len{' '}
                {status.lastRejectedDetails.receivedLength}) · attivo{' '}
                {status.lastRejectedDetails.activePreview} ·{' '}
                {status.lastRejectedDetails.timestampIso.slice(11, 19)} UTC
              </div>
            )}
          </div>
          {status.hasIncomingTokenToAdopt && (
            <button
              type="button"
              disabled={mt5.actionBusy}
              onClick={() => void mt5.adoptIncomingToken()}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-black font-bold text-xs inline-flex items-center gap-1.5 shadow-md shrink-0 whitespace-nowrap transition-transform active:scale-95 disabled:opacity-50"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>
                {isEn
                  ? `Connect Now: Adopt Token (${status.lastIncomingCandidateTokenMasked || 'from MT5'})`
                  : `Collega Subito: Accetta questo Token (${status.lastIncomingCandidateTokenMasked || 'da MT5'})`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* One-time generated token disclosure */}
      {mt5.revealedToken && (
        <div className="rounded-xl bg-[#10B981]/10 border border-[#10B981]/35 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6EE7B7]">
              {isEn
                ? 'New MT5 Bridge Token Generated (shown once — copy into MT5 EA Inputs)'
                : 'Nuovo Token Bridge Generato (visibile una sola volta — incollalo in MT5 EA Inputs)'}
            </span>
            <button
              type="button"
              onClick={mt5.clearRevealedToken}
              className="text-xs text-[#8EA2BF] hover:text-[#F1F6FF] whitespace-nowrap"
            >
              {isEn ? 'Dismiss' : 'Chiudi'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="px-3 py-2 rounded-lg bg-[#060A14] border border-white/10 text-xs font-mono text-[#59F6DB] select-all break-all">
              {mt5.revealedToken}
            </code>
            <button
              type="button"
              onClick={() => void handleCopy(mt5.revealedToken, 'token')}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#060A14] border border-[#10B981]/40 text-xs font-medium text-[#6EE7B7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedToken ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedToken ? 'Copiato' : 'Copia Token'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Transport Mode + Setup / Telemetry Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Transport & Setup Actions */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#8EA2BF]">
              {isEn ? 'Connection Method' : 'Metodo di Connessione'}
            </span>
            <div className="flex flex-wrap rounded-lg bg-[#060A14] p-1 border border-[#59F6DB]/20 gap-1">
              <button
                type="button"
                disabled={mt5.actionBusy}
                onClick={() => handleModeSelect('ea_bridge')}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  (cfg?.mode ?? 'ea_bridge') === 'ea_bridge'
                    ? 'gold-metallic-btn font-semibold'
                    : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                }`}
              >
                MT5 EA (.mq5)
              </button>
              <button
                type="button"
                disabled={mt5.actionBusy}
                onClick={() => handleModeSelect('metaapi')}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  cfg?.mode === 'metaapi'
                    ? 'gold-metallic-btn font-semibold'
                    : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                }`}
              >
                MetaApi Cloud
              </button>
            </div>
          </div>

          {(cfg?.mode ?? 'ea_bridge') === 'ea_bridge' ? (
            <div className="space-y-3 pt-1 border-t border-white/5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={mt5.actionBusy}
                  onClick={() => void mt5.generateToken()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#060A14] border border-[#59F6DB]/35 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {status?.tokenConfigured
                      ? isEn
                        ? 'Rotate Bridge Token'
                        : 'Rigenera Token Bridge'
                      : isEn
                        ? 'Generate Bridge Token'
                        : 'Genera Token Bridge MT5'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={mt5.actionBusy}
                  onClick={() => void mt5.downloadEa()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#060A14] border border-[#59F6DB]/25 hover:border-[#59F6DB] text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
                  <span>Scarica EA v1.20 (.mq5)</span>
                </button>

                {status?.tokenConfigured && (
                  <button
                    type="button"
                    disabled={mt5.actionBusy}
                    onClick={() => void mt5.revokeToken()}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/35 hover:border-[#EF4444] text-xs font-semibold text-[#FF8AA3] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Revoke Token' : 'Revoca Token'}</span>
                  </button>
                )}
              </div>

              <div className="text-xs text-[#8EA2BF] space-y-1.5 leading-relaxed">
                <div className="text-[#F1F6FF] font-medium">
                  {isEn ? 'Quick MT5 Desktop Setup:' : 'Configurazione Rapida su MetaTrader 5:'}
                </div>
                <div className="space-y-2">
                  <p className="text-[11px] text-[#6EE7B7]/90">
                    {status?.tokenConfigured
                      ? isEn
                        ? 'Token hash synced on Firestore (single source of truth across server instances). Paste your token below to run the exact MT5 endpoint validator ("Test Token") without rotating it:'
                        : 'Token salvato sul server e sincronizzato su Firestore. Incolla il token di InpBridgeToken qui sotto per usare "Test token" con lo stesso validatore degli endpoint MT5:'
                      : isEn
                        ? 'Generate a new Bridge Token above or paste an existing token to test/activate it.'
                        : 'Genera un Token Bridge qui sopra oppure incolla un token esistente per verificarlo o attivarlo.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={tokenCheckDraft}
                      onChange={(e) => {
                        setTokenCheckDraft(e.target.value);
                        if (tokenCheckResult) setTokenCheckResult(null);
                      }}
                      placeholder="apm_mt5_..."
                      aria-label={isEn ? 'Test MT5 token' : 'Test token MT5'}
                      className="flex-1 min-w-[180px] rounded-lg bg-[#060A14] border border-white/10 px-2.5 py-1.5 text-[11px] font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                    />
                    <button
                      type="button"
                      disabled={tokenCheckBusy || !tokenCheckDraft.trim()}
                      onClick={() => void handleVerifyToken()}
                      className="min-h-[32px] px-3 py-1 rounded-lg bg-[#060A14] border border-[#59F6DB]/30 hover:border-[#59F6DB] text-[11px] font-medium text-[#59F6DB] whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {tokenCheckBusy
                        ? '...'
                        : isEn
                          ? 'Test Token'
                          : 'Test token'}
                    </button>
                    <button
                      type="button"
                      disabled={mt5.actionBusy || !tokenCheckDraft.trim()}
                      onClick={async () => {
                        const clean = tokenCheckDraft.trim();
                        if (!clean) return;
                        await mt5.setManualToken(clean);
                        setTokenCheckResult({
                          valid: true,
                          message: isEn
                            ? 'Token set and activated successfully on server!'
                            : 'Token impostato e attivato sul server!',
                        });
                      }}
                      className="min-h-[32px] px-3 py-1 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 hover:bg-[#10B981]/25 text-[11px] font-medium text-[#6EE7B7] whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {isEn ? 'Set as Active Token' : 'Imposta come Token Attivo'}
                    </button>
                  </div>
                    {tokenCheckResult && (
                      <div
                        className={`text-[11px] font-medium flex flex-wrap items-center gap-2 ${
                          tokenCheckResult.valid ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                        }`}
                      >
                        <span>{tokenCheckResult.message}</span>
                        {!tokenCheckResult.valid && tokenCheckDraft.trim().length >= 8 && (
                          <button
                            type="button"
                            disabled={mt5.actionBusy}
                            onClick={async () => {
                              await mt5.setManualToken(tokenCheckDraft.trim());
                              setTokenCheckResult({
                                valid: true,
                                message: isEn
                                  ? 'Token set and activated on server!'
                                  : 'Token ora attivo sul server! MT5 si connetterà al prossimo heartbeat.',
                              });
                            }}
                            className="underline text-[#59F6DB] hover:text-white ml-1 cursor-pointer font-semibold"
                          >
                            {isEn ? 'Make this the active server token' : 'Rendi questo il token attivo sul server'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px]">
                  <li>
                    {isEn
                      ? 'Generate a Bridge Token above (hashed on server) and download APMTradingLab_MT5_Bridge.mq5.'
                      : 'Genera il Token Bridge qui sopra e scarica il file APMTradingLab_MT5_Bridge.mq5.'}
                  </li>
                  <li>
                    {isEn
                      ? 'In MT5: Tools -> Options -> Expert Advisors -> Allow WebRequest for listed URL:'
                      : 'In MT5: Strumenti -> Opzioni -> Consiglieri Esperti -> Consenti WebRequest per questo URL:'}
                  </li>
                </ol>
                {originUrl && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <code className="px-2.5 py-1.5 rounded-lg bg-[#060A14] border border-white/10 text-[11px] font-mono text-[#59F6DB] truncate max-w-full">
                      {originUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopy(originUrl, 'url')}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#060A14] border border-white/15 hover:border-[#59F6DB]/40 text-[11px] text-[#F1F6FF] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      {copiedUrl ? (
                        <Check className="h-3 w-3 text-[#4ADE80]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                      )}
                      <span>{copiedUrl ? 'Copiato' : 'Copia URL'}</span>
                    </button>
                  </div>
                )}
                {isDevPreviewHost && (
                  <div className="rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/35 p-3 text-[11px] text-[#FCD34D] space-y-1.5">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isEn
                          ? 'Preview URL (ais-dev) blocks external MT5 PC WebRequests'
                          : 'Attenzione URL anteprima (ais-dev): MT5 da PC (PU Prime) non riesce a raggiungerlo'}
                      </span>
                    </div>
                    <p className="text-[#F1F6FF]/85 leading-relaxed">
                      {isEn
                        ? 'Google AI Studio preview URLs (ais-dev-*) require browser login cookies and redirect external MT5 requests (HTTP 302). For PU Prime MT5 on PC, either publish the app to a public URL first or connect your PU Prime MT5 account via MetaApi Cloud above (no WebRequest needed).'
                        : 'Gli URL di anteprima AI Studio (ais-dev-*) sono protetti dai cookie Google e rispondono HTTP 302 alle richieste esterne di MT5 sul PC. Per collegare PU Prime MT5 da PC devi prima pubblicare l’app su un URL pubblico, oppure usare MetaApi Cloud qui sopra (funziona subito su PU Prime MT5 senza WebRequest).'}
                    </p>
                  </div>
                )}
                <p className="text-[11px]">
                  {isEn
                    ? '3. Copy the .mq5 into MQL5/Experts, compile in MetaEditor (F7), enable Algo Trading on top toolbar, drag onto any chart on your Demo account, and paste the token in InpBridgeToken.'
                    : '3. Copia il file .mq5 in MQL5/Experts, compila in MetaEditor (F7), attiva il pulsante "Algo Trading" in alto su MT5, trascina l’EA su un grafico del conto Demo e incolla il token in InpBridgeToken.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1 border-t border-white/5 text-xs text-[#8EA2BF]">
              {/* Live Server-Side MetaApi Diagnostics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                <div className="rounded-lg bg-[#060A14] border border-white/10 px-2.5 py-1.5">
                  <div className="text-[10px] text-[#6B6A65]">METAAPI_TOKEN</div>
                  <div className={status?.metaapiConfigured ? 'text-[#6EE7B7] font-semibold' : 'text-[#FCD34D] font-semibold'}>
                    {status?.metaapiConfigured
                      ? isEn ? 'Active (Server)' : 'Attivo (Server)'
                      : isEn ? 'Missing Secret' : 'Mancante'}
                  </div>
                </div>
                <div className="rounded-lg bg-[#060A14] border border-white/10 px-2.5 py-1.5">
                  <div className="text-[10px] text-[#6B6A65]">Account ID</div>
                  <div className={status?.metaapiAccountIdConfigured ? 'text-[#6EE7B7] font-semibold truncate' : 'text-[#8EA2BF]'}>
                    {status?.metaapiAccountIdPreview
                      ? status.metaapiAccountIdPreview
                      : status?.metaapiAccountIdConfigured
                        ? isEn ? 'Detected' : 'Rilevato'
                        : isEn ? 'Auto-detect' : 'Auto dal token'}
                  </div>
                </div>
                <div className="rounded-lg bg-[#060A14] border border-white/10 px-2.5 py-1.5">
                  <div className="text-[10px] text-[#6B6A65]">{isEn ? 'Region' : 'Regione'}</div>
                  <div className="text-[#F1F6FF] font-semibold truncate">
                    {status?.metaapiRegion || '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-[#060A14] border border-white/10 px-2.5 py-1.5">
                  <div className="text-[10px] text-[#6B6A65]">{isEn ? 'Cloud State' : 'Stato Cloud'}</div>
                  <div
                    className={`font-semibold truncate ${
                      status?.metaapiConnectionStatus === 'CONNECTED'
                        ? 'text-[#6EE7B7]'
                        : status?.metaapiState
                          ? 'text-[#FCD34D]'
                          : 'text-[#8EA2BF]'
                    }`}
                  >
                    {status?.metaapiConnectionStatus || status?.metaapiState || '—'}
                  </div>
                </div>
              </div>

              {status?.metaapiConfigured ? (
                <p className="leading-relaxed text-[#D8D6CF]">
                  {isEn
                    ? 'Server MetaApi credentials detected (regional API auto-resolved). Click Sync to fetch live MT5 balance, open positions, and PU Prime broker symbols.'
                    : 'Credenziali MetaApi rilevate sul server (endpoint regionale risolto automaticamente). Premi Sincronizza MetaApi per caricare saldo, posizioni aperte e simboli reali PU Prime.'}
                </p>
              ) : (
                <div className="rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 p-3 space-y-1.5 text-[11px] text-[#F1F6FF]/90 leading-relaxed">
                  <div className="font-semibold text-[#FCD34D] flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'METAAPI_TOKEN is not set in Server Secrets yet'
                        : 'METAAPI_TOKEN non è ancora impostato nei Secrets del server'}
                    </span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-[#D8D6CF]">
                    <li>
                      {isEn
                        ? 'In app.metaapi.cloud, connect your PU Prime MT5 account and make sure it is DEPLOYED.'
                        : 'Su app.metaapi.cloud collega il tuo conto PU Prime MT5 e assicurati che risulti DEPLOYED.'}
                    </li>
                    <li>
                      {isEn
                        ? 'Go to Settings -> API Access in MetaApi and generate an API token.'
                        : 'In MetaApi vai su Settings → API Access e genera un API token.'}
                    </li>
                    <li>
                      {isEn
                        ? 'Open AI Studio Settings -> Secrets, add METAAPI_TOKEN (and optionally METAAPI_ACCOUNT_ID), then reload and click Sync MetaApi.'
                        : 'Apri Settings → Secrets in Google AI Studio, aggiungi METAAPI_TOKEN (e opzionalmente METAAPI_ACCOUNT_ID se hai più conti), poi ricarica e premi Sincronizza MetaApi.'}
                    </li>
                  </ol>
                </div>
              )}

              {(mt5.error || status?.lastError) && (
                <div className="rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/35 px-3 py-2 text-[11px] text-[#FF8AA3] leading-relaxed">
                  {mt5.error || status?.lastError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={mt5.actionBusy || !status?.metaapiConfigured}
                  onClick={() => void mt5.syncMetaApi()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#060A14] border border-[#59F6DB]/35 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${mt5.actionBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{isEn ? 'Sync MetaApi Account' : 'Sincronizza MetaApi'}</span>
                </button>
                <button
                  type="button"
                  disabled={mt5.actionBusy}
                  onClick={() => void mt5.refreshStatus()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#060A14] border border-white/15 hover:border-white/30 text-xs font-medium text-[#D8D6CF] whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isEn ? 'Recheck Secrets' : 'Ricontrolla Stato'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Lot Scaling & Broker Symbol Mapping */}
        <div className="lg:col-span-6 space-y-3 pt-4 lg:pt-0 lg:pl-5 lg:border-l border-t lg:border-t-0 border-[#59F6DB]/15">
          <div className="text-xs font-medium text-[#8EA2BF]">
            {isEn ? 'Lot Sizing & Broker Symbol Mapping' : 'Scaling Lotti e Mappatura Simboli Broker'}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="mt5-lot-mult"
                className="block text-[11px] text-[#8EA2BF] mb-1"
              >
                {isEn ? 'Lot Multiplier' : 'Moltiplicatore Lotti'}
              </label>
              <input
                id="mt5-lot-mult"
                type="number"
                min={0.1}
                max={100}
                step={0.1}
                value={lotMultiplierDraft}
                onChange={(e) => setLotMultiplierDraft(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
              />
            </div>

            <div>
              <label
                htmlFor="mt5-min-lots"
                className="block text-[11px] text-[#8EA2BF] mb-1"
              >
                {isEn ? 'Min Broker Lots' : 'Lotto Minimo Broker'}
              </label>
              <input
                id="mt5-min-lots"
                type="number"
                min={0.001}
                max={1}
                step={0.001}
                value={minLotsDraft}
                onChange={(e) => setMinLotsDraft(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
              />
            </div>

            <div>
              <label
                htmlFor="mt5-suffix"
                className="block text-[11px] text-[#8EA2BF] mb-1"
              >
                {isEn ? 'Symbol Suffix' : 'Suffisso Simboli (es. .pro)'}
              </label>
              <input
                id="mt5-suffix"
                type="text"
                maxLength={12}
                placeholder=".m / .pro"
                value={suffixDraft}
                onChange={(e) => setSuffixDraft(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="mt5-aliases"
              className="block text-[11px] text-[#8EA2BF] mb-1"
            >
              {isEn
                ? 'Symbol Aliases (APP=BROKER, comma separated)'
                : 'Alias Simboli Broker (APP=MT5, separati da virgola)'}
            </label>
            <input
              id="mt5-aliases"
              type="text"
              value={aliasesDraft}
              onChange={(e) => setAliasesDraft(e.target.value)}
              placeholder="USOIL=XTIUSD, NASDAQ=USTEC, SP500=US500"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-[#8EA2BF] inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Demo-only execution guard active inside EA'
                  : 'Protezione Demo-Only attiva: blocca conti Live'}
              </span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={mt5.actionBusy}
                onClick={() => {
                  const axiAliases = {
                    USOIL: 'WTI',
                    UKOIL: 'BRENT',
                    NASDAQ: 'NAS100',
                    SP500: 'US500',
                    DAX40: 'GER40',
                  };
                  setAliasesDraft(
                    Object.entries(axiAliases)
                      .map(([k, v]) => `${k}=${v}`)
                      .join(', ')
                  );
                  void mt5.updateConfig({ symbolAliases: axiAliases });
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#060A14] border border-white/15 hover:border-[#59F6DB]/50 text-xs font-medium text-[#8EA2BF] hover:text-[#F1F6FF] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
              >
                {isEn ? 'PU Prime Broker Preset' : 'Preset Simboli PU Prime'}
              </button>

              <button
                type="button"
                disabled={mt5.actionBusy}
                onClick={handleSaveBrokerMapping}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#060A14] border border-[#59F6DB]/35 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
              >
                {isEn ? 'Save MT5 Settings' : 'Salva Parametri MT5'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live MT5 Account Telemetry */}
      <div className="pt-4 border-t border-[#59F6DB]/15 space-y-4">
        {!account ? (
          <div className="rounded-lg bg-[#060A14] border border-white/10 p-4 text-xs text-[#8EA2BF] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span>
              {isEn
                ? 'No MT5 demo account telemetry received yet. Connect your MT5 terminal with the EA or sync MetaApi to see live balance, equity, and open MT5 tickets.'
                : 'Nessun dato ricevuto dal terminale MT5 al momento. Avvia l’Expert Advisor sul tuo conto Demo MT5 per vedere qui Saldo Reale Demo, Equity, Margine e Ticket aperti.'}
            </span>
            <span className="font-mono text-[11px] text-[#59F6DB] whitespace-nowrap tabular-nums">
              {isEn ? 'Queued orders' : 'Ordini in coda'}: {status?.pendingCount ?? 0}
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8EA2BF]">
              <div className="flex flex-wrap items-center gap-2 font-mono">
                <span className="text-[#F1F6FF] font-semibold">
                  {account.company}
                </span>
                <span aria-hidden="true">·</span>
                <span>{account.server}</span>
                <span aria-hidden="true">·</span>
                <span>Login {account.loginMasked}</span>
                <span aria-hidden="true">·</span>
                <span className={account.isDemoAccount ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'}>
                  {account.isDemoAccount ? 'DEMO' : 'NON-DEMO'}
                </span>
                <span aria-hidden="true">·</span>
                <span>1:{account.leverage}</span>
              </div>
              <span className="font-mono text-[11px] tabular-nums">
                Heartbeat {account.lastHeartbeatIso.slice(11, 19)} UTC
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-lg bg-[#060A14] border border-white/10 p-3">
                <div className="text-[11px] text-[#8EA2BF]">Balance MT5</div>
                <div className="mt-1 text-base font-mono font-bold tabular-nums text-[#F1F6FF]">
                  {account.balance.toFixed(2)} {account.currency}
                </div>
              </div>
              <div className="rounded-lg bg-[#060A14] border border-[#59F6DB]/25 p-3">
                <div className="text-[11px] text-[#8EA2BF]">Equity MT5</div>
                <div className="mt-1 text-base font-mono font-bold tabular-nums text-[#59F6DB]">
                  {account.equity.toFixed(2)} {account.currency}
                </div>
              </div>
              <div className="rounded-lg bg-[#060A14] border border-white/10 p-3">
                <div className="text-[11px] text-[#8EA2BF]">Free Margin MT5</div>
                <div className="mt-1 text-base font-mono font-bold tabular-nums text-[#F1F6FF]">
                  {account.freeMargin.toFixed(2)} {account.currency}
                </div>
              </div>
              <div className="rounded-lg bg-[#060A14] border border-white/10 p-3">
                <div className="text-[11px] text-[#8EA2BF]">Floating P&amp;L MT5</div>
                <div
                  className={`mt-1 text-base font-mono font-bold tabular-nums ${
                    account.profit > 0
                      ? 'text-[#10B981]'
                      : account.profit < 0
                        ? 'text-[#EF4444]'
                        : 'text-[#F1F6FF]'
                  }`}
                >
                  {account.profit >= 0 ? '+' : ''}
                  {account.profit.toFixed(2)} {account.currency}
                </div>
              </div>
            </div>

            {account.openPositions.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-[#59F6DB]/15 bg-[#060A14]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#59F6DB]/15 text-[#8EA2BF]">
                      <th className="py-2.5 px-3">Ticket</th>
                      <th className="py-2.5 px-3">Simbolo</th>
                      <th className="py-2.5 px-3">Tipo</th>
                      <th className="py-2.5 px-3 text-right">Lotti</th>
                      <th className="py-2.5 px-3 text-right">Open / Live</th>
                      <th className="py-2.5 px-3 text-right">SL / TP</th>
                      <th className="py-2.5 px-3 text-right">Profitto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                    {account.openPositions.map((pos) => (
                      <tr key={pos.ticket} className="hover:bg-white/[0.02]">
                        <td className="py-2 px-3 text-[#8EA2BF]">#{pos.ticket}</td>
                        <td className="py-2 px-3 text-[#F1F6FF] font-semibold">
                          {pos.symbol}
                        </td>
                        <td
                          className={`py-2 px-3 font-semibold ${
                            pos.direction === 'BUY'
                              ? 'text-[#10B981]'
                              : 'text-[#FF8AA3]'
                          }`}
                        >
                          {pos.direction}
                        </td>
                        <td className="py-2 px-3 text-right text-[#F1F6FF]">
                          {pos.volume.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right text-[#F1F6FF]">
                          {pos.openPrice} → {pos.currentPrice}
                        </td>
                        <td className="py-2 px-3 text-right text-[#8EA2BF]">
                          {pos.sl || '—'} / {pos.tp || '—'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-semibold ${
                            pos.profit > 0
                              ? 'text-[#10B981]'
                              : pos.profit < 0
                                ? 'text-[#EF4444]'
                                : 'text-[#F1F6FF]'
                          }`}
                        >
                          {pos.profit >= 0 ? '+' : ''}
                          {pos.profit.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Verified Broker Symbols & Market Watch FP Trading */}
        <div className="rounded-xl bg-[#0B0C10] border border-[#59F6DB]/20 overflow-hidden">
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/5">
            <button
              type="button"
              onClick={() => setShowSymbolsTable((v) => !v)}
              className="flex items-center gap-2 text-xs font-semibold text-[#59F6DB] hover:text-white transition-colors"
            >
              <ShieldCheck className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
              <span>
                {isEn
                  ? 'PU Prime Symbol Verification & Market Watch (Single Source of Truth)'
                  : 'Verifica Simboli MT5 & Market Watch PU Prime (Fonte Unica Broker)'}
              </span>
              {showSymbolsTable ? (
                <ChevronUp className="h-3.5 w-3.5 text-[#8EA2BF]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[#8EA2BF]" aria-hidden="true" />
              )}
            </button>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
              {status?.symbolsSnapshot ? (
                <span
                  className={`px-2 py-0.5 rounded border ${
                    status.symbolsSnapshot.isStale
                      ? 'bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FF8AA3]'
                      : 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7]'
                  }`}
                >
                  {status.symbolsSnapshot.isStale
                    ? 'NON VERIFICATO (Snapshot scaduto >180s)'
                    : `Verificato · ${status.symbolsSnapshot.symbolsCount} simboli · ${Math.round(status.symbolsSnapshot.ageMs / 1000)}s fa`}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF8AA3]">
                  NON VERIFICATO (In attesa di snapshot MT5)
                </span>
              )}
            </div>
          </div>

          {showSymbolsTable && (
            <div className="p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#8EA2BF]">
                  {isEn
                    ? 'Only VERIFIED & TRADABLE broker symbols can be queued to MT5. Others remain educational analysis only.'
                    : 'Solo gli strumenti VERIFICATI e TRADABILI possono inviare ordini a MT5. Gli altri restano in sola analisi didattica.'}
                </span>

                <div className="flex items-center gap-1 rounded-lg bg-[#060A14] p-0.5 border border-white/10">
                  {(['ALL', 'TRADABLE', 'UNAVAILABLE'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSymbolFilter(f)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                        symbolFilter === f
                          ? 'bg-[#59F6DB]/20 text-[#59F6DB] border border-[#59F6DB]/40'
                          : 'text-[#8EA2BF] hover:text-white'
                      }`}
                    >
                      {f === 'ALL'
                        ? isEn
                          ? 'All'
                          : 'Tutti'
                        : f === 'TRADABLE'
                          ? isEn
                            ? 'Tradable'
                            : 'Tradabili MT5'
                          : isEn
                            ? 'Unavailable'
                            : 'Non Disponibili'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto max-h-64 overflow-y-auto rounded-lg border border-white/10 bg-[#060A14]">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 bg-[#0A1120] z-10 border-b border-white/10 text-[#8EA2BF]">
                    <tr>
                      <th className="py-2 px-2.5">Strumento Sito</th>
                      <th className="py-2 px-2.5">Simbolo MT5 PU Prime</th>
                      <th className="py-2 px-2 text-center">Presente</th>
                      <th className="py-2 px-2 text-center">Market Watch</th>
                      <th className="py-2 px-2 text-center">Tradabile</th>
                      <th className="py-2 px-2 text-right">Spread</th>
                      <th className="py-2 px-2 text-right">Tick Bid / Ask</th>
                      <th className="py-2 px-2.5">Stato Operativo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                    {(status?.siteSymbolMappings ?? [])
                      .filter((m) => {
                        if (symbolFilter === 'TRADABLE') return m.status === 'VERIFIED_TRADABLE';
                        if (symbolFilter === 'UNAVAILABLE') return m.status !== 'VERIFIED_TRADABLE';
                        return true;
                      })
                      .map((m) => {
                        const isOk = m.status === 'VERIFIED_TRADABLE';
                        const isWarn = m.status === 'MARKET_CLOSED' || m.status === 'MARKET_WATCH_DISABLED';
                        return (
                          <tr
                            key={m.appSymbol}
                            className={!isOk ? 'bg-[#EF4444]/[0.04] hover:bg-[#EF4444]/[0.08]' : 'hover:bg-white/[0.02]'}
                            title={m.reason || m.statusLabel}
                          >
                            <td className="py-1.5 px-2.5 font-semibold text-[#F1F6FF]">{m.appSymbol}</td>
                            <td className="py-1.5 px-2.5 text-[#59F6DB]">
                              {m.brokerSymbol || <span className="text-[#8EA2BF]">—</span>}
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              {m.presentOnBroker ? (
                                <span className="text-[#6EE7B7]">Sì</span>
                              ) : (
                                <span className="text-[#FF8AA3]">No</span>
                              )}
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              {m.inMarketWatch ? (
                                <span className="text-[#6EE7B7]">Sì</span>
                              ) : (
                                <span className="text-[#FF8AA3]">No</span>
                              )}
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              {m.isTradable ? (
                                <span className="text-[#6EE7B7]">Sì</span>
                              ) : (
                                <span className="text-[#FF8AA3]">No</span>
                              )}
                            </td>
                            <td className="py-1.5 px-2 text-right text-[#8EA2BF]">
                              {m.presentOnBroker ? `${m.spread} pt` : '—'}
                            </td>
                            <td className="py-1.5 px-2 text-right text-[#F1F6FF]">
                              {m.bid > 0 ? `${m.bid.toFixed(m.digits)} / ${m.ask.toFixed(m.digits)}` : '—'}
                            </td>
                            <td className="py-1.5 px-2.5">
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  isOk
                                    ? 'bg-[#10B981]/15 text-[#6EE7B7] border border-[#10B981]/30'
                                    : isWarn
                                      ? 'bg-[#F59E0B]/15 text-[#FCD34D] border border-[#F59E0B]/30'
                                      : 'bg-[#EF4444]/15 text-[#FF8AA3] border border-[#EF4444]/35'
                                }`}
                              >
                                {isOk
                                  ? 'VERIFICATO MT5'
                                  : m.status === 'UNVERIFIED_OFFLINE'
                                    ? 'NON VERIFICATO'
                                    : m.status === 'NOT_FOUND_ON_BROKER'
                                      ? 'NON DISPONIBILE SU MT5 (Solo Analisi)'
                                      : m.statusLabel}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Recent MT5 Execution Queue + Anti-Accumulation Controls */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium text-[#8EA2BF] font-mono tabular-nums">
              {isEn
                ? `MT5 Queue (${status?.pendingCount ?? 0} pending · ${status?.dispatchedCount ?? 0} dispatched · ${status?.expiredCount ?? 0} expired)`
                : `Coda Comandi MT5 (Pending: ${status?.pendingCount ?? 0} · Dispatched: ${status?.dispatchedCount ?? 0} · Scaduti: ${status?.expiredCount ?? 0})`}
            </div>

            {status && status.recentCommands.length > 0 && (
              <div className="flex items-center gap-2">
                {!confirmClearQueue ? (
                  <button
                    type="button"
                    disabled={mt5.actionBusy}
                    onClick={() => setConfirmClearQueue(true)}
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 hover:border-[#EF4444] text-[11px] font-medium text-[#FF8AA3] inline-flex items-center gap-1"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>{isEn ? 'Clear MT5 Queue' : 'Svuota coda comandi MT5'}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-[#FF8AA3] font-medium">
                      {isEn ? 'Confirm?' : 'Confermi svuotamento?'}
                    </span>
                    <button
                      type="button"
                      disabled={mt5.actionBusy}
                      onClick={() => void handleConfirmClearQueue()}
                      className="px-2.5 py-1 rounded bg-[#EF4444] text-white font-semibold"
                    >
                      {isEn ? 'Yes, clear' : 'Sì, svuota'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearQueue(false)}
                      className="px-2 py-1 rounded bg-white/10 text-[#8EA2BF]"
                    >
                      {isEn ? 'Cancel' : 'Annulla'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {queueClearedFeedback && (
            <div className="text-[11px] text-[#6EE7B7] font-medium">{queueClearedFeedback}</div>
          )}

          {status && status.recentCommands.length > 0 && (
            <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
              {status.recentCommands.slice(0, 12).map((cmd) => (
                <div
                  key={cmd.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-1.5 px-3 rounded-lg bg-[#060A14] border border-white/5 text-[11px] font-mono tabular-nums"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="text-[#59F6DB] font-semibold">
                      {cmd.action}
                    </span>
                    <span className="text-[#F1F6FF]">
                      {cmd.mt5Symbol} ({cmd.direction} {cmd.lots})
                    </span>
                    {cmd.ticket && (
                      <span className="text-[#8EA2BF]">#{cmd.ticket}</span>
                    )}
                    {cmd.errorMessage && (
                      <span className="text-[#FF8AA3] truncate max-w-[260px]" title={cmd.errorMessage}>
                        {cmd.errorMessage}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={
                        cmd.status === 'EXECUTED'
                          ? 'text-[#10B981]'
                          : cmd.status === 'FAILED'
                            ? 'text-[#FF8AA3]'
                            : cmd.status === 'EXPIRED'
                              ? 'text-[#F59E0B]'
                              : 'text-[#59F6DB]'
                      }
                    >
                      {cmd.status}
                    </span>
                    <span className="text-[#8EA2BF]">
                      {cmd.updatedAtIso.slice(11, 19)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Expandable Step-by-Step PC MT5 / FP Trading Setup & Market Watch Troubleshooting Guide */}
        <div className="rounded-xl bg-[#0B0C10] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-[#F1F6FF] hover:bg-white/[0.02] transition-colors"
          >
            <span className="inline-flex items-center gap-2 text-[#59F6DB]">
              <BookOpen className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
              <span>Guida Operativa MT5 &amp; Market Watch PU Prime (PC e App Mobile)</span>
            </span>
            {showGuide ? (
              <ChevronUp className="h-4 w-4 text-[#8EA2BF]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#8EA2BF]" aria-hidden="true" />
            )}
          </button>

          {showGuide && (
            <div className="px-4 pb-4 pt-1 border-t border-white/5 text-xs text-[#8EA2BF] space-y-2.5 leading-relaxed">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#060A14] border border-white/5 p-3 space-y-1.5">
                  <div className="font-semibold text-[#F1F6FF]">Market Watch su MT5 PC &amp; App Mobile PU Prime:</div>
                  <p><strong>• MT5 PC (Desktop):</strong> Apri la finestra <em>Market Watch (Vista del Mercato)</em>, fai <strong>tasto destro → Mostra tutto</strong> (oppure premi <code>Ctrl+U</code> per aprire l&apos;elenco Simboli e abilitare XAUUSD, NAS100, DJ30, USOUSD, GER40 con il suffisso esatto del tuo conto PU Prime).</p>
                  <p><strong>• App MT5 Mobile (iOS/Android):</strong> Nella scheda <em>Quotazioni</em> premi il pulsante <code>+</code> in alto, cerca il nome esatto su PU Prime (es. <code>XAUUSD</code> o <code>EURUSD</code>) e aggiungilo ai preferiti.</p>
                  <p className="text-[#FCD34D]"><strong>• Nota critica:</strong> Aggiungere un simbolo al Market Watch non basta se il tipo di conto PU Prime non lo rende tradabile (es. modalità <em>Disabled</em> o <em>Close-Only</em>). L&apos;EA sincronizza i simboli reali ogni 30s e blocca a monte qualsiasi ordine non tradabile.</p>
                </div>
                <div className="rounded-lg bg-[#060A14] border border-white/5 p-3 space-y-1.5">
                  <div className="font-semibold text-[#FCD34D]">Continuità H24, Scadenza Coda &amp; EA Multi-Mercato:</div>
                  <p>1) Applica <code>APMTradingLab_MT5_Bridge.mq5</code> v1.21 su <strong>UN SOLO grafico</strong> (es. EURUSD M1) con WebRequest consentito e <em>Algo Trading</em> attivo.</p>
                  <p>2) A PC spento/MT5 chiuso i comandi scadono dopo <strong>90s</strong> (<code>EXPIRED</code>) e gli ordini non partono in ritardo alla riapertura.</p>
                  <p>3) Gli errori broker (es. <code>10014 Volume non valido</code>, <code>10017 Trading disabilitato</code>, <code>10018 Mercato chiuso</code>, <code>10027 Algo Trading disattivato</code>) vengono tradotti direttamente in italiano nel Journal.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
