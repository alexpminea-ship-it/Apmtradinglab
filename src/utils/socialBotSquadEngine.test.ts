import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeHookPerformanceHistory,
  createDefaultWeeklyCalendar,
  detectComplianceViolations,
  FORMAT_DIMENSIONS,
  generateSocialContentPackage,
  validateContentPackageForDownload,
} from './socialBotSquadEngine';

describe('socialBotSquadEngine - Content Studio & 9-Agent Squad', () => {
  it('generates 3 distinct English variants with verified site provenance and exact format specs', () => {
    const carouselRes = generateSocialContentPackage(
      'tools',
      'carousel',
      'XAUUSD Structure & Risk'
    );
    assert.equal(carouselRes.package.variants.length, 3);
    assert.equal(carouselRes.package.scheduledSlotCet, '12:30 CET');
    assert.ok(carouselRes.package.provenance.sourceLabel.includes('XAUUSD'));
    assert.equal(carouselRes.package.fallbackUsed, false);
    assert.equal(carouselRes.package.status, 'draft');

    const firstCarousel = carouselRes.package.variants[0];
    assert.ok(firstCarousel.slides);
    assert.ok(
      firstCarousel.slides.length >= 5 && firstCarousel.slides.length <= 7
    );
    assert.equal(FORMAT_DIMENSIONS.carousel.width, 1080);
    assert.equal(FORMAT_DIMENSIONS.carousel.height, 1350);

    const reelRes = generateSocialContentPackage(
      'calendar_event',
      'reel',
      'USD Core CPI Release'
    );
    assert.equal(FORMAT_DIMENSIONS.reel.width, 720);
    assert.equal(FORMAT_DIMENSIONS.reel.height, 1280);
    assert.ok(reelRes.package.variants[0].reelScript);
    assert.equal(reelRes.package.variants[0].reelScript.length, 4);

    const check = validateContentPackageForDownload(
      reelRes.package,
      reelRes.package.variants[0]
    );
    assert.equal(check.passed, true);
    assert.equal(check.blockers.length, 0);
  });

  it('triggers Compliance Veto and Academy/Checklist safe fallback on profit promises or weak data', () => {
    assert.ok(
      detectComplianceViolations('Get guaranteed profit +250% monthly').length >= 1
    );

    const vetoRes = generateSocialContentPackage(
      'tools',
      'reel',
      'Free signals guaranteed profit +200% ROI'
    );
    assert.equal(vetoRes.package.fallbackUsed, true);
    assert.ok(vetoRes.package.fallbackReason?.includes('Compliance VETO'));
    assert.ok(
      vetoRes.debate.some(
        (d) => d.agentRole === 'COMPLIANCE' && d.opinion === 'VETO'
      )
    );
    // Fallback content itself must pass strict pre-download compliance check
    const check = validateContentPackageForDownload(
      vetoRes.package,
      vetoRes.package.variants[0]
    );
    assert.equal(check.passed, true);
  });

  it('blocks download when edited hook exceeds mobile length or contains prohibited claims', () => {
    const res = generateSocialContentPackage(
      'academy',
      'post',
      'Module 4 Risk Management'
    );
    const badVariant = {
      ...res.package.variants[0],
      hook: 'This super long mobile hook definitely exceeds one hundred and five characters so Instagram crops the headline completely on small phones',
      caption: 'No disclaimer here, guaranteed profit +300% ROI!',
    };
    const check = validateContentPackageForDownload(res.package, badVariant);
    assert.equal(check.passed, false);
    assert.ok(check.blockers.length >= 2);
  });

  it('learns from historical logged performance metrics to rank winning hook patterns first', () => {
    const history = createDefaultWeeklyCalendar();
    const pkg = history[0];
    const contrarianVariant = pkg.variants.find(
      (v) => v.hookPatternType === 'CONTRARIAN'
    );
    assert.ok(contrarianVariant);
    pkg.selectedVariantId = contrarianVariant.id;
    pkg.metrics = {
      views: 15000,
      saves: 950,
      skipRatePct: 16.2,
      shares: 120,
    };

    const insight = analyzeHookPerformanceHistory(history);
    assert.equal(insight.bestPattern, 'CONTRARIAN');
    assert.equal(insight.sampleSize, 1);

    const nextGen = generateSocialContentPackage(
      'academy',
      'carousel',
      'Module 2 Structure',
      { historicalPackages: history }
    );
    assert.equal(
      nextGen.package.variants[0].hookPatternType,
      'CONTRARIAN'
    );
  });

  it('supports full_site objective with REAL_SITE_DATA provenance and weekly calendar slots', () => {
    const res = generateSocialContentPackage(
      'full_site',
      'carousel',
      'Complete APM Trading Lab Ecosystem'
    );
    assert.equal(res.package.objective, 'full_site');
    assert.equal(res.package.provenance.dataKind, 'REAL_SITE_DATA');
    assert.equal(res.package.fallbackUsed, false);
    const check = validateContentPackageForDownload(res.package, res.package.variants[0]);
    assert.equal(check.passed, true);

    const cal = createDefaultWeeklyCalendar();
    assert.ok(cal.some((p) => p.objective === 'full_site' && p.contentType === 'carousel'));
    assert.ok(cal.some((p) => p.objective === 'full_site' && p.contentType === 'reel'));
  });
});
