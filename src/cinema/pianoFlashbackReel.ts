export type PianoFlashbackPhase =
  | 'arpeggio'
  | 'storm'
  | 'strings'
  | 'glitch-stutter'
  | 'groove'
  | 'reprise'
  | 'overdrive'
  | 'blackout';

export type PianoPitchRegister = 'low' | 'mid' | 'high';

export type PianoFlashbackLayoutMode =
  | 'deck'
  | 'fullscreen'
  | 'rewind-strip'
  | 'diptych'
  | 'triptych'
  | 'quad-contact'
  | 'stutter';

export interface PianoRibbonNote {
  noteIndex: number;
  pitchNorm: number;
  strength: number;
  ageSec: number;
  register: PianoPitchRegister;
}

export interface PianoFlashbackAct {
  id: number;
  roman: string;
  name: string;
  time: number;
  label: string;
}

export interface PianoFlashbackFrame {
  active: boolean;
  phase: PianoFlashbackPhase;
  layoutMode: PianoFlashbackLayoutMode;
  noteIndex: number;
  noteTimeSec: number;
  noteAgeSec: number;
  /** Real waveform-extracted piano pitch position 0..1 (left low -> right high) */
  pitchNorm: number;
  /** Musical pitch register derived from pitchNorm */
  pitchRegister: PianoPitchRegister;
  /** Real waveform-extracted piano attack strength (0.28..1.0) */
  attackStrength: number;
  /** Crisp 0..1 photographic shutter flash decaying on each piano note strike */
  shutterFlash: number;
  /** Brief 1-2 frame 35mm negative print impact flash (0..1) on heavy breakcore accents */
  negativeFlash: number;
  /** Fading 0..1 double-exposure echo of the previous past-memory still */
  ghostAlpha: number;
  /** Current past-memory still URL */
  memoryUrl: string;
  /** Previous past-memory still URL (t-1 note) for double-exposure / deck / diptych */
  prevMemoryUrl: string;
  /** Second-previous past-memory still URL (t-2 note) for 3-card deck / triptych / rewind */
  prev2MemoryUrl: string;
  /** Next upcoming memory URL (t+1 note) for rewind strip continuity */
  nextMemoryUrl: string;
  /** Next 5 upcoming memory URLs so the throttled loader preloads smoothly ahead */
  upcomingUrls: readonly string[];
  /** True during the 00:55-01:04 choppy glitch breakdown where a frame stutters 3x */
  stutterLock: boolean;
  /** Horizontal slice-tear intensity (0..1) during stutter glitch & breakcore spikes */
  tearIntensity: number;
  /** Vinyl-rewind pull-back (0..1) at 00:17.75-00:18.56 right before Drop I */
  rewindPull: number;
  /** Subtle 35mm sprocket edge opacity (0..1) */
  filmSprocketAlpha: number;
  /** Final dead-stop blackout veil (0..1) after 02:08.05 */
  blackoutAlpha: number;
  /** Recent piano attacks within 1.25s for the bottom pitch-mapped light ribbon */
  pianoRibbonHistory: readonly PianoRibbonNote[];
  /** Minimal archival reel stamp (no canon text or dialogue) */
  filmCodeLabel: string;
  /** Per-note Ken Burns pose & subtle shutter impulse */
  camera: {
    zoom: number;
    panX: number;
    panY: number;
    tiltRad: number;
    chromaPx: number;
  };
  /** High-speed 400-600 BPM breakcore drum-spam burst intensity (0..1) extracted from binary_data.mp3 */
  drumSpamIntensity: number;
  /** Visual image-spam cut rate in Hz during drum-spam bursts (14..22 Hz ~ 420-660 BPM; 0 outside bursts) */
  drumSpamRateHz: number;
  /** Sub-frame rapid glitch step index advancing at drumSpamRateHz during drum-spam bursts */
  drumSpamStep: number;
  /** Secondary rapidly alternating still URL for dual-frame horizontal glitch datamosh slicing */
  glitchAltMemoryUrl: string;
  /** Sharp 0..1 drop-ignition shockwave impulse decaying on exact 210 BPM bar drops */
  sectionImpact: number;
  /** 0..1 projector-gate blackout dim locked to the 12 exact measured silence chops in 54.86..64.00s */
  stutterGateDim: number;
  /** Subtle dynamic 2.39:1 cinema letterbox height fraction per edge (0 on drops, up to 0.085 on calm strings/brakes) */
  letterboxFrac: number;
  /** Highlighted active quadrant index (0..3) when layoutMode === 'quad-contact' */
  quadActiveIndex: number;
  /** Soft accent tint matching the musical phase & register */
  phaseTintRgba: string;
  /** Luminous shutter-edge accent hex */
  accentHex: string;
}

export const BINARY_DATA_DURATION_SEC = 129.336;
/** Exact waveform-verified tempo of binary_data.mp3: 112 bars = 128.000s exactly -> 210.000 BPM */
export const BINARY_DATA_BPM = 210;
export const BINARY_DATA_BEAT_SEC = 60 / BINARY_DATA_BPM;
export const BINARY_DATA_BAR_SEC = BINARY_DATA_BEAT_SEC * 4;

export const BINARY_DATA_ACTS: readonly PianoFlashbackAct[] = [
  { id: 1, roman: 'I', name: 'Signal Intro & Riser', time: 0.0, label: '00:00' },
  { id: 2, roman: 'II', name: 'Breakcore Drop I & Strings', time: 18.29, label: '00:18' },
  { id: 3, roman: 'III', name: 'Glitch Stutter & Groove', time: 54.86, label: '00:54' },
  { id: 4, roman: 'IV', name: 'Euphoric Reprise & Riser', time: 73.14, label: '01:13' },
  { id: 5, roman: 'V', name: 'Final Overdrive Climax', time: 91.43, label: '01:31' },
] as const;

/**
 * Expanded 45-frame non-canon memory archive organized by pitch register.
 * Every asset is a verified opaque full-frame still on disk under public/media/.
 *  - Indices 0..13  (14 frames): HIGH register (luminous sky, snow, prism, dawn, garden)
 *  - Indices 14..28 (15 frames): MID register  (piano, warm home, kitchen, bedroom, village)
 *  - Indices 29..44 (16 frames): LOW register  (night forest, shrine, grave, eclipse, fracture)
 */
export const PIANO_FLASHBACK_MEMORIES: readonly string[] = [
  // HIGH REGISTER — Luminous sky, snow, prism, dawn & garden (0..13)
  './media/neo/cg-ep0-okaan-sky.webp',
  './media/neo/cg-snowwhite.webp',
  './media/neo/cg-op-prism.webp',
  './media/neo/cg-op-pray.webp',
  './media/neo/cg-op-intro.webp',
  './media/neo/cg-ep0-lilium.webp',
  './media/neo/cg-ep0-wakeup.webp',
  './media/neo/cg-rei2.webp',
  './media/neo/cg-rei1.webp',
  './media/neo/cg-okaan-remember.webp',
  './media/story/ep0-garden-0.webp',
  './media/story/ep0-deck-0.webp',
  './media/story/ep1-backyard-bg.webp',
  './media/story/ep1-bridge-0.webp',
  // MID REGISTER — Warm piano, home, kitchen, bedroom, village & tender memories (14..28)
  './media/neo/cg-piano-okaan.webp',
  './media/neo/cg-piano-lia.webp',
  './media/neo/cg-ep0-kitchen.webp',
  './media/neo/cg-op-comfort.webp',
  './media/neo/cg-ep1-instrument.webp',
  './media/neo/cg-ep0-paws.webp',
  './media/story/ep0-bedroom-0.webp',
  './media/story/ep0-kitchen-0.webp',
  './media/story/ep0-living-0.webp',
  './media/story/ep1-village-0.webp',
  './media/story/ep0-fb1-0.webp',
  './media/neo/cg-ep0-cry1.webp',
  './media/neo/cg-ep0-gloom.webp',
  './media/neo/cg-bullied.webp',
  './media/neo/cg-ep1-boss.webp',
  // LOW REGISTER — Deep night forest, shrine, grave, storm, eclipse & shatter (29..44)
  './media/story/ep1-forest-0.webp',
  './media/story/ep1-shrine-0.webp',
  './media/story/ep1-grave-0.webp',
  './media/neo/cg-grave.webp',
  './media/neo/cg-ep0-haryn.webp',
  './media/neo/cg-radiation.webp',
  './media/neo/cg-ep0-preend.webp',
  './media/neo/cg-ep0-collapse.webp',
  './media/neo/cg-ep0-shatter5.webp',
  './media/neo/cg-ep0-final3.webp',
  './media/neo/cg-ep0-final4.webp',
  './media/neo/cg-ep0-final5.webp',
  './media/neo/cg-crashout1.webp',
  './media/neo/cg-crashout3.webp',
  './media/neo/cg-crashout5.webp',
  './media/neo/cg-fight2red.webp',
] as const;

