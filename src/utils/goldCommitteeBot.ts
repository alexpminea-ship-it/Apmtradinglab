import type {
  AppLanguage,
  BotTradingStyle,
  CoordinatorDecision,
  MarketAsset,
  MarketRegimeAssessment,
  OwnerBotState,
  OwnerBotTrade,
} from '../types/trading';
import { computeConfluenceScore } from './calculations';
import {
  advanceOpenTradesAndDrawdown,
  computeBotMicroSize,
  computeWickProtectedStopDist,
  createDefaultBotState,
  detectMarketRegime,
  evaluateAssetForTradingMode,
  finalizeBotCycleState,
  getAutonomousRiskPct,
  getStyleShortTag,
  makeBotLogId,
  resolveAlignedGeometry as resolveBaseAlignedGeom,
  type BotCycleStepResult,
} from './ownerBotEngine';
import {
  checkMacroNewsWindow,
  deliberateTwelveAgentSquad,
  getTradingSessionContext,
  resolveAlignedGeometry,
} from './multiBotSquadEngine';
import {
  DEFAULT_REOPEN_COOLDOWN_SEC,
  checkSymbolReopenCooldown,
  getMarketHoursStatus,
  validateAssetLiveFeedForExecution,
} from './marketGuard';
import { AXI_SUPPORTED_SYMBOLS } from '../data/marketData';

export type GoldAgentRole =
  | 'MACRO_DXY'
  | 'SMC_ICT'
  | 'QUANT_SCALP'
  | 'RISK_GUARD';

export interface GoldAgentAssessment {
  agentId: GoldAgentRole;
  agentName: string;
  roleLabel: string;
  directionVote: 'Rialzista' | 'Ribassista' | 'Neutrale';
  vote: 'APPROVE' | 'NEUTRAL' | 'VETO';
  confidencePct: number;
  rationale: string;
}

export interface GoldCommitteeDecision {
  asset: MarketAsset | null;
  regime: MarketRegimeAssessment | null;
  canExecute: boolean;
  agreeingVotes: number; // 0..4
  requiredVotes: number; // 3
  consensusScore: number; // 0, 25, 50, 75, 100
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  plannedRR: number;
  confluenceScore: number;
  lots: number;
  riskEur: number;
  agents: GoldAgentAssessment[];
  summaryRationale: string;
  blockReason: string;
}

export interface GoldBotCycleResult extends BotCycleStepResult {
  decision: GoldCommitteeDecision;
  squadDecision?: CoordinatorDecision;
}

export function createDefaultGoldBotState(
  initialCapitalEur = 10,
  nowIso = new Date().toISOString(),
  targetSymbol = 'XAUUSD'
): OwnerBotState {
  const cleanSymbol = AXI_SUPPORTED_SYMBOLS.has(targetSymbol.trim().toUpperCase())
    ? targetSymbol.trim().toUpperCase()
    : 'XAUUSD';
  const base = createDefaultBotState(initialCapitalEur, nowIso);
  return {
    ...base,
    config: {
      ...base.config,
      marketFilter: 'Metalli',
      timeframeFilter: 'Tutti',
      targetSymbol: cleanSymbol,
    },
    equityCurve: [
      {
        index: 0,
        equityEur: base.cashBalanceEur,
        label: `Start ${cleanSymbol}`,
        timestampIso: nowIso,
      },
    ],
  };
}

export function resolveSpecialistSymbol(state?: OwnerBotState): string {
  const raw = (state?.config?.targetSymbol || 'XAUUSD').trim().toUpperCase();
  return AXI_SUPPORTED_SYMBOLS.has(raw) ? raw : 'XAUUSD';
}

export function findSpecialistAsset(
  assets: MarketAsset[],
  targetSymbol = 'XAUUSD'
): MarketAsset | null {
  const clean = targetSymbol.trim().toUpperCase();
  if (!AXI_SUPPORTED_SYMBOLS.has(clean)) return null;
  return assets.find((a) => a.symbol.toUpperCase() === clean) ?? null;
}

export function findXauUsdAsset(assets: MarketAsset[]): MarketAsset | null {
  return findSpecialistAsset(assets, 'XAUUSD');
}

