import type {
  BotTradingStyle,
  MarketAsset,
  Mt5AccountTelemetry,
  Mt5BridgeStatus,
  Mt5QuoteHealthStatus,
  Mt5SymbolTradeMode,
  Timeframe,
} from '../types/trading';

export type PuPrimeAccountCurrency = 'EUR' | 'USD' | 'GBP' | 'CHF' | 'AUD';
export type PuPrimeAccountType = 'Standard' | 'Prime' | 'ECN' | 'Cent' | 'Custom';
export type PuPrimeAllowedDirection = 'BOTH' | 'BUY_ONLY' | 'SELL_ONLY';
export type PuPrimeSizingMode = 'FIXED_LOTS' | 'BALANCE_PCT' | 'RISK_AMOUNT';
export type PuPrimeSlTpMode = 'PIPS' | 'POINTS' | 'PRICE' | 'ATR';
export type PuPrimeExecutionMode = 'MANUAL' | 'SEMI_AUTO' | 'AUTO_DEMO';
export type PuPrimeEngineStatus = 'RUNNING' | 'PAUSED' | 'STOPPED';
export type PuPrimeAccountSourceMode = 'connected_mt5' | 'manual_paper';

export interface PuPrimeSessionConfig {
  sydney: boolean;
  tokyo: boolean;
  london: boolean;
  newYork: boolean;
  customHoursEnabled: boolean;
  startHourUtc: number;
  endHourUtc: number;
}

export interface PuPrimeManualConfig {
  accountSourceMode: PuPrimeAccountSourceMode;
  startingDeposit: number;
  leverage: number;
  accountCurrency: PuPrimeAccountCurrency;
  accountType: PuPrimeAccountType;
  brokerServer: string;
  symbolSuffix: string;
  customSymbolMap: Record<string, string>;
  enabledSymbols: Record<string, boolean>;
  allowedDirection: PuPrimeAllowedDirection;
  sizingMode: PuPrimeSizingMode;
  fixedLots: number;
  balanceRiskPct: number;
  riskAmountCurrency: number;
  slTpMode: PuPrimeSlTpMode;
  slValue: number;
  tpValue: number;
  trailingStopEnabled: boolean;
  trailingStopDistance: number;
  breakEvenEnabled: boolean;
  breakEvenTrigger: number;
  maxConcurrentPositions: number;
  sessions: PuPrimeSessionConfig;
  maxSpreadPoints: number;
  activeTimeframe: Timeframe;
  activeStrategy: BotTradingStyle;
  executionMode: PuPrimeExecutionMode;
  engineStatus: PuPrimeEngineStatus;
}

export interface PuPrimeSymbolSpec {
  appSymbol: string;
  brokerSymbol: string;
  category: 'Forex' | 'Metalli' | 'Materie Prime' | 'Crypto' | 'Indici';
  specSource: 'mt5_live' | 'puprime_reference';
  availableOnBroker: boolean;
  marketOpen: boolean;
  tradeMode: Mt5SymbolTradeMode;
  quoteStatus: Mt5QuoteHealthStatus;
  bid: number;
  ask: number;
  spreadPoints: number;
  spreadPrice: number;
  lastTickIso: string;
  tickAgeMs: number | null;
  digits: number;
  point: number;
  pipSize: number;
  contractSize: number;
  tickSize: number;
  tickValue: number;
  volumeMin: number;
  volumeMax: number;
  volumeStep: number;
  marginInitial: number;
  swapLong: number;
  swapShort: number;
  currencyBase: string;
  currencyProfit: string;
  sessionSummary: string;
  stopsLevel: number;
  unavailableReason?: string;
}

export interface PuPrimeOrderValidationResult {
  canOpen: boolean;
  blockingReasons: string[];
  appSymbol: string;
  brokerSymbol: string;
  direction: 'BUY' | 'SELL';
  bid: number;
  ask: number;
  executionPrice: number;
  spreadPoints: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  stopDistancePrice: number;
  stopDistancePips: number;
  stopDistancePoints: number;
  depositOrBalance: number;
  equity: number;
  freeMarginBefore: number;
  leverage: number;
  accountCurrency: PuPrimeAccountCurrency;
  contractSize: number;
  tickSize: number;
  tickValueAccount: number;
  pointValuePerLot: number;
  pipValuePerLot: number;
  marginPerOneLot: number;
  marginPer001Lot: number;
  requestedLots: number;
  finalLots: number;
  totalMarginRequired: number;
  freeMarginAfterOpen: number;
  riskAtSlAccount: number;
  potentialRewardAccount: number;
  maxOpenableLots: number;
  volumeMin: number;
  volumeMax: number;
  volumeStep: number;
  quoteStatus: Mt5QuoteHealthStatus;
  specSource: 'mt5_live' | 'puprime_reference';
}

export interface PuPrimePaperPosition {
  id: string;
  appSymbol: string;
  brokerSymbol: string;
  direction: 'BUY' | 'SELL';
  requestedLots: number;
  finalLots: number;
  bidIn: number;
  askIn: number;
  entryPrice: number;
  spreadInPoints: number;
  stopLoss: number;
  takeProfit: number;
  initialStopLoss: number;
  breakEvenApplied: boolean;
  contractSize: number;
  tickSize: number;
  tickValue: number;
  marginRequired: number;
  leverageUsed: number;
  balanceBefore: number;
  accountCurrency: PuPrimeAccountCurrency;
  signalTimestampIso: string;
  tickTimestampIso: string;
  openedAtIso: string;
  currentBid: number;
  currentAsk: number;
  floatingPnl: number;
  strategy: BotTradingStyle;
  timeframe: Timeframe;
}

export interface PuPrimeJournalTrade {
  id: string;
  appSymbol: string;
  brokerSymbol: string;
  direction: 'BUY' | 'SELL';
  status: 'CLOSED_MANUAL' | 'TP_HIT' | 'SL_HIT';
  bidIn: number;
  askIn: number;
  entryPrice: number;
  bidOut: number;
  askOut: number;
  exitPrice: number;
  spreadInPoints: number;
  spreadOutPoints: number;
  signalTimestampIso: string;
  tickTimestampIso: string;
  openedAtIso: string;
  closedAtIso: string;
  requestedLots: number;
  finalLots: number;
  contractSize: number;
  tickSize: number;
  tickValue: number;
  marginRequired: number;
  leverageUsed: number;
  balanceBefore: number;
  balanceAfter: number;
  pnlAccountCurrency: number;
  accountCurrency: PuPrimeAccountCurrency;
  strategy: BotTradingStyle;
  timeframe: Timeframe;
}

export interface PuPrimePendingConfirmation {
  id: string;
  appSymbol: string;
  brokerSymbol: string;
  direction: 'BUY' | 'SELL';
  createdAtIso: string;
  validation: PuPrimeOrderValidationResult;
}

export interface PuPrimePaperState {
  realizedBalance: number;
  openPositions: PuPrimePaperPosition[];
  journal: PuPrimeJournalTrade[];
  pendingConfirmations: PuPrimePendingConfirmation[];
}

export interface PuPrimeProofRow {
  appSymbol: string;
  brokerSymbol: string;
  availableOnBroker: boolean;
  specSource: 'mt5_live' | 'puprime_reference';
  quoteStatus: Mt5QuoteHealthStatus;
  referencePriceUsed: number;
  priceSourceLabel: string;
  contractSize: number;
  volumeMin: number;
  volumeMax: number;
  volumeStep: number;
  marginFor001Lot: number;
  marginFor1Lot: number;
  pipValuePer1Lot: number;
  pipValuePer001Lot: number;
  pointValuePer1Lot: number;
  maxOpenableLots: number;
  canOpenMinLot: boolean;
  accountCurrency: PuPrimeAccountCurrency;
}

export const PU_PRIME_PROOF_SYMBOLS = [
  'XAUUSD',
  'EURUSD',
  'BTCUSD',
  'USOIL',
  'XRPUSD',
  'SOYBEAN',
] as const;

export const PU_PRIME_CORE_WATCHLIST = [
  'XAUUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'BTCUSD',
  'ETHUSD',
  'USOIL',
  'UKOIL',
  'XAGUSD',
  'XRPUSD',
  'SOYBEAN',
  'COFFEE',
  'NASDAQ',
  'SP500',
  'DJ30',
  'DAX40',
] as const;

export const PU_PRIME_LEVERAGE_PRESETS = [30, 100, 200, 500] as const;

interface ReferenceSpecSeed {
  appSymbol: string;
  defaultBrokerSymbol: string;
  category: PuPrimeSymbolSpec['category'];
  digits: number;
  point: number;
  pipSize: number;
  contractSize: number;
  tickSize: number;
  volumeMin: number;
  volumeMax: number;
  volumeStep: number;
  currencyBase: string;
  currencyProfit: string;
  sessionSummary: string;
}

/**
 * Standard PU Prime MT5 contract specifications used ONLY as contract metadata baseline
 * before a live MT5 snapshot arrives. Live connected MT5 broker values ALWAYS override these.
 * Note: Bid/Ask prices are NEVER fabricated here (always 0 / OFFLINE until real ticks arrive).
 */
