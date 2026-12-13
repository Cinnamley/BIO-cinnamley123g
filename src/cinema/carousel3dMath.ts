import { clamp, type ActNumber, type CameraBlockingState } from './director';

export type CinemaFilterMode = 'porcelain' | 'dream' | 'vhs' | 'glitch' | 'mono';

export interface CarouselKinematicsInput {
  act: ActNumber;
  timeSec: number;
  bass: number;
  deadProgress: number;
  windUpFactor?: number;
}

export interface CarouselKinematicsState {
  angularVelocityRad: number;
  spinDirection: 1 | -1;
  canopyTiltZ: number;
  canopyBobY: number;
  bulbIntensity: number;
  keyColorHex: number;
  rimColorHex: number;
  bulbColorHex: number;
  fogDensity: number;
  exposure: number;
}

export interface FilmShaderUniformParams {
  halation: number;
  anamorphicFlare: number;
  grain: number;
  chromaticAberration: number;
  vignette: number;
  barrelDistortion: number;
  desaturation: number;
  warmTint: readonly [number, number, number];
}

export interface BulletTimeShard {
  id: number;
  originX: number;
  originY: number;
  originZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  crimsonEdge: boolean;
  delay: number;
  opacity: number;
}

export type CameraPresetMode = 'auto' | 'wide' | 'low' | 'orbit' | 'close' | 'cockpit';
export type ResolvedShotId = 'wide' | 'low' | 'orbit' | 'close' | 'bullet_orbit';

export interface CameraOrbitInput {
  act: ActNumber;
  timeSec: number;
  parallaxX: number;
  parallaxY: number;
  blocking: CameraBlockingState;
  deadProgress: number;
  bulletTimeAmount: number;
  cameraMode?: CameraPresetMode;
  isClimaxCut?: boolean;
}

export interface CameraOrbitState {
  radius: number;
  yawRad: number;
  elevationY: number;
  posX: number;
  posY: number;
  posZ: number;
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
  fov: number;
  rollRad: number;
  shotId: ResolvedShotId;
  dampingLambda: number;
  lyricTiltXDeg: number;
  lyricTiltYDeg: number;
}

export interface DoubleDampChannel {
  mid: number;
  value: number;
}

/**
 * Cascaded 2-stage exponential damping (critically-damped S-curve ease-in / ease-out).
 * Eliminates the sudden frame-1 velocity jump of single exponential damping during shot changes.
 */
export function stepDoubleDamped(
  ch: DoubleDampChannel,
  target: number,
  lambda: number,
  dt: number,
): number {
  const safeDt = clamp(dt, 0.0005, 0.05);
  const alpha = 1 - Math.exp(-Math.max(0.2, lambda) * safeDt);
  ch.mid += (target - ch.mid) * alpha;
  ch.value += (ch.mid - ch.value) * alpha;
  return ch.value;
}

/**
 * Wraps any angular difference in radians onto the shortest signed arc [-PI, +PI].
 */
export function normalizeAngleDelta(deltaRad: number): number {
  const twoPi = Math.PI * 2;
  let d = (deltaRad + Math.PI) % twoPi;
  if (d < 0) d += twoPi;
  return d - Math.PI;
}

/**
 * Shortest-arc 2-stage S-curve angular damping with a soft angular velocity ceiling.
 * Prevents multi-revolution "pinwheel" unwinding when switching camera shots or scrubbing the timeline.
 */