function buildDirectionalGoldGeometry(
  goldAsset: MarketAsset,
  direction: 'Rialzista' | 'Ribassista',
  customRulesActive: boolean,
  nowIso = new Date().toISOString(),
  tradingStyle: BotTradingStyle = 'SCALP',
  scalpAggressiveness: 'BALANCED' | 'AGGRESSIVE' | 'ULTRA' = 'AGGRESSIVE'
): {
  valid: boolean;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  plannedRR: number;
} {
  const session = getTradingSessionContext(nowIso);
  const aligned = resolveAlignedGeometry(goldAsset, customRulesActive, session);

  if (tradingStyle === 'SCALP' && aligned.valid && aligned.direction === direction) {
    return {
      valid: true,
      entryPrice: aligned.entryPrice,
      stopLoss: aligned.stopLoss,
      takeProfit: aligned.takeProfit,
      plannedRR: aligned.plannedRR,
    };
  }

  // Wick-protected structural volatility stop clearing recent candle shadows
  const entry = goldAsset.price;
  if (!Number.isFinite(entry) || entry <= 0) {
    return { valid: false, entryPrice: 0, stopLoss: 0, takeProfit: 0, plannedRR: 0 };
  }

  const regime = detectMarketRegime(goldAsset);
  const isLong = direction === 'Rialzista';
  const styleStopMulti =
    tradingStyle === 'SCALP_AGGRESSIVE'
      ? scalpAggressiveness === 'ULTRA'
        ? 0.55
        : scalpAggressiveness === 'BALANCED'
          ? 0.78
          : 0.65
      : tradingStyle === 'SWING'
        ? 2.15
        : tradingStyle === 'MULTI_VOLUME'
          ? 1.4
          : tradingStyle === 'DAY'
            ? 1.25
            : 1.0;
  const styleMinRR =
    tradingStyle === 'SCALP_AGGRESSIVE'
      ? 1.32
      : tradingStyle === 'SWING'
        ? 2.35
        : tradingStyle === 'MULTI_VOLUME'
          ? 2.0
          : tradingStyle === 'DAY'
            ? 1.85
            : 0;
  const maxStopCapPct =
    tradingStyle === 'SCALP_AGGRESSIVE'
      ? 0.0085
      : tradingStyle === 'SWING'
        ? 0.032
        : tradingStyle === 'MULTI_VOLUME'
          ? 0.022
          : tradingStyle === 'DAY'
            ? 0.018
            : customRulesActive
              ? 0.018
              : 0.012;

  const alignedStopSeed =
    aligned.valid && aligned.direction === direction
      ? Math.abs(aligned.entryPrice - aligned.stopLoss)
      : 0;
  const rawBaseStopDist = customRulesActive
    ? Math.max(Math.abs(entry - goldAsset.dynamicEma50) * 0.9, entry * 0.0045)
    : tradingStyle === 'SCALP_AGGRESSIVE'
      ? Math.max(entry * 0.0022 * Math.max(0.85, regime.stopMultiplier), entry * 0.002)
      : Math.max(entry * 0.0034 * Math.max(1.0, regime.stopMultiplier), entry * 0.0034);
  const baseStopDist =
    tradingStyle === 'SCALP'
      ? rawBaseStopDist
      : tradingStyle === 'SCALP_AGGRESSIVE'
        ? rawBaseStopDist * styleStopMulti
        : Math.max(alignedStopSeed, rawBaseStopDist) * styleStopMulti;
  const rawStopDist = computeWickProtectedStopDist(
    goldAsset,
    isLong,
    baseStopDist,
    entry * maxStopCapPct
  );
  const baseTargetRR = customRulesActive
    ? Math.max(1.8, goldAsset.theoreticalRR || 2.0)
    : tradingStyle === 'SCALP_AGGRESSIVE'
      ? Math.max(1.32, Math.min(1.68, regime.recommendedRR * 0.9))
      : regime.regime === 'MEAN_REVERSION'
        ? 1.55
        : Math.max(1.68, Math.min(2.05, regime.recommendedRR + 0.1));
  const targetRR = Math.max(styleMinRR, baseTargetRR);

  const factor = Math.pow(10, Math.max(0, Math.min(6, goldAsset.decimals)));
  const roundP = (v: number) => Math.round(v * factor) / factor;
  const roundedEntry = roundP(entry);
  const roundedSl = roundP(isLong ? entry - rawStopDist : entry + rawStopDist);
  const roundedTp = roundP(
    isLong ? entry + rawStopDist * targetRR : entry - rawStopDist * targetRR
  );

  const slDist = Math.abs(roundedEntry - roundedSl);
  const tpDist = Math.abs(roundedTp - roundedEntry);
  if (slDist <= 0 || tpDist <= 0) {
    return { valid: false, entryPrice: roundedEntry, stopLoss: 0, takeProfit: 0, plannedRR: 0 };
  }

  return {
    valid: true,
    entryPrice: roundedEntry,
    stopLoss: roundedSl,
    takeProfit: roundedTp,
    plannedRR: Number((tpDist / slDist).toFixed(2)),
  };
}

