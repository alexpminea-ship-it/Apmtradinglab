import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ShieldCheck, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import { ApmCrownLogo } from './ApmCrownLogo';
import type { AppLanguage } from '../types/trading';

interface EducationalGateModalProps {
  lang: AppLanguage;
  onChangeLanguage?: (lang: AppLanguage) => void;
  onAccept: () => void;
  onAcceptAndRegister?: () => void;
  onOpenLegal: () => void;
}

/**
 * Non-blocking educational notice dialog.
 * Visitors can dismiss it immediately via the X button or proceed directly
 * into the free 60-second first step with zero mandatory checkbox lock.
 */
export const EducationalGateModal: React.FC<EducationalGateModalProps> = ({
  lang,
  onAccept,
  onAcceptAndRegister,
  onOpenLegal,
}) => {
  const t = getTranslations(lang);
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A14]/82 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gate-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onAccept();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0E1728] border border-[#22314A] p-5 sm:p-7 shadow-2xl"
      >
        <button
          type="button"
          onClick={onAccept}
          aria-label={isEn ? 'Close educational notice' : isEs ? 'Cerrar aviso educativo' : 'Chiudi avviso educativo'}
          className="absolute right-3 top-3 min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-[#111E33] transition-colors"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-start gap-3 pr-10 mb-4">
          <ApmCrownLogo compact showWordmark={false} className="mt-0.5" />
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
              {t.gate.kicker}
            </p>
            <h2
              id="gate-modal-title"
              className="text-lg sm:text-xl font-display font-bold text-[#F1F6FF] text-balance mt-0.5"
            >
              {t.gate.title}
            </h2>
          </div>
        </div>

        <div className="space-y-3 text-sm leading-relaxed text-[#A3B4CD] border-y border-[#22314A] py-4 my-4">
          <p>
            <strong className="text-[#F1F6FF] font-medium">{t.gate.p1Lead}</strong>{' '}
            {t.gate.p1Body}
          </p>
          <p>
            {t.gate.p2Lead}{' '}
            <strong className="text-[#59F6DB] font-medium">{t.gate.p2Bold1}</strong>
            {t.gate.p2Mid}{' '}
            <strong className="text-[#59F6DB] font-medium">{t.gate.p2Bold2}</strong>{' '}
            {t.gate.p2Tail}
          </p>
          <p className="flex items-start gap-2 text-xs text-[#57EDC4]">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {isEn
                ? '100% free in pre-launch: explore the 60-second step right away, no mandatory lock and no payment required.'
                : isEs
                  ? '100% gratis en pre-lanzamiento: prueba el paso de 60 segundos sin bloqueo obligatorio ni pago.'
                  : '100% gratuito in pre-lancio: inizia subito la tappa da 60 secondi senza blocchi obbligatori né pagamenti.'}
            </span>
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          {onAcceptAndRegister ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <button
                type="button"
                onClick={onAccept}
                className="flex-1 min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap gold-metallic-btn inline-flex items-center justify-center gap-1.5"
              >
                <span>
                  {isEn
                    ? 'Start free 60s step'
                    : isEs
                      ? 'Empezar paso de 60s'
                      : 'Inizia tappa da 60s'}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onAcceptAndRegister}
                className="min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap desk-btn-ghost"
              >
                {isEn
                  ? 'Continue with Google'
                  : isEs
                    ? 'Continuar con Google'
                    : 'Continua con Google'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onAccept}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap gold-metallic-btn"
            >
              {t.gate.acceptBtn}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenLegal}
            className="text-xs font-medium text-[#A3B4CD] hover:text-[#59F6DB] underline underline-offset-4 py-1 text-center transition-colors"
          >
            {t.gate.legalBtn}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
