export interface OrbitalExplosionInput {
  songTimeSec: number;
  timeSec: number;
  bass: number;
  kickImpulse: number;
  playing: boolean;
  parallaxX?: number;
  parallaxY?: number;
  lyricCanvas?: HTMLCanvasElement | null;
  lyricBackCanvas?: HTMLCanvasElement | null;
  hasActiveLyrics?: boolean;
  lyricVersion?: number;
  cameraPosition?: { x: number; y: number; z: number };
  cameraQuaternion?: { x: number; y: number; z: number; w: number };
  cameraFov?: number;
  cameraAspect?: number;
  /** True when live camera is seated inside ASTRA-0's pilot cockpit canopy */
  isCockpitPov?: boolean;
  /** Restrained optical anamorphic editorial cut impulse (0..0.72) */
  cutOpticalImpulse?: number;
  /** Warmth blend (0 = cool sapphire anamorphic, 1 = supernova gold-amber) for cut flare */
  cutOpticalWarmth?: number;
}

export interface OrbitalExplosionState {
  /** Overall distant supernova luminance (0..1) */
  explosionIntensity: number;
  /** Expanding relativistic shockwave progress (0..1, 0 when dormant) */
  shockwaveProgress: number;
  /** Expanding relativistic shockwave opacity (0..1) */
  shockwaveOpacity: number;
  /** Supernova remnant & corona expansion scale (0.55..1.55) */
  plumeScale: number;
  /** Blend between winter frost cyan (0) and hot supernova plasma (1) */
  emberBlend: number;
  /** Engine plasma thruster brightness (0.40..1.35) */
  thrusterGlow: number;
  /** Smooth spaceship banking roll (radians) */
  shipRollRad: number;
  /** Smooth spaceship pitch (radians) */
  shipPitchRad: number;
  /** Smooth spaceship vertical float offset */
  shipFloatY: number;
  /** Smooth bloom boost */
  bloomBoost: number;
  /** Hull damage & smoking/sparks intensity (0..1, peaks during ELOXSPHERE fall) */
  damageIntensity: number;
  /** Atmospheric re-entry bow-shock plasma intensity (0..1, active while falling into ELOXSPHERE) */
  reentryIntensity: number;
  /** Approach factor toward ELOXSPHERE surface (0 in deep space -> 1 falling into upper atmosphere) */
  eloxDescentProgress: number;
  /** True when Cut 8 switches to the 3D ground-level ELOXSPHERE perspective looking up at the falling ship */
  isGroundView: boolean;
  /** Active cinematic edit cut index (1..8) */
  cutId: number;
  /** Narrative phase tag */
  phase: 'drift' | 'breath' | 'ignition' | 'stellar-sky' | 'fade-build' | 'climax' | 'winter-coda';
  /** 0 = normal real-time orbital flight, 1 = deep bullet-time temporal freeze while memories appear */
  memoryFreezeFactor: number;
  /** Physical world time-scale multiplier (1.0 in action -> ~0.045 during orbital memory suspension) */
  worldTimeScale: number;
}

export interface MemoryTimeDilationState {
  /** 0 = real-time action, 1 = full suspended bullet-time freeze for memories */
  memoryFreezeFactor: number;
  /** Physical world time multiplier (1.0 in action -> 0.045 in Wave 0 orbital freeze, 0.075..0.22 in Wave 1 coda) */
  worldTimeScale: number;
  /** Active orbital memory wave index (0 = Stellar Sky 52.26..74.0s, 1 = Winter Coda 162.5..192.5s, -1 = none) */
  memoryWaveIndex: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Resolves the discrete cinematic film cut (1..8) for Ep.Custom 2 ("Ethereal Winter").
 *  Cut 1 (00:00..27.46): Front-3/4 Hyperspeed Escape Establishing Shot (fleeing AWAY from Supernova past minor planets!)
 *  Cut 2 (27.46..38.30): Close Over-the-Bow Violent Supernova Detonation Escape Chase
 *  Cut 3 (38.30..52.26): Broadside Mach-25 Side-Tracking Escape Dolly (Supernova behind tail, planetoids whipping past!)
 *  Cut 4 (52.26..73.72): High Overhead Bird's-Eye Planetoid-Belt Weave ("The Stellar Sky")
 *  Cut 5 (73.72..96.08): Low Ventral Belly Hyperspeed Flyby ("Springtime Fades")
 *  Cut 6 (96.08..122.0): Relativistic Supernova Shockwave Climax & Port Engine Breach
 *  Cut 7 (122.0..148.0): Damaged Starship Orbital Atmospheric Re-Entry Plunge Into ELOXSPHERE
 *  Cut 8 (148.0..193.0): 3D Ground-Level ELOXSPHERE Surface Looking UP at the Blazing Falling Starship!
 */
export function resolveSupernovaCutId(songTimeSec: number): number {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  if (t >= 148.0) return 8;
  if (t >= 122.0) return 7;
  if (t >= 96.08) return 6;
  if (t >= 73.72) return 5;
  if (t >= 52.26) return 4;
  if (t >= 38.30) return 3;
  if (t >= 27.46) return 2;
  return 1;
}

/**
 * Pure deterministic temporal-suspension ("bullet-time freeze") solver locked to Ep.Custom 2's
 * two orbital memory flashback constellations:
 *  - Wave 0 (52.26..74.0s, Act III "The Stellar Sky"): ASTRA-0, thrusters, asteroids, planetoids &
 *    supernova smoothly decelerate to ~0.045x (~22x slower) so the starship hangs suspended in frozen
 *    time while the 3D memory frames bloom around it, then cleanly re-ignites into Cut 5 at 73.72s.
 *  - Wave 1 (162.5..192.5s, Act V "Ethereal Winter Coda"): The falling burning starship, debris sparks,
 *    and winter snowfall slow dramatically (~0.075x while the ship is overhead, relaxing to ~0.22x in
 *    the serene final snow coda) while final memories illuminate the aurora sky.
 */
export function computeMemoryTimeDilation(songTimeSec: number): MemoryTimeDilationState {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);

