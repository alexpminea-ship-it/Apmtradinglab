import type { AppLanguage } from '../types/trading';
import type { AcademyModuleData } from './academyCurriculum';

export type AcademyLevelKey = AcademyModuleData['level'];

const LEVEL_LABELS: Record<AcademyLevelKey, { en: string; es: string; it: string }> = {
  Principiante: { en: 'Beginner', es: 'Principiante', it: 'Principiante' },
  Intermedio: { en: 'Intermediate', es: 'Intermedio', it: 'Intermedio' },
  Avanzato: { en: 'Advanced', es: 'Avanzado', it: 'Avanzato' },
  Esperto: { en: 'Expert', es: 'Experto', it: 'Esperto' },
};

export function tAcademyLevel(level: AcademyLevelKey, lang: AppLanguage): string {
  const entry = LEVEL_LABELS[level];
  if (!entry) return level;
  return lang === 'en' ? entry.en : lang === 'es' ? entry.es : entry.it;
}

export function tAcademyLevelFilter(
  filter: 'Tutti' | AcademyLevelKey,
  lang: AppLanguage
): string {
  if (filter === 'Tutti') {
    return lang === 'en' ? 'All' : lang === 'es' ? 'Todos' : 'Tutti';
  }
  return tAcademyLevel(filter, lang);
}

const MODULE_TAG_LABELS: Record<string, { en: string; es: string }> = {
  'modulo-0-leggere-il-grafico': { en: 'Absolute Basics', es: 'Base Absoluta' },
  'modulo-1-fondamenti': { en: 'Beginner', es: 'Principiante' },
  'modulo-2-price-action': { en: 'Beginner', es: 'Principiante' },
  'modulo-3-indicatori-confluence': { en: 'Intermediate', es: 'Intermedio' },
  'modulo-4-gestione-rischio': { en: 'Beginner', es: 'Principiante' },
  'modulo-5-strategie-operative': { en: 'Intermediate', es: 'Intermedio' },
  'modulo-6-diario-backtest': { en: 'Intermediate', es: 'Intermedio' },
  'modulo-7-macro-economia': { en: 'Advanced', es: 'Avanzado' },
  'modulo-8-ordini-esecuzione': { en: 'Advanced', es: 'Avanzado' },
  'modulo-9-trading-sistematico-bot': { en: 'Expert', es: 'Experto' },
};

export function tAcademyModuleBadge(
  mod: Pick<AcademyModuleData, 'id' | 'order' | 'level' | 'badge'>,
  lang: AppLanguage
): string {
  if (lang === 'it') return mod.badge;
  const tag = MODULE_TAG_LABELS[mod.id];
  const label = tag ? (lang === 'en' ? tag.en : tag.es) : tAcademyLevel(mod.level, lang);
  return lang === 'en'
    ? `Module ${mod.order} · ${label}`
    : `Módulo ${mod.order} · ${label}`;
}

const MODULE_TITLES: Record<string, { en: string; es: string }> = {
  'modulo-0-leggere-il-grafico': {
    en: 'Reading Charts from Zero',
    es: 'Leer el Gráfico desde Cero',
  },
  'modulo-1-fondamenti': {
    en: 'Trading Fundamentals & Psychology',
    es: 'Fundamentos y Psicología del Trading',
  },
  'modulo-2-price-action': {
    en: 'Technical Analysis & Price Action',
    es: 'Análisis Técnico y Acción del Precio',
  },
  'modulo-3-indicatori-confluence': {
    en: 'Technical Indicators & Confluence',
    es: 'Indicadores Técnicos y Confluencia',
  },
  'modulo-4-gestione-rischio': {
    en: 'Risk Management & Position Sizing',
    es: 'Gestión del Riesgo y Tamaño de Posición',
  },
  'modulo-5-strategie-operative': {
    en: 'Multi-Market Trading Strategies',
    es: 'Estrategias Operativas Multimercado',
  },
  'modulo-6-diario-backtest': {
    en: 'Trading Journal, Backtesting & Improvement',
    es: 'Diario de Trading, Backtest y Mejora Continua',
  },
  'modulo-7-macro-economia': {
    en: 'Macroeconomics & Economic Calendar',
    es: 'Macroeconomía y Calendario Económico',
  },
  'modulo-8-ordini-esecuzione': {
    en: 'Order Types, Execution & Active Management',
    es: 'Tipos de Orden, Ejecución y Gestión Avanzada',
  },
  'modulo-9-trading-sistematico-bot': {
    en: 'Systematic Trading, Regimes & Multi-Strategy Bots',
    es: 'Trading Sistemático, Regímenes y Bots Multiestrategia',
  },
};

export function tAcademyModuleTitle(
  mod: Pick<AcademyModuleData, 'id' | 'title'>,
  lang: AppLanguage
): string {
  if (lang === 'it') return mod.title;
  const entry = MODULE_TITLES[mod.id];
  return entry ? (lang === 'en' ? entry.en : entry.es) : mod.title;
}

