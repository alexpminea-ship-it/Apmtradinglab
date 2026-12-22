import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DATA_SYNC_EVENT,
  emitDataSync,
  shouldNotifyForSyncKey,
  subscribeDataSync,
  SYNC_KEYS,
} from './dataSyncBus.ts';

test('shouldNotifyForSyncKey filters watched keys and handles storage clear', () => {
  const watched = [SYNC_KEYS.pretradeChecklist, SYNC_KEYS.journal];
  assert.equal(shouldNotifyForSyncKey(watched, SYNC_KEYS.pretradeChecklist), true);
  assert.equal(shouldNotifyForSyncKey(watched, SYNC_KEYS.journal), true);
  assert.equal(shouldNotifyForSyncKey(watched, SYNC_KEYS.christmasKit), false);
  assert.equal(shouldNotifyForSyncKey(watched, undefined), false);
  assert.equal(shouldNotifyForSyncKey(watched, ''), false);
  assert.equal(shouldNotifyForSyncKey(watched, null), true);
});

test('emitDataSync and subscribeDataSync propagate matching same-tab and cross-tab events', () => {
  const listeners = new Map<string, Set<(ev: unknown) => void>>();
  const prevWindow = (globalThis as { window?: unknown }).window;

  const mockWindow = {
    addEventListener(type: string, fn: (ev: unknown) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (ev: unknown) => void) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(ev: { type: string; detail?: unknown }) {
      listeners.get(ev.type)?.forEach((fn) => fn(ev));
      return true;
    },
  };

  (globalThis as { window?: unknown }).window = mockWindow;

  try {
    const seen: Array<string | null> = [];
    const unsubscribe = subscribeDataSync(
      [SYNC_KEYS.pretradeChecklist, SYNC_KEYS.academyProgress],
      (k) => seen.push(k)
    );

    emitDataSync(SYNC_KEYS.pretradeChecklist);
    emitDataSync(SYNC_KEYS.christmasKit); // unrelated, ignored
    mockWindow.dispatchEvent({ type: 'storage', key: SYNC_KEYS.academyProgress } as unknown as {
      type: string;
    });
    mockWindow.dispatchEvent({ type: 'storage', key: null } as unknown as { type: string });

    assert.deepEqual(seen, [
      SYNC_KEYS.pretradeChecklist,
      SYNC_KEYS.academyProgress,
      null,
    ]);

    unsubscribe();
    emitDataSync(SYNC_KEYS.pretradeChecklist);
    assert.equal(seen.length, 3);
    assert.equal(DATA_SYNC_EVENT, 'apm:data-sync');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
