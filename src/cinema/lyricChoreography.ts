import type { ActNumber } from './director';
import { classifySpecialLyricWord, type SpecialWordKind } from './subtitleTranslations';

export type LyricPhaseName = 'inactive' | 'in' | 'hold' | 'out';

export type LyricInStyle =
  | 'silk-rise'
  | 'curtain-unfurl'
  | 'spiral-arrive'
  | 'petal-settle'
  | 'iris-bloom';

export type LyricHoldStyle =
  | 'serene-float'
  | 'pendulum-sway'
  | 'zenith-breath'
  | 'orbital-drift';

export type LyricOutStyle =
  | 'vapor-lift'
  | 'petal-drift'
  | 'velvet-expand'
  | 'eclipse-recede';

export interface LyricChoreographyStyle {
  inStyle: LyricInStyle;
  holdStyle: LyricHoldStyle;
  outStyle: LyricOutStyle;
}

export interface LyricPhaseInput {
  nowSec: number;
  start: number;
  inDur: number;
  outStart: number;
  outDur: number;
  dur: number;
  phase: number;
  act: ActNumber;
  weight: number;
  isThai: boolean;
  bass: number;
  exitAngle: number;
  baseAlpha: number;
  inStyle?: LyricInStyle;
  holdStyle?: LyricHoldStyle;
  outStyle?: LyricOutStyle;
  specialKind?: SpecialWordKind;
}

export interface LyricPhaseEnvelope {
  phaseName: LyricPhaseName;
  active: boolean;
  inProgress: number;
  holdT: number;
  holdProgress: number;
  outProgress: number;
  vocalSweep: number;
  alpha: number;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotOffset: number;
  enterSheen: number;
  auraIntensity: number;
  underlineProgress: number;
  bracketReveal: number;
  specialBloom: number;
  specialOrbitAngle: number;
}

export interface DecoPhaseState {
  active: boolean;
  inProgress: number;
  holdT: number;
  outProgress: number;
  alpha: number;
  drawSpan: number;
  holdPulse: number;
  travelDotT: number;
  wavePhase: number;
  bloomRingProgress: number;
}

export interface LyricPalette {
  ivory: string;
  accent: string;
  lilac: string;
  astral: string;
  roseGold: string;
  strokeSoft: (alpha: number) => string;
  strokeAccent: (alpha: number) => string;
  glowRgba: (alpha: number) => string;
}

const IN_STYLES: readonly LyricInStyle[] = [
  'silk-rise',
  'curtain-unfurl',
  'spiral-arrive',
  'petal-settle',
  'iris-bloom',
];

const HOLD_STYLES: readonly LyricHoldStyle[] = [
  'serene-float',
  'pendulum-sway',
  'zenith-breath',
  'orbital-drift',
];

const OUT_STYLES: readonly LyricOutStyle[] = [
  'vapor-lift',
  'petal-drift',
  'velvet-expand',
  'eclipse-recede',
];

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeOutQuint(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u * u * u;
}

function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) * 0.5;
}

export { classifySpecialLyricWord };
export type { SpecialWordKind };

/**
 * Deterministically picks a harmonious IN / HOLD / OUT choreography trio based on
 * the active Act, special word category, and clause seed.
 */
export function pickChoreographyStyle(params: {
  act: ActNumber;
  specialKind: SpecialWordKind;
  seedIdx: number;
}): LyricChoreographyStyle {
  const idx = Math.abs(Math.trunc(params.seedIdx));
  if (params.specialKind === 'self') {
    return {
      inStyle: idx % 2 === 0 ? 'iris-bloom' : 'silk-rise',
      holdStyle: 'zenith-breath',
      outStyle: 'velvet-expand',
    };
  }
  if (params.specialKind === 'carousel') {
    return {
      inStyle: 'spiral-arrive',
      holdStyle: 'orbital-drift',
      outStyle: 'petal-drift',
    };
  }
  if (params.specialKind === 'emotion') {
    return {
      inStyle: idx % 2 === 0 ? 'petal-settle' : 'iris-bloom',
      holdStyle: 'pendulum-sway',
      outStyle: 'vapor-lift',
    };
  }
  if (params.specialKind === 'plea' || params.act >= 4) {
    return {
      inStyle: idx % 2 === 0 ? 'curtain-unfurl' : 'iris-bloom',
      holdStyle: 'zenith-breath',
      outStyle: 'eclipse-recede',
    };
  }
  return {
    inStyle: IN_STYLES[idx % IN_STYLES.length],
    holdStyle: HOLD_STYLES[(idx + params.act) % HOLD_STYLES.length],
    outStyle: OUT_STYLES[(idx + params.act * 2) % OUT_STYLES.length],
  };
}

