import React, { useEffect, useState } from 'react';
import { BookmarkPlus, CheckCircle2, Trash2, BarChart3, Compass } from 'lucide-react';
import { getTranslations, tMarket, TRANSLATIONS } from '../i18n/translations';
import { BacktestSimulator } from './BacktestSimulator';
import type {
  AppLanguage,
  AssetClass,
  MarketAsset,
  SavedStrategy,
  Timeframe,
} from '../types/trading';

interface StrategyBuilderProps {
  strategies: SavedStrategy[];
  assets?: MarketAsset[];
  onSaveStrategy: (strategy: SavedStrategy) => void;
  onDeleteStrategy: (id: string) => void;
  lang: AppLanguage;
}

const MARKETS: AssetClass[] = [
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
];
const TIMEFRAMES: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily', '1W'];

const isAnyDefault = (
  val: string,
  field: keyof typeof TRANSLATIONS.it.strategy.defaults
) =>
  val === TRANSLATIONS.it.strategy.defaults[field] ||
  val === TRANSLATIONS.en.strategy.defaults[field] ||
  val === TRANSLATIONS.es.strategy.defaults[field];

export const StrategyBuilder: React.FC<StrategyBuilderProps> = ({
  strategies,
  assets,
  onSaveStrategy,
  onDeleteStrategy,
  lang,
}) => {
  const t = getTranslations(lang);
  const [builderTab, setBuilderTab] = useState<'builder' | 'backtest'>('builder');
  const [step, setStep] = useState<number>(1);
  const [name, setName] = useState(t.strategy.defaults.name);
  const [market, setMarket] = useState<AssetClass>('Metalli');
  const [timeframe, setTimeframe] = useState<Timeframe>('1H');
  const [entryRule, setEntryRule] = useState(t.strategy.defaults.entry);
  const [confirmationFilter, setConfirmationFilter] = useState(
    t.strategy.defaults.filter
  );
  const [invalidationRule, setInvalidationRule] = useState(
    t.strategy.defaults.invalidation
  );
  const [targetRule, setTargetRule] = useState(t.strategy.defaults.target);
  const [riskPerTradePct, setRiskPerTradePct] = useState<number>(1.5);
  const [maxDailyTrades, setMaxDailyTrades] = useState<number>(2);
  const [psychologyNote, setPsychologyNote] = useState(
    t.strategy.defaults.psychology
  );
  const [formError, setFormError] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string>('');

  useEffect(() => {
    const defs = getTranslations(lang).strategy.defaults;
    setName((prev) => (isAnyDefault(prev, 'name') ? defs.name : prev));
    setEntryRule((prev) => (isAnyDefault(prev, 'entry') ? defs.entry : prev));
    setConfirmationFilter((prev) =>
      isAnyDefault(prev, 'filter') ? defs.filter : prev
    );
    setInvalidationRule((prev) =>
      isAnyDefault(prev, 'invalidation') ? defs.invalidation : prev
    );
    setTargetRule((prev) =>
      isAnyDefault(prev, 'target') ? defs.target : prev
    );
    setPsychologyNote((prev) =>
      isAnyDefault(prev, 'psychology') ? defs.psychology : prev
    );
  }, [lang]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !entryRule.trim() || !invalidationRule.trim()) {
      setFormError(t.strategy.errorRequired);
      return;
    }
    setFormError('');
    const newStrategy: SavedStrategy = {
      id: `strat-${Date.now()}`,
      name: name.trim(),
      market,
      timeframe,
      entryRule: entryRule.trim(),
      confirmationFilter: confirmationFilter.trim(),
      invalidationRule: invalidationRule.trim(),
      targetRule: targetRule.trim(),
      riskPerTradePct,
      maxDailyTrades,
      psychologyNote: psychologyNote.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onSaveStrategy(newStrategy);
    setSavedNotice(t.strategy.savedToast(newStrategy.name));
    setTimeout(() => setSavedNotice(''), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Top Switcher: Strategy Rules vs Backtest Simulator */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-2.5 rounded-xl bg-[#0E1728] border border-white/[0.08]">
        <div className="inline-flex rounded-xl bg-[#060B15] p-1 border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setBuilderTab('builder')}
            className={`min-h-[38px] px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
              builderTab === 'builder'
                ? 'gold-metallic-btn font-bold'
                : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
            }`}
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? 'Rules & Library'
                : lang === 'es'
                ? 'Reglas y Biblioteca'
                : 'Regole & Libreria'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBuilderTab('backtest')}
            className={`min-h-[38px] px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
              builderTab === 'backtest'
                ? 'gold-metallic-btn font-bold'
                : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
            }`}
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? 'Backtest Simulator'
                : lang === 'es'
                ? 'Simulador de Backtest'
                : 'Simulatore Backtest & Monte Carlo'}
            </span>
            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#59F6DB]/30 text-[#59F6DB] border border-[#59F6DB]/50">
              PRO
            </span>
          </button>
        </div>

        <span className="text-xs text-[#A3B4CD] font-mono px-2">
          {strategies.length} {lang === 'en' ? 'Strategies loaded' : lang === 'es' ? 'Estrategias cargadas' : 'Strategie caricate'}
        </span>
      </div>

      {builderTab === 'backtest' ? (
        <BacktestSimulator strategies={strategies} assets={assets} lang={lang} />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Guided 4-Step Builder */}
          <section
            aria-label={t.strategy.ariaBuilder}
            className="xl:col-span-7 obsidian-panel rounded-xl p-5"
          >
            <div className="pb-4 border-b border-white/[0.08]">
              <h2 className="text-lg font-semibold text-[#F1F6FF]">
                {t.strategy.title}
              </h2>
              <p className="text-xs text-[#A3B4CD] mt-0.5">{t.strategy.subtitle}</p>
            </div>

        {/* Step Indicator Tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 my-4"
          role="tablist"
          aria-label={t.strategy.tabsAria}
        >
          {t.strategy.steps.map((lbl, idx) => {
            const num = idx + 1;
            const active = step === num;
            return (
              <button
                key={num}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStep(num)}
                className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium text-left transition-all ${
                  active
                    ? 'bg-[#59F6DB]/18 text-[#59F6DB] border border-[#59F6DB]/50 '
                    : 'bg-[#080E1B] text-[#A3B4CD] border border-white/[0.08] hover:text-[#F1F6FF]'
                }`}
              >
                {lbl}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="strat-name"
                  className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                >
                  {t.strategy.nameLabel}
                </label>
                <input
                  id="strat-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="strat-market"
                    className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                  >
                    {t.strategy.marketLabel}
                  </label>
                  <select
                    id="strat-market"
                    value={market}
                    onChange={(e) => setMarket(e.target.value as AssetClass)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  >
                    {MARKETS.map((m) => (
                      <option key={m} value={m}>
                        {tMarket(m, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="strat-tf"
                    className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                  >
                    {t.strategy.tfLabel}
                  </label>
                  <select
                    id="strat-tf"
                    value={timeframe}
                    onChange={(e) => setTimeframe(e.target.value as Timeframe)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  >
                    {TIMEFRAMES.map((tf) => (
                      <option key={tf} value={tf}>
                        {tf}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="strat-entry"
                  className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                >
                  {t.strategy.entryLabel}
                </label>
                <textarea
                  id="strat-entry"
                  rows={3}
                  value={entryRule}
                  onChange={(e) => setEntryRule(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
              <div>
                <label
                  htmlFor="strat-filter"
                  className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                >
                  {t.strategy.filterLabel}
                </label>
                <textarea
                  id="strat-filter"
                  rows={2}
                  value={confirmationFilter}
                  onChange={(e) => setConfirmationFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="strat-inv"
                  className="block text-xs font-medium text-[#EF4444] mb-1.5"
                >
                  {t.strategy.invalidationLabel}
                </label>
                <textarea
                  id="strat-inv"
                  rows={3}
                  value={invalidationRule}
                  onChange={(e) => setInvalidationRule(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#EF4444]"
                />
              </div>
              <div>
                <label
                  htmlFor="strat-target"
                  className="block text-xs font-medium text-[#22C55E] mb-1.5"
                >
                  {t.strategy.targetLabel}
                </label>
                <textarea
                  id="strat-target"
                  rows={2}
                  value={targetRule}
                  onChange={(e) => setTargetRule(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#22C55E]"
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="strat-risk"
                    className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                  >
                    {t.strategy.riskLabel}
                  </label>
                  <input
                    id="strat-risk"
                    type="number"
                    min="0.25"
                    max="10"
                    step="0.25"
                    value={riskPerTradePct}
                    onChange={(e) => setRiskPerTradePct(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="strat-max"
                    className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                  >
                    {t.strategy.maxDailyLabel}
                  </label>
                  <input
                    id="strat-max"
                    type="number"
                    min="1"
                    max="10"
                    step="1"
                    value={maxDailyTrades}
                    onChange={(e) => setMaxDailyTrades(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="strat-psy"
                  className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                >
                  {t.strategy.psychologyLabel}
                </label>
                <textarea
                  id="strat-psy"
                  rows={2}
                  value={psychologyNote}
                  onChange={(e) => setPsychologyNote(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-3 py-2 text-xs text-[#FF8AA3]"
            >
              {formError}
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/40 px-3 py-2 text-xs text-[#59F6DB] flex items-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{savedNotice}</span>
            </div>
          )}

          {/* Step Navigation & Save */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/[0.08]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs font-medium text-[#F1F6FF] disabled:opacity-40"
              >
                {t.strategy.backBtn}
              </button>
              {step < 4 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(4, s + 1))}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#161822] border border-white/[0.08] text-xs font-medium text-[#59F6DB] hover:border-[#59F6DB]/50"
                >
                  {t.strategy.nextBtn}
                </button>
              )}
            </div>

            <button
              type="submit"
              className="gold-metallic-btn min-h-[44px] px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              <span>{t.strategy.saveBtn}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Live Preview + Saved Strategies */}
      <section
        aria-label={t.strategy.savedListAria}
        className="xl:col-span-5 obsidian-panel rounded-xl p-5 space-y-5"
      >
        <div className="pb-3 border-b border-white/[0.08]">
          <h3 className="text-base font-semibold text-[#F1F6FF]">
            {t.strategy.savedListTitle} ({strategies.length})
          </h3>
          <p className="text-xs text-[#A3B4CD] mt-0.5">
            {t.strategy.savedListSubtitle}
          </p>
        </div>

        <div className="divide-y divide-[#59F6DB]/10">
          {strategies.map((strat) => (
            <article
              key={strat.id}
              className="py-4 first:pt-0 last:pb-0 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-[#F1F6FF]">
                    {strat.name}
                  </h4>
                  <p className="text-[11px] text-[#A3B4CD] mt-0.5">
                    {tMarket(strat.market, lang)} · {strat.timeframe} ·{' '}
                    {t.strategy.riskWord}{' '}
                    <span className="font-mono text-[#59F6DB]">
                      {strat.riskPerTradePct}%
                    </span>{' '}
                    · Max {strat.maxDailyTrades}
                    {t.strategy.perDaySuffix}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteStrategy(strat.id)}
                  aria-label={t.strategy.deleteAria(strat.name)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#A3B4CD] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="text-xs text-[#A3B4CD] space-y-1 leading-relaxed">
                <p>
                  <strong className="text-[#F1F6FF] font-medium">
                    {t.strategy.entryShort}
                  </strong>{' '}
                  {strat.entryRule}
                </p>
                <p>
                  <strong className="text-[#EF4444] font-medium">
                    {t.strategy.invalidationShort}
                  </strong>{' '}
                  {strat.invalidationRule}
                </p>
                <p>
                  <strong className="text-[#22C55E] font-medium">
                    {t.strategy.targetShort}
                  </strong>{' '}
                  {strat.targetRule}
                </p>
                <p className="text-[11px] text-[#A3B4CD]">
                  {t.strategy.disciplineShort} {strat.psychologyNote}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
      )}
    </div>
  );
};
