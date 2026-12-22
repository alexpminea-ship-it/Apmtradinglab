import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  X,
  Folder,
  FolderOpen,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { AppLanguage, AssetClass, MarketAsset } from '../types/trading';
import { tMarket } from '../i18n/translations';

interface MarketSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: MarketAsset[];
  selectedSymbol: string;
  onSelectAsset: (asset: MarketAsset) => void;
  lang: AppLanguage;
}

interface CategoryFolder {
  id: AssetClass;
  folderLabel: string;
  category: AssetClass;
  iconColor: string;
}

const CATEGORY_FOLDERS: CategoryFolder[] = [
  {
    id: 'Forex',
    folderLabel: 'FOREX_MAJORS_MINORS',
    category: 'Forex',
    iconColor: '#59F6DB',
  },
  {
    id: 'Metalli',
    folderLabel: 'METALLI_PREZIOSI',
    category: 'Metalli',
    iconColor: '#59F6DB',
  },
  {
    id: 'Materie Prime',
    folderLabel: 'MATERIE_PRIME_ENERGIA',
    category: 'Materie Prime',
    iconColor: '#E6C66E',
  },
  {
    id: 'Crypto',
    folderLabel: 'CRYPTO_ASSETS',
    category: 'Crypto',
    iconColor: '#F59E0B',
  },
  {
    id: 'Azioni',
    folderLabel: 'INDICI_AZIONI',
    category: 'Azioni',
    iconColor: '#C8A24A',
  },
];