export function stepDoubleDampedAngle(
  ch: DoubleDampChannel,
  targetRad: number,
  lambda: number,
  dt: number,
  maxRadPerSec = 1.05,
): number {
  const safeDt = clamp(dt, 0.0005, 0.05);
  const alpha = 1 - Math.exp(-Math.max(0.2, lambda) * safeDt);

  // Re-anchor both target and intermediate channel to the shortest signed arc around ch.value
  const shortestTarget = ch.value + normalizeAngleDelta(targetRad - ch.value);
  ch.mid = ch.value + normalizeAngleDelta(ch.mid - ch.value);

  ch.mid += (shortestTarget - ch.mid) * alpha;
  const rawStep = (ch.mid - ch.value) * alpha;
  const maxStep = Math.max(0.05, maxRadPerSec) * safeDt;
  const clampedStep = clamp(rawStep, -maxStep, maxStep);
  ch.value += clampedStep;
  return ch.value;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Computes 5-Act 3D Carousel mechanical rotation, canopy resonance, and cinema color palette.
 */
export function computeCarouselKinematics(input: CarouselKinematicsInput): CarouselKinematicsState {
  const { act, timeSec, bass, deadProgress } = input;
  const safeBass = clamp(bass, 0, 1);
  const safeDead = clamp(deadProgress, 0, 1);
  const windUp = clamp(input.windUpFactor ?? 1, 0.05, 1.4);

  let baseSpeed = 0.22;
  let spinDirection: 1 | -1 = 1;
  let keyColorHex = 0xe8d0a4; // Warm antique brass key
  let rimColorHex = 0x7c8fa3; // Cool slate rim contrast
  let bulbColorHex = 0xffe4b3;
  let bulbIntensity = 1.45;
  let fogDensity = 0.068;
  let exposure = 0.88;

  if (act === 1) {
    baseSpeed = 0.20;
    bulbIntensity = 1.45 + safeBass * 0.35;
  } else if (act === 2) {
    baseSpeed = 0.29;
    keyColorHex = 0xebd7b0;
    rimColorHex = 0x8fa1b5;
    bulbIntensity = 1.6 + safeBass * 0.4;
    fogDensity = 0.072;
  } else if (act === 3) {
    // Vertigo: carousel accelerates noticeably & shifts into cool slate mist with crimson rim
    baseSpeed = 0.56 + safeBass * 0.16;
    keyColorHex = 0xb9cbd8;
    rimColorHex = 0xb84654;
    bulbColorHex = 0xe5d6c5;
    bulbIntensity = 1.25 + Math.sin(timeSec * 8.4) * 0.22 + safeBass * 0.45;
    fogDensity = 0.082;
    exposure = 0.84;
  } else if (act === 4) {
    // Plea: crimson velvet pressure, surging spin, flickering lamps
    baseSpeed = 0.78 + safeBass * 0.28;
    keyColorHex = 0xd94354;
    rimColorHex = 0xf0b29c;
    bulbColorHex = 0xff6e7d;
    const flicker = Math.sin(timeSec * 23.0) > 0.65 ? 0.55 : 1.0;
    bulbIntensity = (1.7 + safeBass * 0.85) * flicker;
    fogDensity = 0.086;
    exposure = 0.92;
  } else {
    // Act V (Broken Loop): erratic clockwork stutter + reverse slip + dying lamps during dead shatter
    const hitch = (timeSec * 1.65) % 1;
    spinDirection = hitch > 0.78 ? -1 : 1;
    const slowDecay = 1 - safeDead * 0.74;
    baseSpeed = (0.48 + safeBass * 0.14) * slowDecay;
    keyColorHex = safeDead > 0.3 ? 0xc2c7cf : 0xc44b5a;
    rimColorHex = safeDead > 0.3 ? 0x6f7580 : 0x9aa3ad;
    bulbColorHex = safeDead > 0.3 ? 0xd9dce0 : 0xd67c85;
    bulbIntensity = Math.max(0.18, (1.15 - safeDead * 0.88) * (Math.sin(timeSec * 14.0) > 0.5 ? 0.65 : 1));
    fogDensity = 0.084 + safeDead * 0.025;
    exposure = 0.78;
  }

  const canopyTiltZ =
    act === 3
      ? Math.sin(timeSec * 0.95) * 0.055
      : act === 4
        ? Math.sin(timeSec * 1.8) * 0.075 + safeBass * 0.02
        : act === 5
          ? Math.sin(timeSec * 1.1) * 0.065 * (1 - safeDead * 0.5)
          : Math.sin(timeSec * 0.45) * 0.014;

  const canopyBobY = Math.sin(timeSec * (act >= 4 ? 2.4 : 0.9)) * (act >= 4 ? 0.06 : 0.025);

  return {
    angularVelocityRad: baseSpeed * spinDirection * windUp,
    spinDirection,
    canopyTiltZ,
    canopyBobY,
    bulbIntensity,
    keyColorHex,
    rimColorHex,
    bulbColorHex,
    fogDensity,
    exposure,
  };
}

/**
 * Sinusoidal carousel pole vertical travel for horse index `index` of `total`.
 */
export function computePoleBobY(index: number, total: number, phaseRad: number, amplitude = 0.42): number {
  const safeTotal = Math.max(1, total);
  const offset = (index / safeTotal) * Math.PI * 2 * 2; // 2 waves around carousel perimeter
  return Math.sin(phaseRad + offset) * amplitude;
}

/**
 * Computes WebGL 35mm Post-Processing Shader uniforms per Act and Filter Mode.
 */
export function computeFilmShaderParams(params: {
  act: ActNumber;
  filterMode: CinemaFilterMode;
  bass: number;
  deadProgress: number;
  isClimaxCut: boolean;
  filmBurnFlash: number;
}): FilmShaderUniformParams {
  const { act, filterMode, bass, deadProgress, isClimaxCut, filmBurnFlash } = params;
  const safeBass = clamp(bass, 0, 1);
  const safeDead = clamp(deadProgress, 0, 1);
  const safeBurn = clamp(filmBurnFlash, 0, 1);

  let halation = 0.24 + safeBass * 0.14 + (isClimaxCut ? 0.14 : 0);
  let anamorphicFlare = 0.18 + safeBass * 0.16 + safeBurn * 0.35;
  let grain = 0.048;
  let chromaticAberration = 0.0012 + safeBass * 0.0012;
  let vignette = 0.42;
  let barrelDistortion = 0.032;
  let desaturation = 0.06;
  let warmTint: readonly [number, number, number] = [1.04, 0.99, 0.92];

  if (act === 3) {
    halation += 0.06;
    chromaticAberration += 0.0018;
    barrelDistortion = 0.052;
    warmTint = [0.96, 1.0, 1.06];
  } else if (act === 4) {
    halation += 0.16;
    anamorphicFlare += 0.14;
    grain = 0.072;
    chromaticAberration += 0.0038 + safeBass * 0.0024;
    vignette = 0.56;
    barrelDistortion = 0.064;
    warmTint = [1.14, 0.91, 0.92];
  } else if (act === 5) {
    grain = 0.085;
    chromaticAberration += 0.0026;
    vignette = 0.62;
    desaturation = 0.42 + safeDead * 0.54;
    warmTint = [1.0, 0.99, 1.02];
  }

  // Optical filter overrides
  if (filterMode === 'dream') {
    halation += 0.22;
    anamorphicFlare += 0.12;
    warmTint = [1.08, 1.02, 0.94];
  } else if (filterMode === 'vhs') {
    grain += 0.035;
    chromaticAberration += 0.0032;
    barrelDistortion += 0.025;
  } else if (filterMode === 'glitch') {
    chromaticAberration += 0.0052 + safeBass * 0.002;
    grain += 0.04;
  } else if (filterMode === 'mono') {
    desaturation = Math.max(desaturation, 0.94);
    grain += 0.025;
  }

  return {
    halation: Number(clamp(halation, 0, 1).toFixed(3)),
    anamorphicFlare: Number(clamp(anamorphicFlare, 0, 1).toFixed(3)),
    grain: Number(clamp(grain, 0, 0.18).toFixed(4)),
    chromaticAberration: Number(clamp(chromaticAberration, 0, 0.016).toFixed(5)),
    vignette: Number(clamp(vignette, 0.15, 0.85).toFixed(3)),
    barrelDistortion: Number(clamp(barrelDistortion, 0, 0.12).toFixed(4)),
    desaturation: Number(clamp(desaturation, 0, 1).toFixed(3)),
    warmTint,
  };
}

/**
 * Generates deterministic 3D porcelain shard initial states arranged in a halo shell
 * around the central bio card plane so shattering explodes cleanly into 3D space.
 */
export function createBulletTimeShards(count: number, seed = 419): BulletTimeShard[] {
  const rng = mulberry32(seed);
  const shards: BulletTimeShard[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(1, count)) * Math.PI * 2 + (rng() - 0.5) * 0.28;
    const radial = 0.55 + rng() * 1.15;
    const ox = Math.cos(angle) * radial * 1.15;
    const oy = (rng() - 0.5) * 2.1;
    const oz = 1.6 + (rng() - 0.5) * 0.9;

    const speed = 1.6 + rng() * 2.6;
    shards.push({
      id: i,
      originX: ox,
      originY: oy,
      originZ: oz,
      x: ox,
      y: oy,
      z: oz,
      vx: Math.cos(angle) * speed + (rng() - 0.5) * 0.9,
      vy: 0.45 + rng() * 1.65,
      vz: 0.8 + rng() * 2.2,
      rx: rng() * Math.PI * 2,
      ry: rng() * Math.PI * 2,
      rz: rng() * Math.PI * 2,
      vrx: (rng() - 0.5) * 5.2,
      vry: (rng() - 0.5) * 5.2,
      vrz: (rng() - 0.5) * 4.4,
      scaleX: 0.14 + rng() * 0.24,
      scaleY: 0.18 + rng() * 0.30,
      scaleZ: 0.025 + rng() * 0.035,
      crimsonEdge: i % 4 === 0,
      delay: rng() * 0.18,
      opacity: 0,
    });
  }
  return shards;
}

