import type { ActNumber } from './director';
import type { CinemaTrackId } from './neoStory';
import type { QualityProfile, SubtitleLang } from './keepsakeAndQuality';
import type { StoryFilterMode, StoryOpticalSettings } from './storyDiorama';
import type { SpatialAudioSettings } from './spatialAudioEngine';
import type { SnapshotFormat } from './cinemaSnapshot';

export interface CinemaPlaybackSnapshot {
  playing: boolean;
  act: ActNumber;
  trackId: CinemaTrackId;
  lyricTime: number;
  durationSec: number;
  deadProgress: number;
  transcriptOpen: boolean;
  gateOpen: boolean;
  beatId: string;
  locationLabel: string;
  chapterTag: string;
  bass: number;
  filterMode: StoryFilterMode;
  effectiveFilter: string;
  stageMode: 'story' | 'neo3d' | 'minimal';
  cameraMode: string;
}

export interface MountCinemaOptions {
  onPlaybackSnapshot?: (snapshot: CinemaPlaybackSnapshot) => void;
  initialQualityProfile?: QualityProfile;
  initialSubtitleLang?: SubtitleLang;
  initialOpticalSettings?: StoryOpticalSettings;
  initialAudioSettings?: SpatialAudioSettings;
  initialAutoPlaylist?: boolean;
}

export interface CinemaEngineHandle {
  dispose: () => void;
  setQualityProfile: (profile: QualityProfile) => void;
  setSubtitleLang: (lang: SubtitleLang) => void;
  setFilterMode: (mode: StoryFilterMode) => void;
  setOpticalSettings: (settings: StoryOpticalSettings) => void;
  setAudioSettings: (settings: SpatialAudioSettings) => void;
  setAutoPlaylist: (enabled: boolean) => void;
  nextReel: () => void;
  captureCinemaSnapshot: (format: SnapshotFormat, includeLyrics?: boolean) => Promise<boolean>;
  getSnapshotPreviewDataUrl: (format: SnapshotFormat, includeLyrics?: boolean) => string | null;
  testSpatialAudio: () => void;
  seekToTime: (sec: number) => void;
  setPlaying: (wantPlay: boolean) => void;
  switchTrackById: (trackId: CinemaTrackId, opts?: { autoPlay?: boolean; silent?: boolean }) => void;
  setStageMode: (mode: 'story' | 'neo3d' | 'minimal') => void;
  setCameraMode: (mode: string) => void;
}

export declare function mountCinemaEngine(options?: MountCinemaOptions): CinemaEngineHandle;
