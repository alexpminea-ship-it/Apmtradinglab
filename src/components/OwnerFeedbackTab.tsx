import React, { useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  computeFeedbackSummary,
  getFeedbackCategoryLabel,
  type FeedbackCategory,
  type FeedbackStatus,
  type SiteFeedbackRecord,
} from '../services/feedbackService';

interface OwnerFeedbackTabProps {
  items: SiteFeedbackRecord[];
  lang: AppLanguage;
  readOnly: boolean;
  onUpdateStatus: (id: string, status: FeedbackStatus) => Promise<void>;
  onTogglePublic: (item: SiteFeedbackRecord, nextPublic: boolean) => Promise<void>;
  onSyncPublicStats: () => Promise<void>;
  onDelete: (id: string, isPublic?: boolean) => Promise<void>;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export const OwnerFeedbackTab: React.FC<OwnerFeedbackTabProps> = ({
  items,
  lang,
  readOnly,
  onUpdateStatus,
  onTogglePublic,
  onSyncPublicStats,
  onDelete,
}) => {
  const isEn = lang === 'en';
  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | 'all' | 'public'>('all');
  const [categoryFilter, setCategoryFilter] = useState<FeedbackCategory | 'all'>('all');
  const [busyId, setBusyId] = useState<string>('');
  const [syncingStats, setSyncingStats] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState('');

  const stats = useMemo(() => computeFeedbackSummary(items), [items]);
  const publicCount = useMemo(
    () => items.filter((item) => Boolean(item.isPublic)).length,
    [items]
  );

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter === 'public' && !item.isPublic) return false;
      if (statusFilter !== 'all' && statusFilter !== 'public' && item.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [items, statusFilter, categoryFilter]);

  const handleStatusChange = async (id: string, next: FeedbackStatus) => {
    if (readOnly) return;
    setBusyId(id);
    try {
      await onUpdateStatus(id, next);
    } finally {
      setBusyId('');
    }
  };

  const handleTogglePublic = async (item: SiteFeedbackRecord) => {
    if (readOnly) return;
    setBusyId(item.id);
    setSyncFeedback('');
    try {
      await onTogglePublic(item, !item.isPublic);
    } finally {
      setBusyId('');
    }
  };

  const handleSyncStats = async () => {
    if (readOnly || syncingStats) return;
    setSyncingStats(true);
    setSyncFeedback('');
    try {
      await onSyncPublicStats();
      setSyncFeedback(
        isEn
          ? 'Public rating summary updated.'
          : 'Media pubblica aggiornata sul sito.'
      );
      window.setTimeout(() => setSyncFeedback(''), 3000);
    } finally {
      setSyncingStats(false);
    }
  };

