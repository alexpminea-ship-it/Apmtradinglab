import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, MessageSquarePlus, Star } from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  fetchPublicFeedbackStats,
  fetchPublicReviews,
  getFeedbackCategoryLabel,
  resolvePublicRatingDisplay,
  subscribePublicFeedbackStats,
  subscribePublicReviews,
  type PublicFeedbackStatsRecord,
  type PublicReviewRecord,
} from '../services/feedbackService';

interface PublicReviewsSectionProps {
  lang: AppLanguage;
  onOpenFeedback: (initialRating?: number) => void;
  refreshKey?: number;
}

function formatReviewDate(iso: string, lang: AppLanguage): string {
  try {
    return new Date(iso).toLocaleDateString(
      lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'it-IT',
      {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }
    );
  } catch {
    return iso.slice(0, 10);
  }
}

export const PublicReviewsSection: React.FC<PublicReviewsSectionProps> = ({
  lang,
  onOpenFeedback,
  refreshKey = 0,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  const [reviews, setReviews] = useState<PublicReviewRecord[]>([]);
  const [stats, setStats] = useState<PublicFeedbackStatsRecord | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let active = true;
    const loadOnce = async () => {
      const [fetchedReviews, fetchedStats] = await Promise.all([
        fetchPublicReviews(12),
        fetchPublicFeedbackStats(),
      ]);
      if (!active) return;
      setReviews(fetchedReviews);
      setStats(fetchedStats);
      setLoaded(true);
    };

    const unsubReviews = subscribePublicReviews((nextReviews) => {
      if (!active) return;
      setReviews(nextReviews);
      setLoaded(true);
    }, 12);

    const unsubStats = subscribePublicFeedbackStats((nextStats) => {
      if (!active) return;
      setStats(nextStats);
      setLoaded(true);
    });

    const handleRefresh = () => {
      void loadOnce();
    };
    window.addEventListener('apm:public-reviews-updated', handleRefresh);
    return () => {
      active = false;
      unsubReviews();
      unsubStats();
      window.removeEventListener('apm:public-reviews-updated', handleRefresh);
    };
  }, [refreshKey]);

  const ratingDisplay = useMemo(
    () => resolvePublicRatingDisplay(stats, reviews),
    [stats, reviews]
  );

  // Only render real public data; never display placeholder/mock reviews or 0/5 ratings.
  if (!loaded || (ratingDisplay.totalCount === 0 && reviews.length === 0)) {
    return null;
  }

  const visibleReviews = showAll ? reviews : reviews.slice(0, 3);
  const roundedStars = Math.round(ratingDisplay.averageRating);

  const labels = isEn
    ? {
        heading: 'Community Rating & Reviews',
        ratingsCount: ratingDisplay.totalCount === 1 ? '1 rating' : `${ratingDisplay.totalCount} ratings`,
        featuredCount: reviews.length === 1 ? '1 featured review' : `${reviews.length} featured reviews`,
        leaveBtn: 'Write a review',
        showMore: `Show all reviews (${reviews.length})`,
        showLess: 'Show fewer',
      }
    : isEs
      ? {
          heading: 'Valoración y Reseñas de la Comunidad',
          ratingsCount:
            ratingDisplay.totalCount === 1 ? '1 valoración' : `${ratingDisplay.totalCount} valoraciones`,
          featuredCount: reviews.length === 1 ? '1 reseña destacada' : `${reviews.length} reseñas destacadas`,
          leaveBtn: 'Escribir reseña',
          showMore: `Ver todas las reseñas (${reviews.length})`,
          showLess: 'Mostrar menos',
        }
      : {
          heading: 'Valutazione & Recensioni della Community',
          ratingsCount:
            ratingDisplay.totalCount === 1 ? '1 valutazione' : `${ratingDisplay.totalCount} valutazioni`,
          featuredCount:
            reviews.length === 1 ? '1 recensione in evidenza' : `${reviews.length} recensioni in evidenza`,
          leaveBtn: 'Lascia una recensione',
          showMore: `Mostra tutte le recensioni (${reviews.length})`,
          showLess: 'Mostra meno',
        };

  return (
    <section
      aria-label={labels.heading}
      className="rounded-xl bg-[#0E1728] border border-white/[0.10] p-4 sm:p-5 space-y-4"
    >
      {/* Top Rating Summary Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-[#F1F6FF] tracking-tight">
            {labels.heading}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-xl font-mono tabular-nums font-bold text-[#59F6DB]">
              {ratingDisplay.averageRating.toFixed(1)}
              <span className="text-xs font-normal text-[#A3B4CD]"> / 5</span>
            </span>
            <span
              className="inline-flex items-center gap-0.5"
              aria-label={`${ratingDisplay.averageRating.toFixed(1)} / 5`}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-4 w-4 ${
                    star <= roundedStars
                      ? 'fill-[#59F6DB] text-[#59F6DB]'
                      : 'text-white/15'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </span>
            <span className="text-xs text-[#A3B4CD] font-mono tabular-nums">
              · {labels.ratingsCount}
              {reviews.length > 0 ? ` · ${labels.featuredCount}` : ''}
            </span>
          </div>
        </div>

        {/* Compact inline star breakdown when >= 2 ratings */}
        <div className="flex flex-wrap items-center gap-4">
          {ratingDisplay.totalCount >= 2 && (
            <div className="hidden sm:flex items-end gap-2.5" aria-hidden="true">
              {([5, 4, 3, 2, 1] as const).map((star) => {
                const count = ratingDisplay.distribution[star];
                const pct =
                  ratingDisplay.totalCount > 0
                    ? Math.round((count / ratingDisplay.totalCount) * 100)
                    : 0;
                return (
                  <div key={star} className="w-12 space-y-1">
                    <div className="h-1.5 w-full rounded bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded bg-[#59F6DB]"
                        style={{ width: `${count > 0 ? Math.max(10, pct) : 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#8E939D]">
                      <span>{star}★</span>
                      <span>{count}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenFeedback(5)}
            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#060B15] border border-white/[0.12] hover:border-[#59F6DB]/60 text-xs font-medium text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
            <span>{labels.leaveBtn}</span>
          </button>
        </div>
      </div>

      {/* Featured Public Reviews Grid */}
      {visibleReviews.length > 0 && (
        <div className="pt-4 border-t border-white/[0.06] space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleReviews.map((review) => (
              <article
                key={review.id}
                className="flex flex-col justify-between gap-3 rounded-lg bg-[#080E1B] border border-white/[0.06] p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-0.5"
                      aria-label={`${review.rating} / 5`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-3.5 w-3.5 ${
                            star <= review.rating
                              ? 'fill-[#59F6DB] text-[#59F6DB]'
                              : 'text-white/15'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#8E939D]">
                      {formatReviewDate(review.createdAtIso, lang)}
                    </span>
                  </div>

                  <p className="text-xs text-[#F1F6FF] leading-relaxed whitespace-pre-wrap break-words">
                    “{review.message}”
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-[#A3B4CD] pt-1">
                  <span className="font-semibold text-[#F1F6FF] truncate">
                    {review.authorName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#59F6DB] truncate">
                    {getFeedbackCategoryLabel(review.category, lang)}
                  </span>
                </div>
              </article>
            ))}
          </div>

          {reviews.length > 3 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="min-h-[34px] px-3.5 py-1 rounded-lg bg-transparent border border-white/[0.08] hover:border-[#59F6DB]/45 text-xs font-medium text-[#A3B4CD] hover:text-[#59F6DB] inline-flex items-center gap-1.5 transition-colors"
              >
                <span>{showAll ? labels.showLess : labels.showMore}</span>
                {showAll ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
