import type { AppLanguage } from '../types/trading';

export type TradeDecision = 'long' | 'short' | 'wait';

export interface MiniCandle {
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface ChartChallengeItem {
  id: string;
  symbol: string;
  timeframe: string;
  zoneLabel: string;
  candles: MiniCandle[];
  correctDecision: TradeDecision;
  titleIt: string;
  titleEn: string;
  titleEs: string;
  promptIt: string;
  promptEn: string;
  promptEs: string;
  explainIt: string;
  explainEn: string;
  explainEs: string;
}

export interface MarketQuizQuestion {
  id: string;
  questionIt: string;
  questionEn: string;
  questionEs: string;
  optionsIt: [string, string, string];
  optionsEn: [string, string, string];
  optionsEs: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explainIt: string;
  explainEn: string;
  explainEs: string;
}

export interface RiskSimulationResult {
  riskPerTradeEur: number;
  targetPerTradeEur: number;
  expectedRPerTrade: number;
  projected20TradesEur: number;
  projected20TradesPct: number;
  fiveLossDrawdownPct: number;
  fiveLossBalanceEur: number;
  breakevenWinRatePct: number;
  curvePoints: number[]; // 21 points (trade 0..20)
  riskLevel: 'safe' | 'moderate' | 'danger';
}

export const CHART_CHALLENGES: ChartChallengeItem[] = [
  {
    id: 'xau-sweep-hammer',
    symbol: 'XAUUSD',
    timeframe: 'H1',
    zoneLabel: 'Support 2652',
    candles: [
      { open: 68, high: 72, low: 60, close: 62 },
      { open: 62, high: 65, low: 52, close: 55 },
      { open: 55, high: 58, low: 46, close: 49 },
      { open: 49, high: 52, low: 40, close: 42 },
      { open: 42, high: 47, low: 14, close: 45 }, // Strong sweep pin bar
      { open: 45, high: 60, low: 43, close: 58 }, // Bullish confirmation
    ],
    correctDecision: 'long',
    titleIt: 'Liquidity Sweep + Pin Bar su Supporto',
    titleEn: 'Liquidity Sweep + Support Pin Bar',
    titleEs: 'Barrido de Liquidez + Pin Bar en Soporte',
    promptIt: 'Il prezzo buca il supporto, assorbe subito i venditori e chiude sopra con conferma rialzista. Cosa fai?',
    promptEn: 'Price sweeps below support, rejects sellers strongly, and confirms bullish close. What do you do?',
    promptEs: 'El precio barre el soporte, rechaza con fuerza a los vendedores y confirma cierre alcista. ¿Qué haces?',
    explainIt: 'Setup Long da manuale: la lunga ombra inferiore segnala assorbimento istituzionale e lo stop-loss resta corto sotto il minimo.',
    explainEn: 'Textbook Long: the deep lower wick shows institutional absorption with a clean, tight stop-loss below the low.',
    explainEs: 'Entrada Long clásica: la mecha inferior larga muestra absorción institucional y permite un stop loss corto.',
  },
  {
    id: 'eur-fake-breakout',
    symbol: 'EURUSD',
    timeframe: 'M30',
    zoneLabel: 'Resistance 1.0920',
    candles: [
      { open: 38, high: 48, low: 35, close: 46 },
      { open: 46, high: 58, low: 44, close: 56 },
      { open: 56, high: 68, low: 54, close: 65 },
      { open: 65, high: 76, low: 63, close: 74 },
      { open: 74, high: 94, low: 62, close: 63 }, // Shooting star rejection
      { open: 63, high: 65, low: 48, close: 50 }, // Bearish follow-through
    ],
    correctDecision: 'short',
    titleIt: 'Falso Breakout su Resistenza',
    titleEn: 'Resistance Fake Breakout',
    titleEs: 'Falsa Ruptura en Resistencia',
    promptIt: 'Dopo un rally veloce, una candela rompe i massimi ma viene subito respinta chiudendo rossa sotto il livello.',
    promptEn: 'After a fast rally, price spikes above the high but slams back below the level with a bearish close.',
    promptEs: 'Tras un rally rápido, una vela rompe máximos pero cierra con rechazo por debajo del nivel.',
    explainIt: 'Setup Short valido: i compratori tardivi restano intrappolati sopra la resistenza. L’invalidazione è chiara sopra il picco.',
    explainEn: 'Valid Short setup: late breakout buyers are trapped above resistance, giving a clean invalidation above the wick high.',
    explainEs: 'Setup Short válido: los compradores tardíos quedan atrapados arriba y el stop queda claro sobre el máximo.',
  },
  {
    id: 'gbp-chop-range',
    symbol: 'GBPUSD',
    timeframe: 'M15',
    zoneLabel: 'Mid-Range Chop',
    candles: [
      { open: 48, high: 58, low: 42, close: 51 },
      { open: 51, high: 56, low: 44, close: 47 },
      { open: 47, high: 57, low: 43, close: 52 },
      { open: 52, high: 59, low: 45, close: 48 },
      { open: 48, high: 55, low: 43, close: 50 },
      { open: 50, high: 56, low: 44, close: 49 },
    ],
    correctDecision: 'wait',
    titleIt: 'Laterale Sporco a Metà Range',
    titleEn: 'Choppy Mid-Range Consolidation',
    titleEs: 'Rango Sucio en Mitad de Zona',
    promptIt: 'Candele piccole, ombre su entrambi i lati e nessuna direzione netta prima di Londra. Qual è la mossa disciplinata?',
    promptEn: 'Small bodies, wicks on both sides, and zero direction before London open. What is the disciplined move?',
    promptEs: 'Velas pequeñas, mechas a ambos lados y sin dirección clara antes de Londres. ¿Cuál es la decisión disciplinada?',
    explainIt: 'Saper ASPETTARE protegge il capitale: a metà range il rapporto R:R è sfavorevole e gli spread mangiano il margine.',
    explainEn: 'WAITING is a position: trading mid-range chop delivers poor R:R and unnecessary stop-outs.',
    explainEs: 'ESPERAR protege tu capital: operar en mitad de un rango ofrece mal ratio R:R y pérdidas evitables.',
  },
];

export const MARKET_QUIZ_QUESTIONS: MarketQuizQuestion[] = [
  {
    id: 'q-rr-breakeven',
    questionIt: 'Con un rapporto Rischio/Rendimento di 1:2, qual è il Win Rate minimo per andare in pari (prima delle commissioni)?',
    questionEn: 'With a 1:2 Risk/Reward ratio, what is the minimum Win Rate to break even (before fees)?',
    questionEs: 'Con un ratio Riesgo/Beneficio de 1:2, ¿cuál es el Win Rate mínimo para quedar en empate?',
    optionsIt: ['50%', '33.3%', '25%'],
    optionsEn: ['50%', '33.3%', '25%'],
    optionsEs: ['50%', '33.3%', '25%'],
    correctIndex: 1,
    explainIt: 'Formula: 1 / (1 + R) = 1 / 3 = 33,3%. Ecco perché non serve indovinare sempre: serve un R:R sano!',
    explainEn: 'Formula: 1 / (1 + R) = 1 / 3 = 33.3%. You do not need to win most trades when your R:R is structured.',
    explainEs: 'Fórmula: 1 / (1 + R) = 1 / 3 = 33,3%. Por eso un buen R:R importa más que acertar siempre.',
  },
  {
    id: 'q-overlap-session',
    questionIt: 'Quale sovrapposizione di sessioni genera storicamente la massima liquidità su Forex e Oro (XAUUSD)?',
    questionEn: 'Which session overlap historically offers the highest liquidity on Forex & Gold (XAUUSD)?',
    questionEs: '¿Qué solapamiento de sesiones ofrece históricamente mayor liquidez en Forex y Oro?',
    optionsIt: ['Sydney + Tokyo', 'Londra + New York', 'Tokyo + Chiusura NY'],
    optionsEn: ['Sydney + Tokyo', 'London + New York', 'Tokyo + NY Close'],
    optionsEs: ['Sídney + Tokio', 'Londres + Nueva York', 'Tokio + Cierre NY'],
    correctIndex: 1,
    explainIt: 'Tra Londra e New York (13:00–16:00 UTC circa) convergono le principali banche e i volumi sull’Oro.',
    explainEn: 'London + New York overlap concentrates global institutional flow and tighter spreads.',
    explainEs: 'El cruce Londres + Nueva York concentra el mayor volumen institucional y spreads más ajustados.',
  },
  {
    id: 'q-loss-recovery',
    questionIt: 'Se un conto subisce un drawdown del -50%, di quanto deve crescere per tornare esattamente in pari?',
    questionEn: 'If an account suffers a -50% drawdown, how much gain is needed just to break even?',
    questionEs: 'Si una cuenta cae un -50%, ¿cuánto necesita ganar para volver al capital inicial?',
    optionsIt: ['+50%', '+75%', '+100%'],
    optionsEn: ['+50%', '+75%', '+100%'],
    optionsEs: ['+50%', '+75%', '+100%'],
    correctIndex: 2,
    explainIt: 'Passare da 500 € a 1.000 € richiede un +100%! Ecco perché limitare il rischio per trade all’1% è vitale.',
    explainEn: 'Going from €500 back to €1,000 requires +100%. Protecting downside always comes first.',
    explainEs: 'Pasar de 500 € a 1.000 € exige +100%. Limitar el riesgo al 1% evita daños difíciles de recuperar.',
  },
  {
    id: 'q-weekend-forex',
    questionIt: 'Quando è chiuso il mercato Forex istituzionale?',
    questionEn: 'When is the institutional Forex market closed?',
    questionEs: '¿Cuándo permanece cerrado el mercado Forex institucional?',
    optionsIt: ['Solo la domenica mattina', 'Da venerdì sera a domenica sera (UTC)', 'Mai, è aperto 24/7'],
    optionsEn: ['Sunday morning only', 'Friday evening to Sunday evening (UTC)', 'Never, it is open 24/7'],
    optionsEs: ['Solo domingos por la mañana', 'Viernes noche a domingo noche (UTC)', 'Nunca, abre 24/7'],
    correctIndex: 1,
    explainIt: 'Le Crypto sono 24/7, mentre Forex e metalli si fermano nel weekend fino alle 22:00 UTC di domenica.',
    explainEn: 'Crypto trades 24/7, whereas Forex and metals close from Friday evening until Sunday 22:00 UTC.',
    explainEs: 'Las criptos operan 24/7, pero Forex y metales cierran el fin de semana hasta el domingo 22:00 UTC.',
  },
];

export function computeRiskSimulation(params: {
  balanceEur: number;
  riskPct: number;
  rewardRatio: number;
  winRatePct: number;
}): RiskSimulationResult {
  const balance = Math.max(100, Number.isFinite(params.balanceEur) ? params.balanceEur : 1000);
  const riskPct = Math.max(0.25, Math.min(10, Number.isFinite(params.riskPct) ? params.riskPct : 1));
  const rr = Math.max(0.5, Math.min(6, Number.isFinite(params.rewardRatio) ? params.rewardRatio : 2));
  const winRate = Math.max(10, Math.min(90, Number.isFinite(params.winRatePct) ? params.winRatePct : 45)) / 100;

  const riskPerTradeEur = (balance * riskPct) / 100;
  const targetPerTradeEur = riskPerTradeEur * rr;
  const expectedRPerTrade = winRate * rr - (1 - winRate);
  const projected20TradesEur = expectedRPerTrade * riskPerTradeEur * 20;
  const projected20TradesPct = (projected20TradesEur / balance) * 100;

  // Compounded drawdown after 5 consecutive stop-outs
  const remainingFactor = Math.pow(1 - riskPct / 100, 5);
  const fiveLossBalanceEur = balance * remainingFactor;
  const fiveLossDrawdownPct = (1 - remainingFactor) * 100;
  const breakevenWinRatePct = (1 / (1 + rr)) * 100;

  const curvePoints: number[] = [];
  for (let i = 0; i <= 20; i += 1) {
    curvePoints.push(Math.max(0, balance + expectedRPerTrade * riskPerTradeEur * i));
  }

  const riskLevel: RiskSimulationResult['riskLevel'] =
    riskPct <= 1.5 ? 'safe' : riskPct <= 2.5 ? 'moderate' : 'danger';

  return {
    riskPerTradeEur,
    targetPerTradeEur,
    expectedRPerTrade,
    projected20TradesEur,
    projected20TradesPct,
    fiveLossDrawdownPct,
    fiveLossBalanceEur,
    breakevenWinRatePct,
    curvePoints,
    riskLevel,
  };
}

export function pickLocalizedText(
  lang: AppLanguage,
  it: string,
  en: string,
  es: string
): string {
  if (lang === 'en') return en;
  if (lang === 'es') return es;
  return it;
}