/**
 * Pure 3-phase IN -> HOLD -> OUT choreography envelope for kinetic lyric clauses.
 * Supports 5 IN styles, 4 HOLD styles, 4 OUT styles, and special-word bloom curves
 * with zero screen/text shake.
 */
export function computeLyricPhaseEnvelope(input: LyricPhaseInput): LyricPhaseEnvelope {
  const safeInDur = Math.max(0.14, input.inDur);
  const safeOutDur = Math.max(0.14, input.outDur);
  const rawIn = (input.nowSec - input.start) / safeInDur;
  const rawOut = (input.nowSec - input.outStart) / safeOutDur;

  if (rawIn < 0 || rawOut >= 1) {
    return {
      phaseName: 'inactive',
      active: false,
      inProgress: rawIn < 0 ? 0 : 1,
      holdT: 0,
      holdProgress: rawIn < 0 ? 0 : 1,
      outProgress: rawOut >= 1 ? 1 : 0,
      vocalSweep: rawIn < 0 ? 0 : 1,
      alpha: 0,
      offsetX: 0,
      offsetY: 0,
      scaleX: 1,
      scaleY: 1,
      rotOffset: 0,
      enterSheen: 0,
      auraIntensity: 0,
      underlineProgress: 0,
      bracketReveal: 0,
      specialBloom: 0,
      specialOrbitAngle: 0,
    };
  }

  const pIn = clamp01(rawIn);
  const pOut = clamp01(rawOut);
  const eIn = easeOutQuint(pIn);
  const eInSoft = easeOutCubic(pIn);
  const eOut = easeInCubic(pOut);

  const holdStart = input.start + safeInDur;
  const holdSpan = Math.max(0.15, input.outStart - holdStart);
  const holdT = Math.max(0, input.nowSec - holdStart);
  const holdProgress = clamp01(holdT / holdSpan);

  const phaseName: LyricPhaseName = pOut > 0 ? 'out' : pIn < 1 ? 'in' : 'hold';
  const inStyle = input.inStyle ?? 'silk-rise';
  const holdStyle = input.holdStyle ?? 'serene-float';
  const outStyle = input.outStyle ?? 'vapor-lift';
  const specialKind = input.specialKind ?? 'none';

  // --- 1) IN MOTION (5 distinct silky arrival curves, zero shake) ---
  let enterX = 0;
  let enterY = 0;
  let enterScaleX = 1;
  let enterScaleY = 1;
  let enterRot = 0;
  const invIn = 1 - eIn;
  const invSoft = 1 - eInSoft;

  if (inStyle === 'curtain-unfurl') {
    enterX = Math.cos(input.phase) * invIn * 14;
    enterY = invSoft * 6;
    enterScaleX = 0.86 + eIn * 0.14;
    enterScaleY = 0.96 + eInSoft * 0.04;
  } else if (inStyle === 'spiral-arrive') {
    const arcAng = invIn * 1.15;
    enterX = Math.sin(arcAng) * (input.isThai ? 22 : 14);
    enterY = (1 - Math.cos(arcAng)) * (input.isThai ? 18 : 11) + invIn * 6;
    enterScaleX = 0.92 + eInSoft * 0.08;
    enterScaleY = 0.92 + eInSoft * 0.08;
    enterRot = -invIn * 0.045;
  } else if (inStyle === 'petal-settle') {
    enterX = -invIn * (input.isThai ? 16 : 10);
    enterY = -invIn * (input.isThai ? 15 : 9);
    enterScaleX = 0.95 + eInSoft * 0.05;
    enterScaleY = 0.93 + eIn * 0.07;
    enterRot = invIn * 0.036;
  } else if (inStyle === 'iris-bloom') {
    enterY = invIn * 5;
    enterScaleX = 0.88 + eIn * 0.12;
    enterScaleY = 0.88 + eIn * 0.12;
  } else {
    // 'silk-rise'
    enterY = invIn * (input.isThai ? 17 : 11);
    enterScaleX = 0.94 + eInSoft * 0.06;
    enterScaleY = 0.91 + eIn * 0.09;
  }

  // --- 2) HOLD MOTION (4 serene continuous rhythms, zero shake) ---
  const holdActive = eInSoft * (1 - eOut * 0.65);
  const floatAmpY = input.isThai ? 2.5 + input.weight * 0.45 : 1.45;
  const swayAmpX = input.isThai ? 2.3 : 1.25;
  const bassBloom = clamp01(input.bass) * (input.isThai ? 0.018 : 0.009);

  let holdX = 0;
  let holdY = 0;
  let holdBreathX = 1;
  let holdBreathY = 1;
  let holdTilt = 0;

  if (holdStyle === 'pendulum-sway') {
    holdX = Math.sin(holdT * 1.15 + input.phase) * (swayAmpX * 1.85) * holdActive;
    holdY = Math.cos(holdT * 2.3 + input.phase) * (floatAmpY * 0.42) * holdActive;
    holdTilt = Math.sin(holdT * 1.15 + input.phase) * 0.014 * holdActive;
    const b = 1 + bassBloom * holdActive;
    holdBreathX = b;
    holdBreathY = b;
  } else if (holdStyle === 'zenith-breath') {
    const wave = Math.sin(holdT * 1.6 + input.phase);
    holdY = (-1.6 + wave * floatAmpY * 0.75) * holdActive;
    const breath = 1 + (0.018 * (0.5 + 0.5 * wave) + bassBloom * 1.25) * holdActive;
    holdBreathX = breath;
    holdBreathY = breath;
    holdTilt = Math.sin(holdT * 0.72 + input.phase) * 0.005 * holdActive;
  } else if (holdStyle === 'orbital-drift') {
    holdX = Math.sin(holdT * 1.25 + input.phase) * (swayAmpX * 1.65) * holdActive;
    holdY = Math.sin(holdT * 2.5 + input.phase * 1.4) * (floatAmpY * 0.9) * holdActive;
    holdTilt = Math.cos(holdT * 1.25 + input.phase) * 0.011 * holdActive;
    const b = 1 + (Math.sin(holdT * 1.4) * 0.009 + bassBloom) * holdActive;
    holdBreathX = b;
    holdBreathY = b;
  } else {
    // 'serene-float'
    holdY =
      (Math.sin(holdT * 1.35 + input.phase) * floatAmpY +
        Math.cos(holdT * 0.68 + input.phase * 1.7) * floatAmpY * 0.35) *
      holdActive;
    holdX = Math.sin(holdT * 0.82 + input.phase * 1.3) * swayAmpX * holdActive;
    const b = 1 + (Math.sin(holdT * 1.18 + input.phase) * 0.011 + bassBloom) * holdActive;
    holdBreathX = b;
    holdBreathY = b;
    holdTilt = Math.sin(holdT * 0.95 + input.phase) * (input.act === 3 ? 0.012 : 0.006) * holdActive;
  }

  // --- 3) OUT MOTION (4 graceful poetic exits, zero jolt) ---
  let outX = 0;
  let outY = 0;
  let exitScaleX = 1;
  let exitScaleY = 1;
  let exitRot = 0;

  if (outStyle === 'petal-drift') {
    outX = Math.cos(input.exitAngle) * eOut * 42 + eOut * 14;
    outY = eOut * (input.isThai ? 16 : 10) + Math.sin(input.exitAngle) * eOut * 14;
    exitRot = eOut * 0.045;
    exitScaleX = 1 + eOut * 0.025;
    exitScaleY = 1 - eOut * 0.02;
  } else if (outStyle === 'velvet-expand') {
    outX = Math.cos(input.exitAngle) * eOut * 18;
    outY = -eOut * (input.isThai ? 10 : 6);
    exitScaleX = 1 + eOut * 0.075;
    exitScaleY = 1 + eOut * 0.065;
  } else if (outStyle === 'eclipse-recede') {
    outX = Math.cos(input.exitAngle) * eOut * 12;
    outY = -eOut * (input.isThai ? 8 : 5);
    exitScaleX = 1 - eOut * 0.065;
    exitScaleY = 1 - eOut * 0.065;
  } else {
    // 'vapor-lift'
    outX = Math.cos(input.exitAngle) * eOut * 34;
    outY = Math.sin(input.exitAngle) * eOut * 22 - eOut * (input.isThai ? 15 : 9);
    exitScaleX = 1 + eOut * 0.042;
    exitScaleY = 1 + eOut * 0.042;
  }

  // Smooth alpha curve across IN -> HOLD -> OUT
  const inAlpha = easeOutCubic(clamp01(pIn * 1.65));
  const outAlpha = 1 - eOut;
  const alpha = clamp01(inAlpha * outAlpha) * input.baseAlpha;

  // Vocal karaoke sweep across clause duration
  const vocalSweep = easeInOutSine(clamp01((input.nowSec - input.start) / Math.max(0.28, input.dur)));

  // Luminous entry sheen sweeps from 0->1 across late IN / early HOLD
  const enterSheen = clamp01((input.nowSec - (input.start + safeInDur * 0.2)) / Math.max(0.45, safeInDur * 1.45));

  // Soft aura pulse peaks calmly in HOLD and responds gently to music energy
  const holdPeak = Math.sin(holdProgress * Math.PI);
  const auraIntensity = clamp01((0.35 + holdPeak * 0.38 + clamp01(input.bass) * 0.27) * inAlpha * outAlpha);

  // Special-word luminous bloom (amplified smoothly for "tôi" / self / carousel / emotion / plea)
  const isSpecial = specialKind !== 'none';
  const specialBloom = isSpecial
    ? clamp01((0.48 + 0.52 * Math.sin(holdT * 2.2 + input.phase)) * inAlpha * outAlpha)
    : 0;
  const specialLift = specialKind === 'self' ? -3.2 * holdActive : specialKind === 'emotion' ? -2.0 * holdActive : 0;
  const specialScaleBoost = specialKind === 'self' ? 1 + 0.032 * specialBloom : isSpecial ? 1 + 0.018 * specialBloom : 1;
  const specialOrbitAngle = holdT * (specialKind === 'carousel' ? 1.55 : 0.95) + input.phase;

  // Decorative underline & corner brackets draw smoothly in IN, stay crisp in HOLD, retract in OUT
  const underlineProgress = clamp01(easeOutCubic(clamp01((pIn - 0.12) / 0.88)) * (1 - easeInCubic(clamp01(pOut * 1.15))));
  const bracketReveal = clamp01(easeOutQuint(clamp01(pIn * 1.12)) * (1 - easeInCubic(pOut)));

  return {
    phaseName,
    active: alpha > 0.008,
    inProgress: pIn,
    holdT,
    holdProgress,
    outProgress: pOut,
    vocalSweep,
    alpha,
    offsetX: enterX + holdX + outX,
    offsetY: enterY + holdY + outY + specialLift,
    scaleX: enterScaleX * holdBreathX * exitScaleX * specialScaleBoost,
    scaleY: enterScaleY * holdBreathY * exitScaleY * specialScaleBoost,
    rotOffset: enterRot + holdTilt + exitRot,
    enterSheen,
    auraIntensity,
    underlineProgress,
    bracketReveal,
    specialBloom,
    specialOrbitAngle,
  };
}

