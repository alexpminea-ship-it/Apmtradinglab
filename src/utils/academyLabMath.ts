export interface CandlestickMetrics {
  open: number;
  high: number;
  low: number;
  close: number;
  range: number;
  body: number;
  upperWick: number;
  lowerWick: number;
  bodyPct: number;
  upperWickPct: number;
  lowerWickPct: number;
  direction: 'rialzista' | 'ribassista' | 'neutra';
  patternName: string;
  patternSummary: string;
  buyerPressurePct: number;
}

export function analyzeCandlestick(
  rawOpen: number,
  rawHigh: number,
  rawLow: number,
  rawClose: number
): CandlestickMetrics {
  const open = Number.isFinite(rawOpen) ? rawOpen : 50;
  const close = Number.isFinite(rawClose) ? rawClose : 50;
  const maxBody = Math.max(open, close);
  const minBody = Math.min(open, close);
  const high = Math.max(Number.isFinite(rawHigh) ? rawHigh : maxBody, maxBody);
  const low = Math.min(Number.isFinite(rawLow) ? rawLow : minBody, minBody);

  const range = Math.max(0.0001, high - low);
  const body = Math.abs(close - open);
  const upperWick = high - maxBody;
  const lowerWick = minBody - low;

  const bodyPct = Math.round((body / range) * 100);
  const upperWickPct = Math.round((upperWick / range) * 100);
  const lowerWickPct = Math.max(0, 100 - bodyPct - upperWickPct);

  const direction: CandlestickMetrics['direction'] =
    close > open + range * 0.02
      ? 'rialzista'
      : close < open - range * 0.02
        ? 'ribassista'
        : 'neutra';

  const buyerPressurePct = Math.round(((close - low) / range) * 100);

  let patternName = 'Candela Standard';
  let patternSummary =
    'Equilibrio relativo tra corpo e ombre. Va sempre letta nel contesto del trend e dei livelli di supporto o resistenza.';

  if (high === low) {
    patternName = 'Doji Piatta (Mercato Fermo)';
    patternSummary =
      'Nessuna escursione tra massimo e minimo: tipica di sessioni chiuse o liquidità quasi assente.';
  } else if (bodyPct <= 10) {
    patternName = 'Doji (Indecisione)';
    patternSummary =
      'Apertura e chiusura coincidono quasi: compratori e venditori hanno annullato le rispettive spinte. Segnala possibile pausa o inversione vicino a un livello chiave.';
  } else if (lowerWickPct >= 55 && bodyPct <= 35 && upperWickPct <= 18) {
    patternName = 'Hammer / Pin Bar Rialzista';
    patternSummary =
      'Forte rifiuto dei prezzi bassi: i venditori hanno spinto giù il mercato ma i compratori hanno assorbito tutto chiudendo in alto.';
  } else if (upperWickPct >= 55 && bodyPct <= 35 && lowerWickPct <= 18) {
    patternName = 'Shooting Star / Pin Bar Ribassista';
    patternSummary =
      'Forte rifiuto dei prezzi alti: tentativo di rottura fallito, i venditori hanno ripreso il controllo prima della chiusura.';
  } else if (bodyPct >= 78 && direction === 'rialzista') {
    patternName = 'Marubozu Rialzista (Momentum)';
    patternSummary =
      'Controllo quasi totale dei compratori dall’apertura alla chiusura, con ombre minime. Indica impulso forte o breakout convinto.';
  } else if (bodyPct >= 78 && direction === 'ribassista') {
    patternName = 'Marubozu Ribassista (Momentum)';
    patternSummary =
      'Controllo quasi totale dei venditori per tutta la durata della candela. Indica distribuzione aggressiva o rottura di un supporto.';
  } else if (upperWickPct >= 30 && lowerWickPct >= 30 && bodyPct <= 30) {
    patternName = 'Spinning Top (Equilibrio Instabile)';
    patternSummary =
      'Ampie oscillazioni sia sopra sia sotto senza un vincitore chiaro. Attendere la candela successiva per la direzione.';
  } else if (direction === 'rialzista') {
    patternName = 'Candela di Spinta Rialzista';
    patternSummary =
      'La chiusura è nettamente sopra l’apertura: la domanda ha prevalso nel periodo osservato.';
  } else if (direction === 'ribassista') {
    patternName = 'Candela di Spinta Ribassista';
    patternSummary =
      'La chiusura è nettamente sotto l’apertura: l’offerta ha prevalso nel periodo osservato.';
  }

  return {
    open,
    high,
    low,
    close,
    range: high - low,
    body,
    upperWick,
    lowerWick,
    bodyPct,
    upperWickPct,
    lowerWickPct,
    direction,
    patternName,
    patternSummary,
    buyerPressurePct,
  };
}

