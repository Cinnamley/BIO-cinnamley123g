import type { CinemaTrackId } from './neoStory';
import {
  getStoryBeatsForTrack,
  STORY_FILTER_PRESETS,
  type StoryBeatSpec,
  type StoryFilterMode,
} from './storyDiorama';
import {
  CAM_MODE_LABELS,
  CAM_MODES_CUSTOM2,
  CAM_MODES_DEFAULT,
  TRACK_CATALOG,
  formatMMSS,
  type ActDefinition,
} from './trackCatalog';
import { getAudioPresetSpec, type SpatialAudioSettings } from './spatialAudioEngine';
import {
  CUSTOM_PLAYLIST_ORDER,
  STORY_PLAYLIST_ORDER,
  getPlaylistOrderForPack,
  getTrackPackId,
  type EpisodePackId,
} from './keepsakeAndQuality';

export { getTrackPackId, type EpisodePackId };

export type StageEngineMode = 'story' | 'neo3d' | 'minimal';

export type HudPopoverId =
  | 'none'
  | 'episodes'
  | 'camera'
  | 'filter'
  | 'audio'
  | 'speed'
  | 'snapshot'
  | 'prefs';

export interface EpisodePackMeta {
  readonly id: EpisodePackId;
  readonly label: string;
  readonly shortLabel: string;
  readonly subtitle: string;
  readonly trackIds: readonly CinemaTrackId[];
}

export const EPISODE_PACKS: readonly EpisodePackMeta[] = [
  {
    id: 'story',
    label: 'Story Pack',
    shortLabel: 'Story',
    subtitle: 'Canon Chronicles',
    trackIds: STORY_PLAYLIST_ORDER,
  },
  {
    id: 'custom',
    label: 'Custom Pack',
    shortLabel: 'Custom',
    subtitle: 'Collab · Non-Canon',
    trackIds: CUSTOM_PLAYLIST_ORDER,
  },
] as const;

export interface EpisodeDirectoryItem {
  id: CinemaTrackId;
  pack: EpisodePackId;
  code: string;
  shortCode: string;
  title: string;
  subtitle: string;
  durationSec: number;
  durationLabel: string;
  sceneCount: number;
  actCount: number;
  recommendedStage: StageEngineMode;
}

export interface StoryTreeSceneNode {
  index: number;
  id: string;
  locationLabel: string;
  chapterTag: string;
  mode: StoryBeatSpec['mode'];
  startSec: number;
  endSec: number;
  timeLabel: string;
  durationLabel: string;
}

export interface StoryTreeActBranch {
  actId: number;
  roman: string;
  name: string;
  startSec: number;
  timeLabel: string;
  scenes: StoryTreeSceneNode[];
}

export interface StageModeOption {
  id: StageEngineMode;
  label: string;
  shortLabel: string;
  hint: string;
}

export interface CameraModeOption {
  id: string;
  shortLabel: string;
  label: string;
}

const EPISODE_ORDER: readonly CinemaTrackId[] = [
  'carousel',
  'huntress',
  'custom',
  'custom2',
  'custom3',
  'custom4',
  'custom5',
  'custom6',
];

const EPISODE_DISPLAY_META: Record<
  CinemaTrackId,
  { code: string; shortCode: string; title: string; subtitle: string; recommendedStage: StageEngineMode }
> = {
  carousel: {
    code: 'Ch.0',
    shortCode: 'Ch.0',
    title: 'Merry Go Round',
    subtitle: 'Drifting Vessel · Shiro’s Memory Loop',
    recommendedStage: 'story',
  },
  huntress: {
    code: 'Ep.1',
    shortCode: 'Ep.1',
    title: 'Huntress',
    subtitle: 'ELOXSPHERE Finale · Sung by Rei',
    recommendedStage: 'story',
  },
  custom: {
    code: 'Ep.Custom',
    shortCode: 'C1',
    title: 'Hypertrance',
    subtitle: 'Collab · 600 BPM Overdrive · Non-Canon',
    recommendedStage: 'story',
  },
  custom2: {
    code: 'Ep.Custom 2',
    shortCode: 'C2',
    title: 'Ethereal Winter',
    subtitle: 'Collab · Orbital Rupture · Non-Canon',
    recommendedStage: 'neo3d',
  },
  custom3: {
    code: 'Ep.Custom 3',
    shortCode: 'C3',
    title: 'Binary Data',
    subtitle: 'Collab · Artcore × Breakcore · Non-Canon',
    recommendedStage: 'story',
  },
  custom4: {
    code: 'Ep.Custom 4',
    shortCode: 'C4',
    title: 'Intro to Ruin',
    subtitle: 'Collab · A-Saph 3D Ruin · Non-Canon',
    recommendedStage: 'story',
  },
  custom5: {
    code: 'Ep.Custom 5',
    shortCode: 'C5',
    title: 'for.loop',
    subtitle: 'Collab · log() vs. A-Saph (165 BPM) · Non-Canon',
    recommendedStage: 'story',
  },
  custom6: {
    code: 'Ep.Custom 6',
    shortCode: 'C6',
    title: 'Looking for Edge of Ground',
    subtitle: 'Collab · Camellia feat. 初音ミク (192 BPM) · Non-Canon',
    recommendedStage: 'story',
  },
};

