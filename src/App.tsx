import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  Calculator,
  CalendarDays,
  Compass,
  Film,
  Folder,
  Gift,
  LayoutDashboard,
  Lock,
  MessageSquarePlus,
  MoreVertical,
  Rocket,
  Scale,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  Star,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { ApmCrownLogo } from './components/ApmCrownLogo';
import { EducationalGateModal } from './components/EducationalGateModal';
import { MarketSearchModal } from './components/MarketSearchModal';
import { MarketSessionClock } from './components/MarketSessionClock';
import {
  MultiAccountDashboard,
  type DashboardAccountModeFilter,
} from './components/MultiAccountDashboard';
import { OnboardingTour } from './components/OnboardingTour';
import type { OwnerTab } from './components/OwnerAnalyticsPanel';
import type { BotHubTab } from './components/OwnerBotsHubPanel';
import { PreLaunchAccessGate } from './components/PreLaunchAccessGate';
import { ReferralInviteCard } from './components/ReferralInviteCard';
import { DashboardCrownCard } from './components/DashboardCrownCard';
import { NotificationsBell } from './components/NotificationsBell';
import {
  InstagramBrandIcon,
  TelegramBrandIcon,
  TikTokBrandIcon,
  XBrandIcon,
  YouTubeBrandIcon,
} from './components/SocialBrandIcons';
import { FeedbackBoxModal } from './components/FeedbackBoxModal';
import { PublicReviewsSection } from './components/PublicReviewsSection';
import { TelegramSignalRoomModal } from './components/TelegramSignalRoomModal';
import { MIDAS_LOGO_URL, MidasSignalRoomBanner } from './components/MidasSignalRoomBanner';
import { TraderAvatar } from './components/TraderAvatar';
import {
  AuthenticatedJourneyHub,
  ContextualJourneyBar,
} from './components/GuidedJourneyHub';
import { PublicPreLaunchHome } from './components/PublicPreLaunchHome';
import { AuthenticatedDashboardOverview } from './components/AuthenticatedDashboardOverview';
import { ChristmasGiftModal } from './components/ChristmasGiftModal';
import {
  CHRISTMAS_PENDING_CLAIM_KEY,
  isChristmasPromoActive,
} from './utils/christmasPromo';
import { GuestGoalStarterCard } from './components/GuestGoalStarterCard';
import { InteractiveRetentionLab } from './components/InteractiveRetentionLab';
import { SmartSignupDock } from './components/SmartSignupDock';
import {
  loadGuestIncentiveState,
  recordGuestMilestone,
  recordGuestSectionVisit,
  saveGuestIncentiveState,
  selectGuestGoal,
  shouldShowSmartSignupDock,
  snoozeGuestDock,
  type GuestGoalId,
  type GuestIncentiveState,
  type GuestMilestoneId,
} from './utils/signupIncentive';
import {
  isLegacySafetradeValue,
  loadSocialLinks,
  OFFICIAL_SOCIAL_HANDLE,
  OFFICIAL_SOCIAL_PROFILES,
  resetSocialLinks,
  saveSocialLinks,
  type SocialLinksConfig,
} from './utils/socialLinks';

const AcademySection = lazy(() =>
  import('./components/AcademySection').then((m) => ({ default: m.AcademySection }))
);
const AccountSection = lazy(() =>
  import('./components/AccountSection').then((m) => ({ default: m.AccountSection }))
);
const BrokerHub = lazy(() =>
  import('./components/BrokerHub').then((m) => ({ default: m.BrokerHub }))
);
const CalculatorSimulator = lazy(() =>
  import('./components/CalculatorSimulator').then((m) => ({ default: m.CalculatorSimulator }))
);
const ConfluenceAnalyzer = lazy(() =>
  import('./components/ConfluenceAnalyzer').then((m) => ({ default: m.ConfluenceAnalyzer }))
);
const InteractiveChartPanel = lazy(() =>
  import('./components/InteractiveChartPanel').then((m) => ({ default: m.InteractiveChartPanel }))
);
const LegalSection = lazy(() =>
  import('./components/LegalSection').then((m) => ({ default: m.LegalSection }))
);
const OwnerAnalyticsPanel = lazy(() =>
  import('./components/OwnerAnalyticsPanel').then((m) => ({ default: m.OwnerAnalyticsPanel }))
);
const OwnerBotsHubPanel = lazy(() =>
  import('./components/OwnerBotsHubPanel').then((m) => ({ default: m.OwnerBotsHubPanel }))
);
const PublicBotPreviewPanel = lazy(() =>
  import('./components/PublicBotPreviewPanel').then((m) => ({ default: m.PublicBotPreviewPanel }))
);
const PartnerAdminPanel = lazy(() =>
  import('./components/PartnerAdminPanel').then((m) => ({ default: m.PartnerAdminPanel }))
);
const SocialDemoHub = lazy(() =>
  import('./components/SocialDemoHub').then((m) => ({ default: m.SocialDemoHub }))
);
const StrategyBuilder = lazy(() =>
  import('./components/StrategyBuilder').then((m) => ({ default: m.StrategyBuilder }))
);
const TechnicalScanner = lazy(() =>
  import('./components/TechnicalScanner').then((m) => ({ default: m.TechnicalScanner }))
);
const TradingJournal = lazy(() =>
  import('./components/TradingJournal').then((m) => ({ default: m.TradingJournal }))
);
const WaitlistSection = lazy(() =>
  import('./components/WaitlistSection').then((m) => ({ default: m.WaitlistSection }))
);
const ReferralDashboardSection = lazy(() =>
  import('./components/ReferralDashboardSection').then((m) => ({
    default: m.ReferralDashboardSection,
  }))
);
const PremiumRewardsSection = lazy(() =>
  import('./components/PremiumRewardsSection').then((m) => ({
    default: m.PremiumRewardsSection,
  }))
);
import {
  loadCachedLaunchConfig,
  saveLaunchConfig,
  subscribeLaunchConfig,
  type SaveLaunchConfigInput,
} from './services/launchConfigService';
import {
  savePublicSiteConfig,
  subscribePublicSiteConfig,
} from './services/publicSiteConfigService';
import {
  fetchMyWaitlistPass,
  getLocalWaitlistTicket,
} from './services/waitlistService';
import { checkCurrentUserIsDelegatedViewer } from './services/delegatedAccessService';
import {
  buildUserReferralCode,
  captureIncomingReferralFromSearch,
  getCapturedReferralCode,
  resolveActiveReferralCode,
} from './utils/referral';
import {
  awardMilestoneCredits,
  claimReferralSignupAndCredits,
  ensureUserReferralPref,
  fetchMyReferrals,
  recordReferralConversion,
} from './services/referralService';
import {
  fetchAcademyProgressRemote,
  fetchJourneyProgressRemote,
  persistJourneyProgressRemote,
  subscribeAcademyProgressRemote,
  subscribeJourneyProgressRemote,
} from './services/userWorkspacePrefsService';
import { subscribeDataSync, SYNC_KEYS } from './utils/dataSyncBus';
import {
  addJourneyStep,
  evaluateUserJourney,
  loadLocalJourneyRecord,
  mergeJourneyRecords,
  saveLocalJourneyRecord,
  type JourneyProgressRecord,
  type JourneyStepId,
} from './utils/userJourney';
import {
  canAccessMarket,
  canAccessSection,
  filterAssetsByLaunchAccess,
} from './utils/accessControl';
import { useOwnerAutoBot } from './hooks/useOwnerAutoBot';
import { useGoldCommitteeBot } from './hooks/useGoldCommitteeBot';
import { usePublicPreviewBot } from './hooks/usePublicPreviewBot';
import { PuPrimeAffiliateDisclosure } from './components/PuPrimeAffiliateDisclosure';
import { MARKET_ASSETS } from './data/marketData';
import type { LegalDocument } from './data/marketData';
import { auth, googleProvider } from './firebase';
import { localizeAsset } from './i18n/localizedData';
import {
  getTranslations,
  tMarket,
} from './i18n/translations';
import {
  logTrackingEvent,
  trackDwellHeartbeat,
  trackExitSection,
  trackInitialVisitOnce,
  trackLoginOnce,
  trackPreLaunchMilestone,
  trackReferralShared,
  trackRegistrationAbandoned,
  trackRegistrationStarted,
  trackRegistrationView,
  trackSectionViewOnce,
  trackSignupPromptSkipped,
} from './services/trackingService';
import {
  deleteCloudJournalEntry,
  deleteCloudStrategy,
  deleteCloudTradingAccount,
  fetchUserProfile,
  loadCloudChecklist,
  loadCloudJournalEntries,
  loadCloudStrategies,
  loadCloudTradingAccounts,
  registerUserProfile,
  saveCloudChecklist,
  saveCloudJournalEntry,
  saveCloudStrategy,
  saveCloudTradingAccount,
} from './services/userAccountService';
import {
  PRESENCE_HEARTBEAT_MS,
  sendPresenceHeartbeat,
} from './services/presenceService';
import type {
  AppLanguage,
  AppLaunchConfig,
  AppSection,
  AssetClass,
  ExperienceLevel,
  JournalDraftPreset,
  JournalEntry,
  MarketAsset,
  MarketCategory,
  PartnerBroker,
  SavedStrategy,
  TechnicalStructure,
  Timeframe,
  TradingAccount,
  UserProfileData,
  WaitlistSubscriberRecord,
} from './types/trading';
import { isOwnerAdmin } from './utils/admin';
import {
  markAssetFeedUnavailable,
  syncAssetWithLiveData,
  type LiveQuoteInput,
} from './utils/liveMarketSync';
import {
  DEFAULT_MAX_STALE_MS,
  PriceFeedSanityTracker,
  isAssetExplicitlyDisabled,
  updateLiveFxRateCache,
} from './utils/marketGuard';
import {
  isGateAccepted,
  isOnboardingTourCompleted,
  loadAcademyProgress,
  loadChecklistState,
  loadJournalEntries,
  loadLanguage,
  loadPartnerBrokers,
  loadSavedStrategies,
  loadTradingAccounts,
  resetPartnerBrokers,
  saveChecklistState,
  saveJournalEntries,
  saveLanguage,
  savePartnerBrokers,
  saveStrategies,
  saveTradingAccounts,
  setGateAccepted,
  setOnboardingTourCompleted,
} from './utils/storage';

const MARKET_CATEGORIES: MarketCategory[] = [
  'Tutti',
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
];

const MORE_MENU_CATEGORIES: Array<{
  id: string;
  labelIt: string;
  labelEn: string;
  labelEs: string;
  adminOnly?: boolean;
  items: Array<{
    id: AppSection;
    icon: typeof Activity;
    subtitleIt: string;
    subtitleEn: string;
    isOperatorSpecial?: boolean;
  }>;
}> = [
  {
    id: 'portfolio',
    labelIt: 'Conti & Performance',
    labelEn: 'Accounts & Performance',
    labelEs: 'Cuentas y Rendimiento',
    items: [
      {
        id: 'dashboard',
        icon: LayoutDashboard,
        subtitleIt: 'Switch Demo/Live, obiettivi mensili & drawdown',
        subtitleEn: 'Demo/Live switch, monthly targets & drawdown',
      },
      {
        id: 'journal',
        icon: CalendarDays,
        subtitleIt: 'Calendario P&L multi-conto & storico trade',
        subtitleEn: 'Multi-account P&L calendar & trade log',
      },
      {
        id: 'calcolatore',
        icon: Calculator,
        subtitleIt: 'Position size, rischio % e simulatore R:R',
        subtitleEn: 'Position size, risk % and R:R simulator',
      },
    ],
  },
  {
    id: 'analysis',
    labelIt: 'Strumenti di Analisi',
    labelEn: 'Analysis Tools',
    labelEs: 'Herramientas de Análisis',
    items: [
      {
        id: 'analisi',
        icon: Activity,
        subtitleIt: 'Grafici, scanner e confluenze (fonte dichiarata)',
        subtitleEn: 'Charts, scanner & confluences (declared source)',
      },
      {
        id: 'strategia',
        icon: Compass,
        subtitleIt: 'Costruisci e salva le tue schede operative',
        subtitleEn: 'Build and save your strategy playbooks',
      },
      {
        id: 'bot_preview',
        icon: Bot,
        subtitleIt: 'Anteprima bot demo indipendente con andamento live e Journal',
        subtitleEn: 'Independent live preview bot with performance & Bot Journal',
      },
    ],
  },
  {
    id: 'community',
    labelIt: 'Formazione & Community',
    labelEn: 'Education & Community',
    labelEs: 'Formación y Comunidad',
    items: [
      {
        id: 'academy',
        icon: BookOpen,
        subtitleIt: 'Percorso didattico, quiz e checklist pre-trade',
        subtitleEn: 'Lessons, quizzes and pre-trade checklist',
      },
      {
        id: 'social',
        icon: Trophy,
        subtitleIt: 'Confronto setup con la community demo',
        subtitleEn: 'Compare setups with the demo community',
      },
      {
        id: 'broker',
        icon: Building2,
        subtitleIt: 'Broker affiliato ufficiale PU Prime & sblocco Bot',
        subtitleEn: 'Official affiliate broker PU Prime & Bot unlock',
      },
      {
        id: 'waitlist',
        icon: Rocket,
        subtitleIt: 'Pass accesso anticipato & novità lancio',
        subtitleEn: 'Early access pass & launch updates',
      },
      {
        id: 'referral',
        icon: Share2,
        subtitleIt: 'Earn Crown Credits & invite friends free',
        subtitleEn: 'Earn Crown Credits & invite friends free',
      },
      {
        id: 'premium',
        icon: Award,
        subtitleIt: 'Unlock Silver, Gold & King educational rewards',
        subtitleEn: 'Unlock Silver, Gold & King educational rewards',
      },
    ],
  },
  {
    id: 'operator',
    labelIt: 'Area Operatore (Admin)',
    labelEn: 'Operator Area (Admin)',
    labelEs: 'Área Operador (Admin)',
    adminOnly: true,
    items: [
      {
        id: 'bot',
        icon: Bot,
        subtitleIt: 'Bot Squad, PU Prime Manuale, Telegram & MT5',
        subtitleEn: 'Bot Squad, PU Prime Manual, Telegram & MT5',
        isOperatorSpecial: true,
      },
      {
        id: 'owner',
        icon: BarChart3,
        subtitleIt: 'Utenti iscritti, traffico & controllo lancio',
        subtitleEn: 'Registered users, traffic & launch control',
      },
      {
        id: 'impostazioni',
        icon: Settings,
        subtitleIt: 'Gestione link partner e configurazioni',
        subtitleEn: 'Manage partner links and settings',
      },
    ],
  },
];

const MOBILE_BOTTOM_NAV: Array<{
  id: AppSection;
  icon: typeof Activity;
}> = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'academy', icon: BookOpen },
  { id: 'calcolatore', icon: Calculator },
  { id: 'bot_preview', icon: Bot },
];

const VALID_PUBLIC_SECTIONS = new Set<AppSection>([
  'dashboard',
  'analisi',
  'calcolatore',
  'strategia',
  'journal',
  'social',
  'waitlist',
  'bot_preview',
  'referral',
  'premium',
  'academy',
  'broker',
  'account',
  'legale',
]);

const VALID_LEGAL_DOCS = new Set<LegalDocument['id']>([
  'termini',
  'privacy',
  'rischi',
  'affiliazioni',
]);

