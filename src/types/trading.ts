export type MarketCategory =
  | 'Tutti'
  | 'Forex'
  | 'Metalli'
  | 'Materie Prime'
  | 'Crypto'
  | 'Azioni';

export type AssetClass = Exclude<MarketCategory, 'Tutti'>;

export type Timeframe = '5m' | '15m' | '30m' | '1H' | '4H' | 'Daily' | '1W';

export type TechnicalStructure =
  | 'Breakout con volume'
  | 'Pullback su EMA/Supporto'
  | 'Test livello chiave'
  | 'Rottura struttura';

export type ScenarioBias = 'Rialzista' | 'Ribassista' | 'Neutrale';

export type AppLanguage = 'it' | 'en' | 'es';

export type TrackableSection =
  | 'dashboard'
  | 'analisi'
  | 'calcolatore'
  | 'strategia'
  | 'journal'
  | 'social'
  | 'academy'
  | 'broker'
  | 'account'
  | 'legale'
  | 'impostazioni'
  | 'waitlist'
  | 'bot_preview'
  | 'referral'
  | 'premium';

export type AppSection = TrackableSection | 'owner' | 'bot';

export type TrackingEventType =
  | 'visit'
  | 'section_view'
  | 'registration_view'
  | 'registration_started'
  | 'registration_abandoned'
  | 'user_registered'
  | 'user_login'
  | 'partner_click'
  | 'strategy_saved';

export type TrafficSourceChannel =
  | 'direct'
  | 'instagram'
  | 'tiktok'
  | 'telegram'
  | 'youtube'
  | 'x'
  | 'facebook'
  | 'whatsapp'
  | 'google'
  | 'bing'
  | 'referral_link'
  | 'other';

export interface TrackingEventRecord {
  id: string;
  eventType: TrackingEventType;
  visitorId: string;
  sessionId: string;
  userId: string;
  section: TrackableSection;
  detail: string;
  language: AppLanguage;
  deviceType: 'desktop' | 'mobile';
  referrerHost: string;
  countryCode?: string;
  countryName?: string;
  city?: string;
  region?: string;
  sourceChannel?: TrafficSourceChannel;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  refCode?: string;
  landingPath?: string;
  os?: string;
  browser?: string;
  timezone?: string;
  isReturning?: boolean;
  createdAtIso: string;
}

