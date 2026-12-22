import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  MessageSquarePlus,
  Send,
  Star,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  getFeedbackCategoryLabel,
  submitSiteFeedback,
  type FeedbackCategory,
} from '../services/feedbackService';

interface FeedbackBoxModalProps {
  open: boolean;
  onClose: () => void;
  lang: AppLanguage;
  activeSection: string;
  initialRating?: number;
  defaultAuthorName?: string;
}

const CATEGORIES: FeedbackCategory[] = [
  'idea',
  'nuova_funzione',
  'miglioramento',
  'bug',
  'altro',
];

function getRatingLabel(rating: number, lang: AppLanguage): string {
  const map: Record<number, { it: string; en: string; es: string }> = {
    1: { it: 'Da migliorare', en: 'Needs work', es: 'Por mejorar' },
    2: { it: 'Sufficiente', en: 'Fair', es: 'Regular' },
    3: { it: 'Buono', en: 'Good', es: 'Bueno' },
    4: { it: 'Ottimo', en: 'Great', es: 'Muy bueno' },
    5: { it: 'Eccellente', en: 'Excellent', es: 'Excelente' },
  };
  return map[rating]?.[lang] ?? map[5].it;
}

export const FeedbackBoxModal: React.FC<FeedbackBoxModalProps> = ({
  open,
  onClose,
  lang,
  activeSection,
  initialRating = 5,
  defaultAuthorName = '',
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  const [rating, setRating] = useState<number>(initialRating || 5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [authorName, setAuthorName] = useState<string>(defaultAuthorName);
  const [message, setMessage] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRating, setSubmittedRating] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setRating(Math.min(5, Math.max(1, Math.round(initialRating || 5))));
      setHoveredRating(null);
      setErrorMsg('');
      setSubmittedRating(null);
      if (defaultAuthorName && !authorName) {
        setAuthorName(defaultAuthorName);
      }
    }
  }, [open, initialRating, defaultAuthorName, authorName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeStar = hoveredRating ?? rating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (message.trim().length < 5) {
      setErrorMsg(
        isEn
          ? 'Write at least 5 characters so we can read your idea clearly.'
          : isEs
            ? 'Escribe al menos 5 caracteres para leer bien tu propuesta.'
            : 'Scrivi almeno 5 caratteri per descrivere la tua idea o valutazione.'
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await submitSiteFeedback({
        authorName,
        rating,
        category,
        section: activeSection || 'dashboard',
        message,
        language: lang,
      });
      setSubmittedRating(rating);
      setMessage('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : isEn
            ? 'Could not send your feedback right now. Please try again shortly.'
            : isEs
              ? 'No pudimos enviar tu opinión ahora mismo. Inténtalo en unos instantes.'
              : 'Non è stato possibile salvare il feedback in questo momento. Riprova tra poco.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-box-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg rounded-2xl bg-[#0E1728] border border-white/[0.12] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#59F6DB] font-semibold">
              <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Feedback & Roadmap Ideas'
                  : isEs
                    ? 'Valoración e Ideas'
                    : 'Valutazione & Idee per il Sito'}
              </span>
            </div>
            <h2
              id="feedback-box-modal-title"
              className="mt-1 text-lg font-display font-semibold tracking-tight text-[#F1F6FF]"
            >
              {isEn
                ? 'Help us improve APM Trading Lab'
                : isEs
                  ? 'Ayúdanos a mejorar APM Trading Lab'
                  : 'Aiutaci a migliorare APM Trading Lab'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : isEs ? 'Cerrar' : 'Chiudi'}
            className="h-9 w-9 shrink-0 rounded-lg border border-white/[0.10] bg-[#060B15] text-[#A3B4CD] hover:text-[#F1F6FF] hover:border-white/25 transition-colors flex items-center justify-center"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-5">
          {submittedRating !== null ? (
            <div className="py-5 text-center space-y-4">
              <div className="h-12 w-12 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/35 text-[#57EDC4] mx-auto flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#F1F6FF]">
                  {isEn
                    ? 'Thank you for your feedback!'
                    : isEs
                      ? '¡Gracias por tu valoración!'
                      : 'Grazie per il tuo contributo!'}
                </h3>
                <p className="text-xs text-[#A3B4CD] max-w-sm mx-auto leading-relaxed">
                  {isEn
                    ? 'Your rating and suggestion were sent directly to the APM Trading Lab team.'
                    : isEs
                      ? 'Tu puntuación y sugerencia se han enviado directamente al equipo de APM Trading Lab.'
                      : 'La tua valutazione e le tue idee sono arrivate direttamente al team di APM Trading Lab.'}
                </p>
              </div>

              <div className="inline-flex items-center gap-1" aria-label={`${submittedRating} / 5`}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-5 w-5 ${
                      star <= submittedRating
                        ? 'fill-[#59F6DB] text-[#59F6DB]'
                        : 'text-white/20'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>

              <div className="pt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedRating(null);
                    setErrorMsg('');
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#060B15] border border-white/[0.12] text-xs font-semibold text-[#A3B4CD] hover:text-[#F1F6FF] transition-colors"
                >
                  {isEn ? 'Send another idea' : isEs ? 'Enviar otra idea' : 'Invia un’altra idea'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-5 py-2 rounded-xl gold-metallic-btn text-xs font-bold"
                >
                  {isEn ? 'Back to site' : isEs ? 'Volver al sitio' : 'Torna al sito'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Star Rating Picker */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#A3B4CD] block">
                  {isEn
                    ? 'How would you rate the platform so far?'
                    : isEs
                      ? '¿Cómo valoras la plataforma hasta ahora?'
                      : 'Come valuti il sito fino ad ora?'}
                </span>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#060B15] border border-white/[0.08] px-4 py-3">
                  <div
                    className="flex items-center gap-1.5"
                    role="radiogroup"
                    aria-label={isEn ? 'Star rating' : 'Valutazione in stelle'}
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= activeStar;
                      return (
                        <button
                          key={star}
                          type="button"
                          role="radio"
                          aria-checked={rating === star}
                          aria-label={`${star} / 5`}
                          onMouseEnter={() => setHoveredRating(star)}
                          onMouseLeave={() => setHoveredRating(null)}
                          onClick={() => setRating(star)}
                          className="p-1 rounded-md transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[#59F6DB]/60"
                        >
                          <Star
                            className={`h-6 w-6 transition-colors ${
                              active
                                ? 'fill-[#59F6DB] text-[#59F6DB]'
                                : 'text-[#4B505A] hover:text-[#A3B4CD]'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-mono tabular-nums font-bold text-[#59F6DB]">
                      {activeStar}/5
                    </div>
                    <div className="text-[11px] text-[#A3B4CD]">
                      {getRatingLabel(activeStar, lang)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Category Selector */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#A3B4CD] block">
                  {isEn
                    ? 'What is this about?'
                    : isEs
                      ? '¿Sobre qué tema quieres escribir?'
                      : 'Di cosa si tratta?'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {CATEGORIES.map((cat) => {
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[#59F6DB]/15 border-[#59F6DB]/55 text-[#59F6DB]'
                            : 'bg-[#060B15] border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF] hover:border-white/20'
                        }`}
                      >
                        {getFeedbackCategoryLabel(cat, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Constructive Ideas Message */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="feedback-message" className="font-medium text-[#A3B4CD]">
                    {isEn
                      ? 'Your idea or what you would like to see added'
                      : isEs
                        ? 'Tu idea o qué te gustaría ver en la web'
                        : 'Idee costruttive o cosa vorresti vedere in più sul sito'}
                  </label>
                  <span className="font-mono tabular-nums text-[11px] text-[#8E939D]">
                    {message.length}/800
                  </span>
                </div>
                <textarea
                  id="feedback-message"
                  rows={4}
                  maxLength={800}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Ex. Add economic news alerts, more indicators on the scanner, or a video guide for beginners...'
                      : isEs
                        ? 'Ej. Añadir calendario económico, más indicadores en el escáner o guías en vídeo...'
                        : 'Es. Sarebbe utile aggiungere il calendario macroeconomico, nuovi filtri nello scanner, una guida video per principianti...'
                  }
                  className="w-full p-3 rounded-xl bg-[#060B15] border border-white/[0.12] text-xs sm:text-sm text-[#F1F6FF] placeholder:text-[#6B707A] outline-none focus:border-[#59F6DB] resize-none leading-relaxed"
                />
              </div>

              {/* Optional Name */}
              <div className="space-y-1.5">
                <label htmlFor="feedback-author" className="text-xs font-medium text-[#A3B4CD] block">
                  {isEn
                    ? 'Name or nickname (optional)'
                    : isEs
                      ? 'Nombre o apodo (opcional)'
                      : 'Nome o nickname (opzionale)'}
                </label>
                <input
                  id="feedback-author"
                  type="text"
                  maxLength={60}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Anonymous visitor if left blank'
                      : isEs
                        ? 'Visitante anónimo si se deja vacío'
                        : 'Se lasciato vuoto appare come Visitatore'
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#060B15] border border-white/[0.10] text-xs text-[#F1F6FF] placeholder:text-[#6B707A] outline-none focus:border-[#59F6DB]"
                />
              </div>

              {errorMsg && (
                <div className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/35 px-3 py-2 text-xs text-[#FF8AA3] flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="pt-1 flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#8E939D]">
                  {isEn
                    ? 'No email required · Selected reviews may be featured publicly'
                    : isEs
                      ? 'Sin email · Las mejores reseñas pueden mostrarse públicamente'
                      : 'Nessuna email richiesta · Le recensioni approvate possono apparire sul sito'}
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-5 py-2 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {submitting
                      ? isEn
                        ? 'Sending...'
                        : 'Invio...'
                      : isEn
                        ? 'Send Feedback'
                        : isEs
                          ? 'Enviar Opinión'
                          : 'Invia Valutazione'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