const MODULE_SUMMARIES: Record<string, { en: string; es: string }> = {
  'modulo-0-leggere-il-grafico': {
    en: 'Start from absolute zero: price charts, OHLC candles, timeframes, trends, and support/resistance zones.',
    es: 'Empieza desde cero: gráficos de precio, velas OHLC, temporalidades, tendencias y soportes/resistencias.',
  },
  'modulo-1-fondamenti': {
    en: 'Understand global markets, sessions, spread, leverage, pips, lots, and disciplined trader psychology.',
    es: 'Comprende mercados globales, sesiones, spread, apalancamiento, pips, lotes y psicología disciplinada.',
  },
  'modulo-2-price-action': {
    en: 'Read Japanese candlesticks, market structure, key levels, and multi-timeframe alignment on Gold and Forex.',
    es: 'Lee velas japonesas, estructura de mercado, niveles clave y múltiples temporalidades en Oro y Forex.',
  },
  'modulo-3-indicatori-confluence': {
    en: 'Combine EMAs, VWAP, RSI, MACD, and ATR cleanly to filter high-quality setups without clutter.',
    es: 'Combina EMAs, VWAP, RSI, MACD y ATR de forma limpia para filtrar setups con mayor confluencia.',
  },
  'modulo-4-gestione-rischio': {
    en: 'Protect capital with the 1% rule, logical Stop Loss/Take Profit, R:R ratios, and exact lot calculations.',
    es: 'Protege el capital con la regla del 1%, Stop Loss/Take Profit, ratio R:R y cálculo exacto de lotes.',
  },
  'modulo-5-strategie-operative': {
    en: 'Structured trend-following pullbacks, range breakouts, fakeout filters, and daily execution routines.',
    es: 'Pullbacks de tendencia, rupturas de rango, filtros de falsas señales y rutinas operativas diarias.',
  },
  'modulo-6-diario-backtest': {
    en: 'Turn every demo trade into data: journal metrics, win rate, profit factor, expectancy, and backtesting.',
    es: 'Convierte cada trade demo en datos: métricas, win rate, profit factor, esperanza y backtesting.',
  },
  'modulo-7-macro-economia': {
    en: 'How central banks, interest rates, CPI, DXY, and yields move Forex pairs and Gold during news events.',
    es: 'Cómo bancos centrales, tipos, CPI, DXY y bonos mueven Forex y Oro durante las noticias.',
  },
  'modulo-8-ordini-esecuzione': {
    en: 'Master Market, Limit, and Stop orders, variable spread, slippage, swaps, break-even, and trailing stops.',
    es: 'Domina órdenes Market, Limit y Stop, spread variable, slippage, swaps, break-even y trailing stop.',
  },
  'modulo-9-trading-sistematico-bot': {
    en: 'Statistical edge, avoiding overfitting, volatility regimes, and multi-mode bot architecture with kill switches.',
    es: 'Ventaja estadística, evitar overfitting, regímenes de volatilidad y arquitectura de bots multimodo.',
  },
};

export function tAcademyModuleSummary(
  mod: Pick<AcademyModuleData, 'id' | 'summary'>,
  lang: AppLanguage
): string {
  if (lang === 'it') return mod.summary;
  const entry = MODULE_SUMMARIES[mod.id];
  return entry ? (lang === 'en' ? entry.en : entry.es) : mod.summary;
}