export const PU_PRIME_REFERENCE_SPECS: Record<string, ReferenceSpecSeed> = {
  XAUUSD: {
    appSymbol: 'XAUUSD',
    defaultBrokerSymbol: 'XAUUSD',
    category: 'Metalli',
    digits: 2,
    point: 0.01,
    pipSize: 0.1,
    contractSize: 100,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'XAU',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 00:05–23:55 Server',
  },
  XAGUSD: {
    appSymbol: 'XAGUSD',
    defaultBrokerSymbol: 'XAGUSD',
    category: 'Metalli',
    digits: 3,
    point: 0.001,
    pipSize: 0.01,
    contractSize: 5000,
    tickSize: 0.001,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'XAG',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 00:05–23:55 Server',
  },
  EURUSD: {
    appSymbol: 'EURUSD',
    defaultBrokerSymbol: 'EURUSD',
    category: 'Forex',
    digits: 5,
    point: 0.00001,
    pipSize: 0.0001,
    contractSize: 100000,
    tickSize: 0.00001,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'EUR',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 00:05–23:55 Server',
  },
  GBPUSD: {
    appSymbol: 'GBPUSD',
    defaultBrokerSymbol: 'GBPUSD',
    category: 'Forex',
    digits: 5,
    point: 0.00001,
    pipSize: 0.0001,
    contractSize: 100000,
    tickSize: 0.00001,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'GBP',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 00:05–23:55 Server',
  },
  USDJPY: {
    appSymbol: 'USDJPY',
    defaultBrokerSymbol: 'USDJPY',
    category: 'Forex',
    digits: 3,
    point: 0.001,
    pipSize: 0.01,
    contractSize: 100000,
    tickSize: 0.001,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'USD',
    currencyProfit: 'JPY',
    sessionSummary: 'Mon–Fri 00:05–23:55 Server',
  },
  BTCUSD: {
    appSymbol: 'BTCUSD',
    defaultBrokerSymbol: 'BTCUSD',
    category: 'Crypto',
    digits: 2,
    point: 0.01,
    pipSize: 1.0,
    contractSize: 1,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 20,
    volumeStep: 0.01,
    currencyBase: 'BTC',
    currencyProfit: 'USD',
    sessionSummary: '24/7 Crypto CFD',
  },
  ETHUSD: {
    appSymbol: 'ETHUSD',
    defaultBrokerSymbol: 'ETHUSD',
    category: 'Crypto',
    digits: 2,
    point: 0.01,
    pipSize: 1.0,
    contractSize: 1,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 50,
    volumeStep: 0.01,
    currencyBase: 'ETH',
    currencyProfit: 'USD',
    sessionSummary: '24/7 Crypto CFD',
  },
  XRPUSD: {
    appSymbol: 'XRPUSD',
    defaultBrokerSymbol: 'XRPUSD',
    category: 'Crypto',
    digits: 4,
    point: 0.0001,
    pipSize: 0.001,
    contractSize: 100,
    tickSize: 0.0001,
    volumeMin: 0.01,
    volumeMax: 50,
    volumeStep: 0.01,
    currencyBase: 'XRP',
    currencyProfit: 'USD',
    sessionSummary: '24/7 Crypto CFD',
  },
  USOIL: {
    appSymbol: 'USOIL',
    defaultBrokerSymbol: 'USOUSD',
    category: 'Materie Prime',
    digits: 2,
    point: 0.01,
    pipSize: 0.01,
    contractSize: 1000,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 50,
    volumeStep: 0.01,
    currencyBase: 'USOIL',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 01:00–23:55 Server',
  },
  UKOIL: {
    appSymbol: 'UKOIL',
    defaultBrokerSymbol: 'UKOUSD',
    category: 'Materie Prime',
    digits: 2,
    point: 0.01,
    pipSize: 0.01,
    contractSize: 1000,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 50,
    volumeStep: 0.01,
    currencyBase: 'UKOIL',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 03:00–23:55 Server',
  },
  SOYBEAN: {
    appSymbol: 'SOYBEAN',
    defaultBrokerSymbol: 'SOYBEAN',
    category: 'Materie Prime',
    digits: 2,
    point: 0.01,
    pipSize: 0.01,
    contractSize: 100,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 50,
    volumeStep: 0.01,
    currencyBase: 'SOYBEAN',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 03:00–21:15 Server',
  },
  COFFEE: {
    appSymbol: 'COFFEE',
    defaultBrokerSymbol: 'COFFEE',
    category: 'Materie Prime',
    digits: 2,
    point: 0.01,
    pipSize: 0.01,
    contractSize: 100,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 50,
    volumeStep: 0.01,
    currencyBase: 'COFFEE',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 11:15–20:25 Server',
  },
  NASDAQ: {
    appSymbol: 'NASDAQ',
    defaultBrokerSymbol: 'NAS100',
    category: 'Indici',
    digits: 2,
    point: 0.01,
    pipSize: 1.0,
    contractSize: 1,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'NAS100',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 01:00–23:55 Server',
  },
  SP500: {
    appSymbol: 'SP500',
    defaultBrokerSymbol: 'SP500',
    category: 'Indici',
    digits: 2,
    point: 0.01,
    pipSize: 1.0,
    contractSize: 1,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'SP500',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 01:00–23:55 Server',
  },
  DJ30: {
    appSymbol: 'DJ30',
    defaultBrokerSymbol: 'DJ30',
    category: 'Indici',
    digits: 2,
    point: 0.01,
    pipSize: 1.0,
    contractSize: 1,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'DJ30',
    currencyProfit: 'USD',
    sessionSummary: 'Mon–Fri 01:00–23:55 Server',
  },
  DAX40: {
    appSymbol: 'DAX40',
    defaultBrokerSymbol: 'GER40',
    category: 'Indici',
    digits: 2,
    point: 0.01,
    pipSize: 1.0,
    contractSize: 1,
    tickSize: 0.01,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    currencyBase: 'GER40',
    currencyProfit: 'EUR',
    sessionSummary: 'Mon–Fri 02:15–23:00 Server',
  },
};

export function createDefaultPuPrimeManualConfig(): PuPrimeManualConfig {
  const enabledSymbols: Record<string, boolean> = {};
  for (const sym of PU_PRIME_CORE_WATCHLIST) {
    enabledSymbols[sym] = true;
  }
  return {
    accountSourceMode: 'connected_mt5',
    startingDeposit: 300,
    leverage: 500,
    accountCurrency: 'EUR',
    accountType: 'Standard',
    brokerServer: 'PUPrime-Demo',
    symbolSuffix: '',
    customSymbolMap: {
      XAUUSD: 'XAUUSD',
      EURUSD: 'EURUSD',
      GBPUSD: 'GBPUSD',
      USDJPY: 'USDJPY',
      BTCUSD: 'BTCUSD',
      USOIL: 'USOUSD',
      UKOIL: 'UKOUSD',
      XRPUSD: 'XRPUSD',
      SOYBEAN: 'SOYBEAN',
      COFFEE: 'COFFEE',
      NASDAQ: 'NAS100',
      SP500: 'SP500',
      DJ30: 'DJ30',
      DAX40: 'GER40',
    },
    enabledSymbols,
    allowedDirection: 'BOTH',
    sizingMode: 'BALANCE_PCT',
    fixedLots: 0.01,
    balanceRiskPct: 2,
    riskAmountCurrency: 10,
    slTpMode: 'PIPS',
    slValue: 25,
    tpValue: 50,
    trailingStopEnabled: false,
    trailingStopDistance: 15,
    breakEvenEnabled: false,
    breakEvenTrigger: 15,
    maxConcurrentPositions: 5,
    sessions: {
      sydney: true,
      tokyo: true,
      london: true,
      newYork: true,
      customHoursEnabled: false,
      startHourUtc: 7,
      endHourUtc: 21,
    },
    maxSpreadPoints: 60,
    activeTimeframe: '15m',
    activeStrategy: 'SCALP',
    executionMode: 'MANUAL',
    engineStatus: 'PAUSED',
  };
}

export function createDefaultPuPrimePaperState(startingDeposit = 300): PuPrimePaperState {
  return {
    realizedBalance: Math.max(1, Number(startingDeposit) || 300),
    openPositions: [],
    journal: [],
    pendingConfirmations: [],
  };
}

