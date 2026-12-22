import React from 'react';
import { Filter, Search } from 'lucide-react';
import type {
  AppLanguage,
  MarketAsset,
  MarketCategory,
  Mt5SiteSymbolMapping,
  TechnicalStructure,
  Timeframe,
} from '../types/trading';
import {
  getTranslations,
  tBias,
  tMarket,
  tStructure,
} from '../i18n/translations';
import {
  computeConfluenceScore,
  filterScannerAssets,
} from '../utils/calculations';

interface TechnicalScannerProps {
  assets: MarketAsset[];
  activeMarket: MarketCategory;
  selectedSymbol: string;
  onSelectAsset: (asset: MarketAsset) => void;
  timeframeFilter: Timeframe | 'Tutti';
  onTimeframeChange: (tf: Timeframe | 'Tutti') => void;
  structureFilter: TechnicalStructure | 'Tutte';
  onStructureChange: (s: TechnicalStructure | 'Tutte') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  feedStatus?: {
    connected: boolean;
    sourceLabel: string;
    updatedAtIso: string | null;
  };
  mt5Mappings?: Mt5SiteSymbolMapping[];
  lang: AppLanguage;
}

const STRUCTURE_OPTIONS: Array<TechnicalStructure | 'Tutte'> = [
  'Tutte',
  'Breakout con volume',
  'Pullback su EMA/Supporto',
  'Test livello chiave',
  'Rottura struttura',
];

const TIMEFRAME_OPTIONS: Array<Timeframe | 'Tutti'> = [
  'Tutti',
  '5m',
  '15m',
  '30m',
  '1H',
  '4H',
  'Daily',
  '1W',
];