/**
 * Pure phase envelope for GroupLayer DECO geometry (arcs, hairlines, brackets,
 * star crests, compass roses, diamond chains, wave ribbons, bloom rings, leaders).
 */
export function computeDecoPhaseState(
  nowSec: number,
  startTime: number,
  outStart: number,
  outDur: number,
): DecoPhaseState {
  const safeOutDur = Math.max(0.16, outDur);
  const rawIn = (nowSec - startTime) / 0.52;
  const rawOut = (nowSec - outStart) / safeOutDur;
  if (rawIn < 0 || rawOut >= 1) {
    return {
      active: false,
      inProgress: rawIn < 0 ? 0 : 1,
      holdT: 0,
      outProgress: rawOut >= 1 ? 1 : 0,
      alpha: 0,
      drawSpan: 0,
      holdPulse: 0,
      travelDotT: 0,
      wavePhase: 0,
      bloomRingProgress: 0,
    };
  }

  const pIn = easeOutQuint(clamp01(rawIn));
  const pOut = easeInCubic(clamp01(rawOut));
  const alpha = clamp01(pIn * (1 - pOut));
  const holdT = Math.max(0, nowSec - startTime);
  const drawSpan = clamp01(pIn * (1 - pOut * 0.92));
  const holdPulse = 0.72 + 0.28 * Math.sin(holdT * 2.1);
  const travelDotT = (holdT * 0.55) % 1;
  const wavePhase = holdT * 2.4;
  const bloomRingProgress = (holdT * 0.42) % 1;

  return {
    active: alpha > 0.008,
    inProgress: pIn,
    holdT,
    outProgress: pOut,
    alpha,
    drawSpan,
    holdPulse,
    travelDotT,
    wavePhase,
    bloomRingProgress,
  };
}

