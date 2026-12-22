import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type { AppLaunchConfig, AssetClass, UnlockableSection } from '../types/trading';
import {
  DEFAULT_LAUNCH_CONFIG,
  sanitizeLaunchConfig,
} from '../utils/accessControl';
import { isOwnerAdmin } from '../utils/admin';

const LOCAL_LAUNCH_CONFIG_KEY = 'apm_launch_config_v1';

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function loadCachedLaunchConfig(): AppLaunchConfig {
  try {
    const raw = window.localStorage.getItem(LOCAL_LAUNCH_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_LAUNCH_CONFIG };
    return sanitizeLaunchConfig(JSON.parse(raw) as Record<string, unknown>);
  } catch {
    return { ...DEFAULT_LAUNCH_CONFIG };
  }
}

function saveCachedLaunchConfig(config: AppLaunchConfig): void {
  try {
    window.localStorage.setItem(LOCAL_LAUNCH_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function subscribeLaunchConfig(
  onUpdate: (config: AppLaunchConfig) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'app_config/launch';
  const ref = doc(db, 'app_config', 'launch');

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        const fallback = { ...DEFAULT_LAUNCH_CONFIG };
        saveCachedLaunchConfig(fallback);
        onUpdate(fallback);
        return;
      }
      const data = snap.data();
      const normalized = sanitizeLaunchConfig({
        ...data,
        updatedAtIso: toIsoString(data.updatedAt),
      });
      saveCachedLaunchConfig(normalized);
      onUpdate(normalized);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      if (error.message.toLowerCase().includes('permission')) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          // Non-fatal fallback to cached/default config
        }
      }
    }
  );
}

export interface SaveLaunchConfigInput {
  fullLaunch: boolean;
  unlockedSections: UnlockableSection[];
  unlockedMarkets: AssetClass[];
}

export async function saveLaunchConfig(
  input: SaveLaunchConfigInput
): Promise<AppLaunchConfig> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized: only verified owner can update launch settings.');
  }

  const sanitized = sanitizeLaunchConfig(input);
  const updatedBy = (auth.currentUser?.email ?? 'alex.p.minea@gmail.com')
    .trim()
    .toLowerCase()
    .slice(0, 160);
  const path = 'app_config/launch';

  const payload = {
    id: 'launch' as const,
    fullLaunch: sanitized.fullLaunch,
    unlockedSections: sanitized.unlockedSections,
    unlockedMarkets: sanitized.unlockedMarkets,
    updatedBy,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'app_config', 'launch'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  const nextConfig: AppLaunchConfig = {
    ...sanitized,
    updatedBy,
    updatedAtIso: new Date().toISOString(),
  };
  saveCachedLaunchConfig(nextConfig);
  return nextConfig;
}
