import type { ActNumber } from './director';
import type { CinemaTrackId } from './neoStory';

export type StageEngineMode = 'story' | 'neo3d' | 'minimal';

export type StoryParticleKind =
  | 'dust'
  | 'petals'
  | 'starlight'
  | 'radiation'
  | 'embers'
  | 'snow'
  | 'fireflies';

export interface StoryLayerSpec {
  url: string;
  /** Depth parallax multiplier: 0.12 (far sky) .. 1.35 (foreground) */
  depth: number;
  /** True for crisp pixel-art game maps, false for painted CG/sky layers */
  pixelArt?: boolean;
  /** Optional blend mode for lighting/overlay layers */
  blend?: 'source-over' | 'screen' | 'lighter';
  /** Layer opacity (defaults to 1) */
  opacity?: number;
  /** Anchor mode: cover-pan (ultra-wide panorama pan) | cover-cg (16:9 Ken Burns) | scroll-vertical (vertical poster pan) */
  fit?: 'cover-pan' | 'cover-cg' | 'scroll-vertical';
  /** Vertical anchor 0..1 when image height exceeds viewport (default 0.52) */
  yAlign?: number;
}

export interface StorySpriteSpec {
  url: string;
  /** Normalized stage X (0..1) */
  x: number;
  /** Normalized stage Y (0..1, bottom anchored) */
  y: number;
  /** Height as fraction of viewport height */
  heightPct: number;
  depth: number;
  motion?: 'still' | 'float' | 'breathe';
  pixelArt?: boolean;
  opacity?: number;
}

export interface StoryBeatSpec {
  id: string;
  trackId: CinemaTrackId;
  startSec: number;
  endSec: number;
  act: ActNumber;
  locationLabel: string;
  chapterTag: string;
  mode: 'diorama' | 'cg' | 'credits';
  panStart: number; // 0..1 normalized horizontal/vertical scroll start
  panEnd: number;   // 0..1 normalized horizontal/vertical scroll end
  zoomStart?: number;
  zoomEnd?: number;
  particles: StoryParticleKind;
  particleDensity: number; // 0..1
  tintColor: string;       // CSS rgba atmospheric wash
  vignetteStrength: number; // 0..1
  glitchIntensity?: number; // 0..1
  layers: readonly StoryLayerSpec[];
  sprites?: readonly StorySpriteSpec[];
}

