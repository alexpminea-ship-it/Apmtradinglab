import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Gift,
  GraduationCap,
  Share2,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  buildChristmasKitTextExport,
  CHRISTMAS_PENDING_CLAIM_KEY,
  formatChristmasCountdownLabel,
  getChristmasCountdown,
  getChristmasDisciplineKit,
  loadChristmasKitProgress,
  saveChristmasKitProgress,
  toggleChristmasDay,
} from '../utils/christmasPromo';
import { subscribeDataSync, SYNC_KEYS } from '../utils/dataSyncBus';

interface ChristmasGiftModalProps {
  open: boolean;
  isAuthenticated: boolean;
  lang: AppLanguage;
  onClose: () => void;
  onStartGoogleRegister: (trigger: string) => void;
  onOpenReferral: () => void;
}

export const ChristmasGiftModal: React.FC<ChristmasGiftModalProps> = ({
  open,
  isAuthenticated,
  lang,
  onClose,
  onStartGoogleRegister,
  onOpenReferral,
}) => {
  const isIt = lang === 'it';
  const isEs = lang === 'es';
  const [completedDays, setCompletedDays] = useState<number[]>(() => loadChristmasKitProgress());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNowMs(Date.now());
    setCompletedDays(loadChristmasKitProgress());
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    return subscribeDataSync([SYNC_KEYS.christmasKit], () => {
      setCompletedDays(loadChristmasKitProgress());
    });
  }, []);

  if (!open) return null;

  const countdown = getChristmasCountdown(nowMs);
  const countdownLabel = formatChristmasCountdownLabel(countdown, lang);
  const tasks = getChristmasDisciplineKit(lang);
  const doneCount = completedDays.length;

  const handleToggleDay = (day: number) => {
    setCompletedDays((prev) => {
      const next = toggleChristmasDay(prev, day);
      saveChristmasKitProgress(next);
      return next;
    });
  };

  const handleClaimAsGuest = () => {
    try {
      window.localStorage.setItem(CHRISTMAS_PENDING_CLAIM_KEY, '1');
    } catch {
      // ignore storage errors
    }
    onClose();
    onStartGoogleRegister('christmas_gift_2026');
  };

  const handleDownloadKit = () => {
    const content = buildChristmasKitTextExport(lang);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      isIt
        ? 'APM-Regalo-Natale-7-Giorni-Disciplina.txt'
        : isEs
          ? 'APM-Regalo-Navidad-7-Dias-Disciplina.txt'
          : 'APM-Christmas-Gift-7-Day-Discipline-Kit.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060A14]/82 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="christmas-gift-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0E1728] border border-[#22314A] shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-[#8154FF] via-[#30F7D8] to-[#388AF8]"
        />

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
                <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isIt
                    ? 'Speciale Natale 2026'
                    : isEs
                      ? 'Especial Navidad 2026'
                      : 'Christmas Week 2026'}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-[#A3B4CD]">·</span>
                <span className="text-[#A3B4CD] normal-case tracking-normal whitespace-nowrap tabular-nums">
                  {countdownLabel}
                </span>
              </div>
              <h2
                id="christmas-gift-title"
                className="text-xl sm:text-2xl font-display font-bold text-[#F1F6FF] leading-tight"
              >
                {isAuthenticated
                  ? isIt
                    ? 'Il tuo Regalo di Natale è pronto'
                    : isEs
                      ? 'Tu Regalo de Navidad está listo'
                      : 'Your Christmas Gift is unlocked'
                  : isIt
                    ? 'Riscatta il tuo Regalo di Natale — Gratis'
                    : isEs
                      ? 'Reclama tu Regalo de Navidad — Gratis'
                      : 'Claim your free Christmas Gift'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={isIt ? 'Chiudi' : isEs ? 'Cerrar' : 'Close'}
              className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-[#111E33] transition-colors shrink-0"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {!isAuthenticated ? (
            <>
              <p className="text-sm text-[#A3B4CD] leading-relaxed">
                {isIt
                  ? 'Registrati gratis con Google durante la settimana di Natale per sbloccare subito il pacchetto educativo completo senza carta né costi.'
                  : isEs
                    ? 'Regístrate gratis con Google esta semana de Navidad para desbloquear al instante el paquete educativo completo sin tarjeta.'
                    : 'Register free with Google during Christmas week to unlock the full educational pack right away — no card, no cost.'}
              </p>

              <div className="space-y-3 rounded-xl bg-[#111E33] border border-[#22314A] p-4">
                <div className="flex items-start gap-3">
                  <GraduationCap className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-sm font-semibold text-[#F1F6FF]">
                      {isIt
                        ? 'Accesso Pre-Lancio Q1 2027 completo'
                        : isEs
                          ? 'Acceso completo Pre-Lanzamiento Q1 2027'
                          : 'Full Q1 2027 Pre-Launch Access'}
                    </div>
                    <p className="text-xs text-[#A3B4CD] leading-relaxed">
                      {isIt
                        ? 'Academy 10 moduli / 30 lezioni, quiz, Calcolatore Rischio, Bot Demo Paper e Diario.'
                        : isEs
                          ? 'Academia 10 módulos / 30 lecciones, quizzes, Calculadora, Bot Demo y Diario.'
                          : '10-module / 30-lesson Academy, quizzes, Risk Calculator, Bot Demo, and Journal.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2 border-t border-[#22314A]">
                  <Gift className="h-4 w-4 text-[#388AF8] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-sm font-semibold text-[#F1F6FF]">
                      {isIt
                        ? 'Kit Regalo: 7 Giorni di Disciplina Trading'
                        : isEs
                          ? 'Kit Regalo: 7 Días de Disciplina Trading'
                          : 'Gift Kit: 7 Days of Trading Discipline'}
                    </div>
                    <p className="text-xs text-[#A3B4CD] leading-relaxed">
                      {isIt
                        ? 'Checklist interattiva e scheda scaricabile per chiudere l’anno con metodo e controllo del rischio.'
                        : isEs
                          ? 'Checklist interactiva y guía descargable para cerrar el año con método y control de riesgo.'
                          : 'Interactive checklist and downloadable sheet to finish the year with strict risk discipline.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2 border-t border-[#22314A]">
                  <Share2 className="h-4 w-4 text-[#8154FF] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-sm font-semibold text-[#F1F6FF]">
                      {isIt
                        ? 'Link Referral & Crown Credits educativi'
                        : isEs
                          ? 'Enlace de referido y Crown Credits educativos'
                          : 'Personal Referral Link & Crown Credits'}
                    </div>
                    <p className="text-xs text-[#A3B4CD] leading-relaxed">
                      {isIt
                        ? 'Guadagna Crown Credits solo per studio e inviti verificati (es. +100 Modulo 1, +25 Checklist).'
                        : isEs
                          ? 'Gana Crown Credits por estudio e invitaciones verificadas (ej. +100 Módulo 1, +25 Checklist).'
                          : 'Earn educational Crown Credits for verified milestones (+100 Module 1, +25 Checklist).'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleClaimAsGuest}
                  className="gold-metallic-btn min-h-[48px] w-full px-5 py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2"
                >
                  <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isIt
                      ? 'Riscatta il regalo · Registrati con Google'
                      : isEs
                        ? 'Reclamar regalo · Entrar con Google'
                        : 'Claim gift · Continue with Google'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] w-full px-4 py-2 rounded-xl text-xs font-medium text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-[#111E33] transition-colors"
                >
                  {isIt
                    ? 'Continua come ospite'
                    : isEs
                      ? 'Seguir como invitado'
                      : 'Keep exploring as guest'}
                </button>
              </div>

              <p className="flex items-start gap-1.5 text-[11px] text-[#A3B4CD] leading-snug pt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#57EDC4] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isIt
                    ? 'Regalo esclusivamente educativo: zero costi, zero premi in denaro e nessun deposito broker richiesto.'
                    : isEs
                      ? 'Regalo solo educativo: sin costes, sin dinero en efectivo ni depósito de bróker requerido.'
                      : 'Educational gift only: zero cost, no cash prizes, and no broker deposit required.'}
                </span>
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A3B4CD]">
                <span>
                  {isIt
                    ? 'Kit Natalizio · 7 Giorni di Disciplina Trading'
                    : isEs
                      ? 'Kit Navideño · 7 Días de Disciplina Trading'
                      : 'Christmas Kit · 7 Days of Trading Discipline'}
                </span>
                <span className="font-mono text-[#59F6DB] tabular-nums">
                  {doneCount}/7 {isIt ? 'completati' : isEs ? 'completados' : 'done'}
                </span>
              </div>

              <div className="space-y-2 max-h-[42vh] overflow-y-auto pr-1">
                {tasks.map((task) => {
                  const checked = completedDays.includes(task.day);
                  return (
                    <button
                      key={task.day}
                      type="button"
                      onClick={() => handleToggleDay(task.day)}
                      className={`w-full text-left rounded-xl border p-3 transition-colors flex items-start gap-3 ${
                        checked
                          ? 'bg-[#59F6DB]/10 border-[#59F6DB]/45'
                          : 'bg-[#111E33] border-[#22314A] hover:border-[#59F6DB]/35'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          checked ? 'text-[#57EDC4]' : 'text-[#516582]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-semibold text-[#F1F6FF]">
                          {isIt ? `Giorno ${task.day}` : isEs ? `Día ${task.day}` : `Day ${task.day}`}
                          <span aria-hidden="true" className="mx-1.5 text-[#516582]">·</span>
                          <span className={checked ? 'line-through text-[#A3B4CD]' : ''}>
                            {task.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#A3B4CD] leading-snug">{task.action}</p>
                        <p className="text-[11px] text-[#59F6DB]/90 italic leading-snug">
                          “{task.rule}”
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadKit}
                  className="gold-metallic-btn min-h-[46px] flex-1 px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {downloaded
                      ? isIt
                        ? 'Scheda scaricata'
                        : isEs
                          ? 'Guía descargada'
                          : 'Kit downloaded'
                      : isIt
                        ? 'Scarica Kit (.txt)'
                        : isEs
                          ? 'Descargar Kit (.txt)'
                          : 'Download Kit (.txt)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReferral();
                  }}
                  className="desk-btn-ghost min-h-[46px] flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isIt
                      ? 'Condividi con un amico'
                      : isEs
                        ? 'Compartir con un amigo'
                        : 'Share with a friend'}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
