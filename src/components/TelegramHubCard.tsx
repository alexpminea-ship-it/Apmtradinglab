import React, { useEffect, useState } from 'react';
import { Activity, Clock, Radio, RefreshCw, Send, Trash2 } from 'lucide-react';
import {
  broadcastTelegramDailyReport,
  broadcastTelegramSignal,
  clearTelegramLogs,
  detectTelegramChats,
  fetchTelegramLogs,
  fetchTelegramStatus,
  updateTelegramConfig,
  type DiscoveredTelegramChat,
  type TelegramActionLogItem,
  type TelegramSignalSource,
  type TelegramStatusResponse,
} from '../services/telegramService';
import type { MarketAsset, OwnerBotTrade } from '../types/trading';
import type { OwnerMt5Controller } from '../hooks/useOwnerAutoBot';

interface TelegramHubCardProps {
  assets: MarketAsset[];
  closedTrades: OwnerBotTrade[];
  mt5: OwnerMt5Controller;
  testSymbol?: string;
  inputIdPrefix?: string;
}

export const TelegramHubCard: React.FC<TelegramHubCardProps> = ({
  assets,
  closedTrades,
  mt5,
  testSymbol = 'XAUUSD',
  inputIdPrefix = 'telegram',
}) => {
  const [telegramStatus, setTelegramStatus] = useState<TelegramStatusResponse | null>(null);
  const [telegramLogs, setTelegramLogs] = useState<TelegramActionLogItem[]>([]);
  const [telegramTesting, setTelegramTesting] = useState(false);
  const [telegramTestMsg, setTelegramTestMsg] = useState('');
  const [channelDraft, setChannelDraft] = useState('@apmtradinglab');
  const [channelSaving, setChannelSaving] = useState(false);
  const [channelSaveMsg, setChannelSaveMsg] = useState('');
  const [discoveredChats, setDiscoveredChats] = useState<DiscoveredTelegramChat[]>([]);
  const [detectingChats, setDetectingChats] = useState(false);
  const [sendingDaily, setSendingDaily] = useState(false);

  const normalizedTestSymbol = testSymbol.trim().toUpperCase() || 'XAUUSD';

  const loadTelegramData = async () => {
    try {
      const status = await fetchTelegramStatus();
      setTelegramStatus(status);
      if (status.config?.channelId) {
        setChannelDraft(status.config.channelId);
      }
      const logs = await fetchTelegramLogs();
      setTelegramLogs(logs);
    } catch {
      setTelegramStatus({ connected: false, error: 'Errore di connessione' });
    }
  };

  useEffect(() => {
    void loadTelegramData();
    const interval = window.setInterval(() => {
      void fetchTelegramLogs().then(setTelegramLogs);
      void fetch('/api/telegram/config', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { config?: TelegramStatusResponse['config']; queuedCount?: number } | null) => {
          if (!data) return;
          setTelegramStatus((prev) =>
            prev
              ? {
                  ...prev,
                  ...(data.config ? { config: data.config } : {}),
                  ...(typeof data.queuedCount === 'number' ? { queuedCount: data.queuedCount } : {}),
                }
              : prev
          );
        })
        .catch(() => undefined);
    }, 10_000);
    return () => window.clearInterval(interval);
  }, []);

  const handleUpdatePacing = async (patch: {
    minSignalIntervalMinutes?: number;
    symbolCooldownMinutes?: number;
    maxSignalsPerHour?: number;
    maxSignalsPerDay?: number;
  }) => {
    try {
      const updated = await updateTelegramConfig(patch);
      setTelegramStatus((prev) => (prev ? { ...prev, config: updated } : prev));
      setChannelSaveMsg('✅ Ritmo segnali aggiornato');
      setTimeout(() => setChannelSaveMsg(''), 3000);
    } catch (err) {
      setChannelSaveMsg(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleUpdateSignalSource = async (signalSource: TelegramSignalSource) => {
    try {
      const updated = await updateTelegramConfig({ signalSource });
      setTelegramStatus((prev) => (prev ? { ...prev, config: updated } : prev));
      const label =
        signalSource === 'preview_only'
          ? 'Solo Anteprima Bot Demo'
          : signalSource === 'owner_bots'
            ? 'Solo Bot Owner'
            : 'Tutti i Bot';
      setChannelSaveMsg(`✅ Sorgente segnali: ${label}`);
      setTimeout(() => setChannelSaveMsg(''), 3500);
    } catch (err) {
      setChannelSaveMsg(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleSaveChannel = async () => {
    if (!channelDraft.trim()) return;
    setChannelSaving(true);
    setChannelSaveMsg('');
    try {
      const updated = await updateTelegramConfig({ channelId: channelDraft.trim() });
      setChannelSaveMsg('✅ Canale/Chat salvato con successo!');
      setTelegramStatus((prev) => (prev ? { ...prev, config: updated } : prev));
      setTimeout(() => setChannelSaveMsg(''), 4000);
    } catch (err) {
      setChannelSaveMsg(`❌ ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setChannelSaving(false);
    }
  };

  const handleDetectChats = async () => {
    setDetectingChats(true);
    try {
      const chats = await detectTelegramChats();
      setDiscoveredChats(chats);
      if (chats.length === 0) {
        setChannelSaveMsg(
          'Nessuna chat recente trovata. Invia un messaggio o /start a @APMTradingLabBot su Telegram.'
        );
        setTimeout(() => setChannelSaveMsg(''), 5000);
      }
    } catch (err) {
      setChannelSaveMsg(`❌ Errore rilevamento chat: ${String(err)}`);
    } finally {
      setDetectingChats(false);
    }
  };

  const handleSelectChat = (chatId: string) => {
    setChannelDraft(chatId);
    void updateTelegramConfig({ channelId: chatId }).then((updated) => {
      setTelegramStatus((prev) => (prev ? { ...prev, config: updated } : prev));
      setChannelSaveMsg(`✅ Collegato a ${chatId}`);
      setTimeout(() => setChannelSaveMsg(''), 4000);
    });
  };

  const handleClearLogs = async () => {
    await clearTelegramLogs();
    setTelegramLogs([]);
  };

  const handleTestTelegram = async () => {
    setTelegramTesting(true);
    setTelegramTestMsg('');
    try {
      const liveAsset =
        assets.find((a) => a.symbol.toUpperCase() === normalizedTestSymbol) ??
        assets.find((a) => a.symbol === 'XAUUSD');
      const targetSym = liveAsset?.symbol || normalizedTestSymbol;
      const mt5Match = mt5.status?.siteSymbolMappings?.find(
        (m) => m.appSymbol.toUpperCase() === targetSym.toUpperCase() && m.bid > 0 && m.ask > 0
      );
      const direction: 'Rialzista' | 'Ribassista' =
        liveAsset?.bias === 'Ribassista' ? 'Ribassista' : 'Rialzista';
      const axiEntry = mt5Match
        ? direction === 'Rialzista'
          ? mt5Match.ask
          : mt5Match.bid
        : liveAsset?.price && liveAsset.price > 0
          ? liveAsset.price
          : undefined;
      const res = await broadcastTelegramSignal({
        symbol: targetSym,
        market: liveAsset?.category || 'Metalli',
        timeframe: '5m',
        direction,
        entryPrice: axiEntry,
        plannedRR: 2.0,
        rationale: `Test segnale live FP Trading (${targetSym})`,
        chatId: channelDraft.trim() || undefined,
      });
      if (res.success) {
        setTelegramTestMsg(`✅ Segnale test ${targetSym} inviato con successo su Telegram!`);
      } else {
        setTelegramTestMsg(`❌ ${res.error || "Errore sconosciuto durante l'invio"}`);
      }
      const logs = await fetchTelegramLogs();
      setTelegramLogs(logs);
    } catch (err) {
      setTelegramTestMsg(`❌ Errore: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setTelegramTesting(false);
    }
  };

  const handleSendDailyReport = async () => {
    setSendingDaily(true);
    try {
      const wins = closedTrades.filter((t) => t.pnlEur > 0).length;
      const losses = closedTrades.filter((t) => t.pnlEur < 0).length;
      const netPnl = closedTrades.reduce((acc, t) => acc + t.pnlEur, 0);
      const total = closedTrades.length;
      const winRate = total > 0 ? (wins / total) * 100 : 0;

      const res = await broadcastTelegramDailyReport({
        totalTrades: total,
        wins,
        losses,
        netPnlEur: netPnl,
        winRatePct: winRate,
        chatId: channelDraft.trim() || undefined,
      });

      if (res.success) {
        setTelegramTestMsg('✅ Resoconto giornaliero inviato su Telegram!');
      } else {
        setTelegramTestMsg(`❌ ${res.error || 'Invio resoconto fallito'}`);
      }
      const logs = await fetchTelegramLogs();
      setTelegramLogs(logs);
    } catch (err) {
      setTelegramTestMsg(`❌ Errore: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSendingDaily(false);
    }
  };

  const activeSignalSource: TelegramSignalSource =
    telegramStatus?.config?.signalSource ?? 'preview_only';
  const activeMinInterval = telegramStatus?.config?.minSignalIntervalMinutes ?? 2;
  const activeSymbolCooldown = telegramStatus?.config?.symbolCooldownMinutes ?? 2;
  const activeMaxPerHour = telegramStatus?.config?.maxSignalsPerHour ?? 30;
  const activeMaxPerDay = telegramStatus?.config?.maxSignalsPerDay ?? 300;
  const channelInputId = `${inputIdPrefix}-channel-input`;

  return (
    <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-3.5 sm:p-4 space-y-4 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-[#F1F6FF] uppercase tracking-wider flex items-center gap-1.5 min-w-0">
          <Send className="h-3.5 w-3.5 text-[#6EE7B7] shrink-0" aria-hidden="true" />
          <span className="truncate">Telegram Bot Broadcast Hub &amp; Feedback</span>
        </h4>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadTelegramData()}
            title="Aggiorna stato e log Telegram"
            className="p-1 rounded-md text-[#8EA2BF] hover:text-[#F1F6FF] hover:bg-white/5 transition-colors"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
          </button>
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded-full inline-flex items-center gap-1 whitespace-nowrap ${
              telegramStatus?.connected
                ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/30'
                : 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                telegramStatus?.connected ? 'bg-[#10B981] animate-pulse' : 'bg-amber-400'
              }`}
            />
            {telegramStatus?.connected ? 'Online (Token Attivo)' : 'Verifica Token...'}
          </span>
        </div>
      </div>

      <div className="text-[11px] text-[#8EA2BF] space-y-1.5 bg-[#060A14] p-2.5 rounded-lg border border-white/5">
        <div className="flex flex-wrap items-center justify-between gap-1 font-mono">
          <span>Bot:</span>
          <span className="text-[#F1F6FF] font-medium break-all text-right">
            {telegramStatus?.botName || 'APM Trading Lab Signals'} (@
            {telegramStatus?.botUsername || 'APMTradingLabBot'})
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1 font-mono">
          <span>Canale Default:</span>
          <span className="text-[#6EE7B7] font-semibold">
            {telegramStatus?.config?.channelId || '@apmtradinglab'}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1 font-mono">
          <span>Token:</span>
          <span className="text-[#59F6DB] break-all text-right">
            {telegramStatus?.tokenMasked || '9061237694:..._w'}
          </span>
        </div>
      </div>

      {/* Channel/Chat Configuration */}
      <div className="space-y-2">
        <label
          htmlFor={channelInputId}
          className="text-[11px] font-medium text-[#F1F6FF] flex flex-wrap items-center justify-between gap-1"
        >
          <span>Canale o Chat Telegram Destinatario:</span>
          {channelSaveMsg && (
            <span className="text-[10px] text-[#59F6DB] font-mono">{channelSaveMsg}</span>
          )}
        </label>
        <div className="flex flex-wrap sm:flex-nowrap gap-2">
          <input
            id={channelInputId}
            type="text"
            value={channelDraft}
            onChange={(e) => setChannelDraft(e.target.value)}
            placeholder="@apmtradinglab oppure ID (es. -1001234567890)"
            className="min-w-0 flex-1 basis-full sm:basis-auto min-h-[36px] px-3 py-1 rounded-lg bg-[#060A14] border border-white/10 text-xs font-mono text-[#F1F6FF] placeholder-[#6B6A65] focus:outline-none focus:border-[#59F6DB]/50"
          />
          <button
            type="button"
            onClick={handleSaveChannel}
            disabled={channelSaving || !channelDraft.trim()}
            className="min-h-[36px] px-3.5 py-1 rounded-lg bg-[#59F6DB]/20 border border-[#59F6DB]/50 hover:bg-[#59F6DB]/30 text-xs font-semibold text-[#59F6DB] transition-colors disabled:opacity-50 shrink-0"
          >
            {channelSaving ? 'Salvataggio...' : 'Salva'}
          </button>
          <button
            type="button"
            onClick={handleDetectChats}
            disabled={detectingChats}
            title="Cerca chat e canali recenti dove hai inviato messaggi al bot"
            className="min-h-[36px] px-3 py-1 rounded-lg bg-[#060A14] border border-white/10 hover:border-white/20 text-xs text-[#8EA2BF] hover:text-[#F1F6FF] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
          >
            <Radio
              className={`h-3 w-3 text-[#6EE7B7] ${detectingChats ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Rileva Chat</span>
          </button>
        </div>

        {discoveredChats.length > 0 && (
          <div className="p-2 rounded-lg bg-[#060A14] border border-[#6EE7B7]/20 space-y-1">
            <span className="text-[10px] text-[#8EA2BF]">Chat rilevate di recente:</span>
            <div className="flex flex-wrap gap-1.5">
              {discoveredChats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectChat(c.id)}
                  className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#6EE7B7]/10 text-[#6EE7B7] border border-[#6EE7B7]/30 hover:bg-[#6EE7B7]/20 transition-colors"
                >
                  {c.title} ({c.type})
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-[10px] text-[#6B6A65] leading-relaxed">
          💡 <strong className="text-[#8EA2BF]">Canale predefinito:</strong>{' '}
          <code className="text-[#59F6DB]">@apmtradinglab</code>. Assicurati che{' '}
          <code className="text-[#59F6DB]">@APMTradingLabBot</code> sia Amministratore con
          permesso di pubblicare nel canale.
        </p>
      </div>

      {/* Active Telegram Signal Source Filter */}
      <div className="rounded-lg bg-[#060A14] border border-[#38BDF8]/25 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#7DD3FC]">
            Sorgente Segnali Collegata a Telegram
          </span>
          <span className="text-[10px] font-mono text-[#8EA2BF]">
            {activeSignalSource === 'preview_only'
              ? 'Attivo: Solo Anteprima Bot Demo'
              : activeSignalSource === 'owner_bots'
                ? 'Attivo: Solo Bot Owner'
                : 'Attivo: Tutti i Bot'}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'preview_only', label: 'Solo Anteprima Bot Demo' },
              { id: 'owner_bots', label: 'Solo Bot Owner' },
              { id: 'all', label: 'Tutti i Bot' },
            ] as Array<{ id: TelegramSignalSource; label: string }>
          ).map((opt) => {
            const selected = activeSignalSource === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleUpdateSignalSource(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold border transition-colors ${
                  selected
                    ? 'bg-[#38BDF8]/20 border-[#38BDF8]/60 text-[#BAE6FD]'
                    : 'bg-[#080E1B] border-white/10 text-[#8EA2BF] hover:text-[#F1F6FF]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-[#8EA2BF] leading-relaxed">
          Quando è selezionato <strong className="text-[#BAE6FD]">Solo Anteprima Bot Demo</strong>,
          il bot Telegram pubblica esclusivamente le aperture e chiusure del pannello Anteprima Bot
          (sessione Owner) e filtra i segnali degli altri bot. I test manuali restano sempre attivi.
        </p>
      </div>

      {/* Anti-Spam Signal Pacing Control */}
      <div className="rounded-lg bg-[#060A14] border border-[#59F6DB]/20 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#59F6DB]">
            Ritmo Segnali Anti-Spam (Segnali Seguibili)
          </span>
          <span className="text-[10px] font-mono text-[#8EA2BF]">
            Segnali: 1 ogni {activeMinInterval}m · Max {activeMaxPerHour}/ora · Aggiornamenti: SEMPRE
          </span>
        </div>

        {/* Quick Anti-Spam Presets */}
        <div className="flex flex-wrap gap-1.5">
          {[
            {
              label: 'Default (Ogni 2m · Aggiornamenti Sempre)',
              minSignalIntervalMinutes: 2,
              symbolCooldownMinutes: 2,
              maxSignalsPerHour: 30,
              maxSignalsPerDay: 300,
            },
            {
              label: 'Veloce (5m · 12/ora)',
              minSignalIntervalMinutes: 5,
              symbolCooldownMinutes: 5,
              maxSignalsPerHour: 12,
              maxSignalsPerDay: 120,
            },
            {
              label: 'Bilanciato (10m · 6/ora)',
              minSignalIntervalMinutes: 10,
              symbolCooldownMinutes: 15,
              maxSignalsPerHour: 6,
              maxSignalsPerDay: 60,
            },
            {
              label: 'Calmo (15m · 4/ora)',
              minSignalIntervalMinutes: 15,
              symbolCooldownMinutes: 30,
              maxSignalsPerHour: 4,
              maxSignalsPerDay: 30,
            },
          ].map((preset) => {
            const isSelected =
              activeMinInterval === preset.minSignalIntervalMinutes &&
              activeMaxPerHour === preset.maxSignalsPerHour &&
              activeMaxPerDay === preset.maxSignalsPerDay;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  void handleUpdatePacing({
                    minSignalIntervalMinutes: preset.minSignalIntervalMinutes,
                    symbolCooldownMinutes: preset.symbolCooldownMinutes,
                    maxSignalsPerHour: preset.maxSignalsPerHour,
                    maxSignalsPerDay: preset.maxSignalsPerDay,
                  })
                }
                className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold border transition-colors ${
                  isSelected
                    ? 'bg-[#10B981]/20 border-[#10B981]/60 text-[#6EE7B7]'
                    : 'bg-[#080E1B] border-white/10 text-[#8EA2BF] hover:text-[#F1F6FF]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="space-y-1">
            <span className="text-[10px] text-[#8EA2BF] block">Via libera segnali ogni:</span>
            <div className="flex flex-wrap gap-1">
              {[1, 2, 5, 10, 15].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() =>
                    void handleUpdatePacing({
                      minSignalIntervalMinutes: mins,
                      symbolCooldownMinutes: mins,
                    })
                  }
                  className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold border transition-colors ${
                    activeMinInterval === mins
                      ? 'bg-[#59F6DB]/25 border-[#59F6DB] text-[#59F6DB]'
                      : 'bg-[#080E1B] border-white/10 text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] text-[#8EA2BF] block">Massimo segnali/ora:</span>
            <div className="flex flex-wrap gap-1">
              {[6, 12, 30, 60].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => void handleUpdatePacing({ maxSignalsPerHour: cap })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border transition-colors ${
                    activeMaxPerHour === cap
                      ? 'bg-[#59F6DB]/25 border-[#59F6DB] text-[#59F6DB]'
                      : 'bg-[#080E1B] border-white/10 text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {cap}/ora
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] text-[#8EA2BF] block">Massimo segnali/giorno:</span>
            <div className="flex flex-wrap gap-1">
              {[30, 60, 120, 300].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => void handleUpdatePacing({ maxSignalsPerDay: cap })}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold border transition-colors ${
                    activeMaxPerDay === cap
                      ? 'bg-[#59F6DB]/25 border-[#59F6DB] text-[#59F6DB]'
                      : 'bg-[#080E1B] border-white/10 text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {cap}/gg
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="text-[10px] font-mono text-[#6EE7B7]/85">
          Cooldown simbolo: {activeSymbolCooldown}m · Coda automatica attiva (
          {telegramStatus?.queuedCount ?? 0} in attesa) · Aggiornamenti chiusura (TP/SL): sempre inviati.
        </div>
      </div>

      {/* Test & Trigger Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={handleTestTelegram}
          disabled={telegramTesting}
          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 hover:border-[#10B981] text-[11px] font-semibold text-[#6EE7B7] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {telegramTesting
              ? 'Invio in corso...'
              : `Invia Test Segnale (${normalizedTestSymbol})`}
          </span>
        </button>

        <button
          type="button"
          onClick={handleSendDailyReport}
          disabled={sendingDaily}
          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/40 hover:border-[#59F6DB] text-[11px] font-semibold text-[#59F6DB] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{sendingDaily ? 'Invio resoconto...' : 'Invia Resoconto Giornaliero'}</span>
        </button>
      </div>

      {telegramTestMsg && (
        <div className="text-[11px] font-mono px-3 py-2 rounded-lg bg-[#060A14] border border-white/10 text-[#59F6DB] leading-relaxed">
          {telegramTestMsg}
        </div>
      )}

      {/* Telegram Action Logs Feedback Panel (Chronological) */}
      <div className="space-y-2 pt-2 border-t border-white/5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#F1F6FF] uppercase tracking-wider flex items-center gap-1 min-w-0">
            <Activity className="h-3 w-3 text-[#59F6DB] shrink-0" aria-hidden="true" />
            <span className="truncate">Pannello Feedback Azioni Bot (Cronologico)</span>
          </span>
          {telegramLogs.length > 0 && (
            <button
              type="button"
              onClick={handleClearLogs}
              title="Svuota registro"
              className="text-[10px] text-[#8EA2BF] hover:text-[#EF4444] inline-flex items-center gap-1 transition-colors shrink-0"
            >
              <Trash2 className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Svuota</span>
            </button>
          )}
        </div>

        {telegramLogs.length === 0 ? (
          <div className="text-center py-3 px-2 rounded-lg bg-[#060A14] border border-white/5 text-[11px] text-[#6B6A65]">
            Nessuna azione Telegram registrata. I segnali inviati dai bot appariranno qui in
            ordine cronologico con data, ora ed esito.
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1 font-mono text-[11px]">
            {telegramLogs.map((log) => (
              <div
                key={log.id}
                className="p-2 rounded-lg bg-[#060A14] border border-white/5 flex flex-col gap-1 hover:border-[#59F6DB]/20 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        log.status === 'SUCCESS'
                          ? 'bg-[#10B981]/20 text-[#10B981]'
                          : log.status === 'QUEUED'
                            ? 'bg-sky-500/20 text-sky-300'
                            : log.status === 'THROTTLED'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-[#EF4444]/20 text-[#EF4444]'
                      }`}
                    >
                      {log.status === 'SUCCESS'
                        ? 'OK'
                        : log.status === 'QUEUED'
                          ? 'CODA'
                          : log.status === 'THROTTLED'
                            ? 'PAUSA'
                            : 'ERR'}
                    </span>
                    <span className="text-[#F1F6FF] font-semibold">{log.symbol}</span>
                    <span className="text-[10px] text-[#8EA2BF]">[{log.actionType}]</span>
                  </div>
                  <span className="text-[10px] text-[#6B6A65]">
                    {log.timestampIso ? log.timestampIso.slice(0, 19).replace('T', ' ') : ''}
                  </span>
                </div>
                <div className="text-[10px] text-[#F1F6FF] break-words">{log.summary}</div>
                {log.details && (
                  <div className="text-[9px] text-[#8EA2BF] break-words">{log.details}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