export interface ResolvedStoryBeat {
  beat: StoryBeatSpec;
  nextBeat: StoryBeatSpec | null;
  beatIndex: number;
  progress: number; // 0..1 inside this beat
  panT: number;     // interpolated pan coordinate 0..1
  zoom: number;     // interpolated zoom factor
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Chapter 0 ("Merry Go Round" · 00:00 .. 03:39)
 * Authentic NEODITRONIX story progression built from real multi-layer Episode 0 maps + Story CGs.
 */
export const CHAPTER0_STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'ch0-bedroom',
    trackId: 'carousel',
    startSec: 0,
    endSec: 11.5,
    act: 1,
    locationLabel: 'Shiro’s Bedroom',
    chapterTag: 'Ch.0 · Drifting Vessel',
    mode: 'diorama',
    panStart: 0.08,
    panEnd: 0.58,
    particles: 'dust',
    particleDensity: 0.45,
    tintColor: 'rgba(26, 12, 34, 0.24)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/story/ep0-bedroom-0.webp', depth: 0.24, pixelArt: true },
      { url: './media/story/ep0-bedroom-2.webp', depth: 0.42, pixelArt: false, blend: 'screen', opacity: 0.28 },
      { url: './media/story/ep0-bedroom-1.webp', depth: 0.88, pixelArt: true },
      { url: './media/story/ep0-bedroom-top.webp', depth: 1.18, pixelArt: true },
    ],
  },
  {
    id: 'ch0-flower-garden',
    trackId: 'carousel',
    startSec: 11.5,
    endSec: 22.0,
    act: 1,
    locationLabel: 'Lucia’s Lilium Garden',
    chapterTag: 'Ch.0 · Drifting Vessel',
    mode: 'diorama',
    panStart: 0.06,
    panEnd: 0.84,
    particles: 'petals',
    particleDensity: 0.72,
    tintColor: 'rgba(38, 16, 46, 0.16)',
    vignetteStrength: 0.42,
    layers: [
      { url: './media/story/ep0-garden-0.webp', depth: 0.16, pixelArt: true },
      { url: './media/story/ep0-garden-2.webp', depth: 0.36, pixelArt: false, blend: 'screen', opacity: 0.42 },
      { url: './media/story/ep0-garden-1.webp', depth: 0.90, pixelArt: true, yAlign: 0.86 },
      { url: './media/story/ep0-garden-top.webp', depth: 1.22, pixelArt: false, yAlign: 0.92 },
    ],
  },
  {
    id: 'ch0-main-deck',
    trackId: 'carousel',
    startSec: 22.0,
    endSec: 27.0,
    act: 2,
    locationLabel: 'Main Observation Deck',
    chapterTag: 'Ch.0 · Lullaby',
    mode: 'diorama',
    panStart: 0.15,
    panEnd: 0.72,
    particles: 'starlight',
    particleDensity: 0.65,
    tintColor: 'rgba(28, 16, 48, 0.18)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/story/ep0-deck-0.webp', depth: 0.14, pixelArt: true },
      { url: './media/story/ep0-deck-2.webp', depth: 0.46, pixelArt: false, opacity: 0.92 },
      { url: './media/story/ep0-deck-1.webp', depth: 0.92, pixelArt: true },
    ],
  },
  {
    id: 'ch0-lucia-lilium-cg',
    trackId: 'carousel',
    startSec: 27.0,
    endSec: 36.0,
    act: 2,
    locationLabel: 'Lucia’s Glowing Lilium',
    chapterTag: 'Ch.0 · Mother’s Love',
    mode: 'cg',
    panStart: 0.42,
    panEnd: 0.58,
    zoomStart: 1.04,
    zoomEnd: 1.12,
    particles: 'petals',
    particleDensity: 0.58,
    tintColor: 'rgba(30, 18, 12, 0.24)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-ep0-lilium.webp', depth: 0.35, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ch0-kitchen',
    trackId: 'carousel',
    startSec: 36.0,
    endSec: 50.0,
    act: 2,
    locationLabel: 'Souta’s House · Two Microwaves',
    chapterTag: 'Ch.0 · Memory 1',
    mode: 'diorama',
    panStart: 0.10,
    panEnd: 0.88,
    particles: 'dust',
    particleDensity: 0.48,
    tintColor: 'rgba(46, 22, 42, 0.22)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/story/ep0-kitchen-0.webp', depth: 0.22, pixelArt: true },
      { url: './media/story/ep0-kitchen-2.webp', depth: 0.44, pixelArt: false, blend: 'screen', opacity: 0.30 },
      { url: './media/story/ep0-kitchen-1.webp', depth: 0.90, pixelArt: true },
      { url: './media/story/ep0-kitchen-top.webp', depth: 1.18, pixelArt: true },
    ],
  },
  {
    id: 'ch0-comfort-cg',
    trackId: 'carousel',
    startSec: 50.0,
    endSec: 61.0,
    act: 2,
    locationLabel: 'Dream of Gentler Centuries',
    chapterTag: 'Ch.0 · Opening Memory',
    mode: 'cg',
    panStart: 0.35,
    panEnd: 0.65,
    zoomStart: 1.03,
    zoomEnd: 1.11,
    particles: 'starlight',
    particleDensity: 0.70,
    tintColor: 'rgba(26, 14, 34, 0.26)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/neo/cg-op-comfort.webp', depth: 0.32, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ch0-living-room',
    trackId: 'carousel',
    startSec: 61.0,
    endSec: 80.5,
    act: 2,
    locationLabel: 'Living Room · Floating Cubes',
    chapterTag: 'Ch.0 · Drifting Vessel',
    mode: 'diorama',
    panStart: 0.08,
    panEnd: 0.92,
    particles: 'starlight',
    particleDensity: 0.55,
    tintColor: 'rgba(26, 14, 40, 0.20)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/story/ep0-living-0.webp', depth: 0.14, pixelArt: true },
      { url: './media/story/ep0-living-2.webp', depth: 0.48, pixelArt: false, opacity: 0.92 },
      { url: './media/story/ep0-living-1.webp', depth: 0.94, pixelArt: true },
    ],
  },
  {
    id: 'ch0-flashback-lab',
    trackId: 'carousel',
    startSec: 80.5,
    endSec: 96.0,
    act: 3,
    locationLabel: 'NEODITRONIX Laboratory',
    chapterTag: 'Ch.0 · Vertigo Flashback',
    mode: 'diorama',
    panStart: 0.14,
    panEnd: 0.84,
    particles: 'radiation',
    particleDensity: 0.72,
    tintColor: 'rgba(12, 24, 38, 0.36)',
    vignetteStrength: 0.58,
    glitchIntensity: 0.26,
    layers: [
      { url: './media/story/ep0-fb1-0.webp', depth: 0.32, pixelArt: true },
      { url: './media/story/ep0-fb1-1.webp', depth: 0.84, pixelArt: true },
      { url: './media/story/ep0-fb1-ov.webp', depth: 1.12, pixelArt: true, opacity: 0.72 },
    ],
    sprites: [
      {
        url: './media/story/ep0-fb1-souta.webp',
        x: 0.74,
        y: 0.76,
        heightPct: 0.28,
        depth: 0.96,
        motion: 'breathe',
        pixelArt: true,
        opacity: 0.9,
      },
    ],
  },
  {
    id: 'ch0-flashback-floating',
    trackId: 'carousel',
    startSec: 96.0,
    endSec: 111.0,
    act: 3,
    locationLabel: 'Gravity Experiment · 5th Grade',
    chapterTag: 'Ch.0 · Memory 4',
    mode: 'diorama',
    panStart: 0.22,
    panEnd: 0.78,
    particles: 'radiation',
    particleDensity: 0.80,
    tintColor: 'rgba(18, 16, 36, 0.34)',
    vignetteStrength: 0.60,
    glitchIntensity: 0.34,
    layers: [
      { url: './media/story/ep0-fb2-1.webp', depth: 0.68, pixelArt: true },
    ],
    sprites: [
      {
        url: './media/story/ep0-fb2-shiro.webp',
        x: 0.25,
        y: 0.58,
        heightPct: 0.22,
        depth: 1.05,
        motion: 'float',
        pixelArt: true,
        opacity: 0.95,
      },
    ],
  },
  {
    id: 'ch0-flashback-rei',
    trackId: 'carousel',
    startSec: 111.0,
    endSec: 121.0,
    act: 3,
    locationLabel: 'Rei Holding Shiro',
    chapterTag: 'Ch.0 · Fractured Memory',
    mode: 'cg',
    panStart: 0.44,
    panEnd: 0.56,
    zoomStart: 1.03,
    zoomEnd: 1.12,
    particles: 'dust',
    particleDensity: 0.55,
    tintColor: 'rgba(14, 18, 28, 0.36)',
    vignetteStrength: 0.62,
    glitchIntensity: 0.32,
    layers: [
      { url: './media/neo/cg-ep0-final3.webp', depth: 0.38, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ch0-calamity-plea-1',
    trackId: 'carousel',
    startSec: 121.0,
    endSec: 134.0,
    act: 4,
    locationLabel: 'Mother Earth Supernova · Confession',
    chapterTag: 'Ch.0 · Souta’s Real Voice',
    mode: 'cg',
    panStart: 0.38,
    panEnd: 0.62,
    zoomStart: 1.05,
    zoomEnd: 1.16,
    particles: 'embers',
    particleDensity: 0.88,
    tintColor: 'rgba(84, 14, 24, 0.38)',
    vignetteStrength: 0.68,
    glitchIntensity: 0.68,
    layers: [
      { url: './media/neo/cg-ep0-shatter5.webp', depth: 0.42, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ch0-calamity-plea-2',
    trackId: 'carousel',
    startSec: 134.0,
    endSec: 147.88,
    act: 4,
    locationLabel: 'log(1) = 0 · Collapse',
    chapterTag: 'Ch.0 · Ego Death',
    mode: 'cg',
    panStart: 0.60,
    panEnd: 0.40,
    zoomStart: 1.06,
    zoomEnd: 1.18,
    particles: 'embers',
    particleDensity: 0.96,
    tintColor: 'rgba(98, 12, 22, 0.44)',
    vignetteStrength: 0.74,
    glitchIntensity: 0.84,
    layers: [
      { url: './media/neo/cg-crashout1.webp', depth: 0.46, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ch0-preend-vmsg',
    trackId: 'carousel',
    startSec: 147.88,
    endSec: 172.2,
    act: 5,
    locationLabel: 'Lucia Asahina · Decrypted Audio',
    chapterTag: 'Ch.0 · “His Name Is Rei”',
    mode: 'cg',
    panStart: 0.48,
    panEnd: 0.52,
    zoomStart: 1.02,
    zoomEnd: 1.09,
    particles: 'dust',
    particleDensity: 0.36,
    tintColor: 'rgba(10, 12, 18, 0.50)',
    vignetteStrength: 0.72,
    glitchIntensity: 0.18,
    layers: [
      { url: './media/neo/cg-ep0-preend.webp', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ch0-broken-loop-shatter',
    trackId: 'carousel',
    startSec: 172.2,
    endSec: 212.0,
    act: 5,
    locationLabel: 'Broken Loop · Atmospheric Crash',
    chapterTag: 'Ch.0 · Impact',
    mode: 'cg',
    panStart: 0.36,
    panEnd: 0.64,
    zoomStart: 1.06,
    zoomEnd: 1.18,
    particles: 'embers',
    particleDensity: 0.92,
    tintColor: 'rgba(72, 14, 22, 0.42)',
    vignetteStrength: 0.76,
    glitchIntensity: 0.88,
    layers: [
      { url: './media/neo/cg-ep0-collapse.webp', depth: 0.48, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ch0-eloxsphere-dawn',
    trackId: 'carousel',
    startSec: 212.0,
    endSec: 221.0,
    act: 5,
    locationLabel: 'Saved by Okaan · Orange Blossoms',
    chapterTag: 'Ch.1 · Down the Rabbit Hole',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.08,
    zoomEnd: 1.01,
    particles: 'fireflies',
    particleDensity: 0.65,
    tintColor: 'rgba(54, 30, 12, 0.20)',
    vignetteStrength: 0.40,
    glitchIntensity: 0,
    layers: [
      { url: './media/neo/cg-ep0-wakeup.webp', depth: 0.25, pixelArt: false, fit: 'cover-cg' },
    ],
  },
] as const;

/**
 * Episode 1 Finale ("Huntress" · 00:00 .. 04:49)
 * Authentic ELOXSPHERE night journey -> Shrine & Core -> Piano & Snow White -> Purple Blossom Grave -> Rei Reunion -> Vertical Credits Scroll.
 */
export const EPISODE1_STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'ep1-village-nocturne',
    trackId: 'huntress',
    startSec: 0,
    endSec: 54.0,
    act: 1,
    locationLabel: 'ELOXSPHERE Village · Night',
    chapterTag: 'Ep.1 · Nocturne',
    mode: 'diorama',
    panStart: 0.06,
    panEnd: 0.84,
    particles: 'starlight',
    particleDensity: 0.62,
    tintColor: 'rgba(18, 10, 32, 0.24)',
    vignetteStrength: 0.50,
    layers: [
      { url: './media/story/ep1-village-0.webp', depth: 0.16, pixelArt: false },
      { url: './media/story/ep1-village-3.webp', depth: 0.62, pixelArt: true },
      { url: './media/story/ep1-village-l5.webp', depth: 0.96, pixelArt: false, blend: 'screen', opacity: 0.92 },
    ],
  },
  {
    id: 'ep1-dark-forest',
    trackId: 'huntress',
    startSec: 54.0,
    endSec: 91.92,
    act: 1,
    locationLabel: 'Twilight Woods · Hidden Clearing',
    chapterTag: 'Ep.1 · Nocturne',
    mode: 'diorama',
    panStart: 0.08,
    panEnd: 0.94,
    particles: 'fireflies',
    particleDensity: 0.68,
    tintColor: 'rgba(14, 12, 26, 0.28)',
    vignetteStrength: 0.56,
    layers: [
      { url: './media/story/ep1-forest-0.webp', depth: 0.20, pixelArt: false },
      { url: './media/story/ep1-forest-1.webp', depth: 0.92, pixelArt: true },
    ],
  },
  {
    id: 'ep1-shrine-nightmares',
    trackId: 'huntress',
    startSec: 91.92,
    endSec: 106.5,
    act: 2,
    locationLabel: 'Sanctuary Shrine · Nightmares',
    chapterTag: 'Ep.1 · Chorus Surge',
    mode: 'diorama',
    panStart: 0.14,
    panEnd: 0.86,
    particles: 'embers',
    particleDensity: 0.84,
    tintColor: 'rgba(64, 14, 34, 0.34)',
    vignetteStrength: 0.62,
    glitchIntensity: 0.32,
    layers: [
      { url: './media/story/ep1-shrine-0.webp', depth: 0.22, pixelArt: false },
      { url: './media/story/ep1-shrine-1.webp', depth: 0.88, pixelArt: true },
      { url: './media/story/ep1-shrine-top.webp', depth: 1.24, pixelArt: true },
    ],
  },
  {
    id: 'ep1-core-bridge',
    trackId: 'huntress',
    startSec: 106.5,
    endSec: 120.5,
    act: 2,
    locationLabel: 'Ruined Span · >100NR Core',
    chapterTag: 'Ep.1 · Sacrifice',
    mode: 'diorama',
    panStart: 0.10,
    panEnd: 0.90,
    particles: 'embers',
    particleDensity: 0.90,
    tintColor: 'rgba(78, 16, 28, 0.36)',
    vignetteStrength: 0.64,
    glitchIntensity: 0.42,
    layers: [
      { url: './media/story/ep1-bridge-0.webp', depth: 0.18, pixelArt: false },
      { url: './media/story/ep1-bridge-2.webp', depth: 0.44, pixelArt: false, opacity: 0.55 },
      { url: './media/story/ep1-bridge-1.webp', depth: 0.90, pixelArt: true },
      { url: './media/story/ep1-bridge-top.webp', depth: 1.24, pixelArt: true },
    ],
  },
  {
    id: 'ep1-instrument-room',
    trackId: 'huntress',
    startSec: 120.5,
    endSec: 139.0,
    act: 3,
    locationLabel: 'Okaan’s Instrument Room',
    chapterTag: 'Ep.1 · Soft Snow',
    mode: 'diorama',
    panStart: 0.28,
    panEnd: 0.72,
    particles: 'snow',
    particleDensity: 0.62,
    tintColor: 'rgba(34, 22, 30, 0.22)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/story/ep1-piano-1.webp', depth: 0.62, pixelArt: true },
    ],
  },
  {
    id: 'ep1-lia-backyard',
    trackId: 'huntress',
    startSec: 139.0,
    endSec: 155.5,
    act: 3,
    locationLabel: 'Lia’s Backyard · Salvaged Vessel',
    chapterTag: 'Ep.1 · Soft Snow',
    mode: 'diorama',
    panStart: 0.12,
    panEnd: 0.86,
    particles: 'snow',
    particleDensity: 0.78,
    tintColor: 'rgba(26, 20, 42, 0.24)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/story/ep1-backyard-bg.webp', depth: 0.16, pixelArt: false },
      { url: './media/story/ep1-backyard-0.webp', depth: 0.46, pixelArt: true },
      { url: './media/story/ep1-backyard-1.webp', depth: 0.90, pixelArt: true },
      { url: './media/story/ep1-backyard-top.webp', depth: 1.22, pixelArt: true },
    ],
  },
  {
    id: 'ep1-soft-snow-cg',
    trackId: 'huntress',
    startSec: 155.5,
    endSec: 176.29,
    act: 3,
    locationLabel: 'Baptized In Soft Snow',
    chapterTag: 'Ep.1 · Crystal Casket',
    mode: 'cg',
    panStart: 0.40,
    panEnd: 0.60,
    zoomStart: 1.03,
    zoomEnd: 1.12,
    particles: 'snow',
    particleDensity: 0.92,
    tintColor: 'rgba(22, 20, 32, 0.22)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/neo/cg-snowwhite.webp', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ep1-purple-grave',
    trackId: 'huntress',
    startSec: 176.29,
    endSec: 229.04,
    act: 4,
    locationLabel: 'Purple Blossom Memorial · Lanterns',
    chapterTag: 'Ep.1 · You Are My Ember',
    mode: 'diorama',
    panStart: 0.18,
    panEnd: 0.82,
    particles: 'fireflies',
    particleDensity: 0.92,
    tintColor: 'rgba(46, 24, 18, 0.20)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/story/ep1-grave-0.webp', depth: 0.24, pixelArt: false },
      { url: './media/story/ep1-grave-1.webp', depth: 0.88, pixelArt: true },
    ],
  },
  {
    id: 'ep1-rei-wolf-reunion',
    trackId: 'huntress',
    startSec: 229.04,
    endSec: 246.5,
    act: 5,
    locationLabel: 'Wolf Howls · Crimson Bedside',
    chapterTag: 'Ep.1 · Wolf & Stars',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.04,
    zoomEnd: 1.14,
    particles: 'embers',
    particleDensity: 0.82,
    tintColor: 'rgba(64, 14, 28, 0.22)',
    vignetteStrength: 0.50,
    layers: [
      { url: './media/neo/cg-rei1.webp', depth: 0.38, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ep1-rei-smile-reunion',
    trackId: 'huntress',
    startSec: 246.5,
    endSec: 266.0,
    act: 5,
    locationLabel: 'Rei’s Reunion · Still We Persist',
    chapterTag: 'Ep.1 · Wolf & Stars',
    mode: 'cg',
    panStart: 0.52,
    panEnd: 0.48,
    zoomStart: 1.06,
    zoomEnd: 1.01,
    particles: 'starlight',
    particleDensity: 0.84,
    tintColor: 'rgba(48, 16, 28, 0.20)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-rei2.webp', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'ep1-credits-scroll',
    trackId: 'huntress',
    startSec: 266.0,
    endSec: 292.0,
    act: 5,
    locationLabel: 'Waiting Room For The Stars',
    chapterTag: 'Ep.1 · End Credits',
    mode: 'credits',
    panStart: 0.04,
    panEnd: 0.96,
    zoomStart: 1.02,
    zoomEnd: 1.05,
    particles: 'starlight',
    particleDensity: 0.88,
    tintColor: 'rgba(20, 14, 30, 0.22)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/story/ep1-credits.webp', depth: 0.22, pixelArt: false, fit: 'scroll-vertical' },
    ],
  },
] as const;

/**
 * Ep.Custom ("MORE THAN JUST HYPERTRANCE", 05:06 / 306s):
 * 11 seamless multi-layer 2.5D & CG beats choreographed to Intro, Drop I, Switch!,
 * Gabber Breakbeat, Cynical Euphoria Verse/Build, Drop II, Cradle of Time Bridge,
 * Acid Rift, 600 BPM Extratone Singularity, Hypertrance Supernova Anthem, and Vinyl Outro.
 */
export const CUSTOM_STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'custom-overture-swell',
    trackId: 'custom',
    startSec: 0,
    endSec: 5.0,
    act: 1,
    locationLabel: 'Overture Swell',
    chapterTag: 'Ep.Custom · I',
    mode: 'cg',
    panStart: 0.44,
    panEnd: 0.56,
    zoomStart: 1.01,
    zoomEnd: 1.09,
    particles: 'starlight',
    particleDensity: 0.52,
    tintColor: 'rgba(14, 8, 34, 0.20)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/neo/cg-op-intro.webp', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-intro-prism',
    trackId: 'custom',
    startSec: 5.0,
    endSec: 16.0,
    act: 1,
    locationLabel: 'Physical Signal · Vocal I',
    chapterTag: 'Ep.Custom · I',
    mode: 'cg',
    panStart: 0.38,
    panEnd: 0.62,
    zoomStart: 1.03,
    zoomEnd: 1.12,
    particles: 'starlight',
    particleDensity: 0.72,
    tintColor: 'rgba(18, 10, 42, 0.14)',
    vignetteStrength: 0.42,
    layers: [
      { url: './media/neo/cg-op-prism.webp', depth: 0.36, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-intro-riser',
    trackId: 'custom',
    startSec: 16.0,
    endSec: 25.8,
    act: 1,
    locationLabel: 'Snare Ascension',
    chapterTag: 'Ep.Custom · I',
    mode: 'diorama',
    panStart: 0.14,
    panEnd: 0.86,
    zoomStart: 1.04,
    zoomEnd: 1.18,
    particles: 'starlight',
    particleDensity: 0.84,
    tintColor: 'rgba(24, 10, 46, 0.15)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/story/ep1-shrine-0.webp', depth: 0.20, pixelArt: false },
      { url: './media/story/ep1-shrine-1.webp', depth: 0.86, pixelArt: true },
      { url: './media/story/ep1-shrine-top.webp', depth: 1.24, pixelArt: true },
    ],
  },
  {
    id: 'custom-drop1-skyline',
    trackId: 'custom',
    startSec: 25.8,
    endSec: 46.2,
    act: 2,
    locationLabel: 'Hypertrance Surge · Drop I',
    chapterTag: 'Ep.Custom · II',
    mode: 'cg',
    panStart: 0.30,
    panEnd: 0.70,
    zoomStart: 1.05,
    zoomEnd: 1.19,
    particles: 'starlight',
    particleDensity: 0.90,
    tintColor: 'rgba(22, 8, 44, 0.15)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/neo/cg-rei1.webp', depth: 0.40, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-switch-rawstyle',
    trackId: 'custom',
    startSec: 46.2,
    endSec: 65.6,
    act: 2,
    locationLabel: 'Switch! · Rawstyle Overload',
    chapterTag: 'Ep.Custom · II',
    mode: 'cg',
    panStart: 0.34,
    panEnd: 0.66,
    zoomStart: 1.06,
    zoomEnd: 1.20,
    particles: 'embers',
    particleDensity: 0.92,
    tintColor: 'rgba(34, 6, 24, 0.18)',
    vignetteStrength: 0.48,
    glitchIntensity: 0.78,
    layers: [
      { url: './media/neo/cg-fight2red.webp', depth: 0.42, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-gabber-span',
    trackId: 'custom',
    startSec: 65.6,
    endSec: 77.5,
    act: 2,
    locationLabel: 'Rave Velocity Span',
    chapterTag: 'Ep.Custom · II',
    mode: 'diorama',
    panStart: 0.08,
    panEnd: 0.92,
    zoomStart: 1.04,
    zoomEnd: 1.16,
    particles: 'embers',
    particleDensity: 0.86,
    tintColor: 'rgba(20, 8, 36, 0.16)',
    vignetteStrength: 0.46,
    glitchIntensity: 0.46,
    layers: [
      { url: './media/story/ep1-bridge-0.webp', depth: 0.18, pixelArt: false },
      { url: './media/story/ep1-bridge-2.webp', depth: 0.44, pixelArt: false, opacity: 0.74 },
      { url: './media/story/ep1-bridge-1.webp', depth: 0.90, pixelArt: true },
      { url: './media/story/ep1-bridge-top.webp', depth: 1.26, pixelArt: true },
    ],
  },
  {
    id: 'custom-breakbeat-chop',
    trackId: 'custom',
    startSec: 77.5,
    endSec: 87.6,
    act: 2,
    locationLabel: 'Jungle Breakbeat Fracture',
    chapterTag: 'Ep.Custom · II',
    mode: 'cg',
    panStart: 0.66,
    panEnd: 0.34,
    zoomStart: 1.06,
    zoomEnd: 1.19,
    particles: 'radiation',
    particleDensity: 0.86,
    tintColor: 'rgba(24, 8, 40, 0.18)',
    vignetteStrength: 0.48,
    glitchIntensity: 0.68,
    layers: [
      { url: './media/neo/cg-crashout1.webp', depth: 0.42, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-verse-starlight',
    trackId: 'custom',
    startSec: 87.6,
    endSec: 109.0,
    act: 3,
    locationLabel: 'Cynical Euphoria · Vocal II',
    chapterTag: 'Ep.Custom · III',
    mode: 'cg',
    panStart: 0.36,
    panEnd: 0.64,
    zoomStart: 1.03,
    zoomEnd: 1.12,
    particles: 'starlight',
    particleDensity: 0.78,
    tintColor: 'rgba(20, 10, 42, 0.14)',
    vignetteStrength: 0.42,
    layers: [
      { url: './media/neo/cg-okaan-remember.webp', depth: 0.36, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-build2-tension',
    trackId: 'custom',
    startSec: 109.0,
    endSec: 119.0,
    act: 3,
    locationLabel: 'Vocal Chop Riser',
    chapterTag: 'Ep.Custom · III',
    mode: 'diorama',
    panStart: 0.12,
    panEnd: 0.88,
    zoomStart: 1.04,
    zoomEnd: 1.20,
    particles: 'petals',
    particleDensity: 0.84,
    tintColor: 'rgba(26, 10, 44, 0.16)',
    vignetteStrength: 0.45,
    layers: [
      { url: './media/story/ep0-deck-0.webp', depth: 0.22, pixelArt: false },
      { url: './media/story/ep0-deck-1.webp', depth: 0.78, pixelArt: true },
      { url: './media/story/ep0-deck-2.webp', depth: 1.18, pixelArt: true },
    ],
  },
  {
    id: 'custom-drop2-velocity',
    trackId: 'custom',
    startSec: 119.0,
    endSec: 139.0,
    act: 3,
    locationLabel: 'Speedcore Surge · Drop II',
    chapterTag: 'Ep.Custom · III',
    mode: 'cg',
    panStart: 0.32,
    panEnd: 0.68,
    zoomStart: 1.05,
    zoomEnd: 1.18,
    particles: 'radiation',
    particleDensity: 0.88,
    tintColor: 'rgba(18, 6, 36, 0.18)',
    vignetteStrength: 0.47,
    glitchIntensity: 0.58,
    layers: [
      { url: './media/neo/cg-ep1-boss.webp', depth: 0.42, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-drop2-frenchcore',
    trackId: 'custom',
    startSec: 139.0,
    endSec: 152.0,
    act: 3,
    locationLabel: 'Frenchcore Peak Surge',
    chapterTag: 'Ep.Custom · III',
    mode: 'cg',
    panStart: 0.68,
    panEnd: 0.32,
    zoomStart: 1.07,
    zoomEnd: 1.22,
    particles: 'embers',
    particleDensity: 0.94,
    tintColor: 'rgba(32, 6, 30, 0.19)',
    vignetteStrength: 0.49,
    glitchIntensity: 0.78,
    layers: [
      { url: './media/neo/cg-ep0-shatter5.webp', depth: 0.44, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-cradle-bridge',
    trackId: 'custom',
    startSec: 152.0,
    endSec: 155.8,
    act: 4,
    locationLabel: 'Cradle of Time · Spoken Stillness',
    chapterTag: 'Ep.Custom · IV',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.02,
    zoomEnd: 1.07,
    particles: 'snow',
    particleDensity: 0.52,
    tintColor: 'rgba(8, 16, 38, 0.18)',
    vignetteStrength: 0.40,
    layers: [
      { url: './media/neo/cg-ep0-haryn.webp', depth: 0.32, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-acid-arpeggio',
    trackId: 'custom',
    startSec: 155.8,
    endSec: 176.0,
    act: 4,
    locationLabel: '303 Acid Acceleration',
    chapterTag: 'Ep.Custom · IV',
    mode: 'cg',
    panStart: 0.32,
    panEnd: 0.68,
    zoomStart: 1.04,
    zoomEnd: 1.22,
    particles: 'radiation',
    particleDensity: 0.86,
    tintColor: 'rgba(12, 18, 44, 0.17)',
    vignetteStrength: 0.46,
    glitchIntensity: 0.44,
    layers: [
      { url: './media/neo/cg-radiation.webp', depth: 0.40, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-acid-rift',
    trackId: 'custom',
    startSec: 176.0,
    endSec: 196.8,
    act: 4,
    locationLabel: 'Rawstyle Siren Assault',
    chapterTag: 'Ep.Custom · IV',
    mode: 'cg',
    panStart: 0.34,
    panEnd: 0.66,
    zoomStart: 1.06,
    zoomEnd: 1.19,
    particles: 'embers',
    particleDensity: 0.90,
    tintColor: 'rgba(30, 6, 32, 0.18)',
    vignetteStrength: 0.48,
    glitchIntensity: 0.72,
    layers: [
      { url: './media/neo/cg-crashout3.webp', depth: 0.42, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-extratone-cataclysm',
    trackId: 'custom',
    startSec: 196.8,
    endSec: 238.5,
    act: 5,
    locationLabel: '600 BPM Minigun Singularity',
    chapterTag: 'Ep.Custom · V',
    mode: 'cg',
    panStart: 0.28,
    panEnd: 0.72,
    zoomStart: 1.07,
    zoomEnd: 1.24,
    particles: 'radiation',
    particleDensity: 0.96,
    tintColor: 'rgba(34, 4, 28, 0.20)',
    vignetteStrength: 0.50,
    glitchIntensity: 0.94,
    layers: [
      { url: './media/neo/cg-crashout5.webp', depth: 0.45, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-supernova-anthem',
    trackId: 'custom',
    startSec: 238.5,
    endSec: 259.0,
    act: 5,
    locationLabel: 'Hypertrance Supernova',
    chapterTag: 'Ep.Custom · V',
    mode: 'cg',
    panStart: 0.36,
    panEnd: 0.64,
    zoomStart: 1.04,
    zoomEnd: 1.15,
    particles: 'starlight',
    particleDensity: 0.90,
    tintColor: 'rgba(20, 8, 42, 0.14)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/neo/cg-op-pray.webp', depth: 0.36, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-supernova-vocals',
    trackId: 'custom',
    startSec: 259.0,
    endSec: 280.0,
    act: 5,
    locationLabel: 'Final Vocal Anthem',
    chapterTag: 'Ep.Custom · V',
    mode: 'cg',
    panStart: 0.62,
    panEnd: 0.38,
    zoomStart: 1.04,
    zoomEnd: 1.16,
    particles: 'petals',
    particleDensity: 0.88,
    tintColor: 'rgba(22, 10, 42, 0.13)',
    vignetteStrength: 0.42,
    layers: [
      { url: './media/neo/cg-ep0-final5.webp', depth: 0.36, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom-vinyl-outro',
    trackId: 'custom',
    startSec: 280.0,
    endSec: 306.0,
    act: 5,
    locationLabel: 'Tape-Stop Winddown',
    chapterTag: 'Ep.Custom · V',
    mode: 'cg',
    panStart: 0.44,
    panEnd: 0.56,
    zoomStart: 1.07,
    zoomEnd: 1.0,
    particles: 'petals',
    particleDensity: 0.46,
    tintColor: 'rgba(14, 10, 28, 0.14)',
    vignetteStrength: 0.38,
    layers: [
      { url: './media/neo/cg-ep0-okaan-sky.webp', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
    ],
  },
] as const;

/**
 * Ep.Custom 2 ("Ethereal Winter", 03:13 / 193s, 174 BPM):
 * 9 seamless 2.5D Story Diorama & CG beats following the orbital vessel looking back from afar
 * at the distant planetary explosion, drifting under the Stellar Sky, watching springtime fade in shade,
 * surviving the second horizon shockwave, and cooling into Ethereal Winter.
 */
export const CUSTOM2_STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'custom2-orbital-deck',
    trackId: 'custom2',
    startSec: 0,
    endSec: 27.46,
    act: 1,
    locationLabel: 'Orbital Vessel · Observation Deck',
    chapterTag: 'Ep.Custom 2 · I',
    mode: 'diorama',
    panStart: 0.14,
    panEnd: 0.78,
    zoomStart: 1.02,
    zoomEnd: 1.09,
    particles: 'starlight',
    particleDensity: 0.64,
    tintColor: 'rgba(10, 18, 36, 0.22)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/story/ep0-deck-0.webp', depth: 0.16, pixelArt: true },
      { url: './media/story/ep0-deck-2.webp', depth: 0.46, pixelArt: false, opacity: 0.92 },
      { url: './media/story/ep0-deck-1.webp', depth: 0.92, pixelArt: true },
    ],
  },
  {
    id: 'custom2-ignition-horizon',
    trackId: 'custom2',
    startSec: 27.46,
    endSec: 38.30,
    act: 2,
    locationLabel: 'Distant Supernova · Core Ignition',
    chapterTag: 'Ep.Custom 2 · II',
    mode: 'cg',
    panStart: 0.36,
    panEnd: 0.64,
    zoomStart: 1.04,
    zoomEnd: 1.15,
    particles: 'embers',
    particleDensity: 0.88,
    tintColor: 'rgba(42, 18, 36, 0.22)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-ep0-collapse.webp', depth: 0.38, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom2-ignition-mirror',
    trackId: 'custom2',
    startSec: 38.30,
    endSec: 52.26,
    act: 2,
    locationLabel: 'Supernova Corona · Looking Back From Orbit',
    chapterTag: 'Ep.Custom 2 · II',
    mode: 'cg',
    panStart: 0.62,
    panEnd: 0.38,
    zoomStart: 1.05,
    zoomEnd: 1.14,
    particles: 'embers',
    particleDensity: 0.78,
    tintColor: 'rgba(34, 16, 40, 0.22)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-radiation.webp', depth: 0.36, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom2-stellar-sky',
    trackId: 'custom2',
    startSec: 52.26,
    endSec: 73.72,
    act: 3,
    locationLabel: 'The Stellar Sky · Silent Blue Expanse',
    chapterTag: 'Ep.Custom 2 · III',
    mode: 'cg',
    panStart: 0.42,
    panEnd: 0.58,
    zoomStart: 1.02,
    zoomEnd: 1.09,
    particles: 'snow',
    particleDensity: 0.68,
    tintColor: 'rgba(14, 26, 48, 0.18)',
    vignetteStrength: 0.40,
    layers: [
      { url: './media/neo/cg-ep0-okaan-sky.webp', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom2-spring-vessel',
    trackId: 'custom2',
    startSec: 73.72,
    endSec: 84.83,
    act: 4,
    locationLabel: 'Drifting Hull · Springtime Closing',
    chapterTag: 'Ep.Custom 2 · IV',
    mode: 'diorama',
    panStart: 0.10,
    panEnd: 0.86,
    zoomStart: 1.03,
    zoomEnd: 1.11,
    particles: 'petals',
    particleDensity: 0.76,
    tintColor: 'rgba(26, 20, 40, 0.22)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/story/ep1-backyard-bg.webp', depth: 0.16, pixelArt: false },
      { url: './media/story/ep1-backyard-0.webp', depth: 0.46, pixelArt: true },
      { url: './media/story/ep1-backyard-1.webp', depth: 0.90, pixelArt: true },
      { url: './media/story/ep1-backyard-top.webp', depth: 1.22, pixelArt: true },
    ],
  },
  {
    id: 'custom2-shade-witness',
    trackId: 'custom2',
    startSec: 84.83,
    endSec: 96.08,
    act: 4,
    locationLabel: 'End Up In A Shade · Orbital Witness',
    chapterTag: 'Ep.Custom 2 · IV',
    mode: 'cg',
    panStart: 0.40,
    panEnd: 0.60,
    zoomStart: 1.04,
    zoomEnd: 1.14,
    particles: 'petals',
    particleDensity: 0.72,
    tintColor: 'rgba(22, 16, 36, 0.26)',
    vignetteStrength: 0.50,
    layers: [
      { url: './media/neo/cg-ep0-haryn.webp', depth: 0.36, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom2-climax-shockwave',
    trackId: 'custom2',
    startSec: 96.08,
    endSec: 119.50,
    act: 5,
    locationLabel: 'Become One Again · Relativistic Supernova',
    chapterTag: 'Ep.Custom 2 · V',
    mode: 'cg',
    panStart: 0.34,
    panEnd: 0.66,
    zoomStart: 1.05,
    zoomEnd: 1.16,
    particles: 'embers',
    particleDensity: 0.92,
    tintColor: 'rgba(42, 16, 38, 0.24)',
    vignetteStrength: 0.52,
    layers: [
      { url: './media/neo/cg-ep0-final4.webp', depth: 0.40, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom2-orbital-flight',
    trackId: 'custom2',
    startSec: 119.50,
    endSec: 148.0,
    act: 5,
    locationLabel: 'Damaged Vessel · Falling to ELOXSPHERE',
    chapterTag: 'Ep.Custom 2 · V',
    mode: 'cg',
    panStart: 0.60,
    panEnd: 0.40,
    zoomStart: 1.04,
    zoomEnd: 1.13,
    particles: 'embers',
    particleDensity: 0.88,
    tintColor: 'rgba(42, 18, 28, 0.22)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-op-pray.webp', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom2-ground-watching-fall',
    trackId: 'custom2',
    startSec: 148.0,
    endSec: 173.0,
    act: 5,
    locationLabel: 'ELOXSPHERE Surface · Watching It Fall',
    chapterTag: 'Ep.Custom 2 · V',
    mode: 'diorama',
    panStart: 0.22,
    panEnd: 0.78,
    zoomStart: 1.03,
    zoomEnd: 1.10,
    particles: 'embers',
    particleDensity: 0.82,
    tintColor: 'rgba(18, 22, 42, 0.22)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/story/ep1-shrine-0.webp', depth: 0.26, pixelArt: false },
    ],
  },
  {
    id: 'custom2-winter-coda',
    trackId: 'custom2',
    startSec: 173.0,
    endSec: 193.0,
    act: 5,
    locationLabel: 'ELOXSPHERE Surface · Ethereal Winter',
    chapterTag: 'Ep.Custom 2 · Coda',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.07,
    zoomEnd: 1.0,
    particles: 'snow',
    particleDensity: 0.88,
    tintColor: 'rgba(16, 24, 42, 0.18)',
    vignetteStrength: 0.40,
    layers: [
      { url: './media/neo/cg-snowwhite.webp', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
    ],
  },
] as const;

/**
 * Ep.Custom 3 ("Binary Data", 02:09 / 129.3s, Artcore Piano × Breakcore):
 * Standalone non-canon Piano-Note Memory Flashback Reel — 8 seamless musical chapters
 * synchronized to 448 waveform-extracted piano attacks flipping through past memories.
 */
export const CUSTOM3_STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'custom3-awakening-arpeggios',
    trackId: 'custom3',
    startSec: 0,
    endSec: 18.29,
    act: 1,
    locationLabel: 'Signal Intro & Snare Riser',
    chapterTag: 'Ep.Custom 3 · I',
    mode: 'cg',
    panStart: 0.42,
    panEnd: 0.58,
    zoomStart: 1.03,
    zoomEnd: 1.12,
    particles: 'dust',
    particleDensity: 0.60,
    tintColor: 'rgba(22, 16, 36, 0.14)',
    vignetteStrength: 0.42,
    layers: [
      { url: './media/neo/cg-op-intro.webp', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom3-memory-storm-1',
    trackId: 'custom3',
    startSec: 18.29,
    endSec: 27.43,
    act: 2,
    locationLabel: 'Breakcore Drop I · Amen Rush',
    chapterTag: 'Ep.Custom 3 · II',
    mode: 'cg',
    panStart: 0.36,
    panEnd: 0.64,
    zoomStart: 1.05,
    zoomEnd: 1.16,
    particles: 'starlight',
    particleDensity: 0.84,
    tintColor: 'rgba(18, 12, 36, 0.16)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/neo/cg-op-prism.webp', depth: 0.38, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom3-soaring-strings',
    trackId: 'custom3',
    startSec: 27.43,
    endSec: 36.57,
    act: 2,
    locationLabel: 'Liquid Strings Lift',
    chapterTag: 'Ep.Custom 3 · II',
    mode: 'cg',
    panStart: 0.44,
    panEnd: 0.56,
    zoomStart: 1.02,
    zoomEnd: 1.09,
    particles: 'petals',
    particleDensity: 0.68,
    tintColor: 'rgba(28, 18, 42, 0.13)',
    vignetteStrength: 0.38,
    layers: [
      { url: './media/neo/cg-snowwhite.webp', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom3-breakcore-rush',
    trackId: 'custom3',
    startSec: 36.57,
    endSec: 54.86,
    act: 2,
    locationLabel: 'Breakcore Cascade II',
    chapterTag: 'Ep.Custom 3 · II',
    mode: 'cg',
    panStart: 0.62,
    panEnd: 0.38,
    zoomStart: 1.05,
    zoomEnd: 1.16,
    particles: 'embers',
    particleDensity: 0.86,
    tintColor: 'rgba(24, 12, 38, 0.18)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-ep0-collapse.webp', depth: 0.38, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom3-stuttered-tape',
    trackId: 'custom3',
    startSec: 54.86,
    endSec: 64.0,
    act: 3,
    locationLabel: 'Glitch Stutter Breakdown',
    chapterTag: 'Ep.Custom 3 · III',
    mode: 'cg',
    panStart: 0.48,
    panEnd: 0.52,
    zoomStart: 1.04,
    zoomEnd: 1.12,
    particles: 'dust',
    particleDensity: 0.54,
    tintColor: 'rgba(8, 22, 38, 0.28)',
    vignetteStrength: 0.54,
    glitchIntensity: 0.68,
    layers: [
      { url: './media/neo/cg-ep0-preend.webp', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom3-cyber-groove',
    trackId: 'custom3',
    startSec: 64.0,
    endSec: 73.14,
    act: 3,
    locationLabel: 'Syncopated Half-Time Groove',
    chapterTag: 'Ep.Custom 3 · III',
    mode: 'cg',
    panStart: 0.40,
    panEnd: 0.60,
    zoomStart: 1.03,
    zoomEnd: 1.13,
    particles: 'starlight',
    particleDensity: 0.74,
    tintColor: 'rgba(18, 16, 40, 0.16)',
    vignetteStrength: 0.42,
    layers: [
      { url: './media/neo/cg-rei2.webp', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom3-lucid-reprise',
    trackId: 'custom3',
    startSec: 73.14,
    endSec: 91.43,
    act: 4,
    locationLabel: 'Euphoric Reprise & Final Riser',
    chapterTag: 'Ep.Custom 3 · IV',
    mode: 'cg',
    panStart: 0.43,
    panEnd: 0.57,
    zoomStart: 1.02,
    zoomEnd: 1.12,
    particles: 'snow',
    particleDensity: 0.68,
    tintColor: 'rgba(14, 18, 38, 0.14)',
    vignetteStrength: 0.40,
    layers: [
      { url: './media/neo/cg-ep0-okaan-sky.webp', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom3-final-life-flash',
    trackId: 'custom3',
    startSec: 91.43,
    endSec: 129.336,
    act: 5,
    locationLabel: 'Final Overdrive · Maximum Velocity',
    chapterTag: 'Ep.Custom 3 · V',
    mode: 'cg',
    panStart: 0.34,
    panEnd: 0.66,
    zoomStart: 1.06,
    zoomEnd: 1.18,
    particles: 'starlight',
    particleDensity: 0.92,
    tintColor: 'rgba(26, 12, 34, 0.18)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-op-pray.webp', depth: 0.38, pixelArt: false, fit: 'cover-cg' },
    ],
  },
] as const;

/**
 * Ep.Custom 4 ("Intro to Ruin", A-Saph, 175 BPM, 02:53 / 173.0s):
 * Authentic Chapter 1 Boss shader background timeline (ZERO highway) —
 * 7 jumpable choreography scenes aligned to k6 flashes, M6 glitch storm,
 * "BE AFRAID. / CHILD OF MAN." cut-in, monochrome drain, and Boss CG reveal.
 */
export const CUSTOM4_STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'custom4-shattered-prelude',
    trackId: 'custom4',
    startSec: 0,
    endSec: 2.743,
    act: 1,
    locationLabel: 'Shattered Glass Prelude',
    chapterTag: 'Ep.Custom 4 · I',
    mode: 'cg',
    panStart: 0.48,
    panEnd: 0.52,
    zoomStart: 1.0,
    zoomEnd: 1.04,
    particles: 'embers',
    particleDensity: 0.68,
    tintColor: 'rgba(18, 12, 8, 0.14)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/introtoruin/ch1boss.png', depth: 0.32, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom4-flash-awakening',
    trackId: 'custom4',
    startSec: 2.743,
    endSec: 24.686,
    act: 1,
    locationLabel: 'Crimson Flash · Golden Beams',
    chapterTag: 'Ep.Custom 4 · I',
    mode: 'cg',
    panStart: 0.45,
    panEnd: 0.55,
    zoomStart: 1.02,
    zoomEnd: 1.08,
    particles: 'embers',
    particleDensity: 0.78,
    tintColor: 'rgba(24, 14, 10, 0.16)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/introtoruin/ch1boss.png', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom4-glitch-onset',
    trackId: 'custom4',
    startSec: 24.686,
    endSec: 45.943,
    act: 2,
    locationLabel: '50-Slice Glitch Awakening',
    chapterTag: 'Ep.Custom 4 · II',
    mode: 'cg',
    panStart: 0.42,
    panEnd: 0.58,
    zoomStart: 1.04,
    zoomEnd: 1.12,
    particles: 'embers',
    particleDensity: 0.85,
    tintColor: 'rgba(26, 12, 16, 0.18)',
    vignetteStrength: 0.50,
    glitchIntensity: 0.65,
    layers: [
      { url: './media/introtoruin/ch1boss.png', depth: 0.36, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom4-be-afraid',
    trackId: 'custom4',
    startSec: 45.943,
    endSec: 87.771,
    act: 3,
    locationLabel: 'BE AFRAID. CHILD OF MAN.',
    chapterTag: 'Ep.Custom 4 · III',
    mode: 'cg',
    panStart: 0.38,
    panEnd: 0.62,
    zoomStart: 1.05,
    zoomEnd: 1.15,
    particles: 'embers',
    particleDensity: 0.94,
    tintColor: 'rgba(32, 14, 12, 0.20)',
    vignetteStrength: 0.52,
    glitchIntensity: 0.85,
    layers: [
      { url: './media/introtoruin/ch1boss.png', depth: 0.38, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom4-hollow-monochrome',
    trackId: 'custom4',
    startSec: 87.771,
    endSec: 112.457,
    act: 4,
    locationLabel: 'Hollow Monochrome Drain',
    chapterTag: 'Ep.Custom 4 · IV',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.02,
    zoomEnd: 1.06,
    particles: 'dust',
    particleDensity: 0.42,
    tintColor: 'rgba(10, 10, 14, 0.34)',
    vignetteStrength: 0.62,
    layers: [
      { url: './media/introtoruin/ch1boss.png', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom4-color-restore',
    trackId: 'custom4',
    startSec: 112.457,
    endSec: 117.943,
    act: 4,
    locationLabel: 'Mosaic Restoration Surge',
    chapterTag: 'Ep.Custom 4 · IV',
    mode: 'cg',
    panStart: 0.44,
    panEnd: 0.56,
    zoomStart: 1.03,
    zoomEnd: 1.10,
    particles: 'embers',
    particleDensity: 0.80,
    tintColor: 'rgba(28, 16, 10, 0.16)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/introtoruin/ch1boss.png', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom4-boss-cg-awakening',
    trackId: 'custom4',
    startSec: 117.943,
    endSec: 173.0,
    act: 5,
    locationLabel: 'Chapter 1 Boss · CG Awakening',
    chapterTag: 'Ep.Custom 4 · V',
    mode: 'cg',
    panStart: 0.40,
    panEnd: 0.60,
    zoomStart: 1.04,
    zoomEnd: 1.14,
    particles: 'embers',
    particleDensity: 0.96,
    tintColor: 'rgba(30, 14, 10, 0.18)',
    vignetteStrength: 0.50,
    glitchIntensity: 0.90,
    layers: [
      { url: './media/introtoruin/boss.jpg', depth: 0.38, pixelArt: false, fit: 'cover-cg' },
    ],
  },
] as const;

export const CUSTOM5_STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'custom5-prelude',
    trackId: 'custom5',
    startSec: 0,
    endSec: 26.27,
    act: 1,
    locationLabel: 'Hardwave Prelude · Black Curtain',
    chapterTag: 'Ep.Custom 5 · I',
    mode: 'cg',
    panStart: 0.48,
    panEnd: 0.52,
    zoomStart: 1.0,
    zoomEnd: 1.05,
    particles: 'dust',
    particleDensity: 0.45,
    tintColor: 'rgba(10, 14, 24, 0.22)',
    vignetteStrength: 0.52,
    layers: [
      { url: './assets/forloop/vs.jpg', depth: 0.26, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom5-drop1',
    trackId: 'custom5',
    startSec: 26.27,
    endSec: 56.5,
    act: 2,
    locationLabel: 'Drop 1 · Bloom & RGB Split',
    chapterTag: 'Ep.Custom 5 · II',
    mode: 'cg',
    panStart: 0.45,
    panEnd: 0.55,
    zoomStart: 1.02,
    zoomEnd: 1.08,
    particles: 'embers',
    particleDensity: 0.72,
    tintColor: 'rgba(6, 22, 34, 0.16)',
    vignetteStrength: 0.46,
    layers: [
      { url: './assets/forloop/vs.jpg', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom5-calm-beams',
    trackId: 'custom5',
    startSec: 56.5,
    endSec: 92.64,
    act: 3,
    locationLabel: 'Blackout → Calm Beams & Bulge',
    chapterTag: 'Ep.Custom 5 · III',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.01,
    zoomEnd: 1.06,
    particles: 'dust',
    particleDensity: 0.52,
    tintColor: 'rgba(14, 16, 30, 0.20)',
    vignetteStrength: 0.54,
    layers: [
      { url: './assets/forloop/vs.jpg', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom5-state-of-hardwave',
    trackId: 'custom5',
    startSec: 92.64,
    endSec: 96.0,
    act: 4,
    locationLabel: 'THIS IS A STATE OF HARDWAVE',
    chapterTag: 'Ep.Custom 5 · IV',
    mode: 'cg',
    panStart: 0.49,
    panEnd: 0.51,
    zoomStart: 1.04,
    zoomEnd: 1.12,
    particles: 'embers',
    particleDensity: 0.85,
    tintColor: 'rgba(26, 8, 28, 0.18)',
    vignetteStrength: 0.48,
    layers: [
      { url: './assets/forloop/vs.jpg', depth: 0.34, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom5-climax',
    trackId: 'custom5',
    startSec: 96.0,
    endSec: 154.0,
    act: 5,
    locationLabel: 'Climax · Jacket2 Floating & Double-Beat',
    chapterTag: 'Ep.Custom 5 · V',
    mode: 'cg',
    panStart: 0.44,
    panEnd: 0.56,
    zoomStart: 1.03,
    zoomEnd: 1.10,
    particles: 'embers',
    particleDensity: 0.92,
    tintColor: 'rgba(8, 24, 34, 0.14)',
    vignetteStrength: 0.44,
    layers: [
      { url: './assets/forloop/jacket2.jpg', depth: 0.36, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom5-outro',
    trackId: 'custom5',
    startSec: 154.0,
    endSec: 171.0,
    act: 5,
    locationLabel: 'Outro · Hardwave Shutdown',
    chapterTag: 'Ep.Custom 5 · V',
    mode: 'cg',
    panStart: 0.48,
    panEnd: 0.52,
    zoomStart: 1.02,
    zoomEnd: 1.0,
    particles: 'dust',
    particleDensity: 0.36,
    tintColor: 'rgba(8, 12, 20, 0.28)',
    vignetteStrength: 0.58,
    layers: [
      { url: './assets/forloop/jacket2.jpg', depth: 0.24, pixelArt: false, fit: 'cover-cg' },
    ],
  },
] as const;

export const CUSTOM6_STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'custom6-star-chart-prelude',
    trackId: 'custom6',
    startSec: 0.0,
    endSec: 20.30,
    act: 1,
    locationLabel: 'Star Chart Prelude · Unfolding Sky',
    chapterTag: 'Ep.Custom 6 · I',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.0,
    zoomEnd: 1.06,
    particles: 'starlight',
    particleDensity: 0.62,
    tintColor: 'rgba(14, 20, 48, 0.24)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-op-intro.webp', depth: 0.26, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/celestial-moon.webp', depth: 0.52, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.34 },
    ],
  },
  {
    id: 'custom6-waking-dream',
    trackId: 'custom6',
    startSec: 20.30,
    endSec: 46.82,
    act: 1,
    locationLabel: 'Waking Dream · Imitation Earth',
    chapterTag: 'Ep.Custom 6 · I',
    mode: 'diorama',
    panStart: 0.14,
    panEnd: 0.58,
    zoomStart: 1.0,
    zoomEnd: 1.05,
    particles: 'dust',
    particleDensity: 0.50,
    tintColor: 'rgba(20, 22, 46, 0.24)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/story/ep0-bedroom-0.webp', depth: 0.14, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep0-bedroom-1.webp', depth: 0.34, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep0-bedroom-2.webp', depth: 0.62, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep0-bedroom-top.webp', depth: 0.84, pixelArt: true, fit: 'cover-pan' },
    ],
  },
  {
    id: 'custom6-righteous-circle',
    trackId: 'custom6',
    startSec: 46.82,
    endSec: 62.76,
    act: 1,
    locationLabel: 'Righteous Circle · Dust Into Sky',
    chapterTag: 'Ep.Custom 6 · I',
    mode: 'diorama',
    panStart: 0.20,
    panEnd: 0.72,
    zoomStart: 1.02,
    zoomEnd: 1.07,
    particles: 'starlight',
    particleDensity: 0.64,
    tintColor: 'rgba(18, 24, 52, 0.22)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/story/ep0-deck-0.webp', depth: 0.14, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep0-deck-1.webp', depth: 0.36, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep0-deck-2.webp', depth: 0.64, pixelArt: true, fit: 'cover-pan' },
    ],
  },
  {
    id: 'custom6-withering-flower',
    trackId: 'custom6',
    startSec: 62.76,
    endSec: 85.37,
    act: 2,
    locationLabel: 'O Stars · Withering Flower',
    chapterTag: 'Ep.Custom 6 · II',
    mode: 'cg',
    panStart: 0.45,
    panEnd: 0.55,
    zoomStart: 1.01,
    zoomEnd: 1.08,
    particles: 'petals',
    particleDensity: 0.72,
    tintColor: 'rgba(18, 22, 50, 0.20)',
    vignetteStrength: 0.45,
    layers: [
      { url: './media/neo/cg-ep0-lilium.webp', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/celestial-moon.webp', depth: 0.54, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.28 },
    ],
  },
  {
    id: 'custom6-horizon-threshold',
    trackId: 'custom6',
    startSec: 85.37,
    endSec: 112.23,
    act: 2,
    locationLabel: 'Horizon Threshold · Sea & Earth Rim',
    chapterTag: 'Ep.Custom 6 · II',
    mode: 'diorama',
    panStart: 0.16,
    panEnd: 0.78,
    zoomStart: 1.02,
    zoomEnd: 1.08,
    particles: 'petals',
    particleDensity: 0.78,
    tintColor: 'rgba(14, 28, 54, 0.20)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/story/ep0-garden-0.webp', depth: 0.14, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep0-garden-1.webp', depth: 0.36, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep0-garden-2.webp', depth: 0.64, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep0-garden-top.webp', depth: 0.84, pixelArt: true, fit: 'cover-pan' },
    ],
  },
  {
    id: 'custom6-promise-paws',
    trackId: 'custom6',
    startSec: 112.23,
    endSec: 127.93,
    act: 2,
    locationLabel: 'Carrying a Promise · Paws on Soil',
    chapterTag: 'Ep.Custom 6 · II',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.02,
    zoomEnd: 1.09,
    particles: 'fireflies',
    particleDensity: 0.66,
    tintColor: 'rgba(14, 24, 48, 0.20)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/neo/cg-ep0-paws.webp', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
    ],
  },
  {
    id: 'custom6-neuro-drop1',
    trackId: 'custom6',
    startSec: 127.93,
    endSec: 154.50,
    act: 2,
    locationLabel: 'Prism Rupture · 192 BPM Neurofunk',
    chapterTag: 'Ep.Custom 6 · II',
    mode: 'cg',
    panStart: 0.43,
    panEnd: 0.57,
    zoomStart: 1.04,
    zoomEnd: 1.13,
    particles: 'embers',
    particleDensity: 0.88,
    tintColor: 'rgba(10, 26, 48, 0.18)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/neo/cg-op-prism.webp', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/cg-ep0-shatter5.webp', depth: 0.58, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.32 },
    ],
  },
  {
    id: 'custom6-little-fox-road',
    trackId: 'custom6',
    startSec: 154.50,
    endSec: 174.97,
    act: 3,
    locationLabel: 'Ruler-Drawn Road · Little Fox',
    chapterTag: 'Ep.Custom 6 · III',
    mode: 'diorama',
    panStart: 0.14,
    panEnd: 0.78,
    zoomStart: 1.01,
    zoomEnd: 1.08,
    particles: 'fireflies',
    particleDensity: 0.68,
    tintColor: 'rgba(26, 18, 38, 0.22)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/story/ep1-forest-0.webp', depth: 0.22, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-forest-1.webp', depth: 0.56, pixelArt: true, fit: 'cover-pan' },
    ],
  },
  {
    id: 'custom6-neuro-drop2',
    trackId: 'custom6',
    startSec: 174.97,
    endSec: 214.98,
    act: 3,
    locationLabel: 'Star-Map Corridor · 192 BPM Surge',
    chapterTag: 'Ep.Custom 6 · III',
    mode: 'diorama',
    panStart: 0.12,
    panEnd: 0.86,
    zoomStart: 1.04,
    zoomEnd: 1.11,
    particles: 'embers',
    particleDensity: 0.86,
    tintColor: 'rgba(12, 22, 48, 0.20)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/story/ep1-village-0.webp', depth: 0.16, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-village-3.webp', depth: 0.42, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-village-l5.webp', depth: 0.74, pixelArt: true, fit: 'cover-pan' },
    ],
  },
  {
    id: 'custom6-plastic-moon',
    trackId: 'custom6',
    startSec: 214.98,
    endSec: 230.40,
    act: 3,
    locationLabel: 'Plastic Moon · Mirrored Eyes',
    chapterTag: 'Ep.Custom 6 · III',
    mode: 'cg',
    panStart: 0.47,
    panEnd: 0.53,
    zoomStart: 1.0,
    zoomEnd: 1.05,
    particles: 'starlight',
    particleDensity: 0.54,
    tintColor: 'rgba(18, 16, 44, 0.24)',
    vignetteStrength: 0.50,
    layers: [
      { url: './media/neo/cg-ep0-wakeup.webp', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/celestial-moon.webp', depth: 0.56, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.46 },
    ],
  },
  {
    id: 'custom6-plea-to-time',
    trackId: 'custom6',
    startSec: 230.40,
    endSec: 250.37,
    act: 4,
    locationLabel: 'Plea to Time · Starlight Prayer',
    chapterTag: 'Ep.Custom 6 · IV',
    mode: 'cg',
    panStart: 0.46,
    panEnd: 0.54,
    zoomStart: 1.01,
    zoomEnd: 1.07,
    particles: 'starlight',
    particleDensity: 0.62,
    tintColor: 'rgba(20, 16, 46, 0.20)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/neo/cg-op-pray.webp', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/celestial-moon.webp', depth: 0.54, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.34 },
    ],
  },
  {
    id: 'custom6-picture-book-seam',
    trackId: 'custom6',
    startSec: 250.37,
    endSec: 271.68,
    act: 4,
    locationLabel: 'Picture Book · Frayed Miniature Seam',
    chapterTag: 'Ep.Custom 6 · IV',
    mode: 'diorama',
    panStart: 0.16,
    panEnd: 0.74,
    zoomStart: 1.01,
    zoomEnd: 1.07,
    particles: 'dust',
    particleDensity: 0.58,
    tintColor: 'rgba(20, 18, 44, 0.22)',
    vignetteStrength: 0.46,
    layers: [
      { url: './media/story/ep1-backyard-bg.webp', depth: 0.14, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-backyard-0.webp', depth: 0.34, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-backyard-1.webp', depth: 0.62, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-backyard-top.webp', depth: 0.84, pixelArt: true, fit: 'cover-pan' },
    ],
  },
  {
    id: 'custom6-proof-of-eternity',
    trackId: 'custom6',
    startSec: 271.68,
    endSec: 299.00,
    act: 4,
    locationLabel: 'Proof of Eternity · Embracing a Real Heart',
    chapterTag: 'Ep.Custom 6 · IV',
    mode: 'cg',
    panStart: 0.45,
    panEnd: 0.55,
    zoomStart: 1.02,
    zoomEnd: 1.09,
    particles: 'petals',
    particleDensity: 0.74,
    tintColor: 'rgba(22, 16, 46, 0.18)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/neo/cg-op-comfort.webp', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/cg-piano-okaan.webp', depth: 0.56, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.24 },
    ],
  },
  {
    id: 'custom6-artcore-storm',
    trackId: 'custom6',
    startSec: 299.00,
    endSec: 344.18,
    act: 4,
    locationLabel: 'Astrolabe Fracture · Artcore Overdrive',
    chapterTag: 'Ep.Custom 6 · IV',
    mode: 'diorama',
    panStart: 0.12,
    panEnd: 0.88,
    zoomStart: 1.04,
    zoomEnd: 1.12,
    particles: 'embers',
    particleDensity: 0.94,
    tintColor: 'rgba(24, 12, 48, 0.18)',
    vignetteStrength: 0.44,
    layers: [
      { url: './media/story/ep1-bridge-0.webp', depth: 0.16, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-bridge-1.webp', depth: 0.38, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-bridge-2.webp', depth: 0.66, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-bridge-top.webp', depth: 0.86, pixelArt: true, fit: 'cover-pan' },
      { url: './media/neo/cg-radiation.webp', depth: 0.92, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.22 },
    ],
  },
  {
    id: 'custom6-unmelting-dawn',
    trackId: 'custom6',
    startSec: 344.18,
    endSec: 377.22,
    act: 5,
    locationLabel: 'Unmelting Snow · Woven Earth Dawn',
    chapterTag: 'Ep.Custom 6 · V',
    mode: 'cg',
    panStart: 0.47,
    panEnd: 0.53,
    zoomStart: 1.0,
    zoomEnd: 1.06,
    particles: 'snow',
    particleDensity: 0.72,
    tintColor: 'rgba(16, 28, 48, 0.18)',
    vignetteStrength: 0.45,
    layers: [
      { url: './media/neo/cg-snowwhite.webp', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/celestial-moon.webp', depth: 0.54, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.24 },
    ],
  },
  {
    id: 'custom6-infinite-road',
    trackId: 'custom6',
    startSec: 377.22,
    endSec: 421.82,
    act: 5,
    locationLabel: 'Infinite Road · Tens of Thousands of Years',
    chapterTag: 'Ep.Custom 6 · V',
    mode: 'diorama',
    panStart: 0.14,
    panEnd: 0.84,
    zoomStart: 1.02,
    zoomEnd: 1.10,
    particles: 'petals',
    particleDensity: 0.86,
    tintColor: 'rgba(18, 22, 48, 0.16)',
    vignetteStrength: 0.42,
    layers: [
      { url: './media/story/ep1-shrine-0.webp', depth: 0.18, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-shrine-1.webp', depth: 0.48, pixelArt: true, fit: 'cover-pan' },
      { url: './media/story/ep1-shrine-top.webp', depth: 0.82, pixelArt: true, fit: 'cover-pan' },
    ],
  },
  {
    id: 'custom6-nameless-cliff',
    trackId: 'custom6',
    startSec: 421.82,
    endSec: 453.23,
    act: 5,
    locationLabel: 'Nameless Cliff · Edge of Ground',
    chapterTag: 'Ep.Custom 6 · V',
    mode: 'cg',
    panStart: 0.44,
    panEnd: 0.56,
    zoomStart: 1.02,
    zoomEnd: 1.10,
    particles: 'starlight',
    particleDensity: 0.90,
    tintColor: 'rgba(26, 18, 42, 0.15)',
    vignetteStrength: 0.40,
    layers: [
      { url: './media/neo/cg-ep0-okaan-sky.webp', depth: 0.30, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/celestial-moon.webp', depth: 0.56, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.38 },
    ],
  },
  {
    id: 'custom6-unfading-coda',
    trackId: 'custom6',
    startSec: 453.23,
    endSec: 502.40,
    act: 5,
    locationLabel: 'Unfading Echo · Starlight Horizon',
    chapterTag: 'Ep.Custom 6 · V',
    mode: 'cg',
    panStart: 0.47,
    panEnd: 0.53,
    zoomStart: 1.05,
    zoomEnd: 1.0,
    particles: 'starlight',
    particleDensity: 0.56,
    tintColor: 'rgba(14, 18, 42, 0.22)',
    vignetteStrength: 0.48,
    layers: [
      { url: './media/neo/cg-okaan-remember.webp', depth: 0.28, pixelArt: false, fit: 'cover-cg' },
      { url: './media/neo/celestial-moon.webp', depth: 0.54, pixelArt: false, fit: 'cover-cg', blend: 'screen', opacity: 0.32 },
    ],
  },
] as const;

export function getStoryBeatsForTrack(trackId: CinemaTrackId): readonly StoryBeatSpec[] {
  if (trackId === 'huntress') return EPISODE1_STORY_BEATS;
  if (trackId === 'custom') return CUSTOM_STORY_BEATS;
  if (trackId === 'custom2') return CUSTOM2_STORY_BEATS;
  if (trackId === 'custom3') return CUSTOM3_STORY_BEATS;
  if (trackId === 'custom4') return CUSTOM4_STORY_BEATS;
  if (trackId === 'custom5') return CUSTOM5_STORY_BEATS;
  if (trackId === 'custom6') return CUSTOM6_STORY_BEATS;
  return CHAPTER0_STORY_BEATS;
}

export function resolveStoryDioramaBeat(
  trackId: CinemaTrackId,
  songTimeSec: number,
): ResolvedStoryBeat {
  const beats = getStoryBeatsForTrack(trackId);
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);

  let idx = beats.length - 1;
  for (let i = 0; i < beats.length; i++) {
    if (t < beats[i].endSec) {
      idx = i;
      break;
    }
  }

  const beat = beats[idx];
  const nextBeat = idx + 1 < beats.length ? beats[idx + 1] : null;
  const span = Math.max(0.001, beat.endSec - beat.startSec);
  const rawProgress = clamp((t - beat.startSec) / span, 0, 1);
  // Subtle S-curve ease on pan so camera accelerates and settles softly
  const eased = rawProgress * rawProgress * (3 - 2 * rawProgress);
  const panT = lerp(beat.panStart, beat.panEnd, eased);
  const zoom = lerp(beat.zoomStart ?? 1, beat.zoomEnd ?? 1, eased);

  return {
    beat,
    nextBeat,
    beatIndex: idx,
    progress: rawProgress,
    panT,
    zoom,
  };
}

export interface AmbientDioramaMotion {
  /** Autonomous gentle figure-eight parallax sway (-1..1 normalized) */
  driftX: number;
  driftY: number;
  /** Subtle organic camera breathing multiplier (1.0 .. ~1.022) */
  breathZoom: number;
  /** Smoothly drifting phase (0..1) for volumetric light beams & mist */
  lightBeamShift: number;
  /** Calm ambient glow intensity (0..1) modulated gently by music energy */
  lightBeamAlpha: number;
  /** Gentle opacity multiplier for screen/lighter room lighting layers */
  overlayOpacityMult: number;
}

export interface SceneTransitionPose {
  incomingAlpha: number;
  incomingScale: number;
  incomingOffsetY: number;
  outgoingScale: number;
  outgoingOffsetY: number;
  veilAlpha: number;
}

/**
 * Pure autonomous living-motion solver for the 2.5D Story Diorama.
 * Keeps backgrounds gently breathing, gliding, and sunlit even without pointer motion,
 * with strictly zero screen shake or jarring jumps.
 */
export function computeAmbientDioramaMotion(params: {
  timeSec: number;
  bass: number;
  playing: boolean;
  mode: 'diorama' | 'cg' | 'credits';
}): AmbientDioramaMotion {
  const t = Number.isFinite(params.timeSec) ? params.timeSec : 0;
  const bass = clamp(Number.isFinite(params.bass) ? params.bass : 0, 0, 1);
  const tempoMult = params.playing ? 1 : 0.55;
  const modeAmp = params.mode === 'credits' ? 0.35 : params.mode === 'cg' ? 0.72 : 1;

  // Slow Lissajous figure-eight parallax drift (period ~14-23s) so rooms breathe naturally
  const driftX =
    (Math.sin(t * 0.29 * tempoMult) * 0.16 + Math.sin(t * 0.13 * tempoMult + 1.4) * 0.08) *
    modeAmp;
  const driftY =
    (Math.cos(t * 0.22 * tempoMult + 0.6) * 0.12 + Math.sin(t * 0.11 * tempoMult) * 0.05) *
    modeAmp;

  // Serene organic breathing zoom + soft musical warmth (no camera kick/jolt)
  const breathWave = 0.5 + 0.5 * Math.sin(t * 0.42 * tempoMult);
  const breathZoom = 1 + breathWave * 0.012 * modeAmp + bass * 0.008 * modeAmp;

  const lightBeamShift = ((t * 0.032 * tempoMult) % 1 + 1) % 1;
  const lightBeamAlpha = clamp(0.45 + 0.32 * Math.sin(t * 0.55 * tempoMult + 0.4) + bass * 0.22, 0.25, 0.98);
  const overlayOpacityMult = clamp(0.84 + 0.22 * Math.sin(t * 0.62 * tempoMult) + bass * 0.14, 0.72, 1.24);

  return {
    driftX,
    driftY,
    breathZoom,
    lightBeamShift,
    lightBeamAlpha,
    overlayOpacityMult,
  };
}

/**
 * Pure depth-parallax transition curve between outgoing and incoming 2.5D scenes.
 */
export function computeSceneTransitionPose(rawFadeAlpha: number): SceneTransitionPose {
  const t = clamp(rawFadeAlpha, 0, 1);
  const smooth = t * t * (3 - 2 * t);
  const veilAlpha = Math.sin(smooth * Math.PI) * 0.14;

  return {
    incomingAlpha: smooth,
    incomingScale: lerp(1.032, 1.0, smooth),
    incomingOffsetY: lerp(10, 0, smooth),
    outgoingScale: lerp(1.0, 0.978, smooth),
    outgoingOffsetY: lerp(0, -8, smooth),
    veilAlpha,
  };
}

export type StoryFilterMode =
  | 'auto'
  | 'kodak2383'
  | 'eterna'
  | 'cinestill'
  | 'bleach'
  | 'archival'
  | 'cinema'
  | 'lilac'
  | 'nocturne'
  | 'frost'
  | 'dream'
  | 'velvet'
  | 'vhs'
  | 'glitch'
  | 'mono'
  | 'porcelain'
  | 'overdrive';

export type CinemaLetterboxMode = 'auto' | 'scope' | 'off';

export interface StoryFilterPresetMeta {
  id: StoryFilterMode;
  label: string;
  hint: string;
  swatchA: string;
  swatchB: string;
  group: 'stock' | 'mood';
}

export const STORY_FILTER_PRESETS: readonly StoryFilterPresetMeta[] = [
  { id: 'auto',      label: 'Auto',          hint: 'Act-synced cinema',        swatchA: '#d4a6f4', swatchB: '#f2c48d', group: 'stock' },
  { id: 'kodak2383', label: 'Kodak 2383',    hint: 'Warm ivory · teal print',  swatchA: '#f2c98e', swatchB: '#264f66', group: 'stock' },
  { id: 'eterna',    label: 'Fuji Eterna',   hint: 'Soft JP cinema roll-off',  swatchA: '#e8d8c8', swatchB: '#6a8a9c', group: 'stock' },
  { id: 'cinestill', label: 'Cinestill 800', hint: 'Tungsten night halation',  swatchA: '#f08a62', swatchB: '#2c4c7c', group: 'stock' },
  { id: 'bleach',    label: 'Bleach Bypass', hint: 'Silver-retained drama',    swatchA: '#d8d4dc', swatchB: '#383644', group: 'stock' },
  { id: 'archival',  label: 'Archival B&W',  hint: 'Warm selenium gelatin',    swatchA: '#dfd8cc', swatchB: '#46413c', group: 'stock' },
  { id: 'cinema',    label: 'Cinema',        hint: 'Porcelain warm film',      swatchA: '#dfc0ff', swatchB: '#f2c896', group: 'mood' },
  { id: 'lilac',     label: 'Lilac',         hint: 'Astral lavender bloom',    swatchA: '#c694ff', swatchB: '#f4c8ff', group: 'mood' },
  { id: 'nocturne',  label: 'Nocturne',      hint: 'Silver-indigo moon',       swatchA: '#8caeff', swatchB: '#b992ff', group: 'mood' },
  { id: 'frost',     label: 'Frost',         hint: 'ELOXSPHERE soft snow',     swatchA: '#b8e4ff', swatchB: '#e8dcff', group: 'mood' },
  { id: 'dream',     label: 'Dream',         hint: 'Soft halation mist',       swatchA: '#eab8ff', swatchB: '#ffd4c8', group: 'mood' },
  { id: 'velvet',    label: 'Velvet',        hint: '35mm crimson plum',        swatchA: '#e04274', swatchB: '#9e4cd4', group: 'mood' },
  { id: 'porcelain', label: 'Porcelain',     hint: 'Clean neutral glass',      swatchA: '#efe8f7', swatchB: '#b6a8ca', group: 'mood' },
  { id: 'mono',      label: 'Mono',          hint: 'Silver noir memory',       swatchA: '#cfc9da', swatchB: '#70687d', group: 'mood' },
  { id: 'vhs',       label: 'VHS',           hint: 'Analog tape chroma',       swatchA: '#e45282', swatchB: '#70b6ff', group: 'mood' },
  { id: 'glitch',    label: 'Glitch',        hint: 'Prism fracture split',     swatchA: '#ff2e6c', swatchB: '#4cf0ff', group: 'mood' },
  { id: 'overdrive', label: 'Overdrive',     hint: 'High-contrast neon',       swatchA: '#ff2b78', swatchB: '#28f0ff', group: 'mood' },
] as const;

export interface StoryOpticalSettings {
  /** Multiplier 0..1.25 (default 1.0) scaling optical overlays & color depth */
  intensity: number;
  /** Toggle volumetric god-rays, anamorphic lens flare, halation, and Pro-Mist diffusion */
  enableGlow: boolean;
  /** Toggle organic 24fps 35mm fine film grain and subtle analog texture */
  enableAnalog: boolean;
  /** Black Pro-Mist 1/4 & 35mm highlight halation strength 0..1.2 (default 0.55) */
  halation?: number;
  /** Organic 24fps 35mm silver-halide film grain strength 0..1.0 (default 0.35) */
  grain?: number;
  /** Color temperature shift -1 (cool moonlight) .. +1 (warm tungsten), default 0 */
  warmth?: number;
  /** Matte film black-point lift 0..0.6 (default 0.12) */
  fade?: number;
  /** Anamorphic 2.39:1 cinema letterbox framing override */
  letterbox?: CinemaLetterboxMode;
  /** Dedicated Bio Card optical filter reaction mode ('sync' follows Look, or independent card lens, or 'off') */
  cardFilter?: import('./bioCardSync').BioCardFilterMode;
  /** Transient hold-to-compare original ungraded frame (never persisted) */
  bypass?: boolean;
}

export const DEFAULT_STORY_OPTICAL_SETTINGS: Required<Omit<StoryOpticalSettings, 'bypass'>> & {
  bypass?: boolean;
} = {
  intensity: 1,
  enableGlow: true,
  enableAnalog: true,
  halation: 0.55,
  grain: 0.35,
  warmth: 0,
  fade: 0.12,
  letterbox: 'auto',
  cardFilter: 'sync',
  bypass: false,
};

export interface StoryCinemaFilterInput {
  trackId: CinemaTrackId;
  songTimeSec: number;
  act: ActNumber;
  bass: number;
  deadProgress: number;
  glitchIntensity: number;
  isClimaxCut: boolean;
  /** Optional manual override selected by the user; 'auto' or omitted uses act-choreographed film grades */
  overrideMode?: StoryFilterMode;
  /** Optional optical effect intensity multiplier (0..1.25, default 1) */
  intensity?: number;
  /** Optional toggle for luminous glow, god-rays, bokeh, Pro-Mist, and anamorphic streak (default true) */
  enableGlow?: boolean;
  /** Optional toggle for 24fps film grain, analog scanlines, scratches, and 35mm gate frame (default true) */
  enableAnalog?: boolean;
  /** Black Pro-Mist / 35mm highlight halation strength (0..1.2, default 0.55) */
  halation?: number;
  /** Organic 24fps 35mm silver-halide film grain strength (0..1.0, default 0.35) */
  grain?: number;
  /** Color temperature shift (-1 cool .. +1 warm, default 0) */
  warmth?: number;
  /** Matte film black-point lift (0..0.6, default 0.12) */
  fade?: number;
  /** Hold-to-compare bypass: disables all grading to inspect raw frame */
  bypass?: boolean;
}

export interface StoryCinemaFilterState {
  presetTag:
    | 'kodak2383'
    | 'eterna'
    | 'cinestill'
    | 'bleach'
    | 'archival'
    | 'cinema'
    | 'lilac'
    | 'dream'
    | 'frost'
    | 'velvet'
    | 'vhs'
    | 'glitch'
    | 'mono'
    | 'nocturne'
    | 'dawn'
    | 'porcelain'
    | 'overdrive';
  contrast: number;
  saturate: number;
  brightness: number;
  hueRotateDeg: number;
  cssFilter: string;
  /** Optional SVG feColorMatrix 5x4 film-stock LUT filter id (e.g. 'film-lut-kodak2383') */
  svgFilterId: string | null;
  /** Soft optical lens halation bloom over highlights */
  halationAlpha: number;
  halationColor: string;
  /** True highlight-thresholded Black Pro-Mist & 35mm halation pass */
  proMistAlpha: number;
  proMistColor: string;
  /** Split-tone film shadow lift tint */
  splitShadowColor: string;
  splitShadowAlpha: number;
  /** Split-tone film highlight tint */
  splitHighlightColor: string;
  splitHighlightAlpha: number;
  /** Film matte black-point toe lift (lifted cinema blacks) */
  blackLiftAlpha: number;
  blackLiftColor: string;
  /** Organic 24fps 35mm monochrome silver-halide grain strength */
  filmGrainAlpha: number;
  /** Effective color temperature shift (-1..1) */
  warmthShift: number;
  /** Smooth optical cos^4 peripheral lens falloff */
  lensFalloffAlpha: number;
  /** Diagonal anamorphic light-leak / volumetric shaft intensity */
  lightLeakAlpha: number;
  lightLeakColorA: string;
  lightLeakColorB: string;
  /** Subtle analog VHS / CRT scanlines (strictly 0 on serene & film-stock acts) */
  scanlineAlpha: number;
  /** Delicate vertical analog film scratches during trauma / nightmares */
  filmScratchAlpha: number;
  /** Crisp lateral optical RGB prism split during climax, VHS trauma, or Wolf Howl */
  rgbSplitPx: number;
  /** Peripheral crimson trauma or moonlit frost rim pressure */
  rimTintAlpha: number;
  rimTintColor: string;
  /** Lunar / Dawn diagonal god-ray intensity */
  godRayAlpha: number;
  godRayColor: string;
  /** Subtle horizontal cinema anamorphic lens streak */
  anamorphicFlareAlpha: number;
  anamorphicFlareColor: string;
  /** Soft drifting atmospheric optical bokeh glints */
  bokehAlpha: number;
  bokehColor: string;
  /** Slow-drifting analog VHS chroma tracking bar */
  vhsTrackBandAlpha: number;
  /** Subtle 35mm film gate corner registration hairlines */
  gateFrameAlpha: number;
}

/**
 * Pure deterministic cinematic optical filter solver for Chapter 0 ("Merry Go Round")
 * and Episode 1 ("Huntress"). Supports both act-choreographed automatic grading and
 * artisanal 35mm film-stock LUT presets (Kodak 2383, Fuji Eterna, Cinestill 800T,
 * Bleach Bypass, Silver Archival) with Pro-Mist halation, 24fps film grain,
 * split-toning, warmth, matte black lift, and hold-to-compare bypass.
 */
export function computeStoryCinemaFilterState(
  input: StoryCinemaFilterInput,
): StoryCinemaFilterState {
  const t = Number.isFinite(input.songTimeSec) ? Math.max(0, input.songTimeSec) : 0;
  const bass = clamp(Number.isFinite(input.bass) ? input.bass : 0, 0, 1);
  const dead = clamp(Number.isFinite(input.deadProgress) ? input.deadProgress : 0, 0, 1);
  const beatGlitch = clamp(Number.isFinite(input.glitchIntensity) ? input.glitchIntensity : 0, 0, 1);
  const climax = input.isClimaxCut ? 1 : 0;
  const override = input.overrideMode && input.overrideMode !== 'auto' ? input.overrideMode : null;
  const bypass = Boolean(input.bypass);
  const intensity = bypass
    ? 0
    : clamp(
        typeof input.intensity === 'number' && Number.isFinite(input.intensity) ? input.intensity : 1,
        0,
        1.25,
      );
  const enableGlow = !bypass && input.enableGlow !== false;
  const enableAnalog = !bypass && input.enableAnalog !== false;
  const halationControl = clamp(
    typeof input.halation === 'number' && Number.isFinite(input.halation) ? input.halation : 0.55,
    0,
    1.2,
  );
  const grainControl = clamp(
    typeof input.grain === 'number' && Number.isFinite(input.grain) ? input.grain : 0.35,
    0,
    1,
  );
  const warmthControl = clamp(
    typeof input.warmth === 'number' && Number.isFinite(input.warmth) ? input.warmth : 0,
    -1,
    1,
  );
  const fadeControl = clamp(
    typeof input.fade === 'number' && Number.isFinite(input.fade) ? input.fade : 0.12,
    0,
    0.6,
  );

  let presetTag: StoryCinemaFilterState['presetTag'] = 'cinema';
  let contrast = 1.06;
  let saturate = 1.12;
  let brightness = 1.0;
  let hueRotateDeg = 0;
  let svgFilterId: string | null = null;
  let halationAlpha = 0.14;
  let halationColor = '#d4a6f4';
  let proMistAlpha = 0.24;
  let proMistColor = '#f2dfc8';
  let splitShadowColor = '#151c2e';
  let splitShadowAlpha = 0.12;
  let splitHighlightColor = '#f4e4d0';
  let splitHighlightAlpha = 0.10;
  let blackLiftAlpha = 0.08;
  let blackLiftColor = '#151320';
  let filmGrainBase = 0.055;
  let lensFalloffAlpha = 0.18;
  let lightLeakAlpha = 0.16;
  let lightLeakColorA = '#d8b0ff';
  let lightLeakColorB = '#f2c48d';
  let scanlineAlpha = 0;
  let filmScratchAlpha = 0;
  let rgbSplitPx = 0;
  let rimTintAlpha = 0.10;
  let rimTintColor = '#8f5cd8';
  let godRayAlpha = 0.16;
  let godRayColor = '#e6c8ff';
  let anamorphicFlareAlpha = 0.08;
  let anamorphicFlareColor = '#e6c8ff';
  let bokehAlpha = 0.10;
  let bokehColor = '#e6c8ff';
  let vhsTrackBandAlpha = 0;
  let gateFrameAlpha = 0;

  if (override) {
    presetTag = override;
    if (override === 'kodak2383') {
      // Kodak 2383 Theatrical Print Film — warm golden highlights + cool slate-teal print shadows
      svgFilterId = 'film-lut-kodak2383';
      contrast = 1.09 + bass * 0.03;
      saturate = 1.08 + bass * 0.04;
      brightness = 1.01;
      hueRotateDeg = 0;
      halationAlpha = 0.22 + bass * 0.06;
      halationColor = '#f4c890';
      proMistAlpha = 0.34 + bass * 0.08;
      proMistColor = '#f6c28b';
      splitShadowColor = '#122633';
      splitShadowAlpha = 0.18;
      splitHighlightColor = '#f9dfb4';
      splitHighlightAlpha = 0.14;
      blackLiftAlpha = 0.12;
      blackLiftColor = '#131d24';
      filmGrainBase = 0.068;
      lensFalloffAlpha = 0.24;
      lightLeakAlpha = 0.14 + bass * 0.05;
      lightLeakColorA = '#f2c48c';
      lightLeakColorB = '#5b8ea6';
      rimTintAlpha = 0.14;
      rimTintColor = '#1e3c4c';
      godRayAlpha = 0.20 + bass * 0.06;
      godRayColor = '#fde4bd';
      anamorphicFlareAlpha = 0.14 + bass * 0.06;
      anamorphicFlareColor = '#f6d29c';
      bokehAlpha = 0.16;
      bokehColor = '#fce8c8';
      gateFrameAlpha = 0.18;
    } else if (override === 'eterna') {
      // Fuji Eterna 250D — beloved Japanese anime PV / film stock: silky roll-off, clean pastel tones
      svgFilterId = 'film-lut-eterna';
      contrast = 0.99 + bass * 0.02;
      saturate = 0.96 + bass * 0.04;
      brightness = 1.03;
      hueRotateDeg = 0;
      halationAlpha = 0.24 + bass * 0.06;
      halationColor = '#f2e0d4';
      proMistAlpha = 0.40 + bass * 0.07;
      proMistColor = '#f4e4d6';
      splitShadowColor = '#1a2530';
      splitShadowAlpha = 0.15;
      splitHighlightColor = '#f7ebde';
      splitHighlightAlpha = 0.13;
      blackLiftAlpha = 0.16;
      blackLiftColor = '#1b2029';
      filmGrainBase = 0.058;
      lensFalloffAlpha = 0.20;
      lightLeakAlpha = 0.12 + bass * 0.04;
      lightLeakColorA = '#ecdcc8';
      lightLeakColorB = '#9bb8c8';
      rimTintAlpha = 0.10;
      rimTintColor = '#5d7a8c';
      godRayAlpha = 0.22 + bass * 0.06;
      godRayColor = '#f7ede2';
      anamorphicFlareAlpha = 0.12 + bass * 0.05;
      anamorphicFlareColor = '#eef2f6';
      bokehAlpha = 0.20;
      bokehColor = '#f8f0e8';
      gateFrameAlpha = 0.14;
    } else if (override === 'cinestill') {
      // Cinestill 800T — tungsten 35mm night stock: sapphire-cyan shadows + red-amber highlight halation
      svgFilterId = 'film-lut-cinestill';
      contrast = 1.10 + bass * 0.04;
      saturate = 1.12 + bass * 0.06;
      brightness = 0.99;
      hueRotateDeg = -2;
      halationAlpha = 0.26 + bass * 0.08;
      halationColor = '#f27858';
      proMistAlpha = 0.44 + bass * 0.10;
      proMistColor = '#f47858';
      splitShadowColor = '#12223c';
      splitShadowAlpha = 0.20;
      splitHighlightColor = '#ffcaa6';
      splitHighlightAlpha = 0.14;
      blackLiftAlpha = 0.11;
      blackLiftColor = '#121a2a';
      filmGrainBase = 0.078;
      lensFalloffAlpha = 0.26;
      lightLeakAlpha = 0.16 + bass * 0.06;
      lightLeakColorA = '#f07c5c';
      lightLeakColorB = '#4f88c8';
      rimTintAlpha = 0.18;
      rimTintColor = '#1f426e';
      godRayAlpha = 0.18 + bass * 0.06;
      godRayColor = '#b8d8ff';
      anamorphicFlareAlpha = 0.20 + bass * 0.08;
      anamorphicFlareColor = '#88c6ff';
      bokehAlpha = 0.22;
      bokehColor = '#ffc8a8';
      gateFrameAlpha = 0.20;
    } else if (override === 'bleach') {
      // Silver-Retained Bleach Bypass — dramatic desaturated contrast, deep sculptural shadows
      svgFilterId = 'film-lut-bleach';
      contrast = 1.18 + bass * 0.05;
      saturate = 0.68 + bass * 0.05;
      brightness = 0.97;
      hueRotateDeg = 0;
      halationAlpha = 0.14 + bass * 0.05;
      halationColor = '#e2dce8';
      proMistAlpha = 0.26 + bass * 0.06;
      proMistColor = '#e8e4ee';
      splitShadowColor = '#151822';
      splitShadowAlpha = 0.16;
      splitHighlightColor = '#ece8f0';
      splitHighlightAlpha = 0.12;
      blackLiftAlpha = 0.08;
      blackLiftColor = '#13141c';
      filmGrainBase = 0.082;
      lensFalloffAlpha = 0.30;
      lightLeakAlpha = 0.08;
      lightLeakColorA = '#d4d0dc';
      lightLeakColorB = '#767a8a';
      rimTintAlpha = 0.22;
      rimTintColor = '#282c3a';
      godRayAlpha = 0.16;
      godRayColor = '#e6e4ee';
      anamorphicFlareAlpha = 0.14 + bass * 0.06;
      anamorphicFlareColor = '#d8dce8';
      bokehAlpha = 0.08;
      bokehColor = '#e6e4ec';
      gateFrameAlpha = 0.24;
    } else if (override === 'archival') {
      // Warm Selenium Silver Gelatin Print — editorial archival B&W with velvet matte blacks
      svgFilterId = 'film-lut-archival';
      contrast = 1.12 + bass * 0.04;
      saturate = 0.24;
      brightness = 1.0;
      hueRotateDeg = 0;
      halationAlpha = 0.18 + bass * 0.05;
      halationColor = '#ebe3d6';
      proMistAlpha = 0.30 + bass * 0.06;
      proMistColor = '#efe6d8';
      splitShadowColor = '#1e1c1a';
      splitShadowAlpha = 0.15;
      splitHighlightColor = '#f4ecde';
      splitHighlightAlpha = 0.14;
      blackLiftAlpha = 0.18;
      blackLiftColor = '#1d1b18';
      filmGrainBase = 0.088;
      lensFalloffAlpha = 0.28;
      lightLeakAlpha = 0.08;
      lightLeakColorA = '#e4dccb';
      lightLeakColorB = '#948b7c';
      rimTintAlpha = 0.20;
      rimTintColor = '#2d2924';
      godRayAlpha = 0.16;
      godRayColor = '#f2eadc';
      anamorphicFlareAlpha = 0.08;
      anamorphicFlareColor = '#ece4d6';
      bokehAlpha = 0.10;
      bokehColor = '#f2eadc';
      gateFrameAlpha = 0.26;
    } else if (override === 'porcelain') {
      contrast = 1.02;
      saturate = 1.02;
      brightness = 1.0;
      hueRotateDeg = 0;
      halationAlpha = 0.06;
      halationColor = '#efe8f7';
      proMistAlpha = 0.12;
      proMistColor = '#f4eefc';
      splitShadowAlpha = 0.04;
      splitHighlightAlpha = 0.04;
      blackLiftAlpha = 0.04;
      filmGrainBase = 0.025;
      lensFalloffAlpha = 0.12;
      lightLeakAlpha = 0.05;
      lightLeakColorA = '#e8dcf7';
      lightLeakColorB = '#d4c2eb';
      rimTintAlpha = 0.05;
      rimTintColor = '#7d6b99';
      godRayAlpha = 0.06;
      godRayColor = '#f4eeff';
      anamorphicFlareAlpha = 0;
      bokehAlpha = 0;
    } else if (override === 'lilac') {
      contrast = 1.08 + bass * 0.05;
      saturate = 1.24 + bass * 0.10;
      brightness = 1.03;
      hueRotateDeg = 6;
      halationAlpha = 0.30 + bass * 0.10;
      halationColor = '#d6a6ff';
      lightLeakAlpha = 0.28 + bass * 0.10;
      lightLeakColorA = '#c892ff';
      lightLeakColorB = '#f8c8ff';
      rimTintAlpha = 0.20 + bass * 0.08;
      rimTintColor = '#9b64e8';
      godRayAlpha = 0.30 + bass * 0.08;
      godRayColor = '#ead2ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.12;
      anamorphicFlareColor = '#e6c2ff';
      bokehAlpha = 0.26 + bass * 0.10;
      bokehColor = '#f0d8ff';
    } else if (override === 'frost') {
      contrast = 1.07 + bass * 0.04;
      saturate = 1.08 + bass * 0.08;
      brightness = 1.04;
      hueRotateDeg = -8;
      halationAlpha = 0.28 + bass * 0.08;
      halationColor = '#c8e8ff';
      lightLeakAlpha = 0.24 + bass * 0.08;
      lightLeakColorA = '#9ed4ff';
      lightLeakColorB = '#e6dcff';
      rimTintAlpha = 0.22 + bass * 0.06;
      rimTintColor = '#6c9be0';
      godRayAlpha = 0.30 + bass * 0.08;
      godRayColor = '#e2f4ff';
      anamorphicFlareAlpha = 0.24 + bass * 0.10;
      anamorphicFlareColor = '#b4e4ff';
      bokehAlpha = 0.24 + bass * 0.08;
      bokehColor = '#e8f6ff';
    } else if (override === 'velvet') {
      contrast = 1.18 + bass * 0.07;
      saturate = 1.20 + bass * 0.10;
      brightness = 0.96;
      hueRotateDeg = -5;
      halationAlpha = 0.24 + bass * 0.12;
      halationColor = '#f05a8c';
      lightLeakAlpha = 0.26 + bass * 0.12;
      lightLeakColorA = '#d62e66';
      lightLeakColorB = '#9a4cd4';
      scanlineAlpha = 0.06;
      filmScratchAlpha = 0.16 + bass * 0.10;
      rgbSplitPx = clamp(1.6 + bass * 1.8 + climax * 1.1, 0, 4.4);
      rimTintAlpha = 0.34 + bass * 0.12;
      rimTintColor = '#a81e4e';
      godRayAlpha = 0.14;
      godRayColor = '#ff98be';
      anamorphicFlareAlpha = 0.18 + bass * 0.12;
      anamorphicFlareColor = '#ff5a92';
      bokehAlpha = 0.12;
      bokehColor = '#ff9ec4';
      gateFrameAlpha = 0.28;
    } else if (override === 'nocturne') {
      contrast = 1.12 + bass * 0.05;
      saturate = 1.12 + bass * 0.08;
      brightness = 0.97;
      hueRotateDeg = -5;
      halationAlpha = 0.20 + bass * 0.08;
      halationColor = '#a8c4ff';
      lightLeakAlpha = 0.20 + bass * 0.08;
      lightLeakColorA = '#9ab8ff';
      lightLeakColorB = '#c898ff';
      rimTintAlpha = 0.20 + bass * 0.08;
      rimTintColor = '#6682e0';
      godRayAlpha = 0.26 + bass * 0.10;
      godRayColor = '#c8dcff';
      anamorphicFlareAlpha = 0.14 + bass * 0.08;
      anamorphicFlareColor = '#9ec4ff';
      bokehAlpha = 0.16;
      bokehColor = '#c6daff';
    } else if (override === 'dream') {
      contrast = 1.04 + bass * 0.04;
      saturate = 1.22 + bass * 0.10;
      brightness = 1.04;
      hueRotateDeg = 3;
      halationAlpha = 0.32 + bass * 0.10;
      halationColor = '#f0ccff';
      lightLeakAlpha = 0.28 + bass * 0.10;
      lightLeakColorA = '#e4b8ff';
      lightLeakColorB = '#ffd8be';
      rimTintAlpha = 0.16;
      rimTintColor = '#b488f0';
      godRayAlpha = 0.28 + bass * 0.08;
      godRayColor = '#fff0f8';
      anamorphicFlareAlpha = 0.18 + bass * 0.08;
      anamorphicFlareColor = '#ffe0f2';
      bokehAlpha = 0.30 + bass * 0.08;
      bokehColor = '#ffe4f6';
    } else if (override === 'vhs') {
      contrast = 1.16 + bass * 0.08;
      saturate = 1.12 + bass * 0.10;
      brightness = 0.96;
      hueRotateDeg = -3;
      halationAlpha = 0.20 + bass * 0.10;
      halationColor = '#f06a98';
      lightLeakAlpha = 0.22 + bass * 0.10;
      lightLeakColorA = '#df5486';
      lightLeakColorB = '#7cc2ff';
      scanlineAlpha = 0.20 + beatGlitch * 0.08;
      filmScratchAlpha = 0.22 + bass * 0.12;
      rgbSplitPx = clamp(2.2 + bass * 2.2 + climax * 1.4, 0, 5.8);
      rimTintAlpha = 0.26 + bass * 0.12;
      rimTintColor = '#b82e60';
      godRayAlpha = 0.10;
      godRayColor = '#ffa4c6';
      anamorphicFlareAlpha = 0.14 + bass * 0.10;
      anamorphicFlareColor = '#ff72a6';
      bokehAlpha = 0.04;
      vhsTrackBandAlpha = 0.30 + bass * 0.14;
      gateFrameAlpha = 0.34;
    } else if (override === 'glitch') {
      contrast = 1.24 + bass * 0.10;
      saturate = 1.18 + bass * 0.18;
      brightness = 0.97 + bass * 0.04;
      hueRotateDeg = -7;
      halationAlpha = 0.22 + bass * 0.12;
      halationColor = '#ff3674';
      lightLeakAlpha = 0.22 + bass * 0.12;
      lightLeakColorA = '#ff2a68';
      lightLeakColorB = '#48e8ff';
      scanlineAlpha = 0.24 + beatGlitch * 0.10;
      filmScratchAlpha = 0.30 + bass * 0.14;
      rgbSplitPx = clamp(3.4 + bass * 2.8 + climax * 1.6, 0, 8.2);
      rimTintAlpha = 0.36 + bass * 0.14;
      rimTintColor = '#cc1c54';
      godRayAlpha = 0.12;
      godRayColor = '#7eeeff';
      anamorphicFlareAlpha = 0.26 + bass * 0.14;
      anamorphicFlareColor = '#58eeff';
      bokehAlpha = 0.04;
      vhsTrackBandAlpha = 0.38 + bass * 0.16;
      gateFrameAlpha = 0.30;
    } else if (override === 'mono') {
      contrast = 1.20 + bass * 0.06;
      saturate = 0.18;
      brightness = 0.95;
      hueRotateDeg = 0;
      halationAlpha = 0.16 + bass * 0.06;
      halationColor = '#e4deee';
      lightLeakAlpha = 0.12;
      lightLeakColorA = '#dcd6e8';
      lightLeakColorB = '#9a92a8';
      scanlineAlpha = 0.10;
      filmScratchAlpha = 0.24 + bass * 0.10;
      rgbSplitPx = 0;
      rimTintAlpha = 0.26;
      rimTintColor = '#3a3448';
      godRayAlpha = 0.18;
      godRayColor = '#ece8f4';
      anamorphicFlareAlpha = 0.10;
      anamorphicFlareColor = '#e6e2ee';
      bokehAlpha = 0.08;
      bokehColor = '#ece8f4';
      gateFrameAlpha = 0.36;
    } else if (override === 'overdrive') {
      contrast = 1.22 + bass * 0.10;
      saturate = 1.38 + bass * 0.16;
      brightness = 1.02 + bass * 0.04;
      hueRotateDeg = -4;
      halationAlpha = 0.28 + bass * 0.14;
      halationColor = '#ff3d8c';
      lightLeakAlpha = 0.28 + bass * 0.12;
      lightLeakColorA = '#ff2878';
      lightLeakColorB = '#2cecff';
      scanlineAlpha = 0.16;
      filmScratchAlpha = 0.14;
      rgbSplitPx = clamp(2.8 + bass * 2.6 + climax * 1.4, 0, 7.6);
      rimTintAlpha = 0.34 + bass * 0.14;
      rimTintColor = '#d81e66';
      godRayAlpha = 0.24 + bass * 0.10;
      godRayColor = '#7cf0ff';
      anamorphicFlareAlpha = 0.30 + bass * 0.14;
      anamorphicFlareColor = '#ff4c9c';
      bokehAlpha = 0.18;
      bokehColor = '#84f0ff';
      vhsTrackBandAlpha = 0.18;
    } else {
      // 'cinema'
      contrast = 1.08 + bass * 0.04;
      saturate = 1.16 + bass * 0.08;
      brightness = 1.01;
      hueRotateDeg = 1;
      halationAlpha = 0.20 + bass * 0.08;
      halationColor = '#dfc0ff';
      lightLeakAlpha = 0.22 + bass * 0.08;
      lightLeakColorA = '#d8b4ff';
      lightLeakColorB = '#f2c896';
      rimTintAlpha = 0.14 + bass * 0.05;
      rimTintColor = '#9b6ee0';
      godRayAlpha = 0.24 + bass * 0.08;
      godRayColor = '#f0dcff';
      anamorphicFlareAlpha = 0.16 + bass * 0.08;
      anamorphicFlareColor = '#f4d8ff';
      bokehAlpha = 0.16;
      bokehColor = '#f2dcff';
      gateFrameAlpha = 0.16;
    }
  } else if (input.trackId === 'custom') {
    // EP.CUSTOM ("MORE THAN JUST HYPERTRANCE"): Lilac Signal -> Overdrive Drop I -> Switch Glitch -> Euphoria -> Cradle Frost -> 600 BPM Extratone Glitch -> Supernova Anthem -> Vinyl Dawn
    if (t >= 285.0) {
      presetTag = 'dawn';
      contrast = 1.06 + bass * 0.04;
      saturate = 1.18 + bass * 0.08;
      brightness = 1.03;
      hueRotateDeg = 4;
      halationAlpha = 0.28 + bass * 0.08;
      halationColor = '#e4c2ff';
      lightLeakAlpha = 0.26 + bass * 0.08;
      lightLeakColorA = '#c89eff';
      lightLeakColorB = '#8ceeff';
      rimTintAlpha = 0.14;
      rimTintColor = '#9b74e8';
      godRayAlpha = 0.30 + bass * 0.08;
      godRayColor = '#f2e0ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.08;
      anamorphicFlareColor = '#b4eeff';
      bokehAlpha = 0.26 + bass * 0.08;
      bokehColor = '#f0dcff';
    } else if (t >= 238.5) {
      // Final Hypertrance Supernova Anthem
      presetTag = 'overdrive';
      contrast = 1.18 + bass * 0.08;
      saturate = 1.34 + bass * 0.14;
      brightness = 1.03 + bass * 0.03;
      hueRotateDeg = 4;
      halationAlpha = 0.32 + bass * 0.12;
      halationColor = '#f078ff';
      lightLeakAlpha = 0.30 + bass * 0.12;
      lightLeakColorA = '#ff4ec2';
      lightLeakColorB = '#38f2ff';
      scanlineAlpha = 0.08;
      rgbSplitPx = clamp(1.4 + bass * 1.8 + climax * 1.0, 0, 4.6);
      rimTintAlpha = 0.24 + bass * 0.10;
      rimTintColor = '#a838e8';
      godRayAlpha = 0.30 + bass * 0.10;
      godRayColor = '#9ef4ff';
      anamorphicFlareAlpha = 0.32 + bass * 0.14;
      anamorphicFlareColor = '#66f4ff';
      bokehAlpha = 0.26 + bass * 0.08;
      bokehColor = '#ffd4ff';
    } else if (t >= 196.8) {
      // 300-600 BPM Speedcore / Extratone Singularity Cataclysm
      presetTag = 'glitch';
      contrast = 1.26 + bass * 0.10;
      saturate = 1.24 + bass * 0.18;
      brightness = 0.98 + bass * 0.05;
      hueRotateDeg = -8;
      halationAlpha = 0.26 + bass * 0.14;
      halationColor = '#ff2896';
      lightLeakAlpha = 0.26 + bass * 0.12;
      lightLeakColorA = '#ff2284';
      lightLeakColorB = '#2cf4ff';
      scanlineAlpha = 0.24 + beatGlitch * 0.10;
      filmScratchAlpha = 0.24 + bass * 0.14;
      rgbSplitPx = clamp(3.6 + bass * 3.0 + climax * 1.6, 0, 8.6);
      rimTintAlpha = 0.38 + bass * 0.14;
      rimTintColor = '#d4166a';
      godRayAlpha = 0.16;
      godRayColor = '#7cf4ff';
      anamorphicFlareAlpha = 0.30 + bass * 0.14;
      anamorphicFlareColor = '#3cf2ff';
      bokehAlpha = 0.06;
      vhsTrackBandAlpha = 0.36 + bass * 0.16;
      gateFrameAlpha = 0.26;
    } else if (t >= 176.2) {
      // Post-bridge Rawstyle / Uptempo Surge
      presetTag = 'velvet';
      contrast = 1.20 + bass * 0.08;
      saturate = 1.24 + bass * 0.12;
      brightness = 0.97;
      hueRotateDeg = -6;
      halationAlpha = 0.24 + bass * 0.12;
      halationColor = '#f2489e';
      lightLeakAlpha = 0.24 + bass * 0.12;
      lightLeakColorA = '#e22a78';
      lightLeakColorB = '#5ce8ff';
      scanlineAlpha = 0.14 + beatGlitch * 0.08;
      filmScratchAlpha = 0.14 + bass * 0.08;
      rgbSplitPx = clamp(2.0 + bass * 2.2 + climax * 1.2, 0, 5.8);
      rimTintAlpha = 0.32 + bass * 0.12;
      rimTintColor = '#a81c68';
      godRayAlpha = 0.16;
      godRayColor = '#94eeff';
      anamorphicFlareAlpha = 0.22 + bass * 0.12;
      anamorphicFlareColor = '#ff54a8';
      bokehAlpha = 0.10;
      vhsTrackBandAlpha = 0.22 + bass * 0.10;
    } else if (t >= 155.8 && t < 176.0) {
      // 303 Acid / Hard-Trance Arpeggio Acceleration (electric cyan-violet racing build!)
      presetTag = 'overdrive';
      contrast = 1.16 + bass * 0.08;
      saturate = 1.30 + bass * 0.12;
      brightness = 1.02 + bass * 0.04;
      hueRotateDeg = -5;
      halationAlpha = 0.28 + bass * 0.10;
      halationColor = '#4ef2ff';
      lightLeakAlpha = 0.26 + bass * 0.10;
      lightLeakColorA = '#38e8ff';
      lightLeakColorB = '#c45cff';
      scanlineAlpha = 0.10 + beatGlitch * 0.06;
      filmScratchAlpha = 0.08;
      rgbSplitPx = clamp(1.8 + bass * 2.2, 0, 5.2);
      rimTintAlpha = 0.28 + bass * 0.10;
      rimTintColor = '#32a8e8';
      godRayAlpha = 0.24 + bass * 0.08;
      godRayColor = '#9ef4ff';
      anamorphicFlareAlpha = 0.26 + bass * 0.12;
      anamorphicFlareColor = '#66f2ff';
      bokehAlpha = 0.18;
      bokehColor = '#a8f6ff';
      vhsTrackBandAlpha = 0.12;
    } else if (t >= 152.0) {
      // Cradle of Time Spoken Stillness (152.0..155.8s) — crystalline cosmic frost clarity
      presetTag = 'frost';
      contrast = 1.07 + bass * 0.04;
      saturate = 1.12 + bass * 0.08;
      brightness = 1.04;
      hueRotateDeg = -8;
      halationAlpha = 0.30 + bass * 0.08;
      halationColor = '#b4e8ff';
      lightLeakAlpha = 0.26 + bass * 0.08;
      lightLeakColorA = '#7ce0ff';
      lightLeakColorB = '#d4b8ff';
      scanlineAlpha = 0;
      filmScratchAlpha = 0;
      rgbSplitPx = 0;
      rimTintAlpha = 0.20 + bass * 0.06;
      rimTintColor = '#4e96e8';
      godRayAlpha = 0.32 + bass * 0.08;
      godRayColor = '#daf6ff';
      anamorphicFlareAlpha = 0.26 + bass * 0.10;
      anamorphicFlareColor = '#8ceeff';
      bokehAlpha = 0.28 + bass * 0.08;
      bokehColor = '#e2f8ff';
      vhsTrackBandAlpha = 0;
      gateFrameAlpha = 0;
    } else if (t >= 119.0) {
      // Drop II Speedcore & Frenchcore Peak Surge
      presetTag = 'overdrive';
      contrast = 1.22 + bass * 0.10;
      saturate = 1.36 + bass * 0.14;
      brightness = 1.01 + bass * 0.04;
      hueRotateDeg = -4;
      halationAlpha = 0.28 + bass * 0.14;
      halationColor = '#ff44a6';
      lightLeakAlpha = 0.28 + bass * 0.12;
      lightLeakColorA = '#ff2c8c';
      lightLeakColorB = '#2cecff';
      scanlineAlpha = 0.16 + beatGlitch * 0.06;
      filmScratchAlpha = 0.14;
      rgbSplitPx = clamp(2.6 + bass * 2.4 + climax * 1.4, 0, 7.2);
      rimTintAlpha = 0.32 + bass * 0.14;
      rimTintColor = '#c82078';
      godRayAlpha = 0.24 + bass * 0.10;
      godRayColor = '#7cf0ff';
      anamorphicFlareAlpha = 0.28 + bass * 0.14;
      anamorphicFlareColor = '#54f0ff';
      bokehAlpha = 0.16;
      bokehColor = '#98f2ff';
      vhsTrackBandAlpha = 0.18 + bass * 0.08;
    } else if (t >= 87.6) {
      // Verse & Build — Cynical Euphoria shimmering lilac/cyan
      presetTag = 'lilac';
      contrast = 1.09 + bass * 0.05;
      saturate = 1.26 + bass * 0.10;
      brightness = 1.03;
      hueRotateDeg = 5;
      halationAlpha = 0.30 + bass * 0.10;
      halationColor = '#dc9eff';
      lightLeakAlpha = 0.28 + bass * 0.10;
      lightLeakColorA = '#c682ff';
      lightLeakColorB = '#72ecff';
      rimTintAlpha = 0.20 + bass * 0.08;
      rimTintColor = '#8c56e8';
      godRayAlpha = 0.28 + bass * 0.08;
      godRayColor = '#e8d4ff';
      anamorphicFlareAlpha = 0.24 + bass * 0.12;
      anamorphicFlareColor = '#92eeff';
      bokehAlpha = 0.26 + bass * 0.10;
      bokehColor = '#f2d6ff';
    } else if (t >= 46.2) {
      // Switch! Rawstyle & High-Speed Breakbeat Drop
      presetTag = 'glitch';
      contrast = 1.24 + bass * 0.10;
      saturate = 1.22 + bass * 0.16;
      brightness = 0.98 + bass * 0.04;
      hueRotateDeg = -6;
      halationAlpha = 0.24 + bass * 0.12;
      halationColor = '#ff3688';
      lightLeakAlpha = 0.24 + bass * 0.12;
      lightLeakColorA = '#ff2878';
      lightLeakColorB = '#3cf0ff';
      scanlineAlpha = 0.22 + beatGlitch * 0.10;
      filmScratchAlpha = 0.22 + bass * 0.12;
      rgbSplitPx = clamp(3.0 + bass * 2.6 + climax * 1.4, 0, 7.8);
      rimTintAlpha = 0.34 + bass * 0.14;
      rimTintColor = '#cc1c60';
      godRayAlpha = 0.14;
      godRayColor = '#7cf2ff';
      anamorphicFlareAlpha = 0.28 + bass * 0.14;
      anamorphicFlareColor = '#4ef2ff';
      bokehAlpha = 0.06;
      vhsTrackBandAlpha = 0.30 + bass * 0.14;
      gateFrameAlpha = 0.24;
    } else if (t >= 25.8) {
      // Drop I Hypertrance Surge
      presetTag = 'overdrive';
      contrast = 1.18 + bass * 0.08;
      saturate = 1.32 + bass * 0.14;
      brightness = 1.02 + bass * 0.04;
      hueRotateDeg = -3;
      halationAlpha = 0.28 + bass * 0.12;
      halationColor = '#e65eff';
      lightLeakAlpha = 0.28 + bass * 0.12;
      lightLeakColorA = '#ff44b4';
      lightLeakColorB = '#38f0ff';
      scanlineAlpha = 0.12;
      rgbSplitPx = clamp(2.0 + bass * 2.0 + climax * 1.0, 0, 5.8);
      rimTintAlpha = 0.28 + bass * 0.12;
      rimTintColor = '#a828c8';
      godRayAlpha = 0.26 + bass * 0.10;
      godRayColor = '#8ef4ff';
      anamorphicFlareAlpha = 0.28 + bass * 0.12;
      anamorphicFlareColor = '#66f0ff';
      bokehAlpha = 0.20;
      bokehColor = '#a6f4ff';
    } else {
      // Act I Intro — Physical Signal (glowing hypertrance lilac-cyan)
      presetTag = 'lilac';
      contrast = 1.08 + bass * 0.05;
      saturate = 1.24 + bass * 0.10;
      brightness = 1.03;
      hueRotateDeg = 5;
      halationAlpha = 0.30 + bass * 0.10;
      halationColor = '#d6a2ff';
      lightLeakAlpha = 0.28 + bass * 0.10;
      lightLeakColorA = '#c48eff';
      lightLeakColorB = '#80eeff';
      rimTintAlpha = 0.20 + bass * 0.08;
      rimTintColor = '#8c60e8';
      godRayAlpha = 0.28 + bass * 0.08;
      godRayColor = '#e8d8ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.10;
      anamorphicFlareColor = '#98eeff';
      bokehAlpha = 0.26 + bass * 0.10;
      bokehColor = '#f0dcff';
    }
  } else if (input.trackId === 'custom3') {
    // EP.CUSTOM 3 ("Binary Data"): Full reactive optical filter suite locked to the exact 210.000 BPM bar grid!
    if (t >= 109.71) {
      // Final Overdrive Max-Velocity Singularity (109.71..128.00s) — razor-sharp glitch prism + VHS shear
      presetTag = 'glitch';
      contrast = 1.22 + bass * 0.10;
      saturate = 1.20 + bass * 0.12;
      brightness = 0.99 + bass * 0.03;
      hueRotateDeg = -5;
      halationAlpha = 0.16 + bass * 0.06;
      halationColor = '#c8e4ff';
      proMistAlpha = 0.18 + bass * 0.06;
      proMistColor = '#d6e8ff';
      lightLeakAlpha = 0.14 + bass * 0.06;
      lightLeakColorA = '#68d8ff';
      lightLeakColorB = '#e058a8';
      scanlineAlpha = 0.22 + bass * 0.06;
      filmScratchAlpha = 0.24 + bass * 0.10;
      rgbSplitPx = clamp(4.2 + bass * 2.8 + climax * 1.2, 0, 8.2);
      rimTintAlpha = 0.22 + bass * 0.08;
      rimTintColor = '#8a2468';
      godRayAlpha = 0.10 + bass * 0.04;
      godRayColor = '#bceeff';
      anamorphicFlareAlpha = 0.24 + bass * 0.08;
      anamorphicFlareColor = '#66ecff';
      bokehAlpha = 0.08;
      bokehColor = '#e6f4ff';
      vhsTrackBandAlpha = 0.34 + bass * 0.12;
      gateFrameAlpha = 0.24;
    } else if (t >= 91.43) {
      // Final Overdrive Part 1 (91.43..109.71s) — high-contrast overdrive + Cinestill halation
      presetTag = 'overdrive';
      svgFilterId = 'film-lut-cinestill';
      contrast = 1.18 + bass * 0.08;
      saturate = 1.24 + bass * 0.12;
      brightness = 1.00 + bass * 0.03;
      hueRotateDeg = -3;
      halationAlpha = 0.18 + bass * 0.06;
      halationColor = '#ffd8c4';
      proMistAlpha = 0.20 + bass * 0.06;
      proMistColor = '#ffe4cc';
      lightLeakAlpha = 0.15 + bass * 0.06;
      lightLeakColorA = '#ff68a8';
      lightLeakColorB = '#58e4ff';
      scanlineAlpha = 0.16 + bass * 0.05;
      filmScratchAlpha = 0.16 + bass * 0.06;
      rgbSplitPx = clamp(3.0 + bass * 2.4 + climax * 1.0, 0, 7.2);
      rimTintAlpha = 0.20 + bass * 0.08;
      rimTintColor = '#7e2a74';
      godRayAlpha = 0.12 + bass * 0.05;
      godRayColor = '#c8f0ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.08;
      anamorphicFlareColor = '#72ecff';
      bokehAlpha = 0.14;
      bokehColor = '#f4ecff';
      vhsTrackBandAlpha = 0.24 + bass * 0.08;
      gateFrameAlpha = 0.20;
    } else if (t >= 73.14) {
      // Euphoric Reprise (73.14..82.29s) -> Warm Strings Swell (82.29..86.86s) -> Final Snare Riser (86.86..91.43s)
      const riserFrac = t >= 86.86 ? clamp((t - 86.86) / 4.57, 0, 1) : 0;
      const stringsWarmth = t >= 82.29 && t < 86.86 ? 1 : 0;
      presetTag = riserFrac > 0.35 ? 'overdrive' : 'lilac';
      svgFilterId = riserFrac > 0.35 ? null : 'film-lut-eterna';
      contrast = 1.08 + riserFrac * 0.12 + bass * 0.05;
      saturate = 1.16 + riserFrac * 0.12 + stringsWarmth * 0.05 + bass * 0.06;
      brightness = 1.01 + stringsWarmth * 0.015;
      hueRotateDeg = 3 - riserFrac * 6;
      halationAlpha = 0.18 + stringsWarmth * 0.05 + bass * 0.06;
      halationColor = stringsWarmth ? '#ffe4d8' : '#e8d4ff';
      proMistAlpha = 0.22 + stringsWarmth * 0.06 + bass * 0.05;
      proMistColor = '#f0e4ff';
      lightLeakAlpha = 0.14 + riserFrac * 0.06 + stringsWarmth * 0.04;
      lightLeakColorA = '#c898ff';
      lightLeakColorB = '#74e8ff';
      scanlineAlpha = riserFrac * 0.16;
      filmScratchAlpha = riserFrac * 0.14;
      rgbSplitPx = clamp(0.8 + riserFrac * 4.0 + bass * 1.0, 0, 5.8);
      rimTintAlpha = 0.16 + riserFrac * 0.10;
      rimTintColor = '#7248c8';
      godRayAlpha = 0.16 + stringsWarmth * 0.06 + bass * 0.05;
      godRayColor = '#f0e4ff';
      anamorphicFlareAlpha = 0.18 + riserFrac * 0.10;
      anamorphicFlareColor = '#98ecff';
      bokehAlpha = 0.18 * (1 - riserFrac * 0.5);
      bokehColor = '#f6ecff';
      vhsTrackBandAlpha = riserFrac * 0.24;
      gateFrameAlpha = 0.14 + riserFrac * 0.08;
    } else if (t >= 64.0) {
      // Syncopated Half-Time Groove (64.00..73.14s) — crisp VHS electric indigo-cyan
      presetTag = 'vhs';
      contrast = 1.14 + bass * 0.06;
      saturate = 1.14 + bass * 0.08;
      brightness = 0.98;
      hueRotateDeg = -4;
      halationAlpha = 0.16 + bass * 0.05;
      halationColor = '#8ce8ff';
      proMistAlpha = 0.18 + bass * 0.05;
      proMistColor = '#b0eeff';
      lightLeakAlpha = 0.14 + bass * 0.05;
      lightLeakColorA = '#58d4ff';
      lightLeakColorB = '#a86cff';
      scanlineAlpha = 0.14 + bass * 0.05;
      filmScratchAlpha = 0.14;
      rgbSplitPx = clamp(2.2 + bass * 2.0, 0, 5.0);
      rimTintAlpha = 0.20 + bass * 0.06;
      rimTintColor = '#2864b8';
      godRayAlpha = 0.12;
      godRayColor = '#b4f0ff';
      anamorphicFlareAlpha = 0.18 + bass * 0.06;
      anamorphicFlareColor = '#74ecff';
      bokehAlpha = 0.10;
      bokehColor = '#d2f4ff';
      vhsTrackBandAlpha = 0.22 + bass * 0.08;
      gateFrameAlpha = 0.20;
    } else if (t >= 54.86) {
      // Glitch Stutter Breakdown (54.86..64.00s) — razor-cold corrupted tape glitch + bleach prism
      presetTag = 'glitch';
      svgFilterId = 'film-lut-bleach';
      contrast = 1.22 + bass * 0.08;
      saturate = 0.84 + bass * 0.12;
      brightness = 0.96;
      hueRotateDeg = -8;
      halationAlpha = 0.16 + bass * 0.06;
      halationColor = '#84e4ff';
      proMistAlpha = 0.18 + bass * 0.05;
      proMistColor = '#b4efff';
      lightLeakAlpha = 0.14 + bass * 0.06;
      lightLeakColorA = '#48d4ff';
      lightLeakColorB = '#d85898';
      scanlineAlpha = 0.22 + beatGlitch * 0.06;
      filmScratchAlpha = 0.24 + bass * 0.08;
      rgbSplitPx = clamp(4.2 + bass * 2.4, 0, 7.2);
      rimTintAlpha = 0.24 + bass * 0.08;
      rimTintColor = '#247cb8';
      godRayAlpha = 0.10;
      godRayColor = '#b4f0ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.08;
      anamorphicFlareColor = '#66ecff';
      bokehAlpha = 0.06;
      bokehColor = '#d4f4ff';
      vhsTrackBandAlpha = 0.34 + bass * 0.10;
      gateFrameAlpha = 0.24;
    } else if (t >= 36.57) {
      // Breakcore Cascade II (36.57..54.86s) — crisp glitch/overdrive breakcore storm
      presetTag = 'glitch';
      contrast = 1.20 + bass * 0.08;
      saturate = 1.20 + bass * 0.12;
      brightness = 0.99 + bass * 0.03;
      hueRotateDeg = -4;
      halationAlpha = 0.16 + bass * 0.06;
      halationColor = '#c4e6ff';
      proMistAlpha = 0.18 + bass * 0.06;
      proMistColor = '#d8ecff';
      lightLeakAlpha = 0.14 + bass * 0.06;
      lightLeakColorA = '#4ce2ff';
      lightLeakColorB = '#d854a4';
      scanlineAlpha = 0.18 + bass * 0.05;
      filmScratchAlpha = 0.20 + bass * 0.08;
      rgbSplitPx = clamp(3.4 + bass * 2.6 + climax * 1.0, 0, 7.2);
      rimTintAlpha = 0.22 + bass * 0.08;
      rimTintColor = '#842468';
      godRayAlpha = 0.12;
      godRayColor = '#b4efff';
      anamorphicFlareAlpha = 0.22 + bass * 0.08;
      anamorphicFlareColor = '#66ecff';
      bokehAlpha = 0.08;
      bokehColor = '#e4f4ff';
      vhsTrackBandAlpha = 0.28 + bass * 0.10;
      gateFrameAlpha = 0.22;
    } else if (t >= 27.43) {
      // Soaring Liquid Strings Lift (27.43..36.57s) — Fuji Eterna silky pastel warmth (zero harsh glitch!)
      presetTag = 'eterna';
      svgFilterId = 'film-lut-eterna';
      contrast = 1.03 + bass * 0.03;
      saturate = 1.08 + bass * 0.05;
      brightness = 1.02;
      hueRotateDeg = 2;
      halationAlpha = 0.22 + bass * 0.05;
      halationColor = '#ffe8d2';
      proMistAlpha = 0.28 + bass * 0.05;
      proMistColor = '#fff2e2';
      lightLeakAlpha = 0.16 + bass * 0.04;
      lightLeakColorA = '#ffe0c4';
      lightLeakColorB = '#d8c8ff';
      rimTintAlpha = 0.12;
      rimTintColor = '#a88cd8';
      godRayAlpha = 0.20 + bass * 0.05;
      godRayColor = '#fff6ea';
      anamorphicFlareAlpha = 0.16 + bass * 0.05;
      anamorphicFlareColor = '#ffecd8';
      bokehAlpha = 0.22 + bass * 0.05;
      bokehColor = '#fff6ec';
    } else if (t >= 18.29) {
      // Breakcore Drop I · Amen Rush (18.29..27.43s) — crisp electric cyan-violet overdrive
      presetTag = 'overdrive';
      contrast = 1.18 + bass * 0.08;
      saturate = 1.22 + bass * 0.10;
      brightness = 1.00 + bass * 0.03;
      hueRotateDeg = -3;
      halationAlpha = 0.16 + bass * 0.06;
      halationColor = '#9eeeff';
      proMistAlpha = 0.18 + bass * 0.06;
      proMistColor = '#c8f2ff';
      lightLeakAlpha = 0.14 + bass * 0.06;
      lightLeakColorA = '#4ce2ff';
      lightLeakColorB = '#c858b8';
      scanlineAlpha = 0.16 + bass * 0.05;
      filmScratchAlpha = 0.16 + bass * 0.06;
      rgbSplitPx = clamp(2.8 + bass * 2.4 + climax * 1.0, 0, 6.8);
      rimTintAlpha = 0.20 + bass * 0.08;
      rimTintColor = '#5828a8';
      godRayAlpha = 0.12 + bass * 0.05;
      godRayColor = '#b4f2ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.08;
      anamorphicFlareColor = '#66ecff';
      bokehAlpha = 0.12;
      bokehColor = '#d4f4ff';
      vhsTrackBandAlpha = 0.24 + bass * 0.08;
      gateFrameAlpha = 0.20;
    } else {
      // Signal Intro (0..9.14s) -> Strings Harmony Join (9.14..13.71s) -> Snare Riser I (13.71..18.29s)
      const riserFrac = t >= 13.71 ? clamp((t - 13.71) / 4.58, 0, 1) : 0;
      presetTag = riserFrac > 0.4 ? 'overdrive' : 'kodak2383';
      svgFilterId = riserFrac > 0.4 ? null : 'film-lut-kodak2383';
      contrast = 1.10 + riserFrac * 0.12 + bass * 0.05;
      saturate = 1.12 + riserFrac * 0.18 + bass * 0.06;
      brightness = 1.02;
      hueRotateDeg = -riserFrac * 4;
      halationAlpha = 0.26 + bass * 0.08;
      halationColor = riserFrac > 0.4 ? '#88eeff' : '#f4dcb8';
      proMistAlpha = 0.34 + bass * 0.07;
      proMistColor = '#efe2ff';
      lightLeakAlpha = 0.22 + riserFrac * 0.08;
      lightLeakColorA = '#f5cfa0';
      lightLeakColorB = '#7ce8ff';
      scanlineAlpha = riserFrac * 0.16;
      filmScratchAlpha = riserFrac * 0.14;
      rgbSplitPx = clamp(riserFrac * 4.2 + bass * 1.0, 0, 5.5);
      rimTintAlpha = 0.18 + riserFrac * 0.12;
      rimTintColor = '#9b7fd4';
      godRayAlpha = 0.24 + bass * 0.06;
      godRayColor = '#f8ecff';
      anamorphicFlareAlpha = 0.22 + riserFrac * 0.12;
      anamorphicFlareColor = '#98ecff';
      bokehAlpha = 0.24 * (1 - riserFrac * 0.4);
      bokehColor = '#f5e8ff';
      vhsTrackBandAlpha = riserFrac * 0.22;
      gateFrameAlpha = 0.16 + riserFrac * 0.08;
    }
  } else if (input.trackId === 'custom4') {
    // EP.CUSTOM 4 ("Intro to Ruin"): Native WebGL shader owns brightness/sat/glitch/RGB
    if (t >= 87.771 && t <= 112.457) {
      presetTag = 'mono';
      svgFilterId = 'film-lut-archival';
      contrast = 1.08;
      saturate = 0.08;
      brightness = 0.96;
      halationAlpha = 0.10;
      halationColor = '#c8c8d8';
      proMistAlpha = 0.14;
      proMistColor = '#d8dce8';
      lightLeakAlpha = 0.04;
      lightLeakColorA = '#b0b8c8';
      lightLeakColorB = '#e0e4f0';
      rimTintAlpha = 0.12;
      rimTintColor = '#8892a8';
      godRayAlpha = 0.08;
      godRayColor = '#d4d8e4';
      anamorphicFlareAlpha = 0.08;
      anamorphicFlareColor = '#c4ccd8';
      bokehAlpha = 0.08;
      bokehColor = '#dcdfe8';
    } else {
      presetTag = 'cinema';
      svgFilterId = 'film-lut-kodak2383';
      contrast = 1.06 + bass * 0.04;
      saturate = 1.08 + bass * 0.04;
      brightness = 1.0;
      halationAlpha = 0.16 + bass * 0.05;
      halationColor = '#f0a958';
      proMistAlpha = 0.18 + bass * 0.04;
      proMistColor = '#ffd8a8';
      lightLeakAlpha = 0.12 + bass * 0.04;
      lightLeakColorA = '#f0a958';
      lightLeakColorB = '#ff5878';
      rimTintAlpha = 0.14;
      rimTintColor = '#d4783c';
      godRayAlpha = 0.16;
      godRayColor = '#ffe4bc';
      anamorphicFlareAlpha = 0.14 + bass * 0.05;
      anamorphicFlareColor = '#f0a958';
      bokehAlpha = 0.14;
      bokehColor = '#ffdcb0';
    }
  } else if (input.trackId === 'custom5') {
    // EP.CUSTOM 5 ("for.loop" — log() vs. A-Saph, 165 BPM Hardwave):
    // Native WebGL1 shader stage drives bloom/RGB/bulge/pixelate directly; keep Look preset clean cyan-magenta
    presetTag = 'cinestill';
    svgFilterId = 'film-lut-cinestill';
    contrast = 1.04 + bass * 0.03;
    saturate = 1.06 + bass * 0.04;
    brightness = 1.0;
    halationAlpha = 0.14 + bass * 0.04;
    halationColor = '#40e8ff';
    proMistAlpha = 0.14 + bass * 0.04;
    proMistColor = '#9ef4ff';
    lightLeakAlpha = 0.10 + bass * 0.03;
    lightLeakColorA = '#00e5ff';
    lightLeakColorB = '#ff40b8';
    rimTintAlpha = 0.12;
    rimTintColor = '#3282b8';
    godRayAlpha = 0.12;
    godRayColor = '#bdf6ff';
    anamorphicFlareAlpha = 0.12 + bass * 0.04;
    anamorphicFlareColor = '#00e5ff';
    bokehAlpha = 0.10;
    bokehColor = '#d2f7ff';
  } else if (input.trackId === 'custom6') {
    // EP.CUSTOM 6 ("Looking for Edge of Ground" — Camellia feat. 初音ミク):
    // 9-era optical journey synced to the 18-scene Director's Cut
    const isCoda = t >= 453.23;
    const isNamelessCliff = t >= 421.82 && t < 453.23;
    const isInfiniteRoad = t >= 377.22 && t < 421.82;
    const isDawnSnow = t >= 344.18 && t < 377.22;
    const isArtcoreDrop = t >= 299.00 && t < 344.18;
    const isPlasticMoon = t >= 214.98 && t < 230.40;
    const isLittleFox = t >= 154.50 && t < 174.97;
    const isNeuroDrop =
      (t >= 127.93 && t < 154.50) ||
      (t >= 174.97 && t < 214.98);

    if (isCoda) {
      presetTag = 'porcelain';
      svgFilterId = 'film-lut-eterna';
      contrast = 1.04 + bass * 0.02;
      saturate = 0.98 + bass * 0.03;
      brightness = 1.02;
      halationAlpha = 0.24 + bass * 0.04;
      halationColor = '#c8e4ff';
      proMistAlpha = 0.34 + bass * 0.04;
      proMistColor = '#f4e6d2';
      lightLeakAlpha = 0.14;
      lightLeakColorA = '#b4dcff';
      lightLeakColorB = '#f6d8a8';
      rimTintAlpha = 0.13;
      rimTintColor = '#78a2d8';
      godRayAlpha = 0.20;
      godRayColor = '#eef4ff';
      anamorphicFlareAlpha = 0.14;
      anamorphicFlareColor = '#b8e0ff';
      bokehAlpha = 0.24;
      bokehColor = '#fff4e0';
    } else if (isNamelessCliff) {
      presetTag = 'kodak2383';
      svgFilterId = 'film-lut-kodak2383';
      contrast = 1.11 + bass * 0.05;
      saturate = 1.18 + bass * 0.06;
      brightness = 1.03 + bass * 0.03;
      halationAlpha = 0.30 + bass * 0.08;
      halationColor = '#ffe29c';
      proMistAlpha = 0.36 + bass * 0.06;
      proMistColor = '#fff2d2';
      lightLeakAlpha = 0.24 + bass * 0.06;
      lightLeakColorA = '#ffe092';
      lightLeakColorB = '#72e4ff';
      rimTintAlpha = 0.17;
      rimTintColor = '#84b8ff';
      godRayAlpha = 0.32 + bass * 0.08;
      godRayColor = '#fff0cc';
      anamorphicFlareAlpha = 0.26 + bass * 0.08;
      anamorphicFlareColor = '#88e8ff';
      bokehAlpha = 0.26;
      bokehColor = '#fff3d4';
    } else if (isInfiniteRoad) {
      presetTag = 'cinema';
      svgFilterId = 'film-lut-kodak2383';
      contrast = 1.09 + bass * 0.05;
      saturate = 1.14 + bass * 0.06;
      brightness = 1.02 + bass * 0.02;
      halationAlpha = 0.26 + bass * 0.07;
      halationColor = '#8ce6ff';
      proMistAlpha = 0.30 + bass * 0.05;
      proMistColor = '#e8f4ff';
      lightLeakAlpha = 0.20 + bass * 0.05;
      lightLeakColorA = '#74e4ff';
      lightLeakColorB = '#ffd898';
      rimTintAlpha = 0.16;
      rimTintColor = '#74a8ff';
      godRayAlpha = 0.26 + bass * 0.06;
      godRayColor = '#e6f4ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.07;
      anamorphicFlareColor = '#7ee4ff';
      bokehAlpha = 0.22;
      bokehColor = '#eef8ff';
    } else if (isDawnSnow) {
      presetTag = 'frost';
      svgFilterId = 'film-lut-eterna';
      contrast = 1.05 + bass * 0.03;
      saturate = 1.06 + bass * 0.04;
      brightness = 1.03;
      halationAlpha = 0.26 + bass * 0.05;
      halationColor = '#d2eeff';
      proMistAlpha = 0.36 + bass * 0.05;
      proMistColor = '#e6f6ff';
      lightLeakAlpha = 0.18;
      lightLeakColorA = '#a8deff';
      lightLeakColorB = '#ffe4c4';
      rimTintAlpha = 0.14;
      rimTintColor = '#74a8dc';
      godRayAlpha = 0.26;
      godRayColor = '#eaf6ff';
      anamorphicFlareAlpha = 0.16;
      anamorphicFlareColor = '#bce6ff';
      bokehAlpha = 0.24;
      bokehColor = '#eef8ff';
    } else if (isArtcoreDrop) {
      presetTag = 'overdrive';
      svgFilterId = 'film-lut-cinestill';
      contrast = 1.14 + bass * 0.07;
      saturate = 1.20 + bass * 0.07;
      brightness = 1.01 + bass * 0.04;
      halationAlpha = 0.26 + bass * 0.09;
      halationColor = '#ff6ee6';
      proMistAlpha = 0.24 + bass * 0.06;
      proMistColor = '#c2f0ff';
      lightLeakAlpha = 0.22 + bass * 0.07;
      lightLeakColorA = '#ff68e2';
      lightLeakColorB = '#4af0ff';
      rimTintAlpha = 0.20;
      rimTintColor = '#a468ff';
      godRayAlpha = 0.20;
      godRayColor = '#d4e8ff';
      anamorphicFlareAlpha = 0.26 + bass * 0.09;
      anamorphicFlareColor = '#56ecff';
      bokehAlpha = 0.20;
      bokehColor = '#f4d4ff';
    } else if (isNeuroDrop) {
      presetTag = 'cinestill';
      svgFilterId = 'film-lut-cinestill';
      contrast = 1.12 + bass * 0.06;
      saturate = 1.16 + bass * 0.06;
      brightness = 1.0 + bass * 0.03;
      halationAlpha = 0.22 + bass * 0.08;
      halationColor = '#56e8ff';
      proMistAlpha = 0.22 + bass * 0.06;
      proMistColor = '#a6eeff';
      lightLeakAlpha = 0.18 + bass * 0.06;
      lightLeakColorA = '#4ae4ff';
      lightLeakColorB = '#d47cff';
      rimTintAlpha = 0.18;
      rimTintColor = '#4c8dff';
      godRayAlpha = 0.18;
      godRayColor = '#b8f2ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.08;
      anamorphicFlareColor = '#56e8ff';
      bokehAlpha = 0.18;
      bokehColor = '#d2f6ff';
    } else if (isPlasticMoon) {
      presetTag = 'nocturne';
      svgFilterId = 'film-lut-eterna';
      contrast = 1.05 + bass * 0.03;
      saturate = 0.96 + bass * 0.04;
      brightness = 0.99;
      halationAlpha = 0.22 + bass * 0.04;
      halationColor = '#cbbaff';
      proMistAlpha = 0.30 + bass * 0.04;
      proMistColor = '#dcd2ff';
      lightLeakAlpha = 0.13;
      lightLeakColorA = '#bca8ff';
      lightLeakColorB = '#84d8ff';
      rimTintAlpha = 0.15;
      rimTintColor = '#7478d8';
      godRayAlpha = 0.15;
      godRayColor = '#e2dcff';
      anamorphicFlareAlpha = 0.14;
      anamorphicFlareColor = '#b8a8ff';
      bokehAlpha = 0.20;
      bokehColor = '#ece6ff';
    } else if (isLittleFox) {
      presetTag = 'archival';
      svgFilterId = 'film-lut-kodak2383';
      contrast = 1.07 + bass * 0.04;
      saturate = 1.10 + bass * 0.05;
      brightness = 1.01;
      halationAlpha = 0.22 + bass * 0.05;
      halationColor = '#ffbe86';
      proMistAlpha = 0.28 + bass * 0.04;
      proMistColor = '#ffe0be';
      lightLeakAlpha = 0.18 + bass * 0.04;
      lightLeakColorA = '#ffb274';
      lightLeakColorB = '#7cc8ff';
      rimTintAlpha = 0.15;
      rimTintColor = '#9872b8';
      godRayAlpha = 0.20;
      godRayColor = '#ffe6c6';
      anamorphicFlareAlpha = 0.17 + bass * 0.05;
      anamorphicFlareColor = '#ffc48a';
      bokehAlpha = 0.20;
      bokehColor = '#ffecd4';
    } else {
      presetTag = 'eterna';
      svgFilterId = 'film-lut-eterna';
      contrast = 1.06 + bass * 0.04;
      saturate = 1.08 + bass * 0.05;
      brightness = 1.01;
      halationAlpha = 0.20 + bass * 0.05;
      halationColor = '#9ad8ff';
      proMistAlpha = 0.26 + bass * 0.05;
      proMistColor = '#cde8ff';
      lightLeakAlpha = 0.14 + bass * 0.04;
      lightLeakColorA = '#84c8ff';
      lightLeakColorB = '#dfadff';
      rimTintAlpha = 0.15;
      rimTintColor = '#6688d8';
      godRayAlpha = 0.18;
      godRayColor = '#dcecff';
      anamorphicFlareAlpha = 0.16 + bass * 0.05;
      anamorphicFlareColor = '#92d4ff';
      bokehAlpha = 0.18;
      bokehColor = '#e4f0ff';
    }
  } else if (input.trackId === 'custom2') {
    // EP.CUSTOM 2 ("Ethereal Winter"): Orbital Steel Nocturne -> Distant Fireworks Cinestill -> Stellar Sky Frost -> Fading Spring Eterna -> Supernova Climax -> Ethereal Winter Coda
    if (t >= 163.0) {
      // Ethereal Winter Coda — serene crystalline snowlight, zero scanlines/glitch
      presetTag = 'frost';
      svgFilterId = 'film-lut-eterna';
      contrast = 1.05 + bass * 0.03;
      saturate = 1.06 + bass * 0.05;
      brightness = 1.03;
      hueRotateDeg = -6;
      halationAlpha = 0.28 + bass * 0.06;
      halationColor = '#cceeff';
      proMistAlpha = 0.40 + bass * 0.06;
      proMistColor = '#d6f2ff';
      lightLeakAlpha = 0.20 + bass * 0.05;
      lightLeakColorA = '#9edbff';
      lightLeakColorB = '#e8f4ff';
      rimTintAlpha = 0.16;
      rimTintColor = '#5b8ec8';
      godRayAlpha = 0.28 + bass * 0.06;
      godRayColor = '#e6f6ff';
      anamorphicFlareAlpha = 0.20 + bass * 0.06;
      anamorphicFlareColor = '#b4e6ff';
      bokehAlpha = 0.26 + bass * 0.06;
      bokehColor = '#ebf7ff';
    } else if (t >= 96.08) {
      // Act V Supernova Climax & Orbital Escape — Cinestill 800T ionization cyan-amber & magenta
      const blastSurge = t < 101.5 ? clamp(1 - (t - 96.08) / 5.42, 0, 1) : 0;
      presetTag = 'cinestill';
      svgFilterId = 'film-lut-cinestill';
      contrast = 1.13 + bass * 0.05 + blastSurge * 0.04;
      saturate = 1.18 + bass * 0.08;
      brightness = 1.01 + blastSurge * 0.04;
      hueRotateDeg = -2;
      halationAlpha = 0.28 + bass * 0.08 + blastSurge * 0.08;
      halationColor = '#ff8c5a';
      proMistAlpha = 0.42 + bass * 0.08 + blastSurge * 0.08;
      proMistColor = '#ff9666';
      lightLeakAlpha = 0.26 + bass * 0.08;
      lightLeakColorA = '#ff8652';
      lightLeakColorB = '#62b4ff';
      rimTintAlpha = 0.24 + bass * 0.08;
      rimTintColor = '#284a76';
      godRayAlpha = 0.24 + blastSurge * 0.10;
      godRayColor = '#ffd8b4';
      anamorphicFlareAlpha = 0.26 + bass * 0.08 + blastSurge * 0.08;
      anamorphicFlareColor = '#8ce0ff';
      bokehAlpha = 0.20 + bass * 0.05;
      bokehColor = '#ffd8bc';
    } else if (t >= 73.72) {
      // Act IV Springtime Fades in Shade — Fuji Eterna nostalgic dusk warmth
      presetTag = 'eterna';
      svgFilterId = 'film-lut-eterna';
      contrast = 1.06 + bass * 0.04;
      saturate = 1.08 + bass * 0.06;
      brightness = 1.0;
      hueRotateDeg = 1;
      halationAlpha = 0.24 + bass * 0.06;
      halationColor = '#f2c8a8';
      proMistAlpha = 0.36 + bass * 0.06;
      proMistColor = '#f4d2b4';
      lightLeakAlpha = 0.22 + bass * 0.06;
      lightLeakColorA = '#f0be96';
      lightLeakColorB = '#8caed4';
      rimTintAlpha = 0.16 + bass * 0.05;
      rimTintColor = '#54688c';
      godRayAlpha = 0.22 + bass * 0.06;
      godRayColor = '#ffe4cc';
      anamorphicFlareAlpha = 0.16 + bass * 0.06;
      anamorphicFlareColor = '#f2caa8';
      bokehAlpha = 0.20;
      bokehColor = '#ffe8d4';
    } else if (t >= 52.26) {
      // Act III The Stellar Sky — crystalline frost stillness
      presetTag = 'frost';
      svgFilterId = 'film-lut-eterna';
      contrast = 1.06 + bass * 0.03;
      saturate = 1.10 + bass * 0.06;
      brightness = 1.03;
      hueRotateDeg = -7;
      halationAlpha = 0.28 + bass * 0.06;
      halationColor = '#bfe4ff';
      proMistAlpha = 0.38 + bass * 0.06;
      proMistColor = '#ccecff';
      lightLeakAlpha = 0.22 + bass * 0.06;
      lightLeakColorA = '#8ed0ff';
      lightLeakColorB = '#dce8ff';
      rimTintAlpha = 0.18;
      rimTintColor = '#4e84cc';
      godRayAlpha = 0.30 + bass * 0.06;
      godRayColor = '#def4ff';
      anamorphicFlareAlpha = 0.22 + bass * 0.06;
      anamorphicFlareColor = '#a8e0ff';
      bokehAlpha = 0.26 + bass * 0.06;
      bokehColor = '#e6f6ff';
    } else if (t >= 27.46) {
      // Act II Supernova Ignition — Kodak 2383 golden-cyan ionization burst
      const blastSurge = t < 31.46 ? clamp(1 - (t - 27.46) / 4.0, 0, 1) : 0;
      presetTag = 'kodak2383';
      svgFilterId = 'film-lut-kodak2383';
      contrast = 1.12 + bass * 0.05 + blastSurge * 0.04;
      saturate = 1.16 + bass * 0.08;
      brightness = 1.01 + blastSurge * 0.04;
      hueRotateDeg = 0;
      halationAlpha = 0.26 + bass * 0.08 + blastSurge * 0.08;
      halationColor = '#ff9c68';
      proMistAlpha = 0.40 + bass * 0.08 + blastSurge * 0.08;
      proMistColor = '#ffaa74';
      lightLeakAlpha = 0.24 + bass * 0.08;
      lightLeakColorA = '#ff9860';
      lightLeakColorB = '#5ca8dc';
      rimTintAlpha = 0.22 + bass * 0.06;
      rimTintColor = '#224466';
      godRayAlpha = 0.24 + blastSurge * 0.10;
      godRayColor = '#ffe0be';
      anamorphicFlareAlpha = 0.26 + bass * 0.08 + blastSurge * 0.08;
      anamorphicFlareColor = '#94dcff';
      bokehAlpha = 0.18;
      bokehColor = '#ffe4c4';
    } else {
      // Act I Orbital Drift — deep silver-blue space nocturne
      presetTag = 'nocturne';
      svgFilterId = 'film-lut-cinestill';
      contrast = 1.09 + bass * 0.04;
      saturate = 1.08 + bass * 0.06;
      brightness = 0.99;
      hueRotateDeg = -5;
      halationAlpha = 0.20 + bass * 0.06;
      halationColor = '#a6ccff';
      proMistAlpha = 0.30 + bass * 0.06;
      proMistColor = '#b4d8ff';
      lightLeakAlpha = 0.18 + bass * 0.06;
      lightLeakColorA = '#8ebcff';
      lightLeakColorB = '#f0b688';
      rimTintAlpha = 0.18 + bass * 0.05;
      rimTintColor = '#34588c';
      godRayAlpha = 0.22 + bass * 0.06;
      godRayColor = '#cce2ff';
      anamorphicFlareAlpha = 0.16 + bass * 0.06;
      anamorphicFlareColor = '#a2d2ff';
      bokehAlpha = 0.16;
      bokehColor = '#d2e4ff';
    }
  } else if (input.trackId === 'huntress') {
    // EPISODE 1 FINALE ("Huntress"): Silver-Moon Nocturne -> Crimson Nightmares -> Soft Snow -> Purple Ember -> Lunar Howl -> Morning Dawn
    if (t >= 258.0) {
      presetTag = 'dawn';
      contrast = 1.06 + bass * 0.04;
      saturate = 1.18 + bass * 0.08;
      brightness = 1.03;
      hueRotateDeg = 2;
      halationAlpha = 0.24 + bass * 0.10;
      halationColor = '#f5d2a4';
      lightLeakAlpha = 0.26 + bass * 0.10;
      lightLeakColorA = '#f5d2a4';
      lightLeakColorB = '#d4a6f4';
      rimTintAlpha = 0.12;
      rimTintColor = '#e6b88a';
      godRayAlpha = 0.28 + bass * 0.10;
      godRayColor = '#ffe3b8';
      anamorphicFlareAlpha = 0.22 + bass * 0.10;
      anamorphicFlareColor = '#ffe4bc';
      bokehAlpha = 0.24 + bass * 0.08;
      bokehColor = '#ffe8c8';
    } else if (t >= 229.04) {
      // Act V Wolf & Stars Reunion — clean velvet crimson-moonlight cinema (strictly zero glitch/VHS/RGB-split artifacts)
      const howlSurge = t < 236.0 ? clamp(1 - (t - 229.04) / 7.0, 0, 1) : 0;
      presetTag = 'velvet';
      contrast = 1.10 + bass * 0.04;
      saturate = 1.14 + bass * 0.06;
      brightness = 1.0 + howlSurge * 0.03;
      hueRotateDeg = 0;
      halationAlpha = 0.20 + bass * 0.08 + howlSurge * 0.08;
      halationColor = '#f2b8c8';
      lightLeakAlpha = 0.18 + bass * 0.06;
      lightLeakColorA = '#e28aa4';
      lightLeakColorB = '#f2cfa8';
      scanlineAlpha = 0;
      filmScratchAlpha = 0;
      rgbSplitPx = 0;
      rimTintAlpha = 0.22 + bass * 0.08;
      rimTintColor = '#8e2a4a';
      godRayAlpha = 0.20 + howlSurge * 0.10;
      godRayColor = '#f7dcc8';
      anamorphicFlareAlpha = 0.14 + howlSurge * 0.08;
      anamorphicFlareColor = '#f5c2d0';
      bokehAlpha = 0.18 + bass * 0.05;
      bokehColor = '#ffd8e4';
      vhsTrackBandAlpha = 0;
      gateFrameAlpha = 0;
    } else if (t >= 176.29) {
      // Act IV Purple Grave & Lost-and-Found Ember
      presetTag = 'nocturne';
      contrast = 1.12 + bass * 0.05;
      saturate = 1.16 + bass * 0.08;
      brightness = 0.98;
      hueRotateDeg = -4;
      halationAlpha = 0.22 + bass * 0.10;
      halationColor = '#c89cff';
      lightLeakAlpha = 0.22 + bass * 0.08;
      lightLeakColorA = '#b68cff';
      lightLeakColorB = '#ff98b8';
      rimTintAlpha = 0.18 + bass * 0.08;
      rimTintColor = '#9060dc';
      godRayAlpha = 0.24 + bass * 0.10;
      godRayColor = '#d2c8ff';
      anamorphicFlareAlpha = 0.16 + bass * 0.08;
      anamorphicFlareColor = '#dfb8ff';
      bokehAlpha = 0.22 + bass * 0.08;
      bokehColor = '#ffd8a8';
    } else if (t >= 120.5) {
      // Act III Baptized in Soft Snow — ethereal warm-porcelain snow halation & frost shimmer
      presetTag = 'dream';
      contrast = 1.05 + bass * 0.04;
      saturate = 1.14 + bass * 0.08;
      brightness = 1.03;
      hueRotateDeg = 1;
      halationAlpha = 0.28 + bass * 0.10;
      halationColor = '#f4e4ff';
      lightLeakAlpha = 0.24 + bass * 0.10;
      lightLeakColorA = '#d6e8ff';
      lightLeakColorB = '#ffd8c2';
      rimTintAlpha = 0.14;
      rimTintColor = '#c4b0f6';
      godRayAlpha = 0.26 + bass * 0.08;
      godRayColor = '#fff0f6';
      anamorphicFlareAlpha = 0.22 + bass * 0.08;
      anamorphicFlareColor = '#e2f0ff';
      bokehAlpha = 0.28 + bass * 0.08;
      bokehColor = '#eef4ff';
    } else if (t >= 91.92) {
      // Act II Nightmares & >100NR Core — crimson-teal analog tension
      presetTag = 'vhs';
      contrast = 1.16 + bass * 0.08 + climax * 0.05;
      saturate = 1.18 + bass * 0.12;
      brightness = 0.96;
      hueRotateDeg = -3;
      halationAlpha = 0.18 + bass * 0.12;
      halationColor = '#ff4a7c';
      lightLeakAlpha = 0.20 + bass * 0.12;
      lightLeakColorA = '#e43a6c';
      lightLeakColorB = '#7aa4f4';
      scanlineAlpha = 0.13 + beatGlitch * 0.09;
      filmScratchAlpha = 0.14 + bass * 0.12;
      rgbSplitPx = clamp(1.6 + bass * 2.2 + climax * 1.4, 0, 5.2);
      rimTintAlpha = 0.28 + bass * 0.16;
      rimTintColor = '#c82654';
      godRayAlpha = 0.12;
      godRayColor = '#ff98b6';
      anamorphicFlareAlpha = 0.18 + bass * 0.10;
      anamorphicFlareColor = '#ff5488';
      bokehAlpha = 0.06;
      vhsTrackBandAlpha = 0.22 + bass * 0.10;
      gateFrameAlpha = 0.26;
    } else {
      // Act I Nocturne Village & Twilight Woods — crisp silver-indigo moonlit cinema
      presetTag = 'nocturne';
      contrast = 1.10 + bass * 0.05;
      saturate = 1.12 + bass * 0.08;
      brightness = 0.98;
      hueRotateDeg = -5;
      halationAlpha = 0.18 + bass * 0.08;
      halationColor = '#a8c4ff';
      lightLeakAlpha = 0.18 + bass * 0.08;
      lightLeakColorA = '#9ab8ff';
      lightLeakColorB = '#c898ff';
      rimTintAlpha = 0.16 + bass * 0.06;
      rimTintColor = '#6c88e8';
      godRayAlpha = 0.24 + bass * 0.10;
      godRayColor = '#c8dcff';
      anamorphicFlareAlpha = 0.14 + bass * 0.06;
      anamorphicFlareColor = '#b4d0ff';
      bokehAlpha = 0.16 + bass * 0.06;
      bokehColor = '#d0dcff';
    }
  } else {
    // CHAPTER 0 ("Merry Go Round"): Porcelain Cinema -> Dream Vertigo -> VHS Trauma -> Broken Glitch -> ELOXSPHERE Dawn
    if (t >= 212.0) {
      presetTag = 'dawn';
      contrast = 1.07 + bass * 0.04;
      saturate = 1.22 + bass * 0.08;
      brightness = 1.03;
      hueRotateDeg = 2;
      halationAlpha = 0.26 + bass * 0.10;
      halationColor = '#ffd8a8';
      lightLeakAlpha = 0.28 + bass * 0.10;
      lightLeakColorA = '#ffd4a0';
      lightLeakColorB = '#dfaeff';
      rimTintAlpha = 0.12;
      rimTintColor = '#e8b48c';
      godRayAlpha = 0.30 + bass * 0.10;
      godRayColor = '#ffe6be';
      anamorphicFlareAlpha = 0.24 + bass * 0.10;
      anamorphicFlareColor = '#ffe0b4';
      bokehAlpha = 0.26 + bass * 0.08;
      bokehColor = '#ffe8c4';
    } else if (t >= 172.2) {
      // Act V Broken Loop & Atmospheric Crash — shattered silver-crimson glitch cinema
      presetTag = 'glitch';
      contrast = 1.22 + bass * 0.10 + dead * 0.08;
      saturate = clamp(0.72 - dead * 0.18 + bass * 0.28, 0.48, 1.08);
      brightness = 0.94 + bass * 0.05;
      hueRotateDeg = -8;
      halationAlpha = 0.18 + bass * 0.14;
      halationColor = '#ff3268';
      lightLeakAlpha = 0.18 + bass * 0.12;
      lightLeakColorA = '#d92654';
      lightLeakColorB = '#8ea6d8';
      scanlineAlpha = 0.20 + beatGlitch * 0.12;
      filmScratchAlpha = 0.26 + dead * 0.24;
      rgbSplitPx = clamp(2.6 + bass * 2.8 + dead * 2.0 + climax * 1.4, 0, 8.2);
      rimTintAlpha = 0.38 + dead * 0.18 + bass * 0.14;
      rimTintColor = '#c81c4a';
      godRayAlpha = 0.08;
      godRayColor = '#ff8ca8';
      anamorphicFlareAlpha = 0.22 + bass * 0.12;
      anamorphicFlareColor = '#ff487c';
      bokehAlpha = 0.04;
      vhsTrackBandAlpha = 0.34 + dead * 0.16;
      gateFrameAlpha = 0.32;
    } else if (t >= 147.88) {
      // Act V Fading Breath — desaturated monochrome memory noir with faint crimson edge
      presetTag = 'mono';
      contrast = 1.16 + bass * 0.06;
      saturate = clamp(0.54 - dead * 0.16, 0.34, 0.62);
      brightness = 0.94;
      hueRotateDeg = -4;
      halationAlpha = 0.12 + bass * 0.06;
      halationColor = '#c8bed8';
      lightLeakAlpha = 0.10;
      lightLeakColorA = '#a89ec0';
      lightLeakColorB = '#b8506e';
      scanlineAlpha = 0.12 + beatGlitch * 0.08;
      filmScratchAlpha = 0.20 + dead * 0.16;
      rgbSplitPx = bass > 0.55 || climax ? clamp(1.5 + bass * 1.6, 0, 3.6) : 0;
      rimTintAlpha = 0.24 + dead * 0.14;
      rimTintColor = '#8a2848';
      godRayAlpha = 0.08;
      godRayColor = '#d2c8e4';
      anamorphicFlareAlpha = 0.08;
      anamorphicFlareColor = '#d2c8e4';
      bokehAlpha = 0.06;
      vhsTrackBandAlpha = 0.14;
      gateFrameAlpha = 0.30;
    } else if (t >= 121.48) {
      // Act IV Plea / VHS Trauma — warm-rose analog tape distortion & chromatic bleed
      presetTag = 'vhs';
      contrast = 1.15 + bass * 0.08 + climax * 0.06;
      saturate = 1.16 + bass * 0.12;
      brightness = 0.97;
      hueRotateDeg = -3;
      halationAlpha = 0.20 + bass * 0.12;
      halationColor = '#f06a98';
      lightLeakAlpha = 0.24 + bass * 0.12;
      lightLeakColorA = '#df5486';
      lightLeakColorB = '#f2be88';
      scanlineAlpha = 0.15 + beatGlitch * 0.08;
      filmScratchAlpha = 0.18 + bass * 0.14;
      rgbSplitPx = clamp(1.8 + bass * 2.2 + climax * 1.5, 0, 5.4);
      rimTintAlpha = 0.26 + bass * 0.14;
      rimTintColor = '#c83466';
      godRayAlpha = 0.14;
      godRayColor = '#ffaac8';
      anamorphicFlareAlpha = 0.18 + bass * 0.10;
      anamorphicFlareColor = '#ff72a0';
      bokehAlpha = 0.06;
      vhsTrackBandAlpha = 0.26 + bass * 0.10;
      gateFrameAlpha = 0.28;
    } else if (t >= 80.44) {
      // Act III Carousel Vertigo / Dream — luminous lavender-rose dream halation
      presetTag = 'dream';
      contrast = 1.09 + bass * 0.06;
      saturate = 1.20 + bass * 0.12;
      brightness = 1.01;
      hueRotateDeg = 3;
      halationAlpha = 0.24 + bass * 0.12;
      halationColor = '#d8a2ff';
      lightLeakAlpha = 0.24 + bass * 0.10;
      lightLeakColorA = '#ce96ff';
      lightLeakColorB = '#ff9ec8';
      scanlineAlpha = 0.04;
      filmScratchAlpha = 0.05;
      rgbSplitPx = climax || bass > 0.68 ? clamp(1.5 + bass * 1.4, 0, 3.2) : 0;
      rimTintAlpha = 0.20 + bass * 0.10;
      rimTintColor = '#a864e8';
      godRayAlpha = 0.22 + bass * 0.10;
      godRayColor = '#ebd0ff';
      anamorphicFlareAlpha = 0.16 + bass * 0.08;
      anamorphicFlareColor = '#dfb8ff';
      bokehAlpha = 0.22 + bass * 0.08;
      bokehColor = '#f0d4ff';
      gateFrameAlpha = 0.14;
    } else {
      // Act I–II Invitation & Lullaby — warm editorial porcelain-lilac cinema grade
      presetTag = 'cinema';
      contrast = 1.07 + bass * 0.04;
      saturate = 1.14 + bass * 0.08;
      brightness = 1.01;
      hueRotateDeg = 1;
      halationAlpha = 0.18 + bass * 0.08;
      halationColor = '#dfc0ff';
      lightLeakAlpha = 0.20 + bass * 0.08;
      lightLeakColorA = '#d8b4ff';
      lightLeakColorB = '#f2c896';
      rimTintAlpha = 0.12 + bass * 0.05;
      rimTintColor = '#9b6ee0';
      godRayAlpha = 0.22 + bass * 0.08;
      godRayColor = '#f0dcff';
      anamorphicFlareAlpha = 0.14 + bass * 0.06;
      anamorphicFlareColor = '#ebd4ff';
      bokehAlpha = 0.16 + bass * 0.06;
      bokehColor = '#f4e0ff';
    }
  }

  // Apply user optical intensity, Pro-Mist halation, 24fps film grain, warmth, and matte black lift
  const effContrast = 1 + (contrast - 1) * intensity - fadeControl * 0.14 * intensity;
  const effSaturate = 1 + (saturate - 1) * intensity;
  const effBrightness = 1 + (brightness - 1) * intensity + fadeControl * 0.04 * intensity;
  const effHue = (hueRotateDeg + warmthControl * 5.5) * intensity;
  const glowScale = enableGlow ? intensity : 0;
  const analogScale = enableAnalog ? intensity : 0;
  const effWarmth = clamp(warmthControl * intensity, -1, 1);

  const qCon = (Math.round(effContrast * 20) / 20).toFixed(2);
  const qSat = (Math.round(effSaturate * 20) / 20).toFixed(2);
  const qBri = (Math.round(effBrightness * 20) / 20).toFixed(2);
  const qHue = Math.round(effHue);
  const activeSvgFilter = !bypass && intensity > 0.28 ? svgFilterId : null;
  const svgPrefix = activeSvgFilter ? `url(#${activeSvgFilter}) ` : '';
  const cssFilter =
    bypass || intensity <= 0.01
      ? 'none'
      : Math.abs(qHue) >= 1
        ? `${svgPrefix}contrast(${qCon}) saturate(${qSat}) brightness(${qBri}) hue-rotate(${qHue}deg)`
        : `${svgPrefix}contrast(${qCon}) saturate(${qSat}) brightness(${qBri})`;

  // Blend preset Pro-Mist & user halation control cleanly (0 when glow disabled or bypassed)
  const effProMist = clamp(proMistAlpha * (halationControl / 0.55) * glowScale, 0, 0.62);
  // Organic 24fps 35mm monochrome silver-halide grain (0 when analog disabled or bypassed)
  const effFilmGrain = clamp(filmGrainBase * (grainControl / 0.35) * analogScale, 0, 0.16);
  // Matte film black-point toe lift
  const effBlackLift = clamp((blackLiftAlpha + fadeControl * 0.36) * intensity, 0, 0.34);

  return {
    presetTag,
    contrast: effContrast,
    saturate: effSaturate,
    brightness: effBrightness,
    hueRotateDeg: effHue,
    cssFilter,
    svgFilterId: activeSvgFilter,
    halationAlpha: clamp(halationAlpha * glowScale, 0, 0.45),
    halationColor,
    proMistAlpha: effProMist,
    proMistColor,
    splitShadowColor,
    splitShadowAlpha: clamp(splitShadowAlpha * intensity, 0, 0.28),
    splitHighlightColor,
    splitHighlightAlpha: clamp(splitHighlightAlpha * intensity, 0, 0.24),
    blackLiftAlpha: effBlackLift,
    blackLiftColor,
    filmGrainAlpha: effFilmGrain,
    warmthShift: effWarmth,
    lensFalloffAlpha: clamp(lensFalloffAlpha * intensity, 0, 0.38),
    lightLeakAlpha: clamp(lightLeakAlpha * glowScale, 0, 0.42),
    lightLeakColorA,
    lightLeakColorB,
    scanlineAlpha: clamp(scanlineAlpha * analogScale, 0, 0.34),
    filmScratchAlpha: clamp(filmScratchAlpha * analogScale, 0, 0.45),
    rgbSplitPx: clamp(rgbSplitPx * intensity, 0, 8.5),
    rimTintAlpha: clamp(rimTintAlpha * intensity, 0, 0.56),
    rimTintColor,
    godRayAlpha: clamp(godRayAlpha * glowScale, 0, 0.42),
    godRayColor,
    anamorphicFlareAlpha: clamp(anamorphicFlareAlpha * glowScale, 0, 0.38),
    anamorphicFlareColor,
    bokehAlpha: clamp(bokehAlpha * glowScale, 0, 0.36),
    bokehColor,
    vhsTrackBandAlpha: clamp(vhsTrackBandAlpha * analogScale, 0, 0.48),
    gateFrameAlpha: clamp(gateFrameAlpha * analogScale, 0, 0.42),
  };
}

export function nextStageEngineMode(current: StageEngineMode): StageEngineMode {
  if (current === 'story') return 'neo3d';
  if (current === 'neo3d') return 'minimal';
  return 'story';
}



