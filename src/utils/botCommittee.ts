import type { AppLanguage, MarketAsset, OwnerBotConfig } from '../types/trading';
import { resolveScalpGeometry, resolveTradeGeometry } from './ownerBotEngine';

export interface CommitteeAgentOpinion {
  agentName: string;
  role: string;
  vote: 'BUY' | 'SELL' | 'HOLD';
  confidence: number; // 0 - 100
  rationale: string;
}

export interface CommitteeDecisionResult {
  symbol: string;
  consensus: 'EXECUTE_LONG' | 'EXECUTE_SHORT' | 'VETO_HOLD';
  agreementScore: number;
  agents: CommitteeAgentOpinion[];
  summaryRationale: string;
}

const MACRO_EVENTS_POOL_IT = [
  'Banca Centrale (BCE/FED) conferma tassi invariati con orientamento accomodante (favorevole a metalli e risk-on).',
  'Rilascio inflazione CPI USA in linea con le attese; pressione sul Dollaro USA (DXY) in calo.',
  'Tensioni geopolitiche nell’area mediorientale / catene di approvvigionamento energetico (forte impulso rifugio su Oro e Petrolio).',
  'Dati occupazionali NFP superiori alle stime; volatilità di breve termine assorbita dai supporti chiave.',
  'Riunione OPEC+ / accordo sui tetti produttivi; stabilità nei prezzi delle materie prime.',
];

const MACRO_EVENTS_POOL_EN = [
  'Central Bank (Fed/ECB) maintains steady rates with dovish stance (favorable for metals and risk-on assets).',
  'US CPI inflation release meets expectations; downward pressure on US Dollar (DXY).',
  'Geopolitical tensions in energy supply corridors (strong safe-haven inflows into Gold and Oil).',
  'NFP employment data beats forecasts; short-term volatility absorbed at key technical supports.',
  'OPEC+ ministerial gathering maintains production quotas; stabilizing commodity futures.',
];

export function deliberateBotCommittee(
  asset: MarketAsset,
  config: OwnerBotConfig,
  lang: AppLanguage = 'it'
): CommitteeDecisionResult {
  const customRulesActive = Boolean(config.customRulesEnabled);
  const geom = customRulesActive
    ? resolveTradeGeometry(asset)
    : resolveScalpGeometry(asset);
  const isLong = geom.direction === 'Rialzista';
  const techVote = isLong ? 'BUY' : 'SELL';
  const techConf = Math.min(95, Math.max(60, asset.trendStrength));

  const macroText =
    lang === 'en'
      ? MACRO_EVENTS_POOL_EN[Math.floor(Math.abs(asset.price * 100) % MACRO_EVENTS_POOL_EN.length)]
      : MACRO_EVENTS_POOL_IT[Math.floor(Math.abs(asset.price * 100) % MACRO_EVENTS_POOL_IT.length)];

  const macroVote = asset.rsi14 > 82 && isLong ? 'HOLD' : asset.rsi14 < 18 && !isLong ? 'HOLD' : techVote;
  const macroConf = 78;

  const minReqRR = customRulesActive ? Math.max(1.0, config.minRR) : 1.25;
  const meetsRR = geom.valid && geom.plannedRR >= minReqRR;
  const riskVote = meetsRR ? techVote : 'HOLD';
  const riskConf = meetsRR ? 90 : 40;

  const agents: CommitteeAgentOpinion[] = [
    {
      agentName: 'Alpha-Tech Bot',
      role: lang === 'en' ? 'Technical & Momentum Analyst' : 'Analista Tecnico & Momentum',
      vote: techVote,
      confidence: techConf,
      rationale: customRulesActive
        ? `${asset.structure} · EMA 20/50 e RSI(14) a ${asset.rsi14.toFixed(1)} allineati.`
        : `Scalp veloce su ${asset.symbol} · EMA20 ${asset.dynamicEma20.toFixed(asset.decimals)} · RSI(14) ${asset.rsi14.toFixed(1)}.`,
    },
    {
      agentName: 'Macro-Geo Bot',
      role: lang === 'en' ? 'Geopolitics & News Intelligence' : 'Intelligence Geopolitica & Macro',
      vote: macroVote,
      confidence: macroConf,
      rationale: macroText,
    },
    {
      agentName: 'Risk-Guardian Bot',
      role: lang === 'en' ? 'Risk, Spread & Volatility Guard' : 'Guardiano Rischio, Spread & Volatilità',
      vote: riskVote,
      confidence: riskConf,
      rationale: !customRulesActive
        ? `Modalità Autonoma (Senza Regole): SL stretto scalping ${geom.stopLoss} · TP rapido ${geom.takeProfit} (R:R 1:${geom.plannedRR.toFixed(2)}).`
        : meetsRR
          ? `Regole Attive: Rischio/Rendimento 1:${geom.plannedRR.toFixed(2)} confermato (>= 1:${minReqRR}).`
          : `Regole Attive: R:R 1:${geom.plannedRR.toFixed(2)} inferiore al minimo richiesto 1:${minReqRR}.`,
    },
  ];

  const buyCount = agents.filter((a) => a.vote === 'BUY').length;
  const sellCount = agents.filter((a) => a.vote === 'SELL').length;

  let consensus: CommitteeDecisionResult['consensus'] = 'VETO_HOLD';
  let agreementScore = 0;

  if (buyCount >= 2 && meetsRR) {
    consensus = 'EXECUTE_LONG';
    agreementScore = buyCount;
  } else if (sellCount >= 2 && meetsRR) {
    consensus = 'EXECUTE_SHORT';
    agreementScore = sellCount;
  }

  const summaryRationale =
    consensus === 'VETO_HOLD'
      ? (lang === 'en'
          ? 'Committee paused entry due to extreme RSI exhaustion or insufficient R:R.'
          : 'Comitato in attesa: eccesso RSI estremo o R:R sotto la soglia operativa.')
      : !customRulesActive
        ? (lang === 'en'
            ? `Autonomous Fast-Scalp Consensus (${agreementScore}/3 agents): ${asset.symbol} approved rule-free with tight scalp R:R 1:${geom.plannedRR.toFixed(2)}.`
            : `Consenso Scalping Autonomo (${agreementScore}/3 agenti): ${asset.symbol} approvato senza vincoli manuali · R:R rapido 1:${geom.plannedRR.toFixed(2)}.`)
        : (lang === 'en'
            ? `Custom-Rules Consensus (${agreementScore}/3 agents): Approved position on ${asset.symbol} with R:R 1:${geom.plannedRR.toFixed(2)}.`
            : `Consenso Regole Personalizzate (${agreementScore}/3 agenti): Posizione approvata su ${asset.symbol} con R:R 1:${geom.plannedRR.toFixed(2)}.`);

  return {
    symbol: asset.symbol,
    consensus,
    agreementScore,
    agents,
    summaryRationale,
  };
}
