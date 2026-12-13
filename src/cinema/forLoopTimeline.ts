import type { ActDefinition } from './trackCatalog';

/* ==========================================================================
   FOR.LOOP (log() vs. A-Saph · 165 BPM · VS Collab) — PURE TIMELINE ENGINE
   Faithfully preserves every shader uniform, A6 flash, Wy light beam spawn,
   curtain blackout, jacket2 fade/float, pixelate build, and C6/Tre kinetic
   text popup ("THIS IS A STATE OF HARDWAVE") from forloop_export — strictly
   WITHOUT the 4K rhythm-game highway, notes, lasers, or hitsounds.
   ========================================================================== */

export const FORLOOP_DURATION_SEC = 170.549;
export const FORLOOP_BPM = 165;
export const FORLOOP_BEAT_MS = 60000 / 165; // 363.6363636363636

export const FORLOOP_ACTS: readonly ActDefinition[] = [
  { id: 1, roman: 'I', name: 'Signal Intro & Build', time: 0.0, label: '00:00' },
  { id: 2, roman: 'II', name: 'Drop I · Bulge Surge', time: 26.183, label: '00:26' },
  { id: 3, roman: 'III', name: 'Drop II · Prism Beams', time: 49.456, label: '00:49' },
  { id: 4, roman: 'IV', name: 'Pixelate · State of Hardwave', time: 72.728, label: '01:12' },
  { id: 5, roman: 'V', name: 'Climax & Final Loop', time: 96.001, label: '01:36' },
] as const;

export const FORLOOP_LANE_COLORS_HEX: readonly string[] = [
  '#C2FD82',
  '#96E6FF',
  '#FF8FCE',
  '#FFFFFF',
] as const;

export const FORLOOP_A6_MS: readonly number[] = [
  0, 728, 1456, 2183, 2910, 14546, 26546, 71274, 71637, 96001,
  119409, 119693, 120468, 120852, 121534, 121918, 122276, 123042, 123776,
  124493, 125176, 131010, 132418, 133877, 136811, 139737, 140285, 141012,
  141744, 142594, 144161, 145570, 146819, 148444, 148736, 151454, 151703,
  153503, 153884, 154277, 154570, 157195, 157472, 159361, 160121, 160821,
  161562, 162337, 163004, 163729, 164471, 165146, 165855,
] as const;

export const FORLOOP_WY_MS: readonly number[] = [
  49462, 51808, 52342, 54504, 54830, 55289, 57614, 58154, 60374, 60580,
  61126, 63471, 63984, 66127, 66444, 66931, 69263, 69780, 71231, 71617,
  119254, 119637, 120371, 120720, 121387, 121796, 122171, 122388, 122545,
  122721, 122895, 123070, 123237, 123445, 123629, 123703, 123804, 123904,
  123988, 124071, 124154, 124254, 124371, 126421, 126664, 127041, 128529,
  128871, 129213, 130880, 131638, 132321, 133089, 133771, 134354, 134705,
  135021, 136680, 137930, 139622, 140155, 140822, 141572, 142505, 142905,
  143264, 143647, 143972, 144355, 144724, 145089, 145439, 145605, 145797,
  145964, 146147, 146322, 146513, 146688, 148306, 148597, 148897, 148964,
  149056, 149239, 149355, 149514, 149597, 149781, 149863, 149956, 150055,
  150164, 150297, 150397, 150497, 150622, 150764, 150876, 150999, 151097,
  151247, 151490, 151780, 151855, 151955, 152122, 152231, 152372, 152473,
  152706, 152823, 152938, 153056, 153181, 153305, 153414, 153761, 154114,
  154382, 154657, 154739, 154839, 155047, 155164, 155339, 155540, 155622,
  155731, 155831, 156005, 156147, 156298, 156415, 156514, 156633, 156747,
  156881, 156998, 157315, 157632, 157683, 157810, 158030, 158275, 158481,
  158565, 158673, 158754, 158864, 158955, 159006, 159065, 159119, 159184,
  159245, 159757, 159956,
] as const;