/**
 * Computes bullet-time dilation multiplier: slows time dramatically (~0.14x) during peak
 * porcelain fracture apex so shards float in crystalline mid-air suspension.
 */
export function computeBulletTimeScale(shatterProgress: number, impulseEnergy: number): number {
  const p = clamp(shatterProgress, 0, 1);
  const impulse = clamp(impulseEnergy, 0, 1);
  // Bell curve dip centered around p = 0.38 for dramatic mid-air bullet-time freeze
  const apexDist = Math.abs(p - 0.38) / 0.32;
  const deadSlowMo = p > 0.05 && p < 0.85 ? Math.max(0, 1 - apexDist * apexDist) : 0;
  const slowFactor = Math.max(deadSlowMo, impulse * 0.72);
  return Number(clamp(1 - slowFactor * 0.86, 0.12, 1.0).toFixed(3));
}

/**
 * Advances deterministic 3D bullet-time porcelain shards without mutating input array.
 * Returns updated positions, rotations, and visibility opacities for InstancedMesh upload.
 */
export function evaluateBulletTimeShard(
  shard: BulletTimeShard,
  shatterProgress: number,
  impulseEnergy: number,
  timeSec: number,
): { x: number; y: number; z: number; rx: number; ry: number; rz: number; scale: number; visible: boolean } {
  const effectiveProgress = Math.max(clamp(shatterProgress, 0, 1), clamp(impulseEnergy, 0, 1) * 0.42);
  if (effectiveProgress <= 0.01) {
    return {
      x: shard.originX,
      y: shard.originY,
      z: shard.originZ,
      rx: shard.rx,
      ry: shard.ry,
      rz: shard.rz,
      scale: 0,
      visible: false,
    };
  }

  const localT = Math.max(0, effectiveProgress - shard.delay * 0.55);
  // Non-linear bullet-time travel curve: fast initial burst, suspended middle, gentle drift
  const burstT = Math.pow(clamp(localT * 1.45, 0, 1.4), 0.62);
  const gravity = 0.65 * burstT * burstT;
  const floatHover = Math.sin(timeSec * 1.4 + shard.id * 1.17) * 0.12 * clamp(localT * 2, 0, 1);

  const x = shard.originX + shard.vx * burstT * 1.15;
  const y = shard.originY + shard.vy * burstT * 0.72 - gravity + floatHover;
  const z = shard.originZ + shard.vz * burstT * 0.95;

  const spinT = burstT * 1.6 + timeSec * 0.12;
  const rx = shard.rx + shard.vrx * spinT;
  const ry = shard.ry + shard.vry * spinT;
  const rz = shard.rz + shard.vrz * spinT;

  const fadeIn = clamp(localT * 8, 0, 1);
  const fadeOut = 1 - clamp((effectiveProgress - 0.88) / 0.12, 0, 1);
  const scale = fadeIn * fadeOut;

  return {
    x,
    y,
    z,
    rx,
    ry,
    rz,
    scale,
    visible: scale > 0.01,
  };
}