  // Wave 0 — Orbital flight memory suspension (Cut 4: 52.26..74.0s)
  if (t >= 52.26 && t <= 74.0) {
    const enter = smoothstep(52.26, 54.6, t);
    const exit = 1.0 - smoothstep(70.5, 73.72, t);
    const memoryFreezeFactor = clamp(enter * exit, 0, 1);
    const worldTimeScale = lerp(1.0, 0.045, memoryFreezeFactor);
    return {
      memoryFreezeFactor,
      worldTimeScale,
      memoryWaveIndex: 0,
    };
  }

  // Wave 1 — Ground-view aurora sky memory suspension (Cut 8: 162.5..192.5s)
  if (t >= 162.5 && t <= 192.5) {
    const enter = smoothstep(162.5, 164.8, t);
    const exit = 1.0 - smoothstep(189.5, 192.5, t);
    const memoryFreezeFactor = clamp(enter * exit, 0, 1);
    // Deepest slow-mo while the falling ship hangs visibly overhead (164.8..176s), then gentle suspended snow coda
    const codaRelax = smoothstep(175.0, 182.0, t);
    const targetScale = lerp(0.075, 0.22, codaRelax);
    const worldTimeScale = lerp(1.0, targetScale, memoryFreezeFactor);
    return {
      memoryFreezeFactor,
      worldTimeScale,
      memoryWaveIndex: 1,
    };
  }

  return {
    memoryFreezeFactor: 0,
    worldTimeScale: 1.0,
    memoryWaveIndex: -1,
  };
}

/**
 * Pure waveform-locked Fast Violent Supernova, Hyperspeed Escape, Hull Damage & ELOXSPHERE Ground-View solver.
 */
