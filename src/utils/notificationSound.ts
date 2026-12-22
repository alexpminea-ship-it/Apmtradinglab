export type NotificationSoundKind = 'chime' | 'owner_alert' | 'test';

const SOUND_STORAGE_PREFIX = 'apm_notifications_sound_v1:';

let sharedAudioCtx: AudioContext | null = null;
let unlockListenersAttached = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx) return sharedAudioCtx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    sharedAudioCtx = new Ctor();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function getNotificationSoundStorageKey(userUid?: string | null): string {
  const safe = userUid && userUid.trim() ? userUid.trim().slice(0, 64) : 'guest';
  return `${SOUND_STORAGE_PREFIX}${safe}`;
}

export function readNotificationSoundEnabled(
  userUid: string | null | undefined,
  defaultEnabled: boolean
): boolean {
  if (typeof window === 'undefined') return defaultEnabled;
  try {
    const raw = window.localStorage.getItem(getNotificationSoundStorageKey(userUid));
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
    return defaultEnabled;
  } catch {
    return defaultEnabled;
  }
}

export function saveNotificationSoundEnabled(
  userUid: string | null | undefined,
  enabled: boolean
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getNotificationSoundStorageKey(userUid),
      enabled ? '1' : '0'
    );
  } catch {
    // ignore storage errors
  }
}

/**
 * Unlocks the Web Audio context after the first user interaction so later
 * real-time Firestore alerts can play chimes without autoplay rejection.
 */
export function attachAudioUnlockListeners(): void {
  if (typeof window === 'undefined' || unlockListenersAttached) return;
  unlockListenersAttached = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

interface ToneNote {
  freq: number;
  startSec: number;
  durationSec: number;
  gainPeak: number;
  type: OscillatorType;
}

const SOUND_PATTERNS: Record<NotificationSoundKind, ToneNote[]> = {
  // Subtle two-note confirmation for standard users
  chime: [
    { freq: 659.25, startSec: 0, durationSec: 0.14, gainPeak: 0.08, type: 'sine' },
    { freq: 880, startSec: 0.1, durationSec: 0.22, gainPeak: 0.09, type: 'sine' },
  ],
  // Distinct warm ascending three-note chime for Owner live events
  owner_alert: [
    { freq: 587.33, startSec: 0, durationSec: 0.13, gainPeak: 0.11, type: 'triangle' },
    { freq: 880, startSec: 0.1, durationSec: 0.16, gainPeak: 0.12, type: 'sine' },
    { freq: 1174.66, startSec: 0.21, durationSec: 0.3, gainPeak: 0.11, type: 'sine' },
  ],
  // Crisp single ping when toggling sound ON
  test: [
    { freq: 783.99, startSec: 0, durationSec: 0.16, gainPeak: 0.09, type: 'sine' },
  ],
};

export function playNotificationSound(kind: NotificationSoundKind = 'chime'): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const notes = SOUND_PATTERNS[kind];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, now + note.startSec);

      gain.gain.setValueAtTime(0.0001, now + note.startSec);
      gain.gain.linearRampToValueAtTime(note.gainPeak, now + note.startSec + 0.015);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.startSec + note.durationSec
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.startSec);
      osc.stop(now + note.startSec + note.durationSec + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}

export function shouldPlayNotificationSound(params: {
  soundEnabled: boolean;
  initialHydrated: boolean;
  incomingIds: string[];
  knownIds: Set<string>;
}): boolean {
  if (!params.soundEnabled || !params.initialHydrated) return false;
  return params.incomingIds.some((id) => !params.knownIds.has(id));
}
