import React from 'react';
import { motion } from 'motion/react';
import { Check, Clock, Compass, X } from 'lucide-react';
import type { AppLanguage, MarketAsset } from '../types/trading';
import { getTranslations, tSessionName } from '../i18n/translations';
import { computeConfluenceScore } from '../utils/calculations';

interface ConfluenceAnalyzerProps {
  asset: MarketAsset;
  onSendToCalculator: (asset: MarketAsset) => void;
  lang: AppLanguage;
}

export const ConfluenceAnalyzer: React.FC<ConfluenceAnalyzerProps> = ({
  asset,
  onSendToCalculator,
  lang,
}) => {
  const t = getTranslations(lang);
  const confluence = computeConfluenceScore(asset.conditions, lang);
  const fmt = (n: number) => n.toFixed(asset.decimals);

  return (
    <section
      aria-label={t.confluence.ariaLabel}
      className="obsidian-panel rounded-xl p-4 sm:p-5 flex flex-col gap-5"
    >
      {/* Header + Score Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#A3B4CD]">
            <Compass className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
            <span>{t.confluence.headerTag}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#59F6DB]">{asset.symbol}</span>
          </div>
          <h2 className="text-lg font-semibold text-[#F1F6FF] mt-1">
            {confluence.metCount}/{confluence.totalCount}{' '}
            {t.confluence.conditionsMetSuffix}
          </h2>
          <p className="text-xs text-[#A3B4CD]">{confluence.label}</p>
        </div>

        <motion.button
          whileTap={{ scale: 0.985 }}
          type="button"
          onClick={() => onSendToCalculator(asset)}
          className="gold-metallic-btn min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
        >
          {t.confluence.simulateBtnPrefix} {asset.symbol}
        </motion.button>
      </div>

      {/* 3-Column Metrics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1: Static & Dynamic Levels */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold text-[#A3B4CD]">
            {t.confluence.levelsHeading} ({asset.timeframe})
          </h3>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-[#59F6DB]/10">
              <span className="text-[#A3B4CD]">{t.confluence.staticRes}</span>
              <span className="font-mono tabular-nums text-[#59F6DB]">
                {asset.staticResistance.map(fmt).join(' · ')}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#59F6DB]/10">
              <span className="text-[#A3B4CD]">{t.confluence.staticSup}</span>
              <span className="font-mono tabular-nums text-[#22C55E]">
                {asset.staticSupport.map(fmt).join(' · ')}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#59F6DB]/10">
              <span className="text-[#A3B4CD]">{t.confluence.ema20}</span>
              <span className="font-mono tabular-nums text-[#F1F6FF]">
                {fmt(asset.dynamicEma20)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#59F6DB]/10">
              <span className="text-[#A3B4CD]">{t.confluence.ema50}</span>
              <span className="font-mono tabular-nums text-[#F1F6FF]">
                {fmt(asset.dynamicEma50)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-[#A3B4CD]">
                {t.confluence.invalidation}
              </span>
              <span className="font-mono tabular-nums text-[#EF4444]">
                {fmt(asset.invalidationLevel)}
              </span>
            </div>
          </div>
        </div>

        {/* Column 2: Momentum, Trend Strength & Trading Sessions */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold text-[#A3B4CD]">
            {t.confluence.momentumHeading}
          </h3>

          {/* RSI Bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#A3B4CD]">{t.confluence.rsiLabel}</span>
              <span className="font-mono tabular-nums font-semibold text-[#F1F6FF]">
                {asset.rsi14.toFixed(1)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#080E1B] border border-[#59F6DB]/10 overflow-hidden">
              <motion.div
                key={`rsi-${asset.symbol}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full origin-left"
                style={{
                  width: `${Math.min(100, Math.max(0, asset.rsi14))}%`,
                  backgroundColor:
                    asset.rsi14 >= 65
                      ? '#59F6DB'
                      : asset.rsi14 <= 35
                        ? '#EF4444'
                        : '#22C55E',
                }}
              />
            </div>
          </div>

          {/* Trend Strength Bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#A3B4CD]">
                {t.confluence.trendStrengthLabel}
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#59F6DB]">
                {asset.trendStrength}/100
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#080E1B] border border-[#59F6DB]/10 overflow-hidden">
              <motion.div
                key={`trend-${asset.symbol}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full origin-left bg-gradient-to-r from-[#B68A1E] via-[#59F6DB] to-[#59F6DB]"
                style={{ width: `${asset.trendStrength}%` }}
              />
            </div>
          </div>

          {/* Trading Sessions */}
          <div className="space-y-2 pt-1">
            {asset.sessions.map((session) => (
              <div
                key={session.name}
                className="flex items-center justify-between text-xs py-1.5 border-b border-[#59F6DB]/10 last:border-b-0"
              >
                <div className="flex items-center gap-2">
                  <Clock
                    className={`h-3.5 w-3.5 ${
                      session.active ? 'text-[#59F6DB]' : 'text-[#6B7280]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[#F1F6FF]">
                    {tSessionName(session.name, lang)}
                  </span>
                  <span className="font-mono text-[11px] text-[#A3B4CD]">
                    {session.hoursCet}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    session.active ? 'text-[#22C55E]' : 'text-[#6B7280]'
                  }`}
                >
                  {session.active
                    ? t.confluence.sessionActive
                    : t.confluence.sessionLow}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Column 3: Objective 5-Point Confluence Breakdown */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-[#A3B4CD]">
            {t.confluence.verificationHeading}
          </h3>
          <ul className="space-y-2.5">
            {asset.conditions.map((cond) => (
              <li
                key={cond.id}
                className="flex items-start gap-2.5 text-xs pb-2 border-b border-[#59F6DB]/10 last:border-b-0"
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded ${
                    cond.met
                      ? 'bg-[#59F6DB]/20 text-[#59F6DB]'
                      : 'bg-[#EF4444]/15 text-[#EF4444]'
                  }`}
                  aria-label={
                    cond.met
                      ? t.confluence.condMetAria
                      : t.confluence.condUnmetAria
                  }
                >
                  {cond.met ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <X className="h-3 w-3" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <div className="font-medium text-[#F1F6FF]">{cond.label}</div>
                  <div className="text-[11px] text-[#A3B4CD] mt-0.5">
                    {cond.detail}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Didactic Observation Note */}
      <div className="pt-3 border-t border-white/[0.08] text-xs text-[#A3B4CD] leading-relaxed">
        <strong className="text-[#59F6DB] font-medium">
          {t.confluence.didacticNotePrefix}
        </strong>{' '}
        {asset.educationalNote}
      </div>
    </section>
  );
};
