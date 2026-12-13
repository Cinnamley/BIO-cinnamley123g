import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequestScheduler, createThrottledImageLoader } from './requestQueue';

test('request scheduler enforces maxConcurrency and deduplicates keys', () => {
  let nowMs = 1000;
  const launches: string[] = [];
  const finishFns: Array<() => void> = [];
  let maxObservedConcurrency = 0;
  let active = 0;

  const scheduler = createRequestScheduler({
    maxConcurrency: 2,
    minSpacingMs: 0,
    now: () => nowMs,
  });

  const submit = (key: string, priority: 'high' | 'low' = 'high') =>
    scheduler.enqueue(
      key,
      (done) => {
        active += 1;
        maxObservedConcurrency = Math.max(maxObservedConcurrency, active);
        launches.push(key);
        finishFns.push(() => {
          active -= 1;
          done();
        });
      },
      priority,
    );

  assert.equal(submit('img-1'), true);
  assert.equal(submit('img-1'), false, 'duplicate key should not re-enqueue');
  assert.equal(submit('img-2'), true);
  assert.equal(submit('img-3', 'low'), true);
  assert.equal(submit('img-4', 'high'), true);

  assert.deepEqual(launches, ['img-1', 'img-2']);
  assert.equal(maxObservedConcurrency, 2);
  assert.equal(scheduler.getStats().queued, 2);

  // Completing img-1 should launch high-priority img-4 before low-priority img-3
  finishFns.shift()!();
  assert.deepEqual(launches, ['img-1', 'img-2', 'img-4']);
  assert.equal(maxObservedConcurrency, 2);

  finishFns.shift()!();
  assert.deepEqual(launches, ['img-1', 'img-2', 'img-4', 'img-3']);
  assert.equal(maxObservedConcurrency, 2);

  while (finishFns.length > 0) finishFns.shift()!();
  assert.equal(scheduler.getStats().inFlight, 0);
  assert.equal(scheduler.getStats().queued, 0);
});

test('request scheduler enforces polite minSpacingMs between launches for ByetHost protection', () => {
  let nowMs = 0;
  const scheduled: Array<{ at: number; fn: () => void }> = [];
  const launchTimes: Array<{ key: string; at: number }> = [];

  const scheduler = createRequestScheduler({
    maxConcurrency: 2,
    minSpacingMs: 150,
    now: () => nowMs,
    scheduleTimer: (fn, delayMs) => {
      const entry = { at: nowMs + delayMs, fn };
      scheduled.push(entry);
      return entry as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimer: (id) => {
      const idx = scheduled.indexOf(id as unknown as { at: number; fn: () => void });
      if (idx >= 0) scheduled.splice(idx, 1);
    },
  });

  const enqueueImmediateFinish = (key: string) => {
    scheduler.enqueue(key, (done) => {
      launchTimes.push({ key, at: nowMs });
      done();
    });
  };

  enqueueImmediateFinish('a');
  enqueueImmediateFinish('b');
  enqueueImmediateFinish('c');

  // Only 'a' should launch at t=0; 'b' must wait >= 150ms
  assert.deepEqual(launchTimes, [{ key: 'a', at: 0 }]);
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0].at, 150);

  // Advance clock to 150ms -> 'b' launches, 'c' scheduled for 300ms
  nowMs = 150;
  scheduled.shift()!.fn();
  assert.deepEqual(launchTimes, [
    { key: 'a', at: 0 },
    { key: 'b', at: 150 },
  ]);
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0].at, 300);

  // Advance clock to 300ms -> 'c' launches
  nowMs = 300;
  scheduled.shift()!.fn();
  assert.deepEqual(launchTimes, [
    { key: 'a', at: 0 },
    { key: 'b', at: 150 },
    { key: 'c', at: 300 },
  ]);
});

interface MockImage {
  src: string;
  decoding: string;
  complete: boolean;
  naturalWidth: number;
  naturalHeight: number;
  addEventListener: (event: string, cb: () => void) => void;
  removeEventListener: (event: string, cb: () => void) => void;
  trigger: (event: 'load' | 'error') => void;
}

