import { evaluateIntroToRuinState, type IntroToRuinTimelineState } from './introToRuinBg';
import type { FreeDragOrbitOffset } from './orbitalCinemaCraft';

export type RuinCameraMode = 'auto' | 'wide' | 'low' | 'orbit' | 'close';

export interface IntroToRuin3DState {
  timeline: IntroToRuinTimelineState;
  act: 1 | 2 | 3 | 4 | 5;
  /** 0 = full amber-crimson ruin palette, 1 = stark Act IV monochrome ash */
  monochromeFactor: number;
  /** 0..1 intensity of K6 drop brightness flash */
  flashImpulse: number;
  /** 0..1 intensity of M6 beat-snapped glitch pulse */
  glitchPulse: number;
  /** 0..1 boss shrine awakening blend (ch1boss -> boss.jpg + halo flare) */
  bossAwakening: number;
  /** True during the exact 45.94s..46.63s "BE AFRAID. / CHILD OF MAN." cut-in */
  showChildOfMan: boolean;
  /** Dynamic orbital ring spin speed multiplier */
  ringSpinSpeed: number;
  /** Vertical golden light-beam intensity (0..1.4) */
  beamIntensity: number;
  /** World ember drift speed multiplier (slows down in Act IV monochrome) */
  emberSpeed: number;
  /** Interactive click/hold Boss Altar energy surge (0..1) */
  altarSurge: number;
}

export interface IntroToRuin3DCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
  fov: number;
  rollRad: number;
  dampingLambda: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic volcanic basalt canyon heightfield for the 3D Ruin Sanctuary Map.
 * Keeps the central ceremonial causeway (|x| <= 7.5, -24 <= z <= 28) flat at y = 0
 * while raising dramatic natural basalt cliff ridges around the outer canyon perimeter.
 */
export function ruinGroundHeightAt(x: number, z: number): number {
  const ax = Math.abs(x);
  // Central ceremonial avenue (|x| <= 7.5, -18 <= z <= 28) + boss altar plaza remain flat & walkable
  const avenueX = 1 - smoothstep(6.8, 16.5, ax);
  const avenueZ = smoothstep(-24.0, -14.0, z) * (1 - smoothstep(26.0, 38.0, z));
  const avenueFlat = avenueX * avenueZ;
  const altarDist = Math.hypot(x, z + 12);
  const plazaFlat = 1 - smoothstep(10.5, 19.5, altarDist);
  const flatMask = Math.max(avenueFlat, plazaFlat);

  // Natural terraced volcanic canyon cliffs beyond the colonnade & behind the altar
  const ridgeWall = smoothstep(12.0, 44.0, ax) * 9.5;
  const backCliff = smoothstep(18.0, 48.0, -z) * 12.5;
  const frontSlope = smoothstep(26.0, 56.0, z) * 5.0;

  // Multi-octave rocky crag undulation
  const crag1 = Math.sin(x * 0.14 + z * 0.11) * Math.cos(z * 0.09 - x * 0.07) * 2.4;
  const crag2 = Math.sin(x * 0.31 - z * 0.27) * 0.85;
  const crag3 = Math.cos((x + z) * 0.52) * 0.32;

  const rawHeight = Math.max(0, ridgeWall + backCliff + frontSlope + crag1 + crag2 + crag3);
  return rawHeight * (1 - flatMask);
}

export function resolveRuinAct(songTimeSec: number): 1 | 2 | 3 | 4 | 5 {
  const t = Number.isFinite(songTimeSec) ? Math.max(0, songTimeSec) : 0;
  if (t >= 117.94) return 5;
  if (t >= 87.77) return 4;
  if (t >= 45.94) return 3;
  if (t >= 24.69) return 2;
  return 1;
}

/**
 * Zero-GC jagged 3D lightning generator arcing from the twin obsidian obelisk horns
 * and sacred eclipse ring into the Boss Relief Monolith & Sanctuary Sigil.
 * Writes `boltCount * segsPerBolt * 2 * 3` floats (THREE.LineSegments vertex pairs) into `out`.
 */
