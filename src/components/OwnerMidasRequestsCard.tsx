import React, { useCallback, useEffect, useState } from 'react';
import { Check, ExternalLink, RefreshCw, Save, ShieldCheck, X } from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import { MIDAS_LOGO_URL } from './MidasSignalRoomBanner';

interface MidasRequestItem {
  chatId: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  status: 'awaiting_proof' | 'pending_review' | 'approved' | 'rejected';
  proofNote?: string;
  hasPhoto?: boolean;
  submittedAtIso: string;
  updatedAtIso: string;
}

interface MidasRequestsResponse {
  success: boolean;
  botUsername: string;
  botDeepLink: string;
  ownerChatId: string;
  hasOwnerChatId: boolean;
  pollingActive: boolean;
  lastPollError: string;
  requests: MidasRequestItem[];
}

interface OwnerMidasRequestsCardProps {
  lang: AppLanguage;
  readOnly?: boolean;
}

export const OwnerMidasRequestsCard: React.FC<OwnerMidasRequestsCardProps> = ({
  lang,
  readOnly = false,
}) => {
  const isEn = lang === 'en';
  const [data, setData] = useState<MidasRequestsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [ownerChatDraft, setOwnerChatDraft] = useState('');
  const [savingChatId, setSavingChatId] = useState(false);
  const [busyChatId, setBusyChatId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const resp = await fetch('/api/telegram/midas-requests');
      const json = (await resp.json()) as MidasRequestsResponse;
      if (json.success) {
        setData(json);
        setOwnerChatDraft((prev) => prev || json.ownerChatId || '');
      }
    } catch {
      setErrorMsg(
        isEn
          ? 'Unable to load Telegram requests right now.'
          : 'Impossibile caricare le richieste Telegram in questo momento.'
      );
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleSaveOwnerChatId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSavingChatId(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const resp = await fetch('/api/telegram/midas-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerChatId: ownerChatDraft.trim() }),
      });
      const json = (await resp.json()) as { success?: boolean; error?: string };
      if (!resp.ok || !json.success) {
        setErrorMsg(json.error || 'Errore salvataggio Chat ID.');
      } else {
        setStatusMsg(
          isEn
            ? 'Telegram Owner Chat ID saved.'
            : 'Chat ID Telegram Owner salvato: riceverai le richieste con pulsanti Approva/Rifiuta.'
        );
        await loadRequests();
      }
    } catch {
      setErrorMsg('Errore di rete durante il salvataggio.');
    } finally {
      setSavingChatId(false);
    }
  };

  const handleDecision = async (chatId: string, action: 'approve' | 'reject') => {
    if (readOnly) return;
    setBusyChatId(chatId);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const resp = await fetch(`/api/telegram/midas-requests/${encodeURIComponent(chatId)}/${action}`, {
        method: 'POST',
      });
      const json = (await resp.json()) as { success?: boolean; error?: string };
      if (!resp.ok || !json.success) {
        setErrorMsg(json.error || 'Operazione non riuscita.');
      } else {
        setStatusMsg(
          action === 'approve'
            ? `Link privato MIDAS MARKET inviato su Telegram a ${chatId}.`
            : `Richiesta rifiutata per ${chatId}.`
        );
        await loadRequests();
      }
    } catch {
      setErrorMsg('Errore di rete durante la risposta su Telegram.');
    } finally {
      setBusyChatId(null);
    }
  };

  const requests = data?.requests ?? [];
  const pendingCount = requests.filter((r) => r.status === 'pending_review').length;
  const approvedCount = requests.filter((r) => r.status === 'approved').length;

  return (
    <div className="rounded-xl bg-[#060A14] border border-[#59F6DB]/35 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-11 w-11 shrink-0 rounded-xl bg-black border border-[#59F6DB]/45 overflow-hidden">
            <img src={MIDAS_LOGO_URL} alt="MIDAS MARKET" className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#F1F6FF] flex flex-wrap items-center gap-2">
              <span>Richieste Sala MIDAS MARKET (Bot Telegram)</span>
              <span className="font-mono text-[11px] font-normal text-[#59F6DB]">
                {pendingCount} in attesa · {approvedCount} approvati
              </span>
            </h3>
            <p className="text-xs text-[#A3B4CD] mt-0.5">
              Il bot non invia segnali automatici nella sala: invia solo istruzioni (€300 consigliato · €500 = 100% bonus) e il link privato dopo la tua approvazione.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {data?.botDeepLink && (
            <a
              href={data.botDeepLink}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0E1728] border border-white/[0.12] hover:border-[#59F6DB]/50 text-xs font-medium text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Bot MIDAS MARKET</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            onClick={() => void loadRequests()}
            disabled={loading}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0E1728] border border-white/[0.12] hover:border-white/25 text-xs font-medium text-[#A3B4CD] inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Aggiorna</span>
          </button>
        </div>
      </div>

      {!readOnly && (
        <form
          onSubmit={handleSaveOwnerChatId}
          className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-3 flex flex-col sm:flex-row sm:items-end gap-3"
        >
          <div className="flex-1 min-w-0 space-y-1">
            <label htmlFor="midas-owner-chat-id" className="text-[11px] font-medium text-[#A3B4CD] flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>Telegram Owner Chat ID (per approvare anche da Telegram con 1 clic)</span>
            </label>
            <input
              id="midas-owner-chat-id"
              type="text"
              value={ownerChatDraft}
              onChange={(e) => setOwnerChatDraft(e.target.value)}
              placeholder="Es. 123456789 (numerico, puoi ottenerlo da @userinfobot)"
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#060B15] border border-white/[0.10] text-xs font-mono text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            />
          </div>
          <button
            type="submit"
            disabled={savingChatId}
            className="min-h-[38px] px-4 py-1.5 rounded-lg gold-metallic-btn text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{savingChatId ? 'Salvataggio...' : 'Salva Chat ID'}</span>
          </button>
        </form>
      )}

      {data?.lastPollError && (
        <div className="rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-3 py-2 text-[11px] text-[#FCD34D]">
          Nota collegamento Bot: {data.lastPollError}
        </div>
      )}

      {statusMsg && (
        <div className="rounded-lg bg-[#22C55E]/12 border border-[#22C55E]/30 px-3 py-2 text-xs text-[#57EDC4]">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/30 px-3 py-2 text-xs text-[#FF8AA3]">
          {errorMsg}
        </div>
      )}

      {requests.length === 0 ? (
        <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-4 py-6 text-center text-xs text-[#A3B4CD]">
          Nessuna richiesta ricevuta dal Bot MIDAS MARKET finora. Appena un utente avvia il bot e conferma apertura conto + deposito, apparirà qui.
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] rounded-lg bg-[#0E1728] border border-white/[0.08]">
          {requests.map((req) => {
            const displayName =
              [req.firstName, req.lastName].filter(Boolean).join(' ').trim() ||
              (req.username ? `@${req.username}` : `Chat ${req.chatId}`);
            return (
              <div
                key={req.chatId}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-[#F1F6FF]">{displayName}</span>
                    {req.username && (
                      <span className="font-mono text-[11px] text-[#7DD3FC]">@{req.username}</span>
                    )}
                    <span className="font-mono text-[11px] text-[#A3B4CD]">ID {req.chatId}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        req.status === 'approved'
                          ? 'bg-[#22C55E]/15 text-[#57EDC4] border border-[#22C55E]/30'
                          : req.status === 'rejected'
                            ? 'bg-[#EF4444]/15 text-[#FF8AA3] border border-[#EF4444]/30'
                            : req.status === 'pending_review'
                              ? 'bg-[#F59E0B]/15 text-[#FCD34D] border border-[#F59E0B]/30'
                              : 'bg-white/[0.06] text-[#A3B4CD] border border-white/[0.12]'
                      }`}
                    >
                      {req.status === 'approved'
                        ? 'Link Inviato'
                        : req.status === 'rejected'
                          ? 'Rifiutato'
                          : req.status === 'pending_review'
                            ? 'Da Verificare'
                            : 'Attesa Prova'}
                    </span>
                  </div>
                  <p className="text-[#A3B4CD] leading-snug">
                    {req.proofNote || (req.hasPhoto ? 'Screenshot ricevuto' : 'Ha avviato la verifica')}
                    {req.hasPhoto ? ' · Screenshot allegato' : ''}
                  </p>
                </div>

                {!readOnly && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyChatId === req.chatId || req.status === 'approved'}
                      onClick={() => void handleDecision(req.chatId, 'approve')}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/40 hover:bg-[#22C55E]/25 text-xs font-semibold text-[#57EDC4] inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approva &amp; Invia Link</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyChatId === req.chatId || req.status === 'rejected'}
                      onClick={() => void handleDecision(req.chatId, 'reject')}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/35 hover:bg-[#EF4444]/20 text-xs font-semibold text-[#FF8AA3] inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Rifiuta</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
