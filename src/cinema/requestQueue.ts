export type RequestPriority = 'high' | 'low';

export interface SchedulerOptions {
  maxConcurrency?: number;
  minSpacingMs?: number;
  now?: () => number;
  scheduleTimer?: (fn: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
}

interface PendingTask {
  key: string;
  priority: RequestPriority;
  run: (done: () => void) => void;
}

export interface RequestScheduler {
  enqueue: (key: string, run: (done: () => void) => void, priority?: RequestPriority) => boolean;
  getStats: () => { inFlight: number; queued: number; started: number };
  clearPending: () => void;
}

/**
 * Pure, testable concurrency & spacing throttle designed for shared hosts
 * like ByetHost that rate-limit bursts of simultaneous HTTP requests.
 */
export function createRequestScheduler(options: SchedulerOptions = {}): RequestScheduler {
  const maxConcurrency = Math.max(1, options.maxConcurrency ?? 2);
  const minSpacingMs = Math.max(0, options.minSpacingMs ?? 140);
  const now = options.now ?? (() => Date.now());
  const scheduleTimer =
    options.scheduleTimer ?? ((fn: () => void, delayMs: number) => setTimeout(fn, delayMs));
  const clearTimer = options.clearTimer ?? ((id: ReturnType<typeof setTimeout>) => clearTimeout(id));

  const highQueue: PendingTask[] = [];
  const lowQueue: PendingTask[] = [];
  const queuedOrActive = new Set<string>();
  let inFlight = 0;
  let started = 0;
  let lastLaunchAt = -Infinity;
  let spacingTimer: ReturnType<typeof setTimeout> | null = null;
  let isPumping = false;

  const pump = () => {
    if (isPumping) return;
    isPumping = true;
    try {
      if (spacingTimer !== null) {
        clearTimer(spacingTimer);
        spacingTimer = null;
      }

      while (inFlight < maxConcurrency) {
        const next = highQueue.shift() ?? lowQueue.shift();
        if (!next) return;

        const elapsed = now() - lastLaunchAt;
        if (minSpacingMs > 0 && elapsed < minSpacingMs) {
          // Put back at front of its queue and wait remaining spacing window
          if (next.priority === 'high') {
            highQueue.unshift(next);
          } else {
            lowQueue.unshift(next);
          }
          const waitMs = Math.max(1, Math.ceil(minSpacingMs - elapsed));
          spacingTimer = scheduleTimer(() => {
            spacingTimer = null;
            pump();
          }, waitMs);
          return;
        }

        inFlight += 1;
        started += 1;
        lastLaunchAt = now();

        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          inFlight = Math.max(0, inFlight - 1);
          queuedOrActive.delete(next.key);
          pump();
        };

        try {
          next.run(done);
        } catch {
          done();
        }
      }
    } finally {
      isPumping = false;
    }
  };

  const enqueue = (
    key: string,
    run: (done: () => void) => void,
    priority: RequestPriority = 'high',
  ): boolean => {
    if (queuedOrActive.has(key)) {
      if (priority === 'high') {
        const idx = lowQueue.findIndex((item) => item.key === key);
        if (idx >= 0) {
          const [promoted] = lowQueue.splice(idx, 1);
          promoted.priority = 'high';
          highQueue.push(promoted);
        }
      }
      return false;
    }
    queuedOrActive.add(key);
    const task: PendingTask = { key, priority, run };
    if (priority === 'high') {
      highQueue.push(task);
    } else {
      lowQueue.push(task);
    }
    pump();
    return true;
  };

  const clearPending = () => {
    for (const item of highQueue) queuedOrActive.delete(item.key);
    for (const item of lowQueue) queuedOrActive.delete(item.key);
    highQueue.length = 0;
    lowQueue.length = 0;
    if (spacingTimer !== null) {
      clearTimer(spacingTimer);
      spacingTimer = null;
    }
  };

  return {
    enqueue,
    getStats: () => ({
      inFlight,
      queued: highQueue.length + lowQueue.length,
      started,
    }),
    clearPending,
  };
}

export interface ThrottledImageLoaderOptions {
  maxConcurrency?: number;
  minSpacingMs?: number;
  retryDelayMs?: number;
  maxRetries?: number;
  cooldownAfterExhaustMs?: number;
  timeoutMs?: number;
  maxCacheEntries?: number;
  now?: () => number;
  createImage?: () => HTMLImageElement;
}

export interface ThrottledImageLoader {
  request: (url: string, priority?: RequestPriority) => HTMLImageElement | null;
  getCached: (url: string) => HTMLImageElement | null;
  getFailureCount: (url: string) => number;
  dispose: () => void;
}

interface FailureRecord {
  count: number;
  nextAllowedAt: number;
}

