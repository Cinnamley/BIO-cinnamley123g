import type { CinemaTrackId } from './neoStory';
import { getEpisodeMeta, getTrackPackId } from './hudLayoutModel';
import { STORY_PLAYLIST_ORDER, getPlaylistOrderForPack } from './keepsakeAndQuality';

export interface MediaSessionArtworkItem {
  src: string;
  sizes: string;
  type: string;
}

export interface MediaSessionMetadataPayload {
  title: string;
  artist: string;
  album: string;
  artwork: MediaSessionArtworkItem[];
}

export interface MediaSessionPositionPayload {
  duration: number;
  playbackRate: number;
  position: number;
}

export interface MediaSessionCallbacks {
  onPlay: () => void;
  onPause: () => void;
  onPreviousTrack: () => void;
  onNextTrack: () => void;
  onSeekTo: (sec: number) => void;
  onSeekRelative: (deltaSec: number) => void;
}

const EPISODE_ARTIST_LABEL: Record<CinemaTrackId, string> = {
  carousel: 'log() feat. Hatsune Miku · Story Pack',
  huntress: 'log() · ELOXSPHERE · Story Pack',
  custom: 'Hypertrance · Custom Pack',
  custom2: 'Ethereal Winter · Custom Pack',
  custom3: 'Binary Data · Custom Pack',
  custom4: 'A-Saph · Intro to Ruin · Custom Pack',
  custom5: 'log() vs. A-Saph · Custom Pack',
  custom6: 'Camellia feat. 初音ミク · Custom Pack',
};

const EPISODE_COVER_PATH: Record<CinemaTrackId, string> = {
  carousel: './media/story/lucia-garden.webp',
  huntress: './media/neo/huntress-stage.webp',
  custom: './media/og-preview.jpg',
  custom2: './media/og-preview.jpg',
  custom3: './media/og-preview.jpg',
  custom4: './media/introtoruin/ruin-01.webp',
  custom5: './media/og-preview.jpg',
  custom6: './media/neo/cg-ep0-okaan-sky.webp',
};

function resolveAssetUrl(relativePath: string, baseUrl: string): string {
  try {
    return new URL(relativePath, baseUrl).href;
  } catch {
    return relativePath;
  }
}

/**
 * Resolves the next or previous episode ID within the active playlist scope.
 * When `withinPack` is true, wraps neatly inside Story Pack or Custom Pack;
 * otherwise steps across all Observatory episodes.
 */
export function resolveAdjacentEpisodeId(
  currentTrackId: CinemaTrackId,
  direction: -1 | 1,
  withinPack = false,
): CinemaTrackId {
  const pack = getTrackPackId(currentTrackId);
  const customOrder = getPlaylistOrderForPack('custom');
  const list: readonly CinemaTrackId[] = withinPack
    ? pack === 'story'
      ? STORY_PLAYLIST_ORDER
      : customOrder
    : [...STORY_PLAYLIST_ORDER, ...customOrder];
  const idx = list.indexOf(currentTrackId);
  if (idx < 0) return list[0];
  const nextIdx = (idx + direction + list.length) % list.length;
  return list[nextIdx];
}

/**
 * Builds lock-screen / Bluetooth / notification-shade MediaMetadata for the active episode.
 */
export function buildEpisodeMediaMetadata(
  trackId: CinemaTrackId,
  locationLabel: string,
  baseUrl = 'https://neoditronix.local/',
): MediaSessionMetadataPayload {
  const meta = getEpisodeMeta(trackId);
  const cleanLoc = locationLabel.trim();
  const title = `${meta.code} · ${meta.title}`;
  const artist = EPISODE_ARTIST_LABEL[trackId] ?? 'NEODITRONIX Observatory';
  const album = cleanLoc ? `NEODITRONIX Observatory · ${cleanLoc}` : 'NEODITRONIX Observatory';
  const coverRel = EPISODE_COVER_PATH[trackId] ?? './media/og-preview.jpg';
  const coverType = coverRel.endsWith('.webp') ? 'image/webp' : 'image/jpeg';

  return {
    title,
    artist,
    album,
    artwork: [
      {
        src: resolveAssetUrl('./pwa-192x192.png', baseUrl),
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: resolveAssetUrl('./pwa-512x512.png', baseUrl),
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: resolveAssetUrl(coverRel, baseUrl),
        sizes: '1200x630',
        type: coverType,
      },
    ],
  };
}

/**
 * Safely clamps position state so browsers never throw RangeError on setPositionState.
 */
export function buildSafePositionState(
  durationSec: number,
  positionSec: number,
  playbackRate: number,
): MediaSessionPositionPayload | null {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return null;
  const safeDuration = Math.max(0.1, durationSec);
  const safeRate = Number.isFinite(playbackRate) && playbackRate > 0 ? Math.min(4, Math.max(0.25, playbackRate)) : 1;
  const safePosition = Number.isFinite(positionSec)
    ? Math.max(0, Math.min(safeDuration, positionSec))
    : 0;
  return {
    duration: safeDuration,
    playbackRate: safeRate,
    position: safePosition,
  };
}

/**
 * Updates navigator.mediaSession metadata, playbackState, and positionState safely.
 */
export function syncBrowserMediaSession(params: {
  trackId: CinemaTrackId;
  locationLabel: string;
  playing: boolean;
  durationSec: number;
  positionSec: number;
  playbackRate: number;
}): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;
  const baseUrl = typeof window !== 'undefined' ? window.location.href : 'https://neoditronix.local/';
  const payload = buildEpisodeMediaMetadata(params.trackId, params.locationLabel, baseUrl);

  try {
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: payload.title,
        artist: payload.artist,
        album: payload.album,
        artwork: payload.artwork,
      });
    }
  } catch {
    // Some WebViews restrict MediaMetadata constructor
  }

  try {
    ms.playbackState = params.playing ? 'playing' : 'paused';
  } catch {
    // Ignore unsupported playbackState writes
  }

  try {
    if (typeof ms.setPositionState === 'function') {
      const pos = buildSafePositionState(
        params.durationSec,
        params.positionSec,
        params.playbackRate,
      );
      if (pos) {
        ms.setPositionState(pos);
      }
    }
  } catch {
    // Ignore transient duration/position validation errors
  }
}

/**
 * Registers lock-screen & headphone MediaSession action handlers and returns a cleanup disposer.
 */
export function bindBrowserMediaSessionActions(callbacks: MediaSessionCallbacks): () => void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return () => {};
  }
  const ms = navigator.mediaSession;
  const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
    ['play', () => callbacks.onPlay()],
    ['pause', () => callbacks.onPause()],
    ['previoustrack', () => callbacks.onPreviousTrack()],
    ['nexttrack', () => callbacks.onNextTrack()],
    [
      'seekbackward',
      (details) => callbacks.onSeekRelative(-(details?.seekOffset && details.seekOffset > 0 ? details.seekOffset : 10)),
    ],
    [
      'seekforward',
      (details) => callbacks.onSeekRelative(details?.seekOffset && details.seekOffset > 0 ? details.seekOffset : 10),
    ],
    [
      'seekto',
      (details) => {
        if (typeof details?.seekTime === 'number' && Number.isFinite(details.seekTime)) {
          callbacks.onSeekTo(details.seekTime);
        }
      },
    ],
  ];

  for (const [action, handler] of actions) {
    try {
      ms.setActionHandler(action, handler);
    } catch {
      // Action not supported by current browser
    }
  }

  return () => {
    for (const [action] of actions) {
      try {
        ms.setActionHandler(action, null);
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}