export const FORLOOP_C6_MS: readonly number[] = [
  92638, 93819, 93990, 94237, 94583, 94757,
] as const;

export const FORLOOP_TRE_TEXTS: readonly string[] = [
  'THIS',
  'THIS IS',
  'THIS IS A',
  'THIS IS A STATE',
  'THIS IS A STATE OF',
  'THIS IS A STATE OF HARDWAVE',
] as const;

export type ForLoopPhaseName =
  | 'intro'
  | 'preDropBuild'
  | 'blackout1'
  | 'drop1'
  | 'drop2'
  | 'pixelateBuild'
  | 'pixelateHoldAndText'
  | 'preDrop2Blackout'
  | 'climaxDouble'
  | 'bridgeFade'
  | 'finalDrop'
  | 'outroBurst'
  | 'endingBlackout';

export interface ForLoopActiveBeam {
  index: number;
  widthPx: number;
  angleDeg: number;
  relX: number;
  colorIndex: number;
}

export interface ForLoopLyricPopup {
  text: string;
  scaleY: number;
}

export interface ForLoopFrameState {
  phase: ForLoopPhaseName;
  adjBrightness: number;
  hslSat: number;
  hslLight: number;
  bloomScale: number;
  bloomBright: number;
  bulgeStrength: number;
  rgbRed: readonly [number, number];
  rgbGreen: readonly [number, number];
  rgbBlue: readonly [number, number];
  pixSize: number;
  curtainAlpha: number;
  jacketAlpha: number;
  jacketYOff: number;
  activeBeams: readonly ForLoopActiveBeam[];
  lyricPopup: ForLoopLyricPopup | null;
}

/** Binary search for last element <= val (exact I6 helper) */
export function forLoopSearchLastLE(arr: readonly number[], val: number): number {
  let lo = 0;
  let hi = arr.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= val) {
      idx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return idx;
}

/** Lower-bound binary search for first element >= val (exact R6 helper) */
export function forLoopLowerBound(arr: readonly number[], val: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < val) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Exact linear range map (ae helper) */
export function forLoopLinearMap(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t < inStart) return outStart;
  if (t > inEnd) return outEnd;
  if (outStart === outEnd) return outStart;
  return ((t - inStart) / (inEnd - inStart)) * (outEnd - outStart) + outStart;
}

/** Exact easeOutQuint range map (Ce helper) */
export function forLoopEaseOutQuintMap(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t < inStart) return outStart;
  if (t > inEnd) return outEnd;
  if (outStart === outEnd) return outStart;
  let p = (t - inStart) / (inEnd - inStart);
  p = 1 - Math.pow(1 - p, 5);
  return p * (outEnd - outStart) + outStart;
}

/** Exact cosine easeInOut range map (af helper) */
export function forLoopEaseInOutSineMap(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t < inStart) return outStart;
  if (t > inEnd) return outEnd;
  if (outStart === outEnd) return outStart;
  let p = (t - inStart) / (inEnd - inStart);
  p = -(Math.cos(Math.PI * p) - 1) / 2;
  return p * (outEnd - outStart) + outStart;
}

