import { useEffect, useRef, useState } from 'react';
import type { ActNumber } from '../cinema/director';
import {
  createInitialPixelCompanion,
  stepPixelCompanion,
  type CinemaTrackId,
  type PixelCompanionState,
} from '../cinema/neoStory';
import { createRequestScheduler } from '../cinema/requestQueue';

const MINI_SPRITE_URLS = [
  './media/neo/mini/bunny_idle.png',
  './media/neo/mini/walking1.png',
  './media/neo/mini/walking2.png',
  './media/neo/mini/walking3.png',
  './media/neo/mini/walking4.png',
  './media/neo/mini/lookL.png',
  './media/neo/mini/lookR.png',
  './media/neo/mini/read.png',
] as const;

const miniSpriteBlobCache = new Map<string, string>();
const miniSpriteRequested = new Set<string>();
const miniSpriteScheduler = createRequestScheduler({
  maxConcurrency: 2,
  minSpacingMs: 120,
});

function warmMiniSprites(onCached: () => void): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  for (const url of MINI_SPRITE_URLS) {
    if (miniSpriteBlobCache.has(url) || miniSpriteRequested.has(url)) continue;
    miniSpriteRequested.add(url);
    miniSpriteScheduler.enqueue(
      url,
      (done) => {
        fetch(url, { cache: 'force-cache' })
          .then((res) => (res.ok ? res.blob() : null))
          .then((blob) => {
            if (blob && typeof URL.createObjectURL === 'function') {
              miniSpriteBlobCache.set(url, URL.createObjectURL(blob));
              onCached();
            }
          })
          .catch(() => {
            // Keep graceful fallback to direct sprite URL
          })
          .finally(done);
      },
      'low',
    );
  }
}

interface MiniPixelCompanionProps {
  playing: boolean;
  act: ActNumber;
  drawerOpen: boolean;
  hidden: boolean;
  beatId?: string;
  trackId?: CinemaTrackId;
  bass?: number;
}

export function MiniPixelCompanion({
  playing,
  act,
  drawerOpen,
  hidden,
  beatId,
  trackId = 'carousel',
  bass = 0,
}: MiniPixelCompanionProps) {
  const [companion, setCompanion] = useState<PixelCompanionState>(() =>
    createInitialPixelCompanion(),
  );
  const [whisperVisible, setWhisperVisible] = useState(false);
  const [, setCacheVersion] = useState(0);
  const controlsRef = useRef({ playing, act, drawerOpen, beatId, trackId, bass });
  const clickQueuedRef = useRef(false);
  const lastWhisperRef = useRef('');

  useEffect(() => {
    controlsRef.current = { playing, act, drawerOpen, beatId, trackId, bass };
  }, [playing, act, drawerOpen, beatId, trackId, bass]);

  useEffect(() => {
    if (hidden) return;
    let alive = true;
    warmMiniSprites(() => {
      if (alive) setCacheVersion((v) => v + 1);
    });
    return () => {
      alive = false;
    };
  }, [hidden]);

  useEffect(() => {
    if (hidden) return;
    let lastMs = performance.now();
    let timer: number | null = null;

    const startLoop = () => {
      if (timer !== null || document.hidden) return;
      lastMs = performance.now();
      timer = window.setInterval(() => {
        if (document.hidden) return;
        const now = performance.now();
        const dt = Math.min(0.1, Math.max(0.016, (now - lastMs) / 1000));
        lastMs = now;
        const clicked = clickQueuedRef.current;
        clickQueuedRef.current = false;
        setCompanion((prev) =>
          stepPixelCompanion(prev, dt, {
            ...controlsRef.current,
            clicked,
          }),
        );
      }, 105);
    };

    const stopLoop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [hidden]);

  useEffect(() => {
    if (!companion.moodText || companion.moodText === lastWhisperRef.current) return;
    lastWhisperRef.current = companion.moodText;
    setWhisperVisible(true);
    const hideTimer = window.setTimeout(() => {
      setWhisperVisible(false);
    }, 2800);
    return () => window.clearTimeout(hideTimer);
  }, [companion.moodText]);

  if (hidden) return null;

  const isOuch = companion.ouchTimer > 0;
  const resolvedSpriteSrc = miniSpriteBlobCache.get(companion.spriteUrl) ?? companion.spriteUrl;

  return (
    <div
      className="neo-pixel-rail"
      data-testid="pixel-companion-rail"
      aria-label="NEODITRONIX Pixel Companion"
    >
      <button
        type="button"
        className={`neo-pixel-actor${isOuch ? ' is-ouch' : ''}${whisperVisible ? ' is-whispering' : ''}`}
        style={{ left: `${companion.xPct}%` }}
        onClick={() => {
          clickQueuedRef.current = false;
          setCompanion((prev) =>
            stepPixelCompanion(prev, 0.016, {
              ...controlsRef.current,
              clicked: true,
            }),
          );
        }}
        title={`${companion.moodText} — click to poke`}
        aria-label={`Mini pixel companion: ${companion.moodText}`}
      >
        <span className="neo-pixel-bubble" aria-hidden="true">
          {companion.moodText}
        </span>
        <img
          src={resolvedSpriteSrc}
          alt="Mini Shiro pixel companion"
          className={`neo-pixel-sprite${companion.dir === -1 && !isOuch ? ' flip-x' : ''}`}
          referrerPolicy="no-referrer"
          draggable={false}
        />
      </button>
    </div>
  );
}
