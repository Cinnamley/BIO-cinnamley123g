import {
  computeStoryCinemaFilterState,
  type StoryCinemaFilterState,
  type StoryFilterMode,
} from './storyDiorama';
import {
  computeAudioReactiveStageOptics,
  type AudioReactiveOpticsState,
} from './opticalDistortion';
import type { ActNumber } from './director';
import type { CinemaTrackId } from './neoStory';

export interface Cinema3DOpticsInput {
  trackId: CinemaTrackId;
  act?: ActNumber;
  songTimeSec: number;
  timeSec: number;
  playing: boolean;
  bass: number;
  mid?: number;
  treble?: number;
  beatPulse?: number;
  kickImpulse?: number;
  kickFired?: boolean;
  kickCount?: number;
  snareImpulse?: number;
  snareFired?: boolean;
  dropImpact?: number;
  minigunHeat?: number;
  deadProgress?: number;
  isClimaxCut?: boolean;
  filterMode?: StoryFilterMode;
  filterIntensity?: number;
  enableOpticalGlow?: boolean;
  enableAnalogFx?: boolean;
  halation?: number;
  grain?: number;
  warmth?: number;
  fade?: number;
  bypass?: boolean;
  /** Optional scene-native transient boosters (shutter flash, boss flash, overdrive, blackout, monochrome) */
  sceneFlash?: number;
  sceneGlitch?: number;
  sceneOverdrive?: number;
  sceneBlackout?: number;
  sceneMonochrome?: number;
  /** True when projecting an already-graded 2.5D canvas onto the 3D Spatial Theater screen (prevents double-exposure glare) */
  spatialTheater?: boolean;
}

export interface Cinema3DShaderParams {
  tintRgb: [number, number, number];
  halation: number;
  flare: number;
  chromatic: number;
  grain: number;
  vignette: number;
  barrel: number;
  desat: number;
  jumpBlur: number;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
}

export interface Cinema3DOverlayParams {
  proMistAlpha: number;
  proMistColor: string;
  halationAlpha: number;
  halationColor: string;
  lightLeakAlpha: number;
  lightLeakColorA: string;
  lightLeakColorB: string;
  anamorphicFlareAlpha: number;
  anamorphicFlareColor: string;
  splitShadowColor: string;
  splitShadowAlpha: number;
  splitHighlightColor: string;
  splitHighlightAlpha: number;
  blackLiftColor: string;
  blackLiftAlpha: number;
  rimTintColor: string;
  rimTintAlpha: number;
  beatFlashAlpha: number;
  beatFlashColor: string;
  scanlineAlpha: number;
  vhsTrackBandAlpha: number;
  rgbSplitPx: number;
  grainAlpha: number;
  vignetteAlpha: number;
  warmthShift: number;
  blackoutAlpha: number;
}

export interface Cinema3DReactiveOpticsResult {
  storyFilter: StoryCinemaFilterState;
  reactiveOptics: AudioReactiveOpticsState;
  /** Quantized CSS filter string (SVG 35mm LUT + reactive contrast/saturate/brightness/negative flash) */
  cssFilter: string;
  /** Smooth beat-reactive FOV zoom punch in degrees (negative = punch in, bounded) */
  fovPunchDeg: number;
  /** Subtle Dutch-angle camera roll kick in radians (bounded, zero motion sickness) */
  rollKickRad: number;
  /** Dynamic exposure lift on drops, kicks, and shutter flashes */
  exposureBoost: number;
  /** Unified WebGL EffectComposer shader + UnrealBloomPass parameters */
  shader: Cinema3DShaderParams;
  /** Unified 2D screen-space optical overlay parameters (active across ALL tiers including software WebGL) */
  overlay: Cinema3DOverlayParams;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [1, 1, 1];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return [1, 1, 1];
  }
  return [r, g, b];
}

/**
 * Computes 2D-parity 35mm cinema film grading, Look stock presets, WebGL shader uniforms,
 * beat-reactive camera punch, and screen-space optical overlay parameters for all 3D stages.
 */