/**
 * 448 waveform-extracted piano-band attack timestamps (seconds) from public/media/binary_data.mp3.
 * Strictly monotonic from 0.05s to the final chord strike at 127.94s.
 */
export const BINARY_DATA_PIANO_ONSETS: readonly number[] = [
  0.05, 0.28, 0.57, 0.81, 1.09, 1.43, 1.73, 1.97, 2.3, 2.57, 2.82, 3.07, 3.34, 3.72, 4.01, 4.3,
  4.56, 4.79, 5.12, 5.42, 5.74, 5.98, 6.32, 6.58, 6.84, 7.09, 7.36, 7.71, 8.08, 8.31, 8.58, 8.86,
  9.14, 9.43, 9.68, 9.91, 10.18, 10.5, 10.73, 10.96, 11.24, 11.54, 11.8, 12.09, 12.43, 12.67,
  12.92, 13.31, 13.57, 13.82, 14.06, 14.29, 14.54, 14.77, 15, 15.26, 15.53, 15.78, 16.04, 16.29,
  16.56, 16.89, 17.15, 17.45, 17.71, 18.27, 18.56, 18.8, 19.03, 19.28, 19.71, 19.99, 20.26, 20.7,
  20.94, 21.28, 21.57, 22, 22.28, 22.58, 22.85, 23.15, 23.41, 23.71, 24, 24.26, 24.57, 24.86,
  25.1, 25.33, 25.58, 25.86, 26.15, 26.56, 26.87, 27.14, 27.47, 27.71, 28.04, 28.47, 29.01, 29.5,
  29.94, 30.5, 30.95, 31.44, 31.89, 32.39, 32.82, 33.29, 33.79, 34.28, 34.85, 35.28, 35.71, 36.14,
  36.62, 37, 37.27, 37.57, 38, 38.28, 38.55, 38.99, 39.26, 39.57, 39.86, 40.28, 40.57, 40.87,
  41.13, 41.44, 41.69, 41.99, 42.28, 42.55, 42.85, 43.14, 43.39, 43.62, 43.86, 44.14, 44.43, 44.7,
  44.93, 45.29, 45.58, 45.86, 46.17, 46.43, 46.71, 47, 47.26, 47.5, 47.86, 48.13, 48.56, 48.85,
  49.15, 49.42, 49.71, 50, 50.26, 50.57, 50.93, 51.28, 51.57, 51.83, 52.07, 52.31, 52.57, 52.86,
  53.14, 53.43, 53.67, 54, 54.28, 54.57, 54.87, 55.07, 55.29, 55.5, 55.72, 55.93, 56.29, 56.47,
  56.67, 56.85, 57.14, 57.35, 57.57, 57.79, 58, 58.21, 58.4, 58.71, 59, 59.28, 59.51, 59.86,
  60.06, 60.28, 60.49, 60.86, 61.13, 61.43, 61.73, 61.94, 62.14, 62.43, 62.71, 62.93, 63.16,
  63.36, 63.59, 63.79, 64.04, 64.28, 64.56, 64.86, 65.1, 65.43, 65.69, 66, 66.28, 66.56, 66.85,
  67.14, 67.43, 67.72, 67.95, 68.19, 68.43, 68.7, 69, 69.25, 69.56, 69.86, 70.12, 70.37, 70.86,
  71.13, 71.42, 71.73, 72.01, 72.3, 72.56, 72.85, 73.15, 73.42, 73.71, 74.14, 74.57, 74.87, 75.29,
  75.56, 75.84, 76.14, 76.43, 76.86, 77.15, 77.44, 77.71, 77.98, 78.26, 78.56, 78.88, 79.15,
  79.46, 79.73, 79.98, 80.24, 80.5, 80.85, 81.22, 81.57, 82, 82.28, 82.57, 82.83, 83.1, 83.36,
  83.64, 83.95, 84.38, 84.68, 84.94, 85.23, 85.58, 85.83, 86.29, 86.58, 86.87, 87.16, 87.43,
  87.71, 88.06, 88.35, 88.68, 88.97, 89.27, 89.55, 89.86, 90.15, 90.59, 90.85, 91.14, 91.42,
  91.71, 91.94, 92.17, 92.43, 92.86, 93.14, 93.4, 93.73, 93.99, 94.28, 94.71, 95.14, 95.42, 95.72,
  95.99, 96.29, 96.55, 96.85, 97.14, 97.41, 97.71, 98, 98.24, 98.48, 98.72, 99, 99.29, 99.56,
  99.79, 100.15, 100.5, 100.74, 101.03, 101.26, 101.55, 101.81, 102.16, 102.39, 102.67, 102.99,
  103.22, 103.46, 103.71, 104, 104.29, 104.57, 104.86, 105.12, 105.43, 105.79, 106.14, 106.43,
  106.68, 106.94, 107.28, 107.55, 107.79, 108.29, 108.53, 108.86, 109.13, 109.42, 109.66, 109.99,
  110.23, 110.41, 110.71, 110.92, 111.14, 111.36, 111.57, 111.85, 112.13, 112.31, 112.57, 112.78,
  113, 113.22, 113.42, 113.63, 113.87, 114.14, 114.34, 114.58, 114.79, 114.97, 115.17, 115.43,
  115.69, 115.89, 116.15, 116.42, 116.65, 116.85, 117.14, 117.42, 117.63, 117.99, 118.29, 118.57,
  118.85, 119.14, 119.36, 119.63, 119.84, 120.02, 120.21, 120.5, 120.72, 121, 121.25, 121.51,
  121.71, 121.93, 122.15, 122.38, 122.57, 122.76, 123.01, 123.19, 123.48, 123.72, 123.94, 124.12,
  124.42, 124.63, 124.83, 125.07, 125.26, 125.56, 125.84, 126.07, 126.28, 126.49, 126.71, 127,
  127.25, 127.49, 127.71, 127.94,
] as const;

/**
 * 448 waveform-extracted normalized piano pitches (0.05..0.95) aligned 1:1 with BINARY_DATA_PIANO_ONSETS.
 * Low (<0.35): deep left-hand notes -> nocturnal / deep memories
 * Mid (0.35..0.65): central chords -> warm home & piano memories
 * High (>=0.65): upper arpeggio sparkle -> bright sky, snow & prism memories
 */
