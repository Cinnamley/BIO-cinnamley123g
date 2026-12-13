import type { CinemaTrackId } from './neoStory';
import {
  BINARY_DATA_ACTS,
  resolvePianoFlashbackFrame,
  type PianoFlashbackPhase,
} from './pianoFlashbackReel';
import {
  getStoryBeatsForTrack,
  resolveStoryDioramaBeat,
  type StoryBeatSpec,
  type StoryLayerSpec,
} from './storyDiorama';
import { TRACK_CATALOG, formatMMSS } from './trackCatalog';

export interface TimelineSceneTick {
  id: string;
  pct: number;
  startSec: number;
  locationLabel: string;
  chapterTag: string;
}

export interface TimelineHoverPreview {
  trackId: CinemaTrackId;
  timeSec: number;
  pct: number;
  timeLabel: string;
  actRoman: string;
  actName: string;
  chapterTag: string;
  locationLabel: string;
  previewImageUrl: string;
  isPixelArt: boolean;
}

const PIANO_PHASE_LABELS: Record<PianoFlashbackPhase, string> = {
  arpeggio: 'Signal Intro & Riser',
  storm: 'Breakcore Surge',
  strings: 'Liquid Strings Lift',
  'glitch-stutter': 'Glitch Stutter',
  groove: 'Half-Time Groove',
  reprise: 'Euphoric Reprise',
  overdrive: 'Final Overdrive',
  blackout: 'Reel End',
};

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Selects the best opaque visual thumbnail layer for a StoryBeatSpec.
 * Prefers full CG frames or non-additive base diorama layers so preview cards never show transparent light masks.
 */
export function pickPreviewLayerForBeat(beat: StoryBeatSpec): StoryLayerSpec | null {
  if (!beat.layers.length) return null;
  const cgLayer = beat.layers.find((l) => l.fit === 'cover-cg' && !l.blend);
  if (cgLayer) return cgLayer;
  const opaqueLayers = beat.layers.filter((l) => (!l.blend || l.blend === 'source-over') && (l.opacity ?? 1) >= 0.7);
  if (opaqueLayers.length > 0) {
    // Prefer midground/foreground architectural plate when available over a plain sky backdrop
    return opaqueLayers.length >= 2 ? opaqueLayers[1] : opaqueLayers[0];
  }
  return beat.layers[0];
}

/**
 * Returns normalized 0..100 scene-boundary tick positions along the seek rail for subtle visual chapter cues.
 */
export function getTimelineSceneTicks(
  trackId: CinemaTrackId,
  durationSec?: number,
): TimelineSceneTick[] {
  const catalog = TRACK_CATALOG[trackId];
  const dur = Math.max(1, durationSec && durationSec > 0 ? durationSec : catalog?.defaultDuration ?? 180);

  if (trackId === 'custom3') {
    return BINARY_DATA_ACTS.filter((a) => a.time > 0.5).map((act) => ({
      id: `custom3-act-${act.id}`,
      pct: clamp01(act.time / dur) * 100,
      startSec: act.time,
      locationLabel: act.name,
      chapterTag: `Act ${act.roman}`,
    }));
  }

  const beats = getStoryBeatsForTrack(trackId);
  return beats
    .filter((b) => b.startSec > 0.5 && b.startSec < dur - 0.5)
    .map((beat) => ({
      id: beat.id,
      pct: clamp01(beat.startSec / dur) * 100,
      startSec: beat.startSec,
      locationLabel: beat.locationLabel,
      chapterTag: beat.chapterTag,
    }));
}

/**
 * Resolves thumbnail artwork, chapter tag, act label, and exact timecode for hovering or scrubbing at `ratio` (0..1).
 */
export function resolveTimelineHoverPreview(
  trackId: CinemaTrackId,
  ratio: number,
  durationSec?: number,
): TimelineHoverPreview {
  const catalog = TRACK_CATALOG[trackId];
  const dur = Math.max(1, durationSec && durationSec > 0 ? durationSec : catalog?.defaultDuration ?? 180);
  const clampedRatio = clamp01(ratio);
  const timeSec = clampedRatio * dur;
  const pct = clampedRatio * 100;
  const timeLabel = formatMMSS(timeSec);

  const acts = catalog?.acts ?? [];
  let activeAct = acts[0] ?? { id: 1, roman: 'I', name: 'Opening', time: 0, label: '00:00' };
  for (let i = 0; i < acts.length; i++) {
    if (timeSec >= acts[i].time) {
      activeAct = acts[i];
    }
  }

  if (trackId === 'custom3') {
    const montageFrame = resolvePianoFlashbackFrame(timeSec);
    return {
      trackId,
      timeSec,
      pct,
      timeLabel,
      actRoman: activeAct.roman,
      actName: activeAct.name,
      chapterTag: `Act ${activeAct.roman} · Cut ${String(montageFrame.noteIndex + 1).padStart(3, '0')}`,
      locationLabel: PIANO_PHASE_LABELS[montageFrame.phase] ?? activeAct.name,
      previewImageUrl: montageFrame.memoryUrl,
      isPixelArt: false,
    };
  }

  const resolved = resolveStoryDioramaBeat(trackId, timeSec);
  const beat = resolved.beat;
  const layer = pickPreviewLayerForBeat(beat);
  return {
    trackId,
    timeSec,
    pct,
    timeLabel,
    actRoman: activeAct.roman,
    actName: activeAct.name,
    chapterTag: beat.chapterTag,
    locationLabel: beat.locationLabel,
    previewImageUrl: layer?.url ?? './media/neo/cg-op-intro.webp',
    isPixelArt: Boolean(layer?.pixelArt),
  };
}
