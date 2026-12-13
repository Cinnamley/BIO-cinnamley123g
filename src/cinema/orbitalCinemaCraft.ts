export interface FreeDragOrbitState {
  yawOffsetRad: number;
  pitchOffsetRad: number;
  distOffset: number;
  velYaw: number;
  velPitch: number;
  isDragging: boolean;
  idleSec: number;
}

export interface FreeDragOrbitOffset {
  yawOffsetRad: number;
  pitchOffsetRad: number;
  distOffset: number;
  active: boolean;
}

export interface CutOpticalImpulseState {
  intensity: number;
  warmth: number;
}

export interface CutOpticalUniforms {
  intensity: number;
  anamorphicStreak: number;
  halationKiss: number;
  chromaticSplit: number;
  shutterBlur: number;
  exposureBreath: number;
  warmth: number;
}

export interface CockpitShipPoseInput {
  posX: number;
  posY: number;
  posZ: number;
  yawRad: number;
  pitchRad: number;
  rollRad: number;
  flightSpeed: number;
}

export interface CockpitPovCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
  fov: number;
  rollRad: number;
  headYawRad: number;
  headPitchRad: number;
}

const MAX_DRAG_YAW = Math.PI; // Full 360° orbit (±180°)
const MAX_DRAG_PITCH = 0.92;
const MIN_DIST_OFFSET = -3.2;
const MAX_DIST_OFFSET = 5.4;
const RETURN_DELAY_SEC = 2.6;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createFreeDragOrbitState(): FreeDragOrbitState {
  return {
    yawOffsetRad: 0,
    pitchOffsetRad: 0,
    distOffset: 0,
    velYaw: 0,
    velPitch: 0,
    isDragging: false,
    idleSec: RETURN_DELAY_SEC,
  };
}

export function resetFreeDragOrbit(state: FreeDragOrbitState): FreeDragOrbitState {
  state.yawOffsetRad = 0;
  state.pitchOffsetRad = 0;
  state.distOffset = 0;
  state.velYaw = 0;
  state.velPitch = 0;
  state.isDragging = false;
  state.idleSec = RETURN_DELAY_SEC;
  return state;
}

/**
 * Applies pointer drag pixel deltas into smooth angular azimuth & elevation offsets
 * with weighted cinema-head inertia.
 */
export function applyFreeDragDelta(
  state: FreeDragOrbitState,
  dxPx: number,
  dyPx: number,
  viewportW: number,
  viewportH: number,
  dtSec = 0.016,
): FreeDragOrbitState {
  const safeW = Math.max(320, Number.isFinite(viewportW) ? viewportW : 1280);
  const safeH = Math.max(240, Number.isFinite(viewportH) ? viewportH : 720);
  const safeDt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0.004, 0.05);
  const safeDx = Number.isFinite(dxPx) ? dxPx : 0;
  const safeDy = Number.isFinite(dyPx) ? dyPx : 0;

  // Dragging right orbits smoothly counter-clockwise around the ship (natural turntable feel)
  const dYaw = -(safeDx / safeW) * Math.PI * 1.65;
  const dPitch = (safeDy / safeH) * Math.PI * 0.95;

  state.yawOffsetRad = clamp(state.yawOffsetRad + dYaw, -MAX_DRAG_YAW, MAX_DRAG_YAW);
  state.pitchOffsetRad = clamp(state.pitchOffsetRad + dPitch, -MAX_DRAG_PITCH, MAX_DRAG_PITCH);

  const instVelYaw = clamp(dYaw / safeDt, -5.5, 5.5);
  const instVelPitch = clamp(dPitch / safeDt, -3.5, 3.5);
  state.velYaw = state.velYaw * 0.55 + instVelYaw * 0.45;
  state.velPitch = state.velPitch * 0.55 + instVelPitch * 0.45;
  state.isDragging = true;
  state.idleSec = 0;
  return state;
}

/**
 * Applies gentle scroll-wheel dolly offset around the hero ship.
 */
export function applyFreeZoomDelta(
  state: FreeDragOrbitState,
  wheelDeltaY: number,
): FreeDragOrbitState {
  const safeDelta = clamp(Number.isFinite(wheelDeltaY) ? wheelDeltaY : 0, -240, 240);
  state.distOffset = clamp(state.distOffset + safeDelta * 0.0065, MIN_DIST_OFFSET, MAX_DIST_OFFSET);
  state.idleSec = 0;
  return state;
}

/**
 * Advances inertial coasting after pointer release and elastically returns the camera
 * back to the choreographed film blocking after `RETURN_DELAY_SEC` of inactivity.
 */
