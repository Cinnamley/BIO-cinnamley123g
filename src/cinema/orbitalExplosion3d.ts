import * as THREE from 'three';
import {
  createPlanetoidSurfaceTexture,
  createSculptedAsteroidGeometry,
  createSculptedStarshipRig,
} from './starshipBuilder';
import { createEloxsphereGround3DScene } from './eloxsphereGround3d';
import { createMemoryFlashbackShards3D } from './memoryFlashbackShards3d';
import { createSpatialLyrics3D } from './spatialLyrics3d';

import {
  computeMemoryTimeDilation,
  computeOrbitalExplosionState,
  resolveSupernovaCutId,
  type MemoryTimeDilationState,
  type OrbitalExplosionInput,
  type OrbitalExplosionState,
} from './orbitalExplosionMath';
import {
  computeCockpitPovCamera,
  type FreeDragOrbitOffset,
} from './orbitalCinemaCraft';

export {
  computeMemoryTimeDilation,
  computeOrbitalExplosionState,
  resolveSupernovaCutId,
  type MemoryTimeDilationState,
  type OrbitalExplosionInput,
  type OrbitalExplosionState,
};

export interface SpaceshipFlightPose {
  posX: number;
  posY: number;
  posZ: number;
  yawRad: number;
  pitchRad: number;
  rollRad: number;
  /** Blistering high-velocity forward orbital escape speed (drives rushing minor planets, asteroids & slipstream streaks) */
  flightSpeed: number;
}

export type OrbitalCameraMode = 'auto' | 'wide' | 'close' | 'low' | 'orbit' | 'cockpit';

export interface OrbitalCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
  fov: number;
  dampingLambda: number;
  /** Subtle dynamic Steadicam horizon roll (radians, kept <= ±0.04 on exterior shots) */
  rollRad: number;
  /** Discrete film cut id (1..8) */
  cutId: number;
  /** Editorial sub-shot id (changes cleanly inside long climax cuts for multi-angle cinema edits) */
  subShotId: number;
  /** True when the live camera is seated inside ASTRA-0's pilot cockpit canopy */
  isCockpitPov: boolean;
}