export interface OwnerUserRecord {
  uid: string;
  displayName: string;
  email: string;
  experienceLevel: ExperienceLevel;
  preferredMarket: AssetClass;
  acceptedEducationalTerms: boolean;
  strategiesCount: number;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface OwnerAnalyticsSummary {
  totalVisits: number;
  uniqueVisitors: number;
  totalRegisteredUsers: number;
  totalPartnerClicks: number;
  totalStrategiesSaved: number;
  languageCounts: Record<AppLanguage, number>;
  deviceCounts: { desktop: number; mobile: number };
  sectionCounts: Record<TrackableSection, number>;
  partnerClickBreakdown: Array<{ name: string; count: number }>;
}

export type ExperienceLevel = 'Principiante' | 'Intermedio' | 'Avanzato';

export interface UserProfileData {
  uid: string;
  displayName: string;
  experienceLevel: ExperienceLevel;
  preferredMarket: AssetClass;
  acceptedEducationalTerms: boolean;
  email?: string;
  photoUrl?: string;
  bio?: string;
}

export interface CandleBar {
  timeLabel: string;
  timestampSec?: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TechnicalCondition {
  id: string;
  label: string;
  met: boolean;
  detail: string;
}

export interface SessionInfo {
  name: 'Londra' | 'New York' | 'Asia';
  hoursCet: string;
  active: boolean;
  volatilityNote: string;
}

export interface MarketAsset {
  symbol: string;
  tvSymbol: string;
  name: string;
  category: AssetClass;
  price: number;
  decimals: number;
  changePct24h: number;
  timeframe: Timeframe;
  structure: TechnicalStructure;
  bias: ScenarioBias;
  observationZone: string;
  invalidationLevel: number;
  targetZone: number;
  theoreticalRR: number;
  staticSupport: number[];
  staticResistance: number[];
  dynamicEma20: number;
  dynamicEma50: number;
  rsi14: number;
  trendStrength: number; // 0-100
  volumeRatio: number; // relative to 20-period average
  unitType: 'Lotti Forex' | 'Contratti / Once' | 'Barili / Contratti' | 'Unità / Coin' | 'Azioni / CFD';
  contractSize: number;
  sessions: SessionInfo[];
  conditions: TechnicalCondition[];
  educationalNote: string;
  bars?: CandleBar[];
  quoteCurrency?: string;
  quoteSource?: string;
  quoteUpdatedAtIso?: string;
  isLiveFeedValid?: boolean;
  feedStatus?: 'OK' | 'DISABLED' | 'STALE' | 'ANOMALY' | 'UNAVAILABLE';
  feedRejectionReason?: string;
}

export interface PartnerBroker {
  id: string;
  categoryTitle: string;
  name: string;
  minDepositLabel: string;
  platforms: string;
  regulationNote: string;
  highlights: string[];
  partnerUrl: string;
  ctaLabel: string;
}

export interface SavedStrategy {
  id: string;
  name: string;
  market: AssetClass;
  timeframe: Timeframe;
  entryRule: string;
  confirmationFilter: string;
  invalidationRule: string;
  targetRule: string;
  riskPerTradePct: number;
  maxDailyTrades: number;
  psychologyNote: string;
  createdAt: string;
}

export interface AcademyModule {
  id: string;
  title: string;
  category: string;
  duration: string;
  summary: string;
  diagramType:
    | 'oro-forex'
    | 'piccoli-capitali'
    | 'falsi-breakout'
    | 'piano-disciplinato'
    | 'ict-fvg'
    | 'sessioni-timing'
    | 'multi-timeframe';
  keyPoints: string[];
  practicalExample: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  description: string;
}

export type AccountMode = 'DEMO' | 'LIVE';

export interface TradingAccount {
  id: string;
  name: string;
  broker: string;
  mode: AccountMode;
  startingBalanceEur: number;
  monthlyTargetPct: number;
  maxDailyDrawdownPct: number;
  maxTotalDrawdownPct: number;
  currency?: 'EUR' | 'USD';
  notes?: string;
  createdAtIso: string;
}

export interface JournalEntry {
  id: string;
  symbol: string;
  market: AssetClass;
  timeframe: Timeframe;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  sizeUnits: number;
  pips: number;
  pnlEur: number;
  rrAchieved: number;
  outcome: 'Profitto' | 'Perdita' | 'In corso';
  emotion: 'Disciplinato' | 'Paziente' | 'Ansioso' | 'FOMO' | 'Avventato';
  notes: string;
  dateIso: string;
  accountId?: string;
  accountMode?: AccountMode;
}

export interface JournalDraftPreset {
  symbol: string;
  market: AssetClass;
  timeframe: Timeframe;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  exitPrice: number;
  notes?: string;
  dateIso?: string;
  accountId?: string;
  accountMode?: AccountMode;
}

export type OwnerBotTradeStatus = 'OPEN' | 'TP_HIT' | 'SL_HIT' | 'CLOSED_MANUAL';

export type MarketRegime =
  | 'STRONG_TREND'
  | 'BREAKOUT_MOMENTUM'
  | 'MEAN_REVERSION'
  | 'CHOPPY_RANGE';

export interface MarketRegimeAssessment {
  regime: MarketRegime;
  direction: 'Rialzista' | 'Ribassista';
  optimalStrategy: string;
  recommendedRR: number;
  riskMultiplier: number;
  stopMultiplier: number;
  confidencePct: number;
}

export type BotTradingStyle = 'SCALP' | 'SCALP_AGGRESSIVE' | 'SWING' | 'DAY' | 'MULTI_VOLUME';

export interface OwnerBotConfig {
  customRulesEnabled: boolean;
  tradingStyle: BotTradingStyle;
  initialCapitalEur: number;
  riskPerTradePct: number;
  maxOpenPositions: number;
  minConfluence: number;
  minRR: number;
  dailyDrawdownLimitPct: number;
  marketFilter: MarketCategory;
  timeframeFilter: Timeframe | 'Tutti';
  targetSymbol?: string;
  selectedSymbols?: string[];
  scalpAggressiveness?: 'BALANCED' | 'AGGRESSIVE' | 'ULTRA';
  reopenCooldownSec?: number;
}

export interface OwnerBotTrade {
  id: string;
  symbol: string;
  name: string;
  market: AssetClass;
  timeframe: Timeframe;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  lots: number;
  riskEur: number;
  plannedRR: number;
  pips: number;
  pnlEur: number;
  status: OwnerBotTradeStatus;
  confluenceScore: number;
  rationale: string;
  tradingStyle?: BotTradingStyle;
  openedAtIso: string;
  closedAtIso: string;
}

export interface OwnerBotEquityPoint {
  index: number;
  equityEur: number;
  label: string;
  timestampIso: string;
}

export interface OwnerBotDecisionLog {
  id: string;
  timestampIso: string;
  action: 'OPEN' | 'CLOSE_TP' | 'CLOSE_SL' | 'CLOSE_MANUAL' | 'HOLD' | 'PAUSED_DD';
  symbol: string;
  message: string;
}

export interface OwnerBotState {
  active: boolean;
  config: OwnerBotConfig;
  cashBalanceEur: number;
  peakEquityEur: number;
  dailyStartEquityEur: number;
  dailyAnchorDate: string;
  drawdownHalted: boolean;
  totalScans: number;
  lastScanAtIso: string;
  trades: OwnerBotTrade[];
  equityCurve: OwnerBotEquityPoint[];
  decisionLog: OwnerBotDecisionLog[];
}

export type WaitlistStatus = 'in_attesa' | 'invitato' | 'attivo';

export interface WaitlistSubscriberRecord {
  id: string;
  name: string;
  email: string;
  preferredMarket: MarketCategory;
  interestedCategories?: AssetClass[];
  experienceLevel: ExperienceLevel;
  queueNumber: number;
  referralCode: string;
  referredByCode?: string;
  status: WaitlistStatus;
  notes?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ReferralEventRecord {
  id: string;
  referrerCode: string;
  inviteeLabel: string;
  channel: 'waitlist' | 'account';
  createdAtIso: string;
}

export type UnlockableSection =
  | 'analisi'
  | 'calcolatore'
  | 'strategia'
  | 'journal'
  | 'social'
  | 'academy'
  | 'broker';

export interface AppLaunchConfig {
  id: 'launch';
  fullLaunch: boolean;
  unlockedSections: UnlockableSection[];
  unlockedMarkets: AssetClass[];
  updatedBy: string;
  updatedAtIso: string;
}

export type SocialScoreTier =
  | 'Novizio Demo'
  | 'Disciplinato'
  | 'Stratega'
  | 'Master Analista';

export interface SocialScoreBreakdown {
  tradingScore: number; // 0..1000
  tier: SocialScoreTier;
  winRatePct: number;
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  netPnlEur: number;
  roiPct: number;
  avgRR: number;
  profitFactor: number;
  disciplinePct: number;
  winRateScore: number; // 0..250
  expectancyScore: number; // 0..250
  disciplineScore: number; // 0..250
  roiAndConsistencyScore: number; // 0..250
}

export interface SocialTraderProfile {
  uid: string;
  displayName: string;
  experienceLevel: ExperienceLevel;
  preferredMarket: AssetClass;
  bio: string;
  photoUrl: string;
  demoCapitalEur: number;
  tradingScore: number;
  scoreTier: SocialScoreTier;
  winRatePct: number;
  totalTrades: number;
  closedTrades: number;
  netPnlEur: number;
  roiPct: number;
  avgRR: number;
  disciplinePct: number;
  isPublic: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface SocialTradePost {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhotoUrl?: string;
  authorScore: number;
  authorTier: SocialScoreTier;
  sourceEntryId: string;
  symbol: string;
  market: AssetClass;
  timeframe: Timeframe;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  sizeUnits: number;
  pips: number;
  pnlEur: number;
  rrAchieved: number;
  outcome: 'Profitto' | 'Perdita' | 'In corso';
  emotion: 'Disciplinato' | 'Paziente' | 'Ansioso' | 'FOMO' | 'Avventato';
  rationale: string;
  tradeDateIso: string;
  visibility: 'public' | 'private';
  createdAtIso: string;
  updatedAtIso: string;
}

export interface SocialFollow {
  id: string;
  followerUid: string;
  targetUid: string;
  isActive: boolean;
  createdAtIso: string;
}

export type CommunityPostTopic = 'Analisi' | 'Idea Demo' | 'Psicologia' | 'Domanda';

export interface SocialCommunityPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhotoUrl: string;
  authorScore: number;
  authorTier: SocialScoreTier;
  topic: CommunityPostTopic;
  symbolTag: string;
  content: string;
  visibility: 'public';
  createdAtIso: string;
  updatedAtIso: string;
}

export interface SocialPostComment {
  id: string;
  parentType: 'trade' | 'community';
  parentId: string;
  authorUid: string;
  authorName: string;
  authorPhotoUrl: string;
  authorScore: number;
  text: string;
  visibility: 'public';
  createdAtIso: string;
}

export interface SocialChatThread {
  id: string;
  participants: [string, string];
  participantAUid: string;
  participantBUid: string;
  participantAName: string;
  participantBName: string;
  participantAPhoto: string;
  participantBPhoto: string;
  lastMessageText: string;
  lastSenderUid: string;
  lastMessageAtIso: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface SocialChatMessage {
  id: string;
  chatId: string;
  participants: [string, string];
  senderUid: string;
  senderName: string;
  text: string;
  createdAtIso: string;
}

export type Mt5TransportMode = 'ea_bridge' | 'metaapi' | 'capital_demo';

export type Mt5CommandAction = 'OPEN' | 'MODIFY' | 'CLOSE' | 'CLOSE_ALL';

export type Mt5CommandStatus = 'PENDING' | 'DISPATCHED' | 'EXECUTED' | 'FAILED' | 'EXPIRED';

export type Mt5ExecutionMode = 'demo' | 'live';

export interface Mt5BridgeConfig {
  enabled: boolean;
  mode: Mt5TransportMode;
  lotMultiplier: number;
  minBrokerLots: number;
  symbolSuffix: string;
  symbolAliases: Record<string, string>;
  executionMode?: Mt5ExecutionMode;
  liveSafetyConfirmed?: boolean;
  maxRiskPerTradePct?: number;
  maxDailyLossPct?: number;
  killSwitchActive?: boolean;
}

export interface Mt5OpenPosition {
  ticket: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  currentPrice: number;
  sl: number;
  tp: number;
  profit: number;
  comment: string;
}

export interface Mt5AccountTelemetry {
  loginMasked: string;
  server: string;
  company: string;
  currency: string;
  balance: number;
  equity: number;
  margin: number;
  freeMargin: number;
  leverage: number;
  profit: number;
  tradeAllowed: boolean;
  isDemoAccount: boolean;
  openPositions: Mt5OpenPosition[];
  lastHeartbeatIso: string;
  reconnectCount?: number;
  lastReconnectIso?: string;
}

export interface Mt5CommandItem {
  id: string;
  action: Mt5CommandAction;
  tradeRefId: string;
  idempotencyKey?: string;
  commentTag: string;
  appSymbol: string;
  mt5Symbol: string;
  direction: 'BUY' | 'SELL';
  lots: number;
  stopLoss: number;
  takeProfit: number;
  referenceEntryPrice?: number;
  status: Mt5CommandStatus;
  ticket: string;
  executedPrice: number;
  errorMessage: string;
  createdAtIso: string;
  expiresAtIso?: string;
  updatedAtIso: string;
}

export type Mt5SymbolTradeMode = 'DISABLED' | 'LONGONLY' | 'SHORTONLY' | 'CLOSEONLY' | 'FULL';

export type Mt5QuoteHealthStatus = 'LIVE' | 'STALE' | 'OFFLINE' | 'MARKET_CLOSED';

export interface Mt5BrokerSymbolInfo {
  name: string;
  description: string;
  selected: boolean;
  tradeMode: Mt5SymbolTradeMode;
  digits: number;
  point: number;
  tickSize: number;
  tickValue: number;
  contractSize: number;
  volumeMin: number;
  volumeMax: number;
  volumeStep: number;
  spread: number;
  bid: number;
  ask: number;
  stopsLevel: number;
  marketOpen: boolean;
  lastTickIso: string;
  marginInitial?: number;
  marginMaintenance?: number;
  swapLong?: number;
  swapShort?: number;
  currencyBase?: string;
  currencyProfit?: string;
  sessionSummary?: string;
}

export interface Mt5SymbolsSnapshot {
  server: string;
  loginMasked: string;
  timestampIso: string;
  symbolsCount: number;
  symbols: Mt5BrokerSymbolInfo[];
  isStale: boolean;
  ageMs: number;
}

export type Mt5SiteSymbolStatus =
  | 'VERIFIED_TRADABLE'
  | 'MARKET_WATCH_DISABLED'
  | 'TRADE_MODE_DISABLED'
  | 'MARKET_CLOSED'
  | 'NOT_FOUND_ON_BROKER'
  | 'UNVERIFIED_OFFLINE';

export interface Mt5SiteSymbolMapping {
  appSymbol: string;
  brokerSymbol: string;
  status: Mt5SiteSymbolStatus;
  statusLabel: string;
  quoteStatus?: Mt5QuoteHealthStatus;
  tickAgeMs?: number | null;
  presentOnBroker: boolean;
  inMarketWatch: boolean;
  isTradable: boolean;
  marketOpen: boolean;
  tradeMode?: Mt5SymbolTradeMode;
  spread: number;
  digits: number;
  point?: number;
  contractSize?: number;
  tickSize?: number;
  tickValue?: number;
  volumeMin: number;
  volumeMax: number;
  volumeStep: number;
  stopsLevel: number;
  marginInitial?: number;
  swapLong?: number;
  swapShort?: number;
  currencyBase?: string;
  currencyProfit?: string;
  sessionSummary?: string;
  bid: number;
  ask: number;
  lastTickIso?: string;
  reason?: string;
}

export interface Mt5BridgeStatus {
  config: Mt5BridgeConfig;
  connected: boolean;
  tokenConfigured: boolean;
  tokenSource: 'env' | 'generated' | 'none';
  maskedTokenPreview?: string;
  tokenUpdatedAtMs?: number;
  tokenExpiresAtIso?: string;
  tokenRevoked?: boolean;
  envSecretPresent?: boolean;
  cloudSaved?: boolean;
  cloudError?: string;
  executionMode?: Mt5ExecutionMode;
  liveSafetyConfirmed?: boolean;
  killSwitchActive?: boolean;
  heartbeatAgeMs?: number;
  reconnectCount?: number;
  lastReconnectIso?: string;
  metaapiConfigured: boolean;
  metaapiAccountIdConfigured?: boolean;
  metaapiAccountIdPreview?: string;
  metaapiRegion?: string;
  metaapiState?: string;
  metaapiConnectionStatus?: string;
  capitalConfigured: boolean;
  account: Mt5AccountTelemetry | null;
  pendingCount: number;
  dispatchedCount?: number;
  expiredCount?: number;
  recentCommands: Mt5CommandItem[];
  lastError: string;
  lastRejectedDetails?: {
    receivedPreview: string;
    receivedLength: number;
    activePreview: string;
    timestampIso: string;
  };
  lastIncomingCandidateTokenMasked?: string;
  hasIncomingTokenToAdopt?: boolean;
  symbolsSnapshot?: Mt5SymbolsSnapshot;
  siteSymbolMappings?: Mt5SiteSymbolMapping[];
}

// =========================================================================
// 12-AGENT MULTI-BOT SQUAD, DEBATE ENGINE & GOVERNANCE TYPES
// =========================================================================

export type SquadScope = 'global' | 'gold';

export type SquadAgentRole =
  | 'SCANNER'
  | 'TECHNICAL'
  | 'MACRO_NEWS'
  | 'RISK'
  | 'EXECUTION'
  | 'JOURNAL'
  | 'REGIME_VOL'
  | 'CORRELATION'
  | 'EXECUTION_QUALITY'
  | 'BACKTEST_OPT'
  | 'SENTIMENT'
  | 'SECURITY_GUARDIAN';

export type SquadStance = 'FAVOREVOLE' | 'CONTRARIO' | 'NEUTRO';

export type CoordinatorAction = 'OPERARE' | 'NON_OPERARE' | 'SIZE_RIDOTTA';

export interface SquadAgentVote {
  agentId: SquadAgentRole;
  agentName: string;
  roleTitle: string;
  stance: SquadStance;
  directionBias: 'Rialzista' | 'Ribassista' | 'Neutrale';
  hasVetoPower: boolean;
  vetoTriggered: boolean;
  confidencePct: number;
  rationale: string;
  risksSeen: string;
  enabled: boolean;
  historicalAccuracyPct: number;
  votesEvaluated: number;
}

export interface CoordinatorDecision {
  id: string;
  timestampIso: string;
  scope: SquadScope;
  symbol: string;
  action: CoordinatorAction;
  direction: 'Rialzista' | 'Ribassista';
  agreeingCount: number;
  contraryCount: number;
  neutralCount: number;
  requiredConsensus: number;
  vetoedBy: SquadAgentRole[];
  confidencePct: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  plannedRR: number;
  lots: number;
  riskEur: number;
  spreadBps: number;
  sessionLabel: string;
  newsLockoutReason: string;
  staleFeedBlocked: boolean;
  offlineBotBlocked: boolean;
  duplicateOrOppositeBlocked: boolean;
  mt5UntradableBlocked?: boolean;
  agents: SquadAgentVote[];
  summaryRationale: string;
  blockReason: string;
}

export interface DebateJournalEntry {
  id: string;
  decisionId: string;
  timestampIso: string;
  scope: SquadScope;
  symbol: string;
  action: CoordinatorAction;
  direction: 'Rialzista' | 'Ribassista';
  agreeingCount: number;
  contraryCount: number;
  confidencePct: number;
  summaryRationale: string;
  blockReason: string;
  agentStances: Partial<Record<SquadAgentRole, SquadStance>>;
  tradeId?: string;
  outcomePnlEur?: number;
  agentCorrectMap?: Partial<Record<SquadAgentRole, boolean>>;
  reviewedAtIso?: string;
}

export type ParamProposalStatus =
  | 'PROPOSED'
  | 'BACKTESTED'
  | 'SHADOW_DEMO'
  | 'OWNER_APPROVED'
  | 'REJECTED';

export interface BotParamProposal {
  id: string;
  scope: SquadScope;
  createdAtIso: string;
  title: string;
  targetParam: string;
  currentValue: string;
  proposedValue: string;
  evidenceSummary: string;
  backtestWinRateBefore: number;
  backtestWinRateAfter: number;
  walkForwardScoreBefore: number;
  walkForwardScoreAfter: number;
  drawdownBeforePct: number;
  drawdownAfterPct: number;
  status: ParamProposalStatus;
  approvedByOwnerAtIso?: string;
}

export interface WeeklySquadReport {
  periodLabel: string;
  generatedAtIso: string;
  totalDecisions: number;
  executedTrades: number;
  totalTrades?: number;
  winRatePct: number;
  profitFactor: number;
  maxDrawdownPct: number;
  netPnlEur: number;
  topErrors: string[];
  recurringErrors?: string[];
  bestAgentId: SquadAgentRole;
  worstAgentId: SquadAgentRole;
  bestAgentRole?: SquadAgentRole;
  worstAgentRole?: SquadAgentRole;
}

export interface GoldDiagnosticRow {
  dimension: string;
  multiMarketBot: string;
  oldGoldBot: string;
  causeOfLoss: string;
  alignedFix: string;
}

export interface SafetyGovernanceConfig {
  executionMode: Mt5ExecutionMode;
  mode?: Mt5ExecutionMode;
  liveSafetyConfirmed: boolean;
  manualApprovalRequired: boolean;
  killSwitchActive: boolean;
  maxRiskPerTradePct: number;
  maxDailyLossPct: number;
  maxPortfolioExposurePct: number;
  lastUpdatedIso: string;
}

export interface DelegatedViewerRecord {
  id: string;
  email: string;
  label: string;
  active: boolean;
  addedBy: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export type BotVerificationVerdict =
  | 'AUTO_VERIFIED'
  | 'NEEDS_REVIEW'
  | 'REJECTED';

export type BotAccessStatus =
  | 'pending_review'
  | 'verified'
  | 'rejected';

export interface BotVerificationChecks {
  brokerDetected: boolean;
  accountOpened: boolean;
  depositConfirmed: boolean;
  detectedAmount: number;
  detectedCurrency: string;
  detectedAccountRef: string;
  isLikelyFakeOrUnrelated: boolean;
}

export interface BotScreenshotVerificationResponse {
  verdict: BotVerificationVerdict;
  status: BotAccessStatus;
  confidencePct: number;
  summaryIt: string;
  checks: BotVerificationChecks;
  verifiedAtIso: string;
  proofToken?: string;
}

export interface BotAccessRequestRecord {
  uid: string;
  displayName: string;
  email: string;
  brokerName: string;
  affiliateCode: string;
  brokerAccountId: string;
  declaredDepositEur: number;
  screenshotThumb?: string;
  botVerdict: BotVerificationVerdict;
  botConfidencePct: number;
  botSummary: string;
  botChecks: BotVerificationChecks;
  status: BotAccessStatus;
  reviewedBy: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export type PresenceSection =
  | TrackableSection
  | 'bot'
  | 'owner';

export interface ActivePresenceRecord {
  sessionId: string;
  visitorId: string;
  userId: string;
  displayName: string;
  isAuthenticated: boolean;
  section: PresenceSection;
  deviceType: 'desktop' | 'mobile';
  language: AppLanguage;
  countryCode: string;
  countryName: string;
  city?: string;
  region?: string;
  sourceChannel?: TrafficSourceChannel;
  referrerHost?: string;
  utmCampaign?: string;
  refCode?: string;
  os?: string;
  browser?: string;
  timezone?: string;
  startedAtMs: number;
  lastSeenAtMs: number;
}