export interface RiskLabInput {
  capital: number;
  riskPct: number;
  stopLossPips: number;
  pipValuePerLot: number;
  rewardRatio: number;
}

export interface RiskLabResult {
  riskAmount: number;
  targetProfit: number;
  recommendedLots: number;
  breakEvenWinRatePct: number;
  afterFiveLosses: number;
  afterFiveLossesSafe1Pct: number;
  drawdownFiveLossesPct: number;
  drawdownRecoveryNeededPct: number;
  expectancyAt45Pct: number;
  curveChosen: number[];
  curveConservative: number[];
}

export function calculateRiskLab(input: RiskLabInput): RiskLabResult {
  const capital = Math.max(100, input.capital);
  const riskPct = Math.min(20, Math.max(0.25, input.riskPct));
  const stopLossPips = Math.max(1, input.stopLossPips);
  const pipValuePerLot = Math.max(0.1, input.pipValuePerLot);
  const rewardRatio = Math.max(0.5, input.rewardRatio);

  const riskAmount = capital * (riskPct / 100);
  const targetProfit = riskAmount * rewardRatio;
  const rawLots = riskAmount / (stopLossPips * pipValuePerLot);
  const recommendedLots = Math.max(0.01, Math.floor(rawLots * 100) / 100);
  const breakEvenWinRatePct = Math.round((1 / (1 + rewardRatio)) * 1000) / 10;

  const curveChosen: number[] = [capital];
  const curveConservative: number[] = [capital];
  let eqChosen = capital;
  let eqSafe = capital;
  for (let i = 0; i < 5; i++) {
    eqChosen = eqChosen * (1 - riskPct / 100);
    eqSafe = eqSafe * (1 - 0.01);
    curveChosen.push(Math.round(eqChosen * 100) / 100);
    curveConservative.push(Math.round(eqSafe * 100) / 100);
  }

  const afterFiveLosses = curveChosen[5];
  const afterFiveLossesSafe1Pct = curveConservative[5];
  const drawdownFiveLossesPct =
    Math.round(((capital - afterFiveLosses) / capital) * 1000) / 10;
  const drawdownRecoveryNeededPct =
    afterFiveLosses > 0
      ? Math.round(((capital - afterFiveLosses) / afterFiveLosses) * 1000) / 10
      : 0;

  // Mathematical expectancy in R at 45% win rate
  const expectancyAt45Pct =
    Math.round((0.45 * rewardRatio - 0.55 * 1) * 100) / 100;

  return {
    riskAmount: Math.round(riskAmount * 100) / 100,
    targetProfit: Math.round(targetProfit * 100) / 100,
    recommendedLots,
    breakEvenWinRatePct,
    afterFiveLosses,
    afterFiveLossesSafe1Pct,
    drawdownFiveLossesPct,
    drawdownRecoveryNeededPct,
    expectancyAt45Pct,
    curveChosen,
    curveConservative,
  };
}

export type OrderTypeId =
  | 'market_buy'
  | 'buy_limit'
  | 'buy_stop'
  | 'sell_limit'
  | 'sell_stop';

export interface OrderTypeScenario {
  id: OrderTypeId;
  label: string;
  direction: 'LONG' | 'SHORT';
  category: 'A Mercato' | 'Pendente';
  entryLevel: number; // relative to currentPrice = 100
  slLevel: number;
  tpLevel: number;
  summary: string;
  whenToUse: string;
  riskNote: string;
}