export const TechnicalScanner: React.FC<TechnicalScannerProps> = ({
  assets,
  activeMarket,
  selectedSymbol,
  onSelectAsset,
  timeframeFilter,
  onTimeframeChange,
  structureFilter,
  onStructureChange,
  searchQuery,
  onSearchChange,
  feedStatus,
  mt5Mappings,
  lang,
}) => {
  const t = getTranslations(lang);
  const mt5Map = React.useMemo(() => {
    const m = new Map<string, Mt5SiteSymbolMapping>();
    if (mt5Mappings) {
      for (const item of mt5Mappings) {
        m.set(item.appSymbol.toUpperCase(), item);
      }
    }
    return m;
  }, [mt5Mappings]);
  const filtered = filterScannerAssets(assets, {
    market: activeMarket,
    timeframe: timeframeFilter,
    structure: structureFilter,
    searchQuery,
  });

  const resetFilters = () => {
    onTimeframeChange('Tutti');
    onStructureChange('Tutte');
    onSearchChange('');
  };

  return (
    <section
      aria-label={t.scanner.ariaLabel}
      className="obsidian-panel rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#F1F6FF]">
              {t.scanner.title}
            </h2>
            <span className="font-mono text-[11px] font-semibold text-[#59F6DB] bg-[#59F6DB]/12 border border-white/[0.08] px-2 py-0.5 rounded-md tabular-nums">
              {filtered.length}
            </span>
          </div>
          <p className="text-xs text-[#A3B4CD] mt-0.5">{t.scanner.subtitle}</p>
          <p className="text-[11px] text-[#A3B4CD] mt-1 font-mono">
            {feedStatus?.connected
              ? `DATI REALI · Fonte: ${feedStatus.sourceLabel} · Agg.: ${feedStatus.updatedAtIso ? new Date(feedStatus.updatedAtIso).toLocaleTimeString('it-IT') : '—'} · Ritardo indicativo ~5s · Solo analisi/demo`
              : 'SIMULAZIONE DIDATTICA · Dati reali non disponibili al momento (valori statici a scopo formativo)'}
          </p>
        </div>

        {/* Scanner Filters */}
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial min-w-[170px]">
            <Search
              className="h-4 w-4 text-[#59F6DB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.scanner.searchPlaceholder}
              aria-label={t.scanner.searchAria}
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] placeholder:text-[#6B7280] focus:outline-none focus:border-[#59F6DB]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="scanner-tf" className="sr-only">
              {t.scanner.tfFilterAria}
            </label>
            <select
              id="scanner-tf"
              value={timeframeFilter}
              onChange={(e) =>
                onTimeframeChange(e.target.value as Timeframe | 'Tutti')
              }
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              {TIMEFRAME_OPTIONS.map((tf) => (
                <option key={tf} value={tf}>
                  {tf === 'Tutti' ? t.scanner.tfAll : `${t.scanner.tfPrefix}${tf}`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Filter
              className="h-3.5 w-3.5 text-[#59F6DB] hidden sm:block"
              aria-hidden="true"
            />
            <label htmlFor="scanner-structure" className="sr-only">
              {t.scanner.structureFilterAria}
            </label>
            <select
              id="scanner-structure"
              value={structureFilter}
              onChange={(e) =>
                onStructureChange(
                  e.target.value as TechnicalStructure | 'Tutte'
                )
              }
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              {STRUCTURE_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st === 'Tutte'
                    ? t.scanner.structureAll
                    : tStructure(st, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-[#A3B4CD] mb-3">{t.scanner.emptyState}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#080E1B] border border-white/[0.12] text-xs font-medium text-[#59F6DB] hover:border-[#59F6DB]"
          >
            {t.scanner.resetFilters}
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Data Table */}
          <div className="hidden md:block max-h-[520px] overflow-y-auto overflow-x-auto scrollbar-thin mt-2">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[#0E1728]">
                <tr className="border-b border-white/[0.08] text-[11px] font-medium text-[#A3B4CD]">
                  <th className="py-2.5 pr-3">{t.scanner.colAsset}</th>
                  <th className="py-2.5 px-3">{t.scanner.colMarketTf}</th>
                  <th className="py-2.5 px-3">{t.scanner.colStructure}</th>
                  <th className="py-2.5 px-3">{t.scanner.colObservation}</th>
                  <th className="py-2.5 px-3 text-right">
                    {t.scanner.colInvalidation}
                  </th>
                  <th className="py-2.5 px-3 text-right">{t.scanner.colRR}</th>
                  <th className="py-2.5 pl-3 text-right">
                    {t.scanner.colConfluence}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#59F6DB]/10 text-xs">
                {filtered.map((asset) => {
                  const selected = asset.symbol === selectedSymbol;
                  const confluence = computeConfluenceScore(
                    asset.conditions,
                    lang
                  );
                  const biasColor =
                    asset.bias === 'Rialzista'
                      ? 'text-[#22C55E]'
                      : asset.bias === 'Ribassista'
                        ? 'text-[#EF4444]'
                        : 'text-[#59F6DB]';
                  return (
                    <tr
                      key={asset.symbol}
                      className={`transition-colors ${
                        selected
                          ? 'bg-[#59F6DB]/12'
                          : 'hover:bg-[#59F6DB]/[0.04]'
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <button
                          type="button"
                          onClick={() => onSelectAsset(asset)}
                          className="text-left focus:outline-none focus-visible:underline"
                        >
                          <div className="font-mono font-semibold text-[#F1F6FF] flex items-center gap-1.5">
                            <span>{asset.symbol}</span>
                            {(() => {
                              const mt5Info = mt5Map.get(asset.symbol.toUpperCase());
                              if (!mt5Info) return null;
                              return mt5Info.status === 'VERIFIED_TRADABLE' ? (
                                <span className="text-[10px] font-normal text-[#4ADE80]">
                                  · MT5 {mt5Info.brokerSymbol}
                                </span>
                              ) : (
                                <span className="text-[10px] font-normal text-[#F59E0B]">
                                  · Solo Analisi Didattica (Non su MT5)
                                </span>
                              );
                            })()}
                          </div>
                          <div className="text-[11px] text-[#A3B4CD]">
                            {asset.name}
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#A3B4CD]">
                        <span>{tMarket(asset.category, lang)}</span>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-[#F1F6FF]">
                          {asset.timeframe}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-[#F1F6FF] font-medium">
                          {tStructure(asset.structure, lang)}
                        </div>
                        <div className={`text-[11px] ${biasColor}`}>
                          {t.scanner.scenarioPrefix}
                          {tBias(asset.bias, lang)}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-[#59F6DB] whitespace-nowrap">
                        {asset.observationZone}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#EF4444] whitespace-nowrap">
                        {asset.invalidationLevel.toFixed(asset.decimals)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#F1F6FF] whitespace-nowrap">
                        1 : {asset.theoreticalRR.toFixed(1)}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectAsset(asset)}
                          className={`min-h-[34px] px-2.5 py-1 rounded-md font-mono text-xs font-medium transition-all ${
                            selected
                              ? 'gold-metallic-btn font-semibold'
                              : 'bg-[#080E1B] text-[#F1F6FF] border border-white/[0.08] hover:border-[#59F6DB]'
                          }`}
                        >
                          {confluence.metCount}/{confluence.totalCount} ·{' '}
                          {t.scanner.analyzeBtn}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden max-h-[480px] overflow-y-auto scrollbar-thin divide-y divide-[#59F6DB]/10 mt-2">
            {filtered.map((asset) => {
              const selected = asset.symbol === selectedSymbol;
              const confluence = computeConfluenceScore(asset.conditions, lang);
              const biasColor =
                asset.bias === 'Rialzista'
                  ? 'text-[#22C55E]'
                  : asset.bias === 'Ribassista'
                    ? 'text-[#EF4444]'
                    : 'text-[#59F6DB]';

              return (
                <button
                  key={asset.symbol}
                  type="button"
                  onClick={() => onSelectAsset(asset)}
                  className={`w-full text-left py-3.5 px-2 transition-colors ${
                    selected ? 'bg-[#59F6DB]/12 rounded-lg' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-[#F1F6FF]">
                        {asset.symbol}
                      </span>
                      {(() => {
                        const mt5Info = mt5Map.get(asset.symbol.toUpperCase());
                        if (!mt5Info) return null;
                        return mt5Info.status === 'VERIFIED_TRADABLE' ? (
                          <span className="text-[10px] font-mono text-[#4ADE80]">
                            MT5 {mt5Info.brokerSymbol}
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#F59E0B]">
                            Solo Didattica (No MT5)
                          </span>
                        );
                      })()}
                      <span className="text-xs text-[#A3B4CD]">
                        {tMarket(asset.category, lang)} · {asset.timeframe}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#59F6DB] tabular-nums">
                      {t.scanner.confluenceWord} {confluence.metCount}/
                      {confluence.totalCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#F1F6FF]">
                      {tStructure(asset.structure, lang)}
                    </span>
                    <span className={biasColor}>
                      {t.scanner.scenarioPrefix}
                      {tBias(asset.bias, lang)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#A3B4CD]">
                    <span className="text-[#59F6DB]">
                      {t.scanner.zoneShort} {asset.observationZone}
                    </span>
                    <span className="text-[#EF4444]">
                      {t.scanner.invShort}{' '}
                      {asset.invalidationLevel.toFixed(asset.decimals)}
                    </span>
                    <span>R:R 1:{asset.theoreticalRR.toFixed(1)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
