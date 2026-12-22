export const DATA_SYNC_EVENT = 'apm:data-sync';

export const SYNC_KEYS = {
  language: 'apm_language_v1',
  strategies: 'apm_strategies_v1',
  journal: 'apm_journal_v1',
  accounts: 'apm_trading_accounts_v1',
  partners: 'apm_partners_v2',
  checklist: 'apm_checklist_v1',
  pretradeChecklist: 'apm_pretrade_checklist_v1',
  academyProgress: 'apm_academy_progress_v1',
  tradingPlan: 'apm_trading_plan_v1',
  priceAlerts: 'apm_price_alerts_v1',
  socialLinks: 'apm_trading_lab_social_links_v1',
  christmasKit: 'apm_christmas_kit_2026_v1',
  guestIncentive: 'apm_guest_incentive_v1',
} as const;

export type SyncKey = (typeof SYNC_KEYS)[keyof typeof SYNC_KEYS];

export interface DataSyncEventDetail {
  key: string;
  ts: number;
}

/**
 * Pure key matcher used by both same-tab custom events and cross-tab storage events.
 * Returning true for `key === null` matches `localStorage.clear()`.
 */
export function shouldNotifyForSyncKey(
  watchedKeys: ReadonlyArray<string>,
  changedKey: string | null | undefined
): boolean {
  if (changedKey === null) return true;
  if (!changedKey) return false;
  return watchedKeys.includes(changedKey);
}

/**
 * Broadcasts a local state update to other mounted components in the same tab.
 * (Browser `storage` events already broadcast writes to other tabs automatically.)
 */
export function emitDataSync(key: string): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
    return;
  }
  try {
    const detail: DataSyncEventDetail = { key, ts: Date.now() };
    window.dispatchEvent(new CustomEvent<DataSyncEventDetail>(DATA_SYNC_EVENT, { detail }));
  } catch {
    // Ignore in restricted environments
  }
}

/**
 * Subscribes to both same-tab (`apm:data-sync`) and cross-tab (`storage`) updates
 * for the given localStorage keys. Returns an unsubscribe cleanup function.
 */
export function subscribeDataSync(
  watchedKeys: ReadonlyArray<string>,
  onChange: (changedKey: string | null) => void
): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }

  const handleCustom = (ev: Event) => {
    const detail = (ev as CustomEvent<DataSyncEventDetail | undefined>).detail;
    const key = detail?.key;
    if (shouldNotifyForSyncKey(watchedKeys, key)) {
      onChange(key ?? null);
    }
  };

  const handleStorage = (ev: StorageEvent) => {
    if (shouldNotifyForSyncKey(watchedKeys, ev.key)) {
      onChange(ev.key);
    }
  };

  window.addEventListener(DATA_SYNC_EVENT, handleCustom as EventListener);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(DATA_SYNC_EVENT, handleCustom as EventListener);
    window.removeEventListener('storage', handleStorage);
  };
}