function createMockImageFactory() {
  const created: MockImage[] = [];
  const factory = () => {
    const listeners = new Map<string, Set<() => void>>();
    const img: MockImage = {
      src: '',
      decoding: '',
      complete: false,
      naturalWidth: 0,
      naturalHeight: 0,
      addEventListener(event, cb) {
        let set = listeners.get(event);
        if (!set) {
          set = new Set();
          listeners.set(event, set);
        }
        set.add(cb);
      },
      removeEventListener(event, cb) {
        listeners.get(event)?.delete(cb);
      },
      trigger(event) {
        if (event === 'load') img.complete = true;
        const set = listeners.get(event);
        if (!set) return;
        for (const cb of [...set]) cb();
      },
    };
    created.push(img);
    return img as unknown as HTMLImageElement;
  };
  return { created, factory };
}

test('createThrottledImageLoader applies exponential backoff and exhaustion cooldown instead of 60fps retry storms', () => {
  let nowMs = 1000;
  const { created, factory } = createMockImageFactory();
  const loader = createThrottledImageLoader({
    maxConcurrency: 2,
    minSpacingMs: 0,
    retryDelayMs: 1000,
    maxRetries: 2,
    cooldownAfterExhaustMs: 30000,
    now: () => nowMs,
    createImage: factory,
  });

  // Initial request fails
  assert.equal(loader.request('/media/missing.png'), null);
  assert.equal(created.length, 1);
  created[0].trigger('error');
  assert.equal(loader.getFailureCount('/media/missing.png'), 1);

  // Calling request() repeatedly during backoff (60fps render loop) must NOT fire new requests
  for (let i = 0; i < 60; i++) {
    nowMs += 16;
    assert.equal(loader.request('/media/missing.png'), null);
  }
  assert.equal(created.length, 1);

  // After 1000ms retryDelayMs, 2nd attempt allowed
  nowMs = 2001;
  loader.request('/media/missing.png');
  assert.equal(created.length, 2);
  created[1].trigger('error');
  assert.equal(loader.getFailureCount('/media/missing.png'), 2);

  // Backoff doubled to 2000ms: still blocked at +1500ms
  nowMs = 3500;
  loader.request('/media/missing.png');
  assert.equal(created.length, 2);

  // Allowed at +2000ms -> 3rd failure exceeds maxRetries (2), enters 30s cooldown
  nowMs = 4002;
  loader.request('/media/missing.png');
  assert.equal(created.length, 3);
  created[2].trigger('error');
  assert.equal(loader.getFailureCount('/media/missing.png'), 3);

  // Blocked throughout 30s exhaustion cooldown
  nowMs = 33000;
  loader.request('/media/missing.png');
  assert.equal(created.length, 3);

  // Allowed again after 30s cooldown elapses
  nowMs = 34003;
  loader.request('/media/missing.png');
  assert.equal(created.length, 4);

  loader.dispose();
});

test('createThrottledImageLoader evicts oldest entries cleanly when LRU maxCacheEntries is exceeded', () => {
  const { created, factory } = createMockImageFactory();
  const loader = createThrottledImageLoader({
    maxConcurrency: 4,
    minSpacingMs: 0,
    maxCacheEntries: 6,
    createImage: factory,
  });

  for (let i = 0; i < 8; i++) {
    loader.request(`/media/img-${i}.png`);
    const img = created[i];
    img.naturalWidth = 640;
    img.naturalHeight = 360;
    img.trigger('load');
  }

  assert.equal(loader.getCached('/media/img-0.png'), null);
  assert.equal(loader.getCached('/media/img-1.png'), null);
  assert.notEqual(loader.getCached('/media/img-2.png'), null);
  assert.notEqual(loader.getCached('/media/img-7.png'), null);

  loader.dispose();
});

test('createThrottledImageLoader recovers concurrency slot when an image request times out', async () => {
  const { created, factory } = createMockImageFactory();
  const loader = createThrottledImageLoader({
    maxConcurrency: 1,
    minSpacingMs: 0,
    timeoutMs: 500,
    createImage: factory,
  });

  loader.request('/media/hung.png');
  loader.request('/media/next.png');
  assert.equal(created.length, 1, 'second image waits while concurrency=1 slot is occupied');

  // Wait for 500ms timeout to abort hung request and free the slot
  await new Promise((resolve) => setTimeout(resolve, 560));

  assert.equal(created[0].src, '', 'hung image src should be cleared on timeout');
  assert.equal(loader.getFailureCount('/media/hung.png'), 1);
  assert.equal(created.length, 2, 'next image should launch once timed-out slot is released');

  loader.dispose();
});