/**
 * Nocturnal Lilac-Plum & Soft Porcelain palette for 2.5D Demo lyrics & DECO.
 */
export function getLyricPalette(act: ActNumber, accentCrimson: boolean): LyricPalette {
  const isRose = accentCrimson || act >= 4;
  return {
    ivory: '#f6f0ff',
    accent: isRose ? '#d45276' : '#d4a6f4',
    lilac: '#d4a6f4',
    astral: '#9fc0ea',
    roseGold: '#f2c4df',
    strokeSoft: (a: number) => `rgba(212, 166, 244, ${clamp01(a).toFixed(3)})`,
    strokeAccent: (a: number) =>
      isRose
        ? `rgba(212, 82, 118, ${clamp01(a).toFixed(3)})`
        : `rgba(212, 166, 244, ${clamp01(a).toFixed(3)})`,
    glowRgba: (a: number) =>
      isRose
        ? `rgba(212, 82, 118, ${clamp01(a).toFixed(3)})`
        : act === 3
          ? `rgba(159, 192, 234, ${clamp01(a).toFixed(3)})`
          : `rgba(212, 166, 244, ${clamp01(a).toFixed(3)})`,
  };
}

export interface LyricScratchBounds {
  padX: number;
  padY: number;
  bw: number;
  bh: number;
  cx: number;
  cy: number;
}