export const BINARY_DATA_PIANO_PITCHES: readonly number[] = [
  0.90, 0.66, 0.71, 0.40, 0.92, 0.34, 0.28, 0.92, 0.93, 0.95, 0.22, 0.19, 0.20, 0.87, 0.40, 0.69,
  0.53, 0.76, 0.46, 0.23, 0.31, 0.45, 0.28, 0.36, 0.60, 0.29, 0.60, 0.94, 0.81, 0.44, 0.92, 0.75,
  0.78, 0.52, 0.55, 0.76, 0.19, 0.84, 0.88, 0.59, 0.88, 0.55, 0.34, 0.32, 0.65, 0.23, 0.79, 0.77,
  0.37, 0.17, 0.53, 0.67, 0.51, 0.76, 0.79, 0.22, 0.46, 0.77, 0.74, 0.50, 0.66, 0.76, 0.34, 0.37,
  0.41, 0.12, 0.09, 0.63, 0.32, 0.30, 0.25, 0.48, 0.92, 0.18, 0.86, 0.15, 0.08, 0.43, 0.05, 0.81,
  0.36, 0.13, 0.51, 0.78, 0.26, 0.06, 0.48, 0.37, 0.70, 0.34, 0.87, 0.11, 0.62, 0.56, 0.84, 0.87,
  0.53, 0.30, 0.53, 0.47, 0.58, 0.77, 0.12, 0.30, 0.21, 0.24, 0.25, 0.62, 0.47, 0.51, 0.17, 0.14,
  0.50, 0.43, 0.54, 0.26, 0.90, 0.69, 0.08, 0.35, 0.27, 0.44, 0.75, 0.06, 0.43, 0.16, 0.32, 0.79,
  0.06, 0.84, 0.45, 0.68, 0.58, 0.20, 0.80, 0.06, 0.09, 0.66, 0.68, 0.36, 0.67, 0.09, 0.57, 0.72,
  0.58, 0.56, 0.83, 0.15, 0.59, 0.14, 0.62, 0.70, 0.48, 0.13, 0.54, 0.07, 0.49, 0.44, 0.22, 0.47,
  0.15, 0.27, 0.26, 0.44, 0.39, 0.60, 0.45, 0.23, 0.73, 0.46, 0.14, 0.72, 0.51, 0.11, 0.82, 0.35,
  0.21, 0.12, 0.86, 0.90, 0.86, 0.91, 0.87, 0.91, 0.88, 0.93, 0.81, 0.67, 0.31, 0.65, 0.31, 0.65,
  0.32, 0.29, 0.89, 0.84, 0.85, 0.83, 0.78, 0.94, 0.20, 0.72, 0.19, 0.94, 0.42, 0.17, 0.75, 0.30,
  0.56, 0.17, 0.72, 0.38, 0.71, 0.66, 0.73, 0.07, 0.85, 0.05, 0.55, 0.91, 0.80, 0.86, 0.89, 0.80,
  0.24, 0.07, 0.33, 0.38, 0.35, 0.27, 0.85, 0.90, 0.70, 0.40, 0.94, 0.25, 0.37, 0.08, 0.47, 0.25,
  0.48, 0.06, 0.15, 0.92, 0.58, 0.75, 0.30, 0.21, 0.89, 0.69, 0.68, 0.29, 0.31, 0.27, 0.87, 0.35,
  0.41, 0.16, 0.17, 0.82, 0.42, 0.70, 0.56, 0.73, 0.49, 0.22, 0.33, 0.55, 0.28, 0.34, 0.60, 0.33,
  0.59, 0.94, 0.82, 0.42, 0.74, 0.80, 0.57, 0.19, 0.20, 0.39, 0.64, 0.83, 0.89, 0.54, 0.36, 0.33,
  0.61, 0.24, 0.28, 0.31, 0.16, 0.51, 0.63, 0.19, 0.54, 0.82, 0.16, 0.18, 0.79, 0.43, 0.71, 0.63,
  0.38, 0.41, 0.49, 0.10, 0.11, 0.61, 0.33, 0.83, 0.29, 0.39, 0.93, 0.81, 0.11, 0.69, 0.09, 0.45,
  0.05, 0.81, 0.39, 0.13, 0.53, 0.90, 0.23, 0.07, 0.40, 0.61, 0.60, 0.40, 0.88, 0.10, 0.59, 0.74,
  0.65, 0.56, 0.93, 0.73, 0.62, 0.54, 0.62, 0.91, 0.69, 0.65, 0.86, 0.50, 0.42, 0.42, 0.18, 0.52,
  0.75, 0.15, 0.36, 0.27, 0.49, 0.41, 0.59, 0.49, 0.21, 0.16, 0.67, 0.43, 0.48, 0.13, 0.82, 0.39,
  0.24, 0.09, 0.38, 0.10, 0.68, 0.08, 0.38, 0.61, 0.28, 0.64, 0.70, 0.85, 0.23, 0.95, 0.57, 0.25,
  0.35, 0.76, 0.85, 0.74, 0.44, 0.63, 0.91, 0.14, 0.72, 0.57, 0.37, 0.24, 0.07, 0.32, 0.88, 0.67,
  0.71, 0.10, 0.58, 0.95, 0.10, 0.61, 0.84, 0.13, 0.74, 0.11, 0.12, 0.78, 0.21, 0.73, 0.77, 0.93,
  0.89, 0.68, 0.64, 0.66, 0.47, 0.50, 0.77, 0.29, 0.45, 0.41, 0.83, 0.26, 0.18, 0.55, 0.26, 0.22,
  0.57, 0.18, 0.71, 0.79, 0.08, 0.64, 0.46, 0.63, 0.52, 0.64, 0.46, 0.14, 0.52, 0.78, 0.12, 0.52,
] as const;

/**
 * 448 waveform-extracted piano/transient attack strengths (0.28..1.00).
 */
export const BINARY_DATA_PIANO_STRENGTHS: readonly number[] = [
  0.46, 0.43, 0.67, 0.46, 0.57, 0.72, 0.47, 0.55, 0.58, 0.66, 0.54, 0.59, 0.56, 0.68, 0.60, 0.67,
  0.70, 0.45, 0.50, 0.55, 0.48, 0.51, 0.50, 0.65, 0.64, 0.55, 0.62, 0.71, 0.45, 0.49, 0.62, 0.69,
  0.58, 0.54, 0.51, 0.52, 0.52, 0.57, 0.49, 0.58, 0.53, 0.60, 0.64, 0.51, 0.63, 0.71, 0.50, 0.62,
  0.64, 0.61, 0.66, 0.61, 0.47, 0.55, 0.83, 0.57, 0.57, 0.54, 0.81, 0.78, 0.67, 0.57, 0.66, 0.57,
  0.60, 0.83, 0.95, 0.52, 0.64, 0.89, 1.00, 0.59, 0.58, 1.00, 0.57, 1.00, 0.95, 0.92, 1.00, 0.83,
  1.00, 0.50, 0.60, 0.61, 0.86, 0.89, 0.80, 0.82, 0.80, 0.63, 0.57, 0.60, 0.63, 0.85, 0.84, 0.88,
  0.85, 0.80, 0.88, 0.66, 0.87, 0.63, 0.66, 0.65, 0.75, 0.85, 0.64, 0.65, 0.57, 0.81, 0.55, 0.96,
  0.90, 0.93, 0.76, 0.96, 0.59, 0.45, 1.00, 0.87, 1.00, 0.59, 0.59, 1.00, 0.74, 1.00, 0.92, 1.00,
  0.94, 0.75, 1.00, 0.45, 0.55, 0.62, 0.88, 0.98, 0.89, 0.83, 0.76, 0.59, 0.54, 0.73, 0.66, 0.62,
  0.74, 0.72, 0.86, 0.89, 0.63, 0.83, 0.68, 0.94, 0.86, 0.75, 0.77, 0.96, 0.91, 0.73, 0.96, 0.79,
  0.84, 0.78, 0.91, 0.94, 0.69, 0.93, 0.89, 0.56, 0.62, 0.63, 0.90, 0.78, 0.80, 0.83, 0.53, 0.77,
  0.93, 0.88, 0.48, 0.42, 0.59, 0.42, 0.57, 0.42, 0.58, 0.46, 0.36, 0.64, 0.71, 0.64, 0.72, 0.58,
  0.73, 0.72, 0.57, 0.63, 0.64, 0.61, 0.53, 0.67, 0.53, 0.66, 0.54, 0.65, 0.61, 0.64, 0.70, 0.56,
  0.76, 0.65, 0.57, 0.55, 0.65, 0.62, 0.63, 0.61, 0.70, 0.64, 0.89, 0.62, 0.39, 0.90, 0.67, 0.69,
  0.86, 0.72, 0.79, 0.75, 0.79, 0.88, 0.70, 0.55, 0.78, 0.67, 0.67, 0.55, 0.79, 0.30, 0.77, 0.64,
  0.96, 0.74, 0.88, 0.67, 0.60, 0.83, 1.00, 1.00, 0.54, 0.43, 0.66, 0.72, 0.73, 0.47, 0.65, 0.63,
  0.64, 0.66, 0.65, 0.69, 0.55, 0.67, 0.65, 0.28, 0.49, 0.55, 0.48, 0.53, 0.50, 0.63, 0.63, 0.50,
  0.63, 0.68, 0.44, 0.59, 0.71, 0.59, 0.52, 0.44, 0.60, 0.53, 0.62, 0.53, 0.52, 0.58, 0.64, 0.54,
  0.59, 0.77, 0.58, 0.67, 0.92, 0.72, 0.64, 0.74, 0.80, 0.59, 0.52, 0.53, 0.79, 0.79, 0.52, 0.50,
  0.58, 0.62, 0.69, 0.91, 0.83, 0.54, 0.65, 0.86, 0.94, 0.57, 0.57, 0.89, 0.96, 0.57, 0.98, 0.92,
  1.00, 0.84, 1.00, 0.55, 0.59, 0.60, 0.88, 1.00, 0.85, 0.82, 0.83, 0.56, 0.56, 0.66, 0.63, 0.61,
  0.72, 0.68, 0.80, 0.58, 0.60, 0.66, 0.67, 0.52, 0.73, 0.57, 0.52, 0.77, 0.78, 0.70, 0.71, 0.62,
  0.85, 0.85, 0.68, 0.95, 0.89, 0.67, 0.86, 0.83, 0.52, 0.55, 0.84, 0.86, 0.67, 0.78, 0.54, 0.76,
  1.00, 0.99, 0.73, 0.95, 0.63, 1.00, 0.93, 0.83, 1.00, 0.74, 1.00, 0.82, 1.00, 0.66, 0.55, 0.76,
  1.00, 0.67, 0.99, 0.81, 0.95, 0.83, 0.73, 0.54, 0.54, 0.79, 0.62, 0.94, 0.96, 0.71, 0.80, 0.84,
  0.60, 0.91, 0.88, 0.70, 0.84, 0.89, 0.82, 0.83, 0.96, 0.83, 0.71, 0.58, 0.93, 0.84, 0.87, 0.67,
  0.72, 0.78, 0.68, 0.72, 0.85, 0.61, 0.75, 0.75, 0.78, 0.76, 0.79, 0.94, 0.72, 0.85, 0.71, 0.93,
  0.95, 0.78, 0.68, 0.74, 0.86, 0.91, 0.97, 0.75, 0.86, 0.94, 1.00, 1.00, 0.90, 0.63, 0.93, 0.87,
] as const;