export function evaluateGoldCommittee(
  assets: MarketAsset[],
  state: OwnerBotState,
  lang: AppLanguage = 'it'
): GoldCommitteeDecision {
  const targetSymbol = resolveSpecialistSymbol(state);
  const targetAsset = findSpecialistAsset(assets, targetSymbol);
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  if (!targetAsset) {
    return {
      asset: null,
      regime: null,
      canExecute: false,
      agreeingVotes: 0,
      requiredVotes: 3,
      consensusScore: 0,
      direction: 'Rialzista',
      entryPrice: 0,
      stopLoss: 0,
      takeProfit: 0,
      plannedRR: 0,
      confluenceScore: 0,
      lots: 0.001,
      riskEur: 0,
      agents: [],
      summaryRationale: isEn
        ? `${targetSymbol} live quote unavailable.`
        : isEs
          ? `Cotización en vivo de ${targetSymbol} no disponible.`
          : `Feed live ${targetSymbol} non disponibile.`,
      blockReason: isEn ? `Missing ${targetSymbol} feed` : `Feed ${targetSymbol} assente`,
    };
  }

  const goldAsset = targetAsset;
  const customRulesActive = Boolean(state.config.customRulesEnabled);
  const activeStyle: BotTradingStyle = state.config.tradingStyle ?? 'SCALP';
  const scalpAggr = state.config.scalpAggressiveness ?? 'AGGRESSIVE';
  const isAggressiveScalp = activeStyle === 'SCALP_AGGRESSIVE';
  const regime = detectMarketRegime(goldAsset);
  const { metCount } = computeConfluenceScore(goldAsset.conditions, lang);

  // Live macro & USD correlation context adapted to the selected Axi symbol
  const eurUsd = assets.find((a) => a.symbol === 'EURUSD');
  const gbpUsd = assets.find((a) => a.symbol === 'GBPUSD');
  const usdJpy = assets.find((a) => a.symbol === 'USDJPY');
  const xagUsd = assets.find((a) => a.symbol === 'XAGUSD');
  const isUsdBasePair = targetSymbol.startsWith('USD') && targetSymbol.length === 6;

  let usdWeaknessScore = 0;
  if (eurUsd) usdWeaknessScore += eurUsd.changePct24h * 0.4;
  if (gbpUsd) usdWeaknessScore += gbpUsd.changePct24h * 0.25;
  if (usdJpy) usdWeaknessScore -= usdJpy.changePct24h * 0.35;
  if (xagUsd && goldAsset.category === 'Metalli') usdWeaknessScore += xagUsd.changePct24h * 0.35;

  const macroAlignmentDelta = isUsdBasePair
    ? -usdWeaknessScore + goldAsset.changePct24h * 0.5
    : goldAsset.category === 'Crypto' || goldAsset.category === 'Azioni'
      ? goldAsset.changePct24h * 0.65 + usdWeaknessScore * 0.2
      : usdWeaknessScore + goldAsset.changePct24h * 0.45;

  // 1. MACRO & CORRELATION AGENT
  let macroDir: 'Rialzista' | 'Ribassista' | 'Neutrale' = 'Neutrale';
  if (
    macroAlignmentDelta >= 0.08 ||
    (goldAsset.bias === 'Rialzista' && macroAlignmentDelta >= -0.35)
  ) {
    macroDir = 'Rialzista';
  } else if (
    macroAlignmentDelta <= -0.08 ||
    (goldAsset.bias === 'Ribassista' && macroAlignmentDelta <= 0.35)
  ) {
    macroDir = 'Ribassista';
  } else if (
    Math.abs(goldAsset.changePct24h) >= 0.25 &&
    goldAsset.trendStrength >= 62
  ) {
    if (goldAsset.price >= goldAsset.dynamicEma20 && goldAsset.rsi14 >= 53) {
      macroDir = 'Rialzista';
    } else if (goldAsset.price <= goldAsset.dynamicEma20 && goldAsset.rsi14 <= 47) {
      macroDir = 'Ribassista';
    }
  }
  const macroConf = Math.min(
    94,
    Math.max(48, Math.round(58 + Math.abs(macroAlignmentDelta) * 18 + (goldAsset.bias === macroDir ? 12 : 0)))
  );
  const macroAgent: GoldAgentAssessment = {
    agentId: 'MACRO_DXY',
    agentName: isEn ? 'Macro & Flow Bot' : isEs ? 'Agente Macro & Flujo' : 'Agente Macro & Flussi',
    roleLabel: isEn ? 'USD Correlation & Sector Flow' : isEs ? 'Correlación USD y Sector' : 'Correlazione USD & Settore',
    directionVote: macroDir,
    vote: macroDir === 'Neutrale' ? 'NEUTRAL' : 'APPROVE',
    confidencePct: macroConf,
    rationale: isEn
      ? `Macro delta ${macroAlignmentDelta >= 0 ? '+' : ''}${macroAlignmentDelta.toFixed(2)}% · ${targetSymbol} 24h ${goldAsset.changePct24h >= 0 ? '+' : ''}${goldAsset.changePct24h.toFixed(2)}%.`
      : `Flusso macro ${macroAlignmentDelta >= 0 ? '+' : ''}${macroAlignmentDelta.toFixed(2)}% · ${targetSymbol} 24h ${goldAsset.changePct24h >= 0 ? '+' : ''}${goldAsset.changePct24h.toFixed(2)}%.`,
  };

  // 2. SMC / ICT STRUCTURE AGENT
  const bullStructure =
    goldAsset.structure === 'Breakout con volume' ||
    goldAsset.structure === 'Pullback su EMA/Supporto';
  const bearStructure =
    goldAsset.structure === 'Rottura struttura' ||
    goldAsset.structure === 'Test livello chiave';

  let smcDir: 'Rialzista' | 'Ribassista' | 'Neutrale' = 'Neutrale';
  if (goldAsset.trendStrength >= 30 || metCount >= 2) {
    if (
      goldAsset.bias === 'Rialzista' ||
      (bullStructure && goldAsset.price >= goldAsset.dynamicEma50 * 0.996)
    ) {
      smcDir = 'Rialzista';
    } else if (
      goldAsset.bias === 'Ribassista' ||
      (bearStructure && goldAsset.price <= goldAsset.dynamicEma50 * 1.004)
    ) {
      smcDir = 'Ribassista';
    } else {
      smcDir = goldAsset.price >= goldAsset.dynamicEma50 ? 'Rialzista' : 'Ribassista';
    }
  }
  const smcConf = Math.min(
    95,
    Math.max(45, Math.round(48 + goldAsset.trendStrength * 0.32 + metCount * 5))
  );
  const smcAgent: GoldAgentAssessment = {
    agentId: 'SMC_ICT',
    agentName: isEn ? 'SMC / ICT Bot' : isEs ? 'Agente SMC / ICT' : 'Agente Struttura SMC',
    roleLabel: isEn ? 'Liquidity & Price Structure' : isEs ? 'Liquidez y Estructura' : 'Liquidità & Confluenze',
    directionVote: smcDir,
    vote: smcDir === 'Neutrale' ? 'NEUTRAL' : 'APPROVE',
    confidencePct: smcConf,
    rationale: isEn
      ? `${goldAsset.structure} · Confluence ${metCount}/5 · EMA50 ${goldAsset.dynamicEma50.toFixed(goldAsset.decimals)}.`
      : `${goldAsset.structure} · Confluenze ${metCount}/5 · EMA50 ${goldAsset.dynamicEma50.toFixed(goldAsset.decimals)}.`,
  };

  // 3. QUANT MODE & MOMENTUM AGENT (shared evaluation across all 5 trading modes)
  const rawGeom = resolveBaseAlignedGeom(goldAsset, customRulesActive, activeStyle);
  const modeEval = evaluateAssetForTradingMode(goldAsset, state.config, lang);
  const quantBlockedByRules =
    !rawGeom.valid ||
    !modeEval.eligible ||
    (customRulesActive &&
      (metCount < state.config.minConfluence ||
        rawGeom.plannedRR < state.config.minRR)) ||
    (!customRulesActive && !isAggressiveScalp && regime.regime === 'CHOPPY_RANGE' && metCount < 2);

  const quantDir: 'Rialzista' | 'Ribassista' | 'Neutrale' = quantBlockedByRules
    ? 'Neutrale'
    : rawGeom.direction;

  const quantAgent: GoldAgentAssessment = {
    agentId: 'QUANT_SCALP',
    agentName: isEn ? `Quant Bot (${activeStyle})` : isEs ? `Agente Quant (${activeStyle})` : `Agente Quant (${activeStyle})`,
    roleLabel: isEn ? 'Mode Rules, EMA & Volume' : isEs ? 'Reglas de Modo y Volumen' : 'Regole Modalità, EMA & Volume',
    directionVote: quantDir,
    vote: quantDir === 'Neutrale' ? 'NEUTRAL' : 'APPROVE',
    confidencePct: quantDir === 'Neutrale' ? 42 : regime.confidencePct,
    rationale:
      quantDir === 'Neutrale'
        ? isEn
          ? `${modeEval.reasonEn} (${regime.regime} · RSI ${goldAsset.rsi14.toFixed(0)}).`
          : `${modeEval.reasonIt} (${regime.regime} · RSI ${goldAsset.rsi14.toFixed(0)}).`
        : isEn
          ? `${regime.optimalStrategy} · RSI ${goldAsset.rsi14.toFixed(0)} · Vol ${goldAsset.volumeRatio.toFixed(2)}x · R:R 1:${rawGeom.plannedRR.toFixed(2)}.`
          : `${regime.optimalStrategy} · RSI ${goldAsset.rsi14.toFixed(0)} · Vol ${goldAsset.volumeRatio.toFixed(2)}x · R:R 1:${rawGeom.plannedRR.toFixed(2)}.`,
  };

  // Determine tentative technical/macro plurality before Risk Gatekeeper casts vote
  const preVotes = [macroAgent.directionVote, smcAgent.directionVote, quantAgent.directionVote];
  const preLong = preVotes.filter((v) => v === 'Rialzista').length;
  const preShort = preVotes.filter((v) => v === 'Ribassista').length;
  const candidateDir: 'Rialzista' | 'Ribassista' =
    preLong > preShort
      ? 'Rialzista'
      : preShort > preLong
        ? 'Ribassista'
        : regime.direction;

  const candidateGeom = buildDirectionalGoldGeometry(
    goldAsset,
    candidateDir,
    customRulesActive,
    undefined,
    activeStyle,
    scalpAggr
  );

  const riskPct = customRulesActive
    ? state.config.riskPerTradePct
    : getAutonomousRiskPct(goldAsset, metCount, state.cashBalanceEur, 0, activeStyle, scalpAggr);

  const sizing = candidateGeom.valid
    ? computeBotMicroSize({
        equityEur: state.cashBalanceEur,
        riskPct,
        entryPrice: candidateGeom.entryPrice,
        stopLoss: candidateGeom.stopLoss,
        asset: goldAsset,
        assets,
      })
    : { lots: 0.001, estimatedRiskEur: 0 };

  const rsiHighCap = isAggressiveScalp && scalpAggr === 'ULTRA' ? 86 : 83;
  const rsiLowCap = isAggressiveScalp && scalpAggr === 'ULTRA' ? 14 : 17;
  const rsiOverboughtRisk =
    regime.regime !== 'MEAN_REVERSION' &&
    candidateDir === 'Rialzista' &&
    goldAsset.rsi14 > rsiHighCap;
  const rsiOversoldRisk =
    regime.regime !== 'MEAN_REVERSION' &&
    candidateDir === 'Ribassista' &&
    goldAsset.rsi14 < rsiLowCap;
  const riskTooHigh = sizing.estimatedRiskEur > state.cashBalanceEur * 0.5;
  const lowBalance = state.cashBalanceEur < 1;
  const rrInsufficient =
    !candidateGeom.valid ||
    (customRulesActive && candidateGeom.plannedRR < state.config.minRR);

  let riskVote: GoldAgentAssessment['vote'] = 'APPROVE';
  let riskDir: GoldAgentAssessment['directionVote'] = candidateDir;
  let riskConf = 88;
  let riskMsg = isEn
    ? `Risk ${sizing.estimatedRiskEur.toFixed(2)} € (${riskPct.toFixed(1)}%) · Lot ${sizing.lots} · DD Guard OK.`
    : `Rischio ${sizing.estimatedRiskEur.toFixed(2)} € (${riskPct.toFixed(1)}%) · Lotto ${sizing.lots} · Guardia DD OK.`;

  if (state.drawdownHalted || lowBalance || rsiOverboughtRisk || rsiOversoldRisk || riskTooHigh || rrInsufficient) {
    riskVote = 'VETO';
    riskDir = 'Neutrale';
    riskConf = 25;
    if (state.drawdownHalted) {
      riskMsg = isEn ? 'Daily drawdown circuit breaker active.' : 'Blocco drawdown giornaliero attivo.';
    } else if (lowBalance || riskTooHigh) {
      riskMsg = isEn ? 'Risk size exceeds safe micro-capital margin.' : 'Margine/rischio oltre soglia di sicurezza.';
    } else if (rsiOverboughtRisk || rsiOversoldRisk) {
      riskMsg = isEn
        ? `Extreme RSI (${goldAsset.rsi14.toFixed(1)}) exhaustion veto.`
        : `Veto per eccesso estremo RSI (${goldAsset.rsi14.toFixed(1)}).`;
    } else {
      riskMsg = isEn
        ? `R:R 1:${candidateGeom.plannedRR.toFixed(2)} below safety threshold.`
        : `R:R 1:${candidateGeom.plannedRR.toFixed(2)} sotto soglia minima.`;
    }
  } else if (!isAggressiveScalp && regime.regime === 'CHOPPY_RANGE' && metCount < 2) {
    riskVote = 'NEUTRAL';
    riskDir = 'Neutrale';
    riskConf = 52;
    riskMsg = isEn
      ? `Choppy low-volume ${targetSymbol} range: staying neutral.`
      : `Laterale ${targetSymbol} a basso volume: attesa prudente.`;
  }

  const riskAgent: GoldAgentAssessment = {
    agentId: 'RISK_GUARD',
    agentName: isEn ? 'Risk Gatekeeper Bot' : isEs ? 'Agente Riesgo' : 'Agente Gatekeeper Rischio',
    roleLabel: isEn ? 'Sizing, RSI & Drawdown Guard' : isEs ? 'Control de Riesgo y DD' : 'Lotti, RSI & Drawdown',
    directionVote: riskDir,
    vote: riskVote,
    confidencePct: riskConf,
    rationale: riskMsg,
  };

  const agents = [macroAgent, smcAgent, quantAgent, riskAgent];

  // Confrontation tally: strict 3 out of 4 majority in the SAME direction
  const longVotes = agents.filter((a) => a.directionVote === 'Rialzista').length;
  const shortVotes = agents.filter((a) => a.directionVote === 'Ribassista').length;
  const vetoCount = agents.filter((a) => a.vote === 'VETO').length;

  const direction: 'Rialzista' | 'Ribassista' =
    longVotes >= shortVotes ? 'Rialzista' : 'Ribassista';
  const agreeingVotes = Math.max(longVotes, shortVotes);
  const consensusScore = Math.round((agreeingVotes / agents.length) * 100);
  const requiredVotes = 3;

  const finalGeom = buildDirectionalGoldGeometry(
    goldAsset,
    direction,
    customRulesActive,
    undefined,
    activeStyle,
    scalpAggr
  );
  const finalSizing = finalGeom.valid
    ? computeBotMicroSize({
        equityEur: state.cashBalanceEur,
        riskPct,
        entryPrice: finalGeom.entryPrice,
        stopLoss: finalGeom.stopLoss,
        asset: goldAsset,
        assets,
      })
    : { lots: 0.001, estimatedRiskEur: 0 };

  let blockReason = '';
  if (vetoCount > 0) {
    blockReason = riskMsg;
  } else if (agreeingVotes < requiredVotes) {
    blockReason = isEn
      ? `Only ${agreeingVotes}/4 agents agree (3/4 required to open ${targetSymbol}).`
      : `Solo ${agreeingVotes}/4 agenti d'accordo (servono almeno 3/4 su ${targetSymbol}).`;
  } else if (!finalGeom.valid) {
    blockReason = isEn ? `Invalid ${targetSymbol} SL/TP geometry.` : `Geometria SL/TP ${targetSymbol} non valida.`;
  }

  const canExecute =
    agreeingVotes >= requiredVotes &&
    vetoCount === 0 &&
    finalGeom.valid &&
    state.cashBalanceEur >= 1 &&
    !state.drawdownHalted;

  const dirTag = direction === 'Rialzista' ? 'LONG' : 'SHORT';
  const rawStyleTag = getStyleShortTag(activeStyle);
  const styleTag = rawStyleTag ? ` ${rawStyleTag}` : '';
  const summaryRationale = canExecute
    ? isEn
      ? `Consensus ${agreeingVotes}/4 (${consensusScore}%) ${dirTag} ${targetSymbol}${styleTag} · ${regime.optimalStrategy} · R:R 1:${finalGeom.plannedRR.toFixed(2)}`
      : `Consenso ${agreeingVotes}/4 (${consensusScore}%) ${dirTag} ${targetSymbol}${styleTag} · ${regime.optimalStrategy} · R:R 1:${finalGeom.plannedRR.toFixed(2)}`
    : isEn
      ? `${targetSymbol} Debate ${agreeingVotes}/4 (${consensusScore}%) — Waiting (${blockReason})`
      : `Confronto ${targetSymbol} ${agreeingVotes}/4 (${consensusScore}%) — In attesa (${blockReason})`;

  return {
    asset: goldAsset,
    regime,
    canExecute,
    agreeingVotes,
    requiredVotes,
    consensusScore,
    direction,
    entryPrice: finalGeom.entryPrice,
    stopLoss: finalGeom.stopLoss,
    takeProfit: finalGeom.takeProfit,
    plannedRR: finalGeom.plannedRR,
    confluenceScore: metCount,
    lots: finalSizing.lots,
    riskEur: finalSizing.estimatedRiskEur,
    agents,
    summaryRationale,
    blockReason,
  };
}