export function fillAltarLightningPositions(
  out: Float32Array,
  boltCount: number,
  segsPerBolt: number,
  timeSec: number,
  intensity: number,
): void {
  const amp = clamp(intensity, 0, 1.4);
  const stepSeed = Math.floor(timeSec * 22);
  // Endpoints anchored in altarGroup local space (altarGroup sits at 0, 0, -12)
  const anchors: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
    [-5.0, 11.4, -0.8, -1.6, 5.4, 0.15],
    [5.0, 11.4, -0.8, 1.6, 5.4, 0.15],
    [-4.6, 8.6, -1.9, 0.0, 6.2, 0.2],
    [4.6, 8.6, -1.9, 0.0, 4.6, 0.2],
    [0.0, 12.6, -2.3, -2.8, 1.15, 2.2],
    [0.0, 12.6, -2.3, 2.8, 1.15, 2.2],
  ];

  let ptr = 0;
  const maxFloats = out.length;
  for (let b = 0; b < boltCount; b++) {
    const a = anchors[b % anchors.length];
    const [sx, sy, sz, ex, ey, ez] = a;
    let prevX = sx;
    let prevY = sy;
    let prevZ = sz;

    for (let s = 1; s <= segsPerBolt; s++) {
      const frac = s / segsPerBolt;
      const env = Math.sin(frac * Math.PI) * (0.48 + amp * 0.72);
      const h1 = Math.sin((b * 17.3 + s * 9.1 + stepSeed * 13.7) * 1.91);
      const h2 = Math.cos((b * 23.7 + s * 11.3 + stepSeed * 7.9) * 2.13);
      const h3 = Math.sin((b * 31.1 + s * 5.7 + stepSeed * 19.3) * 1.47);
      const nx = sx + (ex - sx) * frac + h1 * env * 0.92;
      const ny = sy + (ey - sy) * frac + h2 * env * 0.68;
      const nz = sz + (ez - sz) * frac + h3 * env * 0.75;

      if (ptr + 5 < maxFloats) {
        out[ptr++] = prevX;
        out[ptr++] = prevY;
        out[ptr++] = prevZ;
        out[ptr++] = nx;
        out[ptr++] = ny;
        out[ptr++] = nz;
      }
      prevX = nx;
      prevY = ny;
      prevZ = nz;
    }
  }
}

export function computeIntroToRuin3DState(params: {
  songTimeSec: number;
  bass: number;
  playing: boolean;
  altarSurge?: number;
}): IntroToRuin3DState {
  const songT = Number.isFinite(params.songTimeSec) ? Math.max(0, params.songTimeSec) : 0;
  const bass = clamp(Number.isFinite(params.bass) ? params.bass : 0, 0, 1.5);
  const altarSurge = clamp(Number.isFinite(params.altarSurge) ? (params.altarSurge as number) : 0, 0, 1);
  const timeline = evaluateIntroToRuinState(songT * 1000, 1280);
  const act = resolveRuinAct(songT);

  const monochromeFactor = clamp(1 - timeline.satVal, 0, 1);
  const flashImpulse = clamp((timeline.brightVal - 1.0) / 0.3 + altarSurge * 0.55, 0, 1.25);
  const glitchPulse = clamp(timeline.glitchOffset / 25.6 + altarSurge * 0.22, 0, 1.1);
  const bossAwakening = clamp(timeline.bossCgAlpha + altarSurge * 0.16, 0, 1);
  const showChildOfMan = timeline.showBossText;

  const playFactor = params.playing ? 1 : 0.25;
  const baseSpin = act === 5 ? 1.55 : act === 3 ? 1.15 : act === 4 ? 0.32 : 0.65;
  const ringSpinSpeed = (baseSpin + bass * 0.85 + flashImpulse * 1.1 + altarSurge * 1.65) * playFactor;

  const actBeamBase = act === 5 ? 0.92 : act === 3 ? 0.68 : act === 4 ? 0.18 : 0.42;
  const beamIntensity = clamp(
    actBeamBase + bass * 0.38 + flashImpulse * 0.45 + bossAwakening * 0.28 + altarSurge * 0.42,
    0.08,
    1.65,
  );

  const emberSpeed = (act === 4 ? 0.35 : act === 5 ? 1.45 : 0.92 + altarSurge * 0.7) * (params.playing ? 1 : 0.35);

  return {
    timeline,
    act,
    monochromeFactor,
    flashImpulse,
    glitchPulse,
    bossAwakening,
    showChildOfMan,
    ringSpinSpeed,
    beamIntensity,
    emberSpeed,
    altarSurge,
  };
}