function parseInitialDeepLink(): {
  section: AppSection;
  legalDoc: LegalDocument['id'];
} {
  if (typeof window === 'undefined') {
    return { section: 'dashboard', legalDoc: 'rischi' };
  }
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.toLowerCase().replace(/^\/+|\/+$/g, '');
  const hash = window.location.hash.toLowerCase().replace(/^#\/?/, '');

  const rawDoc = (params.get('doc') || '').toLowerCase();
  const legalDoc: LegalDocument['id'] = VALID_LEGAL_DOCS.has(
    rawDoc as LegalDocument['id']
  )
    ? (rawDoc as LegalDocument['id'])
    : 'rischi';

  const rawSec = (params.get('section') || '').toLowerCase();
  if (VALID_PUBLIC_SECTIONS.has(rawSec as AppSection)) {
    return { section: rawSec as AppSection, legalDoc };
  }

  const token = path || hash;
  if (token === 'academy' || token === 'accademia') {
    return { section: 'academy', legalDoc };
  }
  if (token === 'waitlist' || token === 'lista-attesa') {
    return { section: 'waitlist', legalDoc };
  }
  if (token === 'broker' || token === 'partner' || token === 'disclosure') {
    return { section: 'broker', legalDoc };
  }
  if (token === 'referral' || token === 'referrals' || token === 'invite' || token === 'invita') {
    return { section: 'referral', legalDoc };
  }
  if (token === 'premium' || token === 'rewards' || token === 'crown') {
    return { section: 'premium', legalDoc };
  }
  if (token === 'privacy' || token === 'legal/privacy' || token === 'legale/privacy') {
    return { section: 'legale', legalDoc: 'privacy' };
  }
  if (token === 'termini' || token === 'legal/termini' || token === 'terms') {
    return { section: 'legale', legalDoc: 'termini' };
  }
  if (token === 'rischi' || token === 'legal/rischi' || token === 'risks') {
    return { section: 'legale', legalDoc: 'rischi' };
  }
  if (token === 'affiliazioni' || token === 'legal/affiliazioni') {
    return { section: 'legale', legalDoc: 'affiliazioni' };
  }
  if (token === 'legale' || token === 'legal') {
    return { section: 'legale', legalDoc };
  }
  return { section: 'dashboard', legalDoc };
}

export default function App() {
  const initialRoute = useMemo(() => parseInitialDeepLink(), []);
  const [incomingReferralCode] = useState<string | null>(() =>
    typeof window !== 'undefined'
      ? captureIncomingReferralFromSearch(window.location.search) ??
        getCapturedReferralCode()
      : null
  );
  const [referralBannerDismissed, setReferralBannerDismissed] = useState(false);
  const [lang, setLangState] = useState<AppLanguage>(() => loadLanguage());
  const [gateAccepted, setGateAcceptedState] = useState<boolean>(() =>
    isGateAccepted()
  );
  const [activeSection, setActiveSection] = useState<AppSection>(
    initialRoute.section
  );
  const [activeMarket, setActiveMarket] = useState<MarketCategory>('Tutti');
  const [liveAssets, setLiveAssets] = useState<MarketAsset[]>(MARKET_ASSETS);
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    MARKET_ASSETS[0].symbol
  );

  const selectedAsset = useMemo(
    () =>
      liveAssets.find((a) => a.symbol === selectedSymbol) ?? liveAssets[0],
    [liveAssets, selectedSymbol]
  );

  const setSelectedAsset = (asset: MarketAsset) => {
    setSelectedSymbol(asset.symbol);
  };

  // Scanner filters
  const [timeframeFilter, setTimeframeFilter] = useState<Timeframe | 'Tutti'>(
    'Tutti'
  );
  const [structureFilter, setStructureFilter] = useState<
    TechnicalStructure | 'Tutte'
  >('Tutte');
  const [searchQuery, setSearchQuery] = useState('');

  // Persistent state
  const [strategies, setStrategies] = useState<SavedStrategy[]>(() =>
    loadSavedStrategies()
  );
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() =>
    loadJournalEntries()
  );
  const [tradingAccounts, setTradingAccounts] = useState<TradingAccount[]>(() =>
    loadTradingAccounts()
  );
  const [dashboardAccountMode, setDashboardAccountMode] =
    useState<DashboardAccountModeFilter>('ALL');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('ALL');
  const [partners, setPartners] = useState<PartnerBroker[]>(() =>
    loadPartnerBrokers()
  );
  const [quotesFeedStatus, setQuotesFeedStatus] = useState<{
    connected: boolean;
    sourceLabel: string;
    updatedAtIso: string | null;
  }>({
    connected: false,
    sourceLabel: 'Connessione a TradingView Real-Time...',
    updatedAtIso: null,
  });
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>(
    () => loadChecklistState()
  );

  // Auth & Cloud Sync state
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [isDelegatedViewer, setIsDelegatedViewer] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Legal sub-doc, owner tab & top-right 3-dots menu
  const [legalDoc, setLegalDoc] = useState<LegalDocument['id']>(
    initialRoute.legalDoc
  );
  const [ownerPanelTab, setOwnerPanelTab] = useState<OwnerTab>('overview');
  const [botHubInitialTab, setBotHubInitialTab] = useState<BotHubTab>('overview');
  const [academyInitialTab, setAcademyInitialTab] = useState<'percorso' | 'lezione' | 'quiz' | 'checklist'>('percorso');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [signalRoomOpen, setSignalRoomOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [christmasGiftOpen, setChristmasGiftOpen] = useState(false);
  const christmasActive = isChristmasPromoActive();
  const [feedbackInitialRating, setFeedbackInitialRating] = useState(5);
  const [footerInstagramNotice, setFooterInstagramNotice] = useState(false);
  const [socialLinks, setSocialLinks] = useState<SocialLinksConfig>(() => loadSocialLinks());
  const [guestIncentive, setGuestIncentive] = useState<GuestIncentiveState>(() =>
    loadGuestIncentiveState()
  );
  const [dockNowMs, setDockNowMs] = useState<number>(() => Date.now());
  const [journalDraftPreset, setJournalDraftPreset] =
    useState<JournalDraftPreset | null>(null);
  const [pendingShareEntry, setPendingShareEntry] =
    useState<JournalEntry | null>(null);
  const [prelaunchBannerDismissed, setPrelaunchBannerDismissed] =
    useState(false);
  const [launchConfig, setLaunchConfig] = useState<AppLaunchConfig>(() =>
    loadCachedLaunchConfig()
  );
  const [waitlistTicket, setWaitlistTicket] =
    useState<WaitlistSubscriberRecord | null>(() => getLocalWaitlistTicket());
  const [lockedMarketNotice, setLockedMarketNotice] = useState('');
  const [tourOpen, setTourOpen] = useState(false);
  const autoTourTriggeredRef = useRef(false);
  const [hasVisitedBotPreview, setHasVisitedBotPreview] = useState(
    () => initialRoute.section === 'bot_preview'
  );
  const [previewTelegramSync, setPreviewTelegramSync] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem('apm_preview_bot_telegram_sync_v1');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const handleTogglePreviewTelegramSync = (next: boolean) => {
    setPreviewTelegramSync(next);
    try {
      window.localStorage.setItem('apm_preview_bot_telegram_sync_v1', next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  };

  // Keep the 12-step spotlight tour manual (reopenable from footer) so guests are never blocked from registering on arrival
  useEffect(() => {
    if (!autoTourTriggeredRef.current && isOnboardingTourCompleted()) {
      autoTourTriggeredRef.current = true;
    }
  }, []);

  const [journeyRecord, setJourneyRecord] = useState<JourneyProgressRecord>({
    completedSteps: [],
    dismissedBanner: false,
  });
  const [academyCompletedCount, setAcademyCompletedCount] = useState<number>(() =>
    loadAcademyProgress().completedLessonIds.length
  );
  const [referralInvitedCount, setReferralInvitedCount] = useState<number>(0);
  const [multiAccountsExpanded, setMultiAccountsExpanded] = useState<boolean>(false);

  const markJourneyStepDone = (stepId: JourneyStepId) => {
    setJourneyRecord((prev) => {
      const next = addJourneyStep(prev, stepId);
      if (next === prev) return prev;
      if (authUser?.uid) {
        saveLocalJourneyRecord(authUser.uid, next);
        void persistJourneyProgressRemote(authUser.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const dismissJourneyBar = () => {
    setJourneyRecord((prev) => {
      if (prev.dismissedBanner) return prev;
      const next: JourneyProgressRecord = { ...prev, dismissedBanner: true };
      if (authUser?.uid) {
        saveLocalJourneyRecord(authUser.uid, next);
        void persistJourneyProgressRemote(authUser.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const activeUserReferralCode = useMemo(
    () =>
      resolveActiveReferralCode({
        userUid: authUser?.uid,
        waitlistCode: waitlistTicket?.referralCode,
      }),
    [authUser?.uid, waitlistTicket?.referralCode]
  );

  const journeySummary = useMemo(
    () =>
      evaluateUserJourney(
        {
          hasProfile: Boolean(userProfile?.acceptedEducationalTerms),
          completedLessonsCount: academyCompletedCount,
          strategiesCount: strategies.length,
          journalEntriesCount: journalEntries.length,
          referralInvitedCount,
          savedSteps: journeyRecord.completedSteps,
        },
        lang
      ),
    [
      userProfile?.acceptedEducationalTerms,
      academyCompletedCount,
      strategies.length,
      journalEntries.length,
      referralInvitedCount,
      journeyRecord.completedSteps,
      lang,
    ]
  );

  // Sync URL query parameters when legal sub-document changes while in Legal Center
  useEffect(() => {
    if (typeof window === 'undefined' || activeSection !== 'legale') return;
    const url = new URL(window.location.href);
    url.searchParams.set('section', 'legale');
    url.searchParams.set('doc', legalDoc);
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  }, [activeSection, legalDoc]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setMoreMenuOpen(false);
        setInviteModalOpen(false);
        setChristmasGiftOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if ((!inviteModalOpen && !christmasGiftOpen) || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [inviteModalOpen, christmasGiftOpen]);

  // Automatically link signed-in users' personal referral code & record incoming invite once
  useEffect(() => {
    if (!authUser?.uid) return;
    const ownCode = buildUserReferralCode(authUser.uid);
    void ensureUserReferralPref(authUser.uid, incomingReferralCode);
    if (incomingReferralCode && incomingReferralCode !== ownCode) {
      void claimReferralSignupAndCredits({
        inviteeUid: authUser.uid,
        inviteeName: userProfile?.displayName || authUser.displayName || null,
        inviteeEmail: authUser.email || null,
        inviteeEmailVerified: Boolean(authUser.emailVerified),
        referrerCode: incomingReferralCode,
      }).catch(() => {});
      void recordReferralConversion({
        referrerCode: incomingReferralCode,
        inviteeLabel: userProfile?.displayName || authUser.displayName || 'Nuovo Utente',
        subjectKey: authUser.uid,
        channel: 'account',
        ownCode,
      });
    }
  }, [authUser?.uid, authUser?.displayName, authUser?.email, authUser?.emailVerified, userProfile?.displayName, incomingReferralCode]);

  const isOwner = isOwnerAdmin(authUser);
  const hasFullOwnerAccess = isOwner || isDelegatedViewer;

  const initialVisitDispatchedRef = useRef(false);
  const t = getTranslations(lang);

  const handleChangeLanguage = (nextLang: AppLanguage) => {
    setLangState(nextLang);
    saveLanguage(nextLang);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const clientSanityTrackerRef = useRef<PriceFeedSanityTracker | null>(null);
  if (!clientSanityTrackerRef.current) {
    clientSanityTrackerRef.current = new PriceFeedSanityTracker();
  }

  useEffect(() => {
    let active = true;
    const loadQuotes = async () => {
      try {
        const res = await fetch('/api/market-quotes', {
          cache: 'no-store',
        });
        if (!res.ok) return false;
        const payload = (await res.json()) as {
          updatedAtIso?: string;
          quotes?: Record<string, LiveQuoteInput & { source?: string; fetchedAtIso?: string; quoteCurrency?: string }>;
          disabledSymbols?: Record<string, string>;
          rejectedQuotes?: Record<string, string>;
        };
        if (!active || !payload.quotes) return false;
        const quotesMap = payload.quotes;
        const disabledMap = payload.disabledSymbols ?? {};
        const rejectedMap = payload.rejectedQuotes ?? {};
        const nowMs = Date.now();
        const tracker = clientSanityTrackerRef.current!;

        const validQuotesForFxCache: Record<string, { price: number; fetchedAtIso?: string }> = {};
        const nextAssets = MARKET_ASSETS.map((base) => {
          const disabledReason =
            disabledMap[base.symbol] || isAssetExplicitlyDisabled(base.symbol);
          if (disabledReason || base.feedStatus === 'DISABLED') {
            return markAssetFeedUnavailable(base, 'DISABLED', disabledReason || base.feedRejectionReason);
          }

          const q = quotesMap[base.symbol];
          if (!q) {
            const rejReason =
              rejectedMap[base.symbol] ||
              `Nessun feed live valido disponibile per ${base.symbol}.`;
            return markAssetFeedUnavailable(
              base,
              rejReason.toLowerCase().includes('obsoleto') ? 'STALE' : 'UNAVAILABLE',
              rejReason
            );
          }

          const quoteIso = q.fetchedAtIso ?? payload.updatedAtIso ?? new Date(nowMs).toISOString();
          const sanity = tracker.validateAndRecord({
            symbol: base.symbol,
            category: base.category,
            price: q.price,
            timestampMs: Date.parse(quoteIso),
            nowMs,
            maxStaleMs: DEFAULT_MAX_STALE_MS,
          });
          if (!sanity.valid) {
            return markAssetFeedUnavailable(
              base,
              sanity.status === 'OK' ? 'ANOMALY' : sanity.status,
              sanity.reason
            );
          }

          validQuotesForFxCache[base.symbol] = { price: q.price, fetchedAtIso: quoteIso };
          return syncAssetWithLiveData(base, {
            ...q,
            fetchedAtIso: quoteIso,
          });
        });

        updateLiveFxRateCache(validQuotesForFxCache, nowMs);

        const validLiveCount = Object.keys(validQuotesForFxCache).length;
        const hasTradingView = validLiveCount > 0;
        const sourceLabel = hasTradingView
          ? 'TradingView Real-Time (dati e prezzi reali)'
          : 'Riconnessione a TradingView Real-Time...';
        setQuotesFeedStatus({
          connected: hasTradingView,
          sourceLabel,
          updatedAtIso: payload.updatedAtIso ?? new Date().toISOString(),
        });
        setLiveAssets(nextAssets);
        return hasTradingView;
      } catch {
        // Keep current asset state silently if offline or rate-limited
        return false;
      }
    };

    let quickRetryTimer: number | null = null;
    const scheduleFastRetry = () => {
      if (!active || quickRetryTimer !== null) return;
      quickRetryTimer = window.setTimeout(() => {
        quickRetryTimer = null;
        void loadQuotes();
      }, 1_500);
    };

    const loadQuotesWithRetry = async () => {
      const ok = await loadQuotes();
      if (!ok) scheduleFastRetry();
    };

    void loadQuotesWithRetry();
    const timer = window.setInterval(() => {
      void loadQuotes();
    }, 5_000);

    return () => {
      active = false;
      window.clearInterval(timer);
      if (quickRetryTimer !== null) {
        window.clearTimeout(quickRetryTimer);
      }
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!isOwner && activeSection === 'impostazioni') {
      setActiveSection('analisi');
      return;
    }
    if (
      !hasFullOwnerAccess &&
      (activeSection === 'owner' || activeSection === 'bot')
    ) {
      setActiveSection('analisi');
    }
  }, [authReady, isOwner, hasFullOwnerAccess, activeSection]);

  useEffect(() => {
    if (authReady && !initialVisitDispatchedRef.current) {
      initialVisitDispatchedRef.current = true;
      if (!isOwnerAdmin(authUser)) {
        trackInitialVisitOnce('analisi', lang);
      }
    }
  }, [authReady, authUser, lang]);

  useEffect(() => {
    if (!authReady) return;

    const currentDisplayName =
      userProfile?.displayName ||
      authUser?.displayName ||
      undefined;

    const dispatchHeartbeat = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      void sendPresenceHeartbeat({
        section: activeSection,
        language: lang,
        displayName: currentDisplayName,
      });
    };

    const debounceTimer = window.setTimeout(dispatchHeartbeat, 150);
    const intervalTimer = window.setInterval(dispatchHeartbeat, PRESENCE_HEARTBEAT_MS);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        dispatchHeartbeat();
      }
    };
    const handleFocus = () => {
      dispatchHeartbeat();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearTimeout(debounceTimer);
      window.clearInterval(intervalTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [authReady, authUser?.uid, authUser?.displayName, userProfile?.displayName, activeSection, lang]);

  useEffect(() => {
    const unsubscribeLaunch = subscribeLaunchConfig((cfg) => {
      setLaunchConfig(cfg);
    });
    const unsubscribePublicSite = subscribePublicSiteConfig((siteCfg) => {
      setSocialLinks(siteCfg.socialLinks);
      setPartners(siteCfg.partners);
    });
    return () => {
      unsubscribeLaunch();
      unsubscribePublicSite();
    };
  }, []);

  // Unified same-tab + cross-tab synchronization for shared client state
  useEffect(() => {
    return subscribeDataSync(
      [
        SYNC_KEYS.language,
        SYNC_KEYS.strategies,
        SYNC_KEYS.journal,
        SYNC_KEYS.accounts,
        SYNC_KEYS.partners,
        SYNC_KEYS.checklist,
        SYNC_KEYS.academyProgress,
        SYNC_KEYS.socialLinks,
        SYNC_KEYS.guestIncentive,
      ],
      (key) => {
        if (!key || key === SYNC_KEYS.language) {
          try {
            const stored = window.localStorage.getItem(SYNC_KEYS.language);
            if (stored === 'it' || stored === 'en' || stored === 'es') {
              setLangState((prev) => (prev === stored ? prev : stored));
            }
          } catch {
            // ignore storage errors
          }
        }
        if (!key || key === SYNC_KEYS.strategies) {
          setStrategies(loadSavedStrategies());
        }
        if (!key || key === SYNC_KEYS.journal) {
          setJournalEntries(loadJournalEntries());
        }
        if (!key || key === SYNC_KEYS.accounts) {
          setTradingAccounts(loadTradingAccounts());
        }
        if (!key || key === SYNC_KEYS.partners) {
          setPartners(loadPartnerBrokers());
        }
        if (!key || key === SYNC_KEYS.checklist) {
          setChecklistState(loadChecklistState());
        }
        if (!key || key === SYNC_KEYS.academyProgress) {
          setAcademyCompletedCount(loadAcademyProgress().completedLessonIds.length);
        }
        if (!key || key === SYNC_KEYS.socialLinks) {
          setSocialLinks(loadSocialLinks());
        }
        if (!key || key === SYNC_KEYS.guestIncentive) {
          setGuestIncentive(loadGuestIncentiveState());
        }
      }
    );
  }, []);

  // Real-time multi-device sync for signed-in user's Academy progress & Journey roadmap
  useEffect(() => {
    const uid = authUser?.uid;
    if (!uid) return;
    const unsubAcademy = subscribeAcademyProgressRemote(uid, (remote) => {
      const localCount = loadAcademyProgress().completedLessonIds.length;
      const remoteCount = Array.isArray(remote.completedLessonIds)
        ? remote.completedLessonIds.length
        : 0;
      setAcademyCompletedCount(Math.max(localCount, remoteCount));
    });
    const unsubJourney = subscribeJourneyProgressRemote(uid, (remote) => {
      setJourneyRecord((prev) => {
        const merged = mergeJourneyRecords(prev, remote);
        saveLocalJourneyRecord(uid, merged);
        return merged;
      });
    });
    return () => {
      unsubAcademy();
      unsubJourney();
    };
  }, [authUser?.uid]);

  useEffect(() => {
    let activeRetryHandler: (() => void) | null = null;
    let activeRunToken = 0;

    const clearPendingRetry = () => {
      if (activeRetryHandler && typeof window !== 'undefined') {
        window.removeEventListener('online', activeRetryHandler);
        activeRetryHandler = null;
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      activeRunToken += 1;
      const runToken = activeRunToken;
      clearPendingRetry();

      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setUserProfile(null);
        setIsDelegatedViewer(false);
        return;
      }
      if (!isOwnerAdmin(user)) {
        trackLoginOnce(user.uid, 'account', loadLanguage());
      }

      const hydrateCloudAccount = async () => {
        if (runToken !== activeRunToken) return;
        try {
          const [loadedProfile, cloudPass, delegated] = await Promise.all([
            fetchUserProfile(user),
            user.email ? fetchMyWaitlistPass(user.email) : Promise.resolve(null),
            checkCurrentUserIsDelegatedViewer(user),
          ]);
          let resolvedProfile = loadedProfile;
          if (!resolvedProfile) {
            const fallbackEmailName = (user.email ?? '')
              .split('@')[0]
              .replace(/[._-]+/g, ' ')
              .trim();
            const rawGoogleName = (user.displayName ?? '').trim() || fallbackEmailName || 'Trader APM';
            const cleanAutoName = rawGoogleName.length >= 2 ? rawGoogleName.slice(0, 60) : 'Trader APM';
            try {
              resolvedProfile = await registerUserProfile(user, {
                displayName: cleanAutoName,
                experienceLevel: 'Principiante',
                preferredMarket: 'Metalli',
                acceptedEducationalTerms: true,
              });
              if (!isOwnerAdmin(user)) {
                void logTrackingEvent({
                  eventType: 'user_registered',
                  section: 'account',
                  detail: 'Google Auto-Registration',
                  language: loadLanguage(),
                });
              }
            } catch (autoRegErr) {
              console.warn('Auto-registrazione profilo Google non riuscita:', autoRegErr);
            }
          }
          if (runToken !== activeRunToken) return;
          setUserProfile(resolvedProfile);
          setIsDelegatedViewer(delegated);
          if (cloudPass) {
            setWaitlistTicket(cloudPass);
          }
          if (resolvedProfile) {
            const localJourney = loadLocalJourneyRecord(user.uid);
            const [
              cloudStrategies,
              cloudChecklist,
              cloudJournal,
              cloudAccounts,
              remoteJourney,
              remoteAcademy,
              myRefs,
            ] = await Promise.all([
              loadCloudStrategies(user.uid),
              loadCloudChecklist(user.uid),
              loadCloudJournalEntries(user.uid),
              loadCloudTradingAccounts(user.uid).catch(() => [] as TradingAccount[]),
              fetchJourneyProgressRemote(user.uid).catch(() => null),
              fetchAcademyProgressRemote(user.uid).catch(() => null),
              fetchMyReferrals(user.uid).catch(() => []),
            ]);
            if (runToken !== activeRunToken) return;
            const localGuestSnapshot = loadGuestIncentiveState();
            let mergedJourney = addJourneyStep(
              mergeJourneyRecords(localJourney, remoteJourney),
              'profile'
            );
            if (localGuestSnapshot.completedMilestones.length > 0) {
              if (localGuestSnapshot.completedMilestones.includes('academy_lesson_1')) {
                mergedJourney = addJourneyStep(mergedJourney, 'academy');
              }
              if (
                localGuestSnapshot.completedMilestones.includes('calculator_done') ||
                localGuestSnapshot.completedMilestones.includes('risk_simulator_done')
              ) {
                mergedJourney = addJourneyStep(mergedJourney, 'practice');
              }
              if (
                localGuestSnapshot.completedMilestones.includes('market_quiz_done') ||
                localGuestSnapshot.completedMilestones.includes('chart_setup_done')
              ) {
                mergedJourney = addJourneyStep(mergedJourney, 'academy');
                void awardMilestoneCredits({
                  uid: user.uid,
                  displayName: resolvedProfile.displayName,
                  email: user.email,
                  milestone: 'checklist',
                }).catch(() => {});
              }
            }
            setJourneyRecord(mergedJourney);
            saveLocalJourneyRecord(user.uid, mergedJourney);
            if (!remoteJourney || localGuestSnapshot.completedMilestones.length > 0) {
              void persistJourneyProgressRemote(user.uid, mergedJourney).catch(() => {});
            }
            const localLessons = loadAcademyProgress().completedLessonIds.length;
            const remoteLessons = Array.isArray(remoteAcademy?.completedLessonIds)
              ? remoteAcademy.completedLessonIds.length
              : 0;
            setAcademyCompletedCount(Math.max(localLessons, remoteLessons));
            setReferralInvitedCount(myRefs.length);
            if (cloudStrategies.length > 0) {
              setStrategies(cloudStrategies);
              saveStrategies(cloudStrategies);
            }
            if (cloudChecklist) {
              setChecklistState(cloudChecklist);
              saveChecklistState(cloudChecklist);
            }
            if (cloudJournal.length > 0) {
              setJournalEntries(cloudJournal);
              saveJournalEntries(cloudJournal);
            }
            if (cloudAccounts.length > 0) {
              setTradingAccounts(cloudAccounts);
              saveTradingAccounts(cloudAccounts);
            }
            // Guide newly signed-in users straight from registration page into their step-by-step Dashboard roadmap
            setActiveSection((curr) => (curr === 'account' ? 'dashboard' : curr));
          }
        } catch (err) {
          if (runToken !== activeRunToken) return;
          const msg = err instanceof Error ? err.message : String(err);
          if (
            typeof window !== 'undefined' &&
            (msg.includes('unavailable') || msg.includes('offline')) &&
            !activeRetryHandler
          ) {
            activeRetryHandler = () => {
              activeRetryHandler = null;
              void hydrateCloudAccount();
            };
            window.addEventListener('online', activeRetryHandler, { once: true });
          } else {
            console.error('Errore caricamento profilo:', err);
          }
        }
      };
      void hydrateCloudAccount();
    });

    return () => {
      activeRunToken += 1;
      clearPendingRetry();
      unsubscribe();
    };
  }, []);

  const registrationTriggerRef = useRef<string>('direct_link');

  useEffect(() => {
    if (authReady && !authUser && activeSection === 'account') {
      trackRegistrationView(registrationTriggerRef.current || 'direct_link', lang);
    }
  }, [authReady, authUser, activeSection, lang]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthBusy(true);
    trackRegistrationStarted('google_signin', lang);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Errore durante accesso Google.';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        trackRegistrationAbandoned('popup_closed', lang);
        setAuthError(t.account.errGoogleCancelled);
      } else {
        trackRegistrationAbandoned('auth_error', lang);
        setAuthError(t.account.errGoogleGeneric);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setUserProfile(null);
    setIsDelegatedViewer(false);
    if (activeSection === 'owner' || activeSection === 'bot') {
      setActiveSection('analisi');
    }
  };

  const handleSaveUserProfile = async (input: {
    displayName: string;
    experienceLevel: ExperienceLevel;
    preferredMarket: AssetClass;
    acceptedEducationalTerms: boolean;
    photoUrl?: string;
    bio?: string;
  }) => {
    if (!authUser) return;
    const isNewRegistration = !userProfile;
    const saved = await registerUserProfile(authUser, input);
    setUserProfile(saved);
    const ownRefCode = buildUserReferralCode(authUser.uid);
    void ensureUserReferralPref(authUser.uid, incomingReferralCode);
    if (isNewRegistration) {
      if (incomingReferralCode && incomingReferralCode !== ownRefCode) {
        void claimReferralSignupAndCredits({
          inviteeUid: authUser.uid,
          inviteeName: input.displayName,
          inviteeEmail: authUser.email || null,
          inviteeEmailVerified: Boolean(authUser.emailVerified),
          referrerCode: incomingReferralCode,
        }).catch(() => {});
        void recordReferralConversion({
          referrerCode: incomingReferralCode,
          inviteeLabel: input.displayName,
          subjectKey: authUser.uid,
          channel: 'account',
          ownCode: ownRefCode,
        });
      }
      void logTrackingEvent({
        eventType: 'user_registered',
        section: 'account',
        detail: input.preferredMarket,
        language: lang,
      });
    }
    void awardMilestoneCredits({
      uid: authUser.uid,
      displayName: input.displayName,
      email: authUser.email || null,
      milestone: 'telegram_or_profile',
    }).catch(() => {});
    const existingCloudStrategies = await loadCloudStrategies(authUser.uid);
    if (isNewRegistration || existingCloudStrategies.length === 0) {
      const existingIds = new Set(existingCloudStrategies.map((s) => s.id));
      const localStrats = loadSavedStrategies();
      const missingStrats = localStrats
        .slice(0, 10)
        .filter((s) => !existingIds.has(s.id));
      if (missingStrats.length > 0) {
        await Promise.all(
          missingStrats.map((s) => saveCloudStrategy(authUser.uid, s))
        );
      }
      const refreshed = await loadCloudStrategies(authUser.uid);
      if (refreshed.length > 0) {
        setStrategies(refreshed);
        saveStrategies(refreshed);
      }
    }
    markJourneyStepDone('profile');
    if (isNewRegistration) {
      navigateTo('dashboard');
    }
  };

  const localizedAllAssets = useMemo(
    () => liveAssets.map((a) => localizeAsset(a, lang)),
    [liveAssets, lang]
  );

  const hasPrelaunchAccess = Boolean(waitlistTicket || userProfile || authUser || hasFullOwnerAccess);
  const accessCtx = useMemo(
    () => ({ isOwner, isDelegatedViewer, hasPrelaunchAccess, launchConfig }),
    [isOwner, isDelegatedViewer, hasPrelaunchAccess, launchConfig]
  );

  const accessibleAllAssets = useMemo(
    () => filterAssetsByLaunchAccess(localizedAllAssets, accessCtx),
    [localizedAllAssets, accessCtx]
  );

  const safeSelectedAsset = useMemo(() => {
    if (accessibleAllAssets.length === 0) {
      return localizeAsset(selectedAsset, lang);
    }
    return (
      accessibleAllAssets.find((a) => a.symbol === selectedSymbol) ??
      accessibleAllAssets[0]
    );
  }, [accessibleAllAssets, selectedSymbol, selectedAsset, lang]);

  const localizedVisibleAssets = useMemo(() => {
    if (activeMarket === 'Tutti') return accessibleAllAssets;
    return accessibleAllAssets.filter((a) => a.category === activeMarket);
  }, [activeMarket, accessibleAllAssets]);

  useEffect(() => {
    if (
      !hasFullOwnerAccess &&
      !launchConfig.fullLaunch &&
      hasPrelaunchAccess &&
      activeMarket !== 'Tutti' &&
      !canAccessMarket(activeMarket, accessCtx)
    ) {
      setActiveMarket('Tutti');
    }
  }, [hasFullOwnerAccess, launchConfig, hasPrelaunchAccess, activeMarket, accessCtx]);

  const ownerBot = useOwnerAutoBot(
    isOwner,
    localizedAllAssets,
    lang,
    isDelegatedViewer,
    authUser?.uid,
    quotesFeedStatus.connected
  );
  const goldBot = useGoldCommitteeBot(
    isOwner,
    localizedAllAssets,
    lang,
    isOwner ? ownerBot.syncExternalTradesDiff : undefined,
    isOwner ? ownerBot.mt5.status : null,
    isDelegatedViewer,
    authUser?.uid,
    quotesFeedStatus.connected
  );

  useEffect(() => {
    if (activeSection === 'bot_preview' && !hasVisitedBotPreview) {
      setHasVisitedBotPreview(true);
    }
  }, [activeSection, hasVisitedBotPreview]);

  const publicPreviewBot = usePublicPreviewBot(
    localizedAllAssets,
    lang,
    hasVisitedBotPreview || activeSection === 'bot_preview' || isOwner,
    isOwner && previewTelegramSync,
    isOwner
  );

  const handleSaveLaunchConfig = async (input: SaveLaunchConfigInput) => {
    const saved = await saveLaunchConfig(input);
    setLaunchConfig(saved);
  };

  const handleMarketSelect = (cat: MarketCategory) => {
    if (!canAccessMarket(cat, accessCtx)) {
      setLockedMarketNotice(
        lang === 'en'
          ? `${tMarket(cat, lang)} is locked during Pre-Launch and will unlock at Full Launch.`
          : lang === 'es'
            ? `${tMarket(cat, lang)} está bloqueado en Pre-Lanzamiento y se abrirá en el Lanzamiento Completo.`
            : `${tMarket(cat, lang)} è bloccato in Pre-Lancio e si sbloccherà al Lancio Completo.`
      );
      return;
    }
    setLockedMarketNotice('');
    setActiveMarket(cat);
    const matching =
      cat === 'Tutti'
        ? accessibleAllAssets
        : accessibleAllAssets.filter((a) => a.category === cat);
    if (
      matching.length > 0 &&
      !matching.some((a) => a.symbol === safeSelectedAsset.symbol)
    ) {
      setSelectedSymbol(matching[0].symbol);
    }
  };

  const handleAcceptGate = () => {
    setGateAccepted();
    setGateAcceptedState(true);
  };

  const handleSaveStrategy = (strategy: SavedStrategy) => {
    const next = [strategy, ...strategies];
    setStrategies(next);
    saveStrategies(next);
    if (authUser && userProfile) {
      void saveCloudStrategy(authUser.uid, strategy);
    }
    void logTrackingEvent({
      eventType: 'strategy_saved',
      section: 'strategia',
      detail: strategy.market,
      language: lang,
    });
  };

  const handleDeleteStrategy = (id: string) => {
    const next = strategies.filter((s) => s.id !== id);
    setStrategies(next);
    saveStrategies(next);
    if (authUser && userProfile) {
      void deleteCloudStrategy(authUser.uid, id);
    }
  };

  const handleAddJournalEntry = (entry: JournalEntry) => {
    const next = [entry, ...journalEntries];
    setJournalEntries(next);
    saveJournalEntries(next);
    if (authUser && userProfile) {
      void saveCloudJournalEntry(authUser.uid, entry);
    }
    void logTrackingEvent({
      eventType: 'strategy_saved',
      section: 'journal',
      detail: entry.symbol,
      language: lang,
    });
  };

  const handleUpdateJournalEntry = (entry: JournalEntry) => {
    const next = journalEntries.map((item) =>
      item.id === entry.id ? entry : item
    );
    setJournalEntries(next);
    saveJournalEntries(next);
    if (authUser && userProfile) {
      void saveCloudJournalEntry(authUser.uid, entry);
    }
  };

  const handleDeleteJournalEntry = (id: string) => {
    const next = journalEntries.filter((e) => e.id !== id);
    setJournalEntries(next);
    saveJournalEntries(next);
    if (authUser && userProfile) {
      void deleteCloudJournalEntry(authUser.uid, id);
    }
  };

  const handleSaveTradingAccount = (account: TradingAccount) => {
    const exists = tradingAccounts.some((a) => a.id === account.id);
    const next = exists
      ? tradingAccounts.map((a) => (a.id === account.id ? account : a))
      : [account, ...tradingAccounts];
    setTradingAccounts(next);
    saveTradingAccounts(next);
    if (authUser && userProfile) {
      void saveCloudTradingAccount(authUser.uid, account);
    }
  };

  const handleDeleteTradingAccount = (accountId: string) => {
    if (tradingAccounts.length <= 1) return;
    const next = tradingAccounts.filter((a) => a.id !== accountId);
    setTradingAccounts(next);
    saveTradingAccounts(next);
    if (authUser && userProfile) {
      void deleteCloudTradingAccount(authUser.uid, accountId);
    }
  };

  const handleSavePartners = (updated: PartnerBroker[]) => {
    setPartners(updated);
    savePartnerBrokers(updated);
    if (isOwner) {
      void savePublicSiteConfig({ socialLinks, partners: updated }).catch(() => {});
    }
  };

  const handleResetPartners = () => {
    const defaults = resetPartnerBrokers();
    setPartners(defaults);
    if (isOwner) {
      void savePublicSiteConfig({ socialLinks, partners: defaults }).catch(() => {});
    }
  };

  const handleSaveSocialLinks = (next: SocialLinksConfig) => {
    const saved = saveSocialLinks(next);
    setSocialLinks(saved);
    if (isOwner) {
      void savePublicSiteConfig({ socialLinks: saved, partners }).catch(() => {});
    }
  };

  const handleResetSocialLinks = () => {
    const defaults = resetSocialLinks();
    setSocialLinks(defaults);
    if (isOwner) {
      void savePublicSiteConfig({ socialLinks: defaults, partners }).catch(() => {});
    }
  };

  const handleToggleChecklist = (id: string) => {
    const next = { ...checklistState, [id]: !checklistState[id] };
    setChecklistState(next);
    saveChecklistState(next);
    if (authUser && userProfile) {
      void saveCloudChecklist(authUser.uid, next);
    }
  };

  const handleResetChecklist = () => {
    setChecklistState({});
    saveChecklistState({});
    if (authUser && userProfile) {
      void saveCloudChecklist(authUser.uid, {});
    }
  };

  const navigateTo = (sec: AppSection, targetLegalDoc?: LegalDocument['id']) => {
    if (sec === 'impostazioni' && !isOwner) {
      return;
    }
    if ((sec === 'owner' || sec === 'bot') && !hasFullOwnerAccess) {
      return;
    }
    const nextDoc = targetLegalDoc ?? legalDoc;
    if (targetLegalDoc) {
      setLegalDoc(targetLegalDoc);
    }
    setActiveSection(sec);
    setMoreMenuOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (sec === 'dashboard') {
        url.searchParams.delete('section');
        url.searchParams.delete('doc');
      } else if (sec === 'legale') {
        url.searchParams.set('section', 'legale');
        url.searchParams.set('doc', nextDoc);
      } else {
        url.searchParams.set('section', sec);
        url.searchParams.delete('doc');
      }
      const queryStr = url.searchParams.toString();
      window.history.replaceState(null, '', queryStr ? `/?${queryStr}` : '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (sec !== 'owner' && sec !== 'bot' && sec !== 'impostazioni') {
      trackSectionViewOnce(sec, lang);
    }
    if (sec === 'account' && !authUser) {
      trackRegistrationView(registrationTriggerRef.current || 'nav_account', lang);
    }
  };

  const openRegistration = (trigger: string) => {
    registrationTriggerRef.current = trigger;
    navigateTo('account');
  };

  // Track real guest exploration (never forces signup, purely personalizes incentives)
  useEffect(() => {
    if (authUser) return;
    setGuestIncentive((prev) => {
      const next = recordGuestSectionVisit(prev, activeSection, safeSelectedAsset.symbol);
      saveGuestIncentiveState(next);
      return next;
    });
    setDockNowMs(Date.now());
  }, [authUser, activeSection, safeSelectedAsset.symbol]);

  const trackableActiveSection =
    activeSection === 'bot' || activeSection === 'owner' ? 'dashboard' : activeSection;

  // Lightweight real dwell-time checkpoints & exit section tracking (no fake numbers)
  useEffect(() => {
    if (isOwner) return;
    const checkpoints = [30, 60, 120, 300];
    const timers = checkpoints.map((secs) =>
      window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          trackDwellHeartbeat(secs, trackableActiveSection, lang);
        }
      }, secs * 1000)
    );
    const onPageHide = () => {
      trackExitSection(trackableActiveSection, lang);
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [isOwner, trackableActiveSection, lang]);

  const handleGuestMilestoneComplete = (milestone: GuestMilestoneId) => {
    if (authUser) {
      void awardMilestoneCredits({
        uid: authUser.uid,
        displayName: userProfile?.displayName ?? authUser.displayName ?? undefined,
        email: authUser.email,
        milestone: 'checklist',
      }).catch(() => {});
      trackPreLaunchMilestone(milestone, trackableActiveSection, lang);
      return;
    }
    setGuestIncentive((prev) => {
      const { nextState, isNew } = recordGuestMilestone(prev, milestone);
      if (isNew) {
        saveGuestIncentiveState(nextState);
        trackPreLaunchMilestone(milestone, trackableActiveSection, lang);
      }
      return nextState;
    });
    setDockNowMs(Date.now());
  };

  const handleSelectGuestGoal = (goal: GuestGoalId) => {
    setGuestIncentive((prev) => {
      const next = selectGuestGoal(prev, goal);
      saveGuestIncentiveState(next);
      return next;
    });
    setDockNowMs(Date.now());
  };

  const handleDismissSmartDock = () => {
    const now = Date.now();
    trackSignupPromptSkipped(
      guestIncentive.lastCompletedMilestone ?? 'milestone',
      trackableActiveSection,
      lang
    );
    setGuestIncentive((prev) => {
      const next = snoozeGuestDock(prev, now);
      saveGuestIncentiveState(next);
      return next;
    });
    setDockNowMs(now);
  };

  // Auto-open the unlocked Christmas Kit once after Google sign-in if the user clicked Claim as guest
  useEffect(() => {
    if (!authUser || !christmasActive) return;
    try {
      if (window.localStorage.getItem(CHRISTMAS_PENDING_CLAIM_KEY) === '1') {
        window.localStorage.removeItem(CHRISTMAS_PENDING_CLAIM_KEY);
        setChristmasGiftOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [authUser, christmasActive]);

  const isAnyOverlayOpen =
    searchModalOpen ||
    signalRoomOpen ||
    feedbackModalOpen ||
    inviteModalOpen ||
    christmasGiftOpen ||
    moreMenuOpen ||
    tourOpen;

  const showSmartSignupDock =
    !authUser &&
    !isAnyOverlayOpen &&
    shouldShowSmartSignupDock(guestIncentive, activeSection, dockNowMs);

  // Logged-out header keeps max 4 concise paths; logged-in desktop uses the ordered left sidebar (zero duplication)
  const primaryTopNavItems: Array<{
    id: AppSection;
    icon: typeof Activity;
    label: string;
  }> = authUser
    ? []
    : [
        { id: 'academy', icon: BookOpen, label: lang === 'en' ? 'Academy' : lang === 'es' ? 'Academia' : 'Academy' },
        { id: 'calcolatore', icon: Calculator, label: lang === 'en' ? 'Tools' : lang === 'es' ? 'Herramientas' : 'Strumenti' },
        { id: 'bot_preview', icon: Bot, label: 'Bot Demo' },
        { id: 'waitlist', icon: Rocket, label: 'Roadmap' },
      ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#060A14] obsidian-grid-backdrop text-[#F1F6FF] flex flex-col">
        {!gateAccepted && activeSection !== 'legale' && (
          <EducationalGateModal
            lang={lang}
            onChangeLanguage={handleChangeLanguage}
            onAccept={handleAcceptGate}
            onAcceptAndRegister={() => {
              handleAcceptGate();
              openRegistration('educational_gate');
            }}
            onOpenLegal={() => {
              setGateAccepted();
              setGateAcceptedState(true);
              navigateTo('legale', 'rischi');
            }}
          />
        )}

        {/* Persistent Desktop Compliance Banner */}
        <div
          role="region"
          aria-label={t.riskWarningLabel}
          className="hidden lg:flex items-center justify-center gap-2 bg-[#060B15] border-b border-[#22314A]/65 px-4 py-1.5 text-[11px] text-[#A3B4CD]"
        >
          <ShieldAlert
            className="h-3.5 w-3.5 text-[#59F6DB] shrink-0"
            aria-hidden="true"
          />
          <span>
            <strong className="text-[#F1F6FF] font-medium">
              {t.riskWarningLabel}
            </strong>{' '}
            {t.riskWarningText}
          </span>
        </div>

        {/* Clean Semi-Transparent Glass Header */}
        <header className="sticky top-0 z-50 w-full h-[58px] lg:h-[64px] bg-[#060A14]/88 backdrop-blur-md border-b border-[#22314A]/80">
          <div className="relative w-full max-w-[1440px] mx-auto h-full px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 lg:gap-3">
            {/* Zone 1 (Left): Brand */}
            <button
              type="button"
              data-tour-id="tour-brand"
              onClick={() => navigateTo('dashboard')}
              className="flex items-center gap-2 shrink-0 text-left focus:outline-none"
            >
              <ApmCrownLogo compact />
            </button>

            {/* Zone 2 (Center, Desktop): Minimal Guest Nav or Active Logged-In Quick Links */}
            <nav
              aria-label={
                lang === 'en'
                  ? 'Main Navigation'
                  : lang === 'es'
                    ? 'Navegación Principal'
                    : 'Navigazione Principale'
              }
              data-tour-id="tour-topbar-nav"
              className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0"
            >
              {primaryTopNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const unlocked = canAccessSection(item.id, accessCtx);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-tour-id={`tour-nav-${item.id}`}
                    onClick={() => navigateTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative h-[64px] px-2.5 xl:px-3.5 text-[12px] xl:text-[13px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'text-[#59F6DB]'
                        : unlocked
                          ? 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                          : 'text-[#5C708F] hover:text-[#A3B4CD]'
                    }`}
                  >
                    <Icon
                      className={`hidden xl:inline-block h-4 w-4 shrink-0 ${
                        active ? 'text-[#59F6DB]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                    {!unlocked && (
                      <Lock className="h-3 w-3 text-[#5C708F]" aria-hidden="true" />
                    )}
                    {active && (
                      <motion.span
                        layoutId="topbar-active-underline"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute bottom-0 left-2 right-2 xl:left-3 xl:right-3 h-[2px] bg-gradient-to-r from-[#30F7D8] to-[#388AF8]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3 (Right): Search + Account + Notifications + Menu */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-tour-id="tour-search"
                onClick={() => setSearchModalOpen(true)}
                aria-label={
                  lang === 'en'
                    ? 'Search symbol'
                    : lang === 'es'
                      ? 'Buscar símbolo'
                      : 'Cerca simbolo'
                }
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-2.5 2xl:px-3 rounded-xl bg-[#0E1728] border border-[#22314A] hover:border-[#59F6DB]/50 text-xs text-[#A3B4CD] hover:text-[#F1F6FF] transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="h-3.5 w-3.5 text-[#A3B4CD]" aria-hidden="true" />
                <span className="hidden 2xl:inline">
                  {lang === 'en'
                    ? 'Search asset'
                    : lang === 'es'
                      ? 'Buscar activo'
                      : 'Cerca asset'}
                </span>
                <kbd className="px-1.5 py-0.5 rounded bg-[#111E33] text-[10px] font-mono text-[#A3B4CD]">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                data-tour-id="tour-invite"
                onClick={() => setInviteModalOpen(true)}
                aria-label={
                  lang === 'en'
                    ? 'Invite friends'
                    : lang === 'es'
                      ? 'Invitar amigos'
                      : 'Invita amici'
                }
                className="min-h-[36px] min-w-[36px] md:px-2.5 lg:px-0 xl:px-2.5 rounded-xl bg-[#0E1728] border border-[#59F6DB]/35 hover:border-[#59F6DB]/75 text-xs font-medium text-[#59F6DB] hover:text-[#F1F6FF] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Share2 className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
                <span className="hidden md:inline lg:hidden xl:inline">
                  {lang === 'en' ? 'Invite' : lang === 'es' ? 'Invitar' : 'Invita'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => (authUser ? navigateTo('account') : openRegistration('header_cta'))}
                aria-label={
                  userProfile || authUser
                    ? (userProfile?.displayName || authUser?.displayName || 'Account')
                    : t.accountBtnGuestShort
                }
                className={`min-h-[36px] min-w-[36px] sm:max-w-[140px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  authUser
                    ? 'bg-[#0E1728] border border-[#22314A] hover:border-[#59F6DB]/50 text-[#F1F6FF]'
                    : 'gold-metallic-btn'
                }`}
              >
                {userProfile || authUser ? (
                  <>
                    <TraderAvatar
                      name={userProfile?.displayName || authUser?.displayName || authUser?.email?.split('@')[0] || 'Trader'}
                      photoUrl={userProfile?.photoUrl}
                      size="xs"
                    />
                    <span className="truncate hidden sm:inline">
                      {userProfile?.displayName || authUser?.displayName || authUser?.email?.split('@')[0] || 'Account'}
                    </span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline truncate">
                      {t.accountBtnGuestShort}
                    </span>
                  </>
                )}
              </button>

              <NotificationsBell
                lang={lang}
                userUid={authUser?.uid ?? null}
                isAuthenticated={Boolean(authUser)}
                hasUserProfile={Boolean(userProfile)}
                emailVerified={Boolean(authUser?.emailVerified)}
                hasJoinedWaitlist={Boolean(waitlistTicket)}
                isOwner={isOwner}
                isDelegatedViewer={isDelegatedViewer}
                strategiesCount={strategies.length}
                journalCount={journalEntries.length}
                checklistCompletedCount={Object.values(checklistState).filter(Boolean).length}
                onNavigateToSection={navigateTo}
                onOpenInviteModal={() => setInviteModalOpen(true)}
              />

              {/* Top-Right Menu Button */}
              <button
                type="button"
                data-tour-id="tour-more-menu"
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-label={moreMenuOpen ? t.closeMenuAria : t.openMenuAria}
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                className={`min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                  moreMenuOpen
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/55 text-[#59F6DB]'
                    : 'bg-[#0E1728] border-[#22314A] hover:border-[#59F6DB]/45 text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                {moreMenuOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <MoreVertical className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Full-Width Content Column (No Left Sidebar) */}
        <div className="flex-1 flex flex-col min-w-0">

            {/* Authenticated Pre-Launch Access Badge (sleek, non-intrusive) */}
            {authUser && !isOwner && (
              <div
                aria-label="Pre-launch early access"
                className="bg-[#080E1B] border-b border-[#22314A] px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#59F6DB]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Rocket className="h-3 w-3 text-[#59F6DB] shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'it'
                      ? 'Accesso anticipato gratuito · Pre-lancio Q1 2027'
                      : lang === 'es'
                        ? 'Acceso anticipado gratis · Pre-lanzamiento Q1 2027'
                        : 'Pre-launch access · Free early access (Q1 2027)'}
                  </span>
                </span>
                {christmasActive && (
                  <button
                    type="button"
                    onClick={() => setChristmasGiftOpen(true)}
                    className="inline-flex items-center gap-1 underline decoration-[#59F6DB] underline-offset-2 text-[#F1F6FF] hover:text-[#59F6DB] cursor-pointer"
                  >
                    <Gift className="h-3 w-3 text-[#59F6DB] shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'it'
                        ? 'Apri Regalo di Natale'
                        : lang === 'es'
                          ? 'Abrir Regalo de Navidad'
                          : 'Open Christmas Gift'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Pre-Launch VIP Waitlist Strip hidden on public home for single-promise clarity */}
            {!launchConfig.fullLaunch &&
              !hasFullOwnerAccess &&
              !authUser &&
              !prelaunchBannerDismissed &&
              activeSection !== 'dashboard' &&
              activeSection !== 'waitlist' && (
                <aside
                  aria-label="Pre-Launch Notice"
                  data-tour-id="tour-banner-waitlist"
                  className="bg-[#0E1728] border-b border-[#22314A] px-4 sm:px-6 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                >
                  <div className="flex items-start sm:items-center gap-2 text-[#F1F6FF] min-w-0">
                    {christmasActive ? (
                      <Gift className="h-3.5 w-3.5 text-[#59F6DB] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                    ) : (
                      <Rocket className="h-3.5 w-3.5 text-[#59F6DB] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                    )}
                    <span className="text-[#F1F6FF] leading-snug">
                      {christmasActive
                        ? lang === 'it'
                          ? 'Speciale Natale: riscatta il tuo Regalo gratis e registrati.'
                          : lang === 'es'
                            ? 'Especial Navidad: reclama tu Regalo gratis y regístrate.'
                            : 'Christmas Week: claim your free gift & register.'
                        : lang === 'it'
                          ? 'Pre-lancio Q1 2027: accedi gratis con Google per sbloccare APM completo.'
                          : lang === 'es'
                            ? 'Pre-lanzamiento Q1 2027: entra gratis con Google para desbloquear APM completo.'
                            : 'Pre-launch Q1 2027: sign in free with Google to unlock full APM.'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        christmasActive
                          ? setChristmasGiftOpen(true)
                          : openRegistration('preview_strip')
                      }
                      className="font-semibold text-[#59F6DB] hover:text-[#F1F6FF] underline decoration-[#59F6DB] underline-offset-4 cursor-pointer whitespace-nowrap text-xs"
                    >
                      {christmasActive
                        ? lang === 'it'
                          ? 'Riscatta il regalo →'
                          : lang === 'es'
                            ? 'Reclamar regalo →'
                            : 'Claim your gift →'
                        : lang === 'it'
                          ? 'Continua con Google →'
                          : lang === 'es'
                            ? 'Continuar con Google →'
                            : 'Continue with Google →'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrelaunchBannerDismissed(true)}
                      className="text-[#A3B4CD] hover:text-[#F1F6FF] p-1 rounded transition-colors cursor-pointer"
                      aria-label={
                        lang === 'en'
                          ? 'Dismiss notice'
                          : lang === 'es'
                            ? 'Cerrar aviso'
                            : 'Chiudi avviso'
                      }
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </aside>
              )}

            {/* Incoming Referral Invite Banner for secondary pages when arriving via /?ref=CODE */}
            {incomingReferralCode &&
              !referralBannerDismissed &&
              !authUser &&
              !waitlistTicket &&
              activeSection !== 'dashboard' && (
                <aside
                  aria-label="Referral Invite"
                  className="bg-[#0D1016] border-b border-[#59F6DB]/25 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[#F1F6FF]">
                    <strong className="text-[#59F6DB]">
                      {lang === 'en' ? 'Active invite · ' : lang === 'es' ? 'Invitación activa · ' : 'Invito attivo · '}
                    </strong>
                    {lang === 'en'
                      ? `You were invited to APM Trading Lab with code ${incomingReferralCode}.`
                      : lang === 'es'
                        ? `Te invitaron a APM Trading Lab con el código ${incomingReferralCode}.`
                        : `Sei stato invitato su APM Trading Lab con il codice ${incomingReferralCode}.`}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('waitlist')}
                      className="font-semibold text-[#59F6DB] hover:text-white underline underline-offset-4 whitespace-nowrap"
                    >
                      {lang === 'en'
                        ? 'Accept Invite →'
                        : lang === 'es'
                          ? 'Aceptar Invitación →'
                          : 'Iscriviti con Invito →'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReferralBannerDismissed(true)}
                      aria-label={
                        lang === 'en'
                          ? 'Dismiss invite'
                          : lang === 'es'
                            ? 'Cerrar invitación'
                            : 'Chiudi invito'
                      }
                      className="text-[#A3B4CD] hover:text-white p-0.5"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </aside>
              )}

            {/* Top Market Selector Bar - ONLY ON 'analisi' TAB when unlocked */}
            {activeSection === 'analisi' &&
              canAccessSection('analisi', accessCtx) && (
                <div className="bg-[#080E1B] border-b border-white/[0.08] px-4 sm:px-6">
                  <div className="max-w-[1440px] mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                      <div
                        className="flex flex-wrap items-center gap-1.5 py-2"
                        role="group"
                        aria-label={t.marketSelectorAria}
                      >
                        {MARKET_CATEGORIES.map((cat) => {
                          const active = activeMarket === cat;
                          const marketUnlocked = canAccessMarket(cat, accessCtx);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => handleMarketSelect(cat)}
                              className={`relative min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 border ${
                                !marketUnlocked
                                  ? 'bg-[#0E1728] border-white/[0.06] text-[#636872] hover:text-[#A3B4CD]'
                                  : active
                                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB] font-semibold'
                                    : 'bg-[#0E1728] border-white/[0.08] text-[#C5CBD6] hover:text-white hover:border-white/[0.2]'
                              }`}
                            >
                              <span>{tMarket(cat, lang)}</span>
                              {!marketUnlocked && (
                                <Lock
                                  className="h-3 w-3 text-[#636872]"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2 py-2 md:py-0">
                        <button
                          type="button"
                          onClick={() => setSearchModalOpen(true)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#0E1728] hover:bg-white/[0.04] border border-white/[0.08] text-xs text-[#A3B4CD] hover:text-white flex items-center gap-2 transition-colors flex-1 md:flex-initial"
                        >
                          <Search
                            className="h-3.5 w-3.5 text-[#A3B4CD] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-left truncate max-w-[200px] sm:max-w-xs">
                            {lang === 'en'
                              ? 'Search symbol...'
                              : lang === 'es'
                                ? 'Buscar símbolo...'
                                : 'Cerca simbolo...'}
                          </span>
                          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-[#A3B4CD]">
                            ⌘K
                          </kbd>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSearchModalOpen(true)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#0E1728] hover:bg-white/[0.04] border border-white/[0.12] text-xs font-medium text-[#F1F6FF] flex items-center gap-1.5 shrink-0 transition-colors"
                          title="Sfoglia Categorie & Cartelle (MT5)"
                        >
                          <Folder
                            className="h-3.5 w-3.5 text-[#59F6DB]"
                            aria-hidden="true"
                          />
                          <span>
                            {lang === 'en'
                              ? 'Folders'
                              : lang === 'es'
                                ? 'Carpetas'
                                : 'Cartelle'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {lockedMarketNotice && (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#59F6DB]/10 border border-[#59F6DB]/30 text-xs text-[#59F6DB]">
                        <span className="inline-flex items-center gap-2">
                          <Lock className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
                          <span>{lockedMarketNotice}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setLockedMarketNotice('')}
                          className="text-[#8EA2BF] hover:text-[#F1F6FF] px-1"
                          aria-label="Close"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

            {/* Mobile Inline Risk Disclaimer */}
            <div className="lg:hidden bg-[#060B15] border-b border-[#22314A]/65 px-4 py-2 text-[11px] text-[#A3B4CD] leading-snug">
              <strong className="text-[#F1F6FF] font-medium">
                {t.riskWarningLabel}
              </strong>{' '}
              {t.riskWarningText}
            </div>

            {/* Workspace shell: clean ordered sidebar for logged-in desktop users; full-width for guests */}
            <div className="flex-1 flex min-w-0">
              {authUser && (
                <aside
                  aria-label={
                    lang === 'en'
                      ? 'Trader Workspace Navigation'
                      : lang === 'es'
                        ? 'Navegación del Área Trader'
                        : 'Navigazione Area Trader'
                  }
                  className="hidden lg:flex lg:w-[244px] xl:w-[260px] shrink-0 flex-col bg-[#080E1B] border-r border-[#22314A]/75 px-3 py-5 gap-4 sticky top-[64px] h-[calc(100vh-64px)] overflow-y-auto scrollbar-thin"
                >
                  {(
                    [
                      {
                        label: lang === 'en' ? 'Core' : lang === 'es' ? 'Principal' : 'Principale',
                        items: [
                          { id: 'dashboard' as AppSection, icon: LayoutDashboard, label: 'Dashboard' },
                          {
                            id: 'academy' as AppSection,
                            icon: BookOpen,
                            label: lang === 'en' ? 'Academy / Roadmap' : lang === 'es' ? 'Academia / Ruta' : 'Academy / Roadmap',
                          },
                          { id: 'journal' as AppSection, icon: CalendarDays, label: 'Journal' },
                          {
                            id: 'analisi' as AppSection,
                            icon: Activity,
                            label: lang === 'en' ? 'Markets / Scanner' : lang === 'es' ? 'Mercados / Escáner' : 'Mercati / Scanner',
                          },
                        ],
                      },
                      {
                        label: lang === 'en' ? 'Tools & Demo' : lang === 'es' ? 'Herramientas y Demo' : 'Strumenti & Demo',
                        items: [
                          {
                            id: 'calcolatore' as AppSection,
                            icon: Calculator,
                            label: lang === 'en' ? 'Risk / Monte Carlo' : lang === 'es' ? 'Riesgo / Monte Carlo' : 'Risk / Monte Carlo',
                          },
                          {
                            id: 'strategia' as AppSection,
                            icon: Compass,
                            label: 'Strategy Builder',
                          },
                          { id: 'bot_preview' as AppSection, icon: Bot, label: 'Bot Demo' },
                        ],
                      },
                      {
                        label: lang === 'en' ? 'Community & Perks' : lang === 'es' ? 'Comunidad y Beneficios' : 'Community & Premi',
                        items: [
                          { id: 'social' as AppSection, icon: Trophy, label: 'Community' },
                          {
                            id: 'referral' as AppSection,
                            icon: Share2,
                            label: lang === 'en' ? 'Referral / Credits' : lang === 'es' ? 'Referidos / Créditos' : 'Referral / Credits',
                          },
                          { id: 'premium' as AppSection, icon: Award, label: 'Premium' },
                          {
                            id: 'broker' as AppSection,
                            icon: Building2,
                            label: lang === 'en' ? 'Partner & Disclosure' : lang === 'es' ? 'Partner y Aviso' : 'Partner & Disclosure',
                          },
                          {
                            id: 'account' as AppSection,
                            icon: UserPlus,
                            label: lang === 'en' ? 'Profile / Support' : lang === 'es' ? 'Perfil / Soporte' : 'Profilo / Supporto',
                          },
                          {
                            id: 'legale' as AppSection,
                            icon: ShieldAlert,
                            label: lang === 'en' ? 'Legal / Risk' : lang === 'es' ? 'Legal / Riesgos' : 'Legale / Rischi',
                          },
                        ],
                      },
                    ] as const
                  ).map((group) => (
                    <div key={group.label} className="space-y-1">
                      <p className="px-2.5 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#6E84A3]">
                        {group.label}
                      </p>
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeSection === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => navigateTo(item.id)}
                            aria-current={active ? 'page' : undefined}
                            className={`w-full px-2.5 py-2 rounded-xl text-left text-[13px] font-medium flex items-center gap-2.5 transition-colors ${
                              active
                                ? 'bg-[#59F6DB]/12 text-[#59F6DB] border border-[#59F6DB]/35'
                                : 'text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-[#0E1728] border border-transparent'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  ))}

                  <div className="space-y-1 pt-2 border-t border-[#22314A]/70">
                    <button
                      type="button"
                      onClick={() => setSignalRoomOpen(true)}
                      className="w-full px-2.5 py-2 rounded-xl text-left text-[13px] font-medium flex items-center gap-2.5 text-[#A3B4CD] hover:text-[#59F6DB] hover:bg-[#0E1728] transition-colors"
                    >
                      <Share2 className="h-4 w-4 shrink-0 text-[#388AF8]" aria-hidden="true" />
                      <span className="truncate">MIDAS / Telegram</span>
                    </button>
                  </div>

                  {hasFullOwnerAccess && (
                    <div className="space-y-1 pt-2 border-t border-[#22314A]/70">
                      <p className="px-2.5 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#8154FF]">
                        Owner Admin
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setBotHubInitialTab('overview');
                          navigateTo('bot');
                        }}
                        className={`w-full px-2.5 py-2 rounded-xl text-left text-[13px] font-medium flex items-center gap-2.5 transition-colors ${
                          activeSection === 'bot'
                            ? 'bg-[#8154FF]/18 text-[#F1F6FF] border border-[#8154FF]/45'
                            : 'text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-[#0E1728] border border-transparent'
                        }`}
                      >
                        <Bot className="h-4 w-4 shrink-0 text-[#8154FF]" aria-hidden="true" />
                        <span className="truncate">Bot Squad</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('owner')}
                        className={`w-full px-2.5 py-2 rounded-xl text-left text-[13px] font-medium flex items-center gap-2.5 transition-colors ${
                          activeSection === 'owner'
                            ? 'bg-[#8154FF]/18 text-[#F1F6FF] border border-[#8154FF]/45'
                            : 'text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-[#0E1728] border border-transparent'
                        }`}
                      >
                        <BarChart3 className="h-4 w-4 shrink-0 text-[#8154FF]" aria-hidden="true" />
                        <span className="truncate">Pannello Owner</span>
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => navigateTo('impostazioni')}
                          className={`w-full px-2.5 py-2 rounded-xl text-left text-[13px] font-medium flex items-center gap-2.5 transition-colors ${
                            activeSection === 'impostazioni'
                              ? 'bg-[#8154FF]/18 text-[#F1F6FF] border border-[#8154FF]/45'
                              : 'text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-[#0E1728] border border-transparent'
                          }`}
                        >
                          <Settings className="h-4 w-4 shrink-0 text-[#8154FF]" aria-hidden="true" />
                          <span className="truncate">Impostazioni</span>
                        </button>
                      )}
                    </div>
                  )}
                </aside>
              )}

              {/* Main Viewport Content */}
              <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 bg-[#060B15]/45">
                <div className="max-w-[1380px] mx-auto">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeSection}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-6"
                  >
                    <ContextualJourneyBar
                      isGuest={!authUser}
                      activeSection={activeSection}
                      summary={journeySummary}
                      dismissed={journeyRecord.dismissedBanner}
                      lang={lang}
                      onOpenRegistration={openRegistration}
                      onNavigateToSection={navigateTo}
                      onCompleteStep={markJourneyStepDone}
                      onDismiss={dismissJourneyBar}
                    />

                    {!canAccessSection(activeSection, accessCtx) && (
                      <PreLaunchAccessGate
                        lang={lang}
                        requestedSection={activeSection}
                        hasPrelaunchAccess={hasPrelaunchAccess}
                        launchConfig={launchConfig}
                        waitlistTicket={waitlistTicket}
                        onGoToWaitlist={() => navigateTo('waitlist')}
                        onGoToAccount={() => openRegistration('prelaunch_gate')}
                        onNavigateToSection={navigateTo}
                      />
                    )}

                    {activeSection === 'dashboard' && !authUser && (
                      <PublicPreLaunchHome
                        lang={lang}
                        incomingReferralCode={incomingReferralCode}
                        guestIncentive={guestIncentive}
                        onStartGoogleLogin={openRegistration}
                        onNavigateToSection={navigateTo}
                        onMilestoneComplete={handleGuestMilestoneComplete}
                        onOpenChristmasGift={() => setChristmasGiftOpen(true)}
                        onEngaged={() => {
                          setGuestIncentive((prev) => {
                            const next = {
                              ...prev,
                              interactionCount: prev.interactionCount + 1,
                            };
                            saveGuestIncentiveState(next);
                            return next;
                          });
                        }}
                      />
                    )}

                    {activeSection === 'dashboard' && authUser && (
                      <div className="space-y-6">
                        <AuthenticatedDashboardOverview
                          lang={lang}
                          userUid={authUser.uid}
                          userDisplayName={
                            userProfile?.displayName ?? authUser.displayName ?? null
                          }
                          referralCode={activeUserReferralCode}
                          academyCompletedCount={academyCompletedCount}
                          journalEntries={journalEntries}
                          journeySummary={journeySummary}
                          totalAccounts={tradingAccounts.length}
                          multiAccountsExpanded={multiAccountsExpanded}
                          onOpenMultiAccounts={() => setMultiAccountsExpanded((v) => !v)}
                          onNavigateToSection={navigateTo}
                          onOpenMidasRoom={() => {
                            markJourneyStepDone('operate');
                            setSignalRoomOpen(true);
                          }}
                          onReferralCopied={() => {
                            trackReferralShared('dashboard_card', 'dashboard', lang);
                            markJourneyStepDone('referral');
                          }}
                        />

                        {multiAccountsExpanded && (
                          <MultiAccountDashboard
                            accounts={tradingAccounts}
                            journalEntries={journalEntries}
                            assets={localizedAllAssets}
                            selectedMode={dashboardAccountMode}
                            selectedAccountId={selectedAccountId}
                            onSelectMode={setDashboardAccountMode}
                            onSelectAccountId={setSelectedAccountId}
                            onSaveAccount={handleSaveTradingAccount}
                            onDeleteAccount={handleDeleteTradingAccount}
                            onNavigateToSection={navigateTo}
                            onOpenRegistration={openRegistration}
                            onOpenInviteModal={() => navigateTo('referral')}
                            onSelectAssetFromDashboard={(pickedAsset) => {
                              setSelectedAsset(pickedAsset);
                              if (activeMarket !== 'Tutti' && activeMarket !== pickedAsset.category) {
                                setActiveMarket('Tutti');
                              }
                              navigateTo('analisi');
                            }}
                            isGuest={!authUser}
                            waitlistTicket={waitlistTicket}
                            feedStatus={quotesFeedStatus}
                            onQuickLogTradeForAccount={(accId, dateIso) => {
                              const base = safeSelectedAsset ?? localizedAllAssets[0];
                              const acc = accId
                                ? tradingAccounts.find((a) => a.id === accId)
                                : undefined;
                              if (base) {
                                setJournalDraftPreset({
                                  symbol: base.symbol,
                                  market: base.category,
                                  timeframe: base.timeframe,
                                  direction:
                                    base.bias === 'Ribassista' ? 'Ribassista' : 'Rialzista',
                                  entryPrice: base.price,
                                  stopLoss: base.invalidationLevel,
                                  takeProfit: base.targetZone,
                                  exitPrice: base.targetZone,
                                  dateIso,
                                  accountId: acc?.id,
                                  accountMode: acc?.mode,
                                });
                              }
                              navigateTo('journal');
                            }}
                            lang={lang}
                          />
                        )}
                      </div>
                    )}

                    <Suspense
                      fallback={
                        <div className="obsidian-panel rounded-2xl p-10 text-center space-y-2 border border-[#59F6DB]/20">
                          <div className="h-6 w-6 mx-auto rounded-full border-2 border-[#59F6DB]/30 border-t-[#59F6DB] animate-spin" />
                          <p className="text-xs font-mono text-[#8EA2BF]">
                            {lang === 'en'
                              ? 'Loading APM Trading Lab module...'
                              : lang === 'es'
                                ? 'Cargando módulo APM Trading Lab...'
                                : 'Caricamento modulo APM Trading Lab...'}
                          </p>
                        </div>
                      }
                    >
                    {activeSection === 'analisi' &&
                      canAccessSection('analisi', accessCtx) && (
                        <>
                          {accessibleAllAssets.length === 0 ? (
                            <div className="obsidian-panel rounded-2xl p-8 text-center space-y-2 border border-[#59F6DB]/25">
                              <Lock className="h-6 w-6 text-[#59F6DB] mx-auto" aria-hidden="true" />
                              <h3 className="text-sm font-bold text-[#F1F6FF]">
                                {lang === 'en'
                                  ? 'No Market Categories Currently Selected for Preview'
                                  : lang === 'es'
                                    ? 'Ninguna categoría de mercado activa en vista previa'
                                    : 'Nessuna categoria di mercato attiva in anteprima Pre-Lancio'}
                              </h3>
                              <p className="text-xs text-[#8EA2BF]">
                                {lang === 'en'
                                  ? 'Full market access will unlock at the official launch.'
                                  : lang === 'es'
                                    ? 'El acceso completo a los mercados se desbloqueará en el lanzamiento oficial.'
                                    : 'Tutti i mercati verranno sbloccati automaticamente al Lancio Completo.'}
                              </p>
                            </div>
                          ) : (
                            <>
                              <MarketSessionClock lang={lang} compact />
                              <InteractiveChartPanel
                                assets={localizedVisibleAssets}
                                selectedAsset={safeSelectedAsset}
                                onSelectAsset={setSelectedAsset}
                                onOpenSearchModal={() => setSearchModalOpen(true)}
                                onSendToJournal={(preset) => {
                                  setJournalDraftPreset(preset);
                                  navigateTo('journal');
                                }}
                                feedStatus={quotesFeedStatus}
                                lang={lang}
                              />
                              <TechnicalScanner
                                assets={accessibleAllAssets}
                                activeMarket={activeMarket}
                                selectedSymbol={safeSelectedAsset.symbol}
                                onSelectAsset={setSelectedAsset}
                                timeframeFilter={timeframeFilter}
                                onTimeframeChange={setTimeframeFilter}
                                structureFilter={structureFilter}
                                onStructureChange={setStructureFilter}
                                searchQuery={searchQuery}
                                onSearchChange={setSearchQuery}
                                feedStatus={quotesFeedStatus}
                                mt5Mappings={
                                  isOwner && ownerBot.mt5.status?.config.enabled
                                    ? ownerBot.mt5.status.siteSymbolMappings
                                    : undefined
                                }
                                lang={lang}
                              />
                              <ConfluenceAnalyzer
                                asset={safeSelectedAsset}
                                onSendToCalculator={(asset) => {
                                  setSelectedAsset(asset);
                                  navigateTo('calcolatore');
                                }}
                                lang={lang}
                              />
                            </>
                          )}
                        </>
                      )}

                    {activeSection === 'calcolatore' &&
                      canAccessSection('calcolatore', accessCtx) && (
                        <CalculatorSimulator
                          assets={accessibleAllAssets.length > 0 ? accessibleAllAssets : localizedAllAssets}
                          selectedAsset={safeSelectedAsset}
                          lang={lang}
                        />
                      )}

                    {activeSection === 'strategia' &&
                      canAccessSection('strategia', accessCtx) && (
                        <StrategyBuilder
                          strategies={strategies}
                          assets={localizedAllAssets}
                          onSaveStrategy={handleSaveStrategy}
                          onDeleteStrategy={handleDeleteStrategy}
                          lang={lang}
                        />
                      )}

                    {activeSection === 'journal' &&
                      canAccessSection('journal', accessCtx) && (
                        <TradingJournal
                          entries={journalEntries}
                          assets={accessibleAllAssets.length > 0 ? accessibleAllAssets : localizedAllAssets}
                          accounts={tradingAccounts}
                          selectedAccountMode={dashboardAccountMode}
                          selectedAccountId={selectedAccountId}
                          onSelectAccountMode={setDashboardAccountMode}
                          onSelectAccountId={setSelectedAccountId}
                          onAddEntry={handleAddJournalEntry}
                          onUpdateEntry={handleUpdateJournalEntry}
                          onDeleteEntry={handleDeleteJournalEntry}
                          onShareToSocial={(entry) => {
                            setPendingShareEntry(entry);
                            navigateTo('social');
                          }}
                          presetDraft={journalDraftPreset}
                          onClearPresetDraft={() => setJournalDraftPreset(null)}
                          onOpenChecklist={() => {
                            setAcademyInitialTab('checklist');
                            navigateTo('academy');
                          }}
                          userUid={authUser?.uid ?? null}
                          lang={lang}
                        />
                      )}

                    {activeSection === 'social' &&
                      canAccessSection('social', accessCtx) && (
                        <SocialDemoHub
                          authUser={authUser}
                          userProfile={userProfile}
                          journalEntries={journalEntries}
                          assets={accessibleAllAssets.length > 0 ? accessibleAllAssets : localizedAllAssets}
                          lang={lang}
                          onAddJournalEntry={handleAddJournalEntry}
                          onCopySetupToJournal={(preset) => {
                            setJournalDraftPreset(preset);
                            navigateTo('journal');
                          }}
                          onSimulateInCalculator={(asset) => {
                            setSelectedAsset(asset);
                            navigateTo('calcolatore');
                          }}
                          onGoToAccount={() => openRegistration('social_hub')}
                          onSaveProfile={handleSaveUserProfile}
                          pendingShareEntry={pendingShareEntry}
                          onClearPendingShare={() => setPendingShareEntry(null)}
                        />
                      )}

                    {activeSection === 'waitlist' && (
                      <WaitlistSection
                        authUser={authUser}
                        userProfile={userProfile}
                        lang={lang}
                        launchConfig={launchConfig}
                        ticket={waitlistTicket}
                        onTicketCreated={(created) => setWaitlistTicket(created)}
                        onNavigateToSection={navigateTo}
                        onOpenPrivacyPolicy={() => navigateTo('legale', 'privacy')}
                        incomingReferralCode={incomingReferralCode}
                      />
                    )}

                    {activeSection === 'academy' &&
                      canAccessSection('academy', accessCtx) && (
                        <AcademySection
                          lang={lang}
                          onNavigateToSection={navigateTo}
                          isEnrolled={hasPrelaunchAccess || isOwner || launchConfig.fullLaunch}
                          initialTab={academyInitialTab}
                          userUid={authUser?.uid ?? null}
                          studentName={userProfile?.displayName}
                          userEmail={authUser?.email ?? null}
                          isOwner={isOwner}
                          onLessonCompleted={(completedCount) => {
                            setAcademyCompletedCount(completedCount);
                            if (authUser && completedCount >= 1) {
                              markJourneyStepDone('academy');
                            }
                          }}
                        />
                      )}

                    {activeSection === 'broker' &&
                      canAccessSection('broker', accessCtx) && (
                        <BrokerHub
                          partners={partners}
                          isOwner={isOwner}
                          isDelegatedViewer={isDelegatedViewer}
                          authUser={authUser}
                          userDisplayName={userProfile?.displayName}
                          onGoToAccount={() => openRegistration('broker_hub')}
                          onOpenSettings={() => navigateTo('impostazioni')}
                          onOpenAffiliateLegal={() => navigateTo('legale', 'affiliazioni')}
                          lang={lang}
                          onPartnerClick={(partnerName) => {
                            if (authUser) markJourneyStepDone('operate');
                            void logTrackingEvent({
                              eventType: 'partner_click',
                              section: 'broker',
                              detail: partnerName,
                              language: lang,
                            });
                          }}
                        />
                      )}

                    {activeSection === 'account' && (
                      <AccountSection
                        authReady={authReady}
                        authUser={authUser}
                        profile={userProfile}
                        authBusy={authBusy}
                        authError={authError}
                        strategiesCount={strategies.length}
                        onGoogleSignIn={handleGoogleSignIn}
                        onSignOut={handleSignOut}
                        onSaveProfile={handleSaveUserProfile}
                        lang={lang}
                        isOwner={isOwner}
                        isDelegatedViewer={isDelegatedViewer}
                        onPartnerClick={(partnerName) => {
                          if (authUser) markJourneyStepDone('operate');
                          void logTrackingEvent({
                            eventType: 'partner_click',
                            section: 'account',
                            detail: partnerName,
                            language: lang,
                          });
                        }}
                        onOpenBotPanel={() => {
                          setBotHubInitialTab('overview');
                          navigateTo('bot');
                        }}
                        onOpenOwnerPanel={() => {
                          setOwnerPanelTab('overview');
                          navigateTo('owner');
                        }}
                        onOpenOwnerUsers={() => {
                          setOwnerPanelTab('users');
                          navigateTo('owner');
                        }}
                        onOpenPremium={() => navigateTo('premium')}
                      />
                    )}

                    {activeSection === 'referral' && (
                      <ReferralDashboardSection
                        referralCode={activeUserReferralCode}
                        userUid={authUser?.uid ?? null}
                        userDisplayName={userProfile?.displayName ?? authUser?.displayName ?? null}
                        userEmail={authUser?.email ?? null}
                        referredByCode={incomingReferralCode}
                        lang={lang}
                        onReferralShared={() => {
                          if (authUser) markJourneyStepDone('referral');
                        }}
                        onNavigateToSection={navigateTo}
                      />
                    )}

                    {activeSection === 'premium' && (
                      <PremiumRewardsSection
                        userUid={authUser?.uid ?? null}
                        onNavigateToSection={navigateTo}
                        onOpenChecklist={() => {
                          setAcademyInitialTab('checklist');
                          navigateTo('academy');
                        }}
                      />
                    )}

                    {activeSection === 'legale' && (
                      <LegalSection
                        activeDoc={legalDoc}
                        onSelectDoc={setLegalDoc}
                        lang={lang}
                      />
                    )}

                    {activeSection === 'impostazioni' &&
                      canAccessSection('impostazioni', accessCtx) && (
                        <PartnerAdminPanel
                          partners={partners}
                          onSavePartners={handleSavePartners}
                          onResetPartners={handleResetPartners}
                          lang={lang}
                          isOwner={isOwner}
                          onOpenOwnerUsers={() => {
                            setOwnerPanelTab('users');
                            navigateTo('owner');
                          }}
                          onGoToAccount={() => navigateTo('account')}
                          socialLinks={socialLinks}
                          onSaveSocialLinks={handleSaveSocialLinks}
                          onResetSocialLinks={handleResetSocialLinks}
                          onOpenSignalRoom={() => setSignalRoomOpen(true)}
                        />
                      )}

                    {activeSection === 'bot_preview' && (
                      <PublicBotPreviewPanel
                        authUser={authUser}
                        userDisplayName={userProfile?.displayName}
                        lang={lang}
                        assets={localizedAllAssets}
                        previewBot={publicPreviewBot}
                        isOwner={isOwner}
                        isDelegatedViewer={isDelegatedViewer}
                        affiliateUrl={partners[0]?.partnerUrl}
                        onPartnerClick={(partnerName) => {
                          void logTrackingEvent({
                            eventType: 'partner_click',
                            section: 'bot_preview',
                            detail: partnerName,
                            language: lang,
                          });
                        }}
                        onGoToAccount={() => openRegistration('bot_preview')}
                        onOpenSignalRoom={() => setSignalRoomOpen(true)}
                        telegramSyncEnabled={isOwner ? previewTelegramSync : false}
                        onToggleTelegramSync={isOwner ? handleTogglePreviewTelegramSync : undefined}
                      />
                    )}

                    {activeSection === 'bot' && hasFullOwnerAccess && (
                      <OwnerBotsHubPanel
                        authUser={authUser}
                        lang={lang}
                        assets={localizedAllAssets}
                        botState={ownerBot.botState}
                        botMetrics={ownerBot.liveMetrics}
                        botError={ownerBot.botError}
                        mt5={ownerBot.mt5}
                        goldBot={goldBot}
                        onToggleBot={ownerBot.toggleActive}
                        onScanBotNow={() => ownerBot.runScanCycle(true)}
                        onUpdateBotConfig={ownerBot.updateConfig}
                        onResetBotCapital={ownerBot.resetCapital}
                        onCloseBotTrade={ownerBot.closeSingleTrade}
                        onCloseAllBotTrades={ownerBot.closeAllTrades}
                        isDelegatedViewer={isDelegatedViewer}
                        initialTab={botHubInitialTab}
                      />
                    )}

                    {activeSection === 'owner' && hasFullOwnerAccess && (
                      <OwnerAnalyticsPanel
                        authUser={authUser}
                        lang={lang}
                        initialTab={ownerPanelTab}
                        launchConfig={launchConfig}
                        onSaveLaunchConfig={handleSaveLaunchConfig}
                        isDelegatedViewer={isDelegatedViewer}
                        assets={localizedAllAssets}
                        mt5={ownerBot.mt5}
                      />
                    )}
                    </Suspense>
                  </motion.div>
                </AnimatePresence>
              </div>
            </main>
            </div>

            {/* Persistent Footer on All Pages */}
            <footer className="border-t border-[#22314A] bg-[#060A14] px-4 sm:px-6 py-7 pb-28 lg:pb-8">
              <div className="max-w-[1440px] mx-auto space-y-5 text-xs text-[#A3B4CD]">
                {/* Public Community Rating & Featured Reviews */}
                <PublicReviewsSection
                  lang={lang}
                  onOpenFeedback={(initialRating) => {
                    setFeedbackInitialRating(initialRating ?? 5);
                    setFeedbackModalOpen(true);
                  }}
                />

                {/* Rating & Constructive Ideas Box */}
                <div
                  data-tour-id="tour-feedback-box"
                  className="rounded-xl bg-[#0E1728] border border-white/[0.10] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#59F6DB]">
                      <MessageSquarePlus className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
                      <span>
                        {lang === 'en'
                          ? 'Rate the site & share your ideas'
                          : lang === 'es'
                            ? 'Valora el sitio y comparte tus ideas'
                            : 'Valuta il sito e proponi le tue idee'}
                      </span>
                    </div>
                    <p className="text-xs text-[#A3B4CD] leading-relaxed">
                      {lang === 'en'
                        ? 'What would you like to see added or improved on APM Trading Lab? Leave a star rating and send constructive suggestions directly to the team.'
                        : lang === 'es'
                          ? '¿Qué te gustaría ver añadido o mejorado en APM Trading Lab? Deja tu puntuación y sugerencias constructivas para el equipo.'
                          : 'Cosa vorresti vedere in più sul sito o migliorare? Lascia una valutazione da 1 a 5 stelle e inviaci idee costruttive per far crescere APM Trading Lab.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div
                      className="inline-flex items-center gap-1 rounded-lg bg-[#060B15] border border-white/[0.08] px-2.5 py-1.5"
                      aria-label={
                        lang === 'en' ? 'Choose a star rating' : 'Scegli una valutazione in stelle'
                      }
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => {
                            setFeedbackInitialRating(star);
                            setFeedbackModalOpen(true);
                          }}
                          aria-label={`${star} / 5`}
                          className="p-0.5 rounded hover:scale-110 transition-transform text-[#59F6DB]/70 hover:text-[#59F6DB]"
                        >
                          <Star className="h-4 w-4 hover:fill-[#59F6DB]" aria-hidden="true" />
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFeedbackInitialRating(5);
                        setFeedbackModalOpen(true);
                      }}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg gold-metallic-btn text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {lang === 'en'
                          ? 'Leave Feedback'
                          : lang === 'es'
                            ? 'Enviar Idea'
                            : 'Lascia un’idea'}
                      </span>
                    </button>
                  </div>
                </div>

                <p className="leading-relaxed max-w-5xl">
                  <strong className="text-[#F1F6FF] font-medium">
                    {t.riskWarningLabel}
                  </strong>{' '}
                  {t.riskWarningText}
                </p>

                <PuPrimeAffiliateDisclosure lang={lang} variant="footer" />

                {/* Verified Identity, Official Social Channels & Telegram Signal Room */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-4 border-t border-white/[0.06]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <ApmCrownLogo compact />
                    <span>{t.footerCopyright}</span>
                    <span className="text-[#4B505A]" aria-hidden="true">·</span>
                    <span>
                      {lang === 'en' ? 'Operated by ' : lang === 'es' ? 'Gestionado por ' : 'Gestito da '}
                      <strong className="text-[#F1F6FF]">Alexandru P. Minea</strong>
                      {lang === 'en' ? ' · Support: ' : lang === 'es' ? ' · Soporte: ' : ' · Supporto: '}
                      <a
                        href="mailto:support@apmtradinglab.com"
                        className="text-[#59F6DB] hover:text-white underline underline-offset-4"
                      >
                        support@apmtradinglab.com
                      </a>
                    </span>
                  </div>

                  {/* Social Links Bar (MIDAS MARKET Signal Room + Instagram) */}
                  <div
                    data-tour-id="tour-social-bar"
                    className="flex flex-wrap items-center gap-2.5 shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => setSignalRoomOpen(true)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg gold-metallic-btn text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <img
                        src={MIDAS_LOGO_URL}
                        alt=""
                        aria-hidden="true"
                        className="h-5 w-5 rounded object-cover bg-black shrink-0"
                      />
                      <span>
                        {lang === 'en'
                          ? 'MIDAS MARKET · Signal Room'
                          : lang === 'es'
                            ? 'MIDAS MARKET · Sala Señales'
                            : 'MIDAS MARKET · Sala Segnali'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSignalRoomOpen(true)}
                      aria-label={
                        lang === 'en'
                          ? 'Open MIDAS MARKET Telegram access instructions'
                          : lang === 'es'
                            ? 'Abrir instrucciones de acceso MIDAS MARKET en Telegram'
                            : 'Apri procedura accesso MIDAS MARKET su Telegram'
                      }
                      title={
                        lang === 'en'
                          ? 'MIDAS MARKET · Telegram Bot Verification'
                          : lang === 'es'
                            ? 'MIDAS MARKET · Verificación Bot Telegram'
                            : 'MIDAS MARKET · Verifica Bot Telegram'
                      }
                      className="h-[40px] w-[40px] rounded-lg bg-[#0E1728] border border-[#59F6DB]/35 hover:border-[#59F6DB]/70 text-[#59F6DB] hover:text-white inline-flex items-center justify-center transition-colors shrink-0"
                    >
                      <TelegramBrandIcon className="h-4 w-4" />
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {OFFICIAL_SOCIAL_PROFILES.map((profile) => {
                        const Icon =
                          profile.id === 'instagram'
                            ? InstagramBrandIcon
                            : profile.id === 'tiktok'
                              ? TikTokBrandIcon
                              : profile.id === 'x'
                                ? XBrandIcon
                                : YouTubeBrandIcon;
                        const igUrl =
                          socialLinks.instagramUrl && !isLegacySafetradeValue(socialLinks.instagramUrl)
                            ? socialLinks.instagramUrl
                            : profile.url;
                        const igHandle =
                          socialLinks.instagramHandle && !isLegacySafetradeValue(socialLinks.instagramHandle)
                            ? socialLinks.instagramHandle
                            : OFFICIAL_SOCIAL_HANDLE;
                        const href = profile.id === 'instagram' ? igUrl : profile.url;
                        const handle = profile.id === 'instagram' ? igHandle : profile.handle;
                        const colorClass =
                          profile.id === 'instagram'
                            ? 'hover:border-[#E1306C]/70 text-[#F472B6]'
                            : profile.id === 'tiktok'
                              ? 'hover:border-[#25F4EE]/70 text-[#67E8F9]'
                              : profile.id === 'x'
                                ? 'hover:border-white/45 text-[#F1F6FF]'
                                : 'hover:border-[#FF0000]/70 text-[#FF8AA3]';
                        return (
                          <a
                            key={profile.id}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${profile.label} ${handle}`}
                            title={`${profile.label} · ${handle}`}
                            className={`h-[38px] px-2.5 rounded-lg bg-[#0E1728] border border-white/[0.12] hover:text-white inline-flex items-center gap-1.5 text-xs font-medium transition-colors shrink-0 ${colorClass}`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="hidden sm:inline">{profile.label}</span>
                          </a>
                        );
                      })}
                      <span className="text-[11px] font-mono text-[#A3B4CD] pl-1">
                        {OFFICIAL_SOCIAL_HANDLE}
                      </span>
                    </div>
                  </div>
                </div>

                {footerInstagramNotice && !socialLinks.instagramUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0E1728] border border-white/[0.08] px-4 py-2.5 text-xs text-[#A3B4CD]">
                    <span>
                      {lang === 'en'
                        ? 'Our official Instagram profile is launching soon. Request access to the MIDAS MARKET signal room via our Telegram bot.'
                        : lang === 'es'
                          ? 'El perfil oficial de Instagram estará activo muy pronto. Solicita acceso a la sala MIDAS MARKET mediante el bot de Telegram.'
                          : 'Il profilo Instagram ufficiale APM Trading Lab è in apertura: appena attivo apparirà qui il collegamento diretto. Nel frattempo richiedi accesso alla sala MIDAS MARKET tramite il Bot Telegram.'}
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSignalRoomOpen(true)}
                        className="text-[#59F6DB] hover:text-white underline underline-offset-4 font-semibold"
                      >
                        Apri MIDAS MARKET
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setFooterInstagramNotice(false);
                            navigateTo('impostazioni');
                          }}
                          className="text-[#59F6DB] hover:text-white underline underline-offset-4 font-semibold"
                        >
                          Collega in Impostazioni Owner
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Shareable Public & Legal Quick Links */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setSignalRoomOpen(true)}
                    className="min-h-[36px] text-[#59F6DB] hover:text-white underline-offset-4 hover:underline transition-colors font-semibold"
                  >
                    {lang === 'en'
                      ? 'MIDAS MARKET · Signal Room'
                      : lang === 'es'
                        ? 'MIDAS MARKET · Señales'
                        : 'MIDAS MARKET · Sala Segnali'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('academy')}
                    className="min-h-[36px] text-[#E5E5E0] hover:text-[#59F6DB] underline-offset-4 hover:underline transition-colors"
                  >
                    Academy
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('waitlist')}
                    className="min-h-[36px] text-[#E5E5E0] hover:text-[#59F6DB] underline-offset-4 hover:underline transition-colors"
                  >
                    {lang === 'en'
                      ? 'Roadmap & Early Access'
                      : lang === 'es'
                        ? 'Hoja de Ruta y Acceso'
                        : 'Lista d’Attesa'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('bot_preview')}
                    className="min-h-[36px] text-[#59F6DB] hover:text-white underline-offset-4 hover:underline transition-colors"
                  >
                    {t.nav.bot_preview.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('broker')}
                    className="min-h-[36px] text-[#E5E5E0] hover:text-[#59F6DB] underline-offset-4 hover:underline transition-colors"
                  >
                    Broker &amp; Disclosure
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('referral')}
                    className="min-h-[36px] text-[#59F6DB] hover:text-white underline-offset-4 hover:underline transition-colors inline-flex items-center gap-1"
                  >
                    <Share2 className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                    <span>
                      {lang === 'en'
                        ? 'Invite Friends'
                        : lang === 'es'
                          ? 'Invitar Amigos'
                          : 'Invita Amici'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('premium')}
                    className="min-h-[36px] text-[#59F6DB] hover:text-white underline-offset-4 hover:underline transition-colors inline-flex items-center gap-1"
                  >
                    <Award className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                    <span>Premium</span>
                  </button>
                  <button
                    type="button"
                    data-tour-id="tour-footer-guide"
                    onClick={() => {
                      if (activeSection !== 'dashboard') {
                        navigateTo('dashboard');
                      }
                      window.setTimeout(() => setTourOpen(true), 120);
                    }}
                    className="min-h-[36px] text-[#59F6DB] hover:text-white underline-offset-4 hover:underline transition-colors inline-flex items-center gap-1"
                  >
                    <Compass className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                    <span>
                      {lang === 'en'
                        ? 'Replay Guide'
                        : lang === 'es'
                          ? 'Repetir guía'
                          : 'Rivedi la guida'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('legale', 'termini')}
                    className="min-h-[36px] hover:text-[#59F6DB] underline-offset-4 hover:underline transition-colors"
                  >
                    {t.legal.docTitles.termini}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('legale', 'privacy')}
                    className="min-h-[36px] hover:text-[#59F6DB] underline-offset-4 hover:underline transition-colors"
                  >
                    {t.legal.docTitles.privacy}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('legale', 'rischi')}
                    className="min-h-[36px] hover:text-[#59F6DB] underline-offset-4 hover:underline transition-colors"
                  >
                    {t.legal.docTitles.rischi}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('legale', 'affiliazioni')}
                    className="min-h-[36px] hover:text-[#59F6DB] underline-offset-4 hover:underline transition-colors"
                  >
                    {t.legal.docTitles.affiliazioni}
                  </button>
                </div>
              </div>
            </footer>
        </div>

        {/* Mobile Fixed Bottom Tab Bar (Exact 5 Items: Home, Learn, Tools, Bot Demo, More/Profile) */}
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-50 min-h-[62px] pb-[env(safe-area-inset-bottom)] bg-[#060A14]/95 backdrop-blur-md border-t border-[#22314A] grid grid-cols-5 items-center"
        >
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const unlocked = canAccessSection(item.id, accessCtx);
            const mobileLabel =
              item.id === 'dashboard'
                ? 'Home'
                : item.id === 'academy'
                  ? lang === 'en'
                    ? 'Learn'
                    : lang === 'es'
                      ? 'Aprender'
                      : 'Impara'
                  : item.id === 'calcolatore'
                    ? lang === 'en'
                      ? 'Tools'
                      : lang === 'es'
                        ? 'Tools'
                        : 'Strumenti'
                    : 'Bot Demo';
            return (
              <button
                key={item.id}
                type="button"
                data-tour-id={`tour-mobile-${item.id}`}
                onClick={() => navigateTo(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full min-h-[54px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-[#59F6DB]'
                    : unlocked
                      ? 'text-[#A3B4CD]'
                      : 'text-[#5C708F]'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 h-[2px] w-9 rounded-full bg-gradient-to-r from-[#30F7D8] to-[#388AF8]"
                    aria-hidden="true"
                  />
                )}
                <div className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {!unlocked && (
                    <Lock
                      className="h-2.5 w-2.5 text-[#59F6DB] absolute -top-1 -right-2"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {mobileLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            data-tour-id="tour-mobile-more"
            onClick={() => setMoreMenuOpen((v) => !v)}
            aria-expanded={moreMenuOpen}
            className={`relative h-full min-h-[54px] flex flex-col items-center justify-center gap-1 transition-colors ${
              moreMenuOpen ? 'text-[#59F6DB]' : 'text-[#A3B4CD]'
            }`}
          >
            <MoreVertical className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
              {lang === 'en' ? 'More' : lang === 'es' ? 'Más' : 'Altro'}
            </span>
          </button>
        </nav>

        {/* Interactive First-Visit Onboarding Spotlight Tour */}
        <OnboardingTour
          isOpen={tourOpen}
          lang={lang}
          activeSection={activeSection}
          onNavigateToSection={(sec) => navigateTo(sec)}
          onClose={(markDone) => {
            if (markDone) {
              setOnboardingTourCompleted();
            }
            setTourOpen(false);
          }}
        />

        {/* Top-Right 3-Dots Categorized Menu Overlay (rendered outside header so overflow/backdrop-filter never clips it) */}
        <AnimatePresence>
          {moreMenuOpen && (
            <>
              <motion.div
                key="more-menu-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                onClick={() => setMoreMenuOpen(false)}
                className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]"
                aria-hidden="true"
              />
              <motion.div
                key="more-menu-panel"
                role="menu"
                aria-label={
                  lang === 'en'
                    ? 'APM Trading Lab Category Menu'
                    : lang === 'es'
                      ? 'Menú de Categorías APM Trading Lab'
                      : 'Menu Categorie APM Trading Lab'
                }
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="fixed right-3 sm:right-6 top-[64px] lg:top-[70px] w-[calc(100vw-24px)] sm:w-[370px] max-h-[calc(100vh-88px)] overflow-y-auto scrollbar-thin rounded-2xl bg-[#0E1728] border border-[#22314A] p-4 space-y-4 z-[60] shadow-2xl"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F1F6FF]">
                      {lang === 'en'
                        ? 'APM Trading Lab Menu'
                        : lang === 'es'
                          ? 'Menú APM Trading Lab'
                          : 'Menu APM Trading Lab'}
                    </p>
                    <p className="text-[11px] text-[#8EA2BF] truncate">
                      {t.appSubtitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setSearchModalOpen(true);
                      }}
                      className="sm:hidden px-2.5 py-1.5 rounded-lg bg-[#080E1B] border border-[#59F6DB]/25 text-[11px] text-[#59F6DB] inline-flex items-center gap-1"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>
                        {lang === 'en' ? 'Search' : lang === 'es' ? 'Buscar' : 'Cerca'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMoreMenuOpen(false)}
                      aria-label={t.closeMenuAria}
                      className="min-h-[32px] min-w-[32px] rounded-lg bg-[#080E1B] border border-[#59F6DB]/25 hover:border-[#59F6DB] text-[#A3B4CD] hover:text-[#59F6DB] inline-flex items-center justify-center transition-colors"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {MORE_MENU_CATEGORIES.map((category) => {
                  if (category.adminOnly && !hasFullOwnerAccess) return null;
                  const visibleItems = category.items.filter(
                    (item) => item.id !== 'impostazioni' || isOwner
                  );
                  if (visibleItems.length === 0) return null;
                  const catTitle =
                    lang === 'en'
                      ? category.labelEn
                      : lang === 'es'
                        ? category.labelEs
                        : category.labelIt;
                  return (
                    <div key={category.id} className="space-y-1">
                      <div className="px-2 pb-1 text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#59F6DB]/85">
                        {catTitle}
                      </div>
                      {visibleItems.map((item) => {
                        const Icon = item.icon;
                        const active = activeSection === item.id;
                        const unlocked = canAccessSection(item.id, accessCtx);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              if (item.id === 'bot') setBotHubInitialTab('overview');
                              navigateTo(item.id);
                            }}
                            className={`w-full px-2.5 py-2 rounded-xl text-left flex items-start gap-3 transition-colors ${
                              active
                                ? 'bg-[#59F6DB]/15 border border-[#59F6DB]/40 text-[#59F6DB]'
                                : item.isOperatorSpecial
                                  ? 'bg-[#59F6DB]/8 border border-[#59F6DB]/25 hover:border-[#59F6DB]/50 text-[#59F6DB]'
                                  : 'hover:bg-white/[0.04] border border-transparent text-[#F1F6FF]'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 mt-0.5 shrink-0 ${
                                active || item.isOperatorSpecial
                                  ? 'text-[#59F6DB]'
                                  : 'text-[#8EA2BF]'
                              }`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold truncate">
                                  {t.nav[item.id].label}
                                </span>
                                {!unlocked && !item.isOperatorSpecial && (
                                  <Lock className="h-3 w-3 text-[#8EA2BF] shrink-0" />
                                )}
                              </div>
                              <p className="text-[11px] text-[#8EA2BF] leading-snug mt-0.5">
                                {lang === 'en' ? item.subtitleEn : item.subtitleIt}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                      {category.id === 'operator' && hasFullOwnerAccess && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setBotHubInitialTab('content_studio');
                            navigateTo('bot');
                          }}
                          className="w-full px-2.5 py-2 rounded-xl text-left flex items-start gap-3 transition-colors bg-[#59F6DB]/8 border border-[#59F6DB]/25 hover:border-[#59F6DB]/55 text-[#59F6DB]"
                        >
                          <Film className="h-4 w-4 mt-0.5 shrink-0 text-[#59F6DB]" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold block truncate">
                              {lang === 'en' ? 'Reel & Post Creator' : lang === 'es' ? 'Creador Reel y Post' : 'Creatore Reel & Post'}
                            </span>
                            <p className="text-[11px] text-[#8EA2BF] leading-snug mt-0.5">
                              {lang === 'en'
                                ? 'Create promo Reels, Carousels, Stories and captions'
                                : lang === 'es'
                                  ? 'Crea Reels, carruseles, stories y textos para promocionar'
                                  : 'Crea Reel, Caroselli, Story e testi pronti per sponsorizzare'}
                            </p>
                          </div>
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Preferences, Guided Tour & Legal Footer inside 3-Dots Menu */}
                <div className="pt-3 border-t border-[#59F6DB]/15 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#8EA2BF]">
                      {t.languageLabel}
                    </span>
                    <div className="inline-flex rounded-lg bg-[#080E1B] p-0.5 border border-[#59F6DB]/20">
                      {(['it', 'en', 'es'] as const).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleChangeLanguage(code)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold uppercase transition-colors ${
                            lang === code
                              ? 'gold-metallic-btn text-[#060A14]'
                              : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                          }`}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setInviteModalOpen(true);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#59F6DB]/12 border border-[#59F6DB]/35 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                    <span>
                      {lang === 'en'
                        ? 'Invite Friends · Personal Link'
                        : lang === 'es'
                          ? 'Invitar Amigos · Enlace Personal'
                          : 'Invita Amici · Link Referral'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setFeedbackInitialRating(5);
                      setFeedbackModalOpen(true);
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.10] hover:border-[#59F6DB]/60 text-xs font-medium text-[#F1F6FF] hover:text-[#59F6DB] inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                    <span>
                      {lang === 'en'
                        ? 'Rate & Suggest Ideas'
                        : lang === 'es'
                          ? 'Valorar y Proponer Ideas'
                          : 'Valutazione & Idee per il Sito'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        if (activeSection !== 'dashboard') {
                          navigateTo('dashboard');
                        }
                        window.setTimeout(() => setTourOpen(true), 120);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#080E1B] border border-[#59F6DB]/25 hover:border-[#59F6DB] text-xs font-medium text-[#59F6DB] inline-flex items-center justify-center gap-1.5"
                    >
                      <Compass className="h-3.5 w-3.5 text-[#59F6DB]" />
                      <span>{lang === 'en' ? 'Guide' : 'Guida'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('legale')}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#080E1B] border border-[#59F6DB]/20 hover:border-[#59F6DB]/50 text-xs font-medium text-[#A3B4CD] hover:text-[#F1F6FF] inline-flex items-center justify-center gap-1.5"
                    >
                      <Scale className="h-3.5 w-3.5 text-[#59F6DB]" />
                      <span>{t.nav.legale.shortLabel}</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Universal Referral Invite Modal (Accessible to Every Visitor & Signed-In User) */}
        <AnimatePresence>
          {inviteModalOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                lang === 'en'
                  ? 'Invite friends to APM Trading Lab'
                  : lang === 'es'
                    ? 'Invitar amigos a APM Trading Lab'
                    : 'Invita persone su APM Trading Lab'
              }
              className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 overflow-hidden overscroll-contain"
            >
              <motion.div
                key="invite-modal-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                onClick={() => setInviteModalOpen(false)}
                className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
                aria-hidden="true"
              />
              <motion.div
                key="invite-modal-card"
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.5rem)] flex flex-col rounded-2xl bg-[#0E1728] border border-[#59F6DB]/25 shadow-2xl overflow-hidden"
              >
                <div className="shrink-0 flex items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-4 border-b border-white/[0.08] bg-[#0E1728]">
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-semibold text-[#F1F6FF] leading-snug">
                      {lang === 'en'
                        ? 'Invite People to APM Trading Lab'
                        : lang === 'es'
                          ? 'Invita Personas a APM Trading Lab'
                          : 'Invita Persone su APM Trading Lab'}
                    </h2>
                    <p className="text-xs text-[#A3B4CD] mt-0.5 leading-relaxed">
                      {lang === 'en'
                        ? 'Share your personal link directly via copy, WhatsApp, Telegram, X, or email.'
                        : lang === 'es'
                          ? 'Comparte tu enlace personal por copia directa, WhatsApp, Telegram, X o email.'
                          : 'Condividi subito il tuo link personale tramite copia, WhatsApp, Telegram, X o email.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setInviteModalOpen(false);
                        navigateTo('referral');
                      }}
                      className="mt-1.5 text-[11px] font-semibold text-[#59F6DB] hover:text-white underline underline-offset-4 transition-colors"
                    >
                      {lang === 'en'
                        ? 'Open full Invite Friends page →'
                        : lang === 'es'
                          ? 'Abrir página completa de Invitar →'
                          : 'Apri pagina completa Invita Amici →'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInviteModalOpen(false)}
                    aria-label={t.closeMenuAria}
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/50 text-[#A3B4CD] hover:text-white inline-flex items-center justify-center shrink-0 transition-colors"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div
                  className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin px-3.5 py-3.5 sm:px-6 sm:py-5"
                  style={{ WebkitOverflowScrolling: 'touch' }}
                >
                  <ReferralInviteCard
                    referralCode={activeUserReferralCode}
                    userUid={authUser?.uid ?? null}
                    userDisplayName={userProfile?.displayName ?? authUser?.displayName ?? null}
                    userEmail={authUser?.email ?? null}
                    referredByCode={incomingReferralCode}
                    lang={lang}
                    onOpenPremium={() => {
                      setInviteModalOpen(false);
                      navigateTo('premium');
                    }}
                    onSignInToTrack={
                      !authUser
                        ? () => {
                            setInviteModalOpen(false);
                            openRegistration('referral_modal');
                          }
                        : undefined
                    }
                  />
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* MT5-Style Categorized Symbol Search & Folder Browser Modal */}
        <MarketSearchModal
          isOpen={searchModalOpen}
          onClose={() => setSearchModalOpen(false)}
          assets={accessibleAllAssets}
          selectedSymbol={safeSelectedAsset.symbol}
          onSelectAsset={setSelectedAsset}
          lang={lang}
        />

        {/* Official MIDAS MARKET Signal Room Modal (Telegram Bot Onboarding & Verification) */}
        <TelegramSignalRoomModal
          open={signalRoomOpen}
          onClose={() => setSignalRoomOpen(false)}
          socialLinks={socialLinks}
          lang={lang}
          isOwner={isOwner}
          onOpenOwnerSettings={() => navigateTo('impostazioni')}
        />

        {/* User Ratings & Constructive Ideas Feedback Box */}
        <FeedbackBoxModal
          open={feedbackModalOpen}
          onClose={() => setFeedbackModalOpen(false)}
          lang={lang}
          activeSection={activeSection}
          initialRating={feedbackInitialRating}
          defaultAuthorName={userProfile?.displayName ?? ''}
        />

        {/* Seasonal Christmas Gift Modal (auto-expires after Dec 31, 2026) */}
        <ChristmasGiftModal
          open={christmasGiftOpen}
          isAuthenticated={Boolean(authUser)}
          lang={lang}
          onClose={() => setChristmasGiftOpen(false)}
          onStartGoogleRegister={openRegistration}
          onOpenReferral={() => navigateTo('referral')}
        />

        {/* Non-Intrusive Contextual Guest Conversion Dock (Endowed Progress + 24h Snooze) */}
        <SmartSignupDock
          visible={showSmartSignupDock}
          activeSection={activeSection}
          state={guestIncentive}
          lang={lang}
          onStartRegistration={openRegistration}
          onDismiss={handleDismissSmartDock}
        />
      </div>
    </MotionConfig>
  );
}
