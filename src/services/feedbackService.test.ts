import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicFeedbackStatsPayload,
  buildPublicReviewPayload,
  computeFeedbackSummary,
  resolvePublicRatingDisplay,
  sanitizeFeedbackPayload,
} from './feedbackService.ts';

describe('feedbackService pure helpers', () => {
  it('sanitizes ratings, defaults author name, clamps message length, and cleans section', () => {
    const out = sanitizeFeedbackPayload({
      authorName: '  ',
      rating: 9,
      category: 'nuova_funzione',
      section: 'analisi?foo=bar',
      message: `  ${'a'.repeat(950)}  `,
      language: 'it',
    });

    assert.equal(out.authorName, 'Visitatore');
    assert.equal(out.rating, 5);
    assert.equal(out.category, 'nuova_funzione');
    assert.equal(out.section, 'analisifoobar');
    assert.equal(out.message.length, 800);

    const low = sanitizeFeedbackPayload({
      authorName: 'Marco',
      rating: 0,
      category: 'bug',
      section: '',
      message: 'Piccolo bug su mobile',
      language: 'en',
    });
    assert.equal(low.authorName, 'Marco');
    assert.equal(low.rating, 1);
    assert.equal(low.section, 'dashboard');
  });

  it('computes average rating, star distribution, and status counts accurately', () => {
    const stats = computeFeedbackSummary([
      { rating: 5, status: 'nuovo' },
      { rating: 5, status: 'pianificato' },
      { rating: 4, status: 'letto' },
      { rating: 2, status: 'nuovo' },
    ]);

    assert.equal(stats.total, 4);
    assert.equal(stats.averageRating, 4.0);
    assert.equal(stats.newCount, 2);
    assert.equal(stats.plannedCount, 1);
    assert.equal(stats.distribution[5], 2);
    assert.equal(stats.distribution[4], 1);
    assert.equal(stats.distribution[3], 0);
    assert.equal(stats.distribution[2], 1);
    assert.equal(stats.distribution[1], 0);

    const empty = computeFeedbackSummary([]);
    assert.equal(empty.total, 0);
    assert.equal(empty.averageRating, 0);
  });

  it('builds sanitized public review projections and resolves rating fallback accurately', () => {
    const pub = buildPublicReviewPayload({
      id: 'fb_123456',
      authorName: '  ',
      rating: 7,
      category: 'miglioramento',
      message: `Ottima suite! ${'x'.repeat(420)}`,
      language: 'it',
    });
    assert.equal(pub.authorName, 'Visitatore');
    assert.equal(pub.rating, 5);
    assert.equal(pub.approved, true);
    assert.ok(pub.message.length <= 400);
    assert.ok(pub.message.endsWith('...'));

    const statsPayload = buildPublicFeedbackStatsPayload([
      { rating: 5, status: 'nuovo' },
      { rating: 4, status: 'letto' },
      { rating: 5, status: 'pianificato' },
    ]);
    assert.equal(statsPayload.id, 'feedback');
    assert.equal(statsPayload.totalCount, 3);
    assert.equal(statsPayload.averageRating, 4.7);
    assert.equal(statsPayload.dist5, 2);
    assert.equal(statsPayload.dist4, 1);

    const fromStats = resolvePublicRatingDisplay(
      { ...statsPayload, updatedAtIso: '2026-12-20T12:00:00.000Z' },
      [{ rating: 3 }]
    );
    assert.equal(fromStats.totalCount, 3);
    assert.equal(fromStats.averageRating, 4.7);

    const fromReviewsFallback = resolvePublicRatingDisplay(null, [
      { rating: 5 },
      { rating: 4 },
    ]);
    assert.equal(fromReviewsFallback.totalCount, 2);
    assert.equal(fromReviewsFallback.averageRating, 4.5);
    assert.equal(fromReviewsFallback.distribution[5], 1);
  });
});
