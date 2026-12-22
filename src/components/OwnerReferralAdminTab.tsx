import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Crown,
  RefreshCw,
  ShieldAlert,
  Undo2,
} from 'lucide-react';
import {
  MAX_REFERRAL_CREDITS,
  getLedgerReasonLabel,
  type PointsLedgerRecord,
  type ReferralRecord,
  type ReferralRiskFlag,
  type UserLevelRecord,
} from '../utils/crownCredits';
import {
  adminGrantMaxReferralCreditsToAllRegisteredUsers,
  adminGrantMaxReferralCreditsToUser,
  adminRevokeReferralCredits,
  adminSetUserReferralBlocked,
  adminUpdateReferralStatus,
  fetchAllLedgerForAdmin,
  fetchAllReferralsForAdmin,
  fetchAllRegisteredUsersForAdmin,
  fetchAllUserLevelsForAdmin,
  type RegisteredUserSummary,
} from '../services/referralService';
import { RankBadgeIcon } from './RankBadgeIcon';

interface OwnerReferralAdminTabProps {
  readOnly?: boolean;
}

const RISK_LABELS_IT: Record<ReferralRiskFlag, string> = {
  none: 'Pulito',
  same_uid: 'Stesso account',
  same_email: 'Stessa email',
  same_device: 'Stesso dispositivo',
  ip_rate: 'Rate limit IP',
  velocity: 'Velocità anomala',
};