// Pitch-register index pools into PIANO_FLASHBACK_MEMORIES (45 stills total)
const HIGH_POOL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
const MID_POOL = [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28] as const;
const LOW_POOL = [29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44] as const;
const GLITCH_POOL = [34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 28] as const;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function resolvePitchRegister(pitchNorm: number): PianoPitchRegister {
  if (pitchNorm < 0.35) return 'low';
  if (pitchNorm >= 0.65) return 'high';
  return 'mid';
}

export interface DrumSpamWindow {
  startSec: number;
  endSec: number;
  /** Peak burst intensity (0.55..1.0) matching real snare/Amen transient density */
  intensity: number;
  /** Rapid glitch image-spam rate in Hz (14..22 Hz => ~420..660 BPM visual cuts!) */
  rateHz: number;
}

/**
 * Exact high-speed machine-gun snare-roll / Amen-drill drum-spam windows (>575 BPM / 16th-32nd rolls)
 * extracted directly from public/media/binary_data.mp3 (exact 210.000 BPM, 112 bars = 128.000s).
 * Strictly EXCLUDES normal 210 BPM beats and normal 420 BPM 8th-note breakbeats so glitch image-spam
 * ONLY fires when the drums are genuinely machine-gunning / rolling!
 */
export const BINARY_DATA_DRUM_SPAM_WINDOWS: readonly DrumSpamWindow[] = [
  { startSec: 21.87, endSec: 22.34, intensity: 0.90, rateHz: 18 }, // Drop I Bar 19 Amen snare micro-drill (29.8 HF peaks/s)
  { startSec: 24.48, endSec: 25.25, intensity: 0.96, rateHz: 19 }, // Drop I Bar 21 16th-note Amen snare machine-gun (29.9/s)
  { startSec: 26.98, endSec: 27.43, intensity: 0.88, rateHz: 18 }, // Drop I -> Liquid Strings Bar 24 snare roll transition (33.3/s)
  { startSec: 35.60, endSec: 36.05, intensity: 0.90, rateHz: 18 }, // End-of-Strings Bar 31 pre-Cascade II snare lift (28.9/s)
  { startSec: 42.76, endSec: 43.53, intensity: 0.96, rateHz: 20 }, // Cascade II Bar 37 16th-note snare-roll assault (31.2/s)
  { startSec: 47.33, endSec: 48.10, intensity: 0.96, rateHz: 20 }, // Cascade II Bar 41 massive Amen drill (32.5/s)
  { startSec: 53.90, endSec: 54.35, intensity: 0.92, rateHz: 19 }, // Pre-Stutter Bar 47 final snare roll before 54.86s breakdown (33.3/s)
  { startSec: 72.52, endSec: 73.14, intensity: 0.98, rateHz: 21 }, // Pre-Reprise Bar 63.5 rapid snare/kick roll into 73.14s reprise (25.8/s)
  { startSec: 95.02, endSec: 95.47, intensity: 0.92, rateHz: 19 }, // Overdrive Pt 1 Bar 83 Amen micro-drill (31.1/s)
  { startSec: 97.64, endSec: 98.39, intensity: 0.98, rateHz: 20 }, // Overdrive Pt 1 Bar 85 machine-gun drum-spam (30.7/s)
  { startSec: 108.75, endSec: 109.18, intensity: 0.94, rateHz: 20 }, // Pre-Max-Velocity Bar 95 climax snare roll (30.2/s)
  { startSec: 115.88, endSec: 116.71, intensity: 1.00, rateHz: 22 }, // Overdrive Pt 2 Bar 101 peak machine-gun assault (32.5/s)
  { startSec: 120.39, endSec: 121.27, intensity: 1.00, rateHz: 22 }, // Final Climax Bar 105 heaviest Amen drill (29.5/s)
  { startSec: 126.99, endSec: 127.50, intensity: 0.96, rateHz: 21 }, // Penultimate Bar 111 full-bar climax drill (35.3/s)
  { startSec: 127.70, endSec: 128.00, intensity: 1.00, rateHz: 22 }, // Final 300ms stutter slam right into 128.00s dead-stop blackout (33.3/s)
] as const;

/**
 * 12 exact measured dead-air silence chops inside the Glitch Stutter Breakdown (Bars 48..56 = 54.86..64.00s)
 * locked to the exact 210.000 BPM 8th-note grid & 10ms RMS measurements from public/media/binary_data.mp3.
 */
export const BINARY_DATA_STUTTER_GAPS: readonly (readonly [number, number])[] = [
  [55.143, 55.286],
  [55.571, 55.714],
  [56.000, 56.286],
  [56.714, 56.857],
  [57.429, 57.571],
  [57.857, 58.000],
  [59.714, 59.857],
  [60.143, 60.286],
  [60.571, 60.857],
  [61.286, 61.429],
  [61.571, 61.714],
  [62.000, 62.143],
] as const;

/**
 * 6 exact 210.000 BPM section-ignition downbeats (Bars 16, 32, 48, 56, 80, 96).
 */
export const BINARY_DATA_SECTION_DROPS: readonly { timeSec: number; strength: number }[] = [
  { timeSec: 18.286, strength: 1.0 },  // Bar 16: Breakcore Drop I
  { timeSec: 36.571, strength: 0.94 }, // Bar 32: Breakcore Cascade II
  { timeSec: 54.857, strength: 0.86 }, // Bar 48: Glitch Stutter Breakdown
  { timeSec: 64.000, strength: 0.82 }, // Bar 56: Syncopated Cyber Groove
  { timeSec: 91.429, strength: 1.0 },  // Bar 80: Final Overdrive Part 1
  { timeSec: 109.714, strength: 0.96 }, // Bar 96: Final Overdrive Maximum Velocity
] as const;

export function resolveBinaryDataStutterGateDim(songTimeSec: number): number {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  if (t < 54.86 || t >= 64.0) return 0;
  for (let i = 0; i < BINARY_DATA_STUTTER_GAPS.length; i++) {
    const [g0, g1] = BINARY_DATA_STUTTER_GAPS[i];
    if (t >= g0 && t < g1) {
      const span = Math.max(0.06, g1 - g0);
      const local = t - g0;
      const inEnv = clamp(local / 0.022, 0, 1);
      const outEnv = clamp((g1 - t) / 0.024, 0, 1);
      const depth = span >= 0.22 ? 0.82 : 0.68;
      return clamp(depth * Math.min(inEnv, outEnv), 0, 0.84);
    }
  }
  return 0;
}

export function resolveBinaryDataSectionImpact(songTimeSec: number): number {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  let best = 0;
  for (let i = 0; i < BINARY_DATA_SECTION_DROPS.length; i++) {
    const drop = BINARY_DATA_SECTION_DROPS[i];
    const age = t - drop.timeSec;
    if (age >= 0 && age < 0.48) {
      const v = drop.strength * Math.exp(-age * 7.8);
      if (v > best) best = v;
    }
  }
  // Also emit crisp re-entry punch right as the synth chord slams back after each stutter silence gap!
  if (t >= 55.25 && t < 62.6) {
    for (let i = 0; i < BINARY_DATA_STUTTER_GAPS.length; i++) {
      const gapEnd = BINARY_DATA_STUTTER_GAPS[i][1];
      const age = t - gapEnd;
      if (age >= 0 && age < 0.16) {
        const v = 0.72 * Math.exp(-age * 16.0);
        if (v > best) best = v;
      }
    }
  }
  return clamp(best, 0, 1);
}