export function stepFreeDragOrbit(
  state: FreeDragOrbitState,
  dtSec: number,
): FreeDragOrbitOffset {
  const safeDt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0.0005, 0.08);

  if (state.isDragging) {
    state.idleSec = 0;
    const dragVelDecay = Math.exp(-14.0 * safeDt);
    state.velYaw *= dragVelDecay;
    state.velPitch *= dragVelDecay;
  } else {
    // Inertial coasting immediately after pointer release
    state.yawOffsetRad = clamp(state.yawOffsetRad + state.velYaw * safeDt, -MAX_DRAG_YAW, MAX_DRAG_YAW);
    state.pitchOffsetRad = clamp(state.pitchOffsetRad + state.velPitch * safeDt, -MAX_DRAG_PITCH, MAX_DRAG_PITCH);

    const coastDecay = Math.exp(-5.4 * safeDt);
    state.velYaw *= coastDecay;
    state.velPitch *= coastDecay;
    if (Math.abs(state.velYaw) < 0.001) state.velYaw = 0;
    if (Math.abs(state.velPitch) < 0.001) state.velPitch = 0;

    state.idleSec = Math.min(12.0, state.idleSec + safeDt);

    // Smooth elastic cinema return to choreographed blocking once idle exceeds threshold
    if (state.idleSec >= RETURN_DELAY_SEC) {
      const returnAlpha = 1 - Math.exp(-2.15 * safeDt);
      state.yawOffsetRad += (0 - state.yawOffsetRad) * returnAlpha;
      state.pitchOffsetRad += (0 - state.pitchOffsetRad) * returnAlpha;
      state.distOffset += (0 - state.distOffset) * returnAlpha;

      if (Math.abs(state.yawOffsetRad) < 0.0006) state.yawOffsetRad = 0;
      if (Math.abs(state.pitchOffsetRad) < 0.0006) state.pitchOffsetRad = 0;
      if (Math.abs(state.distOffset) < 0.001) state.distOffset = 0;
    }
  }

  const active =
    state.isDragging ||
    Math.abs(state.yawOffsetRad) > 0.001 ||
    Math.abs(state.pitchOffsetRad) > 0.001 ||
    Math.abs(state.distOffset) > 0.002;

  return {
    yawOffsetRad: state.yawOffsetRad,
    pitchOffsetRad: state.pitchOffsetRad,
    distOffset: state.distOffset,
    active,
  };
}

// =============================================================================
// RESTRAINED FILMIC ANAMORPHIC OPTICAL CUT IMPULSE (ZERO WHITEOUT / ZERO SLOP)
// =============================================================================

export function createCutOpticalImpulseState(): CutOpticalImpulseState {
  return { intensity: 0, warmth: 0.35 };
}

/**
 * Triggers a tight, physically grounded optical shutter & anamorphic lens kiss on editorial film cuts.
 * Peak intensity is strictly capped <= 0.72 so it NEVER washes out the frame or flashes blinding white.
 */
export function triggerCutOpticalImpulse(
  state: CutOpticalImpulseState,
  strength = 0.56,
  warmth = 0.4,
): CutOpticalImpulseState {
  const safeStrength = clamp(Number.isFinite(strength) ? strength : 0.5, 0, 0.72);
  state.intensity = Math.max(state.intensity, safeStrength);
  state.warmth = clamp(Number.isFinite(warmth) ? warmth : 0.4, 0, 1);
  return state;
}

/**
 * Exponentially decays the optical cut impulse (~220ms optical persistence) and derives
 * restrained Panavision-style shader uniforms.
 */
export function stepCutOpticalImpulse(
  state: CutOpticalImpulseState,
  dtSec: number,
): CutOpticalUniforms {
  const safeDt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0.0005, 0.08);
  const decay = Math.exp(-8.6 * safeDt);
  state.intensity = state.intensity * decay;
  if (state.intensity < 0.002) state.intensity = 0;

  const k = clamp(state.intensity, 0, 0.72);
  const shaped = k * k * (1.25 - 0.25 * k); // Crisp fast optical kiss, silky tail

  return {
    intensity: k,
    anamorphicStreak: shaped * 0.52,
    halationKiss: shaped * 0.16,
    chromaticSplit: shaped * 0.0028,
    shutterBlur: shaped * 0.20,
    exposureBreath: shaped * 0.11, // Max +0.065 exposure lift — zero whiteout!
    warmth: state.warmth,
  };
}

// =============================================================================
// EXACT WORLD-SPACE PILOT-EYE COCKPIT POV SOLVER (MATCHES THREE.JS YXZ EULER)
// =============================================================================

/**
 * Rotates a local vector in ASTRA-0 ship coordinates into world space using exact YXZ Euler order
 * (`R_y(yaw) * R_x(pitch) * R_z(roll)`), identical to `shipGroup.rotation.order = 'YXZ'`.
 */