export function sanitizePuPrimeManualConfig(
  raw: Partial<PuPrimeManualConfig> | null | undefined
): PuPrimeManualConfig {
  const base = createDefaultPuPrimeManualConfig();
  if (!raw || typeof raw !== 'object') return base;

  const safeNum = (v: unknown, fallback: number, min: number, max: number) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  const validCurrencies: PuPrimeAccountCurrency[] = ['EUR', 'USD', 'GBP', 'CHF', 'AUD'];
  const validAccTypes: PuPrimeAccountType[] = ['Standard', 'Prime', 'ECN', 'Cent', 'Custom'];
  const validDirs: PuPrimeAllowedDirection[] = ['BOTH', 'BUY_ONLY', 'SELL_ONLY'];
  const validSizing: PuPrimeSizingMode[] = ['FIXED_LOTS', 'BALANCE_PCT', 'RISK_AMOUNT'];
  const validSlTp: PuPrimeSlTpMode[] = ['PIPS', 'POINTS', 'PRICE', 'ATR'];
  const validExec: PuPrimeExecutionMode[] = ['MANUAL', 'SEMI_AUTO', 'AUTO_DEMO'];
  const validEngine: PuPrimeEngineStatus[] = ['RUNNING', 'PAUSED', 'STOPPED'];
  const validTf: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily', '1W'];
  const validStrat: BotTradingStyle[] = ['SCALP_AGGRESSIVE', 'SCALP', 'DAY', 'SWING', 'MULTI_VOLUME'];

  const customSymbolMap: Record<string, string> = { ...base.customSymbolMap };
  if (raw.customSymbolMap && typeof raw.customSymbolMap === 'object') {
    for (const [k, v] of Object.entries(raw.customSymbolMap)) {
      const cleanK = k.trim().toUpperCase().replace(/[^A-Z0-9._+-]/g, '').slice(0, 16);
      const cleanV = String(v ?? '').trim().replace(/[^a-zA-Z0-9._+&#-]/g, '').slice(0, 24);
      if (cleanK) {
        if (cleanV) customSymbolMap[cleanK] = cleanV;
        else delete customSymbolMap[cleanK];
      }
    }
  }

  const enabledSymbols: Record<string, boolean> = { ...base.enabledSymbols };
  if (raw.enabledSymbols && typeof raw.enabledSymbols === 'object') {
    for (const [k, v] of Object.entries(raw.enabledSymbols)) {
      const cleanK = k.trim().toUpperCase().slice(0, 16);
      if (cleanK) enabledSymbols[cleanK] = Boolean(v);
    }
  }

  const rawSessions = raw.sessions && typeof raw.sessions === 'object' ? raw.sessions : base.sessions;

  return {
    accountSourceMode: raw.accountSourceMode === 'manual_paper' ? 'manual_paper' : 'connected_mt5',
    startingDeposit: safeNum(raw.startingDeposit, base.startingDeposit, 1, 10_000_000),
    leverage: Math.round(safeNum(raw.leverage, base.leverage, 1, 3000)),
    accountCurrency: validCurrencies.includes(raw.accountCurrency as PuPrimeAccountCurrency)
      ? (raw.accountCurrency as PuPrimeAccountCurrency)
      : base.accountCurrency,
    accountType: validAccTypes.includes(raw.accountType as PuPrimeAccountType)
      ? (raw.accountType as PuPrimeAccountType)
      : base.accountType,
    brokerServer:
      typeof raw.brokerServer === 'string' && raw.brokerServer.trim()
        ? raw.brokerServer.trim().slice(0, 64)
        : base.brokerServer,
    symbolSuffix:
      typeof raw.symbolSuffix === 'string'
        ? raw.symbolSuffix.trim().replace(/[^a-zA-Z0-9._+-]/g, '').slice(0, 12)
        : base.symbolSuffix,
    customSymbolMap,
    enabledSymbols,
    allowedDirection: validDirs.includes(raw.allowedDirection as PuPrimeAllowedDirection)
      ? (raw.allowedDirection as PuPrimeAllowedDirection)
      : base.allowedDirection,
    sizingMode: validSizing.includes(raw.sizingMode as PuPrimeSizingMode)
      ? (raw.sizingMode as PuPrimeSizingMode)
      : base.sizingMode,
    fixedLots: safeNum(raw.fixedLots, base.fixedLots, 0.0001, 10000),
    balanceRiskPct: safeNum(raw.balanceRiskPct, base.balanceRiskPct, 0.05, 100),
    riskAmountCurrency: safeNum(raw.riskAmountCurrency, base.riskAmountCurrency, 0.1, 1_000_000),
    slTpMode: validSlTp.includes(raw.slTpMode as PuPrimeSlTpMode)
      ? (raw.slTpMode as PuPrimeSlTpMode)
      : base.slTpMode,
    slValue: safeNum(raw.slValue, base.slValue, 0.00001, 1_000_000),
    tpValue: safeNum(raw.tpValue, base.tpValue, 0.00001, 1_000_000),
    trailingStopEnabled: Boolean(raw.trailingStopEnabled),
    trailingStopDistance: safeNum(raw.trailingStopDistance, base.trailingStopDistance, 1, 100_000),
    breakEvenEnabled: Boolean(raw.breakEvenEnabled),
    breakEvenTrigger: safeNum(raw.breakEvenTrigger, base.breakEvenTrigger, 1, 100_000),
    maxConcurrentPositions: Math.round(safeNum(raw.maxConcurrentPositions, base.maxConcurrentPositions, 1, 200)),
    sessions: {
      sydney: Boolean(rawSessions.sydney),
      tokyo: Boolean(rawSessions.tokyo),
      london: Boolean(rawSessions.london),
      newYork: Boolean(rawSessions.newYork),
      customHoursEnabled: Boolean(rawSessions.customHoursEnabled),
      startHourUtc: Math.round(safeNum(rawSessions.startHourUtc, base.sessions.startHourUtc, 0, 23)),
      endHourUtc: Math.round(safeNum(rawSessions.endHourUtc, base.sessions.endHourUtc, 0, 23)),
    },
    maxSpreadPoints: Math.round(safeNum(raw.maxSpreadPoints, base.maxSpreadPoints, 0, 50_000)),
    activeTimeframe: validTf.includes(raw.activeTimeframe as Timeframe)
      ? (raw.activeTimeframe as Timeframe)
      : base.activeTimeframe,
    activeStrategy: validStrat.includes(raw.activeStrategy as BotTradingStyle)
      ? (raw.activeStrategy as BotTradingStyle)
      : base.activeStrategy,
    executionMode: validExec.includes(raw.executionMode as PuPrimeExecutionMode)
      ? (raw.executionMode as PuPrimeExecutionMode)
      : base.executionMode,
    engineStatus: validEngine.includes(raw.engineStatus as PuPrimeEngineStatus)
      ? (raw.engineStatus as PuPrimeEngineStatus)
      : base.engineStatus,
  };
}

export function getStepDecimals(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 2;
  const str = step.toFixed(8).replace(/0+$/, '');
  const dot = str.indexOf('.');
  return dot === -1 ? 0 : str.length - dot - 1;
}

export function floorLotsToBrokerStep(rawLots: number, volumeStep: number): number {
  if (!Number.isFinite(rawLots) || rawLots <= 0) return 0;
  const safeStep = Number.isFinite(volumeStep) && volumeStep > 0 ? volumeStep : 0.01;
  const decimals = getStepDecimals(safeStep);
  const scale = Math.pow(10, Math.min(6, decimals + 2));
  const scaledRaw = Math.floor((rawLots + 1e-10) * scale);
  const scaledStep = Math.max(1, Math.round(safeStep * scale));
  const steps = Math.floor(scaledRaw / scaledStep);
  return Number((steps * safeStep).toFixed(decimals));
}

export function isLotAlignedToStep(lots: number, volumeStep: number): boolean {
  if (!Number.isFinite(lots) || lots <= 0) return false;
  const safeStep = Number.isFinite(volumeStep) && volumeStep > 0 ? volumeStep : 0.01;
  const ratio = lots / safeStep;
  return Math.abs(ratio - Math.round(ratio)) < 1e-5;
}

export function inferPipSizeForSymbol(appSymbol: string, digits: number, point: number): number {
  const up = appSymbol.toUpperCase();
  if (PU_PRIME_REFERENCE_SPECS[up]) return PU_PRIME_REFERENCE_SPECS[up].pipSize;
  if (up.includes('JPY')) return 0.01;
  if (digits === 5 || digits === 3) return Number((point * 10).toFixed(digits));
  return point;
}

export function resolvePuPrimeSymbolSpec(
  appSymbol: string,
  config: PuPrimeManualConfig,
  mt5Status: Mt5BridgeStatus | null | undefined,
  nowMs = Date.now()
): PuPrimeSymbolSpec {
  const clean = appSymbol.trim().toUpperCase();
  const ref = PU_PRIME_REFERENCE_SPECS[clean];
  const mappings = mt5Status?.siteSymbolMappings ?? [];
  const mapped = mappings.find((m) => m.appSymbol.toUpperCase() === clean);
  const customAlias = config.customSymbolMap[clean];
  const fallbackBrokerSym = customAlias
    ? `${customAlias}${config.symbolSuffix && !customAlias.endsWith(config.symbolSuffix) ? config.symbolSuffix : ''}`
    : ref
      ? `${ref.defaultBrokerSymbol}${config.symbolSuffix}`
      : `${clean}${config.symbolSuffix}`;

  const bridgeConnected = Boolean(mt5Status?.connected && mt5Status.symbolsSnapshot && !mt5Status.symbolsSnapshot.isStale);

  if (bridgeConnected && mapped) {
    if (!mapped.presentOnBroker) {
      return {
        appSymbol: clean,
        brokerSymbol: fallbackBrokerSym,
        category: ref?.category ?? 'Forex',
        specSource: 'mt5_live',
        availableOnBroker: false,
        marketOpen: false,
        tradeMode: 'DISABLED',
        quoteStatus: 'OFFLINE',
        bid: 0,
        ask: 0,
        spreadPoints: 0,
        spreadPrice: 0,
        lastTickIso: '',
        tickAgeMs: null,
        digits: ref?.digits ?? 2,
        point: ref?.point ?? 0.01,
        pipSize: ref?.pipSize ?? 0.1,
        contractSize: ref?.contractSize ?? 100,
        tickSize: ref?.tickSize ?? 0.01,
        tickValue: 0,
        volumeMin: ref?.volumeMin ?? 0.01,
        volumeMax: ref?.volumeMax ?? 100,
        volumeStep: ref?.volumeStep ?? 0.01,
        marginInitial: 0,
        swapLong: 0,
        swapShort: 0,
        currencyBase: ref?.currencyBase ?? clean.slice(0, 3),
        currencyProfit: ref?.currencyProfit ?? 'USD',
        sessionSummary: ref?.sessionSummary ?? '—',
        stopsLevel: 0,
        unavailableReason: mapped.reason || `${clean} non disponibile sul conto PU Prime collegato`,
      };
    }

    const digits = mapped.digits > 0 ? mapped.digits : (ref?.digits ?? 2);
    const point = mapped.point && mapped.point > 0 ? mapped.point : Math.pow(10, -digits);
    const pipSize = inferPipSizeForSymbol(clean, digits, point);
    const tickMs = mapped.lastTickIso ? Date.parse(mapped.lastTickIso) : NaN;
    const tickAgeMs = Number.isFinite(tickMs) ? Math.max(0, nowMs - tickMs) : (mapped.tickAgeMs ?? null);
    const bid = mapped.bid > 0 ? mapped.bid : 0;
    const ask = mapped.ask > 0 ? mapped.ask : 0;
    const spreadPrice = bid > 0 && ask > 0 ? Number(Math.max(0, ask - bid).toFixed(digits)) : 0;
    const spreadPoints =
      mapped.spread > 0
        ? mapped.spread
        : point > 0 && spreadPrice > 0
          ? Math.round(spreadPrice / point)
          : 0;
    const quoteStatus: Mt5QuoteHealthStatus =
      mapped.quoteStatus ??
      (!mapped.marketOpen || mapped.tradeMode === 'DISABLED' || mapped.tradeMode === 'CLOSEONLY'
        ? 'MARKET_CLOSED'
        : bid <= 0 || ask <= 0
          ? 'OFFLINE'
          : tickAgeMs !== null && tickAgeMs > 60_000
            ? 'STALE'
            : 'LIVE');

    return {
      appSymbol: clean,
      brokerSymbol: mapped.brokerSymbol || fallbackBrokerSym,
      category: ref?.category ?? 'Forex',
      specSource: 'mt5_live',
      availableOnBroker: true,
      marketOpen: Boolean(mapped.marketOpen),
      tradeMode: mapped.tradeMode ?? 'FULL',
      quoteStatus,
      bid,
      ask,
      spreadPoints,
      spreadPrice,
      lastTickIso: mapped.lastTickIso || '',
      tickAgeMs,
      digits,
      point,
      pipSize,
      contractSize: mapped.contractSize && mapped.contractSize > 0 ? mapped.contractSize : (ref?.contractSize ?? 100),
      tickSize: mapped.tickSize && mapped.tickSize > 0 ? mapped.tickSize : point,
      tickValue: mapped.tickValue && mapped.tickValue > 0 ? mapped.tickValue : 0,
      volumeMin: mapped.volumeMin > 0 ? mapped.volumeMin : (ref?.volumeMin ?? 0.01),
      volumeMax: mapped.volumeMax > 0 ? mapped.volumeMax : (ref?.volumeMax ?? 100),
      volumeStep: mapped.volumeStep > 0 ? mapped.volumeStep : (ref?.volumeStep ?? 0.01),
      marginInitial: mapped.marginInitial && mapped.marginInitial > 0 ? mapped.marginInitial : 0,
      swapLong: mapped.swapLong ?? 0,
      swapShort: mapped.swapShort ?? 0,
      currencyBase: mapped.currencyBase || ref?.currencyBase || clean.slice(0, 3),
      currencyProfit: mapped.currencyProfit || ref?.currencyProfit || 'USD',
      sessionSummary: mapped.sessionSummary || ref?.sessionSummary || 'Live PU Prime MT5',
      stopsLevel: mapped.stopsLevel ?? 0,
      unavailableReason: mapped.reason || undefined,
    };
  }

  // Bridge offline or symbol snapshot not yet received: NEVER invent Bid/Ask
  const digits = ref?.digits ?? 2;
  const point = ref?.point ?? Math.pow(10, -digits);
  return {
    appSymbol: clean,
    brokerSymbol: fallbackBrokerSym,
    category: ref?.category ?? 'Forex',
    specSource: 'puprime_reference',
    availableOnBroker: Boolean(ref),
    marketOpen: false,
    tradeMode: 'FULL',
    quoteStatus: mt5Status?.symbolsSnapshot?.isStale ? 'STALE' : 'OFFLINE',
    bid: 0,
    ask: 0,
    spreadPoints: 0,
    spreadPrice: 0,
    lastTickIso: '',
    tickAgeMs: null,
    digits,
    point,
    pipSize: ref?.pipSize ?? point,
    contractSize: ref?.contractSize ?? 100,
    tickSize: ref?.tickSize ?? point,
    tickValue: 0,
    volumeMin: ref?.volumeMin ?? 0.01,
    volumeMax: ref?.volumeMax ?? 100,
    volumeStep: ref?.volumeStep ?? 0.01,
    marginInitial: 0,
    swapLong: 0,
    swapShort: 0,
    currencyBase: ref?.currencyBase ?? clean.slice(0, 3),
    currencyProfit: ref?.currencyProfit ?? 'USD',
    sessionSummary: ref?.sessionSummary ?? 'In attesa di tick PU Prime MT5',
    stopsLevel: 0,
    unavailableReason: ref
      ? 'Caricamento dati reali PU Prime...'
      : `${clean} non presente nel catalogo PU Prime`,
  };
}

/**
 * Converts 1 unit of `fromCurrency` into `toCurrency` using live FX prices when available.
 */
export function computeCurrencyConversionRate(
  fromCurrency: string,
  toCurrency: PuPrimeAccountCurrency,
  fxRates: Record<string, number> = {}
): number {
  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();
  if (!from || from === to) return 1;

  const rateOf = (pair: string, fallback: number) => {
    const v = fxRates[pair];
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };

  // Convert from -> USD first, then USD -> to
  const toUsd = (ccy: string): number => {
    if (ccy === 'USD') return 1;
    if (ccy === 'EUR') return rateOf('EURUSD', 1.085);
    if (ccy === 'GBP') return rateOf('GBPUSD', 1.27);
    if (ccy === 'AUD') return rateOf('AUDUSD', 0.65);
    if (ccy === 'NZD') return rateOf('NZDUSD', 0.6);
    if (ccy === 'JPY') return 1 / rateOf('USDJPY', 155);
    if (ccy === 'CHF') return 1 / rateOf('USDCHF', 0.89);
    if (ccy === 'CAD') return 1 / rateOf('USDCAD', 1.38);
    return 1;
  };

  const fromInUsd = toUsd(from);
  const toInUsd = toUsd(to);
  if (toInUsd <= 0) return 1;
  return fromInUsd / toInUsd;
}

export function isSessionActiveAtUtc(
  sessions: PuPrimeSessionConfig,
  nowMs = Date.now()
): { active: boolean; reason?: string } {
  const date = new Date(nowMs);
  const hourUtc = date.getUTCHours();

  if (sessions.customHoursEnabled) {
    const { startHourUtc, endHourUtc } = sessions;
    const inRange =
      startHourUtc <= endHourUtc
        ? hourUtc >= startHourUtc && hourUtc <= endHourUtc
        : hourUtc >= startHourUtc || hourUtc <= endHourUtc;
    if (!inRange) {
      return {
        active: false,
        reason: `Fuori fascia oraria UTC attiva (${startHourUtc}:00–${endHourUtc}:00 UTC, ora: ${hourUtc}:00 UTC)`,
      };
    }
    return { active: true };
  }

  const allOff = !sessions.sydney && !sessions.tokyo && !sessions.london && !sessions.newYork;
  if (allOff) {
    return { active: false, reason: 'Nessuna sessione di trading abilitata' };
  }
  const allOn = sessions.sydney && sessions.tokyo && sessions.london && sessions.newYork;
  if (allOn) return { active: true };

  const inSydney = hourUtc >= 22 || hourUtc < 7;
  const inTokyo = hourUtc >= 0 && hourUtc < 9;
  const inLondon = hourUtc >= 7 && hourUtc < 16;
  const inNewYork = hourUtc >= 12 && hourUtc < 21;

  const ok =
    (sessions.sydney && inSydney) ||
    (sessions.tokyo && inTokyo) ||
    (sessions.london && inLondon) ||
    (sessions.newYork && inNewYork);

  if (!ok) {
    return {
      active: false,
      reason: `Fuori sessioni selezionate (ora corrente: ${String(hourUtc).padStart(2, '0')}:00 UTC)`,
    };
  }
  return { active: true };
}

export interface EvaluatePuPrimeOrderInput {
  spec: PuPrimeSymbolSpec;
  config: PuPrimeManualConfig;
  direction: 'BUY' | 'SELL';
  balance: number;
  equity: number;
  usedMargin: number;
  openPositionsCount: number;
  fxRates?: Record<string, number>;
  /** Optional explicit price ONLY for offline calculator preview when live bid/ask is unavailable. */
  calculatorReferencePrice?: number;
  atrPriceDistance?: number;
  nowMs?: number;
  /** When true, enforces live PU Prime tick availability (required for actual trade opening). */
  requireLiveTick?: boolean;
}

export function evaluatePuPrimeOrder(
  input: EvaluatePuPrimeOrderInput
): PuPrimeOrderValidationResult {
  const {
    spec,
    config,
    direction,
    balance,
    equity,
    usedMargin,
    openPositionsCount,
    fxRates = {},
    calculatorReferencePrice,
    atrPriceDistance,
    nowMs = Date.now(),
    requireLiveTick = true,
  } = input;

  const blockingReasons: string[] = [];
  const safeBalance = Math.max(0, Number(balance) || 0);
  const safeEquity = Math.max(0, Number(equity) || 0);
  const safeUsedMargin = Math.max(0, Number(usedMargin) || 0);
  const freeMarginBefore = Math.max(0, safeEquity - safeUsedMargin);
  const safeLeverage = Math.max(1, Number(config.leverage) || 100);

  const hasRealBidAsk = spec.bid > 0 && spec.ask > 0;
  // BUY always executes at ASK; SELL always executes at BID
  const liveExecutionPrice = hasRealBidAsk
    ? direction === 'BUY'
      ? spec.ask
      : spec.bid
    : 0;
  const executionPrice =
    liveExecutionPrice > 0
      ? liveExecutionPrice
      : Number.isFinite(calculatorReferencePrice) && (calculatorReferencePrice ?? 0) > 0
        ? Number(calculatorReferencePrice)
        : 0;

  if (!spec.availableOnBroker) {
    blockingReasons.push(`Simbolo non disponibile su PU Prime (${spec.appSymbol})`);
  }
  if (config.enabledSymbols[spec.appSymbol] === false) {
    blockingReasons.push(`Strumento ${spec.appSymbol} disabilitato manualmente`);
  }
  if (config.allowedDirection === 'BUY_ONLY' && direction === 'SELL') {
    blockingReasons.push('Direzione SELL bloccata (impostazione manuale: solo BUY)');
  }
  if (config.allowedDirection === 'SELL_ONLY' && direction === 'BUY') {
    blockingReasons.push('Direzione BUY bloccata (impostazione manuale: solo SELL)');
  }
  if (openPositionsCount >= config.maxConcurrentPositions) {
    blockingReasons.push(
      `Limite posizioni contemporanee raggiunto (${openPositionsCount}/${config.maxConcurrentPositions})`
    );
  }

  const sessionCheck = isSessionActiveAtUtc(config.sessions, nowMs);
  if (!sessionCheck.active && sessionCheck.reason) {
    blockingReasons.push(sessionCheck.reason);
  }

  if (requireLiveTick) {
    if (spec.quoteStatus === 'MARKET_CLOSED' || spec.tradeMode === 'DISABLED' || spec.tradeMode === 'CLOSEONLY') {
      blockingReasons.push('Mercato chiuso o sola chiusura su PU Prime');
    } else if (!hasRealBidAsk || spec.quoteStatus === 'OFFLINE' || spec.quoteStatus === 'STALE') {
      blockingReasons.push(
        spec.quoteStatus === 'STALE'
          ? 'Tick PU Prime obsoleto (STALE): in attesa di nuovo tick live'
          : 'Spread/tick mancante: caricamento dati reali PU Prime...'
      );
    }
    if (
      hasRealBidAsk &&
      config.maxSpreadPoints > 0 &&
      spec.spreadPoints > config.maxSpreadPoints
    ) {
      blockingReasons.push(
        `Spread attuale (${spec.spreadPoints} pt) sopra soglia massima (${config.maxSpreadPoints} pt)`
      );
    }
  }

  const quoteToAccount = computeCurrencyConversionRate(
    spec.currencyProfit,
    config.accountCurrency,
    fxRates
  );
  const baseToAccount = computeCurrencyConversionRate(
    spec.currencyBase,
    config.accountCurrency,
    fxRates
  );

  // Value of 1.0 price move per 1.0 standard lot in account currency
  const valuePerPriceUnitPerLot =
    spec.specSource === 'mt5_live' && spec.tickValue > 0 && spec.tickSize > 0
      ? spec.tickValue / spec.tickSize
      : spec.contractSize * quoteToAccount;

  const pointValuePerLot = spec.point * valuePerPriceUnitPerLot;
  const pipValuePerLot = spec.pipSize * valuePerPriceUnitPerLot;
  const tickValueAccount = spec.tickSize * valuePerPriceUnitPerLot;

  // Margin required per 1.0 standard lot in account currency
  const isFiatForexBase =
    spec.category === 'Forex' &&
    ['EUR', 'USD', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'].includes(spec.currencyBase);

  let marginPerOneLot = 0;
  if (executionPrice > 0) {
    if (isFiatForexBase) {
      marginPerOneLot = (spec.contractSize * baseToAccount) / safeLeverage;
    } else {
      marginPerOneLot = (spec.contractSize * executionPrice * quoteToAccount) / safeLeverage;
    }
  } else if (isFiatForexBase) {
    marginPerOneLot = (spec.contractSize * baseToAccount) / safeLeverage;
  }

  // Respect live broker marginInitial ONLY if using connected_mt5 mode AND leverage matches connected broker
  const marginPer001Lot = marginPerOneLot * 0.01;

  // Resolve SL and TP distances
  let stopDistancePrice = 0;
  let rewardDistancePrice = 0;
  let stopLossPrice = 0;
  let takeProfitPrice = 0;

  if (executionPrice > 0) {
    if (config.slTpMode === 'PIPS') {
      stopDistancePrice = Math.max(spec.point, config.slValue * spec.pipSize);
      rewardDistancePrice = Math.max(spec.point, config.tpValue * spec.pipSize);
    } else if (config.slTpMode === 'POINTS') {
      stopDistancePrice = Math.max(spec.point, config.slValue * spec.point);
      rewardDistancePrice = Math.max(spec.point, config.tpValue * spec.point);
    } else if (config.slTpMode === 'ATR') {
      const atr =
        Number.isFinite(atrPriceDistance) && (atrPriceDistance ?? 0) > 0
          ? Number(atrPriceDistance)
          : Math.max(spec.pipSize * 15, executionPrice * 0.0025);
      stopDistancePrice = Math.max(spec.point, config.slValue * atr);
      rewardDistancePrice = Math.max(spec.point, config.tpValue * atr);
    } else {
      // PRICE mode: slValue and tpValue are exact target prices
      stopLossPrice = config.slValue;
      takeProfitPrice = config.tpValue;
      stopDistancePrice = Math.abs(executionPrice - stopLossPrice);
      rewardDistancePrice = Math.abs(takeProfitPrice - executionPrice);
    }

    if (config.slTpMode !== 'PRICE') {
      stopLossPrice =
        direction === 'BUY'
          ? Math.max(spec.point, executionPrice - stopDistancePrice)
          : executionPrice + stopDistancePrice;
      takeProfitPrice =
        direction === 'BUY'
          ? executionPrice + rewardDistancePrice
          : Math.max(spec.point, executionPrice - rewardDistancePrice);
    } else {
      const validSlSide =
        direction === 'BUY' ? stopLossPrice < executionPrice : stopLossPrice > executionPrice;
      const validTpSide =
        direction === 'BUY' ? takeProfitPrice > executionPrice : takeProfitPrice < executionPrice;
      if (!validSlSide) {
        blockingReasons.push('Prezzo SL non coerente con la direzione selezionata');
      }
      if (!validTpSide) {
        blockingReasons.push('Prezzo TP non coerente con la direzione selezionata');
      }
    }
  }

  const stopDistancePips = spec.pipSize > 0 ? stopDistancePrice / spec.pipSize : 0;
  const stopDistancePoints = spec.point > 0 ? stopDistancePrice / spec.point : 0;

  // Max openable lots strictly bounded by free margin, volumeStep, and volumeMax
  const rawMaxByMargin =
    marginPerOneLot > 0 ? freeMarginBefore / marginPerOneLot : 0;
  const flooredMaxByMargin = floorLotsToBrokerStep(
    Math.min(rawMaxByMargin, spec.volumeMax),
    spec.volumeStep
  );
  const maxOpenableLots = flooredMaxByMargin >= spec.volumeMin ? flooredMaxByMargin : 0;

  // Compute requestedLots & finalLots strictly per PU Prime rules
  let requestedLots = 0;
  let finalLots = 0;

  if (config.sizingMode === 'FIXED_LOTS') {
    requestedLots = config.fixedLots;
    finalLots = floorLotsToBrokerStep(requestedLots, spec.volumeStep);

    if (requestedLots < spec.volumeMin) {
      blockingReasons.push(
        `Volume minimo troppo alto: richiesto ${requestedLots}, minimo PU Prime ${spec.volumeMin}`
      );
    } else if (requestedLots > spec.volumeMax) {
      blockingReasons.push(
        `Volume sopra massimo PU Prime: richiesto ${requestedLots}, massimo ${spec.volumeMax}`
      );
    } else if (!isLotAlignedToStep(requestedLots, spec.volumeStep)) {
      blockingReasons.push(
        `Lotto fuori step PU Prime: ${requestedLots} non è multiplo dello step ${spec.volumeStep} (valido arrotondato: ${finalLots})`
      );
    }
  } else {
    const targetRiskAccount =
      config.sizingMode === 'BALANCE_PCT'
        ? (safeBalance * config.balanceRiskPct) / 100
        : config.riskAmountCurrency;

    const riskPerOneLot = stopDistancePrice * valuePerPriceUnitPerLot;
    requestedLots = riskPerOneLot > 0 ? targetRiskAccount / riskPerOneLot : 0;
    const clampedToMax = Math.min(requestedLots, spec.volumeMax);
    finalLots = floorLotsToBrokerStep(clampedToMax, spec.volumeStep);

    if (finalLots < spec.volumeMin) {
      blockingReasons.push(
        `Volume minimo troppo alto per il rischio impostato (calcolato ${requestedLots.toFixed(4)}, minimo PU Prime ${spec.volumeMin})`
      );
    }
  }

  const lotsForMarginCheck =
    config.sizingMode === 'FIXED_LOTS' ? requestedLots : finalLots;
  const totalMarginRequired = marginPerOneLot * lotsForMarginCheck;
  const freeMarginAfterOpen = freeMarginBefore - totalMarginRequired;

  if (marginPerOneLot > 0 && totalMarginRequired > freeMarginBefore + 1e-6) {
    blockingReasons.push(
      `Margine insufficiente: richiesti ${totalMarginRequired.toFixed(2)} ${config.accountCurrency}, margine libero ${freeMarginBefore.toFixed(2)} ${config.accountCurrency} (max apribile: ${maxOpenableLots.toFixed(getStepDecimals(spec.volumeStep))} lotti)`
    );
  }

  const riskAtSlAccount = stopDistancePrice * valuePerPriceUnitPerLot * finalLots;
  const potentialRewardAccount = rewardDistancePrice * valuePerPriceUnitPerLot * finalLots;

  return {
    canOpen: blockingReasons.length === 0 && executionPrice > 0 && finalLots >= spec.volumeMin,
    blockingReasons,
    appSymbol: spec.appSymbol,
    brokerSymbol: spec.brokerSymbol,
    direction,
    bid: spec.bid,
    ask: spec.ask,
    executionPrice,
    spreadPoints: spec.spreadPoints,
    stopLossPrice: Number(stopLossPrice.toFixed(spec.digits)),
    takeProfitPrice: Number(takeProfitPrice.toFixed(spec.digits)),
    stopDistancePrice,
    stopDistancePips: Number(stopDistancePips.toFixed(2)),
    stopDistancePoints: Math.round(stopDistancePoints),
    depositOrBalance: Number(safeBalance.toFixed(2)),
    equity: Number(safeEquity.toFixed(2)),
    freeMarginBefore: Number(freeMarginBefore.toFixed(2)),
    leverage: safeLeverage,
    accountCurrency: config.accountCurrency,
    contractSize: spec.contractSize,
    tickSize: spec.tickSize,
    tickValueAccount: Number(tickValueAccount.toFixed(6)),
    pointValuePerLot: Number(pointValuePerLot.toFixed(5)),
    pipValuePerLot: Number(pipValuePerLot.toFixed(4)),
    marginPerOneLot: Number(marginPerOneLot.toFixed(4)),
    marginPer001Lot: Number(marginPer001Lot.toFixed(4)),
    requestedLots: Number(requestedLots.toFixed(5)),
    finalLots,
    totalMarginRequired: Number(totalMarginRequired.toFixed(2)),
    freeMarginAfterOpen: Number(freeMarginAfterOpen.toFixed(2)),
    riskAtSlAccount: Number(riskAtSlAccount.toFixed(2)),
    potentialRewardAccount: Number(potentialRewardAccount.toFixed(2)),
    maxOpenableLots,
    volumeMin: spec.volumeMin,
    volumeMax: spec.volumeMax,
    volumeStep: spec.volumeStep,
    quoteStatus: spec.quoteStatus,
    specSource: spec.specSource,
  };
}

export function computePositionFloatingPnl(
  position: Pick<
    PuPrimePaperPosition,
    'direction' | 'entryPrice' | 'finalLots' | 'contractSize' | 'tickSize' | 'tickValue'
  >,
  currentBid: number,
  currentAsk: number,
  quoteToAccountRate = 1
): number {
  // BUY closes at BID; SELL closes at ASK
  const closePrice = position.direction === 'BUY' ? currentBid : currentAsk;
  if (!Number.isFinite(closePrice) || closePrice <= 0) return 0;
  const priceDiff =
    position.direction === 'BUY'
      ? closePrice - position.entryPrice
      : position.entryPrice - closePrice;
  const valuePerUnitPerLot =
    position.tickValue > 0 && position.tickSize > 0
      ? position.tickValue / position.tickSize
      : position.contractSize * quoteToAccountRate;
  return Number((priceDiff * valuePerUnitPerLot * position.finalLots).toFixed(2));
}

export function openPuPrimeDemoPosition(
  state: PuPrimePaperState,
  validation: PuPrimeOrderValidationResult,
  spec: PuPrimeSymbolSpec,
  config: PuPrimeManualConfig,
  signalTimestampIso = new Date().toISOString(),
  nowIso = new Date().toISOString()
): { state: PuPrimePaperState; position: PuPrimePaperPosition | null; error?: string } {
  if (!validation.canOpen) {
    return {
      state,
      position: null,
      error: validation.blockingReasons[0] || 'Posizione non apribile secondo le regole PU Prime.',
    };
  }

  const pos: PuPrimePaperPosition = {
    id: `pup_${spec.appSymbol.toLowerCase()}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    appSymbol: spec.appSymbol,
    brokerSymbol: spec.brokerSymbol,
    direction: validation.direction,
    requestedLots: validation.requestedLots,
    finalLots: validation.finalLots,
    bidIn: validation.bid,
    askIn: validation.ask,
    entryPrice: validation.executionPrice,
    spreadInPoints: validation.spreadPoints,
    stopLoss: validation.stopLossPrice,
    takeProfit: validation.takeProfitPrice,
    initialStopLoss: validation.stopLossPrice,
    breakEvenApplied: false,
    contractSize: validation.contractSize,
    tickSize: validation.tickSize,
    tickValue: validation.tickValueAccount,
    marginRequired: validation.totalMarginRequired,
    leverageUsed: validation.leverage,
    balanceBefore: state.realizedBalance,
    accountCurrency: config.accountCurrency,
    signalTimestampIso,
    tickTimestampIso: spec.lastTickIso || nowIso,
    openedAtIso: nowIso,
    currentBid: validation.bid,
    currentAsk: validation.ask,
    floatingPnl: computePositionFloatingPnl(
      {
        direction: validation.direction,
        entryPrice: validation.executionPrice,
        finalLots: validation.finalLots,
        contractSize: validation.contractSize,
        tickSize: validation.tickSize,
        tickValue: validation.tickValueAccount,
      },
      validation.bid,
      validation.ask,
      1
    ),
    strategy: config.activeStrategy,
    timeframe: config.activeTimeframe,
  };

  return {
    state: {
      ...state,
      openPositions: [pos, ...state.openPositions],
    },
    position: pos,
  };
}

export function closePuPrimeDemoPosition(
  state: PuPrimePaperState,
  positionId: string,
  closeBid: number,
  closeAsk: number,
  spreadOutPoints: number,
  status: PuPrimeJournalTrade['status'] = 'CLOSED_MANUAL',
  nowIso = new Date().toISOString()
): { state: PuPrimePaperState; closedTrade: PuPrimeJournalTrade | null } {
  const pos = state.openPositions.find((p) => p.id === positionId);
  if (!pos) return { state, closedTrade: null };

  const safeBid = closeBid > 0 ? closeBid : pos.currentBid;
  const safeAsk = closeAsk > 0 ? closeAsk : pos.currentAsk;
  // BUY closes at BID; SELL closes at ASK
  const exitPrice = pos.direction === 'BUY' ? safeBid : safeAsk;
  const pnl = computePositionFloatingPnl(pos, safeBid, safeAsk, 1);
  const balanceBefore = state.realizedBalance;
  const balanceAfter = Number((balanceBefore + pnl).toFixed(2));

  const journalEntry: PuPrimeJournalTrade = {
    id: pos.id,
    appSymbol: pos.appSymbol,
    brokerSymbol: pos.brokerSymbol,
    direction: pos.direction,
    status,
    bidIn: pos.bidIn,
    askIn: pos.askIn,
    entryPrice: pos.entryPrice,
    bidOut: safeBid,
    askOut: safeAsk,
    exitPrice,
    spreadInPoints: pos.spreadInPoints,
    spreadOutPoints,
    signalTimestampIso: pos.signalTimestampIso,
    tickTimestampIso: pos.tickTimestampIso,
    openedAtIso: pos.openedAtIso,
    closedAtIso: nowIso,
    requestedLots: pos.requestedLots,
    finalLots: pos.finalLots,
    contractSize: pos.contractSize,
    tickSize: pos.tickSize,
    tickValue: pos.tickValue,
    marginRequired: pos.marginRequired,
    leverageUsed: pos.leverageUsed,
    balanceBefore,
    balanceAfter,
    pnlAccountCurrency: pnl,
    accountCurrency: pos.accountCurrency,
    strategy: pos.strategy,
    timeframe: pos.timeframe,
  };

  return {
    state: {
      ...state,
      realizedBalance: balanceAfter,
      openPositions: state.openPositions.filter((p) => p.id !== positionId),
      journal: [journalEntry, ...state.journal].slice(0, 150),
    },
    closedTrade: journalEntry,
  };
}

/**
 * Updates open paper positions with live PU Prime Bid/Ask ticks, applies optional Break-Even
 * & Trailing Stop rules, and auto-closes any trade that hits SL or TP on real BID (for BUY) / ASK (for SELL).
 */
export function markToMarketPuPrimePositions(
  state: PuPrimePaperState,
  specsBySymbol: Record<string, PuPrimeSymbolSpec>,
  config: PuPrimeManualConfig,
  nowIso = new Date().toISOString()
): PuPrimePaperState {
  if (state.openPositions.length === 0) return state;

  let nextBalance = state.realizedBalance;
  const remaining: PuPrimePaperPosition[] = [];
  const newlyClosed: PuPrimeJournalTrade[] = [];

  for (const pos of state.openPositions) {
    const spec = specsBySymbol[pos.appSymbol.toUpperCase()];
    if (!spec || spec.bid <= 0 || spec.ask <= 0) {
      remaining.push(pos);
      continue;
    }

    const markPrice = pos.direction === 'BUY' ? spec.bid : spec.ask;
    let nextSl = pos.stopLoss;
    let nextBe = pos.breakEvenApplied;

    const unitStep = config.slTpMode === 'POINTS' ? spec.point : spec.pipSize;

    // Break-even management
    if (config.breakEvenEnabled && !nextBe && config.breakEvenTrigger > 0) {
      const triggerDist = config.breakEvenTrigger * unitStep;
      const profitDist =
        pos.direction === 'BUY' ? markPrice - pos.entryPrice : pos.entryPrice - markPrice;
      if (profitDist >= triggerDist) {
        nextSl = pos.entryPrice;
        nextBe = true;
      }
    }

    // Trailing stop management
    if (config.trailingStopEnabled && config.trailingStopDistance > 0) {
      const trailDist = config.trailingStopDistance * unitStep;
      if (pos.direction === 'BUY') {
        const candidateSl = Number((markPrice - trailDist).toFixed(spec.digits));
        if (candidateSl > nextSl) nextSl = candidateSl;
      } else {
        const candidateSl = Number((markPrice + trailDist).toFixed(spec.digits));
        if (nextSl <= 0 || candidateSl < nextSl) nextSl = candidateSl;
      }
    }

    const hitTp =
      pos.takeProfit > 0 &&
      (pos.direction === 'BUY' ? markPrice >= pos.takeProfit : markPrice <= pos.takeProfit);
    const hitSl =
      nextSl > 0 &&
      (pos.direction === 'BUY' ? markPrice <= nextSl : markPrice >= nextSl);

    if (hitTp || hitSl) {
      const exitStatus: PuPrimeJournalTrade['status'] = hitTp ? 'TP_HIT' : 'SL_HIT';
      const pnl = computePositionFloatingPnl(pos, spec.bid, spec.ask, 1);
      const balanceBefore = nextBalance;
      nextBalance = Number((nextBalance + pnl).toFixed(2));
      newlyClosed.push({
        id: pos.id,
        appSymbol: pos.appSymbol,
        brokerSymbol: pos.brokerSymbol,
        direction: pos.direction,
        status: exitStatus,
        bidIn: pos.bidIn,
        askIn: pos.askIn,
        entryPrice: pos.entryPrice,
        bidOut: spec.bid,
        askOut: spec.ask,
        exitPrice: markPrice,
        spreadInPoints: pos.spreadInPoints,
        spreadOutPoints: spec.spreadPoints,
        signalTimestampIso: pos.signalTimestampIso,
        tickTimestampIso: pos.tickTimestampIso,
        openedAtIso: pos.openedAtIso,
        closedAtIso: nowIso,
        requestedLots: pos.requestedLots,
        finalLots: pos.finalLots,
        contractSize: pos.contractSize,
        tickSize: pos.tickSize,
        tickValue: pos.tickValue,
        marginRequired: pos.marginRequired,
        leverageUsed: pos.leverageUsed,
        balanceBefore,
        balanceAfter: nextBalance,
        pnlAccountCurrency: pnl,
        accountCurrency: pos.accountCurrency,
        strategy: pos.strategy,
        timeframe: pos.timeframe,
      });
      continue;
    }

    const floatingPnl = computePositionFloatingPnl(pos, spec.bid, spec.ask, 1);
    remaining.push({
      ...pos,
      stopLoss: nextSl,
      breakEvenApplied: nextBe,
      currentBid: spec.bid,
      currentAsk: spec.ask,
      floatingPnl,
    });
  }

  return {
    ...state,
    realizedBalance: nextBalance,
    openPositions: remaining,
    journal: [...newlyClosed, ...state.journal].slice(0, 150),
  };
}

export function resolveEffectiveAccountMetrics(
  config: PuPrimeManualConfig,
  paperState: PuPrimePaperState,
  connectedAccount: Mt5AccountTelemetry | null | undefined,
  bridgeConnected: boolean
): {
  source: 'connected_mt5' | 'manual_paper';
  balance: number;
  equity: number;
  usedMargin: number;
  freeMargin: number;
  leverage: number;
  currency: PuPrimeAccountCurrency;
  floatingPnl: number;
} {
  if (
    config.accountSourceMode === 'connected_mt5' &&
    bridgeConnected &&
    connectedAccount &&
    Number.isFinite(connectedAccount.balance)
  ) {
    const ccy = (['EUR', 'USD', 'GBP', 'CHF', 'AUD'].includes(
      connectedAccount.currency.toUpperCase()
    )
      ? connectedAccount.currency.toUpperCase()
      : config.accountCurrency) as PuPrimeAccountCurrency;
    return {
      source: 'connected_mt5',
      balance: connectedAccount.balance,
      equity: connectedAccount.equity,
      usedMargin: connectedAccount.margin,
      freeMargin: connectedAccount.freeMargin,
      leverage: connectedAccount.leverage > 0 ? connectedAccount.leverage : config.leverage,
      currency: ccy,
      floatingPnl: connectedAccount.profit,
    };
  }

  const floatingPnl = paperState.openPositions.reduce((sum, p) => sum + p.floatingPnl, 0);
  const usedMargin = paperState.openPositions.reduce((sum, p) => sum + p.marginRequired, 0);
  const balance = paperState.realizedBalance;
  const equity = Number((balance + floatingPnl).toFixed(2));
  const freeMargin = Number(Math.max(0, equity - usedMargin).toFixed(2));

  return {
    source: 'manual_paper',
    balance: Number(balance.toFixed(2)),
    equity,
    usedMargin: Number(usedMargin.toFixed(2)),
    freeMargin,
    leverage: config.leverage,
    currency: config.accountCurrency,
    floatingPnl: Number(floatingPnl.toFixed(2)),
  };
}

/**
 * Generates the mandatory 6-symbol PU Prime proof table (XAUUSD, EURUSD, BTCUSD, USOIL, XRPUSD, SOYBEAN)
 * with exact contract size, volume min/step, margin per 0.01 lot at selected leverage,
 * pip/point value, and maximum openable lots for the Owner's configured balance.
 */
export function buildPuPrimeProofTable(params: {
  config: PuPrimeManualConfig;
  mt5Status: Mt5BridgeStatus | null | undefined;
  balance: number;
  referencePrices?: Record<string, number>;
  fxRates?: Record<string, number>;
  nowMs?: number;
}): PuPrimeProofRow[] {
  const { config, mt5Status, balance, referencePrices = {}, fxRates = {}, nowMs = Date.now() } = params;

  return PU_PRIME_PROOF_SYMBOLS.map((sym) => {
    const spec = resolvePuPrimeSymbolSpec(sym, config, mt5Status, nowMs);
    const hasLiveBidAsk = spec.bid > 0 && spec.ask > 0;
    const refPx = hasLiveBidAsk
      ? spec.ask
      : Number.isFinite(referencePrices[sym]) && referencePrices[sym] > 0
        ? referencePrices[sym]
        : 0;

    const evalRes = evaluatePuPrimeOrder({
      spec,
      config: { ...config, sizingMode: 'FIXED_LOTS', fixedLots: spec.volumeMin },
      direction: 'BUY',
      balance,
      equity: balance,
      usedMargin: 0,
      openPositionsCount: 0,
      fxRates,
      calculatorReferencePrice: refPx,
      nowMs,
      requireLiveTick: false,
    });

    return {
      appSymbol: sym,
      brokerSymbol: spec.brokerSymbol,
      availableOnBroker: spec.availableOnBroker,
      specSource: spec.specSource,
      quoteStatus: spec.quoteStatus,
      referencePriceUsed: refPx,
      priceSourceLabel: hasLiveBidAsk
        ? 'Tick PU Prime LIVE'
        : refPx > 0
          ? 'Prezzo Riferimento Calcolo'
          : 'In attesa tick PU Prime',
      contractSize: spec.contractSize,
      volumeMin: spec.volumeMin,
      volumeMax: spec.volumeMax,
      volumeStep: spec.volumeStep,
      marginFor001Lot: evalRes.marginPer001Lot,
      marginFor1Lot: evalRes.marginPerOneLot,
      pipValuePer1Lot: evalRes.pipValuePerLot,
      pipValuePer001Lot: Number((evalRes.pipValuePerLot * 0.01).toFixed(4)),
      pointValuePer1Lot: evalRes.pointValuePerLot,
      maxOpenableLots: evalRes.maxOpenableLots,
      canOpenMinLot: evalRes.maxOpenableLots >= spec.volumeMin,
      accountCurrency: config.accountCurrency,
    };
  });
}

export interface ScanPuPrimeAutoSignalsInput {
  assets: Array<Pick<MarketAsset, 'symbol' | 'bias' | 'trendStrength' | 'quoteUpdatedAtIso'>>;
  specsBySymbol: Record<string, PuPrimeSymbolSpec>;
  config: PuPrimeManualConfig;
  paperState: PuPrimePaperState;
  accountMetrics: {
    balance: number;
    equity: number;
    usedMargin: number;
  };
  fxRates?: Record<string, number>;
  nowMs?: number;
  nowIso?: string;
}

export interface ScanPuPrimeAutoSignalsResult {
  nextState: PuPrimePaperState;
  openedPositions: PuPrimePaperPosition[];
  newPendingConfirmations: PuPrimePendingConfirmation[];
  skipped: Array<{ appSymbol: string; reason: string }>;
}

/**
 * Pure automated/semi-automated PU Prime signal scanner.
 * - Reads existing APM asset directional bias (without modifying bot strategy logic).
 * - Strictly requires engineStatus === 'RUNNING' and real LIVE PU Prime Bid/Ask ticks.
 * - Applies every Owner manual rule verbatim: enabledSymbols, allowedDirection,
 *   maxConcurrentPositions, maxSpreadPoints, sessions, leverage, and exact PU Prime step/margin rules.
 */
export function scanPuPrimeAutoSignals(
  input: ScanPuPrimeAutoSignalsInput
): ScanPuPrimeAutoSignalsResult {
  const {
    assets,
    specsBySymbol,
    config,
    paperState,
    accountMetrics,
    fxRates = {},
    nowMs = Date.now(),
    nowIso = new Date(nowMs).toISOString(),
  } = input;

  if (config.engineStatus !== 'RUNNING' || config.executionMode === 'MANUAL') {
    return {
      nextState: paperState,
      openedPositions: [],
      newPendingConfirmations: [],
      skipped: [],
    };
  }

  const assetsBySymbol = new Map<
    string,
    Pick<MarketAsset, 'symbol' | 'bias' | 'trendStrength' | 'quoteUpdatedAtIso'>
  >();
  for (const a of assets) {
    assetsBySymbol.set(a.symbol.trim().toUpperCase(), a);
  }

  let workingState = paperState;
  let runningUsedMargin = accountMetrics.usedMargin;
  const openedPositions: PuPrimePaperPosition[] = [];
  const newPendingConfirmations: PuPrimePendingConfirmation[] = [];
  const skipped: Array<{ appSymbol: string; reason: string }> = [];

  const openSymbols = new Set(workingState.openPositions.map((p) => p.appSymbol.toUpperCase()));
  const pendingSymbols = new Set(
    workingState.pendingConfirmations.map((p) => p.appSymbol.toUpperCase())
  );

  for (const sym of PU_PRIME_CORE_WATCHLIST) {
    if (workingState.openPositions.length >= config.maxConcurrentPositions) {
      break;
    }
    if (config.enabledSymbols[sym] === false) continue;
    if (openSymbols.has(sym) || pendingSymbols.has(sym)) continue;

    const spec = specsBySymbol[sym];
    if (!spec) continue;

    if (!spec.availableOnBroker || spec.quoteStatus !== 'LIVE' || spec.bid <= 0 || spec.ask <= 0) {
      skipped.push({
        appSymbol: sym,
        reason: spec.unavailableReason || `Tick PU Prime non LIVE (${spec.quoteStatus})`,
      });
      continue;
    }

    const asset = assetsBySymbol.get(sym);
    if (!asset || asset.bias === 'Neutrale') continue;

    const direction: 'BUY' | 'SELL' = asset.bias === 'Rialzista' ? 'BUY' : 'SELL';

    const check = evaluatePuPrimeOrder({
      spec,
      config,
      direction,
      balance: accountMetrics.balance,
      equity: accountMetrics.equity,
      usedMargin: runningUsedMargin,
      openPositionsCount: workingState.openPositions.length,
      fxRates,
      nowMs,
      requireLiveTick: true,
    });

    if (!check.canOpen) {
      skipped.push({
        appSymbol: sym,
        reason: check.blockingReasons[0] || 'Condizioni PU Prime non soddisfatte',
      });
      continue;
    }

    if (config.executionMode === 'SEMI_AUTO') {
      const pending: PuPrimePendingConfirmation = {
        id: `conf_auto_${sym.toLowerCase()}_${nowMs}_${newPendingConfirmations.length}`,
        appSymbol: sym,
        brokerSymbol: spec.brokerSymbol,
        direction,
        createdAtIso: nowIso,
        validation: check,
      };
      workingState = {
        ...workingState,
        pendingConfirmations: [pending, ...workingState.pendingConfirmations].slice(0, 12),
      };
      pendingSymbols.add(sym);
      newPendingConfirmations.push(pending);
      continue;
    }

    // AUTO_DEMO execution strictly using validated PU Prime ASK/BID and step-rounded lots
    const opened = openPuPrimeDemoPosition(
      workingState,
      check,
      spec,
      config,
      asset.quoteUpdatedAtIso || nowIso,
      nowIso
    );
    if (opened.position) {
      workingState = opened.state;
      runningUsedMargin += opened.position.marginRequired;
      openSymbols.add(sym);
      openedPositions.push(opened.position);
    }
  }

  return {
    nextState: workingState,
    openedPositions,
    newPendingConfirmations,
    skipped,
  };
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildPuPrimeProofCsv(
  rows: PuPrimeProofRow[],
  balance: number,
  leverage: number
): string {
  const header = [
    'APM_Symbol',
    'PU_Prime_Symbol',
    'Available',
    'Spec_Source',
    'Quote_Status',
    'Reference_Price',
    'Contract_Size',
    'Volume_Min',
    'Volume_Max',
    'Volume_Step',
    `Margin_0_01_Lot_1_${leverage}`,
    `Margin_1_Lot_1_${leverage}`,
    'Pip_Value_1_Lot',
    'Pip_Value_0_01_Lot',
    'Max_Openable_Lots',
    'Account_Balance',
    'Currency',
  ];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.appSymbol,
        r.brokerSymbol,
        r.availableOnBroker ? 'YES' : 'NO',
        r.specSource,
        r.quoteStatus,
        r.referencePriceUsed,
        r.contractSize,
        r.volumeMin,
        r.volumeMax,
        r.volumeStep,
        r.marginFor001Lot,
        r.marginFor1Lot,
        r.pipValuePer1Lot,
        r.pipValuePer001Lot,
        r.maxOpenableLots,
        balance.toFixed(2),
        r.accountCurrency,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function buildPuPrimeJournalCsv(journal: PuPrimeJournalTrade[]): string {
  const header = [
    'Trade_ID',
    'APM_Symbol',
    'PU_Prime_Symbol',
    'Direction',
    'Status',
    'Bid_In',
    'Ask_In',
    'Entry_Price',
    'Bid_Out',
    'Ask_Out',
    'Exit_Price',
    'Spread_In_Pt',
    'Spread_Out_Pt',
    'Requested_Lots',
    'Final_Lots',
    'Contract_Size',
    'Tick_Size',
    'Tick_Value',
    'Margin_Required',
    'Leverage',
    'Balance_Before',
    'Balance_After',
    'PnL',
    'Currency',
    'Signal_Timestamp_UTC',
    'Tick_Timestamp_UTC',
    'Opened_At_UTC',
    'Closed_At_UTC',
  ];
  const lines = [header.join(',')];
  for (const t of journal) {
    lines.push(
      [
        t.id,
        t.appSymbol,
        t.brokerSymbol,
        t.direction,
        t.status,
        t.bidIn,
        t.askIn,
        t.entryPrice,
        t.bidOut,
        t.askOut,
        t.exitPrice,
        t.spreadInPoints,
        t.spreadOutPoints,
        t.requestedLots,
        t.finalLots,
        t.contractSize,
        t.tickSize,
        t.tickValue,
        t.marginRequired,
        t.leverageUsed,
        t.balanceBefore,
        t.balanceAfter,
        t.pnlAccountCurrency,
        t.accountCurrency,
        t.signalTimestampIso,
        t.tickTimestampIso,
        t.openedAtIso,
        t.closedAtIso,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}