export const STAGE_MODE_OPTIONS: readonly StageModeOption[] = [
  {
    id: 'story',
    label: 'Story',
    shortLabel: 'Story',
    hint: '2.5D Multi-Layer Story Diorama',
  },
  {
    id: 'neo3d',
    label: '3D Stage',
    shortLabel: '3D',
    hint: 'Observatory & Orbital 3D World',
  },
  {
    id: 'minimal',
    label: 'Minimal',
    shortLabel: '2D',
    hint: 'Minimal Atmospheric Backdrop',
  },
];

const CAM_SHORT_LABELS: Record<string, string> = {
  auto: 'Auto',
  wide: 'Wide',
  low: 'Low',
  orbit: 'Orbit',
  close: 'Close',
  cockpit: 'Cockpit',
};

export function toggleHudPopover(
  current: HudPopoverId,
  target: Exclude<HudPopoverId, 'none'>,
): HudPopoverId {
  return current === target ? 'none' : target;
}

function buildEpisodeItem(id: CinemaTrackId): EpisodeDirectoryItem {
  const catalog = TRACK_CATALOG[id];
  const meta = EPISODE_DISPLAY_META[id];
  const beats = getStoryBeatsForTrack(id);
  const durationSec = catalog?.defaultDuration ?? 180;
  return {
    id,
    pack: getTrackPackId(id),
    code: meta.code,
    shortCode: meta.shortCode,
    title: meta.title,
    subtitle: meta.subtitle,
    durationSec,
    durationLabel: formatMMSS(durationSec),
    sceneCount: beats.length,
    actCount: catalog?.acts.length ?? 1,
    recommendedStage: meta.recommendedStage,
  };
}

export function getEpisodeDirectory(): EpisodeDirectoryItem[] {
  return EPISODE_ORDER.map(buildEpisodeItem);
}

export function getEpisodeDirectoryByPack(packId: EpisodePackId): EpisodeDirectoryItem[] {
  const ids = getPlaylistOrderForPack(packId);
  return ids.map(buildEpisodeItem);
}

export function getEpisodeMeta(trackId: CinemaTrackId): EpisodeDirectoryItem {
  return buildEpisodeItem(trackId);
}

function formatDurationShort(sec: number): string {
  const rounded = Math.max(1, Math.round(sec));
  if (rounded < 60) return `${rounded}s`;
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}

/**
 * Builds a deterministic hierarchical Story Tree (Acts -> Scenes) for any episode.
 * Guarantees every StoryBeatSpec is placed in its matching Act branch without dropping or duplicating nodes.
 */
export function buildEpisodeStoryTree(trackId: CinemaTrackId): StoryTreeActBranch[] {
  const catalog = TRACK_CATALOG[trackId];
  const acts: readonly ActDefinition[] = catalog?.acts ?? [];
  const beats = getStoryBeatsForTrack(trackId);

  const actMap = new Map<number, StoryTreeActBranch>();
  const orderedBranches: StoryTreeActBranch[] = [];

  for (const act of acts) {
    const branch: StoryTreeActBranch = {
      actId: act.id,
      roman: act.roman,
      name: act.name,
      startSec: act.time,
      timeLabel: formatMMSS(act.time),
      scenes: [],
    };
    actMap.set(act.id, branch);
    orderedBranches.push(branch);
  }

  beats.forEach((beat, idx) => {
    let branch = actMap.get(beat.act);
    if (!branch) {
      branch = {
        actId: beat.act,
        roman: String(beat.act),
        name: `Act ${beat.act}`,
        startSec: beat.startSec,
        timeLabel: formatMMSS(beat.startSec),
        scenes: [],
      };
      actMap.set(beat.act, branch);
      orderedBranches.push(branch);
    }

    branch.scenes.push({
      index: idx + 1,
      id: beat.id,
      locationLabel: beat.locationLabel,
      chapterTag: beat.chapterTag,
      mode: beat.mode,
      startSec: beat.startSec,
      endSec: beat.endSec,
      timeLabel: formatMMSS(beat.startSec),
      durationLabel: formatDurationShort(Math.max(1, beat.endSec - beat.startSec)),
    });
  });

  // Drop empty acts only if an episode has non-empty acts elsewhere; keep acts that have scenes or valid timestamps
  return orderedBranches.filter((b) => b.scenes.length > 0);
}

export function getCameraModesForTrack(trackId: CinemaTrackId): CameraModeOption[] {
  const modes = trackId === 'custom2' ? CAM_MODES_CUSTOM2 : CAM_MODES_DEFAULT;
  return modes.map((id) => ({
    id,
    shortLabel: CAM_SHORT_LABELS[id] ?? id,
    label: CAM_MODE_LABELS[id] ?? id,
  }));
}

export function formatCameraTriggerLabel(cameraMode: string): string {
  const short = CAM_SHORT_LABELS[cameraMode] ?? cameraMode;
  return cameraMode === 'auto' ? 'Cam · Auto' : `Cam · ${short}`;
}

export function formatFilterTriggerLabel(filterMode: StoryFilterMode): string {
  if (filterMode === 'auto') return 'Look';
  const preset = STORY_FILTER_PRESETS.find((p) => p.id === filterMode);
  return `Look · ${preset?.label ?? filterMode}`;
}

export function formatAudioTriggerLabel(settings: SpatialAudioSettings): string {
  if (settings.bypass) return 'Audio · Raw';
  if (settings.preset === 'cinema3d') return '3D Audio';
  const preset = getAudioPresetSpec(settings.preset);
  return `Audio · ${preset.label}`;
}
