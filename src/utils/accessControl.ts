import type {
  AppLaunchConfig,
  AppSection,
  AssetClass,
  MarketAsset,
  MarketCategory,
  UnlockableSection,
} from '../types/trading';

export const ALL_UNLOCKABLE_SECTIONS: UnlockableSection[] = [
  'analisi',
  'calcolatore',
  'strategia',
  'journal',
  'social',
  'academy',
  'broker',
];

export const ALL_MARKET_CLASSES: AssetClass[] = [
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
];

export const DEFAULT_LAUNCH_CONFIG: AppLaunchConfig = {
  id: 'launch',
  fullLaunch: false,
  unlockedSections: ['analisi', 'academy', 'social'],
  unlockedMarkets: ['Forex', 'Metalli'],
  updatedBy: 'alex.p.minea@gmail.com',
  updatedAtIso: new Date(0).toISOString(),
};

export interface AccessContext {
  isOwner: boolean;
  isDelegatedViewer?: boolean;
  hasPrelaunchAccess: boolean;
  launchConfig: AppLaunchConfig;
}

const ALWAYS_OPEN_SECTIONS = new Set<AppSection>([
  'dashboard',
  'waitlist',
  'academy',
  'calcolatore',
  'broker',
  'bot_preview',
  'referral',
  'premium',
  'account',
  'legale',
]);

export function canAccessSection(
  section: AppSection,
  ctx: AccessContext
): boolean {
  const hasFullAccess = ctx.isOwner || Boolean(ctx.isDelegatedViewer);
  if (section === 'impostazioni') {
    return ctx.isOwner;
  }
  if (section === 'owner' || section === 'bot') {
    return hasFullAccess;
  }
  if (hasFullAccess) {
    return true;
  }
  if (ALWAYS_OPEN_SECTIONS.has(section)) {
    return true;
  }
  if (ctx.launchConfig.fullLaunch) {
    return true;
  }
  if (!ctx.hasPrelaunchAccess) {
    return false;
  }
  return ctx.launchConfig.unlockedSections.includes(
    section as UnlockableSection
  );
}

export function canAccessMarket(
  market: MarketCategory,
  ctx: AccessContext
): boolean {
  if (ctx.isOwner || ctx.isDelegatedViewer || ctx.launchConfig.fullLaunch) {
    return true;
  }
  if (!ctx.hasPrelaunchAccess) {
    return false;
  }
  if (market === 'Tutti') {
    return ctx.launchConfig.unlockedMarkets.length > 0;
  }
  return ctx.launchConfig.unlockedMarkets.includes(market);
}

export function filterAssetsByLaunchAccess(
  assets: MarketAsset[],
  ctx: AccessContext
): MarketAsset[] {
  if (ctx.isOwner || ctx.isDelegatedViewer || ctx.launchConfig.fullLaunch) {
    return assets;
  }
  if (!ctx.hasPrelaunchAccess) {
    return [];
  }
  const allowed = new Set<AssetClass>(ctx.launchConfig.unlockedMarkets);
  return assets.filter((asset) => allowed.has(asset.category));
}

export function sanitizeLaunchConfig(
  raw: Partial<AppLaunchConfig> | Record<string, unknown> | null | undefined
): AppLaunchConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_LAUNCH_CONFIG };
  }

  const data = raw as Record<string, unknown>;
  const fullLaunch =
    typeof data.fullLaunch === 'boolean'
      ? data.fullLaunch
      : DEFAULT_LAUNCH_CONFIG.fullLaunch;

  const validSectionsSet = new Set<string>(ALL_UNLOCKABLE_SECTIONS);
  const unlockedSections = Array.isArray(data.unlockedSections)
    ? (Array.from(
        new Set(
          data.unlockedSections.filter(
            (s): s is UnlockableSection =>
              typeof s === 'string' && validSectionsSet.has(s)
          )
        )
      ).slice(0, ALL_UNLOCKABLE_SECTIONS.length) as UnlockableSection[])
    : [...DEFAULT_LAUNCH_CONFIG.unlockedSections];

  const validMarketsSet = new Set<string>(ALL_MARKET_CLASSES);
  const unlockedMarkets = Array.isArray(data.unlockedMarkets)
    ? (Array.from(
        new Set(
          data.unlockedMarkets.filter(
            (m): m is AssetClass =>
              typeof m === 'string' && validMarketsSet.has(m)
          )
        )
      ).slice(0, ALL_MARKET_CLASSES.length) as AssetClass[])
    : [...DEFAULT_LAUNCH_CONFIG.unlockedMarkets];

  return {
    id: 'launch',
    fullLaunch,
    unlockedSections,
    unlockedMarkets,
    updatedBy:
      typeof data.updatedBy === 'string' && data.updatedBy.trim()
        ? data.updatedBy.trim().slice(0, 160)
        : DEFAULT_LAUNCH_CONFIG.updatedBy,
    updatedAtIso:
      typeof data.updatedAtIso === 'string'
        ? data.updatedAtIso
        : new Date().toISOString(),
  };
}