export function canOpenNewGoldSlot(
  openXauTrades: OwnerBotTrade[],
  maxPositions: number,
  _livePrice: number,
  _nowIso: string
): boolean {
  // Aligned with ownerBotEngine: strictly max 1 open slot per symbol to eliminate stacked XAUUSD drawdown
  if (maxPositions <= 0) return false;
  return openXauTrades.length === 0;
}

export function stepGoldCommitteeBotCycle(
  prevState: OwnerBotState,
  assets: MarketAsset[],
  nowIso = new Date().toISOString(),
  lang: AppLanguage = 'it',
  mt5Context?: {
    verifiedTradableSymbols?: Set<string> | string[];
    mt5BridgeActive?: boolean;
  }
): GoldBotCycleResult {
  // Run exact same trade lifecycle (TP/SL, TP+ extension, scalp lock, defensive cut, trailing SL, daily DD guard)
  const lifecycle = advanceOpenTradesAndDrawdown(prevState, assets, nowIso);
  let finalTrades = [...lifecycle.updatedTrades];

  const workingState: OwnerBotState = {
    ...prevState,
    cashBalanceEur: lifecycle.cashBalance,
    dailyAnchorDate: lifecycle.dailyAnchorDate,
    dailyStartEquityEur: lifecycle.dailyStartEquityEur,
    drawdownHalted: lifecycle.drawdownHalted,
    trades: finalTrades,
    equityCurve: lifecycle.equityCurve,
  };

  const decision = evaluateGoldCommittee(assets, workingState, lang);
  const goldAsset = decision.asset;
  const newsLock = goldAsset
    ? checkMacroNewsWindow(goldAsset, nowIso, false)
    : { locked: false, reason: '' };

  const squadDecision = goldAsset
    ? deliberateTwelveAgentSquad({
        scope: 'gold',
        asset: goldAsset,
        allAssets: assets,
        botState: workingState,
        nowIso,
        lang,
        verifiedTradableSymbols: mt5Context?.verifiedTradableSymbols,
        mt5BridgeActive: mt5Context?.mt5BridgeActive,
      })
    : undefined;

  const customRulesActive = Boolean(prevState.config.customRulesEnabled);
  const effectiveMaxPositions = customRulesActive
    ? prevState.config.maxOpenPositions
    : 1;

  const openXauTrades = finalTrades.filter((t) => t.status === 'OPEN');
  const goldFeedCheck = goldAsset
    ? validateAssetLiveFeedForExecution(goldAsset, nowIso)
    : { valid: false, status: 'UNAVAILABLE' as const, reason: 'Asset non trovato' };
  const goldMarketHours = goldAsset
    ? getMarketHoursStatus(goldAsset, nowIso)
    : { open: false, category: 'Metalli' as const, scheduleLabel: '', reason: 'Asset non trovato' };
  const goldCooldown = goldAsset
    ? checkSymbolReopenCooldown({
        symbol: goldAsset.symbol,
        trades: finalTrades,
        nowIso,
        cooldownSec: prevState.config.reopenCooldownSec ?? DEFAULT_REOPEN_COOLDOWN_SEC,
        closedInCurrentCycle: lifecycle.closedSymbolsThisCycle,
      })
    : { blocked: false, remainingSec: 0, elapsedSec: 0 };

  const guardBlockedReason = !goldFeedCheck.valid
    ? goldFeedCheck.reason
    : !goldMarketHours.open
      ? goldMarketHours.reason
      : goldCooldown.blocked
        ? goldCooldown.reason
        : undefined;

  const squadHardBlocked = Boolean(
    guardBlockedReason ||
      (squadDecision &&
        (squadDecision.vetoedBy.length > 0 ||
          squadDecision.staleFeedBlocked ||
          squadDecision.offlineBotBlocked ||
          squadDecision.duplicateOrOppositeBlocked ||
          squadDecision.mt5UntradableBlocked))
  );

  if (
    !lifecycle.drawdownHalted &&
    !newsLock.locked &&
    !guardBlockedReason &&
    decision.canExecute &&
    decision.asset &&
    !squadHardBlocked &&
    canOpenNewGoldSlot(
      openXauTrades,
      effectiveMaxPositions,
      decision.asset.price,
      nowIso
    )
  ) {
    const randSalt = Math.random().toString(36).slice(2, 6);
    const dirShort = decision.direction === 'Rialzista' ? 'LONG' : 'SHORT';
    const votesTag = `[${decision.agreeingVotes}/4]`;
    // Avoid halving Gold sizing off-hours when Committee consensus is high and no hard veto exists
    const squadScaleFactor =
      squadDecision?.action === 'SIZE_RIDOTTA'
        ? decision.agreeingVotes >= 4
          ? 0.85
          : 0.7
        : 1;
    const effectiveLots = Number(
      Math.max(0.001, decision.lots * squadScaleFactor).toFixed(3)
    );
    const effectiveRiskEur = Number(
      Math.max(0.01, decision.riskEur * squadScaleFactor).toFixed(2)
    );
    const activeSym = decision.asset.symbol;
    const newTrade: OwnerBotTrade = {
      id: `specialist_${activeSym.toLowerCase()}_${nowIso.replace(/[^0-9]/g, '')}_${randSalt}`,
      symbol: activeSym,
      name: decision.asset.name,
      market: decision.asset.category,
      timeframe: decision.asset.timeframe,
      direction: decision.direction,
      entryPrice: decision.entryPrice,
      exitPrice: 0,
      stopLoss: decision.stopLoss,
      takeProfit: decision.takeProfit,
      lots: effectiveLots,
      riskEur: effectiveRiskEur,
      plannedRR: decision.plannedRR,
      pips: 0,
      pnlEur: 0,
      status: 'OPEN',
      confluenceScore: decision.confluenceScore,
      rationale: `${votesTag}${getStyleShortTag(prevState.config.tradingStyle) ? ` ${getStyleShortTag(prevState.config.tradingStyle)}` : ''} ${decision.regime?.optimalStrategy ?? `${activeSym} Aligned`} · R:R 1:${decision.plannedRR.toFixed(2)}`.slice(0, 400),
      tradingStyle: prevState.config.tradingStyle ?? 'SCALP',
      openedAtIso: nowIso,
      closedAtIso: '',
    };

    finalTrades = [newTrade, ...finalTrades];
    lifecycle.changedTrades.push(newTrade);
    lifecycle.tradesMutated = true;

    lifecycle.newLogs.push({
      id: makeBotLogId('gopen', nowIso, lifecycle.newLogs.length, activeSym),
      timestampIso: nowIso,
      action: 'OPEN',
      symbol: activeSym,
      message: `${votesTag} ${dirShort} ${activeSym} @ ${newTrade.entryPrice} (${newTrade.lots} lots · Risk ${newTrade.riskEur.toFixed(2)} €)`,
    });
  } else if (
    (!decision.canExecute || newsLock.locked || squadHardBlocked) &&
    openXauTrades.length === 0 &&
    lifecycle.newLogs.length === 0
  ) {
    const waitSym = decision.asset?.symbol ?? resolveSpecialistSymbol(workingState);
    const waitMsg = guardBlockedReason
      ? guardBlockedReason
      : newsLock.locked
        ? newsLock.reason
        : squadHardBlocked && decision.canExecute && squadDecision
          ? squadDecision.summaryRationale
          : decision.summaryRationale;
    if (prevState.decisionLog[0]?.message !== waitMsg) {
      lifecycle.newLogs.push({
        id: makeBotLogId('gwait', nowIso, lifecycle.newLogs.length, waitSym),
        timestampIso: nowIso,
        action: 'HOLD',
        symbol: waitSym,
        message: waitMsg,
      });
    }
  }

  const finalized = finalizeBotCycleState({
    prevState,
    lifecycle,
    finalTrades,
    nowIso,
  });

  return {
    ...finalized,
    decision,
    squadDecision,
  };
}