export function resolveBinaryDataDrumSpam(songTimeSec: number): {
  intensity: number;
  rateHz: number;
  step: number;
} {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  if (t >= 128.0) return { intensity: 0, rateHz: 0, step: 0 };
  for (let i = 0; i < BINARY_DATA_DRUM_SPAM_WINDOWS.length; i++) {
    const w = BINARY_DATA_DRUM_SPAM_WINDOWS[i];
    if (t >= w.startSec && t < w.endSec) {
      const span = Math.max(0.05, w.endSec - w.startSec);
      const localT = t - w.startSec;
      const edgeIn = clamp(localT / 0.05, 0, 1);
      const edgeOut = clamp((w.endSec - t) / 0.06, 0, 1);
      const ramp = 0.85 + 0.15 * (localT / span);
      const intensity = clamp(w.intensity * Math.min(edgeIn, edgeOut) * ramp, 0, 1);
      const step = Math.floor(t * w.rateHz);
      return { intensity, rateHz: w.rateHz, step };
    }
  }
  return { intensity: 0, rateHz: 0, step: 0 };
}

export function resolvePianoFlashbackPhase(songTimeSec: number): PianoFlashbackPhase {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  if (t >= 128.0) return 'blackout';
  if (t >= 91.43) return 'overdrive';
  if (t >= 73.14) return 'reprise';
  if (t >= 64.0) return 'groove';
  if (t >= 54.86) return 'glitch-stutter';
  if (t >= 36.57) return 'storm';
  if (t >= 27.43) return 'strings';
  if (t >= 18.29) return 'storm';
  return 'arpeggio';
}

function findPianoNoteIndex(songTimeSec: number): number {
  const onsets = BINARY_DATA_PIANO_ONSETS;
  if (songTimeSec < onsets[0]) return 0;
  let lo = 0;
  let hi = onsets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (onsets[mid] <= songTimeSec) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo;
}

/**
 * Musical-edit cut cadence quantizer locked to the exact 210.000 BPM bar structure:
 *  - Intro Piano (0..9.14s): clean 2-step phrase cuts -> Strings Join (9.14..13.71s): lush 3-step hold -> Riser I (13.71..17.76s): accelerating 1:1 hits
 *  - Soaring Strings (27.43..36.57s): wide cinematic 4-step holds (tightening to 2-step during 35.4..36.57s lift)
 *  - Glitch Stutter (54.86..64.00s): 1:1 hard syncopated cuts locked to the staccato synth chops
 *  - Syncopated Groove (64.00..73.14s): punchy 2-step rhythmic cuts
 *  - Lucid Reprise (73.14..82.29s): airy 3-step holds -> Warm Strings (82.29..86.86s): 4-step panoramic -> Riser II (86.86..91.02s): 2-step -> 1:1 acceleration
 *  - Breakcore Drops & Final Overdrive: razor-sharp 1:1 Amen-chop cuts (brief euphoric 2-step breath during Overdrive melody lift 100.57..105.14s)
 */
function resolveEditedCutIndex(rawNoteIndex: number, songTimeSec: number, phase: PianoFlashbackPhase): number {
  if (phase === 'strings') {
    // Wide panoramic holds for emotional strings; tighten slightly during 35.4..36.57s pre-Drop II pickup
    if (songTimeSec >= 35.4) {
      return Math.floor(rawNoteIndex / 2) * 2;
    }
    return Math.floor(rawNoteIndex / 4) * 4;
  }
  if (phase === 'arpeggio') {
    if (songTimeSec < 9.14) {
      return Math.floor(rawNoteIndex / 2) * 2;
    }
    if (songTimeSec < 13.71) {
      return Math.floor(rawNoteIndex / 3) * 3;
    }
    return rawNoteIndex;
  }
  if (phase === 'reprise') {
    if (songTimeSec < 82.29) {
      return Math.floor(rawNoteIndex / 3) * 3;
    }
    if (songTimeSec < 86.86) {
      return Math.floor(rawNoteIndex / 4) * 4;
    }
    if (songTimeSec < 89.14) {
      return Math.floor(rawNoteIndex / 2) * 2;
    }
    return rawNoteIndex;
  }
  if (phase === 'groove') {
    return Math.floor(rawNoteIndex / 2) * 2;
  }
  if (phase === 'overdrive' && songTimeSec >= 100.57 && songTimeSec < 105.14) {
    // Brief euphoric soaring-chord breath (Bars 88..92) before the 109.71s Maximum Velocity surge!
    return Math.floor(rawNoteIndex / 2) * 2;
  }
  return rawNoteIndex;
}

/**
 * Curated non-repeating archival visual selection synced to musical phrase energy.
 */
function pickMemoryIndexForNote(cutIndex: number): number {
  const idx = Math.max(0, Math.min(BINARY_DATA_PIANO_ONSETS.length - 1, cutIndex));
  const t = BINARY_DATA_PIANO_ONSETS[idx];
  const phase = resolvePianoFlashbackPhase(t);

  if (phase === 'glitch-stutter') {
    // Repeat each torn frame 3 times like a skipping analog tape head
    const group = Math.floor(idx / 3);
    return GLITCH_POOL[(group * 5) % GLITCH_POOL.length];
  }

  const pitch = BINARY_DATA_PIANO_PITCHES[idx] ?? 0.5;
  const reg = resolvePitchRegister(pitch);

  // During calm intro, liquid strings & lucid reprise, favor scenic & atmospheric visuals
  if (phase === 'arpeggio' || phase === 'reprise' || phase === 'strings') {
    if (reg === 'high') {
      return HIGH_POOL[(idx * 5 + Math.floor(idx / 5)) % HIGH_POOL.length];
    }
    if (reg === 'mid') {
      return MID_POOL[(idx * 7 + 3) % MID_POOL.length];
    }
    const calmLowCount = 6;
    return LOW_POOL[(idx * 5) % calmLowCount];
  }

  // Breakcore Storm, Syncopated Groove & Final Overdrive: full high-contrast 45-frame archive
  if (reg === 'high') {
    return HIGH_POOL[(idx * 5 + 2) % HIGH_POOL.length];
  }
  if (reg === 'mid') {
    return MID_POOL[(idx * 7 + 4) % MID_POOL.length];
  }
  return LOW_POOL[(idx * 7 + 1) % LOW_POOL.length];
}

function resolveLayoutMode(
  phase: PianoFlashbackPhase,
  songTimeSec: number,
  cutIndex: number,
  rewindPull: number,
  attackStrength: number,
): PianoFlashbackLayoutMode {
  if (rewindPull > 0.05) return 'rewind-strip';
  if (phase === 'glitch-stutter') return 'stutter';

  // Soaring Liquid DnB Strings (27.43..36.57s): pure unobstructed widescreen fullscreen
  if (phase === 'strings') return 'fullscreen';

  // Intro (0..13.71s) & Lucid Reprise (73.14..86.86s): clean editorial alternation (deck + widescreen)
  if (phase === 'arpeggio') {
    if (songTimeSec >= 13.71) return 'fullscreen';
    if (songTimeSec >= 9.14) return 'fullscreen'; // Sweeping strings join at Bar 8 -> panoramic open frame
    return Math.floor(cutIndex / 2) % 3 === 0 ? 'deck' : 'fullscreen';
  }
  if (phase === 'reprise') {
    if (songTimeSec >= 82.29) return 'fullscreen'; // Warm strings swell + final riser -> panoramic
    return Math.floor(cutIndex / 3) % 2 === 0 ? 'deck' : 'fullscreen';
  }

  // Final Overdrive (91.43..128.00s):
  // Part 1 (91.43..109.71s): fullscreen + diptych accents (pure fullscreen during 100.57..105.14s chord lift)
  // Part 2 (109.71..128.00s): Maximum Velocity cycling triptych / quad-contact / diptych / fullscreen!
  if (phase === 'overdrive') {
    if (songTimeSec >= 109.71) {
      const slot = cutIndex % 6;
      if (slot === 0 || slot === 3) return 'triptych';
      if (slot === 2) return 'quad-contact';
      if (slot === 1 || slot === 4) return 'diptych';
      return 'fullscreen';
    }
    if (songTimeSec >= 100.57 && songTimeSec < 105.14) {
      return 'fullscreen';
    }
    return cutIndex % 3 === 0 ? 'diptych' : 'fullscreen';
  }

  // Breakcore Drop I (18.29..27.43s) & Cascade II (36.57..54.86s): bold fullscreen with razor diptych/quad accents
  if (phase === 'storm') {
    if (songTimeSec >= 36.57) {
      if (attackStrength >= 0.88 && cutIndex % 5 === 0) return 'quad-contact';
      if (attackStrength >= 0.78 && cutIndex % 2 === 0) return 'diptych';
    }
    if (songTimeSec < 27.43 && attackStrength >= 0.86 && cutIndex % 3 === 0) {
      return 'diptych';
    }
  }

  // Syncopated Cyber Groove (64.00..72.54s): crisp quad-contact / framed deck / fullscreen groove cadence
  if (phase === 'groove') {
    const grooveSlot = Math.floor(cutIndex / 2) % 4;
    if (grooveSlot === 0) return 'deck';
    if (grooveSlot === 2) return 'quad-contact';
  }

  return 'fullscreen';
}