/**
 * Browser image loader backed by createRequestScheduler.
 * Never fires more than `maxConcurrency` simultaneous image requests, enforces
 * a polite delay between launches, applies exponential backoff on failures (zero 60fps retry storms),
 * recovers cleanly from stalled/hung requests via timeout, and caps decoded image cache size.
 */
export function createThrottledImageLoader(
  options: ThrottledImageLoaderOptions = {},
): ThrottledImageLoader {
  const retryDelayMs = Math.max(100, options.retryDelayMs ?? 1200);
  const maxRetries = Math.max(0, options.maxRetries ?? 2);
  const cooldownAfterExhaustMs = Math.max(1000, options.cooldownAfterExhaustMs ?? 45000);
  const timeoutMs = Math.max(500, options.timeoutMs ?? 12000);
  const maxCacheEntries = Math.max(6, options.maxCacheEntries ?? 44);
  const now = options.now ?? (() => Date.now());
  const createImage = options.createImage ?? (() => new Image());

  const scheduler = createRequestScheduler({
    maxConcurrency: options.maxConcurrency ?? 2,
    minSpacingMs: options.minSpacingMs ?? 150,
    now,
  });

  const loadedImages = new Map<string, HTMLImageElement>();
  const failures = new Map<string, FailureRecord>();
  const activeImages = new Set<HTMLImageElement>();
  const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  let disposed = false;

  const touchCache = (url: string, img: HTMLImageElement) => {
    loadedImages.delete(url);
    loadedImages.set(url, img);
    while (loadedImages.size > maxCacheEntries) {
      const oldestKey = loadedImages.keys().next().value;
      if (oldestKey === undefined) break;
      loadedImages.delete(oldestKey);
    }
  };

  const scheduleImageLoad = (url: string, priority: RequestPriority) => {
    if (disposed || !url || loadedImages.has(url)) return;

    const failInfo = failures.get(url);
    if (failInfo && now() < failInfo.nextAllowedAt) {
      return;
    }

    scheduler.enqueue(
      url,
      (done) => {
        if (disposed) {
          done();
          return;
        }
        const img = createImage();
        img.decoding = 'async';
        activeImages.add(img);

        let settled = false;
        let timeoutId: ReturnType<typeof setTimeout> | null = null;

        const finishOnce = () => {
          if (settled) return false;
          settled = true;
          activeImages.delete(img);
          if (timeoutId !== null) {
            clearTimeout(timeoutId);
            pendingTimers.delete(timeoutId);
            timeoutId = null;
          }
          img.removeEventListener('load', onLoad);
          img.removeEventListener('error', onError);
          done();
          return true;
        };

        const recordFailure = () => {
          const prev = failures.get(url);
          const nextCount = (prev ? prev.count : 0) + 1;
          const backoffMs =
            nextCount > maxRetries
              ? cooldownAfterExhaustMs
              : retryDelayMs * Math.pow(2, nextCount - 1);
          failures.set(url, {
            count: nextCount,
            nextAllowedAt: now() + backoffMs,
          });
        };

        const onLoad = () => {
          if (!finishOnce()) return;
          if (!disposed && img.naturalWidth > 0 && img.naturalHeight > 0) {
            failures.delete(url);
            touchCache(url, img);
          } else if (!disposed) {
            recordFailure();
          }
        };

        const onError = () => {
          if (!finishOnce()) return;
          if (!disposed) {
            recordFailure();
          }
        };

        timeoutId = setTimeout(() => {
          if (!finishOnce()) return;
          try {
            img.src = '';
          } catch {
            // Ignore abort cleanup error
          }
          if (!disposed) {
            recordFailure();
          }
        }, timeoutMs);
        pendingTimers.add(timeoutId);

        img.addEventListener('load', onLoad);
        img.addEventListener('error', onError);
        img.src = url;
      },
      priority,
    );
  };

  const request = (url: string, priority: RequestPriority = 'high'): HTMLImageElement | null => {
    const ready = loadedImages.get(url);
    if (ready && ready.complete && ready.naturalWidth > 0) {
      touchCache(url, ready);
      return ready;
    }
    scheduleImageLoad(url, priority);
    return null;
  };

  const getCached = (url: string): HTMLImageElement | null => {
    const ready = loadedImages.get(url);
    return ready && ready.complete && ready.naturalWidth > 0 ? ready : null;
  };

  const getFailureCount = (url: string): number => failures.get(url)?.count ?? 0;

  const dispose = () => {
    disposed = true;
    scheduler.clearPending();
    for (const t of pendingTimers) clearTimeout(t);
    pendingTimers.clear();
    for (const img of activeImages) {
      try {
        img.src = '';
      } catch {
        // Ignore abort cleanup error
      }
    }
    activeImages.clear();
    loadedImages.clear();
    failures.clear();
  };

  return { request, getCached, getFailureCount, dispose };
}