/**
 * Computes generous scratch-canvas dimensions for kinetic lyric glyphs so wide
 * Gaussian shadowBlur halos, Thai upper/lower tone marks, and ECHO_CASCADE
 * elastic horizontal scale never clip against rectangular buffer bounds.
 */
export function computeLyricScratchBounds(
  measuredW: number,
  fontSize: number,
  maxShadowBlur = 20,
): LyricScratchBounds {
  const safeW = Math.max(28, measuredW);
  const safeSize = Math.max(12, fontSize);
  const glowMargin = Math.ceil(Math.max(0, maxShadowBlur) * 2.8);
  const padX = Math.max(60, Math.ceil(safeSize * 1.65), glowMargin, Math.ceil(safeW * 0.14));
  const padY = Math.max(56, Math.ceil(safeSize * 1.55), glowMargin);
  const bw = Math.ceil(safeW + padX * 2);
  const bh = Math.ceil(safeSize * 1.6 + padY * 2);
  return {
    padX,
    padY,
    bw,
    bh,
    cx: bw * 0.5,
    cy: bh * 0.54,
  };
}

export interface JizuraSwipeBarState {
  active: boolean;
  leftFrac: number;
  rightFrac: number;
  textRevealFrac: number;
  /** Fraction [0..1] across the text box where visible text begins (0 during IN/HOLD, advances on OUT). */
  textStartFrac: number;
  /** Fraction [0..1] across the text box where visible text ends (advances on IN, 1 during HOLD/OUT). */
  textEndFrac: number;
  edgeGlow: number;
}

/**
 * Iconic JIZURA solid-bar swipe reveal:
 *  - Early IN (0..0.34): graphic bar shoots cleanly from left=0 -> right=1 while text uncovers directly behind it.
 *  - Late IN (0.34..0.82): bar peels off left-to-right (left=0 -> 1) revealing 100% crisp typography underneath.
 *  - HOLD (>=0.82): bar is gone, full text is 100% unobstructed.
 *  - OUT (>0.04): bar sweeps left-to-right erasing text strictly behind its leading edge (never prematurely hiding it).
 */