export function resolvePianoFlashbackFrame(
  songTimeSec: number,
  liveTreble = 0,
): PianoFlashbackFrame {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  const phase = resolvePianoFlashbackPhase(t);
  const rawNoteIndex = findPianoNoteIndex(t);
  const noteIndex = resolveEditedCutIndex(rawNoteIndex, t, phase);
  const noteTimeSec = BINARY_DATA_PIANO_ONSETS[noteIndex];
  const noteAgeSec = Math.max(0, t - noteTimeSec);

  const pitchNorm = BINARY_DATA_PIANO_PITCHES[rawNoteIndex] ?? 0.5;
  const pitchRegister = resolvePitchRegister(pitchNorm);
  const attackStrength = BINARY_DATA_PIANO_STRENGTHS[rawNoteIndex] ?? 0.6;

  // Real audio-extracted 400-600 BPM drum-spam burst state + exact stutter silence gates + section-drop impacts
  const spam = resolveBinaryDataDrumSpam(t);
  const drumSpamIntensity = spam.intensity;
  const drumSpamRateHz = spam.rateHz;
  const drumSpamStep = spam.step;
  const isSpamming = drumSpamIntensity > 0.25;
  const stutterGateDim = resolveBinaryDataStutterGateDim(t);
  const sectionImpact = resolveBinaryDataSectionImpact(t);

  const baseMemIdx = pickMemoryIndexForNote(noteIndex);
  const totalMemories = PIANO_FLASHBACK_MEMORIES.length;
  // During 400-600 BPM drum-spam bursts, spam-cycle images at 18-22 Hz like a high-voltage glitch montage!
  const memIdx = isSpamming
    ? phase === 'glitch-stutter'
      ? GLITCH_POOL[(Math.floor(drumSpamStep / 2) * 5 + (drumSpamStep % 2) * 3) % GLITCH_POOL.length]
      : (baseMemIdx + drumSpamStep * 7) % totalMemories
    : baseMemIdx;

  const prevStep =
    phase === 'strings'
      ? 4
      : phase === 'reprise' && t < 86.86
        ? 3
        : phase === 'arpeggio' && t < 13.71
          ? 2
          : 1;
  let prevIdx = isSpamming
    ? (memIdx + totalMemories - 7) % totalMemories
    : pickMemoryIndexForNote(Math.max(0, noteIndex - prevStep));
  if (prevIdx === memIdx && phase !== 'glitch-stutter') {
    prevIdx = (memIdx + 1) % totalMemories;
  }
  let prev2Idx = isSpamming
    ? (memIdx + totalMemories - 14) % totalMemories
    : pickMemoryIndexForNote(Math.max(0, noteIndex - prevStep * 2));
  if ((prev2Idx === memIdx || prev2Idx === prevIdx) && phase !== 'glitch-stutter') {
    prev2Idx = (prevIdx + 7) % totalMemories;
  }
  let nextIdx = isSpamming
    ? (memIdx + 7) % totalMemories
    : pickMemoryIndexForNote(Math.min(BINARY_DATA_PIANO_ONSETS.length - 1, noteIndex + prevStep));
  if (nextIdx === memIdx && phase !== 'glitch-stutter') {
    nextIdx = (memIdx + 3) % totalMemories;
  }
  const glitchAltIdx = (memIdx + 11 + (drumSpamStep % 5) * 4) % totalMemories;

  const upcomingSet = new Set<string>();
  const upcomingUrls: string[] = [];
  if (isSpamming) {
    for (let s = 1; s <= 8; s++) {
      const futMem = (baseMemIdx + (drumSpamStep + s) * 7) % totalMemories;
      const url = PIANO_FLASHBACK_MEMORIES[futMem];
      if (!upcomingSet.has(url)) {
        upcomingSet.add(url);
        upcomingUrls.push(url);
      }
    }
  }
  for (let step = 1; step <= 12 && upcomingUrls.length < 8; step++) {
    const futureIdx = noteIndex + step * Math.max(1, prevStep);
    if (futureIdx >= BINARY_DATA_PIANO_ONSETS.length) break;
    const url = PIANO_FLASHBACK_MEMORIES[pickMemoryIndexForNote(futureIdx)];
    if (!upcomingSet.has(url)) {
      upcomingSet.add(url);
      upcomingUrls.push(url);
    }
  }

  const isBlackout = phase === 'blackout';
  const blackoutAlpha = isBlackout
    ? clamp((t - 128.0) / 0.14, 0, 1)
    : 0;

  // Both exact spectral-verified tape/filter-brake transitions in binary_data.mp3:
  // #1 Real vinyl pitch-down + dead-air pocket before Drop I (17.76..18.286s)
  // #2 Real low-pass pitch-drop brake before Final Overdrive (91.16..91.429s)
  // (Note: 72.52..73.14s is a real 25.8 hits/s kick+snare fill, NOT a brake!)
  const brake1 = t >= 17.76 && t < 18.286 ? Math.sin(((t - 17.76) / 0.526) * Math.PI) : 0;
  const brake2 = t >= 91.16 && t < 91.429 ? Math.sin(((t - 91.16) / 0.269) * Math.PI) : 0;
  const rewindPull = Math.max(brake1, brake2);

  const layoutMode = resolveLayoutMode(phase, t, isSpamming ? drumSpamStep : noteIndex, rewindPull, attackStrength);
  const beatStep = Math.floor(t / BINARY_DATA_BEAT_SEC);
  const quadActiveIndex = ((isSpamming ? drumSpamStep : beatStep) % 4 + 4) % 4;

  // Dynamic 2.39:1 cinema letterbox framing: gently narrows during lyrical strings, reprise & tape-brakes,
  // then SNAPS wide open (0) on explosive Breakcore Drops and Final Overdrive!
  let letterboxFrac = 0;
  if (!isBlackout) {
    if (rewindPull > 0.05) {
      letterboxFrac = 0.045 + rewindPull * 0.05;
    } else if (phase === 'strings') {
      const fadeOutPreDrop = t >= 35.6 ? clamp((36.57 - t) / 0.97, 0, 1) : 1;
      letterboxFrac = 0.072 * fadeOutPreDrop;
    } else if (phase === 'reprise') {
      const fadeOutRiser = t >= 86.86 ? clamp((91.16 - t) / 4.30, 0, 1) : 1;
      letterboxFrac = (t >= 82.29 ? 0.074 : 0.052) * fadeOutRiser;
    } else if (phase === 'arpeggio' && t >= 9.14 && t < 16.5) {
      const swell = clamp((t - 9.14) / 1.0, 0, 1) * clamp((16.5 - t) / 1.5, 0, 1);
      letterboxFrac = 0.062 * swell;
    } else if (phase === 'overdrive' && t >= 100.57 && t < 105.14) {
      const liftEnv = clamp((t - 100.57) / 0.45, 0, 1) * clamp((105.14 - t) / 0.45, 0, 1);
      letterboxFrac = 0.056 * liftEnv;
    }
  }

  // Clean photographic shutter accent timed to edited cut impacts + section-drop ignition blasts
  const spamLocalAge = isSpamming ? ((t * drumSpamRateHz) % 1) / Math.max(1, drumSpamRateHz) : noteAgeSec;
  const effectiveCutAge = isSpamming ? Math.min(noteAgeSec, spamLocalAge) : noteAgeSec;
  const flashDecay =
    isSpamming ? 26.0 : phase === 'overdrive' ? 13.5 : phase === 'strings' ? 5.2 : phase === 'reprise' ? 7.0 : 10.4;
  const baseFlash = isBlackout
    ? 0
    : Math.exp(-effectiveCutAge * flashDecay) * (0.44 + attackStrength * 0.54);
  const shutterFlash = isBlackout
    ? 0
    : clamp(
        (baseFlash *
          (isSpamming
            ? 0.94
            : phase === 'overdrive'
              ? 0.90
              : phase === 'storm'
                ? 0.78
                : phase === 'strings'
                  ? 0.34
                  : phase === 'arpeggio'
                    ? 0.48
                    : 0.60) +
          sectionImpact * 0.52 +
          clamp(liveTreble, 0, 1) * 0.08) *
          (1 - stutterGateDim * 0.85),
        0,
        0.96,
      );

  // Crisp 1-2 frame 35mm negative print impact flash on 400-600 BPM drum-spam accents, heavy breakcore hits & drop slams
  const spamNegativeHit =
    !isBlackout &&
    isSpamming &&
    drumSpamIntensity >= 0.84 &&
    drumSpamStep % 9 === 0;
  const isHeavyImpact =
    !isBlackout &&
    stutterGateDim < 0.15 &&
    ((phase === 'glitch-stutter' && rawNoteIndex % 3 === 0) ||
      ((phase === 'storm' || phase === 'overdrive') && attackStrength >= 0.90 && noteIndex % 2 === 0));
  const dropNegativeHit = !isBlackout && sectionImpact >= 0.82 && phase !== 'glitch-stutter';
  const negativeFlash = isBlackout
    ? 0
    : dropNegativeHit
      ? 0.94
      : spamNegativeHit && spamLocalAge < 0.028
        ? 0.92
        : isHeavyImpact && noteAgeSec < 0.048
          ? clamp((1 - noteAgeSec / 0.048) * (phase === 'glitch-stutter' ? 0.92 : 0.84), 0, 0.92)
          : 0;

  // Double-exposure dissolve echo (lush crossfade during strings/reprise, razor-fast glitch ghost during spam)
  const ghostDecay = isSpamming ? 14.0 : phase === 'strings' ? 1.45 : phase === 'reprise' ? 2.2 : phase === 'arpeggio' ? 2.9 : 5.2;
  const ghostAlpha = isBlackout
    ? 0
    : clamp(
        Math.exp(-effectiveCutAge * ghostDecay) *
          (isSpamming
            ? 0.46
            : phase === 'strings'
              ? 0.54
              : phase === 'reprise'
                ? 0.44
                : phase === 'arpeggio'
                  ? 0.36
                  : 0.30) *
          (1 - stutterGateDim * 0.8),
        0,
        0.56,
      );

  const stutterLock = phase === 'glitch-stutter';
  const tearIntensity = isBlackout
    ? 0
    : isSpamming
      ? clamp(0.58 + drumSpamIntensity * 0.42, 0, 1)
      : stutterLock
        ? clamp(0.46 + Math.exp(-noteAgeSec * 9.0) * 0.48 + stutterGateDim * 0.35, 0, 1)
        : rewindPull > 0.05
          ? rewindPull * 0.90
          : sectionImpact > 0.35
            ? clamp(sectionImpact * 0.58, 0, 0.62)
            : phase === 'overdrive' && attackStrength >= 0.88
              ? clamp(Math.exp(-noteAgeSec * 14.0) * 0.44, 0, 0.52)
              : 0;

  // Music-video camera punch & glitch micro-cut jump (zero jitter during soaring strings!)
  const poseSeed = isSpamming ? drumSpamStep : noteIndex;
  const r1 = hash01(poseSeed * 3.17 + 1.1);
  const r2 = hash01(poseSeed * 5.41 + 2.7);
  const r3 = hash01(poseSeed * 7.89 + 4.3);
  const impactZoom =
    (isSpamming
      ? 0.115
      : phase === 'overdrive'
        ? 0.092
        : phase === 'storm'
          ? 0.072
          : phase === 'strings'
            ? 0.018
            : 0.042) *
      Math.exp(-effectiveCutAge * (phase === 'strings' ? 4.2 : isSpamming ? 16.0 : 9.5)) *
      (0.65 + attackStrength * 0.45) +
    sectionImpact * 0.075;
  const registerZoomBias = phase === 'strings' ? 0.0 : pitchRegister === 'low' ? -0.02 : pitchRegister === 'high' ? 0.025 : 0.0;
  const driftDir = poseSeed % 2 === 0 ? 1 : -1;
  const slowCreep = Math.min(0.065, noteAgeSec * (phase === 'strings' ? 0.022 : 0.036));
  const zoom =
    1.06 +
    registerZoomBias +
    impactZoom +
    slowCreep +
    (isSpamming ? drumSpamIntensity * 0.05 : 0) -
    rewindPull * 0.14 -
    stutterGateDim * 0.04;
  const panX = (r1 - 0.5) * (isSpamming ? 0.11 : 0.06) + driftDir * noteAgeSec * (phase === 'strings' ? 0.014 : 0.018);
  const panY = (r2 - 0.5) * (isSpamming ? 0.08 : 0.045) - noteAgeSec * 0.007;
  const tiltRad =
    phase === 'strings'
      ? Math.sin(t * 0.65) * 0.006
      : (r3 - 0.5) * (isSpamming ? 0.065 : phase === 'overdrive' || stutterLock ? 0.042 : 0.018) +
        rewindPull * -0.065 +
        (poseSeed % 2 === 0 ? 1 : -1) * sectionImpact * 0.028;
  const chromaPx = isBlackout
    ? 0
    : phase === 'strings' && !isSpamming
      ? 0.4
      : clamp(
          (isSpamming
            ? 6.5 + drumSpamIntensity * 7.5
            : stutterLock
              ? 6.2 + stutterGateDim * 3.0
              : phase === 'overdrive'
                ? 4.6
                : phase === 'storm'
                  ? 3.4
                  : 1.2) *
            (0.45 + shutterFlash * 0.65) +
            rewindPull * 6.8 +
            sectionImpact * 4.4 +
            negativeFlash * 5.2,
          0,
          16.0,
        );

  // Piano-key ribbon effect intentionally removed per user request (clean unobstructed cinema canvas!)
  const pianoRibbonHistory: PianoRibbonNote[] = [];

  // Subtle 35mm film sprocket margin only during vinyl tape-brakes & framed deck moments
  const filmSprocketAlpha = isBlackout
    ? 0
    : layoutMode === 'rewind-strip'
      ? 0.78
      : layoutMode === 'deck'
        ? 0.28
        : 0;

  // Color mood & accent synced strictly to each 210 BPM musical section
  let phaseTintRgba = 'rgba(18, 28, 52, 0.12)';
  let accentHex = '#9be8ff';
  if (phase === 'arpeggio') {
    phaseTintRgba =
      t >= 13.71
        ? 'rgba(32, 20, 58, 0.14)'
        : t >= 9.14
          ? 'rgba(26, 22, 52, 0.13)'
          : 'rgba(18, 30, 56, 0.12)';
    accentHex = t >= 13.71 ? '#d8b4ff' : t >= 9.14 ? '#e8d4ff' : '#a8e6ff';
  } else if (phase === 'storm') {
    phaseTintRgba = t >= 36.57 ? 'rgba(48, 14, 52, 0.14)' : 'rgba(30, 16, 54, 0.12)';
    accentHex = t >= 36.57 ? '#ff64b8' : '#7cf0ff';
  } else if (phase === 'strings') {
    phaseTintRgba = 'rgba(34, 22, 48, 0.13)';
    accentHex = '#ffdcb8';
  } else if (phase === 'glitch-stutter') {
    phaseTintRgba = 'rgba(14, 34, 54, 0.22)';
    accentHex = '#4ee8ff';
  } else if (phase === 'groove') {
    phaseTintRgba = 'rgba(16, 30, 56, 0.14)';
    accentHex = '#7ce6ff';
  } else if (phase === 'reprise') {
    phaseTintRgba =
      t >= 86.86
        ? 'rgba(44, 24, 56, 0.15)'
        : t >= 82.29
          ? 'rgba(46, 28, 40, 0.13)'
          : 'rgba(42, 30, 26, 0.12)';
    accentHex = t >= 86.86 ? '#e4c2ff' : '#ffe2b8';
  } else if (phase === 'overdrive') {
    phaseTintRgba = t >= 109.71 ? 'rgba(64, 14, 48, 0.16)' : 'rgba(255, 242, 252, 0.08)';
    accentHex = t >= 109.71 ? '#ff5cb8' : '#fff0d8';
  } else if (phase === 'blackout') {
    phaseTintRgba = 'rgba(4, 3, 8, 0.94)';
    accentHex = '#faf6ff';
  }

  const filmCodeLabel = '';

  return {
    active: !isBlackout,
    phase,
    layoutMode,
    noteIndex,
    noteTimeSec,
    noteAgeSec,
    pitchNorm,
    pitchRegister,
    attackStrength,
    shutterFlash,
    negativeFlash,
    ghostAlpha,
    memoryUrl: PIANO_FLASHBACK_MEMORIES[memIdx],
    prevMemoryUrl: PIANO_FLASHBACK_MEMORIES[prevIdx],
    prev2MemoryUrl: PIANO_FLASHBACK_MEMORIES[prev2Idx],
    nextMemoryUrl: PIANO_FLASHBACK_MEMORIES[nextIdx],
    upcomingUrls,
    stutterLock,
    tearIntensity,
    rewindPull,
    filmSprocketAlpha,
    blackoutAlpha,
    pianoRibbonHistory,
    filmCodeLabel,
    camera: {
      zoom,
      panX,
      panY,
      tiltRad,
      chromaPx,
    },
    drumSpamIntensity,
    drumSpamRateHz,
    drumSpamStep,
    glitchAltMemoryUrl: PIANO_FLASHBACK_MEMORIES[glitchAltIdx],
    sectionImpact,
    stutterGateDim,
    letterboxFrac,
    quadActiveIndex,
    phaseTintRgba,
    accentHex,
  };
}

