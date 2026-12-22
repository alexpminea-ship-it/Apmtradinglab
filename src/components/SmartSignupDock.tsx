import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Crown, UserPlus, X } from 'lucide-react';
import type { AppLanguage, AppSection } from '../types/trading';
import {
  getContextualSignupCopy,
  getDockProgress,
  type GuestIncentiveState,
} from '../utils/signupIncentive';

interface SmartSignupDockProps {
  visible: boolean;
  activeSection: AppSection;
  state: GuestIncentiveState;
  lang: AppLanguage;
  onStartRegistration: (trigger: string) => void;
  onDismiss: () => void;
}

/**
 * Compact milestone-triggered Google prompt.
 * Never pops up on arrival or timer — only appears cleanly after a guest
 * finishes a real 60-second step, quiz, lesson, or calculator milestone.
 */
export const SmartSignupDock: React.FC<SmartSignupDockProps> = ({
  visible,
  activeSection,
  state,
  lang,
  onStartRegistration,
  onDismiss,
}) => {
  const copy = getContextualSignupCopy(
    activeSection,
    state.selectedGoal,
    state.lastSymbol,
    lang,
    state
  );
  const progress = getDockProgress(state);

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key="smart-signup-dock"
          data-testid="milestone-google-prompt"
          aria-label={copy.headline}
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="fixed z-40 bottom-[72px] left-3 right-3 lg:bottom-5 lg:left-auto lg:right-5 lg:w-[348px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#07090D]/95 backdrop-blur-md border border-[#59F6DB]/45 shadow-[0_14px_38px_rgba(0,0,0,0.72)] p-3.5"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#59F6DB]/70 to-transparent rounded-t-2xl"
            aria-hidden="true"
          />

          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.1em] text-[#59F6DB] min-w-0">
              <Crown className="h-3.5 w-3.5 shrink-0 text-[#59F6DB]" aria-hidden="true" />
              <span className="truncate">{copy.eyebrow}</span>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={copy.dismiss}
              title={copy.dismiss}
              className="h-9 w-9 -mt-1.5 -mr-1.5 rounded-lg text-[#A3B4CD] hover:text-white hover:bg-white/[0.08] inline-flex items-center justify-center transition-colors shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-1 text-[13px] font-display font-bold text-[#F1F6FF] leading-snug">
            {copy.headline}
          </p>

          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#59F6DB] to-[#59F6DB] transition-all duration-300"
                style={{ width: `${Math.max(25, progress.percent)}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-[#59F6DB] shrink-0">
              {progress.completed}/{progress.total}
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStartRegistration(`milestone_${state.lastCompletedMilestone ?? activeSection}`)}
              className="flex-1 gold-metallic-btn min-h-[44px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.cta}</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[44px] px-3 rounded-xl border border-white/[0.12] hover:border-white/[0.25] text-[11px] font-medium text-[#A3B4CD] hover:text-white whitespace-nowrap transition-colors shrink-0"
            >
              {lang === 'en' ? 'Skip' : lang === 'es' ? 'Omitir' : 'Salta'}
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