const LESSON_TITLES: Record<string, { en: string; es: string }> = {
  'les-0-1': {
    en: 'What Is a Price Chart & Candle Anatomy (OHLC)',
    es: 'Qué Es un Gráfico de Precio y Anatomía de la Vela (OHLC)',
  },
  'les-0-2': {
    en: 'Timeframes: Why 1-Minute and 4-Hour Tell Different Stories',
    es: 'Temporalidades: por qué 1 minuto y 4 horas cuentan historias distintas',
  },
  'les-0-3': {
    en: 'Trends (HH/HL), Sideways Ranges, Support & Resistance',
    es: 'Tendencias (HH/HL), Rango Lateral, Soportes y Resistencias',
  },
  'les-1-1': {
    en: 'What Is Trading, Global Markets & Sessions',
    es: 'Qué Es el Trading, Mercados y Sesiones Mundiales',
  },
  'les-1-2': {
    en: 'Core Mechanics: Spread, Leverage, Lots & Pips',
    es: 'Mecánica Operativa: Spread, Apalancamiento, Lotes y Pips',
  },
  'les-1-3': {
    en: 'Psychology: Trading vs Gambling, Discipline & Emotions',
    es: 'Psicología: Trading vs Apuestas, Disciplina y Emociones',
  },
  'les-2-1': {
    en: 'Japanese Candlestick Anatomy & Trend Dynamics',
    es: 'Anatomía de las Velas Japonesas y Dinámica de Tendencias',
  },
  'les-2-2': {
    en: 'Support, Resistance & Market Structure',
    es: 'Soportes, Resistencias y Estructura de Mercado',
  },
  'les-2-3': {
    en: 'Multiple Timeframes & Key Levels on Gold (XAU/USD)',
    es: 'Múltiples Temporalidades y Niveles Clave en Oro (XAU/USD)',
  },
  'les-3-1': {
    en: 'Exponential Moving Averages (EMA) & VWAP',
    es: 'Medias Móviles Exponenciales (EMA) y VWAP: Tendencia y Valor Justo',
  },
  'les-3-2': {
    en: 'Momentum Oscillators: RSI, MACD & Divergences',
    es: 'Osciladores de Momentum: RSI, MACD y Divergencias',
  },
  'les-3-3': {
    en: 'ATR & Confluence: Maximum Clarity on Clean Charts',
    es: 'ATR y el Arte de la Confluencia en Gráficos Limpios',
  },
  'les-4-1': {
    en: 'The 1% Rule & Capital Survival',
    es: 'La Regla del 1% y la Supervivencia del Capital',
  },
  'les-4-2': {
    en: 'Stop Loss, Take Profit & Risk/Reward Ratio (R:R)',
    es: 'Stop Loss, Take Profit y Ratio Riesgo/Beneficio (R:R)',
  },
  'les-4-3': {
    en: 'Step-by-Step Lot Sizing with Real Numbers',
    es: 'Cálculo de Lotes Paso a Paso con Ejemplos Numéricos Reales',
  },
  'les-5-1': {
    en: 'Strategy 1: Trend Following on Dynamic Pullbacks',
    es: 'Estrategia 1: Seguimiento de Tendencia en Retrocesos Dinámicos',
  },
  'les-5-2': {
    en: 'Strategy 2: Range Breakouts & Spotting Fakeouts',
    es: 'Estrategia 2: Rupturas de Rango y Detección de Falsas Señales',
  },
  'les-5-3': {
    en: 'When NOT to Trade & Daily Routine',
    es: 'Cuándo NO Operar y Rutina Operativa Diaria',
  },
  'les-6-1': {
    en: 'Using the Trading Journal to Build Statistical Edge',
    es: 'Cómo Usar el Diario de Trading para Construir Ventaja Estadística',
  },
  'les-6-2': {
    en: 'Real Metrics: Win Rate, Profit Factor & Expectancy',
    es: 'Métricas Reales: Win Rate, Profit Factor y Esperanza Matemática',
  },
  'les-6-3': {
    en: 'Backtesting & Monte Carlo Simulation Explained Simply',
    es: 'Backtesting y Simulación Monte Carlo Explicados Fácil',
  },
  'les-7-1': {
    en: 'Central Banks (Fed, ECB), Rates & Inflation (CPI)',
    es: 'Bancos Centrales (Fed, BCE), Tipos de Interés e Inflación (CPI)',
  },
  'les-7-2': {
    en: 'Why Gold Moves: Safe Haven, DXY & Yields',
    es: 'Por qué Se Mueve el Oro: Refugio, Índice Dólar (DXY) y Bonos',
  },
  'les-7-3': {
    en: 'Preparing for High-Impact News Safely',
    es: 'Cómo Prepararse para las Noticias sin Quemar la Cuenta',
  },
  'les-8-1': {
    en: 'Market, Limit & Stop Orders: Picking the Right Tool',
    es: 'Órdenes Market, Limit y Stop: Elige la Herramienta Correcta',
  },
  'les-8-2': {
    en: 'Hidden Costs: Variable Spread, Slippage & Overnight Swap',
    es: 'Costes Ocultos: Spread Variable, Slippage y Swap Nocturno',
  },
  'les-8-3': {
    en: 'Active Management: Break-Even, Partials & Trailing Stop',
    es: 'Gestión Activa: Break-Even Estructural, Parciales y Trailing Stop',
  },
  'les-9-1': {
    en: 'Statistical Edge, Profit Factor & Overfitting Trap',
    es: 'Ventaja Estadística, Profit Factor y Trampa del Overfitting',
  },
  'les-9-2': {
    en: 'Market Regimes & Volatility Filters (ATR & Correlation)',
    es: 'Regímenes de Mercado y Filtros de Volatilidad (ATR y Correlación)',
  },
  'les-9-3': {
    en: 'Multi-Mode Bot Architecture & Global Kill Switch',
    es: 'Arquitectura de Bots Multimodo y Kill Switch Global',
  },
};

export function tAcademyLessonTitle(
  lesson: { id: string; title: string },
  lang: AppLanguage
): string {
  if (lang === 'it') return lesson.title;
  const entry = LESSON_TITLES[lesson.id];
  return entry ? (lang === 'en' ? entry.en : entry.es) : lesson.title;
}