export type Custom3OscilloscopeMode = 'off' | 'lab-wave' | 'breakcore-spike';

export interface Custom3VisualTelemetry {
  /** Strictly false during calm Liquid Strings, Lucid Reprise, and Blackout */
  showKineticCode: boolean;
  /** 0..1 crisp opacity envelope for corner kinetic archival codes */
  kineticOpacity: number;
  /** e.g. "FRM 024/045" */
  frameCode: string;
  /** Deterministic binary/hex data stamp e.g. "0x1A4F // 10110010" */
  dataStamp: string;
  /** Compact phase header e.g. "DROP I · 210 BPM" */
  phaseTag: string;
  /** Oscilloscope visual regime */
  oscilloscopeMode: Custom3OscilloscopeMode;
  /** 0..1 oscilloscope stroke visibility & pulse gain */
  oscilloscopeIntensity: number;
}

export interface BinaryDataArchiveFrame {
  id: string;
  frameNumber: number;
  url: string;
  actId: number;
  actRoman: string;
  actName: string;
  seekSec: number;
}

/**
 * Pure visual telemetry resolver for Ep.Custom 3's Kinetic Frame-Code overlay & Real-Time Oscilloscope.
 * Keeps Liquid Strings (27.43..36.57s) and Lucid Reprise (73.14..86.86s) completely free of kinetic text clutter,
 * while flashing crisp PV-style frame codes & binary addresses on Breakcore Drops, Stutter Chops, and Overdrive.
 */