export function rotateShipLocalToWorld(
  lx: number,
  ly: number,
  lz: number,
  yawRad: number,
  pitchRad: number,
  rollRad: number,
): [number, number, number] {
  const cz = Math.cos(rollRad);
  const sz = Math.sin(rollRad);
  const cx = Math.cos(pitchRad);
  const sx = Math.sin(pitchRad);
  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);

  // 1. R_z(roll)
  const x1 = lx * cz - ly * sz;
  const y1 = lx * sz + ly * cz;
  const z1 = lz;

  // 2. R_x(pitch)
  const x2 = x1;
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;

  // 3. R_y(yaw)
  const x3 = x2 * cy + z2 * sy;
  const y3 = y2;
  const z3 = -x2 * sy + z2 * cy;

  return [x3, y3, z3];
}

/**
 * Computes exact pilot-eye world position & sightline seated inside ASTRA-0's cockpit canopy.
 * Looking forward along local `-Z` reveals the sculpted nose cone, forward canards, matte-titanium
 * canopy bow, minimalist optical collimator glass, and rushing minor planets / re-entry plasma!
 * Supports subtle G-force micro-buffet and smooth pilot head-look via cursor parallax or free drag.
 */
export function computeCockpitPovCamera(params: {
  ship: CockpitShipPoseInput;
  timeSec: number;
  parallaxX?: number;
  parallaxY?: number;
  dragYawRad?: number;
  dragPitchRad?: number;
  reentryIntensity?: number;
  damageIntensity?: number;
}): CockpitPovCameraPose {
  const { ship } = params;
  const t = Number.isFinite(params.timeSec) ? params.timeSec : 0;
  const px = clamp(Number.isFinite(params.parallaxX) ? params.parallaxX! : 0, -1, 1);
  const py = clamp(Number.isFinite(params.parallaxY) ? params.parallaxY! : 0, -1, 1);
  const reentry = clamp(Number.isFinite(params.reentryIntensity) ? params.reentryIntensity! : 0, 0, 1);
  const damage = clamp(Number.isFinite(params.damageIntensity) ? params.damageIntensity! : 0, 0, 1);

  // Pilot head-look angles: gentle parallax glance + full free-drag look-around inside canopy (±1.35 rad lets pilot check wings/supernova!)
  const dragYaw = Number.isFinite(params.dragYawRad) ? params.dragYawRad! : 0;
  const dragPitch = Number.isFinite(params.dragPitchRad) ? params.dragPitchRad! : 0;
  const headYawRad = clamp(dragYaw * 0.85 - px * 0.16, -1.35, 1.35);
  const headPitchRad = clamp(-dragPitch * 0.55 - py * 0.08, -0.34, 0.44);

  // Physically restrained G-force / re-entry aerodynamic micro-buffet (strictly bounded <= 0.015 units!)
  const buffetAmp = 0.0018 + reentry * 0.0072 + damage * 0.0038;
  const buffetX = Math.sin(t * 23.4) * buffetAmp;
  const buffetY = Math.cos(t * 29.1) * buffetAmp * 0.85;

  // Seated pilot eye inside ASTRA-0's teardrop canopy (just ahead of headrest z=-0.78, centered cleanly behind combiner glass z=-1.39)
  const localEyeX = buffetX;
  const localEyeY = 0.468 + buffetY;
  const localEyeZ = -0.95;

  // Forward sightline rotated by pilot head-look in local ship space (local forward is -Z)
  const lookDist = 36.0;
  const cosHP = Math.cos(headPitchRad);
  const localDirX = Math.sin(headYawRad) * cosHP;
  const localDirY = Math.sin(headPitchRad) - 0.022; // Natural fighter pilot sightline over radome nose
  const localDirZ = -Math.cos(headYawRad) * cosHP;

  const [eyeOffX, eyeOffY, eyeOffZ] = rotateShipLocalToWorld(
    localEyeX,
    localEyeY,
    localEyeZ,
    ship.yawRad,
    ship.pitchRad,
    ship.rollRad,
  );
  const [lookDirX, lookDirY, lookDirZ] = rotateShipLocalToWorld(
    localDirX * lookDist,
    localDirY * lookDist,
    localDirZ * lookDist,
    ship.yawRad,
    ship.pitchRad,
    ship.rollRad,
  );

  const posX = ship.posX + eyeOffX;
  const posY = ship.posY + eyeOffY;
  const posZ = ship.posZ + eyeOffZ;

  // Horizon roll tracks ship banking cleanly (with gentle pilot inner-ear stabilization so horizon never feels nauseating)
  const rollRad = clamp(ship.rollRad * 0.72, -0.22, 0.22);
  // Wide IMAX cockpit FOV (68° base, subtly widening +4° under blistering Mach speed / re-entry)
  const speedBoost = clamp((ship.flightSpeed - 90) / 140, 0, 1) * 2.6;
  const fov = clamp(68.0 + speedBoost + reentry * 2.4, 66.0, 74.0);

  return {
    posX,
    posY,
    posZ,
    lookAtX: posX + lookDirX,
    lookAtY: posY + lookDirY,
    lookAtZ: posZ + lookDirZ,
    fov,
    rollRad,
    headYawRad,
    headPitchRad,
  };
}