export function computeIntroToRuin3DCamera(params: {
  songTimeSec: number;
  timeSec: number;
  act: 1 | 2 | 3 | 4 | 5;
  bass: number;
  parallaxX: number;
  parallaxY: number;
  cameraMode: RuinCameraMode;
  dragOrbit: FreeDragOrbitOffset | null;
  flashImpulse: number;
  glitchPulse: number;
  showChildOfMan: boolean;
  altarSurge?: number;
}): IntroToRuin3DCameraPose {
  const t = Number.isFinite(params.songTimeSec) ? Math.max(0, params.songTimeSec) : 0;
  const animT = Number.isFinite(params.timeSec) ? params.timeSec : 0;
  const px = clamp(Number.isFinite(params.parallaxX) ? params.parallaxX : 0, -1, 1);
  const py = clamp(Number.isFinite(params.parallaxY) ? params.parallaxY : 0, -1, 1);
  const bass = clamp(Number.isFinite(params.bass) ? params.bass : 0, 0, 1.4);

  // Anchor target is the Monumental Boss Altar at (0, 4.6, -12)
  let posX = 0;
  let posY = 4.6;
  let posZ = 16.5;
  let lookAtX = 0;
  let lookAtY = 4.2;
  let lookAtZ = -11.5;
  let fov = 50;
  let rollRad = 0;
  let dampingLambda = 4.2;

  const mode = params.cameraMode;
  if (mode === 'wide') {
    posX = Math.sin(animT * 0.14) * 5.2;
    posY = 8.4 + Math.cos(animT * 0.19) * 0.5;
    posZ = 21.5;
    lookAtY = 4.4;
    lookAtZ = -11.2;
    fov = 56;
  } else if (mode === 'low') {
    posX = Math.sin(animT * 0.22) * 3.4;
    posY = 1.65;
    posZ = 10.2 + Math.cos(animT * 0.17) * 1.4;
    lookAtY = 5.6;
    lookAtZ = -12.0;
    fov = 54;
    rollRad = Math.sin(animT * 0.35) * 0.025;
  } else if (mode === 'orbit') {
    const angle = animT * 0.26;
    const rad = 18.5;
    posX = Math.sin(angle) * rad;
    posY = 6.2 + Math.sin(animT * 0.38) * 1.4;
    posZ = -11.5 + Math.cos(angle) * rad;
    lookAtY = 4.8;
    lookAtZ = -12.0;
    fov = 52;
  } else if (mode === 'close') {
    posX = Math.sin(animT * 0.32) * 2.1;
    posY = 4.9 + Math.cos(animT * 0.28) * 0.35;
    posZ = -0.8;
    lookAtY = 5.1;
    lookAtZ = -12.2;
    fov = 44;
  } else {
    // 'auto' — choreographed 5-Act tour through the 3D Ruin Sanctuary Map
    if (params.showChildOfMan) {
      // Dramatic dead-center surge during 45.94s..46.63s "BE AFRAID. / CHILD OF MAN."
      posX = 0;
      posY = 4.8;
      posZ = 3.2;
      lookAtY = 5.2;
      lookAtZ = -12.0;
      fov = 46;
      dampingLambda = 8.5;
    } else if (params.act === 1) {
      // Act I (0..24.69s): Grand reverent approach down the obsidian-gold causeway
      const p = clamp(t / 24.69, 0, 1);
      posX = Math.sin(animT * 0.18) * 2.4;
      posY = 5.8 - p * 1.6;
      posZ = 22.0 - p * 8.5;
      lookAtY = 4.6 + p * 0.5;
      lookAtZ = -12.0;
      fov = 53 - p * 3;
    } else if (params.act === 2) {
      // Act II (24.69..45.94s): Low hero glide weaving past the shattered fluted colonnade
      const p = clamp((t - 24.69) / 21.25, 0, 1);
      posX = Math.sin(p * Math.PI * 1.5 + 0.35) * 6.8;
      posY = 2.35 + Math.sin(p * Math.PI) * 1.1;
      posZ = 14.5 - p * 9.0;
      lookAtY = 5.0;
      lookAtZ = -12.0;
      fov = 52;
      rollRad = -posX * 0.0055;
    } else if (params.act === 3) {
      // Act III (45.94..87.77s): Sweeping high-energy 175 BPM orbit around the altar & floating shards
      const angle = (t - 45.94) * 0.16;
      const rad = 16.5 + Math.sin(animT * 0.45) * 2.0;
      posX = Math.sin(angle) * rad;
      posY = 4.6 + Math.cos(angle * 1.4) * 2.1;
      posZ = -10.0 + Math.cos(angle) * rad;
      lookAtY = 5.1;
      lookAtZ = -12.0;
      fov = 52 + bass * 2.4;
      rollRad = Math.sin(angle) * 0.032;
    } else if (params.act === 4) {
      // Act IV (87.77..117.94s): Hollow Monochrome — eerie slow elevated sanctuary survey
      const p = clamp((t - 87.77) / 30.17, 0, 1);
      const drift = -0.55 + p * 1.1;
      posX = Math.sin(drift) * 13.5;
      posY = 10.6 - p * 2.4;
      posZ = 9.5 - p * 4.5;
      lookAtY = 4.0;
      lookAtZ = -11.5;
      fov = 48;
      dampingLambda = 2.8;
    } else {
      // Act V (117.94..173s): Boss Awakening — heroic rising crane + wide altar majesty
      const p = clamp((t - 117.94) / 55.0, 0, 1);
      const sweep = Math.sin(animT * 0.22) * 8.4;
      posX = sweep;
      posY = 3.2 + Math.sin(p * Math.PI) * 3.8;
      posZ = 7.8 - Math.cos(animT * 0.16) * 4.2;
      lookAtY = 5.35;
      lookAtZ = -12.2;
      fov = 50 + bass * 2.6 + params.flashImpulse * 2.2;
      rollRad = -sweep * 0.0038;
    }
  }

  // Apply gentle mouse/gyro parallax & interactive drag-orbit around the altar pivot
  posX += px * 1.45;
  posY += py * 0.85;
  lookAtX += px * 0.55;
  lookAtY += py * 0.35;

  if (params.dragOrbit && params.dragOrbit.active) {
    const pivotX = lookAtX;
    const pivotY = lookAtY;
    const pivotZ = lookAtZ;
    let dx = posX - pivotX;
    let dy = posY - pivotY;
    let dz = posZ - pivotZ;
    const baseDist = Math.max(5.5, Math.hypot(dx, dy, dz));
    const targetDist = clamp(baseDist + params.dragOrbit.distOffset * 1.35, 6.2, 34.0);
    const baseYaw = Math.atan2(dx, dz);
    const basePitch = Math.asin(clamp(dy / baseDist, -0.85, 0.85));
    const nextYaw = baseYaw + params.dragOrbit.yawOffsetRad;
    const nextPitch = clamp(basePitch + params.dragOrbit.pitchOffsetRad, -0.22, 0.88);
    dx = Math.sin(nextYaw) * Math.cos(nextPitch) * targetDist;
    dy = Math.sin(nextPitch) * targetDist;
    dz = Math.cos(nextYaw) * Math.cos(nextPitch) * targetDist;
    posX = pivotX + dx;
    posY = Math.max(1.25, pivotY + dy);
    posZ = pivotZ + dz;
    dampingLambda = 7.5;
  }

  // Subtle camera punch on beat-snapped glitch triggers & interactive Boss Altar surge
  const surge = clamp(Number.isFinite(params.altarSurge) ? (params.altarSurge as number) : 0, 0, 1);
  const glitchJolt = params.glitchPulse * 0.28 + surge * 0.14;
  posX += Math.sin(animT * 43.0) * glitchJolt;
  rollRad += Math.cos(animT * 37.0) * (params.glitchPulse * 0.018 + surge * 0.009);
  fov -= surge * 3.0;

  return {
    posX,
    posY: Math.max(1.2, posY),
    posZ,
    lookAtX,
    lookAtY,
    lookAtZ,
    fov: clamp(fov, 38, 68),
    rollRad: clamp(rollRad, -0.14, 0.14),
    dampingLambda,
  };
}