export const ORDER_TYPE_SCENARIOS: OrderTypeScenario[] = [
  {
    id: 'market_buy',
    label: 'Market Buy',
    direction: 'LONG',
    category: 'A Mercato',
    entryLevel: 100,
    slLevel: 96,
    tpLevel: 108,
    summary: 'Esecuzione immediata al miglior prezzo Ask disponibile in questo istante.',
    whenToUse: 'Quando il setup si è già confermato a chiusura candela e la distanza dello stop è coerente.',
    riskNote: 'Può subire slippage o spread allargato durante notizie ad alto impatto.',
  },
  {
    id: 'buy_limit',
    label: 'Buy Limit',
    direction: 'LONG',
    category: 'Pendente',
    entryLevel: 96,
    slLevel: 92,
    tpLevel: 105,
    summary: 'Ordine pendente di acquisto posizionato SOTTO il prezzo attuale per comprare su un ritracciamento.',
    whenToUse: 'Quando il trend è rialzista e vuoi attendere un supporto più conveniente senza inseguire il prezzo.',
    riskNote: 'Se il prezzo non ritraccia, l’ordine non viene eseguito (zero rischio, ma occasione mancata).',
  },
  {
    id: 'buy_stop',
    label: 'Buy Stop',
    direction: 'LONG',
    category: 'Pendente',
    entryLevel: 104,
    slLevel: 100,
    tpLevel: 112,
    summary: 'Ordine pendente di acquisto SOPRA il prezzo attuale che scatta solo in caso di rottura al rialzo.',
    whenToUse: 'Per catturare la conferma di breakout sopra una resistenza o massimo di sessione.',
    riskNote: 'Attenzione ai falsi breakout (spike) che attivano l’ordine e poi rientrano nel range.',
  },
  {
    id: 'sell_limit',
    label: 'Sell Limit',
    direction: 'SHORT',
    category: 'Pendente',
    entryLevel: 104,
    slLevel: 108,
    tpLevel: 95,
    summary: 'Ordine pendente di vendita posizionato SOPRA il prezzo attuale per vendere su un rimbalzo.',
    whenToUse: 'Quando la struttura è ribassista e attendi il ritest di una resistenza o zona di offerta.',
    riskNote: 'Posiziona sempre lo Stop Loss oltre il massimo della struttura di resistenza.',
  },
  {
    id: 'sell_stop',
    label: 'Sell Stop',
    direction: 'SHORT',
    category: 'Pendente',
    entryLevel: 96,
    slLevel: 100,
    tpLevel: 88,
    summary: 'Ordine pendente di vendita SOTTO il prezzo attuale che scatta alla rottura di un supporto.',
    whenToUse: 'Per entrare in momentum ribassista se il prezzo perde un livello chiave con volume.',
    riskNote: 'Non usarlo in mercati laterali stretti: rischia continui falsi segnali.',
  },
];

export interface TimeframePreset {
  id: '1m' | '15m' | '1H' | '4H' | 'D1';
  label: string;
  role: string;
  noiseLevel: string;
  summary: string;
  points: number[];
}

export const TIMEFRAME_PRESETS: TimeframePreset[] = [
  {
    id: '1m',
    label: '1m',
    role: 'Micro-esecuzione / Rumore',
    noiseLevel: 'Molto alto',
    summary: 'Molte false rotture e spread pesante in percentuale. Sconsigliato a chi inizia.',
    points: [42, 48, 41, 52, 45, 50, 44, 55, 49, 58, 51, 54, 48, 60, 53, 62, 57, 65],
  },
  {
    id: '15m',
    label: '15m',
    role: 'Intraday & Timing',
    noiseLevel: 'Medio',
    summary: 'Utile per affinare il punto di ingresso una volta definita la direzione su 1H o 4H.',
    points: [36, 42, 39, 46, 43, 51, 47, 55, 52, 59, 56, 63, 60, 68],
  },
  {
    id: '1H',
    label: '1H',
    role: 'Struttura Intraday',
    noiseLevel: 'Basso-Medio',
    summary: 'Il miglior equilibrio per leggere massimi/minimi crescenti (HH/HL) e sessioni di Londra/NY.',
    points: [30, 38, 34, 46, 41, 53, 49, 61, 56, 69],
  },
  {
    id: '4H',
    label: '4H',
    role: 'Swing & Bias Principale',
    noiseLevel: 'Basso',
    summary: 'Livelli molto rispettati dagli operatori istituzionali. Ideale per imparare a leggere il trend.',
    points: [26, 39, 34, 51, 46, 63, 58, 74],
  },
  {
    id: 'D1',
    label: 'Daily',
    role: 'Direzione Macro',
    noiseLevel: 'Minimo',
    summary: 'Ogni candela riassume un’intera giornata globale: la mappa più pulita per evitare di andare contro corrente.',
    points: [22, 36, 32, 49, 45, 64, 59, 78],
  },
];