export const OwnerReferralAdminTab: React.FC<OwnerReferralAdminTabProps> = ({
  readOnly = false,
}) => {
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [ledger, setLedger] = useState<PointsLedgerRecord[]>([]);
  const [levels, setLevels] = useState<UserLevelRecord[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [grantNote, setGrantNote] = useState('Bonus lancio: massimi punti referral utenti registrati');
  const [feedback, setFeedback] = useState('');
  const [filter, setFilter] = useState<'all' | 'suspicious'>('all');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [r, l, lv, users] = await Promise.all([
        fetchAllReferralsForAdmin(),
        fetchAllLedgerForAdmin(),
        fetchAllUserLevelsForAdmin(),
        fetchAllRegisteredUsersForAdmin(),
      ]);
      setReferrals(r);
      setLedger(l);
      setLevels(lv);
      setRegisteredUsers(users);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const mergedUsers = useMemo(() => {
    const byUid = new Map<
      string,
      {
        uid: string;
        display_name_masked: string;
        referral_code: string;
        levelDoc: UserLevelRecord | null;
      }
    >();
    for (const u of registeredUsers) {
      byUid.set(u.uid, {
        uid: u.uid,
        display_name_masked: u.display_name_masked,
        referral_code: u.referral_code,
        levelDoc: null,
      });
    }
    for (const lv of levels) {
      const prev = byUid.get(lv.user_id);
      byUid.set(lv.user_id, {
        uid: lv.user_id,
        display_name_masked: lv.display_name_masked || prev?.display_name_masked || 'Tr***',
        referral_code: lv.referral_code || prev?.referral_code || 'APM-USER',
        levelDoc: lv,
      });
    }
    return Array.from(byUid.values()).sort(
      (a, b) => (b.levelDoc?.total_credits ?? 0) - (a.levelDoc?.total_credits ?? 0)
    );
  }, [registeredUsers, levels]);

  const eligibleForMaxCount = useMemo(
    () =>
      mergedUsers.filter(
        (u) => !u.levelDoc?.is_blocked && (u.levelDoc?.total_credits ?? 0) < MAX_REFERRAL_CREDITS
      ).length,
    [mergedUsers]
  );

  const handleApprove = async (ref: ReferralRecord) => {
    if (readOnly) return;
    setBusyId(ref.id);
    const ok = await adminUpdateReferralStatus(ref.id, 'verified');
    setBusyId('');
    setFeedback(ok ? 'Referral approvato.' : 'Errore approvazione referral.');
    await loadAll();
  };

  const handleRevoke = async (ref: ReferralRecord) => {
    if (readOnly) return;
    setBusyId(ref.id);
    // Calculate how many positive credits were issued for this referral pair
    const awarded = ledger
      .filter(
        (e) =>
          e.user_id === ref.referrer_uid &&
          e.ref_user_id === ref.invitee_uid &&
          e.delta > 0 &&
          e.status !== 'revoked'
      )
      .reduce((acc, e) => acc + e.delta, 0);
    const amount = awarded > 0 ? awarded : 100;
    const ok = await adminRevokeReferralCredits({
      referral: ref,
      amountToRevoke: amount,
      note: `Revoca abuso admin (${RISK_LABELS_IT[ref.risk_flag]})`,
    });
    setBusyId('');
    setFeedback(
      ok
        ? `Revocati -${amount} Crown Credits sul ledger immutabile e livello ricalcolato.`
        : 'Errore revoca Crown Credits.'
    );
    await loadAll();
  };

  const handleToggleBlock = async (lv: UserLevelRecord) => {
    if (readOnly) return;
    setBusyId(lv.user_id);
    const ok = await adminSetUserReferralBlocked(lv.user_id, !lv.is_blocked);
    setBusyId('');
    setFeedback(
      ok
        ? lv.is_blocked
          ? `Utente ${lv.display_name_masked} sbloccato.`
          : `Utente ${lv.display_name_masked} bloccato per il programma referral.`
        : 'Errore aggiornamento stato blocco.'
    );
    await loadAll();
  };

  const handleGrantSingleMax = async (target: {
    uid: string;
    display_name_masked: string;
    referral_code: string;
  }) => {
    if (readOnly) return;
    setBusyId(target.uid);
    try {
      const res = await adminGrantMaxReferralCreditsToUser({
        uid: target.uid,
        displayNameMasked: target.display_name_masked,
        referralCode: target.referral_code,
        targetCredits: MAX_REFERRAL_CREDITS,
        note: grantNote,
      });
      if (res.granted) {
        setFeedback(
          `Assegnati +${res.delta.toLocaleString('it-IT')} CC a ${target.display_name_masked} (totale ${res.totalCredits.toLocaleString('it-IT')} · King).`
        );
      } else if (res.skippedBlocked) {
        setFeedback(`Utente ${target.display_name_masked} bloccato: nessuna modifica effettuata.`);
      } else {
        setFeedback(
          `${target.display_name_masked} ha già raggiunto almeno ${MAX_REFERRAL_CREDITS.toLocaleString('it-IT')} Crown Credits.`
        );
      }
    } catch {
      setFeedback(`Errore assegnazione Crown Credits per ${target.display_name_masked}.`);
    } finally {
      setBusyId('');
      await loadAll();
    }
  };

  const handleGrantAllMax = async () => {
    if (readOnly || bulkBusy) return;
    setBulkBusy(true);
    setConfirmBulkOpen(false);
    try {
      const res = await adminGrantMaxReferralCreditsToAllRegisteredUsers({
        note: grantNote,
      });
      setFeedback(
        `Sblocco completato: ${res.upgradedCount} utenti portati a ${MAX_REFERRAL_CREDITS.toLocaleString('it-IT')} CC (King), ${res.alreadyMaxCount} già al massimo, ${res.skippedBlockedCount} bloccati saltati${res.errorCount > 0 ? `, ${res.errorCount} errori` : ''}.`
      );
    } catch {
      setFeedback('Errore durante lo sblocco massivo dei Crown Credits.');
    } finally {
      setBulkBusy(false);
      await loadAll();
    }
  };

  const suspiciousCount = referrals.filter(
    (r) => r.status === 'pending_review' || r.status === 'blocked' || r.risk_flag !== 'none'
  ).length;
  const totalApprovedCredits = ledger
    .filter((e) => e.status === 'approved' || e.source === 'admin_reversal')
    .reduce((acc, e) => acc + e.delta, 0);
  const eliteCount = levels.filter((lv) => lv.level === 'King' || lv.level === 'Gold').length;

  const visibleReferrals =
    filter === 'suspicious'
      ? referrals.filter(
          (r) => r.status === 'pending_review' || r.status === 'blocked' || r.risk_flag !== 'none'
        )
      : referrals;

  return (
    <div className="space-y-6">
      {/* Header + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#F1F6FF]">
            Moderazione Referral &amp; Crown Credits (Admin)
          </h3>
          <p className="text-xs text-[#A3B4CD]">
            Controllo anti-abuso, assegnazioni e revoche su ledger immutabile (con ricalcolo automatico del livello) e gestione blocchi utente. Nessun bonus monetario o deposito coinvolto.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-white/[0.12] hover:border-[#59F6DB]/50 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Aggiorna</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/40 px-4 py-2.5 text-xs font-semibold text-[#59F6DB] flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
          <div className="text-[11px] text-[#A3B4CD]">Utenti registrati</div>
          <div className="text-xl font-bold font-mono text-white mt-0.5">{mergedUsers.length}</div>
        </div>
        <div className="rounded-xl bg-[#080E1B] border border-amber-500/30 p-3.5">
          <div className="text-[11px] text-amber-300">Sospetti / In revisione</div>
          <div className="text-xl font-bold font-mono text-amber-300 mt-0.5">{suspiciousCount}</div>
        </div>
        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/30 p-3.5">
          <div className="text-[11px] text-[#59F6DB]">Crown Credits netti</div>
          <div className="text-xl font-bold font-mono text-[#59F6DB] mt-0.5">
            {Math.max(0, totalApprovedCredits).toLocaleString('it-IT')}
          </div>
        </div>
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
          <div className="text-[11px] text-[#A3B4CD]">Utenti Gold / King</div>
          <div className="text-xl font-bold font-mono text-white mt-0.5">{eliteCount}</div>
        </div>
      </div>

      {/* Bulk Grant Max Referral Credits Panel (Owner Only) */}
      {!readOnly && (
        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/40 p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[#59F6DB]">
                <Crown className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                <span>Sblocca Massimi Punti Referral (King · 4.000 CC)</span>
              </div>
              <p className="text-xs text-[#A3B4CD] leading-relaxed max-w-2xl">
                Porta tutti gli utenti <strong className="text-[#F1F6FF]">già registrati ora</strong> (non bloccati) a{' '}
                <strong className="text-[#59F6DB]">{MAX_REFERRAL_CREDITS.toLocaleString('it-IT')} Crown Credits</strong>{' '}
                tramite movimenti immutabili <span className="font-mono text-[#F1F6FF]">admin_grant</span> sul ledger.
                Chi si registrerà in seguito partirà normalmente da 0.
              </p>
            </div>
            <div className="shrink-0 text-right font-mono text-xs text-[#A3B4CD]">
              <span className="text-[#59F6DB] font-bold text-base tabular-nums">
                {eligibleForMaxCount}
              </span>{' '}
              da sbloccare
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              value={grantNote}
              onChange={(e) => setGrantNote(e.target.value)}
              maxLength={180}
              aria-label="Nota audit per assegnazione Crown Credits"
              placeholder="Motivo assegnazione (salvato sul ledger)"
              className="flex-1 min-w-0 min-h-[38px] px-3 rounded-lg bg-[#060B15] border border-white/[0.1] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            />

            {!confirmBulkOpen ? (
              <button
                type="button"
                disabled={bulkBusy || eligibleForMaxCount === 0}
                onClick={() => setConfirmBulkOpen(true)}
                className="min-h-[38px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-45"
              >
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {bulkBusy
                    ? 'Sblocco in corso…'
                    : `Sblocca tutti (${eligibleForMaxCount})`}
                </span>
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleGrantAllMax()}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl gold-metallic-btn text-xs font-semibold whitespace-nowrap"
                >
                  Conferma ({eligibleForMaxCount})
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkOpen(false)}
                  className="min-h-[38px] px-3 py-2 rounded-xl bg-[#0E1728] border border-white/[0.12] text-xs text-[#C5CBD6]"
                >
                  Annulla
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border ${
            filter === 'all'
              ? 'bg-[#59F6DB]/20 border-[#59F6DB]/50 text-[#59F6DB]'
              : 'bg-[#080E1B] border-white/[0.08] text-[#A3B4CD]'
          }`}
        >
          Tutti ({referrals.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('suspicious')}
          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 ${
            filter === 'suspicious'
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
              : 'bg-[#080E1B] border-white/[0.08] text-[#A3B4CD]'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sospetti ({suspiciousCount})</span>
        </button>
      </div>

      {/* Referrals Moderation Table */}
      <div className="rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="bg-[#0E1728] px-4 py-2.5 text-xs font-semibold text-[#F1F6FF] flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
          <span>Elenco Referral &amp; Verifica Anti-Abuso</span>
        </div>
        {visibleReferrals.length === 0 ? (
          <p className="p-4 text-xs text-[#A3B4CD] bg-[#060B15]">
            Nessun referral presente per il filtro selezionato.
          </p>
        ) : (
          <div className="overflow-x-auto bg-[#060B15]">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="border-b border-white/[0.08] text-[10px] uppercase text-[#A3B4CD]">
                <tr>
                  <th className="py-2.5 px-3">Codice</th>
                  <th className="py-2.5 px-3">Invitato (mascherato)</th>
                  <th className="py-2.5 px-3">Rischio</th>
                  <th className="py-2.5 px-3">Stato</th>
                  <th className="py-2.5 px-3">Data</th>
                  {!readOnly && <th className="py-2.5 px-3 text-right">Azioni Admin</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {visibleReferrals.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-3 font-mono text-[#59F6DB]">{r.referrer_code}</td>
                    <td className="py-2.5 px-3 font-mono text-[#F4F5F7]">{r.invitee_masked}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[11px] font-semibold ${
                          r.risk_flag === 'none' ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {RISK_LABELS_IT[r.risk_flag]}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 uppercase text-[10px] font-bold">
                      <span
                        className={
                          r.status === 'verified'
                            ? 'text-emerald-400'
                            : r.status === 'pending_review'
                              ? 'text-[#59F6DB]'
                              : 'text-rose-400'
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#7D8593]">
                      {r.created_at_iso.slice(0, 10)}
                    </td>
                    {!readOnly && (
                      <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                        {r.status === 'pending_review' && (
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => void handleApprove(r)}
                            className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold"
                          >
                            Approva
                          </button>
                        )}
                        {r.status !== 'revoked' && (
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => void handleRevoke(r)}
                            className="px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Undo2 className="h-3 w-3" aria-hidden="true" />
                            <span>Revoca Crediti</span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Registered Users & Levels Control */}
      <div className="rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="bg-[#0E1728] px-4 py-2.5 text-xs font-semibold text-[#F1F6FF]">
          Utenti Registrati &amp; Livelli (calcolati dal Ledger)
        </div>
        {mergedUsers.length === 0 ? (
          <p className="p-4 text-xs text-[#A3B4CD] bg-[#060B15]">
            Nessun utente registrato trovato.
          </p>
        ) : (
          <div className="overflow-x-auto bg-[#060B15]">
            <table className="w-full text-left text-xs min-w-[660px]">
              <thead className="border-b border-white/[0.08] text-[10px] uppercase text-[#A3B4CD]">
                <tr>
                  <th className="py-2.5 px-3">Utente</th>
                  <th className="py-2.5 px-3">Codice</th>
                  <th className="py-2.5 px-3">Livello</th>
                  <th className="py-2.5 px-3 text-right">Crediti</th>
                  <th className="py-2.5 px-3 text-right">Inviti</th>
                  {!readOnly && <th className="py-2.5 px-3 text-right">Azioni</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {mergedUsers.map((row) => {
                  const lv = row.levelDoc;
                  const credits = lv?.total_credits ?? 0;
                  const levelName = lv?.level ?? 'Bronze';
                  const isBlocked = Boolean(lv?.is_blocked);
                  const canGrantMax = !isBlocked && credits < MAX_REFERRAL_CREDITS;

                  return (
                    <tr key={row.uid}>
                      <td className="py-2.5 px-3 font-mono text-[#F4F5F7]">
                        {row.display_name_masked}
                        {isBlocked && (
                          <span className="ml-2 text-[10px] text-rose-400 font-bold uppercase">
                            BLOCCATO
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#A3B4CD]">{row.referral_code}</td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <RankBadgeIcon level={levelName} size={18} />
                          <span>{levelName}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#59F6DB]">
                        {credits.toLocaleString('it-IT')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#C5CBD6]">
                        {lv?.invited_count ?? 0}
                      </td>
                      {!readOnly && (
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          {canGrantMax && (
                            <button
                              type="button"
                              disabled={busyId === row.uid || bulkBusy}
                              onClick={() => void handleGrantSingleMax(row)}
                              className="px-2.5 py-1 rounded-md bg-[#59F6DB]/15 border border-[#59F6DB]/45 text-[#59F6DB] hover:bg-[#59F6DB]/25 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Crown className="h-3 w-3" aria-hidden="true" />
                              <span>Max (4.000)</span>
                            </button>
                          )}
                          {lv && (
                            <button
                              type="button"
                              disabled={busyId === row.uid || bulkBusy}
                              onClick={() => void handleToggleBlock(lv)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 border ${
                                isBlocked
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                              }`}
                            >
                              <Ban className="h-3 w-3" aria-hidden="true" />
                              <span>{isBlocked ? 'Sblocca' : 'Blocca'}</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Immutable Ledger Audit */}
      <div className="rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="bg-[#0E1728] px-4 py-2.5 text-xs font-semibold text-[#F1F6FF]">
          Audit Ledger Immutabile (ultimi 40 movimenti)
        </div>
        {ledger.length === 0 ? (
          <p className="p-4 text-xs text-[#A3B4CD] bg-[#060B15]">
            Nessun movimento registrato sul ledger.
          </p>
        ) : (
          <div className="overflow-x-auto bg-[#060B15]">
            <table className="w-full text-left text-xs min-w-[600px]">
              <thead className="border-b border-white/[0.08] text-[10px] uppercase text-[#A3B4CD]">
                <tr>
                  <th className="py-2 px-3">Motivo</th>
                  <th className="py-2 px-3">Rif.</th>
                  <th className="py-2 px-3">Stato</th>
                  <th className="py-2 px-3 text-right">Delta</th>
                  <th className="py-2 px-3 text-right">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {ledger.slice(0, 40).map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 px-3 text-[#F4F5F7]">
                      {getLedgerReasonLabel(e.reason, 'it')}
                      {e.note && <span className="block text-[10px] text-[#7D8593]">{e.note}</span>}
                    </td>
                    <td className="py-2 px-3 font-mono text-[#A3B4CD]">{e.ref_label_masked}</td>
                    <td className="py-2 px-3 text-[10px] uppercase font-bold text-[#A3B4CD]">
                      {e.status}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-bold ${
                        e.delta >= 0 ? 'text-[#59F6DB]' : 'text-rose-400'
                      }`}
                    >
                      {e.delta >= 0 ? `+${e.delta}` : e.delta}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[#7D8593]">
                      {e.created_at_iso.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