export function computeOrbitalExplosionState(input: OrbitalExplosionInput): OrbitalExplosionState {
  const t = Math.max(0, Number.isFinite(input.songTimeSec) ? input.songTimeSec : 0);
  const timeSec = Number.isFinite(input.timeSec) ? input.timeSec : t;
  const bass = clamp(Number.isFinite(input.bass) ? input.bass : 0, 0, 1);
  const kick = clamp(Number.isFinite(input.kickImpulse) ? input.kickImpulse : bass * 0.6, 0, 1);
  const playScale = input.playing ? 1 : 0.25;
  const cutId = resolveSupernovaCutId(t);
  const isGroundView = cutId === 8;

  let phase: OrbitalExplosionState['phase'] = 'drift';
  let baseExplosion = 0.36;
  let emberBlend = 0.34;
  let shockwaveProgress = 0;
  let shockwaveOpacity = 0;

  if (t >= 163.0) {
    const fade = 1 - smoothstep(163.0, 188.0, t);
    phase = 'winter-coda';
    baseExplosion = 0.16 + fade * 0.20;
    emberBlend = fade * 0.26;
  } else if (t >= 96.08) {
    phase = 'climax';
    const sinceBlast = t - 96.08;
    const peakWave = t >= 107.0 && t <= 119.5 ? 0.10 : t >= 134.0 && t <= 148.0 ? 0.08 : 0;
    baseExplosion = clamp(0.84 + peakWave + Math.sin(t * 2.4) * 0.06, 0.68, 0.98);
    emberBlend = clamp(0.92 - smoothstep(145.0, 163.0, t) * 0.42, 0.42, 0.96);
    // Blistering, violent repeating supernova shockwave detonations every 3.1s!
    const cycle = (sinceBlast % 3.1) / 3.1;
    shockwaveProgress = cycle;
    shockwaveOpacity = Math.sin(cycle * Math.PI) * (1 - cycle * 0.30) * 0.98;
  } else if (t >= 73.72) {
    phase = 'fade-build';
    const ramp = smoothstep(73.72, 95.8, t);
    baseExplosion = 0.42 + ramp * 0.50;
    emberBlend = 0.34 + ramp * 0.56;
    const pulse = ((t - 73.72) % 3.8) / 3.8;
    shockwaveProgress = pulse;
    shockwaveOpacity = Math.sin(pulse * Math.PI) * (0.34 + ramp * 0.52);
  } else if (t >= 52.26) {
    phase = 'stellar-sky';
    baseExplosion = 0.26 + Math.sin((t - 52.26) * 0.85) * 0.05;
    emberBlend = 0.22;
  } else if (t >= 27.46) {
    phase = 'ignition';
    const sinceBlast = t - 27.46;
    baseExplosion = clamp(0.86 - smoothstep(46.5, 52.26, t) * 0.28 + Math.sin(t * 2.8) * 0.06, 0.52, 0.98);
    emberBlend = clamp(0.90 - smoothstep(46.5, 52.26, t) * 0.42, 0.40, 0.96);
    // Fast, ferocious supernova shockwave blasts tearing outward every 3.2s!
    const burst = (sinceBlast % 3.2) / 3.2;
    shockwaveProgress = burst;
    shockwaveOpacity = Math.sin(burst * Math.PI) * (1 - burst * 0.32) * 0.96;
  } else if (t >= 25.4) {
    phase = 'breath';
    const tension = smoothstep(25.4, 27.46, t);
    baseExplosion = 0.28 + tension * 0.44;
    emberBlend = 0.28 + tension * 0.36;
  } else {
    phase = 'drift';
    const approach = smoothstep(0, 25.4, t);
    baseExplosion = 0.34 + approach * 0.28;
    emberBlend = 0.28 + approach * 0.26;
    const prePulse = (t % 4.4) / 4.4;
    shockwaveProgress = prePulse;
    shockwaveOpacity = Math.sin(prePulse * Math.PI) * 0.44;
  }

  // Damage starts when Shockwave II overtakes the fleeing starship (~112s) and peaks during ELOXSPHERE fall (122..172s)
  const damageIntensity =
    t >= 163.0
      ? lerp(0.88, 0.30, smoothstep(163.0, 188.0, t))
      : t >= 112.0
        ? smoothstep(112.0, 123.0, t) * 0.96
        : 0;

  // Roaring molten atmospheric re-entry bow-shock plasma during the orbital plunge (122..148s)
  const reentryIntensity =
    t >= 122.0
      ? t < 152.0
        ? smoothstep(122.0, 128.5, t) * (0.88 + Math.sin(t * 2.2) * 0.12)
        : lerp(0.88, 0.10, smoothstep(152.0, 176.0, t))
      : 0;

  // ELOXSPHERE only appears & rushes up beneath the plunging starship during Cut 7 (122..148s)!
  const eloxDescentProgress =
    t >= 122.0 ? smoothstep(122.0, 149.0, t) : 0;

  const explosionIntensity = clamp(baseExplosion + (bass * 0.08 + kick * 0.06) * playScale, 0.12, 0.99);
  const plumeScale = clamp(0.76 + explosionIntensity * 0.86, 0.68, 1.62);
  const thrusterGlow = clamp(
    (damageIntensity > 0.5 ? 0.36 : 0.86) + bass * 0.36 * playScale + explosionIntensity * 0.24,
    0.30,
    1.40,
  );

  const bankTarget =
    cutId === 7
      ? -0.18
      : phase === 'ignition'
        ? 0.08
        : phase === 'climax'
          ? 0.09
          : phase === 'fade-build'
            ? -0.07
            : phase === 'stellar-sky'
              ? -0.05
              : 0.05;
  const dilation = computeMemoryTimeDilation(t);
  const freezeDamp = 1.0 - dilation.memoryFreezeFactor * 0.88;

  const shipRollRad =
    bankTarget +
    Math.sin(timeSec * (damageIntensity > 0.3 ? 1.2 : 0.72)) *
      (0.032 + damageIntensity * 0.055) *
      freezeDamp;
  const shipPitchRad =
    cutId === 7
      ? -0.58 + Math.sin(timeSec * 1.1) * 0.045
      : (phase === 'fade-build' ? 0.06 : phase === 'climax' ? -0.03 : 0.02) +
        Math.cos(timeSec * 0.55) * 0.024 * freezeDamp;
  const shipFloatY = Math.sin(timeSec * 0.9) * 0.14 * freezeDamp;
  const bloomBoost = clamp(
    explosionIntensity * 0.36 + shockwaveOpacity * 0.28 + reentryIntensity * 0.28 + kick * 0.04 * playScale,
    0.06,
    0.72,
  );

  return {
    explosionIntensity,
    shockwaveProgress,
    shockwaveOpacity,
    plumeScale,
    emberBlend,
    thrusterGlow,
    shipRollRad,
    shipPitchRad,
    shipFloatY,
    bloomBoost,
    damageIntensity,
    reentryIntensity,
    eloxDescentProgress,
    isGroundView,
    cutId,
    phase,
    memoryFreezeFactor: dilation.memoryFreezeFactor,
    worldTimeScale: dilation.worldTimeScale,
  };
}
