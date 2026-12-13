export type ActNumber = 1 | 2 | 3 | 4 | 5;

export interface LetterboxState {
  barHeightPx: number;
  ratio: number;
  tension: number;
}

export interface RackFocusInput {
  isClimaxCut: boolean;
  isHoveringCard: boolean;
  act: ActNumber;
  deadProgress: number;
  bass: number;
}

export interface RackFocusState {
  cardBlurPx: number;
  cardScaleOffset: number;
  cardDimOpacity: number;
  bgBlurPx: number;
  jizuraFocusBoost: number;
}

export interface CameraBlockingState {
  dollyZoom: number;
  dutchRollRad: number;
  handheldX: number;
  handheldY: number;
  bgCounterScale: number;
  steppedTimeSec: number;
  gateWeaveX: number;
  gateWeaveY: number;
  isStepPrinted: boolean;
}

export interface VolumetricSweepState {
  beamAngleRad: number;
  beamCenterXNorm: number;
  beamOpacity: number;
  cardSheenX: number;
  cardSheenY: number;
  cardGlintBoost: number;
  primaryRgb: readonly [number, number, number];
  secondaryRgb: readonly [number, number, number];
  hazeOpacity: number;
}

export interface AutoHideInput {
  idleMs: number;
  sinceEnterMs?: number;
  playing: boolean;
  gateOpen: boolean;
  transcriptOpen: boolean;
  hoveringDock: boolean;
  manualCinemaMode: boolean;
  thresholdMs?: number;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Deterministic multi-octave smooth noise (zero random jitter) for organic
 * handheld camera breathing and film gate weave.
 */
export function sampleSmoothNoise(t: number, seed = 0): number {
  const a = Math.sin(t * 1.17 + seed * 3.11) * 0.52;
  const b = Math.sin(t * 2.73 + seed * 7.43 + 1.3) * 0.31;
  const c = Math.cos(t * 5.19 - seed * 2.17 + 0.7) * 0.17;
  return a + b + c;
}

/**
 * Dynamic Anamorphic 2.39:1 Letterbox bars that breathe with the 5-act arc,
 * tighten on Act intertitles & Act IV Plea, and exhale slightly on bass drops.
 */
export function computeLetterboxHeight(params: {
  act: ActNumber;
  deadProgress: number;
  intertitleActive: boolean;
  bass: number;
  viewportHeight: number;
  viewportWidth: number;
}): LetterboxState {
  const { act, deadProgress, intertitleActive, bass, viewportHeight, viewportWidth } = params;
  const vh = Math.max(320, viewportHeight);
  const isCompactMobile = viewportWidth <= 560;

  // Base theatrical scope ratio per act (proportion of viewport height per single bar)
  let baseRatio = 0.048;
  if (act === 1) baseRatio = 0.046;
  else if (act === 2) baseRatio = 0.052;
  else if (act === 3) baseRatio = 0.064;
  else if (act === 4) baseRatio = 0.082;
  else if (act === 5) baseRatio = 0.074;

  // Intertitles cinematically tighten framing
  if (intertitleActive) {
    baseRatio += 0.022;
  }

  // Subtle widening during dead shatter so falling porcelain shards stay visible
  if (deadProgress > 0) {
    baseRatio -= clamp(deadProgress, 0, 1) * 0.018;
  }

  // Bass drops slightly expand the breathing frame (like an iris pulse)
  const bassBreath = clamp(bass, 0, 1) * (act >= 4 ? -0.012 : -0.006);
  const mobileScale = isCompactMobile ? 0.52 : 1.0;

  const finalRatio = clamp((baseRatio + bassBreath) * mobileScale, 0.018, isCompactMobile ? 0.055 : 0.115);
  const barHeightPx = Math.round(vh * finalRatio * 10) / 10;
  const tension = clamp((act - 1) / 4 + (intertitleActive ? 0.15 : 0), 0, 1);

  return {
    barHeightPx,
    ratio: finalRatio,
    tension,
  };
}

/**
 * Optical Rack Focus between Plane 1 (Bio Card) and Plane 2 (Jizura Typography).
 * When a focal climax lyric strikes, the lens gently pulls focus away from the card
 * toward the kinetic typography — unless the viewer actively hovers the card.
 */
export function computeRackFocus(input: RackFocusInput): RackFocusState {
  const { isClimaxCut, isHoveringCard, act, deadProgress, bass } = input;

  // During dead phase, the card shatter rig manages its own Z-depth blur
  if (deadProgress > 0.02) {
    return {
      cardBlurPx: 0,
      cardScaleOffset: 0,
      cardDimOpacity: 1,
      bgBlurPx: clamp(deadProgress * 2.2, 0, 2.4),
      jizuraFocusBoost: 1.08,
    };
  }

  // Hovering the card always racks focus crisply back to the card
  if (isHoveringCard) {
    return {
      cardBlurPx: 0,
      cardScaleOffset: 0.012,
      cardDimOpacity: 1,
      bgBlurPx: act >= 3 ? 1.1 : 0.6,
      jizuraFocusBoost: 0.94,
    };
  }

  if (isClimaxCut) {
    const intensity = act >= 4 ? 1.0 : 0.65;
    return {
      cardBlurPx: Number((1.45 * intensity + clamp(bass, 0, 1) * 0.45).toFixed(2)),
      cardScaleOffset: Number((-0.028 * intensity).toFixed(4)),
      cardDimOpacity: Number((1 - 0.16 * intensity).toFixed(3)),
      bgBlurPx: Number((1.35 * intensity).toFixed(2)),
      jizuraFocusBoost: Number((1.05 + 0.05 * intensity).toFixed(3)),
    };
  }

  // Ambient shallow depth-of-field separation
  return {
    cardBlurPx: 0,
    cardScaleOffset: 0,
    cardDimOpacity: 1,
    bgBlurPx: act === 3 ? 0.75 : act >= 4 ? 0.95 : 0.35,
    jizuraFocusBoost: 1,
  };
}

/**
 * 5-Act Director Camera Blocking:
 * - Act I-II: Smooth Steadicam slow dolly-in breathing
 * - Act III (Vertigo): Escalating Dutch angle + Dolly Zoom counter-scale
 * - Act IV (Plea): Organic handheld breathing + bass micro-punches
 * - Act V (Broken Loop): 12fps step-printed Wong Kar-wai stutter + film gate weave
 */
export function computeActCameraBlocking(params: {
  act: ActNumber;
  timeSec: number;
  bass: number;
  deadProgress: number;
}): CameraBlockingState {
  const { act, timeSec, bass, deadProgress } = params;
  const safeBass = clamp(bass, 0, 1);

  if (act === 1 || act === 2) {
    const breath = Math.sin(timeSec * 0.34);
    return {
      dollyZoom: 1 + breath * 0.014 + (act === 2 ? 0.012 : 0),
      dutchRollRad: Math.sin(timeSec * 0.22) * 0.006,
      handheldX: sampleSmoothNoise(timeSec * 0.35, 1.1) * 2.2,
      handheldY: sampleSmoothNoise(timeSec * 0.31, 4.7) * 1.8,
      bgCounterScale: 1 - breath * 0.01,
      steppedTimeSec: timeSec,
      gateWeaveX: 0,
      gateWeaveY: 0,
      isStepPrinted: false,
    };
  }

  if (act === 3) {
    // Vertigo: Dutch angle sway + counter-zooming background (Dolly Zoom / Hitchcock vertigo)
    const vertigoWave = Math.sin(timeSec * 0.62);
    return {
      dollyZoom: 1.02 + vertigoWave * 0.032 + safeBass * 0.018,
      dutchRollRad: Math.sin(timeSec * 0.48) * 0.036,
      handheldX: sampleSmoothNoise(timeSec * 0.85, 2.3) * 5.2,
      handheldY: sampleSmoothNoise(timeSec * 0.78, 6.1) * 4.2,
      bgCounterScale: 1.04 - vertigoWave * 0.048,
      steppedTimeSec: timeSec,
      gateWeaveX: sampleSmoothNoise(timeSec * 1.6, 8.2) * 0.8,
      gateWeaveY: sampleSmoothNoise(timeSec * 1.4, 9.5) * 0.6,
      isStepPrinted: false,
    };
  }

  if (act === 4) {
    // Plea: Urgent organic handheld breathing + bass-driven lens punch
    const bassPunch = safeBass > 0.5 ? (safeBass - 0.5) * 2 : 0;
    return {
      dollyZoom: 1.035 + bassPunch * 0.045,
      dutchRollRad: sampleSmoothNoise(timeSec * 1.15, 3.7) * 0.044,
      handheldX: sampleSmoothNoise(timeSec * 1.85, 5.4) * (7.5 + bassPunch * 6.5),
      handheldY: sampleSmoothNoise(timeSec * 1.72, 9.1) * (6.2 + bassPunch * 5.5),
      bgCounterScale: 1.06 + bassPunch * 0.04,
      steppedTimeSec: timeSec,
      gateWeaveX: sampleSmoothNoise(timeSec * 3.4, 1.9) * 1.5,
      gateWeaveY: sampleSmoothNoise(timeSec * 3.1, 4.3) * 1.2,
      isStepPrinted: false,
    };
  }

  // Act V (Broken Loop): 12fps step-printed shutter feel + analog film gate weave
  const stepFps = deadProgress > 0.15 ? 10 : 12;
  const steppedTimeSec = Math.floor(timeSec * stepFps) / stepFps;
  const weaveAmp = 1.6 + safeBass * 2.2;

  return {
    dollyZoom: 1.025 + Math.sin(steppedTimeSec * 1.3) * 0.028 + safeBass * 0.03,
    dutchRollRad: sampleSmoothNoise(steppedTimeSec * 1.35, 7.2) * 0.048,
    handheldX: sampleSmoothNoise(steppedTimeSec * 1.9, 2.8) * 6.8,
    handheldY: sampleSmoothNoise(steppedTimeSec * 1.7, 6.4) * 5.6,
    bgCounterScale: 1.05 + Math.cos(steppedTimeSec * 0.9) * 0.035,
    steppedTimeSec,
    gateWeaveX: sampleSmoothNoise(steppedTimeSec * 4.5, 11.3) * weaveAmp,
    gateWeaveY: sampleSmoothNoise(steppedTimeSec * 4.1, 13.7) * weaveAmp * 0.8,
    isStepPrinted: true,
  };
}

/**
 * Volumetric Carousel Spotlight sweep + Color Temperature Grading across 5 Acts.
 * Synchronizes the background volumetric god-ray beam with the Bio Card's porcelain sheen.
 */
export function computeVolumetricSweep(params: {
  timeSec: number;
  act: ActNumber;
  bass: number;
}): VolumetricSweepState {
  const { timeSec, act, bass } = params;
  const safeBass = clamp(bass, 0, 1);

  const sweepSpeed = act === 1 ? 0.24 : act === 2 ? 0.32 : act === 3 ? 0.54 : act === 4 ? 0.82 : 0.64;
  const beamAngleRad = timeSec * sweepSpeed;
  // Sweeping normalized X coordinate across screen [0.12 .. 0.88]
  const beamCenterXNorm = 0.5 + Math.sin(beamAngleRad) * 0.38;

  // How close the volumetric spotlight is to center stage (where the Bio Card sits)
  const centerAlignment = Math.max(0, 1 - Math.abs(beamCenterXNorm - 0.5) / 0.34);
  const cardGlintBoost = Number((Math.pow(centerAlignment, 1.8) * (0.55 + safeBass * 0.45)).toFixed(3));

  // Color temperature palette by Act:
  // Act I-II: Warm antique brass & ivory
  // Act III: Cool slate vertigo mist with faint crimson edge
  // Act IV-V: Deep velvet crimson & ember rose
  let primaryRgb: readonly [number, number, number] = [191, 167, 122];
  let secondaryRgb: readonly [number, number, number] = [244, 240, 232];
  let baseOpacity = 0.14;

  if (act === 3) {
    primaryRgb = [148, 166, 178];
    secondaryRgb = [191, 146, 132];
    baseOpacity = 0.18;
  } else if (act >= 4) {
    primaryRgb = [179, 48, 62];
    secondaryRgb = [226, 124, 136];
    baseOpacity = 0.23;
  }

  return {
    beamAngleRad,
    beamCenterXNorm,
    beamOpacity: Number(clamp(baseOpacity + safeBass * 0.15, 0.08, 0.42).toFixed(3)),
    cardSheenX: Number(clamp(beamCenterXNorm * 100, 10, 90).toFixed(1)),
    cardSheenY: Number(clamp(28 + Math.cos(beamAngleRad * 0.85) * 18, 12, 68).toFixed(1)),
    cardGlintBoost,
    primaryRgb,
    secondaryRgb,
    hazeOpacity: Number(clamp(0.12 + (act >= 4 ? 0.1 : 0.02) + safeBass * 0.12, 0.08, 0.38).toFixed(3)),
  };
}

/**
 * Cinema Auto-Hide HUD logic: keeps full unobstructed theater frame after idle timeout
 * while playing, restoring immediately on pointer activity, pause, hover, or drawer open.
 */
export function computeAutoHideState(input: AutoHideInput): boolean {
  const threshold = input.thresholdMs ?? 6500;
  if (input.manualCinemaMode) return true;
  if (input.gateOpen || !input.playing || input.transcriptOpen || input.hoveringDock) {
    return false;
  }
  if (typeof input.sinceEnterMs === 'number' && input.sinceEnterMs < threshold) {
    return false;
  }
  return input.idleMs >= threshold;
}

export interface LyricSafePoint {
  x: number;
  y: number;
  pushed: boolean;
}

/**
 * Keeps Thai Jizura kinetic clauses cleanly outside the central 3D Bio Card bounding
 * rectangle on desktop/tablet viewports so profile text & action links remain unobstructed.
 */
export function computeLyricCardSafePoint(params: {
  rawX: number;
  rawY: number;
  viewportWidth: number;
  viewportHeight: number;
  allowOverlap?: boolean;
  preferSide?: 1 | -1;
}): LyricSafePoint {
  const { rawX, rawY, viewportWidth, viewportHeight, allowOverlap = false, preferSide = 1 } = params;
  if (allowOverlap) {
    return { x: rawX, y: rawY, pushed: false };
  }

  // Mobile portrait: Bio Card sits compactly in the lower band so kinetic lyrics inhabit the open upper Observatory sky
  if (viewportWidth < 720) {
    if (viewportHeight > viewportWidth) {
      const skyTop = -viewportHeight * 0.34;
      const skyBottom = -viewportHeight * 0.07;
      const clampedX = clamp(rawX, -viewportWidth * 0.36, viewportWidth * 0.36);
      if (rawY > skyBottom || rawY < skyTop) {
        const liftedY = rawY > skyBottom
          ? clamp(skyBottom - (rawY - skyBottom) * 0.35, skyTop, skyBottom)
          : skyTop;
        return { x: Number(clampedX.toFixed(1)), y: Number(liftedY.toFixed(1)), pushed: true };
      }
      return { x: Number(clampedX.toFixed(1)), y: rawY, pushed: false };
    }
    return { x: rawX, y: rawY, pushed: false };
  }

  // Real Bio Card is ~380x480px centered -> safe half-extents with generous editorial breathing room
  const cardHalfW = Math.min(252, viewportWidth * 0.30);
  const cardHalfH = Math.min(272, viewportHeight * 0.34);

  if (Math.abs(rawX) < cardHalfW && Math.abs(rawY) < cardHalfH) {
    // Push gracefully to the nearer left/right cinema wing rather than overlapping card buttons
    const side = rawX === 0 ? preferSide : rawX > 0 ? 1 : -1;
    const maxWingX = Math.max(cardHalfW + 18, viewportWidth * 0.42);
    const targetX = clamp(side * (cardHalfW + 34 + Math.abs(rawX) * 0.18), -maxWingX, maxWingX);
    const targetY = clamp(rawY, -viewportHeight * 0.32, viewportHeight * 0.26);
    return { x: Number(targetX.toFixed(1)), y: Number(targetY.toFixed(1)), pushed: true };
  }

  return { x: rawX, y: rawY, pushed: false };
}

export interface LyricBeatKickResult {
  scaleBoost: number;
  glowBlur: number;
  glowColor: string;
}

/**
 * Computes Beat-Locked Kinetic scale kick and Act-colored atmospheric rim-glow
 * so Thai Jizura glyphs harmonize with the 3D carousel stage lighting.
 */
export function computeLyricBeatKick(params: {
  bass: number;
  act: ActNumber;
  weight: number;
  isSkip: boolean;
}): LyricBeatKickResult {
  const safeBass = clamp(params.bass, 0, 1);
  const focalMult = params.weight === 3 ? 1.45 : params.weight === 2 ? 1.0 : 0.55;
  const skipBoost = params.isSkip ? 0.045 : 0;
  const bassGate = safeBass > 0.38 ? (safeBass - 0.38) / 0.62 : 0;

  const scaleBoost = Number(clamp(bassGate * 0.085 * focalMult + skipBoost, 0, 0.16).toFixed(4));
  const glowBlur = Number(clamp(8 + bassGate * 16 * focalMult + (params.act >= 4 ? 6 : 0), 6, 30).toFixed(1));

  let glowColor = `rgba(218, 190, 138, ${(0.28 + bassGate * 0.36).toFixed(2)})`;
  if (params.act === 3) {
    glowColor = `rgba(164, 186, 204, ${(0.30 + bassGate * 0.38).toFixed(2)})`;
  } else if (params.act >= 4) {
    glowColor = `rgba(214, 58, 76, ${(0.42 + bassGate * 0.44).toFixed(2)})`;
  }

  return { scaleBoost, glowBlur, glowColor };
}