/**
 * Resolves the active cinematic camera shot from manual override or unhurried 5-Act Director blocking.
 * Uses long theatrical shot holds (18-24s) so the Steadicam never cuts erratically or jerks on short lyric cues.
 */
export function resolveDirectorShot(params: {
  mode?: CameraPresetMode;
  act: ActNumber;
  deadProgress: number;
  isClimaxCut?: boolean;
  timeSec: number;
}): ResolvedShotId {
  const { mode = 'auto', act, deadProgress, timeSec } = params;
  if (mode === 'cockpit') return 'close';
  if (mode !== 'auto') return mode;

  if (deadProgress > 0.08) return 'bullet_orbit';
  if (act === 1) {
    // Long contemplative wide establish, gently drifting into low-angle hero after 22s
    return Math.floor(timeSec / 22) % 2 === 1 ? 'low' : 'wide';
  }
  if (act === 2) {
    // Slow theatrical rhythm between wide, low-angle canopy, and slow orbit
    const phase = Math.floor(timeSec / 22) % 3;
    return phase === 0 ? 'wide' : phase === 1 ? 'low' : 'orbit';
  }
  if (act === 3) {
    // Sustained hypnotic Vertigo orbit
    return 'orbit';
  }
  if (act === 4) {
    // Long intimate close-up holds gently alternating with slow orbit every 18s
    return Math.floor(timeSec / 18) % 3 === 2 ? 'orbit' : 'close';
  }
  // Act V Broken Loop pre-dead: slow haunted low-angle & orbit
  return Math.floor(timeSec / 18) % 2 === 0 ? 'orbit' : 'low';
}