export function resolveCustom3VisualTelemetry(
  fb: PianoFlashbackFrame,
  songTimeSec: number,
): Custom3VisualTelemetry {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  const memIdx = Math.max(0, PIANO_FLASHBACK_MEMORIES.indexOf(fb.memoryUrl));
  const frameNum = memIdx + 1;
  const frameCode = `FRM ${String(frameNum).padStart(2, '0')}/${String(PIANO_FLASHBACK_MEMORIES.length).padStart(2, '0')}`;

  // Deterministic 16-bit hex address & 8-bit binary nibble keyed to note + drum-spam step
  const addrNum = ((fb.noteIndex * 277 + fb.drumSpamStep * 41 + frameNum * 19) & 0xffff);
  const hex = addrNum.toString(16).toUpperCase().padStart(4, '0');
  const bits = ((addrNum ^ (fb.quadActiveIndex * 0x55)) & 0xff).toString(2).padStart(8, '0');
  const dataStamp = `0x${hex} // ${bits}`;

  let phaseTag = 'SIGNAL · 210 BPM';
  if (fb.phase === 'storm') phaseTag = t >= 36.57 ? 'CASCADE II · 210 BPM' : 'DROP I · 210 BPM';
  else if (fb.phase === 'glitch-stutter') phaseTag = 'STUTTER GATE // CHOP';
  else if (fb.phase === 'groove') phaseTag = 'HALF-TIME · GROOVE';
  else if (fb.phase === 'overdrive') phaseTag = t >= 109.71 ? 'MAX VELOCITY · 210 BPM' : 'OVERDRIVE · ACT V';

  // Kinetic frame-code ONLY flashes on energetic drops, glitch stutter chops, drum-spam bursts & overdrive
  const isCalmSuppressed =
    fb.phase === 'strings' ||
    fb.phase === 'reprise' ||
    fb.phase === 'blackout' ||
    fb.rewindPull > 0.12 ||
    (fb.phase === 'arpeggio' && t < 13.71);

  let kineticOpacity = 0;
  if (!isCalmSuppressed) {
    const attackFlash = Math.exp(-fb.noteAgeSec * 9.5) * (fb.phase === 'storm' || fb.phase === 'overdrive' ? 0.62 : 0.42);
    const impactBoost = fb.sectionImpact * 0.92;
    const stutterBoost = fb.phase === 'glitch-stutter' ? Math.max(0.45, fb.stutterGateDim * 0.9) : 0;
    const spamBoost = fb.drumSpamIntensity * 0.85;
    kineticOpacity = clamp(Math.max(attackFlash, impactBoost, stutterBoost, spamBoost), 0, 0.92);
  }

  // Oscilloscope regime: precision lab hairline during calm melodic zones, reactive snare spikes on drops
  let oscilloscopeMode: Custom3OscilloscopeMode = 'off';
  let oscilloscopeIntensity = 0;
  if (fb.phase === 'blackout' || fb.blackoutAlpha > 0.7 || fb.rewindPull > 0.15) {
    oscilloscopeMode = 'off';
    oscilloscopeIntensity = 0;
  } else if (fb.phase === 'arpeggio' || fb.phase === 'strings' || fb.phase === 'reprise') {
    oscilloscopeMode = 'lab-wave';
    oscilloscopeIntensity = fb.phase === 'strings' ? 0.56 : 0.68;
  } else {
    oscilloscopeMode = 'breakcore-spike';
    oscilloscopeIntensity = clamp(
      0.52 + fb.drumSpamIntensity * 0.42 + fb.sectionImpact * 0.35 + fb.shutterFlash * 0.22,
      0.35,
      1,
    ) * (1 - fb.stutterGateDim * 0.72);
  }

  return {
    showKineticCode: kineticOpacity > 0.08,
    kineticOpacity,
    frameCode,
    dataStamp,
    phaseTag,
    oscilloscopeMode,
    oscilloscopeIntensity,
  };
}

let cachedArchiveFrames: readonly BinaryDataArchiveFrame[] | null = null;

/**
 * Returns all 45 Ep.Custom 3 archival memory frames mapped cleanly across the 5 Acts with representative
 * seek timecodes for the Contact Sheet Gallery & instant Polaroid export.
 */
export function getBinaryDataArchiveFrames(): readonly BinaryDataArchiveFrame[] {
  if (cachedArchiveFrames) return cachedArchiveFrames;

  // Find first onset appearance for each of the 45 frames so jumping seeks to a real moment featuring it
  const firstSeenSec = new Map<number, number>();
  for (let i = 0; i < BINARY_DATA_PIANO_ONSETS.length; i++) {
    const t = BINARY_DATA_PIANO_ONSETS[i];
    const phase = resolvePianoFlashbackPhase(t);
    const cutIdx = resolveEditedCutIndex(i, t, phase);
    const memIdx = pickMemoryIndexForNote(cutIdx);
    if (!firstSeenSec.has(memIdx)) {
      firstSeenSec.set(memIdx, t);
    }
  }

  cachedArchiveFrames = PIANO_FLASHBACK_MEMORIES.map((url, idx) => {
    const seenT = firstSeenSec.get(idx);
    // Distribute evenly across the 5 Acts if a frame appears late or only via alt glitch pool
    const fallbackActIdx = Math.min(BINARY_DATA_ACTS.length - 1, Math.floor((idx / PIANO_FLASHBACK_MEMORIES.length) * BINARY_DATA_ACTS.length));
    const seekSec =
      seenT !== undefined
        ? seenT
        : BINARY_DATA_ACTS[fallbackActIdx].time + ((idx % 9) * 1.4);

    let act = BINARY_DATA_ACTS[0];
    for (let a = BINARY_DATA_ACTS.length - 1; a >= 0; a--) {
      if (seekSec >= BINARY_DATA_ACTS[a].time) {
        act = BINARY_DATA_ACTS[a];
        break;
      }
    }

    return {
      id: `binary-frame-${String(idx + 1).padStart(2, '0')}`,
      frameNumber: idx + 1,
      url,
      actId: act.id,
      actRoman: act.roman,
      actName: act.name,
      seekSec: Math.round(seekSec * 100) / 100,
    };
  });

  return cachedArchiveFrames;
}