  const handleDelete = async (id: string, isPublic?: boolean) => {
    if (readOnly) return;
    setBusyId(id);
    try {
      await onDelete(id, isPublic);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Public Visibility Control Banner */}
      <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/25 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-[#59F6DB]">
            {isEn
              ? 'Public Ratings & Reviews Showcase'
              : 'Valutazione & Recensioni Pubbliche sul Sito'}
          </div>
          <p className="text-[11px] text-[#A3B4CD]">
            {isEn
              ? 'Use "Publish" on any review to show it to visitors (nickname, stars, and message only — no emails or IDs).'
              : 'Premi "Pubblica" sulle recensioni che vuoi mostrare a tutti sul sito (solo nickname, stelle e testo — zero email o ID).'}
          </p>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {syncFeedback && (
              <span className="text-[11px] text-[#57EDC4]">{syncFeedback}</span>
            )}
            <button
              type="button"
              disabled={syncingStats}
              onClick={() => void handleSyncStats()}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/40 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncingStats ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {isEn ? 'Update Public Rating' : 'Aggiorna media pubblica'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/30 p-4">
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>{isEn ? 'Average Rating' : 'Media Valutazioni'}</span>
            <Star className="h-4 w-4 fill-[#59F6DB] text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-[#59F6DB]">
            {stats.total > 0 ? `${stats.averageRating.toFixed(1)} / 5` : '—'}
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4">
          <div className="text-xs text-[#A3B4CD]">
            {isEn ? 'Total Submissions' : 'Feedback Totali'}
          </div>
          <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-[#F1F6FF]">
            {stats.total}
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4">
          <div className="text-xs text-[#A3B4CD]">
            {isEn ? 'Published Publicly' : 'Recensioni Pubbliche'}
          </div>
          <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-[#57EDC4]">
            {publicCount}
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4">
          <div className="text-xs text-[#A3B4CD]">
            {isEn ? 'New / Unread' : 'Nuovi da Leggere'}
          </div>
          <div className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-[#38BDF8]">
            {stats.newCount}
          </div>
        </div>
      </div>

      {/* Star Distribution */}
      {stats.total > 0 && (
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2">
          <div className="text-xs font-semibold text-[#F1F6FF] mb-2">
            {isEn ? 'Rating Breakdown' : 'Distribuzione Stelle'}
          </div>
          {([5, 4, 3, 2, 1] as const).map((star) => {
            const count = stats.distribution[star];
            const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-3 text-xs">
                <span className="w-10 font-mono tabular-nums text-[#59F6DB] shrink-0">
                  {star} ★
                </span>
                <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#59F6DB]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-14 text-right font-mono tabular-nums text-[#A3B4CD] shrink-0">
                  {count} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {(
            [
              { id: 'all', label: isEn ? `All (${items.length})` : `Tutti (${items.length})` },
              {
                id: 'public',
                label: isEn ? `Published (${publicCount})` : `Pubblicate (${publicCount})`,
              },
              {
                id: 'nuovo',
                label: isEn ? `New (${stats.newCount})` : `Nuovi (${stats.newCount})`,
              },
              {
                id: 'letto',
                label: isEn
                  ? `Read (${items.filter((i) => i.status === 'letto').length})`
                  : `Letti (${items.filter((i) => i.status === 'letto').length})`,
              },
              {
                id: 'pianificato',
                label: isEn ? `Planned (${stats.plannedCount})` : `Pianificati (${stats.plannedCount})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`pb-1 font-semibold border-b-2 transition-colors ${
                statusFilter === f.id
                  ? 'border-[#59F6DB] text-[#F1F6FF]'
                  : 'border-transparent text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          aria-label={isEn ? 'Filter by category' : 'Filtra per categoria'}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as FeedbackCategory | 'all')}
          className="min-h-[36px] px-3 rounded-lg bg-[#060B15] border border-white/[0.10] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
        >
          <option value="all">{isEn ? 'All categories' : 'Tutte le categorie'}</option>
          <option value="idea">{getFeedbackCategoryLabel('idea', lang)}</option>
          <option value="nuova_funzione">{getFeedbackCategoryLabel('nuova_funzione', lang)}</option>
          <option value="miglioramento">{getFeedbackCategoryLabel('miglioramento', lang)}</option>
          <option value="bug">{getFeedbackCategoryLabel('bug', lang)}</option>
          <option value="altro">{getFeedbackCategoryLabel('altro', lang)}</option>
        </select>
      </div>

      {/* Feedback List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] px-5 py-10 text-center space-y-1.5">
          <p className="text-sm font-semibold text-[#F1F6FF]">
            {isEn ? 'No feedback matching this filter yet' : 'Nessun feedback per questo filtro'}
          </p>
          <p className="text-xs text-[#A3B4CD]">
            {isEn
              ? 'Ratings and constructive ideas submitted from the footer box appear here in real time.'
              : 'Le valutazioni e le idee costruttive inviate dagli utenti dal box nel footer appariranno qui.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] divide-y divide-white/[0.06]">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-0.5" aria-label={`${item.rating} / 5`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3.5 w-3.5 ${
                          star <= item.rating
                            ? 'fill-[#59F6DB] text-[#59F6DB]'
                            : 'text-white/15'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                  <span className="font-semibold text-[#F1F6FF]">{item.authorName}</span>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="text-[#59F6DB]">
                    {getFeedbackCategoryLabel(item.category, lang)}
                  </span>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="font-mono text-[11px] text-[#A3B4CD]">
                    {item.section}
                  </span>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span
                    className={`font-semibold text-[11px] ${
                      item.status === 'pianificato'
                        ? 'text-[#57EDC4]'
                        : item.status === 'letto'
                          ? 'text-[#A3B4CD]'
                          : 'text-[#38BDF8]'
                    }`}
                  >
                    {item.status === 'pianificato'
                      ? isEn
                        ? 'Planned'
                        : 'Pianificato'
                      : item.status === 'letto'
                        ? isEn
                          ? 'Read'
                          : 'Letto'
                        : isEn
                          ? 'New'
                          : 'Nuovo'}
                  </span>
                  {item.isPublic && (
                    <>
                      <span className="text-white/25" aria-hidden="true">·</span>
                      <span className="text-[11px] font-semibold text-[#57EDC4]">
                        {isEn ? 'Visible on site' : 'Visibile sul sito'}
                      </span>
                    </>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-[#F1F6FF] leading-relaxed whitespace-pre-wrap break-words">
                  {item.message}
                </p>

                <div className="text-[11px] font-mono tabular-nums text-[#8E939D]">
                  {formatDate(item.createdAtIso)}
                </div>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap lg:flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleTogglePublic(item)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors ${
                      item.isPublic
                        ? 'bg-[#59F6DB]/15 border-[#59F6DB]/45 hover:border-[#59F6DB] text-[#59F6DB]'
                        : 'bg-[#22C55E]/12 border-[#22C55E]/35 hover:bg-[#22C55E]/20 text-[#57EDC4]'
                    }`}
                  >
                    {item.isPublic ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? 'Hide' : 'Nascondi'}</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? 'Publish' : 'Pubblica'}</span>
                      </>
                    )}
                  </button>
                  {item.status !== 'letto' && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleStatusChange(item.id, 'letto')}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#060B15] border border-white/[0.10] hover:border-white/25 text-[11px] font-medium text-[#A3B4CD] hover:text-[#F1F6FF] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Mark read' : 'Segna letto'}</span>
                    </button>
                  )}
                  {item.status !== 'pianificato' && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleStatusChange(item.id, 'pianificato')}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#060B15] border border-white/[0.10] hover:border-[#59F6DB]/40 text-[11px] font-medium text-[#A3B4CD] hover:text-[#59F6DB] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                      <span>{isEn ? 'Plan idea' : 'Pianifica'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleDelete(item.id, item.isPublic)}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 hover:bg-[#EF4444]/20 text-[11px] font-medium text-[#FF8AA3] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Delete' : 'Elimina'}</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