export const MarketSearchModal: React.FC<MarketSearchModalProps> = ({
  isOpen,
  onClose,
  assets,
  selectedSymbol,
  onSelectAsset,
  lang,
}) => {
  const [query, setQuery] = useState('');
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({
    Metalli: true, // open metals by default
  });
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const toggleFolder = (cat: string) => {
    setOpenFolders((prev) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return assets.filter(
      (a) =>
        a.symbol.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        tMarket(a.category, lang).toLowerCase().includes(q) ||
        a.structure.toLowerCase().includes(q)
    );
  }, [assets, query, lang]);

  if (!isOpen) return null;

  const placeholderText =
    lang === 'en'
      ? 'Enter symbol to search (e.g. XAUUSD, EURUSD)...'
      : lang === 'es'
      ? 'Introduce símbolo para buscar (ej. XAUUSD, EURUSD)...'
      : 'Inserisci simbolo per ricerca (es. XAUUSD, EURUSD)...';

  const titleText =
    lang === 'en'
      ? 'Market Symbol Browser'
      : lang === 'es'
      ? 'Buscador de Símbolos de Mercado'
      : 'Ricerca Simboli & Categorie';

  const subtitleText =
    lang === 'en'
      ? 'Search across all asset classes or browse category folders'
      : lang === 'es'
      ? 'Busca en todas las clases de activos o explora carpetas'
      : 'Cerca tra tutti gli asset di mercato o esplora le cartelle';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="market-search-title"
      className="fixed inset-0 z-50 flex items-start justify-center pt-8 sm:pt-16 p-3 bg-black/85 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -10 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="w-full max-w-2xl bg-[#090A0F] border border-[#59F6DB]/30 rounded-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.9),0_0_30px_-5px_rgba(212,175,55,0.25)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header & Search Bar */}
        <div className="p-4 sm:p-5 border-b border-[#59F6DB]/15 bg-[#0C0D14]/90 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/30 text-[#59F6DB]">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="market-search-title"
                  className="text-base sm:text-lg font-bold font-display text-[#F1F6FF]"
                >
                  {titleText}
                </h2>
                <p className="text-xs text-[#8EA2BF]">{subtitleText}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={
                lang === 'en'
                  ? 'Close search'
                  : lang === 'es'
                    ? 'Cerrar búsqueda'
                    : 'Chiudi ricerca'
              }
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[#8EA2BF] hover:text-[#F1F6FF] border border-white/10 transition-colors"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Search Input Bar (MetaTrader 5 / cTrader style) */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#59F6DB]">
              <Search className="h-5 w-5" aria-hidden="true" />
            </div>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholderText}
              className="w-full min-h-[46px] pl-11 pr-10 rounded-xl bg-[#060A14] border border-[#59F6DB]/35 focus:border-[#59F6DB] focus:ring-1 focus:ring-[#59F6DB] text-sm text-[#F1F6FF] placeholder-[#73716B] font-mono transition-colors outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label={
                  lang === 'en'
                    ? 'Clear search'
                    : lang === 'es'
                      ? 'Borrar búsqueda'
                      : 'Cancella testo'
                }
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#8EA2BF] hover:text-[#F1F6FF]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-3 sm:p-5 max-h-[60vh] overflow-y-auto space-y-3 scrollbar-thin">
          {/* SEARCH RESULTS VIEW */}
          {query.trim().length > 0 ? (
            <div>
              <div className="flex items-center justify-between px-2 pb-2 text-xs text-[#8EA2BF]">
                <span>
                  {lang === 'en'
                    ? `Results found: ${filteredAssets.length}`
                    : lang === 'es'
                    ? `Resultados encontrados: ${filteredAssets.length}`
                    : `Risultati trovati: ${filteredAssets.length}`}
                </span>
                <span className="font-mono text-[#59F6DB]">"{query}"</span>
              </div>

              {filteredAssets.length === 0 ? (
                <div className="text-center py-10 px-4 space-y-2">
                  <p className="text-sm font-medium text-[#F1F6FF]">
                    {lang === 'en'
                      ? 'No matching symbols found'
                      : lang === 'es'
                      ? 'No se encontraron símbolos coincidentes'
                      : 'Nessun simbolo corrispondente trovato'}
                  </p>
                  <p className="text-xs text-[#8EA2BF]">
                    {lang === 'en'
                      ? 'Try searching with ticker (e.g. XAU, EUR) or category'
                      : lang === 'es'
                      ? 'Prueba buscando por ticker (ej. XAU, EUR) o categoría'
                      : 'Prova a cercare con il ticker (es. XAU, EUR, BTC) o per categoria'}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filteredAssets.map((asset) => {
                    const isSelected = asset.symbol === selectedSymbol;
                    const isPos = asset.changePct24h >= 0;
                    return (
                      <button
                        key={asset.symbol}
                        type="button"
                        onClick={() => {
                          onSelectAsset(asset);
                          onClose();
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#59F6DB]/15 border-[#59F6DB] shadow-[0_0_20px_-5px_rgba(212,175,55,0.3)]'
                            : 'bg-[#060A14] hover:bg-[#0E0F17] border-[#59F6DB]/15 hover:border-[#59F6DB]/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2 rounded-lg bg-[#59F6DB]/10 text-[#59F6DB] shrink-0">
                            <Sparkles className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-sm text-[#F1F6FF]">
                                {asset.symbol}
                              </span>
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#1A1810] text-[#59F6DB] border border-[#59F6DB]/30">
                                {tMarket(asset.category, lang)}
                              </span>
                            </div>
                            <p className="text-xs text-[#8EA2BF] truncate">
                              {asset.name}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-sm text-[#F1F6FF]">
                            {asset.price.toFixed(asset.decimals)}
                          </div>
                          <div
                            className={`font-mono text-xs font-semibold flex items-center justify-end gap-1 ${
                              isPos ? 'text-[#22C55E]' : 'text-[#EF4444]'
                            }`}
                          >
                            {isPos ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : (
                              <TrendingDown className="h-3 w-3" />
                            )}
                            <span>
                              {isPos ? '+' : ''}
                              {asset.changePct24h.toFixed(2)}%
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* FOLDER-BASED CATEGORY HIERARCHY (Matches Screenshot) */
            <div className="space-y-2">
              {CATEGORY_FOLDERS.map((folder) => {
                const categoryAssets = assets.filter(
                  (a) => a.category === folder.category
                );
                const isExpanded = !!openFolders[folder.category];
                const activeCount = categoryAssets.filter(
                  (a) => a.symbol === selectedSymbol
                ).length;
                const totalCount = categoryAssets.length;

                return (
                  <div
                    key={folder.id}
                    className="rounded-xl border border-[#59F6DB]/20 bg-[#06070B] overflow-hidden transition-colors"
                  >
                    {/* Folder Header Row (Matches MT5 format in screenshot) */}
                    <button
                      type="button"
                      onClick={() => toggleFolder(folder.category)}
                      className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {isExpanded ? (
                          <FolderOpen
                            className="h-5 w-5 text-[#59F6DB] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Folder
                            className="h-5 w-5 text-[#59F6DB] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-mono font-bold text-xs sm:text-sm text-[#F1F6FF] tracking-wide">
                          {folder.folderLabel}
                        </span>
                        <span className="text-[11px] text-[#8EA2BF] hidden sm:inline">
                          ({tMarket(folder.category, lang)})
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-mono shrink-0">
                        <span className="text-[#59F6DB] font-semibold">
                          {activeCount} / {totalCount}
                        </span>
                        <ChevronRight
                          className={`h-4 w-4 text-[#8EA2BF] transition-transform duration-200 ${
                            isExpanded ? 'rotate-90 text-[#59F6DB]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                    </button>

                    {/* Folder Children (Instruments) */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18, ease: 'easeInOut' }}
                          className="border-t border-[#59F6DB]/15 bg-[#040508]/60 divide-y divide-white/[0.04]"
                        >
                          {categoryAssets.map((asset) => {
                            const isSelected = asset.symbol === selectedSymbol;
                            const isPos = asset.changePct24h >= 0;

                            return (
                              <button
                                key={asset.symbol}
                                type="button"
                                onClick={() => {
                                  onSelectAsset(asset);
                                  onClose();
                                }}
                                className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                                  isSelected
                                    ? 'bg-[#59F6DB]/15 text-[#59F6DB]'
                                    : 'hover:bg-white/[0.04] text-[#D8D6CF]'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      isSelected
                                        ? 'bg-[#59F6DB] ring-4 ring-[#59F6DB]/20'
                                        : 'bg-[#8EA2BF]/40'
                                    }`}
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-bold text-xs sm:text-sm text-[#F1F6FF]">
                                        {asset.symbol}
                                      </span>
                                      {isSelected && (
                                        <span className="text-[10px] font-semibold text-[#59F6DB] bg-[#59F6DB]/20 px-1.5 py-0.5 rounded">
                                          {lang === 'en' ? 'Active' : lang === 'es' ? 'Activo' : 'Attivo'}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[#8EA2BF] truncate">
                                      {asset.name}
                                    </p>
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className="font-mono font-semibold text-xs text-[#F1F6FF]">
                                    {asset.price.toFixed(asset.decimals)}
                                  </div>
                                  <div
                                    className={`font-mono text-[11px] font-medium flex items-center justify-end gap-1 ${
                                      isPos ? 'text-[#22C55E]' : 'text-[#EF4444]'
                                    }`}
                                  >
                                    {isPos ? '+' : ''}
                                    {asset.changePct24h.toFixed(2)}%
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 sm:p-4 border-t border-[#59F6DB]/15 bg-[#0C0D14]/90 flex items-center justify-between text-xs text-[#8EA2BF]">
          <span className="hidden sm:inline">
            {lang === 'en'
              ? 'Press ESC to close'
              : lang === 'es'
              ? 'Pulsa ESC para cerrar'
              : 'Premi ESC per chiudere'}
          </span>
          <span className="font-mono text-[#59F6DB]">
            {lang === 'en'
              ? `${assets.length} total instruments available`
              : lang === 'es'
              ? `${assets.length} instrumentos disponibles`
              : `${assets.length} strumenti totali disponibili`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#59F6DB]/20 text-[#59F6DB] border border-[#59F6DB]/40 hover:bg-[#59F6DB]/30 transition-colors font-medium"
          >
            {lang === 'en' ? 'Close' : lang === 'es' ? 'Cerrar' : 'Chiudi'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