/**
 * Computes Multi-Angle 3D Cinema Steadicam Camera rig synced with mouse/gyro parallax,
 * unhurried 5-Act Director shot blocking (Wide, Low-Angle Hero, Vertigo Orbit, Claustrophobic Push-In,
 * 360° Bullet-Time), gentle Hitchcock Dolly-Zoom FOV shifts, and 3D Lyric perspective tilt coupling.
 */
export function computeCameraOrbitRig(input: CameraOrbitInput): CameraOrbitState {
  const {
    act,
    timeSec,
    parallaxX,
    parallaxY,
    blocking,
    deadProgress,
    bulletTimeAmount,
    cameraMode = 'auto',
    isClimaxCut = false,
  } = input;

  const safeDead = clamp(deadProgress, 0, 1);
  const safeBullet = clamp(bulletTimeAmount, 0, 1);
  const shotId = resolveDirectorShot({
    mode: cameraMode,
    act,
    deadProgress: safeDead,
    isClimaxCut,
    timeSec,
  });

  let radius = 9.6;
  let yawRad = 0;
  let baseY = 0.45;
  let lookAtY = 0.15;
  let fov = 42;
  let rollBoost = 0;
  // Gentle Steadicam fluid-head inertia (used with 2-stage S-curve damping in scene)
  let dampingLambda = 1.65;

  if (shotId === 'wide') {
    // Establishing Wide: slow, majestic dolly breath showing full Victorian canopy & obsidian deck
    const slowDolly = Math.sin(timeSec * 0.10) * 0.42;
    radius = 10.5 - slowDolly;
    yawRad = Math.sin(timeSec * 0.075) * 0.24;
    baseY = 0.68 + Math.cos(timeSec * 0.085) * 0.12;
    lookAtY = 0.12;
    fov = 40;
    dampingLambda = 1.55;
  } else if (shotId === 'low') {
    // Low-Angle Hero Tilt: glides smoothly beneath the horses looking UP into the lit canopy & bulbs
    radius = 7.9 + Math.sin(timeSec * 0.11) * 0.28;
    yawRad = Math.sin(timeSec * 0.09) * 0.36;
    baseY = -1.52 + Math.sin(timeSec * 0.12) * 0.12;
    lookAtY = 1.15;
    fov = 47;
    rollBoost = Math.sin(timeSec * 0.10) * 0.016;
    dampingLambda = 1.6;
  } else if (shotId === 'orbit') {
    // Vertigo Dutch Orbit: unhurried sweeping crane arc + smooth Hitchcock Dolly-Zoom FOV wave
    const vertigoWave = Math.sin(timeSec * 0.20);
    radius = 9.0 - vertigoWave * 0.72;
    yawRad = Math.sin(timeSec * 0.13) * 0.68;
    baseY = 0.28 + Math.sin(timeSec * 0.16) * 0.38;
    lookAtY = 0.22;
    fov = 42 + vertigoWave * 5.4;
    rollBoost = Math.sin(timeSec * 0.15) * 0.032;
    dampingLambda = 1.7;
  } else if (shotId === 'close') {
    // Claustrophobic Push-In: tight, gliding framing inside the carousel perimeter (subtle climax lean-in)
    const climaxLean = isClimaxCut ? 0.35 : 0;
    radius = 7.1 - climaxLean - (blocking.dollyZoom - 1) * 2.2;
    yawRad = Math.sin(timeSec * 0.14) * 0.28;
    baseY = 0.16 + Math.cos(timeSec * 0.18) * 0.16;
    lookAtY = 0.22;
    fov = 47.5 + Math.sin(timeSec * 0.35) * 1.3;
    rollBoost = blocking.dutchRollRad * 0.45;
    dampingLambda = 1.85;
  } else {
    // Bullet-Time Orbital Drift: bounded serene orbital arc around suspended shards (never winds up unbounded turns)
    radius = 8.6 - safeDead * 0.65;
    yawRad = Math.sin(timeSec * 0.11) * 0.92 + safeBullet * 0.24;
    baseY = 0.25 + Math.sin(timeSec * 0.16) * 0.45;
    lookAtY = 0.18;
    fov = 40 - safeDead * 3.0;
    rollBoost = Math.sin(timeSec * 0.14) * 0.024;
    dampingLambda = 1.45;
  }

  // Blend parallax & soft director breathing into spherical orbit coordinates
  const totalYaw = yawRad + parallaxX * 0.20;
  const elevationY = clamp(baseY - parallaxY * 0.72 + blocking.handheldY * 0.022, -1.72, 2.25);
  const posX = Math.sin(totalYaw) * radius + blocking.handheldX * 0.024;
  const posZ = Math.cos(totalYaw) * radius;

  // Perspective tilt degrees coupled to Jizura 3D lyric overlay planes
  const lyricTiltYDeg = Number(clamp(Math.sin(totalYaw) * 8.5 + parallaxX * 4.0, -12, 12).toFixed(2));
  const lyricTiltXDeg = Number(clamp((lookAtY - elevationY) * 2.8 - parallaxY * 3.0, -8, 8).toFixed(2));

  return {
    radius: Number(radius.toFixed(4)),
    yawRad: Number(totalYaw.toFixed(4)),
    elevationY: Number(elevationY.toFixed(4)),
    posX: Number(posX.toFixed(4)),
    posY: Number(elevationY.toFixed(4)),
    posZ: Number(posZ.toFixed(4)),
    lookAtX: Number((parallaxX * 0.20).toFixed(4)),
    lookAtY: Number((lookAtY - parallaxY * 0.14).toFixed(4)),
    lookAtZ: -0.5,
    fov: Number(clamp(fov, 32, 55).toFixed(2)),
    rollRad: Number((blocking.dutchRollRad * 0.55 + rollBoost - parallaxX * 0.018).toFixed(4)),
    shotId,
    dampingLambda,
    lyricTiltXDeg,
    lyricTiltYDeg,
  };
}