export function computeJizuraSwipeBar(
  inProgress: number,
  outProgress: number,
): JizuraSwipeBarState {
  const pIn = clamp01(inProgress);
  const pOut = clamp01(outProgress);

  if (pOut > 0.04) {
    const outPhase = clamp01((pOut - 0.04) / 0.92);
    const barRight = easeOutCubic(clamp01(outPhase * 1.35));
    const barLeft = easeInCubic(clamp01((outPhase - 0.34) / 0.66));
    const textStartFrac = clamp01(barRight);
    const textRevealFrac = clamp01(1 - textStartFrac);
    return {
      active: barRight - barLeft > 0.012,
      leftFrac: barLeft,
      rightFrac: barRight,
      textRevealFrac,
      textStartFrac,
      textEndFrac: 1,
      edgeGlow: Math.sin(clamp01(outPhase) * Math.PI) * 0.85,
    };
  }

  if (pIn < 0.34) {
    const enterP = easeOutQuint(clamp01(pIn / 0.34));
    return {
      active: enterP > 0.01,
      leftFrac: 0,
      rightFrac: enterP,
      textRevealFrac: enterP,
      textStartFrac: 0,
      textEndFrac: enterP,
      edgeGlow: Math.sin(enterP * Math.PI) * 0.95,
    };
  }

  const peelP = easeOutCubic(clamp01((pIn - 0.34) / 0.48));
  return {
    active: 1 - peelP > 0.012,
    leftFrac: peelP,
    rightFrac: 1,
    textRevealFrac: 1,
    textStartFrac: 0,
    textEndFrac: 1,
    edgeGlow: (1 - peelP) * 0.85,
  };
}

export interface JizuraTokenPose {
  alpha: number;
  offsetX: number;
  offsetY: number;
  scale: number;
  clipReveal: number;
  activeGlow: number;
}

/**
 * Per-token JIZURA kinetic stagger & karaoke wave pose.
 * Works identically for Thai micro-segments (Ch.0) and English words (Ep.1 Huntress).
 * Stagger span is tightly bounded (<=0.26) so every word in long phrases snaps in visibly without lingering invisible.
 */
export function computeJizuraTokenPose(
  tokenIndex: number,
  tokenCount: number,
  inProgress: number,
  vocalSweep: number,
  holdT: number,
): JizuraTokenPose {
  const safeCount = Math.max(1, tokenCount);
  const idx = Math.max(0, Math.min(safeCount - 1, tokenIndex));
  const staggerSpan = Math.min(0.26, (safeCount - 1) * 0.048);
  const tokenDelay = safeCount > 1 ? (idx / (safeCount - 1)) * staggerSpan : 0;
  const localIn = clamp01((clamp01(inProgress) - tokenDelay) / Math.max(0.32, 1 - staggerSpan));
  const eSnap = easeOutQuint(localIn);
  const eSoft = easeOutCubic(localIn);

  const tokenCenterFrac = (idx + 0.5) / safeCount;
  const distFromSweep = Math.abs(clamp01(vocalSweep) - tokenCenterFrac);
  const activeGlow = clamp01(1 - distFromSweep * Math.max(2.4, safeCount * 0.78));

  const microFloat = Math.sin(holdT * 2.1 + idx * 0.85) * 0.9 * eSoft;

  return {
    alpha: clamp01(0.12 + eSoft * 0.98),
    offsetX: (1 - eSnap) * 9,
    offsetY: (1 - eSnap) * 11 - activeGlow * 2.4 + microFloat,
    scale: 0.95 + eSnap * 0.05 + activeGlow * 0.026,
    clipReveal: eSnap,
    activeGlow,
  };
}

/**
 * Splits a primary vocal clause into rhythmic JIZURA kinetic tokens while
 * preserving whitespace for English phrases and honoring authored Thai micro-segments.
 */
export function splitLyricKineticTokens(
  text: string,
  micro: readonly string[] | null | undefined,
  isPrimaryVocal: boolean,
): string[] {
  if (!isPrimaryVocal) return [text];
  if (micro && micro.length > 1) {
    return [...micro];
  }
  const trimmed = text.trim();
  if (!trimmed) return [text];

  // English / space-delimited vocal lines: split into words preserving trailing space
  const words = trimmed.split(/\s+/);
  if (words.length > 1) {
    return words.map((w, i) => (i < words.length - 1 ? `${w} ` : w));
  }
  return [text];
}

export interface WireframeShockwaveState {
  active: boolean;
  scale: number;
  alpha: number;
  lineWidth: number;
}

/**
 * Crisp JIZURA focal-impact wireframe typography echo on weight >= 3 keywords.
 * Expands cleanly outward with exponential ease-out and zero screen shake.
 */