export function computeCinema3DReactiveOptics(
  input: Cinema3DOpticsInput,
): Cinema3DReactiveOpticsResult {
  const bypass = Boolean(input.bypass);
  const intensity = bypass
    ? 0
    : clamp(
        typeof input.filterIntensity === 'number' && Number.isFinite(input.filterIntensity)
          ? input.filterIntensity
          : 1,
        0,
        1.25,
      );
  const enableGlow = !bypass && input.enableOpticalGlow !== false;
  const enableAnalog = !bypass && input.enableAnalogFx !== false;

  const bass = clamp(Number.isFinite(input.bass) ? input.bass : 0, 0, 1);
  const mid = clamp(Number.isFinite(input.mid) ? (input.mid as number) : bass * 0.72, 0, 1);
  const treble = clamp(Number.isFinite(input.treble) ? (input.treble as number) : bass * 0.58, 0, 1);
  const beatPulse = clamp(Number.isFinite(input.beatPulse) ? (input.beatPulse as number) : bass * 0.5, 0, 1);
  const kick = clamp(Number.isFinite(input.kickImpulse) ? (input.kickImpulse as number) : beatPulse * 0.85, 0, 1);
  const snare = clamp(Number.isFinite(input.snareImpulse) ? (input.snareImpulse as number) : 0, 0, 1);
  const drop = clamp(Number.isFinite(input.dropImpact) ? (input.dropImpact as number) : 0, 0, 1);
  const heat = clamp(Number.isFinite(input.minigunHeat) ? (input.minigunHeat as number) : 0, 0, 1);
  const deadProgress = clamp(Number.isFinite(input.deadProgress) ? (input.deadProgress as number) : 0, 0, 1);
  const sceneFlash = clamp(Number.isFinite(input.sceneFlash) ? (input.sceneFlash as number) : 0, 0, 1);
  const sceneGlitch = clamp(Number.isFinite(input.sceneGlitch) ? (input.sceneGlitch as number) : 0, 0, 1);
  const sceneOverdrive = clamp(Number.isFinite(input.sceneOverdrive) ? (input.sceneOverdrive as number) : 0, 0, 1);
  const sceneBlackout = clamp(Number.isFinite(input.sceneBlackout) ? (input.sceneBlackout as number) : 0, 0, 1);
  const sceneMonochrome = clamp(Number.isFinite(input.sceneMonochrome) ? (input.sceneMonochrome as number) : 0, 0, 1);

  const reactiveBassSignal = clamp(
    Math.max(bass, kick * 0.85, beatPulse * 0.75, drop * 0.9),
    0,
    1,
  );

  // 1. Reuse the EXACT 2D Story Mode 35mm Film Stock LUT & Optical Preset engine!
  const storyFilter = computeStoryCinemaFilterState({
    trackId: input.trackId,
    act: input.act ?? 1,
    songTimeSec: input.songTimeSec,
    bass: reactiveBassSignal,
    deadProgress,
    glitchIntensity: clamp(sceneGlitch + snare * 0.35 + drop * 0.45, 0, 1),
    isClimaxCut: Boolean(input.isClimaxCut || drop > 0.45),
    overrideMode: input.filterMode ?? 'auto',
    intensity,
    enableGlow,
    enableAnalog,
    halation: input.halation,
    grain: input.grain,
    warmth: input.warmth,
    fade: input.fade,
    bypass,
  });

  // 2. Reuse the EXACT 2D Story Mode Musical Transient & Sakuga Reactive Optics curve!
  const rawReactive = computeAudioReactiveStageOptics({
    trackId: input.trackId,
    songTimeSec: input.songTimeSec,
    timeSec: input.timeSec,
    bass,
    mid,
    treble,
    kickImpulse: kick,
    kickFired: input.kickFired,
    kickCount: input.kickCount,
    snareImpulse: snare,
    snareFired: input.snareFired,
    dropImpact: drop,
    minigunHeat: heat,
    playing: input.playing,
    intensity,
    enableGlow,
    enableAnalog,
    bypass,
  });

  // In 3D mode, custom4 ("Intro to Ruin") uses the 3D scene rather than the 2D GLSL shader,
  // so give it authentic beat-coupled transient optics when not bypassed!
  const playScale = input.playing ? 1 : 0.2;
  const reactiveOptics: AudioReactiveOpticsState =
    input.trackId === 'custom4' && !bypass && intensity > 0.01
      ? {
          ...rawReactive,
          zoomPunch: clamp((kick * 0.032 + drop * 0.048 + bass * 0.018) * playScale * intensity, 0, 0.075),
          rollTargetRad: clamp(Math.sin(input.songTimeSec * 0.88) * (0.012 + drop * 0.014) * playScale * intensity, -0.028, 0.028),
          rgbSplitAddPx: clamp(
            (sceneGlitch * 5.2 + snare * 2.6 + drop * 3.8) * (enableAnalog ? 1 : 0) * intensity,
            0,
            8.5,
          ),
          vhsShearAdd: clamp((sceneGlitch * 0.45 + drop * 0.32) * (enableAnalog ? 1 : 0) * intensity, 0, 0.7),
          proMistAdd: clamp((bass * 0.14 + sceneFlash * 0.22 + drop * 0.18) * (enableGlow ? 1 : 0) * intensity, 0, 0.38),
          anamorphicAdd: clamp((snare * 0.18 + sceneFlash * 0.28 + drop * 0.24) * (enableGlow ? 1 : 0) * intensity, 0, 0.44),
          exposureFlash: clamp((sceneFlash * 0.65 + drop * 0.55 + kick * 0.18) * (enableGlow ? 1 : 0) * playScale * intensity, 0, 0.85),
          contrastBoost: clamp((kick * 0.10 + drop * 0.18 + bass * 0.06) * playScale * intensity, 0, 0.28),
          saturateBoost: clamp((bass * 0.10 + drop * 0.14 - sceneMonochrome * 0.45) * playScale * intensity, -0.45, 0.24),
        }
      : rawReactive;

  const isSpatialTheater = Boolean(input.spatialTheater);

  // 3. Build quantized CSS filter (SVG 35mm LUT + reactive contrast/saturate/brightness/negative impact flash)
  let cssFilter = bypass ? 'none' : storyFilter.cssFilter;
  const totalExposureFlash = bypass
    ? 0
    : clamp(
        (reactiveOptics.exposureFlash +
          sceneFlash * (enableGlow ? 0.42 * intensity : 0) +
          kick * (enableGlow && input.playing ? 0.10 * intensity : 0)) *
          (isSpatialTheater ? 0.28 : 1.0),
        0,
        isSpatialTheater ? 0.26 : 1.0,
      );

  if (!bypass && intensity > 0.01) {
    const effContrast = isSpatialTheater ? reactiveOptics.contrastBoost * 0.35 : reactiveOptics.contrastBoost;
    const effSaturate = isSpatialTheater ? reactiveOptics.saturateBoost * 0.55 : reactiveOptics.saturateBoost;
    const hasReactiveGrade =
      (!isSpatialTheater && reactiveOptics.negativeFlash > 0.08) ||
      totalExposureFlash > 0.06 ||
      effContrast > 0.04 ||
      Math.abs(effSaturate) > 0.04;

    if (hasReactiveGrade) {
      const parts: string[] = [];
      if (storyFilter.cssFilter && storyFilter.cssFilter !== 'none') {
        parts.push(storyFilter.cssFilter);
      }
      if (effContrast > 0.04) {
        const qCon = (Math.round((1 + effContrast) * 20) / 20).toFixed(2);
        parts.push(`contrast(${qCon})`);
      }
      if (Math.abs(effSaturate) > 0.04) {
        const qSat = (Math.round((1 + effSaturate) * 20) / 20).toFixed(2);
        parts.push(`saturate(${qSat})`);
      }
      if (totalExposureFlash > 0.05) {
        const briScale = isSpatialTheater ? 0.14 : 0.28;
        const qBri = (Math.round((1 + totalExposureFlash * briScale) * 20) / 20).toFixed(2);
        parts.push(`brightness(${qBri})`);
      }
      if (!isSpatialTheater && reactiveOptics.negativeFlash > 0.08) {
        const qInv = (Math.round(reactiveOptics.negativeFlash * 10) / 10).toFixed(1);
        parts.push(`invert(${qInv})`);
      }
      cssFilter = parts.length > 0 ? parts.join(' ') : 'none';
    }
  }

  // 4. 3D Beat-Reactive Camera Punch (crisp FOV zoom-in on kicks/drops + gentle musical roll sway)
  const fovPunchDeg = bypass
    ? 0
    : clamp(
        -(
          reactiveOptics.zoomPunch * 58 +
          kick * 1.45 * playScale * intensity +
          drop * 2.4 * playScale * intensity +
          sceneFlash * 0.9 * intensity
        ),
        -6.5,
        0,
      );

  const rollKickRad = bypass
    ? 0
    : clamp(
        reactiveOptics.rollTargetRad * 1.15 +
          Math.sin(input.songTimeSec * 1.35) * snare * 0.008 * playScale * intensity,
        -0.045,
        0.045,
      );

  const exposureBoost = bypass
    ? 0
    : clamp(
        (totalExposureFlash * 0.24 +
          bass * 0.07 * playScale * intensity +
          kick * 0.09 * playScale * intensity +
          drop * 0.14 * playScale * intensity) *
          (isSpatialTheater ? 0.26 : 1.0),
        0,
        isSpatialTheater ? 0.10 : 0.38,
      );

  // 5. Derive WebGL Neo35mmShader + UnrealBloomPass uniforms from active 35mm Look stock + beats
  const hlRgb = hexToRgbNorm(storyFilter.splitHighlightColor);
  const tintBlend = bypass ? 0 : clamp(0.18 * intensity, 0, 0.26);
  const warmBias = storyFilter.warmthShift * 0.08;
  const tintR = clamp(1 + (hlRgb[0] - 0.85) * tintBlend + warmBias, 0.84, 1.18);
  const tintG = clamp(1 + (hlRgb[1] - 0.85) * tintBlend * 0.65, 0.86, 1.14);
  const tintB = clamp(1 + (hlRgb[2] - 0.85) * tintBlend - warmBias, 0.84, 1.18);

  const totalRgbSplitPx = bypass
    ? 0
    : clamp(
        storyFilter.rgbSplitPx +
          reactiveOptics.rgbSplitAddPx +
          sceneGlitch * 3.8 * intensity +
          (enableAnalog ? (kick * 1.1 + snare * 1.3 + drop * 2.4) * playScale * intensity : 0),
        0,
        14,
      );

  const totalProMist = bypass
    ? 0
    : clamp(
        storyFilter.proMistAlpha +
          reactiveOptics.proMistAdd +
          (enableGlow ? (bass * 0.08 + treble * 0.07 + sceneFlash * 0.18) * intensity : 0),
        0,
        0.68,
      );

  const totalAnamorphic = bypass
    ? 0
    : clamp(
        storyFilter.anamorphicFlareAlpha +
          reactiveOptics.anamorphicAdd +
          (enableGlow
            ? (kick * 0.16 + snare * 0.14 + drop * 0.24 + sceneFlash * 0.26 + sceneOverdrive * 0.08) *
              intensity
            : 0),
        0,
        0.72,
      );

  const isMonoStock =
    storyFilter.presetTag === 'mono' ||
    storyFilter.svgFilterId === 'film-lut-archival';

  const theaterGlowScale = isSpatialTheater ? 0.24 : 1.0;
  const theaterWashScale = isSpatialTheater ? 0.28 : 1.0;

  const shader: Cinema3DShaderParams = bypass
    ? {
        tintRgb: [1, 1, 1],
        halation: 0,
        flare: 0,
        chromatic: 0,
        grain: 0,
        vignette: 0.08,
        barrel: 0,
        desat: sceneBlackout * 0.65,
        jumpBlur: 0,
        bloomStrength: 0.06,
        bloomThreshold: 0.92,
        bloomRadius: 0.35,
      }
    : {
        tintRgb: [tintR, tintG, tintB],
        halation: clamp(
          (storyFilter.halationAlpha * 0.95 + totalProMist * 0.35) * (isSpatialTheater ? 0.30 : 1.0),
          0,
          isSpatialTheater ? 0.18 : 0.62,
        ),
        flare: clamp(totalAnamorphic * (isSpatialTheater ? 0.22 : 0.85), 0, isSpatialTheater ? 0.16 : 0.68),
        chromatic: clamp(0.0004 + totalRgbSplitPx * 0.00055, 0, 0.0095),
        grain: clamp(storyFilter.filmGrainAlpha * 0.55, 0, 0.09),
        vignette: clamp(0.16 + storyFilter.lensFalloffAlpha * 0.72 + sceneMonochrome * 0.08, 0.12, 0.52),
        barrel: clamp(0.006 + reactiveOptics.radialZoomBlur * 0.022, 0.004, 0.028),
        desat: clamp(
          (isMonoStock ? 0.85 * intensity : 0) + sceneMonochrome * 0.65 + sceneBlackout * 0.7,
          0,
          0.95,
        ),
        jumpBlur: clamp(reactiveOptics.radialZoomBlur * 0.85 + sceneGlitch * 0.2, 0, 0.85),
        bloomStrength: isSpatialTheater
          ? clamp(
              0.10 +
                totalProMist * 0.12 +
                sceneOverdrive * 0.05 +
                sceneFlash * 0.06 +
                (enableGlow ? (bass * 0.03 + kick * 0.04 + drop * 0.05) * intensity : 0),
              0.06,
              0.26,
            )
          : clamp(
              0.22 +
                totalProMist * 0.52 +
                sceneOverdrive * 0.16 +
                sceneFlash * 0.22 +
                (enableGlow ? (bass * 0.12 + kick * 0.14 + drop * 0.22) * intensity : 0),
              0.08,
              0.88,
            ),
        bloomThreshold: isSpatialTheater
          ? clamp(0.91 - totalProMist * 0.05 - sceneFlash * 0.03 - drop * 0.03, 0.84, 0.94)
          : clamp(0.76 - totalProMist * 0.22 - sceneFlash * 0.12 - drop * 0.10, 0.44, 0.86),
        bloomRadius: isSpatialTheater
          ? clamp(0.32 + totalProMist * 0.12, 0.30, 0.44)
          : clamp(0.46 + totalProMist * 0.32, 0.38, 0.76),
      };

  // 6. Unified 2D Screen-Space Optical Overlay Params (guarantees 2D-grade cinema look on ALL GPUs & software WebGL!)
  const overlay: Cinema3DOverlayParams = bypass
    ? {
        proMistAlpha: 0,
        proMistColor: '#ffffff',
        halationAlpha: 0,
        halationColor: '#ffffff',
        lightLeakAlpha: 0,
        lightLeakColorA: '#ffffff',
        lightLeakColorB: '#ffffff',
        anamorphicFlareAlpha: 0,
        anamorphicFlareColor: '#ffffff',
        splitShadowColor: '#000000',
        splitShadowAlpha: 0,
        splitHighlightColor: '#ffffff',
        splitHighlightAlpha: 0,
        blackLiftColor: '#000000',
        blackLiftAlpha: 0,
        rimTintColor: '#000000',
        rimTintAlpha: 0,
        beatFlashAlpha: 0,
        beatFlashColor: '#ffffff',
        scanlineAlpha: 0,
        vhsTrackBandAlpha: 0,
        rgbSplitPx: 0,
        grainAlpha: 0,
        vignetteAlpha: 0.12,
        warmthShift: 0,
        blackoutAlpha: sceneBlackout,
      }
    : {
        proMistAlpha: clamp(totalProMist * theaterGlowScale, 0, isSpatialTheater ? 0.12 : 0.68),
        proMistColor: storyFilter.proMistColor,
        halationAlpha: clamp(
          (storyFilter.halationAlpha + (enableGlow ? (bass * 0.08 + kick * 0.10) * intensity : 0)) *
            theaterGlowScale,
          0,
          isSpatialTheater ? 0.11 : 0.52,
        ),
        halationColor: storyFilter.halationColor,
        lightLeakAlpha: clamp(
          (storyFilter.lightLeakAlpha + (enableGlow ? (mid * 0.06 + drop * 0.10) * intensity : 0)) *
            (isSpatialTheater ? 0.34 : 1.0),
          0,
          isSpatialTheater ? 0.14 : 0.48,
        ),
        lightLeakColorA: storyFilter.lightLeakColorA,
        lightLeakColorB: storyFilter.lightLeakColorB,
        anamorphicFlareAlpha: clamp(totalAnamorphic * theaterGlowScale, 0, isSpatialTheater ? 0.15 : 0.72),
        anamorphicFlareColor: storyFilter.anamorphicFlareColor,
        splitShadowColor: storyFilter.splitShadowColor,
        splitShadowAlpha: storyFilter.splitShadowAlpha * theaterWashScale,
        splitHighlightColor: storyFilter.splitHighlightColor,
        splitHighlightAlpha: storyFilter.splitHighlightAlpha * theaterWashScale,
        blackLiftColor: storyFilter.blackLiftColor,
        blackLiftAlpha: storyFilter.blackLiftAlpha * theaterWashScale,
        rimTintColor: storyFilter.rimTintColor,
        rimTintAlpha: clamp(
          (storyFilter.rimTintAlpha + (bass * 0.08 + kick * 0.10) * intensity) * theaterWashScale,
          0,
          isSpatialTheater ? 0.16 : 0.55,
        ),
        beatFlashAlpha: clamp(totalExposureFlash * (isSpatialTheater ? 0.24 : 0.42), 0, isSpatialTheater ? 0.07 : 0.42),
        beatFlashColor: storyFilter.halationColor,
        scanlineAlpha: clamp(
          storyFilter.scanlineAlpha + (enableAnalog ? reactiveOptics.vhsShearAdd * 0.16 : 0),
          0,
          0.38,
        ),
        vhsTrackBandAlpha: clamp(
          storyFilter.vhsTrackBandAlpha + (enableAnalog ? reactiveOptics.vhsShearAdd * 0.55 : 0),
          0,
          0.62,
        ),
        rgbSplitPx: totalRgbSplitPx,
        grainAlpha: clamp(storyFilter.filmGrainAlpha * (isSpatialTheater ? 0.65 : 1.15), 0, 0.18),
        vignetteAlpha: clamp(0.24 + storyFilter.lensFalloffAlpha * 0.85, 0.18, 0.66),
        warmthShift: storyFilter.warmthShift,
        blackoutAlpha: sceneBlackout,
      };

  return {
    storyFilter,
    reactiveOptics,
    cssFilter,
    fovPunchDeg,
    rollKickRad,
    exposureBoost,
    shader,
    overlay,
  };
}