export interface OrbitalExplosion3DHandle {
  group: THREE.Group;
  update: (dt: number, input: OrbitalExplosionInput) => OrbitalExplosionState;
  dispose: () => void;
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
 * Pure choreographed HYPERSPEED ESCAPE 3D flight trajectory for "ASTRA-0".
 * CRITICAL ORIENTATION: Starship nose (`local -Z`) points STRICTLY AWAY FROM THE SUPERNOVA (`yawRad ≈ Math.PI` -> flying toward `+Z`)
 * while flying SLEEK & LEVEL (capped subtle aerodynamic turn banking `<= ±0.12 rad` on normal cruise,
 * never awkwardly tilted/crooked!), with twin Mach-diamond ion plumes & wingtip contrails firing aft into `-Z`.
 */
export function computeSpaceshipFlightPose(params: {
  songTimeSec: number;
  timeSec: number;
  explosionIntensity: number;
}): SpaceshipFlightPose {
  const t = Math.max(0, Number.isFinite(params.songTimeSec) ? params.songTimeSec : 0);
  const timeSec = Number.isFinite(params.timeSec) ? params.timeSec : t;
  const ex = clamp(Number.isFinite(params.explosionIntensity) ? params.explosionIntensity : 0.35, 0, 1);

  let posX = 0.0;
  let posY = 0.9;
  let posZ = 2.0;
  let yawRad = Math.PI;
  let pitchRad = 0.015;
  let rollRad = 0.0;
  let flightSpeed = 105.0;

  if (t >= 148.0) {
    // Cut 8 — Ground-level scene owns the viewport (orbital pose kept clean & monotonic)
    const u = smoothstep(148.0, 192.0, t);
    posX = lerp(-1.2, 2.2, u);
    posY = lerp(1.4, -2.5, u);
    posZ = lerp(0.5, -6.8, u);
    yawRad = Math.PI - 0.18;
    pitchRad = -0.56;
    rollRad = -0.14;
    flightSpeed = lerp(55.0, 18.0, u);
  } else if (t >= 122.0) {
    // Cut 7 — DAMAGED STARSHIP PLUNGING NOSE-DOWN INTO ELOXSPHERE! Controlled distressed list (not flopped sideways)
    const u = smoothstep(122.0, 148.0, t);
    const listSway = Math.sin(t * 0.92);
    posX = lerp(-1.5, -0.3, u) + listSway * 0.45;
    posY = lerp(2.2, 1.25, u) + Math.cos(t * 0.72) * 0.18;
    posZ = lerp(2.2, 3.4, u);
    yawRad = Math.PI - 0.22 + listSway * 0.08;
    pitchRad = -0.58 + Math.sin(t * 1.05) * 0.04;
    rollRad = -0.18 + Math.cos(t * 0.88) * 0.06;
    flightSpeed = 115.0 + u * 25.0;
  } else if (t >= 96.08) {
    // Cut 6 — Cataclysmic Shockwave Climax Hyperspeed Escape & Port Engine Breach (level & fast!)
    const u = clamp((t - 96.08) / 25.92, 0, 1);
    const hitImpact = smoothstep(112.0, 120.0, t);
    const weave = Math.sin(u * Math.PI * 3.0);
    const weaveVel = Math.cos(u * Math.PI * 3.0);
    posX = -0.25 + weave * 1.85;
    posY = 1.05 + Math.cos(u * Math.PI * 2.4) * 0.52 - hitImpact * 0.28;
    posZ = lerp(1.6, 3.8, u) - hitImpact * 0.45;
    yawRad = Math.PI - weaveVel * 0.11;
    pitchRad = 0.02 - hitImpact * 0.22;
    rollRad = clamp(-weaveVel * 0.10 - hitImpact * 0.10, -0.20, 0.14);
    flightSpeed = 152.0 + ex * 22.0;
  } else if (t >= 73.72) {
    // Cut 5 — Low Ventral Belly Hyperspeed Slalom Past Giant Minor Planets
    const u = smoothstep(73.72, 96.08, t);
    const weave = Math.sin(u * Math.PI * 2.4);
    const weaveVel = Math.cos(u * Math.PI * 2.4);
    posX = lerp(1.1, -1.3, u) + weave * 1.25;
    posY = lerp(0.90, 1.55, u) + Math.sin(u * Math.PI) * 0.36;
    posZ = lerp(1.8, 3.5, u);
    yawRad = Math.PI - weaveVel * 0.10;
    pitchRad = 0.05 * Math.sin(u * Math.PI) + 0.02;
    rollRad = clamp(-weaveVel * 0.095, -0.11, 0.11);
    flightSpeed = lerp(96.0, 148.0, u);
  } else if (t >= 52.26) {
    // Cut 4 — Temporal Suspension ("The Stellar Sky"): ASTRA-0 smoothly decelerates into
    // bullet-time freeze in the heart of the blooming 3D memory constellation, then re-accelerates out!
    const dilation = computeMemoryTimeDilation(t);
    const enterU = smoothstep(52.26, 54.8, t) * 0.44;
    const holdU = clamp((t - 54.8) / 15.8, 0, 1) * 0.12;
    const exitU = smoothstep(70.6, 73.72, t) * 0.44;
    const u = clamp(enterU + holdU + exitU, 0, 1);
    const sCurve = Math.sin(u * Math.PI * 2.0);
    const sVel = Math.cos(u * Math.PI * 2.0);
    posX = lerp(-2.5, 1.4, u) + sCurve * 1.35;
    posY = lerp(1.75, 2.25, u) + Math.cos(u * Math.PI * 2.0) * 0.30;
    posZ = lerp(1.0, 3.8, u);
    yawRad = Math.PI - sVel * 0.11 * (1 - dilation.memoryFreezeFactor * 0.65);
    pitchRad = 0.015 + Math.cos(u * Math.PI) * 0.025;
    rollRad = clamp(-sVel * 0.09 * (1 - dilation.memoryFreezeFactor * 0.55), -0.11, 0.11);
    // Hyperspeed drops from 58 -> 2.4 during peak memory freeze (~24x slower!)
    flightSpeed = lerp(58.0, 2.4, dilation.memoryFreezeFactor);
  } else if (t >= 38.30) {
    // Cut 3 — Broadside Mach-25 Side-Tracking Escape Dolly (sleek & level horizontal streak!)
    const u = smoothstep(38.30, 52.26, t);
    const dodge = Math.sin(u * Math.PI * 2.0);
    const dodgeVel = Math.cos(u * Math.PI * 2.0);
    posX = lerp(-1.4, 1.1, u) + dodge * 0.65;
    posY = lerp(0.95, 1.38, u) + dodge * 0.32;
    posZ = lerp(1.5, 3.2, u);
    yawRad = Math.PI - dodgeVel * 0.09;
    pitchRad = 0.01 + dodge * 0.04;
    rollRad = clamp(-dodgeVel * 0.085, -0.10, 0.10);
    flightSpeed = 138.0 + ex * 18.0;
  } else if (t >= 27.46) {
    // Cut 2 — Over-the-Bow Violent Supernova Detonation Escape Chase (balanced & razor-sharp!)
    const u = smoothstep(27.46, 38.30, t);
    const bank = Math.sin(u * Math.PI * 1.6);
    const bankVel = Math.cos(u * Math.PI * 1.6);
    posX = lerp(-1.3, 1.1, u) + bank * 0.85;
    posY = lerp(0.80, 1.24, u) + Math.sin(u * Math.PI) * 0.32;
    posZ = lerp(1.6, 3.3, u);
    yawRad = Math.PI - bankVel * 0.10;
    pitchRad = -0.02 + u * 0.05;
    rollRad = clamp(-bankVel * 0.10, -0.11, 0.11);
    flightSpeed = 142.0 + ex * 22.0;
  } else {
    // Cut 1 — Front-3/4 Hyperspeed Escape Establishing Shot
    const u = smoothstep(0, 27.46, t);
    const weave = Math.sin(u * Math.PI * 2.2);
    const weaveVel = Math.cos(u * Math.PI * 2.2);
    posX = lerp(-1.8, -0.2, u) + weave * 1.05;
    posY = lerp(0.75, 1.12, u) + Math.cos(u * Math.PI * 2.0) * 0.24;
    posZ = lerp(1.8, 3.5, u);
    yawRad = Math.PI - weaveVel * 0.09;
    pitchRad = 0.015;
    rollRad = clamp(-weaveVel * 0.08, -0.10, 0.10);
    flightSpeed = lerp(92.0, 128.0, u);
  }

  // Subtle aerodynamic micro-float (freezes into calm zero-G poise during memory time-dilation!)
  const microDamp = 1.0 - computeMemoryTimeDilation(t).memoryFreezeFactor * 0.90;
  posY += Math.sin(timeSec * 0.90) * 0.065 * microDamp;
  rollRad += Math.sin(timeSec * 0.68) * 0.018 * microDamp;
  pitchRad += Math.cos(timeSec * 0.54) * 0.016 * microDamp;

  return { posX, posY, posZ, yawRad, pitchRad, rollRad, flightSpeed };
}

/**
 * Pure multi-angle, polar-arc cinematic camera director for Ep.Custom 2 ("Ethereal Winter").
 * Sweeps smoothly across ALL sides of ASTRA-0 (port, starboard, nose-on, broadside profile,
 * high dorsal zenith, low ventral belly, 3 dynamic Cut-6 climax editorial sub-shots, Cut-7
 * helical atmospheric plunge orbit, Cut-8 ELOXSPHERE ground valley panorama) AND responds
 * live to user `cameraMode` overrides (`auto`, `wide`, `close`, `low`, `orbit`).
 */
export function computeOrbitalExplosionCamera(params: {
  songTimeSec: number;
  timeSec: number;
  parallaxX: number;
  parallaxY: number;
  explosionIntensity: number;
  cameraMode?: OrbitalCameraMode;
  dragOrbit?: FreeDragOrbitOffset | null;
  reentryIntensity?: number;
  damageIntensity?: number;
}): OrbitalCameraPose {
  const t = Math.max(0, Number.isFinite(params.songTimeSec) ? params.songTimeSec : 0);
  const timeSec = Number.isFinite(params.timeSec) ? params.timeSec : t;
  const px = clamp(Number.isFinite(params.parallaxX) ? params.parallaxX : 0, -1, 1);
  const py = clamp(Number.isFinite(params.parallaxY) ? params.parallaxY : 0, -1, 1);
  const ex = clamp(Number.isFinite(params.explosionIntensity) ? params.explosionIntensity : 0.35, 0, 1);
  const mode: OrbitalCameraMode = params.cameraMode ?? 'auto';
  const dragYaw = params.dragOrbit && Number.isFinite(params.dragOrbit.yawOffsetRad) ? params.dragOrbit.yawOffsetRad : 0;
  const dragPitch = params.dragOrbit && Number.isFinite(params.dragOrbit.pitchOffsetRad) ? params.dragOrbit.pitchOffsetRad : 0;
  const dragDist = params.dragOrbit && Number.isFinite(params.dragOrbit.distOffset) ? params.dragOrbit.distOffset : 0;
  const dragActive = Boolean(params.dragOrbit?.active);

  const ship = computeSpaceshipFlightPose({ songTimeSec: t, timeSec, explosionIntensity: ex });
  const cutId = resolveSupernovaCutId(t);

  // CUT 8 (148..193s) — Wide 3D GROUND-LEVEL ELOXSPHERE PERSPECTIVE LOOKING UP AT THE FALLING STARSHIP!
  if (cutId === 8) {
    const meteorU = smoothstep(148.0, 174.0, t);
    const codaU = smoothstep(174.0, 193.0, t);
    const breathe = Math.sin((t - 148.0) * 0.24);
    const orbitSwing = mode === 'orbit' ? Math.sin(timeSec * 0.32) * 5.2 : 0;
    const modeHeight = mode === 'low' ? -0.75 : mode === 'wide' ? 1.15 : mode === 'close' ? 0.15 : 0;
    const modeDist = mode === 'wide' ? 3.2 : mode === 'close' ? -2.4 : mode === 'cockpit' ? -3.0 : 0;
    const modeFov = mode === 'wide' ? 4.5 : mode === 'close' ? -4.0 : mode === 'cockpit' ? -5.0 : 0;

    const posX = lerp(-2.8, 3.2, meteorU) + breathe * 0.55 + orbitSwing + px * 0.95 - dragYaw * 2.4;
    const posY = clamp(2.45 + modeHeight + Math.cos((t - 148.0) * 0.18) * 0.12 - py * 0.35 + dragPitch * 1.4, 1.35, 5.2);
    const posZ = clamp(lerp(19.6, 15.8, meteorU) + modeDist + dragDist * 0.85, 11.5, 25.0);
    const lookAtX = lerp(-14.0, 14.5, meteorU) + codaU * 2.5 + px * 2.4 - dragYaw * 16.5;
    const lookAtY = clamp(lerp(24.0, 10.6, meteorU) + codaU * 6.8 - py * 1.8 - dragPitch * 12.0, 3.5, 38.0);
    const lookAtZ = -44.0;
    const fov = clamp(lerp(64, 58, meteorU) + codaU * 3.5 + modeFov, 52, 70);
    return {
      posX,
      posY,
      posZ,
      lookAtX,
      lookAtY,
      lookAtZ,
      fov,
      dampingLambda: dragActive ? 6.4 : 2.2,
      rollRad: 0,
      cutId,
      subShotId: 80,
      isCockpitPov: false,
    };
  }

  // FILMIC COCKPIT POV — active on user `cam: cockpit` OR dramatic Cut 7B final re-entry plunge beat (139.0..146.5s)!
  const isAutoCut7Cockpit = mode === 'auto' && cutId === 7 && t >= 139.0 && t < 146.5;
  if (mode === 'cockpit' || isAutoCut7Cockpit) {
    const reentry =
      params.reentryIntensity !== undefined
        ? params.reentryIntensity
        : t >= 122.0
          ? smoothstep(122.0, 128.5, t)
          : 0;
    const damage =
      params.damageIntensity !== undefined
        ? params.damageIntensity
        : t >= 112.0
          ? smoothstep(112.0, 123.0, t) * 0.96
          : 0;
    const cockpit = computeCockpitPovCamera({
      ship,
      timeSec,
      parallaxX: px,
      parallaxY: py,
      dragYawRad: dragYaw,
      dragPitchRad: dragPitch,
      reentryIntensity: reentry,
      damageIntensity: damage,
    });
    return {
      posX: cockpit.posX,
      posY: cockpit.posY,
      posZ: cockpit.posZ,
      lookAtX: cockpit.lookAtX,
      lookAtY: cockpit.lookAtY,
      lookAtZ: cockpit.lookAtZ,
      fov: cockpit.fov,
      dampingLambda: 24.0,
      rollRad: cockpit.rollRad,
      cutId,
      subShotId: isAutoCut7Cockpit ? 71 : cutId * 10 + 9,
      isCockpitPov: true,
    };
  }

  // Helper: place camera on a true 3D polar orbital arc around the starship (azimuth=0 -> dead front +Z,
  // +PI/2 -> starboard broadside +X, -PI/2 -> port broadside -X) so arcs NEVER clip through the hull!
  let az = 0.45;
  let radius = 12.6;
  let elevY = 1.6;
  let lookAtX = -1.2;
  let lookAtY = 1.8;
  let lookAtZ = -18.0;
  let fov = 61;
  let rollRad = 0;
  let subShotId = cutId * 10;
  let dampingLambda = 2.8;

  if (mode !== 'auto') {
    // Live user-selected interactive camera presets on Ep.Custom 2!
    if (mode === 'orbit') {
      // Continuous majestic 360° hero orbit smoothly circling ALL sides of ASTRA-0!
      az = timeSec * 0.36;
      radius = 12.8 + Math.sin(timeSec * 0.22) * 1.1;
      elevY = 1.55 + Math.sin(timeSec * 0.26) * 2.9;
      lookAtX = ship.posX * 0.72;
      lookAtY = ship.posY + 0.15;
      lookAtZ = ship.posZ - 1.8;
      fov = 62;
      rollRad = Math.sin(timeSec * 0.26) * 0.022;
      dampingLambda = 3.2;
    } else if (mode === 'wide') {
      az = Math.sin(timeSec * 0.15) * 1.18;
      radius = 16.0;
      elevY = 2.4 + Math.cos(timeSec * 0.18) * 1.6;
      lookAtX = lerp(ship.posX, -1.6, 0.45);
      lookAtY = ship.posY + 0.75;
      lookAtZ = -16.0;
      fov = 65;
      rollRad = Math.cos(timeSec * 0.15) * 0.018;
      dampingLambda = 2.4;
    } else if (mode === 'close') {
      az = Math.sin(timeSec * 0.24) * 1.28;
      radius = 9.6;
      elevY = 0.85 + Math.cos(timeSec * 0.22) * 1.15;
      lookAtX = ship.posX * 0.85;
      lookAtY = ship.posY + 0.15;
      lookAtZ = ship.posZ - 3.6;
      fov = 58;
      rollRad = Math.cos(timeSec * 0.24) * 0.028;
      dampingLambda = 3.6;
    } else {
      // 'low' — Heroic under-wing ventral sweep looking UP across ASTRA-0!
      az = Math.sin(timeSec * 0.20) * 1.22;
      radius = 11.8;
      elevY = -3.15 + Math.sin(timeSec * 0.26) * 0.75;
      lookAtX = ship.posX * 0.65;
      lookAtY = ship.posY + 1.15;
      lookAtZ = -14.0;
      fov = 63;
      rollRad = -Math.cos(timeSec * 0.20) * 0.026;
      dampingLambda = 2.9;
    }
  } else if (cutId === 7) {
    // CUT 7 (122..148s) — 135° HELICAL ORBITAL PLUNGE SPIRAL TOWARD ELOXSPHERE!
    const u = smoothstep(122.0, 148.0, t);
    az = lerp(-1.08, 1.24, u);
    radius = lerp(12.8, 11.8, u) + Math.sin(u * Math.PI) * 0.9;
    elevY = lerp(3.4, 0.75, u) + Math.sin(u * Math.PI * 2.0) * 0.45;
    lookAtX = ship.posX + lerp(1.0, -0.6, u);
    lookAtY = ship.posY - 1.35 - u * 0.45;
    lookAtZ = ship.posZ - 2.4;
    fov = 61 + u * 3.5;
    rollRad = Math.sin(u * Math.PI) * -0.028;
    subShotId = 70;
  } else if (cutId === 6) {
    // CUT 6 (96.08..122s) — 3 DISTINCT MULTI-ANGLE CINEMA EDITORIAL SUB-SHOTS FOR THE CLIMAX!
    if (t < 104.8) {
      // 6A (96.08..104.8s): High Port-Flank Sweeping Hero Arc as Shockwave II erupts!
      const u = smoothstep(96.08, 104.8, t);
      az = lerp(-1.18, -0.52, u);
      radius = lerp(13.2, 14.2, u) + ex * 0.6;
      elevY = lerp(3.1, 0.9, u);
      lookAtX = ship.posX * 0.55 + lerp(0.85, 0.15, u);
      lookAtY = ship.posY + 0.55;
      lookAtZ = -13.5;
      fov = 63 + ex * 3.0;
      rollRad = -0.030 * (1 - u * 0.4);
      subShotId = 61;
    } else if (t < 113.5) {
      // 6B (104.8..113.5s): Reverse Starboard Broadside Low-to-High Mach-30 Whip Dolly!
      const u = smoothstep(104.8, 113.5, t);
      az = lerp(1.46, 0.86, u);
      radius = lerp(12.2, 13.4, u);
      elevY = lerp(-1.7, 1.35, u);
      lookAtX = ship.posX - 1.2;
      lookAtY = ship.posY + 0.45;
      lookAtZ = -14.0;
      fov = 62 + ex * 2.5;
      rollRad = 0.032 * Math.sin(u * Math.PI);
      subShotId = 62;
    } else {
      // 6C (113.5..122.0s): Dramatic Port-Ventral Impact Tracking as Port Engine catches fire!
      const u = smoothstep(113.5, 122.0, t);
      az = lerp(-0.88, -0.22, u);
      radius = lerp(11.8, 13.2, u);
      elevY = lerp(-2.1, 1.15, u);
      lookAtX = lerp(ship.posX - 0.4, -1.2, u);
      lookAtY = ship.posY + 0.85;
      lookAtZ = -18.0;
      fov = 64 + ex * 2.5;
      rollRad = -0.032 * (0.6 + 0.4 * Math.sin(u * Math.PI));
      subShotId = 63;
    }
    dampingLambda = 3.2;
  } else if (cutId === 5) {
    // CUT 5 (73.72..96.08s) — Wide Low Ventral Under-Wing Sweep from FAR PORT -> UNDER BELLY -> FAR STARBOARD!
    const u = smoothstep(73.72, 96.08, t);
    az = lerp(-1.26, 1.16, u);
    radius = lerp(11.8, 13.0, u) + Math.sin(u * Math.PI) * 0.8;
    elevY = lerp(-3.15, -1.15, u) - Math.sin(u * Math.PI) * 0.55;
    lookAtX = lerp(ship.posX + 0.4, -1.4, u);
    lookAtY = ship.posY + 1.25;
    lookAtZ = lerp(ship.posZ - 7.5, -19.0, u);
    fov = lerp(60, 64, u);
    rollRad = Math.sin(u * Math.PI) * 0.024;
    subShotId = 50;
  } else if (cutId === 4) {
    // CUT 4 (52.26..73.72s) — Bullet-Time 145° Dorsal Zenith Crane Orbit around the time-frozen ASTRA-0 ("The Stellar Sky")
    const u = smoothstep(52.26, 73.72, t);
    az = lerp(1.18, -1.32, u);
    radius = lerp(10.8, 11.6, u);
    elevY = lerp(8.35, 7.25, u) + Math.sin(u * Math.PI) * 0.55;
    lookAtX = ship.posX * 0.84;
    lookAtY = ship.posY - 0.12;
    lookAtZ = ship.posZ - 3.6;
    fov = 60 + Math.sin(u * Math.PI) * 2.0;
    rollRad = 0;
    subShotId = 40;
  } else if (cutId === 3) {
    // CUT 3 (38.30..52.26s) — True Starboard 88° Broadside Profile Sweeping Into Hero 3/4 Chase!
    const u = smoothstep(38.30, 52.26, t);
    az = lerp(1.52, 0.76, u);
    radius = lerp(12.6, 12.0, u);
    elevY = lerp(1.45, 0.25, u) + Math.sin(u * Math.PI) * 0.65;
    lookAtX = ship.posX - lerp(1.8, 1.0, u);
    lookAtY = ship.posY + 0.55;
    lookAtZ = lerp(-7.5, -15.5, u);
    fov = 62;
    rollRad = 0.022 * Math.sin(u * Math.PI);
    subShotId = 30;
  } else if (cutId === 2) {
    // CUT 2 (27.46..38.30s) — Dramatic Port-Side Low-to-Mid Supernova Ignition Sweep (opposite side of Cut 1!)
    const u = smoothstep(27.46, 38.30, t);
    az = lerp(-1.10, -0.32, u);
    radius = lerp(11.4, 12.6, u);
    elevY = lerp(0.55, 2.05, u) + Math.sin(u * Math.PI) * 0.45;
    lookAtX = lerp(ship.posX + 0.5, -1.4, u);
    lookAtY = 2.05;
    lookAtZ = -21.0;
    fov = 60 + u * 4.0;
    rollRad = -0.026 * Math.sin(u * Math.PI);
    subShotId = 20;
  } else {
    // CUT 1 (00:00..27.46s) — Majestic 112° IMAX Crane Arc from PORT-LOW -> ACROSS NOSE -> STARBOARD-HIGH!
    const u = smoothstep(0, 27.46, t);
    az = lerp(-1.02, 0.94, u);
    radius = lerp(12.0, 13.4, u);
    elevY = lerp(-1.35, 2.45, u);
    lookAtX = lerp(ship.posX * 0.65, -1.5, u);
    lookAtY = lerp(ship.posY + 0.45, 2.05, u);
    lookAtZ = lerp(-12.0, -20.0, u);
    fov = lerp(59, 63, u);
    rollRad = Math.sin(u * Math.PI) * 0.018;
    subShotId = 10;
  }

  // Apply interactive 360° Free-Drag Orbit smoothly around ASTRA-0 (zero hull clipping!)
  const finalAz = az + dragYaw;
  const finalRadius = clamp(radius + dragDist, 7.6, 22.0);
  const finalElevY = clamp(elevY + dragPitch * 6.6, -7.8, 10.5);
  // While user actively orbits around the back/sides of ASTRA-0, gently center lookAt toward the hero ship!
  const dragBlend = clamp((Math.abs(dragYaw) + Math.abs(dragPitch) * 1.2) / 0.85, 0, 1);
  const blendedLookX = lerp(lookAtX, ship.posX, dragBlend * 0.88);
  const blendedLookY = lerp(lookAtY, ship.posY + 0.15, dragBlend * 0.85);
  const blendedLookZ = lerp(lookAtZ, ship.posZ - 0.8, dragBlend * 0.92);

  // Convert polar orbital arc around ASTRA-0 to 3D world position + organic Steadicam breathing & cursor parallax
  const posX = ship.posX + Math.sin(finalAz) * finalRadius + Math.sin(timeSec * 0.28) * 0.14 + px * 1.15;
  const posY = ship.posY + finalElevY + Math.cos(timeSec * 0.24) * 0.10 - py * 0.62;
  const posZ = ship.posZ + Math.cos(finalAz) * finalRadius;

  return {
    posX,
    posY,
    posZ,
    lookAtX: blendedLookX + px * 0.48,
    lookAtY: blendedLookY - py * 0.28,
    lookAtZ: blendedLookZ,
    fov,
    dampingLambda: dragActive ? Math.max(dampingLambda, 7.2) : dampingLambda,
    rollRad: dragActive ? rollRad * (1 - dragBlend * 0.7) : rollRad,
    cutId,
    subShotId,
    isCockpitPov: false,
  };
}

// =============================================================================
// ELOXSPHERE PROCEDURAL SURFACE TEXTURE
// =============================================================================

function createEloxsphereSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#10264c');
  bg.addColorStop(0.28, '#17386c');
  bg.addColorStop(0.54, '#245290');
  bg.addColorStop(0.78, '#143260');
  bg.addColorStop(1, '#0c1b3b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = 'rgba(204, 232, 255, 0.48)';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 234, 512, 22);

  for (let i = 0; i < 64; i++) {
    const h1 = Math.sin(i * 41.2 + 0.9) * 43758.5453;
    const h2 = Math.sin(i * 73.1 + 3.4) * 28461.1234;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const y = 26 + r1 * 204;
    const x = r2 * 512;
    const len = 76 + r1 * 185;
    const thick = 3 + r2 * 10;

    const grad = ctx.createLinearGradient(x - len * 0.5, y, x + len * 0.5, y);
    grad.addColorStop(0, 'rgba(186, 228, 255, 0)');
    grad.addColorStop(0.5, `rgba(218, 240, 255, ${0.14 + r1 * 0.24})`);
    grad.addColorStop(1, 'rgba(186, 228, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, len * 0.5, thick, (r2 - 0.5) * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// =============================================================================
// CUSTOM GLSL 1.0 FAST VIOLENT SUPERNOVA & ELOXSPHERE SHADERS (ZERO WHITEOUT!)
// =============================================================================

const GLSL_NOISE_CHUNK = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise2(p);
      p = rot * p * 2.04 + vec2(13.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;

const COSMIC_SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const COSMIC_SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uEmber;
  uniform vec3 uSupernovaDir;
  varying vec3 vWorldDir;
  ${GLSL_NOISE_CHUNK}

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 col = mix(vec3(0.008, 0.012, 0.032), vec3(0.020, 0.028, 0.068), smoothstep(-0.6, 0.8, dir.y));

    vec2 galUv = vec2(atan(dir.x, -dir.z) * 1.45, dir.y * 3.1 + dir.x * 0.45);
    float band = exp(-pow(dir.y * 2.1 + dir.x * 0.42 - 0.14, 2.0) * 2.4);
    float dustA = fbm4(galUv * 2.0 + vec2(uTime * 0.014, 0.0));
    float dustB = fbm4(galUv * 4.2 - vec2(0.0, uTime * 0.010));
    float filaments = smoothstep(0.32, 0.84, dustA * 0.68 + dustB * 0.32);

    vec3 nebCool = vec3(0.055, 0.125, 0.29);
    vec3 nebViolet = vec3(0.20, 0.09, 0.30);
    vec3 nebWarm = vec3(0.38, 0.14, 0.18);
    vec3 nebCol = mix(nebCool, nebViolet, dustB);
    nebCol = mix(nebCol, nebWarm, uEmber * 0.45 * smoothstep(0.45, 0.9, dustA));
    col += nebCol * band * filaments * (0.50 + uIntensity * 0.28);

    float snAlign = max(dot(dir, normalize(uSupernovaDir)), 0.0);
    vec3 glowCol = mix(vec3(0.10, 0.28, 0.64), vec3(0.64, 0.22, 0.30), uEmber * 0.68);
    col += glowCol * pow(snAlign, 6.0) * (0.22 + uIntensity * 0.40);

    vec2 starGrid = floor(vec2(atan(dir.x, -dir.z) * 52.0, asin(clamp(dir.y, -1.0, 1.0)) * 96.0));
    float starRnd = hash21(starGrid);
    if (starRnd > 0.985) {
      float twinkle = 0.62 + 0.38 * sin(uTime * 3.2 + starRnd * 80.0);
      vec3 sCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.86, 0.72), fract(starRnd * 47.0));
      col += sCol * twinkle * smoothstep(0.985, 1.0, starRnd) * 0.78;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Fast, violently boiling supernova stellar core
const SUPERNOVA_CORE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  varying vec3 vPosObj;
  ${GLSL_NOISE_CHUNK}

  void main() {
    vPosObj = position;
    float pulse = fbm4(position.xy * 4.2 + vec2(uTime * 4.2, -uTime * 3.6));
    float spikes = sin(position.x * 9.0 + uTime * 7.5) * cos(position.y * 9.0 - uTime * 6.8);
    vec3 displaced = position + normal * (((pulse - 0.5) * 0.34 + spikes * 0.08) * (0.60 + uIntensity));
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SUPERNOVA_CORE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uEmber;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  varying vec3 vPosObj;
  ${GLSL_NOISE_CHUNK}

  void main() {
    float ndotv = clamp(dot(normalize(vNormalV), normalize(vViewDir)), 0.0, 1.0);
    float turb = fbm4(vPosObj.xy * 5.6 + vec2(uTime * 4.8, -uTime * 3.9));
    float gran = fbm4(vPosObj.yz * 9.2 - vec2(uTime * 6.2, uTime * 5.1));

    vec3 cCenter = vec3(1.12, 0.98, 0.86);
    vec3 cMid = mix(vec3(0.32, 0.86, 1.18), vec3(1.18, 0.48, 0.18), uEmber * 0.88);
    vec3 cRim = mix(vec3(0.45, 0.22, 1.02), vec3(1.04, 0.16, 0.48), uEmber * 0.80);

    vec3 col = mix(cRim, cMid, smoothstep(0.10, 0.72, ndotv + (turb - 0.5) * 0.42));
    col = mix(col, cCenter, pow(ndotv, 2.2) * (0.64 + gran * 0.38));
    col *= 0.84 + uIntensity * 0.38;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SUPERNOVA_NEBULA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Ferocious, ultra-fast outward-blasting radial plasma ejecta storm (high contrast, zero whiteout blob!)
const SUPERNOVA_NEBULA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uEmber;
  uniform float uExpansion;
  varying vec2 vUv;
  ${GLSL_NOISE_CHUNK}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    // Violent rapid outward radial surge!
    float radialStream = r * 5.2 - uTime * 2.6;
    float swirl = angle + (1.0 - r) * 2.6 - uTime * 1.15;
    vec2 warped = vec2(cos(swirl), sin(swirl)) * r;

    float n1 = fbm4(vec2(angle * 2.6, radialStream) + warped * 2.2);
    float n2 = fbm4(warped * 9.0 - vec2(uTime * 2.4, -uTime * 2.0) + n1 * 1.5);
    float rays = pow(abs(sin(angle * 9.0 + n1 * 4.8 - uTime * 2.8)), 2.4);
    float shellR = 0.24 + fract(uTime * 0.34 + uExpansion * 0.5) * 0.64;
    float shell = exp(-pow((r - shellR) * 5.2, 2.0)) * (0.55 + n2 * 1.05);
    float darkCavity = smoothstep(0.16, 0.66, n1 * 0.56 + n2 * 0.44);

    float coreSoft = exp(-r * 7.6) * 0.48;
    float radialFade = smoothstep(1.0, 0.14, r);
    float filamentMask = (shell * 1.12 + rays * 0.54 * exp(-r * 1.7) + n2 * 0.42 * exp(-r * 2.2)) * darkCavity * radialFade;

    vec3 cCyan = vec3(0.18, 0.78, 1.18);
    vec3 cGold = vec3(1.18, 0.56, 0.18);
    vec3 cMagenta = vec3(0.98, 0.18, 0.54);
    vec3 cViolet = vec3(0.42, 0.18, 0.92);

    vec3 filCol = mix(cCyan, cGold, smoothstep(0.15, 0.65, n1 + uEmber * 0.38));
    filCol = mix(filCol, cMagenta, smoothstep(0.30, 0.76, r + n2 * 0.24));
    filCol = mix(filCol, cViolet, smoothstep(0.54, 0.96, r));

    vec3 col = filCol * filamentMask * (0.86 + uIntensity * 0.58) + vec3(0.96, 0.96, 1.04) * coreSoft * (0.48 + uIntensity * 0.34);
    float alpha = clamp((filamentMask * 0.94 + coreSoft * 0.54) * (0.50 + uIntensity * 0.46), 0.0, 0.88);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// Blazing high-speed spinning relativistic accretion plasma vortex
const ACCRETION_DISK_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uEmber;
  varying vec2 vUv;
  ${GLSL_NOISE_CHUNK}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0 || r < 0.08) discard;

    float angle = atan(p.y, p.x);
    float spiral = angle * 4.0 + log(max(r, 0.05)) * 7.2 - uTime * 5.4;
    float arm = 0.5 + 0.5 * sin(spiral);
    float turb = fbm4(vec2(cos(angle + uTime * 1.4) * r * 5.2, sin(angle + uTime * 1.4) * r * 5.2));

    float ringBand = smoothstep(0.10, 0.24, r) * smoothstep(0.96, 0.34, r);
    float ringStreak = (0.34 + 0.66 * pow(arm, 1.8)) * (0.48 + 0.52 * turb);

    vec3 innerCol = mix(vec3(0.45, 0.92, 1.18), vec3(1.16, 0.72, 0.32), uEmber * 0.88);
    vec3 midCol = mix(vec3(0.24, 0.64, 1.12), vec3(1.04, 0.28, 0.30), uEmber * 0.82);
    vec3 outerCol = vec3(0.44, 0.16, 0.82);

    vec3 col = mix(innerCol, midCol, smoothstep(0.16, 0.52, r));
    col = mix(col, outerCol, smoothstep(0.50, 0.92, r));

    float alpha = clamp(ringBand * ringStreak * (0.40 + uIntensity * 0.48), 0.0, 0.78);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const BIPOLAR_JET_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uEmber;
  varying vec2 vUv;
  ${GLSL_NOISE_CHUNK}

  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float y = abs(vUv.y - 0.5) * 2.0;
    float beamWidth = 0.075 + y * 0.38;
    float core = exp(-pow(x / beamWidth, 2.0) * 3.6);
    float stream = fbm4(vec2(vUv.x * 7.5, y * 11.5 - uTime * 7.8));
    float lengthFade = smoothstep(1.0, 0.10, y) * smoothstep(0.01, 0.09, y);

    vec3 jetCore = vec3(0.88, 0.96, 1.12);
    vec3 jetHalo = mix(vec3(0.24, 0.74, 1.16), vec3(0.94, 0.32, 0.64), uEmber * 0.60);
    vec3 col = mix(jetHalo, jetCore, core * 0.76) * (0.58 + stream * 0.72);

    float alpha = clamp(core * lengthFade * (0.38 + uIntensity * 0.54), 0.0, 0.78);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const ANAMORPHIC_FLARE_FRAG = /* glsl */ `
  uniform float uIntensity;
  uniform float uEmber;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float streakH = exp(-abs(p.y) * 56.0) * exp(-abs(p.x) * 2.4);
    float streakSoft = exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 3.0) * 0.26;
    float diag = exp(-abs(p.y - p.x * 0.36) * 42.0) * exp(-length(p) * 3.0) * 0.36;
    float mask = streakH + streakSoft + diag;

    vec3 cStreak = mix(vec3(0.26, 0.76, 1.18), vec3(0.92, 0.58, 1.08), uEmber * 0.54);
    vec3 cCenter = vec3(1.0, 0.96, 0.92);
    vec3 col = mix(cStreak, cCenter, exp(-length(p) * 7.5));

    float alpha = clamp(mask * (0.30 + uIntensity * 0.44), 0.0, 0.72);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const SHOCKWAVE_RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uOpacity;
  uniform float uEmber;
  varying vec2 vUv;
  ${GLSL_NOISE_CHUNK}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0 || uOpacity < 0.005) discard;

    float angle = atan(p.y, p.x);
    float turb = fbm4(vec2(cos(angle) * 4.2, sin(angle) * 4.2) + vec2(uTime * 2.2, uProgress * 6.0));
    float targetR = 0.08 + uProgress * 0.88 + (turb - 0.5) * 0.065;

    float front = exp(-pow((r - targetR) * 28.0, 2.0));
    float trail = exp(-pow((r - (targetR - 0.065)) * 12.0, 2.0)) * step(r, targetR);
    float edgeFade = smoothstep(1.0, 0.82, r);

    vec3 cFront = vec3(1.08, 0.98, 0.92);
    vec3 cTrail = mix(vec3(0.20, 0.80, 1.18), vec3(1.04, 0.40, 0.28), uEmber * 0.66);
    vec3 col = cFront * front * 0.92 + cTrail * trail * (0.52 + turb * 0.56);

    float alpha = clamp((front + trail * 0.64) * edgeFade * uOpacity * 0.88, 0.0, 0.90);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const PLANET_ATMO_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PLANET_ATMO_FRAG = /* glsl */ `
  uniform vec3 uSupernovaDir;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uEmber;
  uniform float uDescent;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec3 vLocalPos;
  ${GLSL_NOISE_CHUNK}

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDirW);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.35);
    float innerMist = pow(1.0 - ndotv, 1.15) * 0.22;
    float sunSide = smoothstep(-0.45, 0.78, dot(N, normalize(uSupernovaDir)));

    float auroraNoise = fbm4(vec2(vLocalPos.x * 5.2 + uTime * 0.09, vLocalPos.z * 5.2 - uTime * 0.06));
    float aurora = smoothstep(0.38, 0.80, auroraNoise) * (0.22 + uDescent * 0.68);

    vec3 coldRim = vec3(0.24, 0.66, 1.16);
    vec3 auroraCol = vec3(0.34, 0.98, 0.90);
    vec3 hotRim = mix(vec3(0.42, 0.86, 1.18), vec3(1.02, 0.60, 0.38), uEmber * 0.58);

    vec3 col = mix(coldRim, hotRim, sunSide * (0.38 + uIntensity * 0.48));
    col += auroraCol * aurora * 0.65;

    float alpha = clamp((fresnel + innerMist) * (0.38 + sunSide * (0.32 + uIntensity * 0.38) + uDescent * 0.36), 0.0, 0.92);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// Restrained Panavision-style optical anamorphic streak kiss on editorial film cuts (zero whiteout!)
const CUT_ANAMORPHIC_KISS_FRAG = /* glsl */ `
  uniform float uImpulse;
  uniform float uWarmth;
  varying vec2 vUv;

  void main() {
    if (uImpulse < 0.008) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    // Ultra-crisp horizontal anamorphic optical streak + subtle twin side ghosts
    float streakCore = exp(-abs(p.y) * 44.0) * exp(-abs(p.x) * 1.35);
    float streakHalo = exp(-abs(p.y) * 12.0) * exp(-abs(p.x) * 2.1) * 0.26;
    float ghostL = exp(-pow((p.x + 0.42) * 5.2, 2.0) - pow(p.y * 16.0, 2.0)) * 0.22;
    float ghostR = exp(-pow((p.x - 0.42) * 5.2, 2.0) - pow(p.y * 16.0, 2.0)) * 0.22;
    float mask = streakCore + streakHalo + ghostL + ghostR;

    vec3 colCool = vec3(0.46, 0.80, 1.18);
    vec3 colWarm = vec3(1.16, 0.72, 0.42);
    vec3 col = mix(colCool, colWarm, uWarmth * 0.72);
    col = mix(col, vec3(1.06, 1.02, 0.98), streakCore * 0.48);

    float alpha = clamp(mask * uImpulse * 0.46, 0.0, 0.36);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

/**
 * Builds the complete Dual-World 3D Cinema Scene for Ep.Custom 2 ("Ethereal Winter"):
 *  - World A (`orbitalSpaceGroup`, Cuts 1–7): Sculpted ASTRA-0 Interceptor rocketing AWAY from a fast,
 *    violent cosmic Supernova at hyperspeed past 28 rushing sculpted minor planets / dwarf planetoids
 *    and 300+ craggy asteroids, culminating in a damaged molten re-entry plunge into ELOXSPHERE!
 *  - World B (`eloxGround3d`, Cut 8: 148..193s): Complete 3D Ground-Level ELOXSPHERE snowy valley,
 *    frozen river, alpine pines & beacon outpost looking UP as the real burning starship tears overhead!
 */
export function createOrbitalExplosion3DScene(
  isSoftwareGl: boolean,
  loadTexture?: (url: string) => THREE.Texture,
  maxAnisotropy = 4,
): OrbitalExplosion3DHandle {
  const group = new THREE.Group();
  group.name = 'EpCustom2SupernovaFlight3D';
  group.visible = false;

  const orbitalSpaceGroup = new THREE.Group();
  orbitalSpaceGroup.name = 'OrbitalEscapeWorld';
  group.add(orbitalSpaceGroup);

  // Dedicated 3D Ground-Level ELOXSPHERE scene (toggled on Cut 8: 148..193s!)
  const eloxGround = createEloxsphereGround3DScene(isSoftwareGl);
  group.add(eloxGround.group);

  // Chill-Only Abundant 3D Memory Flashback Frames & Shattered Crystal Shards (22 pieces!)
  let fallbackTexLoader: THREE.TextureLoader | null = null;
  const fallbackLoadedTexs: THREE.Texture[] = [];
  const resolveFlashbackTex = (url: string): THREE.Texture => {
    if (loadTexture) return loadTexture(url);
    if (!fallbackTexLoader) fallbackTexLoader = new THREE.TextureLoader();
    const tex = fallbackTexLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    fallbackLoadedTexs.push(tex);
    return tex;
  };
  const memoryShards = createMemoryFlashbackShards3D(resolveFlashbackTex, 'orbital');
  group.add(memoryShards.group);

  // Environment-Blended In-World 3D Spatial Lyrics (cosmic space Cuts 1-7 & aurora sky Cut 8!)
  const spatialLyrics = createSpatialLyrics3D(maxAnisotropy, 'orbital');
  group.add(spatialLyrics.group);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { disposableGeos.push(g); return g; };
  const trackMat = <T extends THREE.Material>(m: T): T => { disposableMats.push(m); return m; };
  const trackTex = <T extends THREE.Texture>(t: T): T => { disposableTex.push(t); return t; };

  // Ferocious Supernova BEHIND the fleeing starship in deep -Z space!
  const SUPERNOVA_POS = new THREE.Vector3(-2.4, 4.2, -40.0);
  const SUPERNOVA_DIR = SUPERNOVA_POS.clone().normalize();

  // =========================================================================
  // 1. DEEP COSMIC NEBULA SKYBOX DOME + 3D PARALLAX STARFIELD
  // =========================================================================
  const skyGeo = trackGeo(new THREE.SphereGeometry(220, 32, 24));
  const skyUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0.48 },
    uEmber: { value: 0.38 },
    uSupernovaDir: { value: SUPERNOVA_DIR.clone() },
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: COSMIC_SKY_VERT,
      fragmentShader: COSMIC_SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -100;
  orbitalSpaceGroup.add(skyDome);

  const starCount = 480;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const cStarBlue = new THREE.Color(0xbce2ff);
  const cStarGold = new THREE.Color(0xffe8cc);
  const cStarWork = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const h1 = Math.sin(i * 12.9898 + 3.14) * 43758.5453;
    const h2 = Math.sin(i * 78.233 + 1.61) * 28461.1234;
    const h3 = Math.sin(i * 39.425 + 9.21) * 19384.777;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);
    const theta = (r1 - 0.5) * Math.PI * 1.65;
    const phi = (r2 - 0.25) * Math.PI * 0.78;
    const dist = 54 + r3 * 30;
    starPositions[i * 3] = Math.sin(theta) * Math.cos(phi) * dist;
    starPositions[i * 3 + 1] = Math.sin(phi) * dist + 4.0;
    starPositions[i * 3 + 2] = -Math.cos(theta) * Math.cos(phi) * dist;
    cStarWork.copy(cStarBlue).lerp(cStarGold, r3 * 0.62);
    const bri = 0.52 + r1 * 0.48;
    starColors[i * 3] = cStarWork.r * bri;
    starColors[i * 3 + 1] = cStarWork.g * bri;
    starColors[i * 3 + 2] = cStarWork.b * bri;
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      size: isSoftwareGl ? 0.17 : 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const starField = new THREE.Points(starGeo, starMat);
  orbitalSpaceGroup.add(starField);

  // =========================================================================
  // 2. HERO AEROSPACE LIGHTING RIG
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0xb2dbff, 0x162448, 1.50);
  orbitalSpaceGroup.add(hemiLight);

  const cameraFillLight = new THREE.DirectionalLight(0xcbe8ff, 1.75);
  cameraFillLight.position.set(10.0, 9.5, 14.5);
  orbitalSpaceGroup.add(cameraFillLight);

  const supernovaKeyLight = new THREE.DirectionalLight(0xffb478, 3.1);
  supernovaKeyLight.position.copy(SUPERNOVA_POS);
  orbitalSpaceGroup.add(supernovaKeyLight);

  const eloxBounceLight = new THREE.DirectionalLight(0x4cb8ff, 1.05);
  eloxBounceLight.position.set(-4, -22, 6);
  orbitalSpaceGroup.add(eloxBounceLight);

  const reentryLight = new THREE.PointLight(0xff6b28, 0, 22, 1.35);
  orbitalSpaceGroup.add(reentryLight);

  // Dynamic traveling shockwave rim-light physically raking specular highlights across ASTRA-0's hull!
  const shockwaveHullLight = new THREE.PointLight(0xffbe7a, 0, 28, 1.35);
  orbitalSpaceGroup.add(shockwaveHullLight);

  // =========================================================================
  // 3. SCULPTED HIGH-CRAFT AEROSPACE INTERCEPTOR ("ASTRA-0")
  // =========================================================================
  const starship = createSculptedStarshipRig();
  const shipGroup = starship.group;
  orbitalSpaceGroup.add(shipGroup);

  // =========================================================================
  // 4. FAST, VIOLENT COSMIC SUPERNOVA CHASING BEHIND THE SHIP (-Z)
  // =========================================================================
  const supernovaGroup = new THREE.Group();
  supernovaGroup.position.copy(SUPERNOVA_POS);
  orbitalSpaceGroup.add(supernovaGroup);

  const coreGeo = trackGeo(new THREE.SphereGeometry(1.15, 36, 28));
  const coreUniforms = { uTime: { value: 0 }, uIntensity: { value: 0.55 }, uEmber: { value: 0.4 } };
  const coreMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: coreUniforms,
      vertexShader: SUPERNOVA_CORE_VERT,
      fragmentShader: SUPERNOVA_CORE_FRAG,
      fog: false,
    }),
  );
  const supernovaCore = new THREE.Mesh(coreGeo, coreMat);
  supernovaGroup.add(supernovaCore);

  const nebulaGeo = trackGeo(new THREE.PlaneGeometry(40, 40));
  const nebulaUniforms = { uTime: { value: 0 }, uIntensity: { value: 0.55 }, uEmber: { value: 0.4 }, uExpansion: { value: 0.35 } };
  const nebulaMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: nebulaUniforms,
      vertexShader: SUPERNOVA_NEBULA_VERT,
      fragmentShader: SUPERNOVA_NEBULA_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const supernovaNebula = new THREE.Mesh(nebulaGeo, nebulaMat);
  supernovaGroup.add(supernovaNebula);

  const diskGeo = trackGeo(new THREE.PlaneGeometry(46, 46));
  const diskUniforms = { uTime: { value: 0 }, uIntensity: { value: 0.55 }, uEmber: { value: 0.4 } };
  const diskMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: diskUniforms,
      vertexShader: SUPERNOVA_NEBULA_VERT,
      fragmentShader: ACCRETION_DISK_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const accretionDisk = new THREE.Mesh(diskGeo, diskMat);
  accretionDisk.rotation.set(Math.PI * 0.36, 0.18, -0.30);
  supernovaGroup.add(accretionDisk);

  const jetAxisGroup = new THREE.Group();
  jetAxisGroup.rotation.set(0.18, -0.14, -0.44);
  supernovaGroup.add(jetAxisGroup);

  const jetGeo = trackGeo(new THREE.PlaneGeometry(5.6, 52));
  const jetUniforms = { uTime: { value: 0 }, uIntensity: { value: 0.55 }, uEmber: { value: 0.4 } };
  const jetMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: jetUniforms,
      vertexShader: SUPERNOVA_NEBULA_VERT,
      fragmentShader: BIPOLAR_JET_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const jetPlaneA = new THREE.Mesh(jetGeo, jetMat);
  const jetPlaneB = new THREE.Mesh(jetGeo, jetMat);
  jetPlaneB.rotation.y = Math.PI * 0.5;
  jetAxisGroup.add(jetPlaneA, jetPlaneB);

  const flareGeo = trackGeo(new THREE.PlaneGeometry(66, 26));
  const flareUniforms = { uIntensity: { value: 0.55 }, uEmber: { value: 0.4 } };
  const flareMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: flareUniforms,
      vertexShader: SUPERNOVA_NEBULA_VERT,
      fragmentShader: ANAMORPHIC_FLARE_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const anamorphicFlare = new THREE.Mesh(flareGeo, flareMat);
  supernovaGroup.add(anamorphicFlare);

  const shockGeo = trackGeo(new THREE.PlaneGeometry(68, 68));
  const shockUniforms1 = { uTime: { value: 0 }, uProgress: { value: 0 }, uOpacity: { value: 0 }, uEmber: { value: 0.45 } };
  const shockMat1 = trackMat(
    new THREE.ShaderMaterial({
      uniforms: shockUniforms1,
      vertexShader: SUPERNOVA_NEBULA_VERT,
      fragmentShader: SHOCKWAVE_RING_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const shockPlane1 = new THREE.Mesh(shockGeo, shockMat1);
  shockPlane1.rotation.set(Math.PI * 0.34, 0.16, -0.28);
  supernovaGroup.add(shockPlane1);

  const shockUniforms2 = { uTime: { value: 0 }, uProgress: { value: 0 }, uOpacity: { value: 0 }, uEmber: { value: 0.25 } };
  const shockMat2 = trackMat(
    new THREE.ShaderMaterial({
      uniforms: shockUniforms2,
      vertexShader: SUPERNOVA_NEBULA_VERT,
      fragmentShader: SHOCKWAVE_RING_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const shockPlane2 = new THREE.Mesh(shockGeo, shockMat2);
  supernovaGroup.add(shockPlane2);

  // Advancing 3D Chasing Shockwave Front physically surging forward (-Z -> +Z) toward the fleeing ship!
  const chaserUniforms = { uTime: { value: 0 }, uProgress: { value: 0 }, uOpacity: { value: 0 }, uEmber: { value: 0.65 } };
  const chaserMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: chaserUniforms,
      vertexShader: SUPERNOVA_NEBULA_VERT,
      fragmentShader: SHOCKWAVE_RING_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const shockChaser = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(54, 54)), chaserMat);
  orbitalSpaceGroup.add(shockChaser);

  // High-speed Supernova Plasma Ejecta Shards blasting radially outward from the dying star!
  const EJECTA_COUNT = 128;
  const ejectaGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
  const ejectaMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const ejectaMesh = new THREE.InstancedMesh(ejectaGeo, ejectaMat, EJECTA_COUNT);
  ejectaMesh.frustumCulled = false;
  supernovaGroup.add(ejectaMesh);

  const ejectaSeeds = Array.from({ length: EJECTA_COUNT }, (_, i) => {
    const h1 = Math.sin(i * 29.7 + 0.5) * 43758.5453;
    const h2 = Math.sin(i * 63.1 + 2.1) * 28461.1234;
    const h3 = Math.sin(i * 97.3 + 4.8) * 19384.777;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);
    const theta = r1 * Math.PI * 2;
    const phi = (r2 - 0.5) * Math.PI * 0.9;
    return {
      dx: Math.cos(theta) * Math.cos(phi),
      dy: Math.sin(phi),
      dz: Math.sin(theta) * Math.cos(phi) * 0.65 + 0.35, // Biased slightly forward toward ship!
      offset: r3,
      speed: 0.45 + r1 * 0.65,
      scale: 0.55 + r2 * 1.45,
      warm: i % 2 === 0,
    };
  });

  // =========================================================================
  // 5A. 28 RUSHING SCULPTED MINOR PLANETS / DWARF PLANETOIDS (BLASTING PAST!)
  //     Replaces hovering next to 1 static planet — ship screams past DOZENS!
  // =========================================================================
  const MINOR_PLANET_COUNT = 28;
  const planetoidTextures = [0, 1, 2, 3].map((v) => trackTex(createPlanetoidSurfaceTexture(v)));
  const planetoidMats = planetoidTextures.map((tex, idx) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: idx === 1 ? 0.42 : 0.84,
        metalness: idx === 1 ? 0.25 : 0.14,
        emissive: idx === 2 ? new THREE.Color(0x4a1608) : new THREE.Color(0x091224),
        emissiveIntensity: idx === 2 ? 0.55 : 0.30,
        fog: false,
      }),
    ),
  );
  const planetoidRingGeo = trackGeo(new THREE.RingGeometry(1.38, 1.98, 40));
  planetoidRingGeo.rotateX(Math.PI * 0.5);
  const planetoidRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x9ed8ff,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    }),
  );

  // Subtle perturbed sphere geometries so minor planets look authentically lumpy/cratered, never sterile balls
  const planetoidGeos = [0, 1, 2].map((v) => {
    const g = trackGeo(new THREE.SphereGeometry(1.0, isSoftwareGl ? 18 : 26, isSoftwareGl ? 14 : 20));
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const lump =
        1.0 +
        Math.sin(vx * 3.1 + v * 2.1) * Math.cos(vy * 2.7 - v) * 0.08 +
        Math.sin(vz * 5.2 + vx * 4.4) * 0.04;
      pos.setXYZ(i, vx * lump, vy * (0.90 + v * 0.04) * lump, vz * lump);
    }
    g.computeVertexNormals();
    return g;
  });

  interface MinorPlanetRig {
    group: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    radius: number;
    spinX: number;
    spinY: number;
    speedMul: number;
    phase: number;
  }

  const minorPlanets: MinorPlanetRig[] = [];
  for (let i = 0; i < MINOR_PLANET_COUNT; i++) {
    const h1 = Math.sin(i * 31.7 + 1.2) * 43758.5453;
    const h2 = Math.sin(i * 67.3 + 3.8) * 29311.7123;
    const h3 = Math.sin(i * 91.9 + 6.4) * 19821.4317;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);

    // Keep clear safe corridor (radius >= 8.5 from ship flight center) so giant planetoids whip thrillingly close without clipping!
    const side = i % 2 === 0 ? -1 : 1;
    const angle = (side > 0 ? 0 : Math.PI) + (r1 - 0.5) * 1.45;
    const distR = 8.8 + Math.pow(r2, 0.85) * 22.0;
    const bx = Math.cos(angle) * distR * 1.22;
    const by = Math.sin(angle) * distR * 0.68 + (r3 - 0.45) * 7.5;
    // Distributed evenly along 185-unit Z highway (+50 -> -135) so dozens of minor planets roar past continuously!
    const bz = -135 + (i / MINOR_PLANET_COUNT) * 185 + (r3 - 0.5) * 6.0;
    const radius = 1.65 + Math.pow(r1, 1.35) * 4.6;

    const pGroup = new THREE.Group();
    const pMesh = new THREE.Mesh(planetoidGeos[i % planetoidGeos.length], planetoidMats[i % planetoidMats.length]);
    pGroup.add(pMesh);

    // Give ~1 in 4 minor planets a tilted crystalline debris ring for unmistakable cosmic scale!
    if (i % 4 === 1) {
      const ring = new THREE.Mesh(planetoidRingGeo, planetoidRingMat);
      ring.rotation.set(0.45 + r2 * 0.5, r1 * Math.PI, (r3 - 0.5) * 0.6);
      pGroup.add(ring);
    }

    orbitalSpaceGroup.add(pGroup);
    minorPlanets.push({
      group: pGroup,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      radius,
      spinX: (r1 - 0.5) * 0.45,
      spinY: (r2 - 0.5) * 0.65,
      speedMul: 0.92 + r3 * 0.42,
      phase: r2 * Math.PI * 2,
    });
  }

  // =========================================================================
  // 5B. HIGH-SPEED CRAGGY ASTEROID FIELD (300 SCULPTED ROCKS WHIPPING PAST!)
  // =========================================================================
  const ASTEROID_VARIANTS = 4;
  const PER_VARIANT = 75; // 300 sculpted multi-faceted asteroids!
  const asteroidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.16,
      flatShading: true,
      fog: false,
    }),
  );

  interface AsteroidSeed {
    baseX: number;
    baseY: number;
    baseZ: number;
    scale: number;
    spinX: number;
    spinY: number;
    spinZ: number;
    speedMul: number;
    phase: number;
  }

  const asteroidMeshes: THREE.InstancedMesh[] = [];
  const asteroidSeedGroups: AsteroidSeed[][] = [];
  const _astCol = new THREE.Color();

  for (let v = 0; v < ASTEROID_VARIANTS; v++) {
    const astGeo = trackGeo(createSculptedAsteroidGeometry(11.7 + v * 37.3, isSoftwareGl ? 1 : 2));
    const im = new THREE.InstancedMesh(astGeo, asteroidMat, PER_VARIANT);
    im.frustumCulled = false;
    orbitalSpaceGroup.add(im);
    asteroidMeshes.push(im);

    const seeds: AsteroidSeed[] = [];
    for (let i = 0; i < PER_VARIANT; i++) {
      const idx = v * PER_VARIANT + i;
      const h1 = Math.sin(idx * 19.31 + 0.7) * 43758.5453;
      const h2 = Math.sin(idx * 47.17 + 2.3) * 29311.7123;
      const h3 = Math.sin(idx * 83.41 + 5.1) * 19821.4317;
      const r1 = h1 - Math.floor(h1);
      const r2 = h2 - Math.floor(h2);
      const r3 = h3 - Math.floor(h3);

      // Tight thrilling corridor (radius 3.4..25 so rocks whip past wingtips without clipping hull!)
      const angle = r1 * Math.PI * 2;
      const ringR = 3.5 + Math.pow(r2, 0.72) * 23.0;
      const bx = Math.cos(angle) * ringR * 1.25;
      const by = Math.sin(angle) * ringR * 0.72 + 1.1;
      const bz = -56 + r3 * 98; // Spans -56 .. +42 along hyperspeed corridor!

      const isMonolith = i % 10 === 0 && ringR > 7.2;
      const scale = isMonolith ? 1.35 + r1 * 1.75 : 0.24 + Math.pow(r3, 1.45) * 0.96;

      seeds.push({
        baseX: bx,
        baseY: by,
        baseZ: bz,
        scale,
        spinX: (r1 - 0.5) * 2.8,
        spinY: (r2 - 0.5) * 3.0,
        spinZ: (r3 - 0.5) * 2.2,
        speedMul: 0.95 + r2 * 0.65,
        phase: r3 * Math.PI * 2,
      });

      const shade = 0.25 + r1 * 0.28;
      const warmHit = i % 4 === 0 ? 0.09 : 0.0;
      _astCol.setRGB(shade + warmHit, shade + 0.03, shade + 0.10);
      im.setColorAt(i, _astCol);
    }
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    asteroidSeedGroups.push(seeds);
  }

  // =========================================================================
  // 6. ELOXSPHERE — ONLY RISES BELOW DURING CUT 7 ATMOSPHERIC PLUNGE!
  //    (Hidden in Cuts 1–6 so the ship NEVER looks parked next to 1 static planet!)
  // =========================================================================
  const eloxGroup = new THREE.Group();
  eloxGroup.position.set(16.0, -34.0, -24.0);
  eloxGroup.visible = false;
  orbitalSpaceGroup.add(eloxGroup);

  const planetTex = trackTex(createEloxsphereSurfaceTexture());
  const planetGeo = trackGeo(new THREE.SphereGeometry(24.5, 52, 36));
  const planetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: planetTex,
      roughness: 0.80,
      metalness: 0.08,
      emissive: new THREE.Color(0x091732),
      emissiveIntensity: 0.56,
      fog: false,
    }),
  );
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  eloxGroup.add(planetMesh);

  const atmoGeo = trackGeo(new THREE.SphereGeometry(24.78, 52, 36));
  const atmoUniforms = {
    uSupernovaDir: { value: SUPERNOVA_DIR.clone() },
    uTime: { value: 0 },
    uIntensity: { value: 0.45 },
    uEmber: { value: 0.35 },
    uDescent: { value: 0 },
  };
  const atmoMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: atmoUniforms,
      vertexShader: PLANET_ATMO_VERT,
      fragmentShader: PLANET_ATMO_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  eloxGroup.add(atmoMesh);

  // =========================================================================
  // 7. ULTRA-FAST HYPERSPEED SLIPSTREAM STREAKS & DAMAGED RE-ENTRY SPARK WAKE
  // =========================================================================
  const STREAK_COUNT = 340;
  const streakGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.024, 1.0));
  const streakMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const streaksMesh = new THREE.InstancedMesh(streakGeo, streakMat, STREAK_COUNT);
  streaksMesh.frustumCulled = false;
  orbitalSpaceGroup.add(streaksMesh);

  const streakSeeds = Array.from({ length: STREAK_COUNT }, (_, i) => {
    const h1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
    const h2 = Math.sin(i * 78.233 + 4.56) * 28461.1234;
    const h3 = Math.sin(i * 39.425 + 7.89) * 19384.777;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);
    return {
      x: (r1 - 0.5) * 38,
      y: (r2 - 0.36) * 22,
      z: -42 + r3 * 68,
      speedMul: 0.95 + r2 * 1.15,
      phase: r3 * Math.PI * 2,
      scale: 0.45 + r1 * 1.25,
      isEmber: i % 3 === 0,
    };
  });

  const WAKE_COUNT = 128;
  const wakeGeo = trackGeo(new THREE.OctahedronGeometry(0.16, 1));
  const wakeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const damageWakeMesh = new THREE.InstancedMesh(wakeGeo, wakeMat, WAKE_COUNT);
  damageWakeMesh.frustumCulled = false;
  damageWakeMesh.visible = false;
  orbitalSpaceGroup.add(damageWakeMesh);

  const wakeSeeds = Array.from({ length: WAKE_COUNT }, (_, i) => {
    const h1 = Math.sin(i * 51.31 + 1.9) * 29311.71;
    const h2 = Math.sin(i * 83.17 + 4.2) * 19821.43;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    return {
      offset: i / WAKE_COUNT,
      spreadX: (r1 - 0.5) * 1.5,
      spreadY: (r2 - 0.5) * 1.3,
      scale: 0.48 + r1 * 1.65,
      isSpark: i % 2 === 0,
      phase: r2 * Math.PI * 2,
    };
  });

  // 7B. REACTIVE GRAZING DEBRIS SPARKS (High-speed micrometeorite & shockwave grazing bursts off hull/wingtips!)
  const GRAZE_COUNT = 96;
  const grazeGeo = trackGeo(new THREE.BoxGeometry(0.017, 0.017, 0.74));
  const grazeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const grazingSparksMesh = new THREE.InstancedMesh(grazeGeo, grazeMat, GRAZE_COUNT);
  grazingSparksMesh.frustumCulled = false;
  grazingSparksMesh.visible = false;
  orbitalSpaceGroup.add(grazingSparksMesh);

  const grazeOrigins: Array<[number, number, number]> = [
    [-3.68, -0.05, 1.55], // Port wingtip leading edge
    [ 3.68, -0.05, 1.55], // Starboard wingtip leading edge
    [-2.20, -0.02, 0.52], // Port mid-wing leading edge
    [ 2.20, -0.02, 0.52], // Starboard mid-wing leading edge
    [-1.18, -0.03, -1.42], // Port forward canard
    [ 1.18, -0.03, -1.42], // Starboard forward canard
    [ 0.00,  0.04, -3.30], // Forward radome / nose chine
    [-0.95,  0.65, 1.55],  // Port V-tail leading edge
  ];
  const grazeSeeds = Array.from({ length: GRAZE_COUNT }, (_, i) => {
    const h1 = Math.sin(i * 43.17 + 2.1) * 43758.5453;
    const h2 = Math.sin(i * 79.31 + 5.7) * 28461.1234;
    const h3 = Math.sin(i * 113.9 + 1.3) * 19384.777;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);
    return {
      originIdx: i % grazeOrigins.length,
      offset: r1,
      speed: 1.55 + r2 * 1.45,
      lateralX: (r2 - 0.5) * 1.85,
      lateralY: (r3 - 0.45) * 1.35,
      scale: 0.45 + r3 * 1.15,
      isCoolPlasma: i % 5 === 0,
    };
  });

  // 7C. CAMERA-ANCHORED RESTRAINED OPTICAL ANAMORPHIC CUT KISS (Works identically on GPU & SwiftShader!)
  const cutFlareUniforms = {
    uImpulse: { value: 0 },
    uWarmth: { value: 0.4 },
  };
  const cutFlareMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: cutFlareUniforms,
      vertexShader: SUPERNOVA_NEBULA_VERT,
      fragmentShader: CUT_ANAMORPHIC_KISS_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      fog: false,
    }),
  );
  const cutFlareMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 1.35)), cutFlareMat);
  cutFlareMesh.frustumCulled = false;
  cutFlareMesh.renderOrder = 95;
  cutFlareMesh.visible = false;
  group.add(cutFlareMesh);

  // Pre-allocated zero-GC scratch objects
  const _dummy = new THREE.Object3D();
  const _camPos = new THREE.Vector3(2.5, 2.0, 9.5);
  const _camQuat = new THREE.Quaternion();
  const _camForward = new THREE.Vector3(0, 0, -1);
  const _shipAftDir = new THREE.Vector3(0, 0, 1);
  const _shipPortOffset = new THREE.Vector3(-0.56, 0.02, 2.35);
  const _grazeLocal = new THREE.Vector3();
  const _grazeWorld = new THREE.Vector3();
  const _wakeOrigin = new THREE.Vector3();
  const _colSnow = new THREE.Color(0xcceeff);
  const _colIon = new THREE.Color(0x78e0ff);
  const _colEmber = new THREE.Color(0xff9c62);
  const _colFire = new THREE.Color(0xff7426);
  const _colWhiteHot = new THREE.Color(0xfff0c8);
  const _colSmokeGlow = new THREE.Color(0x88385c);
  const _colKeyWarm = new THREE.Color(0xffb478);
  const _colKeyCool = new THREE.Color(0x88d6ff);
  const _colWork = new THREE.Color();

  let smoothExplosion = 0.52;
  let smoothShipX = -1.2;
  let smoothShipY = 0.9;
  let smoothShipZ = 2.6;
  let smoothYaw = Math.PI - 0.28;
  let smoothPitch = 0.03;
  let smoothRoll = 0.22;
  let lastCutId = -1;
  let travelDistance = 0;
  let worldTime = 0;
  let lastSongTime = -1;

  const update = (dt: number, input: OrbitalExplosionInput): OrbitalExplosionState => {
    const safeDt = clamp(dt || 0.016, 0.001, 0.08);
    const st = computeOrbitalExplosionState(input);
    const t = input.timeSec;
    const songT = Math.max(0, Number.isFinite(input.songTimeSec) ? input.songTimeSec : t);

    // Accumulated physical world clock: freezes smoothly (~0.045x) during Ep.Custom 2 memory waves
    // while camera orbit, 3D memory frames, and 3D spatial lyrics keep breathing in real time!
    if (lastSongTime < 0 || Math.abs(songT - lastSongTime) > 1.2) {
      worldTime = t;
    } else {
      worldTime += safeDt * st.worldTimeScale * (input.playing ? 1.0 : 0.35);
    }
    lastSongTime = songT;
    const wt = worldTime;
    const freeze = st.memoryFreezeFactor;

    // Seamless Dual-World Cut Switch: Cut 8 toggles to the 3D Ground-Level ELOXSPHERE Scene!
    orbitalSpaceGroup.visible = !st.isGroundView;
    eloxGround.group.visible = st.isGroundView;

    // Camera-anchored restrained optical anamorphic cut transition kiss (both Space & Ground cuts!)
    const cutImp = clamp(Number.isFinite(input.cutOpticalImpulse) ? input.cutOpticalImpulse! : 0, 0, 0.72);
    if (cutImp > 0.008 && input.cameraPosition && input.cameraQuaternion) {
      cutFlareMesh.visible = true;
      _camPos.set(input.cameraPosition.x, input.cameraPosition.y, input.cameraPosition.z);
      _camQuat.set(
        input.cameraQuaternion.x,
        input.cameraQuaternion.y,
        input.cameraQuaternion.z,
        input.cameraQuaternion.w,
      );
      _camForward.set(0, 0, -1).applyQuaternion(_camQuat);
      cutFlareMesh.position.copy(_camPos).addScaledVector(_camForward, 1.45);
      cutFlareMesh.quaternion.copy(_camQuat);
      const aspectScale = clamp(input.cameraAspect ?? 1.77, 0.65, 2.4);
      cutFlareMesh.scale.set(aspectScale * (0.95 + cutImp * 0.45), 0.85 + cutImp * 0.25, 1);
      cutFlareUniforms.uImpulse.value = cutImp;
      cutFlareUniforms.uWarmth.value = clamp(input.cutOpticalWarmth ?? st.emberBlend, 0, 1);
    } else {
      cutFlareMesh.visible = false;
    }

    if (st.isGroundView) {
      eloxGround.update(safeDt, {
        songTimeSec: songT,
        timeSec: t,
        bass: input.bass,
        playing: input.playing,
        memoryFreezeFactor: st.memoryFreezeFactor,
        worldTimeScale: st.worldTimeScale,
      });
      memoryShards.update(safeDt, {
        songTimeSec: songT,
        timeSec: t,
        bass: input.bass,
        active: true,
        accentHex: 0x6ce8ff,
        anchorX: 0,
        anchorY: 0,
        anchorZ: 0,
        groundSkyMode: true,
      });
      spatialLyrics.update(safeDt, {
        timeSec: t,
        songTimeSec: songT,
        lyricCanvas: input.lyricCanvas ?? null,
        lyricBackCanvas: input.lyricBackCanvas ?? null,
        hasActiveLyrics: input.hasActiveLyrics,
        lyricVersion: input.lyricVersion,
        bass: input.bass,
        parallaxX: input.parallaxX ?? 0,
        parallaxY: input.parallaxY ?? 0,
        cutId: st.cutId,
        isGroundView: true,
        emberBlend: 0.10,
        explosionIntensity: 0.25,
        accentColorHex: 0x76f0ff,
        cameraPosition: input.cameraPosition,
        cameraQuaternion: input.cameraQuaternion,
        cameraFov: input.cameraFov,
        cameraAspect: input.cameraAspect,
      });
      return st;
    }

    const flight = computeSpaceshipFlightPose({
      songTimeSec: songT,
      timeSec: t,
      explosionIntensity: st.explosionIntensity,
    });

    const isCockpit = Boolean(input.isCockpitPov) && !st.isGroundView;
    const cutChanged = st.cutId !== lastCutId;
    if (cutChanged || isCockpit) {
      // Sub-millimeter zero-lag lock in Cockpit POV (flight curve is analytically smooth!) and crisp snap on cuts
      lastCutId = st.cutId;
      smoothShipX = flight.posX;
      smoothShipY = flight.posY;
      smoothShipZ = flight.posZ;
      smoothYaw = flight.yawRad;
      smoothPitch = flight.pitchRad;
      smoothRoll = flight.rollRad;
      smoothExplosion = cutChanged ? st.explosionIntensity : THREE.MathUtils.damp(smoothExplosion, st.explosionIntensity, 4.8, safeDt);
    } else {
      smoothExplosion = THREE.MathUtils.damp(smoothExplosion, st.explosionIntensity, 4.8, safeDt);
      smoothShipX = THREE.MathUtils.damp(smoothShipX, flight.posX, 3.8, safeDt);
      smoothShipY = THREE.MathUtils.damp(smoothShipY, flight.posY, 3.8, safeDt);
      smoothShipZ = THREE.MathUtils.damp(smoothShipZ, flight.posZ, 3.8, safeDt);
      smoothYaw = THREE.MathUtils.damp(smoothYaw, flight.yawRad, 3.4, safeDt);
      smoothPitch = THREE.MathUtils.damp(smoothPitch, flight.pitchRad, 3.4, safeDt);
      smoothRoll = THREE.MathUtils.damp(smoothRoll, flight.rollRad, 3.4, safeDt);
    }

    // Blistering hyperspeed forward travel driving rushing minor planets, asteroids & warp streaks!
    travelDistance += flight.flightSpeed * safeDt * (input.playing ? 1.0 : 0.45);

    // 1. Sculpted ASTRA-0 Starship Pose, Cockpit Interior Swap, Nozzle-Pivoted Afterburners & Re-Entry Bow-Shock
    shipGroup.position.set(smoothShipX, smoothShipY, smoothShipZ);
    shipGroup.rotation.set(smoothPitch, smoothYaw, smoothRoll);
    shipGroup.updateMatrixWorld();

    // Seamlessly swap exterior glossy canopy shell <-> sculpted interior matte-titanium canopy & optical collimator!
    starship.canopyMesh.visible = !isCockpit;
    starship.hudArch.visible = !isCockpit;
    starship.cockpitInteriorGroup.visible = isCockpit;
    if (isCockpit) {
      starship.cockpitHudUniforms.uTime.value = wt;
      starship.cockpitHudUniforms.uPitch.value = smoothPitch;
      starship.cockpitHudUniforms.uRoll.value = smoothRoll;
      starship.cockpitHudUniforms.uSpeed.value = flight.flightSpeed;
      starship.cockpitHudUniforms.uDamage.value = st.damageIntensity;
      starship.cockpitHudUniforms.uReentry.value = st.reentryIntensity;

      starship.cockpitGlassUniforms.uTime.value = wt;
      starship.cockpitGlassUniforms.uEmber.value = st.emberBlend;
      starship.cockpitGlassUniforms.uReentry.value = st.reentryIntensity;
      starship.cockpitGlassUniforms.uIntensity.value = smoothExplosion;
    }

    const damageFlicker =
      st.damageIntensity > 0.15
        ? Math.sin(wt * 25.0) * Math.sin(wt * 10.3) > 0.15
          ? 0.65
          : 0.08
        : 1.0;
    starship.portPlumeUniforms.uTime.value = wt;
    starship.portPlumeUniforms.uGlow.value = st.thrusterGlow * damageFlicker;
    starship.stbdPlumeUniforms.uTime.value = wt + 0.7;
    starship.stbdPlumeUniforms.uGlow.value = st.thrusterGlow;

    // Plume groups stay sculpted & visibly frozen mid-burn during temporal memory freeze!
    const basePlumeStretch = clamp(0.95 + (flight.flightSpeed / 120.0) * 1.15 + st.thrusterGlow * 0.28, 0.75, 2.65);
    const plumeStretch = lerp(basePlumeStretch, 1.18, freeze);
    starship.thrusterTrails[0].scale.set(1, 1, plumeStretch * (0.22 + 0.78 * damageFlicker));
    starship.thrusterTrails[1].scale.set(1, 1, plumeStretch);

    // Sleek wingtip ion contrails stretch smoothly with escape velocity & hang crystalline in time-freeze
    const baseContrailStretch = clamp(0.65 + (flight.flightSpeed / 120.0) * 0.95, 0.55, 1.95);
    const contrailStretch = lerp(baseContrailStretch, 0.88, freeze);
    starship.contrailUniforms.uTime.value = wt;
    starship.contrailUniforms.uIntensity.value = clamp(
      lerp(0.42 + (flight.flightSpeed / 160.0) * 0.48 + input.bass * 0.16, 0.66, freeze),
      0.35,
      1.0,
    );
    starship.contrailUniforms.uEmber.value = st.emberBlend * (1 - freeze * 0.6);
    starship.wingtipTrails[0].scale.set(1, 1, contrailStretch * (0.45 + 0.55 * damageFlicker));
    starship.wingtipTrails[1].scale.set(1, 1, contrailStretch);

    // Keep camera-side fill light tracking camera vantage + subtle cool silver stasis clarity during memory freeze
    if (input.cameraPosition) {
      cameraFillLight.position.set(
        input.cameraPosition.x * 0.85 + 2.5,
        Math.max(-6, input.cameraPosition.y * 0.85 + 4.5),
        input.cameraPosition.z * 0.85 + 3.5,
      );
    }
    cameraFillLight.intensity = 1.75 + freeze * 0.36;

    starship.matEngineRingPort.color.setHex(st.damageIntensity > 0.35 && damageFlicker < 0.3 ? 0xff5a36 : 0xc8f6ff);
    starship.emergencyStrobe.visible = st.damageIntensity > 0.2 && Math.sin(wt * 12.0) > 0.0;

    starship.reentryShield.visible = st.reentryIntensity > 0.02;
    if (starship.reentryShield.visible) {
      starship.reentryUniforms.uTime.value = wt;
      // Keep molten plasma blazing around the nose & canopy rim in Cockpit POV without blinding the collimator center
      starship.reentryUniforms.uReentry.value = isCockpit ? st.reentryIntensity * 0.62 : st.reentryIntensity;
      starship.reentryShield.position.set(0, -0.04, isCockpit ? -4.35 : -4.18);
    }
    reentryLight.position.set(smoothShipX, smoothShipY - 0.5, smoothShipZ + 1.8);
    reentryLight.intensity = st.reentryIntensity * 12.5;

    // 2. Fast, Violent Cosmic Supernova Shaders & Chasing 3D Shockwaves Behind the Fleeing Ship (freeze with wt!)
    if (input.cameraPosition) {
      _camPos.set(input.cameraPosition.x, input.cameraPosition.y, input.cameraPosition.z);
    }
    supernovaNebula.lookAt(_camPos);
    anamorphicFlare.lookAt(_camPos);
    shockPlane2.lookAt(_camPos);

    skyUniforms.uTime.value = wt;
    skyUniforms.uIntensity.value = smoothExplosion;
    skyUniforms.uEmber.value = st.emberBlend;

    coreUniforms.uTime.value = wt;
    coreUniforms.uIntensity.value = smoothExplosion;
    coreUniforms.uEmber.value = st.emberBlend;
    supernovaCore.scale.setScalar(0.92 + smoothExplosion * 0.62 + Math.sin(wt * 9.5) * 0.05);
    supernovaCore.rotation.y = wt * 0.42;

    nebulaUniforms.uTime.value = wt;
    nebulaUniforms.uIntensity.value = smoothExplosion;
    nebulaUniforms.uEmber.value = st.emberBlend;
    nebulaUniforms.uExpansion.value = clamp(songT / 145.0, 0, 1);
    supernovaNebula.scale.setScalar(0.88 + st.plumeScale * 0.54);

    diskUniforms.uTime.value = wt;
    diskUniforms.uIntensity.value = smoothExplosion;
    diskUniforms.uEmber.value = st.emberBlend;
    accretionDisk.scale.setScalar(0.88 + st.plumeScale * 0.48);

    jetUniforms.uTime.value = wt;
    jetUniforms.uIntensity.value = smoothExplosion;
    jetUniforms.uEmber.value = st.emberBlend;
    jetAxisGroup.scale.set(0.88 + smoothExplosion * 0.48, 0.90 + smoothExplosion * 0.72, 0.88 + smoothExplosion * 0.48);
    jetAxisGroup.rotation.y = -0.14 + Math.sin(wt * 0.55) * 0.16;

    flareUniforms.uIntensity.value = smoothExplosion;
    flareUniforms.uEmber.value = st.emberBlend;
    anamorphicFlare.scale.set(0.92 + smoothExplosion * 0.48, 0.76 + smoothExplosion * 0.44, 1);

    if (st.shockwaveOpacity > 0.01) {
      shockPlane1.visible = true;
      shockPlane2.visible = true;
      shockChaser.visible = true;

      shockUniforms1.uTime.value = wt;
      shockUniforms1.uProgress.value = st.shockwaveProgress;
      shockUniforms1.uOpacity.value = st.shockwaveOpacity;
      shockUniforms1.uEmber.value = st.emberBlend;

      shockUniforms2.uTime.value = wt + 1.4;
      shockUniforms2.uProgress.value = clamp(st.shockwaveProgress * 0.84, 0, 1);
      shockUniforms2.uOpacity.value = st.shockwaveOpacity * 0.62;
      shockUniforms2.uEmber.value = st.emberBlend * 0.5;

      // Chasing 3D Shockwave surges violently forward from Supernova (-38) toward & past the ship (+10)!
      const chaserZ = lerp(-38.0, 10.0, st.shockwaveProgress);
      shockChaser.position.set(SUPERNOVA_POS.x * (1 - st.shockwaveProgress * 0.65), SUPERNOVA_POS.y * (1 - st.shockwaveProgress * 0.55), chaserZ);
      shockChaser.lookAt(_camPos);
      chaserUniforms.uTime.value = wt * 1.4;
      chaserUniforms.uProgress.value = clamp(0.18 + st.shockwaveProgress * 0.80, 0, 1);
      chaserUniforms.uOpacity.value = st.shockwaveOpacity * 0.55;
      chaserUniforms.uEmber.value = st.emberBlend;

      // Dynamic Shockwave Rim-Light physically raking across ASTRA-0's hull plates as the wave overtakes the ship!
      const distZ = chaserZ - smoothShipZ;
      const passEnergy = Math.exp(-(distZ * distZ) / 72.0) * st.shockwaveOpacity;
      shockwaveHullLight.position.set(
        smoothShipX + (distZ < 0 ? -2.2 : 2.2),
        smoothShipY + 2.4,
        clamp(chaserZ, smoothShipZ - 12.0, smoothShipZ + 12.0),
      );
      _colWork.copy(_colKeyCool).lerp(_colFire, st.emberBlend * 0.78);
      shockwaveHullLight.color.copy(_colWork);
      shockwaveHullLight.intensity = passEnergy * 13.5;
    } else {
      shockPlane1.visible = false;
      shockPlane2.visible = false;
      shockChaser.visible = false;
      shockwaveHullLight.intensity = 0;
    }

    // Violent outward-blasting supernova ejecta chunks (suspended in bullet-time via wt!)
    for (let i = 0; i < EJECTA_COUNT; i++) {
      const e = ejectaSeeds[i];
      const age = (((e.offset + wt * e.speed * (0.65 + smoothExplosion * 0.95)) % 1.0) + 1.0) % 1.0;
      const dist = 1.6 + age * (24.0 + smoothExplosion * 16.0);
      _dummy.position.set(e.dx * dist, e.dy * dist, e.dz * dist);
      _dummy.rotation.set(wt * 3.0 + i, wt * 2.2, i);
      const fade = Math.sin(age * Math.PI);
      _dummy.scale.setScalar(e.scale * fade * (0.45 + smoothExplosion * 0.75));
      _dummy.updateMatrix();
      ejectaMesh.setMatrixAt(i, _dummy.matrix);
      _colWork.copy(e.warm ? _colFire : _colIon).lerp(_colWhiteHot, (1 - age) * 0.55);
      ejectaMesh.setColorAt(i, _colWork);
    }
    ejectaMesh.instanceMatrix.needsUpdate = true;
    if (ejectaMesh.instanceColor) ejectaMesh.instanceColor.needsUpdate = true;

    // 3A. 28 RUSHING SCULPTED MINOR PLANETS / DWARF PLANETOIDS (freeze into zero-G stillness during memories!)
    const isPlunge = st.cutId === 7;
    const hideSpaceRocks = st.eloxDescentProgress > 0.65;
    const plungeShrink = 1.0 - smoothstep(0.20, 0.65, st.eloxDescentProgress);
    const mpSpan = 185.0;
    for (let i = 0; i < MINOR_PLANET_COUNT; i++) {
      const mp = minorPlanets[i];
      mp.group.visible = !hideSpaceRocks;
      if (!mp.group.visible) continue;
      // Since ship rockets forward toward +Z, minor planets scream past from +50 -> -135 along -Z!
      const zRaw = mp.baseZ - travelDistance * mp.speedMul * 0.92;
      const zWrap = (((zRaw + 135.0) % mpSpan) + mpSpan) % mpSpan - 135.0;
      const fade = smoothstep(50.0, 36.0, zWrap) * smoothstep(-135.0, -112.0, zWrap);
      mp.group.position.set(mp.baseX, mp.baseY, zWrap);
      mp.group.rotation.set(mp.phase + wt * mp.spinX, mp.phase * 1.4 + wt * mp.spinY, 0);
      mp.group.scale.setScalar(Math.max(0.001, mp.radius * fade * plungeShrink));
    }

    // 3B. 300 HIGH-SPEED CRAGGY ASTEROIDS (hang nearly motionless in space during memory freeze!)
    const astSpan = 98.0;
    for (let v = 0; v < ASTEROID_VARIANTS; v++) {
      const im = asteroidMeshes[v];
      im.visible = !hideSpaceRocks;
      if (!im.visible) continue;
      const seeds = asteroidSeedGroups[v];
      for (let i = 0; i < PER_VARIANT; i++) {
        const a = seeds[i];
        // Ultra-fast continuous streaming from +42 -> -56 along -Z!
        const zRaw = a.baseZ - travelDistance * a.speedMul;
        const zWrap = (((zRaw + 56.0) % astSpan) + astSpan) % astSpan - 56.0;
        const yPlunge = isPlunge ? (travelDistance * a.speedMul * 0.35) % 24.0 : 0;
        const xWarp = a.baseX + Math.sin(wt * 0.5 + a.phase) * 0.35;
        const yWarp = a.baseY + yPlunge * 0.2;

        const entryFade = smoothstep(42.0, 32.0, zWrap) * smoothstep(-56.0, -44.0, zWrap);
        const s = a.scale * entryFade * plungeShrink;

        _dummy.position.set(xWarp, yWarp, zWrap);
        _dummy.rotation.set(a.phase + wt * a.spinX, a.phase * 1.3 + wt * a.spinY, wt * a.spinZ);
        _dummy.scale.setScalar(Math.max(0.001, s));
        _dummy.updateMatrix();
        im.setMatrixAt(i, _dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    }

    // 4. ELOXSPHERE ONLY appears & rushes up beneath the plunging damaged starship during Cut 7!
    const desc = st.eloxDescentProgress;
    eloxGroup.visible = st.cutId === 7;
    if (eloxGroup.visible) {
      eloxGroup.position.set(
        lerp(18.0, smoothShipX + 4.8, desc),
        lerp(-39.0, -23.5, desc),
        lerp(-32.0, -12.5, desc),
      );
      eloxGroup.scale.setScalar(0.84 + desc * 0.38);
      planetMesh.rotation.y = wt * (0.015 + desc * 0.022);
      atmoUniforms.uTime.value = wt;
      atmoUniforms.uIntensity.value = smoothExplosion;
      atmoUniforms.uEmber.value = st.emberBlend;
      atmoUniforms.uDescent.value = desc;
    }

    _colWork.copy(_colKeyCool).lerp(_colKeyWarm, st.emberBlend * 0.72 * (1 - freeze * 0.65));
    supernovaKeyLight.color.copy(_colWork);
    supernovaKeyLight.intensity = 2.4 + smoothExplosion * 3.0;

    // 5. Hyperspeed Slipstream Warp Streaks -> contract into frozen suspended crystalline stardust motes during memories!
    const baseStreakLen = isPlunge ? 5.2 : clamp(1.6 + (flight.flightSpeed / 120.0) * 5.8, 1.4, 8.6);
    const streakLen = lerp(baseStreakLen, 0.24, freeze);
    const moteThick = lerp(1.0, 1.65, freeze);
    for (let i = 0; i < STREAK_COUNT; i++) {
      const m = streakSeeds[i];
      const zTravel = travelDistance * m.speedMul * 1.05;
      const zWrap = ((((m.z - zTravel) + 42) % 68) + 68) % 68 - 42;
      const xDrift = Math.sin(wt * 0.5 + m.phase) * 0.25;
      const xWrap = (((m.x + xDrift + 19) % 38) + 38) % 38 - 19;
      const yDrift = isPlunge ? zTravel * 0.45 : Math.sin(wt * 0.4 + m.phase) * 0.18;
      const yWrap = (((m.y + yDrift + 8.0) % 22) + 22) % 22 - 8.0;

      _dummy.position.set(xWrap, yWrap, zWrap);
      _dummy.rotation.set(isPlunge ? 0.56 : 0, 0.14, 0);
      _dummy.scale.set(m.scale * moteThick, m.scale * moteThick, streakLen * m.scale);
      _dummy.updateMatrix();
      streaksMesh.setMatrixAt(i, _dummy.matrix);

      if (freeze > 0.15) {
        _colWork.copy(_colSnow).lerp(_colIon, 0.48);
      } else if (isPlunge && m.isEmber) {
        _colWork.copy(_colFire).lerp(_colWhiteHot, 0.42);
      } else if (m.isEmber && st.emberBlend > 0.25) {
        _colWork.copy(_colIon).lerp(_colEmber, st.emberBlend);
      } else {
        _colWork.copy(_colSnow).lerp(_colIon, smoothExplosion * 0.40);
      }
      streaksMesh.setColorAt(i, _colWork);
    }
    streaksMesh.instanceMatrix.needsUpdate = true;
    if (streaksMesh.instanceColor) streaksMesh.instanceColor.needsUpdate = true;

    // 6. Fiery Plasma Sparks & Glowing Hull Debris Wake Streaming Aft of Damaged Port Engine
    damageWakeMesh.visible = st.damageIntensity > 0.05;
    if (damageWakeMesh.visible) {
      _shipAftDir.set(0, 0, 1).applyEuler(shipGroup.rotation).normalize();
      _wakeOrigin.copy(_shipPortOffset).applyMatrix4(shipGroup.matrixWorld);

      for (let i = 0; i < WAKE_COUNT; i++) {
        const w = wakeSeeds[i];
        const age = (((w.offset + wt * 0.85) % 1.0) + 1.0) % 1.0;
        const distBack = age * 18.0;
        const turbulence = age * age * 1.5;
        const wx = _wakeOrigin.x + _shipAftDir.x * distBack + Math.sin(wt * 4.2 + w.phase) * w.spreadX * turbulence;
        const wy = _wakeOrigin.y + _shipAftDir.y * distBack + age * 2.4 + Math.cos(wt * 3.4 + w.phase) * w.spreadY * turbulence;
        const wz = _wakeOrigin.z + _shipAftDir.z * distBack;

        _dummy.position.set(wx, wy, wz);
        _dummy.rotation.set(wt * 2.8 + w.phase, wt * 2.0, w.phase);
        const fade = (1.0 - age) * st.damageIntensity;
        const s = w.scale * (w.isSpark ? 0.55 + fade * 1.05 : 0.85 + age * 2.8) * clamp(fade * 1.45, 0.02, 1.0);
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        damageWakeMesh.setMatrixAt(i, _dummy.matrix);

        if (w.isSpark) {
          _colWork.copy(_colWhiteHot).lerp(_colFire, clamp(age * 1.6, 0, 1));
        } else {
          _colWork.copy(_colFire).lerp(_colSmokeGlow, clamp(age * 1.35, 0, 1));
        }
        damageWakeMesh.setColorAt(i, _colWork);
      }
      damageWakeMesh.instanceMatrix.needsUpdate = true;
      if (damageWakeMesh.instanceColor) damageWakeMesh.instanceColor.needsUpdate = true;
    }

    // 6B. Reactive Near-Miss Grazing Debris Sparks streaking cleanly aft from wing leading edges & chines!
    const shockPassFactor = clamp(shockwaveHullLight.intensity / 10.0, 0, 1);
    const highSpeedBeltStress = st.cutId >= 2 && st.cutId <= 6 ? clamp((flight.flightSpeed - 95.0) / 85.0, 0, 1) * 0.42 : 0;
    const grazeEnergy = clamp(
      shockPassFactor * 0.85 + highSpeedBeltStress + st.damageIntensity * 0.55 + st.reentryIntensity * 0.88,
      0,
      1,
    );
    grazingSparksMesh.visible = grazeEnergy > 0.08;
    if (grazingSparksMesh.visible) {
      _shipAftDir.set(0, 0, 1).applyEuler(shipGroup.rotation).normalize();
      for (let i = 0; i < GRAZE_COUNT; i++) {
        const g = grazeSeeds[i];
        const age = (((g.offset + wt * g.speed * (0.72 + grazeEnergy * 0.65)) % 1.0) + 1.0) % 1.0;
        const [ox, oy, oz] = grazeOrigins[g.originIdx];
        _grazeLocal.set(ox, oy, oz);
        _grazeWorld.copy(_grazeLocal).applyMatrix4(shipGroup.matrixWorld);

        const distBack = age * (7.5 + grazeEnergy * 6.5);
        const scatter = age * age * 1.35;
        _dummy.position.set(
          _grazeWorld.x + _shipAftDir.x * distBack + g.lateralX * scatter,
          _grazeWorld.y + _shipAftDir.y * distBack + g.lateralY * scatter,
          _grazeWorld.z + _shipAftDir.z * distBack,
        );
        _dummy.rotation.copy(shipGroup.rotation);
        const fade = Math.sin(age * Math.PI) * grazeEnergy;
        const lenScale = g.scale * (0.65 + grazeEnergy * 1.15) * clamp(fade * 1.6, 0.02, 1.0);
        const thickScale = clamp(fade * 1.35, 0.02, 1.0) * (0.7 + g.scale * 0.35);
        _dummy.scale.set(thickScale, thickScale, lenScale);
        _dummy.updateMatrix();
        grazingSparksMesh.setMatrixAt(i, _dummy.matrix);

        if (g.isCoolPlasma && st.reentryIntensity < 0.25) {
          _colWork.copy(_colWhiteHot).lerp(_colIon, clamp(age * 1.5, 0, 1));
        } else {
          _colWork.copy(_colWhiteHot).lerp(_colFire, clamp(age * 1.45, 0, 1));
        }
        grazingSparksMesh.setColorAt(i, _colWork);
      }
      grazingSparksMesh.instanceMatrix.needsUpdate = true;
      if (grazingSparksMesh.instanceColor) grazingSparksMesh.instanceColor.needsUpdate = true;
    }

    // 7. Chill-Only Abundant 3D Memory Flashback Frames & Shattered Crystal Shards (22 pieces!)
    memoryShards.update(safeDt, {
      songTimeSec: songT,
      timeSec: t,
      bass: input.bass,
      active: true,
      accentHex: st.emberBlend > 0.5 ? 0xffa86a : 0x76dcff,
      anchorX: smoothShipX,
      anchorY: smoothShipY,
      anchorZ: smoothShipZ,
      groundSkyMode: false,
    });

    // 8. In-World Environment-Blended 3D Spatial Lyrics floating inside the cosmic supernova space
    spatialLyrics.update(safeDt, {
      timeSec: t,
      songTimeSec: songT,
      lyricCanvas: input.lyricCanvas ?? null,
      lyricBackCanvas: input.lyricBackCanvas ?? null,
      hasActiveLyrics: input.hasActiveLyrics,
      lyricVersion: input.lyricVersion,
      bass: input.bass,
      parallaxX: input.parallaxX ?? 0,
      parallaxY: input.parallaxY ?? 0,
      cutId: st.cutId,
      isGroundView: false,
      anchorX: smoothShipX,
      anchorY: smoothShipY,
      anchorZ: smoothShipZ,
      emberBlend: st.emberBlend,
      explosionIntensity: smoothExplosion,
      accentColorHex: st.emberBlend > 0.5 ? 0xffba80 : 0x86e0ff,
      cameraPosition: input.cameraPosition,
      cameraQuaternion: input.cameraQuaternion,
      cameraFov: input.cameraFov,
      cameraAspect: input.cameraAspect,
    });

    return st;
  };

  const dispose = () => {
    spatialLyrics.dispose();
    starship.dispose();
    eloxGround.dispose();
    memoryShards.dispose();
    for (const ft of fallbackLoadedTexs) ft.dispose();
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
    for (const t of disposableTex) t.dispose();
  };

  return { group, update, dispose };
}