export function computeWireframeShockwave(
  inProgress: number,
  weight: number,
): WireframeShockwaveState {
  if (weight < 3) {
    return { active: false, scale: 1, alpha: 0, lineWidth: 1 };
  }
  const p = clamp01((clamp01(inProgress) - 0.05) / 0.82);
  if (p <= 0.01 || p >= 0.99) {
    return { active: false, scale: 1, alpha: 0, lineWidth: 1 };
  }
  const e = easeOutQuint(p);
  const fade = (1 - easeInCubic(p)) * Math.sin(clamp01(p * 3.5) * Math.PI * 0.5);
  return {
    active: fade > 0.015,
    scale: 1.02 + e * 0.24,
    alpha: clamp01(fade * 0.62),
    lineWidth: 1.35 - e * 0.55,
  };
}

export interface JizuraRulePlayheadState {
  lineLeft: number;
  lineRight: number;
  activeRight: number;
  playheadX: number;
}

/**
 * Computes live vocal playhead geometry along a clause's editorial underline rule.
 */
export function computeJizuraRulePlayhead(
  underlineProgress: number,
  vocalSweep: number,
  halfW: number,
): JizuraRulePlayheadState {
  const safeHalf = Math.max(12, halfW);
  const span = safeHalf * clamp01(underlineProgress);
  const left = -span;
  const right = span;
  const playheadX = left + (right - left) * clamp01(vocalSweep);
  return {
    lineLeft: left,
    lineRight: right,
    activeRight: playheadX,
    playheadX,
  };
}

export interface BioShatterPieceSpec {
  sel: string;
  baseZ: number;
  delay: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  isShell?: boolean;
  onlyWhenFlipped?: boolean;
}

/**
 * Canonical list of Bio Card child layers that detach, tumble in 3D, and fade
 * during Chapter 0 Act V's porcelain shatter sequence. Covers all front-face
 * controls (including flip back button, mobile more/less toggle, and dynamically
 * mounted pinned chibi) as well as the keepsake back-face when flipped.
 */
export const BIO_SHATTER_PIECE_SPECS: readonly BioShatterPieceSpec[] = [
  { sel: '.dc-links',                baseZ: 26, delay: 0.06, vx: -22, vy: 270, vz:  72, rx:  42, ry: -26, rz: -14 },
  { sel: '.dc-vitals',               baseZ: 26, delay: 0.11, vx:  28, vy: 255, vz:  48, rx:  34, ry:  30, rz:  11 },
  { sel: '.dc-core-block',           baseZ: 18, delay: 0.18, vx: -18, vy: 230, vz: -24, rx: -28, ry: -32, rz:  -9 },
  { sel: '.dc-whisper',              baseZ: 16, delay: 0.23, vx:  32, vy: 215, vz:  54, rx:  26, ry:  38, rz:  16 },
  { sel: '.dc-identity',             baseZ: 22, delay: 0.27, vx: -36, vy: 210, vz:  66, rx: -32, ry: -28, rz: -12 },
  { sel: '.dc-status-pill',          baseZ: 24, delay: 0.20, vx:  58, vy: 245, vz:  95, rx:  48, ry:  52, rz:  24 },
  { sel: '.dc-front-face .dc-flip-btn', baseZ: 24, delay: 0.17, vx:  72, vy: 262, vz: 108, rx:  44, ry: -46, rz:  28 },
  { sel: '.dc-mobile-toggle',        baseZ: 24, delay: 0.15, vx:  66, vy: 252, vz:  88, rx: -36, ry:  48, rz: -22 },
  { sel: '.dc-pinned-chibi',         baseZ: 42, delay: 0.13, vx:  78, vy: 235, vz: 124, rx: -42, ry:  54, rz:  32 },
  { sel: '.dc-avatar-wrap',          baseZ: 36, delay: 0.30, vx: -48, vy: 225, vz: 110, rx:  38, ry: -44, rz: -22 },
  { sel: '.dc-banner',               baseZ:  8, delay: 0.34, vx:  20, vy: 195, vz: -58, rx: -26, ry:  22, rz:   8 },
  { sel: '.dc-surface-bg',           baseZ:  0, delay: 0.16, vx:   0, vy:  95, vz: -75, rx:  14, ry:  -8, rz:   3, isShell: true },
  { sel: '.dc-shadow-plate',         baseZ:-28, delay: 0.14, vx:   0, vy: 110, vz: -95, rx:  12, ry:   6, rz:  -2, isShell: true },
  { sel: '.dc-back-face',            baseZ:  4, delay: 0.15, vx:  18, vy: 165, vz: -48, rx:  22, ry: -18, rz:   7, onlyWhenFlipped: true },
];