/** Deterministic per-index pseudo-random for Wy overlay2 beam spawning */
export function forLoopHashRng(idx: number, salt: number): number {
  const x = Math.sin((idx + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function resolveForLoopPhase(songMs: number): ForLoopPhaseName {
  const D = Math.max(0, Number.isFinite(songMs) ? songMs : 0);
  if (D > 165819) return 'endingBlackout';
  if (D >= 146728) return 'outroBurst';
  if (D >= 125092) return 'finalDrop';
  if (D >= 119274) return 'bridgeFade';
  if (D >= 96001) return 'climaxDouble';
  if (D >= 95637) return 'preDrop2Blackout';
  if (D >= 90183) return 'pixelateHoldAndText';
  if (D >= 72728) return 'pixelateBuild';
  if (D >= 49456) return 'drop2';
  if (D >= 26183) return 'drop1';
  if (D >= 24728) return 'blackout1';
  if (D >= 23274) return 'preDropBuild';
  return 'intro';
}

/**
 * Computes exact deterministic shader uniforms, curtain alpha, climax jacket float,
 * active Wy light beams, and C6/Tre kinetic text state for a given song timestamp (ms).
 */
export function computeForLoopFrameState(
  songMs: number,
  wallMs: number,
  canvasWidth: number,
): ForLoopFrameState {
  const D = Math.max(0, Number.isFinite(songMs) ? songMs : 0);
  const w = Math.max(320, Number.isFinite(canvasWidth) ? canvasWidth : 1280);
  const now = Number.isFinite(wallMs) ? wallMs : D;

  let adjBrightness = 1.0;
  let hslSat = 0.0;
  let hslLight = 0.0;
  let bloomScale = 0.0;
  let bloomBright = 1.0;
  let bulgeStrength = 0.0;
  let rgbRed: [number, number] = [0, 0];
  let rgbGreen: [number, number] = [0, 0];
  let rgbBlue: [number, number] = [0, 0];

  // A6 beat flash base
  const mIdx = forLoopSearchLastLE(FORLOOP_A6_MS, D);
  const jA6 = mIdx >= 0 ? FORLOOP_A6_MS[mIdx] : undefined;
  if (jA6 !== undefined) {
    adjBrightness = forLoopLinearMap(D, jA6, jA6 + 500, 1.3, 1);
    const K = forLoopLinearMap(D, jA6, jA6 + FORLOOP_BEAT_MS, 0.005, 0);
    rgbRed = [-K, -K * 1.5];
    rgbGreen = [-K, -K * 1.5];
    bloomScale = forLoopEaseOutQuintMap(D, jA6, jA6 + 400, 0.4, 0);
  }

  let curtainAlpha = 0.0;
  if (D > 23274 && D < 24728) {
    bloomBright = forLoopLinearMap(D, 23274, 23728, 1, 1.5);
    bloomScale = forLoopLinearMap(D, 23274, 24728, 0, 0.3);
    hslLight = forLoopLinearMap(D, 23274, 24728, 0, 0.2);
  } else if (D > 24728 && D < 26183) {
    hslLight = 0;
    bloomBright = 1;
    curtainAlpha = 1;
    hslSat = -1;
  } else if (D > 26183 && D < 49456) {
    bulgeStrength = forLoopEaseOutQuintMap(D, 26183, 27183, -0.2, 0);
    hslSat = 0;
    curtainAlpha = 0;
    const K = Math.floor(D / FORLOOP_BEAT_MS) * FORLOOP_BEAT_MS;
    const Y = forLoopEaseOutQuintMap(D, K, K + FORLOOP_BEAT_MS, 0.004, 0);
    rgbRed = [-Y, -Y * 1.5];
    rgbGreen = [-Y, -Y * 1.5];
    bloomScale = forLoopLinearMap(D, K, K + FORLOOP_BEAT_MS, 0.2, 0);
  } else if (D > 49456 && D < 71637) {
    const halfStep = 727.2727272727273;
    const K = Math.floor(D / halfStep) * halfStep;
    const Y = forLoopEaseOutQuintMap(D, K, K + 1000, 0.002, 0);
    rgbRed = [-Y, -Y * 2];
    rgbBlue = [-Y, -Y * 2];
    bloomScale = forLoopLinearMap(D, K, K + FORLOOP_BEAT_MS, 0.2, 0);
  } else if (D > 95637 && D < 96001) {
    hslSat = -1;
    curtainAlpha = 1;
  } else if (D > 96001 && D < 119274) {
    hslSat = 0;
    curtainAlpha = 0;
    const step = FORLOOP_BEAT_MS / 0.5;
    const K = Math.floor(D / step) * step;
    const Y = forLoopEaseOutQuintMap(D, K, K + step, 0.002, 0);
    rgbRed = [-Y, -Y * 2];
    rgbBlue = [-Y, -Y * 2];
    bloomBright = forLoopLinearMap(D, K, K + step, 1.2, 1);
    bloomScale = forLoopLinearMap(D, K, K + step, 0.2, 0);
  } else if (D > 125092 && D < 146728) {
    hslSat = 0;
    const step = FORLOOP_BEAT_MS;
    const K = Math.floor(D / step) * step;
    const Y = forLoopEaseOutQuintMap(D, K, K + step, 0.002, 0);
    rgbRed = [-Y, -Y * 2];
    rgbBlue = [-Y, -Y * 2];
    bloomBright = forLoopLinearMap(D, K, K + step, 1.2, 1);
    bloomScale = forLoopLinearMap(D, K, K + step, 0.2, 0);
  }

  if (D > 118910 && D < 125092) {
    curtainAlpha = forLoopLinearMap(D, 123637, 124365, 1, 0);
  }
  if (D > 165819) {
    curtainAlpha = 1;
  }

  // Pixelate pass (72728..94546ms)
  let pixSize = 0;
  if (D > 72728 && D < 90183) {
    pixSize = forLoopEaseOutQuintMap(D, 72728, 82728, 1, w * 0.003);
  } else if (D > 90183 && D < 94546) {
    pixSize = forLoopEaseOutQuintMap(D, 90183, 94546, w * 0.003, w * 0.002);
  }

  // Climax Jacket fade-in (96001..97001ms) & deterministic 1Hz cosine float (+-0.005 * w)
  const jacketAlpha = forLoopLinearMap(D, 96001, 97001, 0, 1);
  const floatCycle = Math.floor(now / 1000);
  const floatFrac = (now - floatCycle * 1000) / 1000;
  const fromSign = floatCycle % 2 === 0 ? -1 : 1;
  const toSign = -fromSign;
  const jacketYOff = forLoopEaseInOutSineMap(floatFrac, 0, 1, fromSign, toSign) * w * 0.005;

  // Active Wy additive light beams (t0 <= D < t0 + 2000ms)
  const wyJ = forLoopLowerBound(FORLOOP_WY_MS, D - 2000);
  const wyZ = forLoopLowerBound(FORLOOP_WY_MS, D);
  const activeBeams: ForLoopActiveBeam[] = [];
  for (let k = wyJ; k < wyZ; k++) {
    const t0 = FORLOOP_WY_MS[k];
    if (D < t0 + 2000) {
      const widthPx = forLoopEaseOutQuintMap(D, t0, t0 + 2000, 1, 0) * w * 0.1;
      if (widthPx > 0.5) {
        const angleDeg = forLoopHashRng(k, 1) * 60 - 30;
        const relX =
          forLoopHashRng(k, 2) > 0.5
            ? 1 - forLoopHashRng(k, 3) * 0.2
            : forLoopHashRng(k, 3) * 0.2;
        const colorIndex = Math.floor(forLoopHashRng(k, 4) * 4) % 4;
        activeBeams.push({ index: k, widthPx, angleDeg, relX, colorIndex });
      }
    }
  }

  // C6 / Tre kinetic text popup (92638 <= D <= 96000)
  let lyricPopup: ForLoopLyricPopup | null = null;
  if (D >= 92638 && D <= 96000) {
    const kIdx = forLoopSearchLastLE(FORLOOP_C6_MS, D);
    if (kIdx >= 0) {
      const yStart = FORLOOP_C6_MS[kIdx];
      lyricPopup = {
        text: FORLOOP_TRE_TEXTS[kIdx],
        scaleY: forLoopEaseOutQuintMap(D, yStart, yStart + 1000, 1.2, 1),
      };
    }
  }

  return {
    phase: resolveForLoopPhase(D),
    adjBrightness,
    hslSat,
    hslLight,
    bloomScale,
    bloomBright,
    bulgeStrength,
    rgbRed,
    rgbGreen,
    rgbBlue,
    pixSize,
    curtainAlpha,
    jacketAlpha,
    jacketYOff,
    activeBeams,
    lyricPopup,
  };
}
