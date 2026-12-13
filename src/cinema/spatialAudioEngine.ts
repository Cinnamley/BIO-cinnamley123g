/**
 * 3D Spatial Audio Mastering & Binaural Enhancer Engine for NEODITRONIX Observatory.
 *
 * Pure DSP math & preset resolvers are decoupled from Web Audio API nodes so they
 * can be unit-tested deterministically under Node without a browser audio device.
 */

export type SpatialAudioPresetId = 'cinema3d' | 'imax' | 'intimate' | 'flat';

export interface SpatialAudioSettings {
  preset: SpatialAudioPresetId;
  /** 3D stereo width, binaural depth & Observatory early reflections (0..1.4) */
  spaceDepth: number;
  /** Sub-bass low-shelf trim in dB (-6..+8) */
  bassDb: number;
  /** Vocal / melody presence peaking trim in dB (-4..+5) */
  presenceDb: number;
  /** Crystalline high-shelf air trim in dB (-4..+7) */
  airDb: number;
  /** Whether 3D camera parallax & drag-orbit gently steer the binaural field */
  headTracking: boolean;
  /** Master toggle for procedural cinema & Custom 2 SFX */
  sfxEnabled: boolean;
  /** Independent SFX level multiplier (0..1.5) */
  sfxLevel: number;
  /** Custom audio playback speed multiplier (0.50..2.00, default 1.00) */
  playbackSpeed: number;
  /** Keep original vocal/key pitch when changing speed (false = Vinyl/Tape pitch for slowed+reverb / nightcore) */
  preservePitch: boolean;
  /** Momentary raw A/B bypass (never persisted) */
  bypass?: boolean;
}

export interface SpatialAudioPresetSpec {
  id: SpatialAudioPresetId;
  label: string;
  dockTag: string;
  hint: string;
  swatchA: string;
  swatchB: string;
  spaceDepth: number;
  bassDb: number;
  presenceDb: number;
  airDb: number;
  headTracking: boolean;
}

export const SPATIAL_AUDIO_STORAGE_KEY = 'neoditronix_spatial_audio_v1';

export const SPATIAL_AUDIO_PRESETS: readonly SpatialAudioPresetSpec[] = [
  {
    id: 'cinema3d',
    label: '3D Cinema',
    dockTag: '3d',
    hint: 'Binaural HRTF stage, wide stereo & Observatory reflections',
    swatchA: '#a78bfa',
    swatchB: '#38bdf8',
    spaceDepth: 0.82,
    bassDb: 2.5,
    presenceDb: 1.5,
    airDb: 2.5,
    headTracking: true,
  },
  {
    id: 'imax',
    label: 'Orbital IMAX',
    dockTag: 'imax',
    hint: 'Deep sub-bass punch, vast supernova hall & ultra-wide wings',
    swatchA: '#f59e0b',
    swatchB: '#ec4899',
    spaceDepth: 1.15,
    bassDb: 5.0,
    presenceDb: 1.0,
    airDb: 3.5,
    headTracking: true,
  },
  {
    id: 'intimate',
    label: 'Intimate',
    dockTag: 'warm',
    hint: 'Warm vocal presence, soft chamber halo & gentle stereo focus',
    swatchA: '#f4a2b8',
    swatchB: '#d8b4fe',
    spaceDepth: 0.48,
    bassDb: 1.5,
    presenceDb: 2.5,
    airDb: 1.0,
    headTracking: false,
  },
  {
    id: 'flat',
    label: 'Raw / Flat',
    dockTag: 'flat',
    hint: 'Unprocessed original studio master (zero 3D DSP)',
    swatchA: '#94a3b8',
    swatchB: '#475569',
    spaceDepth: 0,
    bassDb: 0,
    presenceDb: 0,
    airDb: 0,
    headTracking: false,
  },
] as const;

export const AUDIO_SPEED_MIN = 0.5;
export const AUDIO_SPEED_MAX = 2.0;
export const AUDIO_SPEED_PRESETS = [0.75, 0.85, 1.0, 1.15, 1.25, 1.5] as const;

export const DEFAULT_SPATIAL_AUDIO_SETTINGS: SpatialAudioSettings = {
  preset: 'cinema3d',
  spaceDepth: 0.82,
  bassDb: 2.5,
  presenceDb: 1.5,
  airDb: 2.5,
  headTracking: true,
  sfxEnabled: true,
  sfxLevel: 0.9,
  playbackSpeed: 1.0,
  preservePitch: true,
  bypass: false,
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

export function sanitizePlaybackSpeed(val?: number | null): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 1.0;
  return Math.round(clamp(val, AUDIO_SPEED_MIN, AUDIO_SPEED_MAX) * 100) / 100;
}

export function stepPlaybackSpeed(current: number, delta: number): number {
  const base = sanitizePlaybackSpeed(current);
  const step = Number.isFinite(delta) ? delta : 0;
  return sanitizePlaybackSpeed(base + step);
}

export function formatPlaybackSpeed(rate: number, fixedTwo = false): string {
  const clean = sanitizePlaybackSpeed(rate);
  if (fixedTwo) return `${clean.toFixed(2)}x`;
  if (Math.abs(clean - Math.round(clean * 10) / 10) < 0.005) {
    return `${clean.toFixed(1)}x`;
  }
  return `${clean.toFixed(2)}x`;
}

export function computeEffectiveBpm(baseBpm: number, rate: number): number {
  if (!Number.isFinite(baseBpm) || baseBpm <= 0) return 0;
  return Math.round(baseBpm * sanitizePlaybackSpeed(rate));
}

export function getAudioPresetSpec(preset: SpatialAudioPresetId): SpatialAudioPresetSpec {
  return SPATIAL_AUDIO_PRESETS.find((p) => p.id === preset) ?? SPATIAL_AUDIO_PRESETS[0];
}

export function applyAudioPresetToSettings(
  current: SpatialAudioSettings,
  presetId: SpatialAudioPresetId,
): SpatialAudioSettings {
  const spec = getAudioPresetSpec(presetId);
  return {
    ...current,
    preset: spec.id,
    spaceDepth: spec.spaceDepth,
    bassDb: spec.bassDb,
    presenceDb: spec.presenceDb,
    airDb: spec.airDb,
    headTracking: spec.headTracking,
    bypass: false,
  };
}

export function sanitizeSpatialAudioSettings(
  input?: Partial<SpatialAudioSettings> | null,
): SpatialAudioSettings {
  const base = DEFAULT_SPATIAL_AUDIO_SETTINGS;
  if (!input || typeof input !== 'object') return { ...base };
  const preset: SpatialAudioPresetId =
    input.preset === 'cinema3d' ||
    input.preset === 'imax' ||
    input.preset === 'intimate' ||
    input.preset === 'flat'
      ? input.preset
      : base.preset;
  return {
    preset,
    spaceDepth:
      typeof input.spaceDepth === 'number' && Number.isFinite(input.spaceDepth)
        ? Math.round(clamp(input.spaceDepth, 0, 1.4) * 100) / 100
        : base.spaceDepth,
    bassDb:
      typeof input.bassDb === 'number' && Number.isFinite(input.bassDb)
        ? Math.round(clamp(input.bassDb, -6, 8) * 2) / 2
        : base.bassDb,
    presenceDb:
      typeof input.presenceDb === 'number' && Number.isFinite(input.presenceDb)
        ? Math.round(clamp(input.presenceDb, -4, 5) * 2) / 2
        : base.presenceDb,
    airDb:
      typeof input.airDb === 'number' && Number.isFinite(input.airDb)
        ? Math.round(clamp(input.airDb, -4, 7) * 2) / 2
        : base.airDb,
    headTracking:
      typeof input.headTracking === 'boolean' ? input.headTracking : base.headTracking,
    sfxEnabled: typeof input.sfxEnabled === 'boolean' ? input.sfxEnabled : base.sfxEnabled,
    sfxLevel:
      typeof input.sfxLevel === 'number' && Number.isFinite(input.sfxLevel)
        ? Math.round(clamp(input.sfxLevel, 0, 1.5) * 20) / 20
        : base.sfxLevel,
    playbackSpeed: sanitizePlaybackSpeed(input.playbackSpeed),
    preservePitch:
      typeof input.preservePitch === 'boolean' ? input.preservePitch : base.preservePitch,
    bypass: Boolean(input.bypass),
  };
}

export function loadSpatialAudioSettings(
  storage?: Pick<Storage, 'getItem'> | null,
): SpatialAudioSettings {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const raw = store?.getItem(SPATIAL_AUDIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SPATIAL_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<SpatialAudioSettings>;
    return sanitizeSpatialAudioSettings({ ...parsed, bypass: false });
  } catch {
    return { ...DEFAULT_SPATIAL_AUDIO_SETTINGS };
  }
}

export function saveSpatialAudioSettings(
  settings: SpatialAudioSettings,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return;
    const clean = sanitizeSpatialAudioSettings({ ...settings, bypass: false });
    store.setItem(
      SPATIAL_AUDIO_STORAGE_KEY,
      JSON.stringify({
        preset: clean.preset,
        spaceDepth: clean.spaceDepth,
        bassDb: clean.bassDb,
        presenceDb: clean.presenceDb,
        airDb: clean.airDb,
        headTracking: clean.headTracking,
        sfxEnabled: clean.sfxEnabled,
        sfxLevel: clean.sfxLevel,
        playbackSpeed: clean.playbackSpeed,
        preservePitch: clean.preservePitch,
      }),
    );
  } catch {
    // Ignore storage restrictions
  }
}

export function formatAudioDockLabel(settings: SpatialAudioSettings): string {
  if (settings.bypass) return 'audio: raw';
  const spec = getAudioPresetSpec(settings.preset);
  return `audio: ${spec.dockTag}`;
}

export interface SpatialDspTargets {
  isBypassed: boolean;
  dryGain: number;
  wetGain: number;
  midGain: number;
  sideGain: number;
  haasCrossGain: number;
  reverbSendGain: number;
  hrtfBlendGain: number;
  directStereoGain: number;
  bassDb: number;
  presenceDb: number;
  airDb: number;
  sfxGain: number;
  /** Subtle makeup attenuation so wide/boosted modes match perceived loudness cleanly */
  makeupGain: number;
}

/**
 * Pure DSP target solver translating user settings into exact Web Audio node targets.
 */
export function resolveSpatialDspTargets(settings: SpatialAudioSettings): SpatialDspTargets {
  const s = sanitizeSpatialAudioSettings(settings);
  const sfxGain = s.sfxEnabled ? clamp(s.sfxLevel, 0, 1.5) : 0;
  const isFlat =
    Boolean(s.bypass) ||
    (s.preset === 'flat' &&
      s.spaceDepth <= 0.01 &&
      Math.abs(s.bassDb) < 0.05 &&
      Math.abs(s.presenceDb) < 0.05 &&
      Math.abs(s.airDb) < 0.05);

  if (isFlat) {
    return {
      isBypassed: true,
      dryGain: 1,
      wetGain: 0,
      midGain: 1,
      sideGain: 1,
      haasCrossGain: 0,
      reverbSendGain: 0,
      hrtfBlendGain: 0,
      directStereoGain: 1,
      bassDb: 0,
      presenceDb: 0,
      airDb: 0,
      sfxGain,
      makeupGain: 1,
    };
  }

  const depth = clamp(s.spaceDepth, 0, 1.4);
  // Musical Mid/Side width expansion (1.0 -> 1.72) while keeping center vocals rock-solid
  const midGain = clamp(1.0 - depth * 0.06, 0.88, 1.0);
  const sideGain = clamp(1.0 + depth * 0.52, 1.0, 1.72);
  // Subtle micro-Haas stereo externalization for headphone 3D depth without hollow comb artifacts
  const haasCrossGain = clamp(depth * 0.14, 0, 0.19);
  // Lush Observatory early-reflections + dark velvet hall tail
  const reverbSendGain = clamp(depth * 0.24, 0, 0.34);
  // Blend HRTF 3D spatialized soundfield with punchy direct stereo so transients never soften
  const hrtfBlendGain = clamp(0.18 + depth * 0.34, 0, 0.62);
  const directStereoGain = clamp(1.0 - hrtfBlendGain * 0.55, 0.55, 1.0);
  // Gentle headroom compensation against EQ boost + reverb sum
  const eqBoostSum = Math.max(0, s.bassDb) * 0.018 + Math.max(0, s.airDb) * 0.012;
  const makeupGain = clamp(1.0 - eqBoostSum - reverbSendGain * 0.18, 0.78, 1.0);

  return {
    isBypassed: false,
    dryGain: 0,
    wetGain: 1,
    midGain,
    sideGain,
    haasCrossGain,
    reverbSendGain,
    hrtfBlendGain,
    directStereoGain,
    bassDb: s.bassDb,
    presenceDb: s.presenceDb,
    airDb: s.airDb,
    sfxGain,
    makeupGain,
  };
}

export interface BinauralHeadPose {
  azimuthRad: number;
  elevationRad: number;
  pannerX: number;
  pannerY: number;
  pannerZ: number;
}

/**
 * Computes subtle, natural 3D sound-stage head tracking from cursor/gyro parallax
 * and Custom 2 drag-orbit angles. Strictly bounded so the music stage breathes in 3D
 * without ever hard-panning uncomfortably into one ear.
 */
export function computeBinauralHeadPose(params: {
  parallaxX: number;
  parallaxY: number;
  dragYawRad?: number;
  dragPitchRad?: number;
  headTracking: boolean;
  spaceDepth: number;
  timeSec?: number;
}): BinauralHeadPose {
  const depth = clamp(params.spaceDepth, 0, 1.4);
  if (!params.headTracking || depth <= 0.02) {
    return {
      azimuthRad: 0,
      elevationRad: 0,
      pannerX: 0,
      pannerY: 0,
      pannerZ: -2.0,
    };
  }

  const px = clamp(params.parallaxX, -1, 1);
  const py = clamp(params.parallaxY, -1, 1);
  const dragYaw = Number.isFinite(params.dragYawRad) ? params.dragYawRad! : 0;
  const dragPitch = Number.isFinite(params.dragPitchRad) ? params.dragPitchRad! : 0;
  const t = Number.isFinite(params.timeSec) ? params.timeSec! : 0;

  // Ultra-gentle acoustic breathing (±0.035 rad) + parallax/orbit head tracking
  const microBreath = Math.sin(t * 0.37) * 0.035 * Math.min(1, depth);
  const azimuthRad = clamp(
    (-px * 0.34 + Math.sin(dragYaw) * 0.32 + microBreath) * clamp(depth, 0.25, 1.15),
    -0.55,
    0.55,
  );
  const elevationRad = clamp(
    (-py * 0.22 - dragPitch * 0.2) * clamp(depth, 0.25, 1.1),
    -0.34,
    0.34,
  );

  const radius = 2.05;
  const cosEl = Math.cos(elevationRad);
  return {
    azimuthRad,
    elevationRad,
    pannerX: Math.sin(azimuthRad) * cosEl * radius,
    pannerY: Math.sin(elevationRad) * radius,
    pannerZ: -Math.cos(azimuthRad) * cosEl * radius,
  };
}

/**
 * Deterministic PRNG for generating clean, artifact-free stereo Observatory Impulse Responses.
 */
function seededIrRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a musical stereo Observatory Hall Impulse Response (early reflections + dark velvet tail)
 * as raw Float32Arrays (pure & testable without AudioContext).
 */
export function generateObservatoryImpulseData(
  sampleRate = 48000,
  durationSec = 1.45,
): { left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; length: number } {
  const sr = Math.max(8000, Math.min(96000, Math.round(sampleRate)));
  const dur = clamp(durationSec, 0.25, 3.0);
  const length = Math.max(64, Math.floor(sr * dur));
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const rngL = seededIrRng(20260301);
  const rngR = seededIrRng(20260377);

  // Discrete psychoacoustic early reflections (alternating L/R for wide 3D room impression)
  const earlyTaps: Array<{ ms: number; l: number; r: number }> = [
    { ms: 9.5, l: 0.42, r: 0.14 },
    { ms: 15.2, l: 0.16, r: 0.39 },
    { ms: 23.8, l: 0.31, r: 0.19 },
    { ms: 31.4, l: 0.18, r: 0.29 },
    { ms: 42.6, l: 0.22, r: 0.15 },
    { ms: 54.0, l: 0.13, r: 0.21 },
  ];
  for (const tap of earlyTaps) {
    const idx = Math.floor((tap.ms / 1000) * sr);
    if (idx >= 0 && idx < length) {
      left[idx] += tap.l;
      right[idx] += tap.r;
    }
  }

  // Smooth one-pole low-pass damped late diffuse tail (dark velvet highs, zero metallic ringing)
  let lpL = 0;
  let lpR = 0;
  const preDelaySamples = Math.floor(0.018 * sr);
  for (let i = preDelaySamples; i < length; i++) {
    const progress = (i - preDelaySamples) / Math.max(1, length - preDelaySamples);
    const fadeIn = Math.min(1, (i - preDelaySamples) / Math.max(1, sr * 0.032));
    const decay = Math.pow(1 - progress, 2.85) * fadeIn;
    // Progressive high-frequency absorption over decay time
    const damp = 0.22 + (1 - progress) * 0.38;
    const nL = (rngL() * 2 - 1) * decay;
    const nR = (rngR() * 2 - 1) * decay;
    lpL += (nL - lpL) * damp;
    lpR += (nR - lpR) * damp;
    left[i] += lpL * 0.42;
    right[i] += lpR * 0.42;
  }

  // Peak-normalize safely so convolution gain is predictable across sample rates
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const aL = Math.abs(left[i]);
    const aR = Math.abs(right[i]);
    if (aL > peak) peak = aL;
    if (aR > peak) peak = aR;
  }
  const scale = peak > 1e-5 ? 0.85 / peak : 1;
  for (let i = 0; i < length; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }

  return { left, right, length };
}

export interface SpatialAudioRuntime {
  /** Connects music input -> 3D spatial DSP -> analyser -> destination, and exposes shared SFX bus */
  attachGraph: (params: {
    ctx: AudioContext;
    musicInput: AudioNode;
    analyser: AnalyserNode;
  }) => { sfxInput: GainNode | null; masterLimiter: DynamicsCompressorNode | null };
  /** Ensures a standalone SFX bus exists even if music isn't routed through MediaElementSource */
  getSfxDestination: (ctx: AudioContext) => AudioNode;
  setSettings: (next: SpatialAudioSettings) => void;
  getSettings: () => SpatialAudioSettings;
  updateSpatialTracking: (params: {
    parallaxX: number;
    parallaxY: number;
    dragYawRad?: number;
    dragPitchRad?: number;
    timeSec?: number;
  }) => void;
  /** Plays a short, refined binaural chime sweep so users can immediately hear 3D panning */
  playSpatialTestSweep: (volume: number, muted: boolean) => void;
  dispose: () => void;
}

export function createSpatialAudioRuntime(
  initialSettings?: Partial<SpatialAudioSettings>,
): SpatialAudioRuntime {
  let settings = sanitizeSpatialAudioSettings(initialSettings);
  let audioCtx: AudioContext | null = null;
  let graphAttached = false;

  // Music mastering & 3D spatial nodes
  let dryGainNode: GainNode | null = null;
  let wetGainNode: GainNode | null = null;
  let subShelf: BiquadFilterNode | null = null;
  let presencePeak: BiquadFilterNode | null = null;
  let airShelf: BiquadFilterNode | null = null;

  // Mid/Side + Haas + HRTF nodes
  let midGainNode: GainNode | null = null;
  let sideGainNode: GainNode | null = null;
  let haasGainL: GainNode | null = null;
  let haasGainR: GainNode | null = null;
  let directStereoGainNode: GainNode | null = null;
  let hrtfGainNode: GainNode | null = null;
  let hrtfPanner: PannerNode | null = null;
  let reverbSendNode: GainNode | null = null;
  let reverbConvolver: ConvolverNode | null = null;
  let makeupGainNode: GainNode | null = null;
  let masterLimiter: DynamicsCompressorNode | null = null;

  // Shared 3D SFX bus
  let sfxInputNode: GainNode | null = null;
  let sfxReverbSend: GainNode | null = null;
  let lastPoseAtMs = 0;

  function applyTargetsToNodes(immediate = false) {
    if (!audioCtx) return;
    const targets = resolveSpatialDspTargets(settings);
    const now = audioCtx.currentTime;
    const tau = immediate ? 0.008 : 0.045;

    const setParam = (param: AudioParam | undefined | null, val: number) => {
      if (!param) return;
      try {
        param.setTargetAtTime(val, now, tau);
      } catch {
        // Ignore AudioParam scheduling edge cases
      }
    };

    setParam(dryGainNode?.gain, targets.dryGain);
    setParam(wetGainNode?.gain, targets.wetGain);
    setParam(subShelf?.gain, targets.bassDb);
    setParam(presencePeak?.gain, targets.presenceDb);
    setParam(airShelf?.gain, targets.airDb);
    setParam(midGainNode?.gain, targets.midGain);
    setParam(sideGainNode?.gain, targets.sideGain);
    setParam(haasGainL?.gain, targets.haasCrossGain);
    setParam(haasGainR?.gain, targets.haasCrossGain);
    setParam(directStereoGainNode?.gain, targets.directStereoGain);
    setParam(hrtfGainNode?.gain, targets.hrtfBlendGain);
    setParam(reverbSendNode?.gain, targets.reverbSendGain);
    setParam(makeupGainNode?.gain, targets.makeupGain);
    setParam(sfxInputNode?.gain, targets.sfxGain);
    setParam(sfxReverbSend?.gain, targets.isBypassed ? 0.08 : clamp(0.14 + settings.spaceDepth * 0.16, 0.08, 0.34));
  }

  function ensureSfxBus(ctx: AudioContext): GainNode {
    if (sfxInputNode && audioCtx === ctx) return sfxInputNode;
    audioCtx = ctx;
    const bus = ctx.createGain();
    bus.gain.value = resolveSpatialDspTargets(settings).sfxGain;
    sfxInputNode = bus;

    if (!masterLimiter) {
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -2.5;
      lim.knee.value = 12;
      lim.ratio.value = 6;
      lim.attack.value = 0.004;
      lim.release.value = 0.14;
      lim.connect(ctx.destination);
      masterLimiter = lim;
    }

    bus.connect(masterLimiter);

    if (reverbConvolver) {
      const send = ctx.createGain();
      send.gain.value = 0.22;
      bus.connect(send);
      send.connect(reverbConvolver);
      sfxReverbSend = send;
    }
    return bus;
  }

  return {
    attachGraph({ ctx, musicInput, analyser }) {
      if (graphAttached && audioCtx === ctx) {
        return { sfxInput: sfxInputNode, masterLimiter };
      }
      audioCtx = ctx;
      try {
        // 1. Transparent master limiter -> analyser -> destination
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -2.5;
        limiter.knee.value = 12;
        limiter.ratio.value = 6;
        limiter.attack.value = 0.004;
        limiter.release.value = 0.14;
        masterLimiter = limiter;

        const sumBus = ctx.createGain();
        sumBus.gain.value = 1.0;

        // 2. Dry bypass path (clickless A/B compare & Raw/Flat mode)
        const dryGain = ctx.createGain();
        dryGainNode = dryGain;
        musicInput.connect(dryGain);
        dryGain.connect(sumBus);

        // 3. Wet 3D Spatial Mastering Path
        const wetGain = ctx.createGain();
        wetGainNode = wetGain;
        musicInput.connect(wetGain);

        const eqLow = ctx.createBiquadFilter();
        eqLow.type = 'lowshelf';
        eqLow.frequency.value = 72;
        subShelf = eqLow;

        const eqMid = ctx.createBiquadFilter();
        eqMid.type = 'peaking';
        eqMid.frequency.value = 2850;
        eqMid.Q.value = 1.1;
        presencePeak = eqMid;

        const eqAir = ctx.createBiquadFilter();
        eqAir.type = 'highshelf';
        eqAir.frequency.value = 10500;
        airShelf = eqAir;

        wetGain.connect(eqLow);
        eqLow.connect(eqMid);
        eqMid.connect(eqAir);

        // 4. Mid / Side Matrix + Subtle Micro-Haas Spatializer
        const splitter = ctx.createChannelSplitter(2);
        const merger = ctx.createChannelMerger(2);
        eqAir.connect(splitter);

        const midSumL = ctx.createGain();
        const midSumR = ctx.createGain();
        midSumL.gain.value = 0.5;
        midSumR.gain.value = 0.5;
        const midBus = ctx.createGain();
        midGainNode = midBus;
        splitter.connect(midSumL, 0);
        splitter.connect(midSumR, 1);
        midSumL.connect(midBus);
        midSumR.connect(midBus);

        const sidePosL = ctx.createGain();
        const sideNegR = ctx.createGain();
        sidePosL.gain.value = 0.5;
        sideNegR.gain.value = -0.5;
        const sideBus = ctx.createGain();
        sideGainNode = sideBus;
        splitter.connect(sidePosL, 0);
        splitter.connect(sideNegR, 1);
        sidePosL.connect(sideBus);
        sideNegR.connect(sideBus);

        const sideInvert = ctx.createGain();
        sideInvert.gain.value = -1.0;
        sideBus.connect(sideInvert);

        // Reconstruct L' = Mid + Side, R' = Mid - Side
        midBus.connect(merger, 0, 0);
        sideBus.connect(merger, 0, 0);
        midBus.connect(merger, 0, 1);
        sideInvert.connect(merger, 0, 1);

        // Micro-Haas cross-decorrelation (0.42ms & 0.61ms) for headphone out-of-head 3D width
        const haasDelayL = ctx.createDelay(0.01);
        haasDelayL.delayTime.value = 0.00042;
        const haasDelayR = ctx.createDelay(0.01);
        haasDelayR.delayTime.value = 0.00061;
        const hGainL = ctx.createGain();
        const hGainR = ctx.createGain();
        haasGainL = hGainL;
        haasGainR = hGainR;

        sideBus.connect(haasDelayL);
        haasDelayL.connect(hGainL);
        hGainL.connect(merger, 0, 0);

        sideInvert.connect(haasDelayR);
        haasDelayR.connect(hGainR);
        hGainR.connect(merger, 0, 1);

        // 5. Direct Stereo + 3D HRTF Head-Tracked Stage Blend
        const directGain = ctx.createGain();
        directStereoGainNode = directGain;
        merger.connect(directGain);

        const hrtfGain = ctx.createGain();
        hrtfGainNode = hrtfGain;
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 1.6;
        panner.maxDistance = 12;
        panner.rolloffFactor = 0.35;
        panner.positionX.value = 0;
        panner.positionY.value = 0;
        panner.positionZ.value = -2.0;
        hrtfPanner = panner;

        merger.connect(panner);
        panner.connect(hrtfGain);

        // 6. Algorithmic Observatory Convolution Reverb (HPF @ 180Hz so sub-bass stays tight)
        const irData = generateObservatoryImpulseData(ctx.sampleRate, 1.45);
        const irBuf = ctx.createBuffer(2, irData.length, ctx.sampleRate);
        irBuf.copyToChannel(irData.left, 0);
        irBuf.copyToChannel(irData.right, 1);

        const reverbHp = ctx.createBiquadFilter();
        reverbHp.type = 'highpass';
        reverbHp.frequency.value = 180;
        reverbHp.Q.value = 0.7;

        const convolver = ctx.createConvolver();
        convolver.buffer = irBuf;
        convolver.normalize = true;
        reverbConvolver = convolver;

        const reverbSend = ctx.createGain();
        reverbSendNode = reverbSend;
        merger.connect(reverbSend);
        reverbSend.connect(reverbHp);
        reverbHp.connect(convolver);

        // 7. Makeup stage -> sumBus -> masterLimiter -> analyser -> destination
        const makeup = ctx.createGain();
        makeupGainNode = makeup;
        directGain.connect(makeup);
        hrtfGain.connect(makeup);
        convolver.connect(makeup);
        makeup.connect(sumBus);

        sumBus.connect(limiter);
        limiter.connect(analyser);
        analyser.connect(ctx.destination);

        // 8. Shared 3D SFX bus feeding the same Observatory hall & master limiter!
        const sfxBus = ctx.createGain();
        sfxInputNode = sfxBus;
        sfxBus.connect(limiter);

        const sfxSend = ctx.createGain();
        sfxReverbSend = sfxSend;
        sfxBus.connect(sfxSend);
        sfxSend.connect(reverbHp);

        graphAttached = true;
        applyTargetsToNodes(true);
        return { sfxInput: sfxInputNode, masterLimiter: limiter };
      } catch {
        // Safe fallback: wire input straight to analyser -> destination
        try {
          musicInput.connect(analyser);
          analyser.connect(ctx.destination);
        } catch {
          // Ignore
        }
        return { sfxInput: null, masterLimiter: null };
      }
    },

    getSfxDestination(ctx: AudioContext): AudioNode {
      if (sfxInputNode && audioCtx === ctx) return sfxInputNode;
      try {
        return ensureSfxBus(ctx);
      } catch {
        return ctx.destination;
      }
    },

    setSettings(next: SpatialAudioSettings) {
      settings = sanitizeSpatialAudioSettings(next);
      applyTargetsToNodes(false);
    },

    getSettings() {
      return { ...settings };
    },

    updateSpatialTracking({ parallaxX, parallaxY, dragYawRad, dragPitchRad, timeSec }) {
      if (!audioCtx || !hrtfPanner) return;
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (nowMs - lastPoseAtMs < 32) return; // Smooth ~30Hz AudioParam updates
      lastPoseAtMs = nowMs;

      const pose = computeBinauralHeadPose({
        parallaxX,
        parallaxY,
        dragYawRad,
        dragPitchRad,
        headTracking: settings.headTracking && !settings.bypass,
        spaceDepth: settings.bypass ? 0 : settings.spaceDepth,
        timeSec,
      });

      const now = audioCtx.currentTime;
      try {
        hrtfPanner.positionX.setTargetAtTime(pose.pannerX, now, 0.08);
        hrtfPanner.positionY.setTargetAtTime(pose.pannerY, now, 0.08);
        hrtfPanner.positionZ.setTargetAtTime(pose.pannerZ, now, 0.08);
      } catch {
        // Ignore AudioParam errors on older engines
      }
    },

    playSpatialTestSweep(volume: number, muted: boolean) {
      if (muted || volume <= 0.01) return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = audioCtx ?? new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      try {
        const dest = sfxInputNode && audioCtx === ctx ? sfxInputNode : ctx.destination;
        const now = ctx.currentTime;
        const notes = [
          { t: 0, freq: 587.33, x: -2.4, z: -1.4 }, // D5 Left
          { t: 0.14, freq: 880.0, x: 0.0, z: -2.6 }, // A5 Front-Center
          { t: 0.28, freq: 1174.66, x: 2.4, z: -1.4 }, // D6 Right
          { t: 0.44, freq: 1479.98, x: 0.0, z: -1.6 }, // F#6 Overhead shimmer
        ];
        notes.forEach(({ t, freq, x, z }) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          const pan = ctx.createPanner();
          pan.panningModel = 'HRTF';
          pan.positionX.setValueAtTime(x, now + t);
          pan.positionY.setValueAtTime(t > 0.35 ? 1.2 : 0.1, now + t);
          pan.positionZ.setValueAtTime(z, now + t);

          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + t);
          g.gain.setValueAtTime(0.0001, now + t);
          g.gain.exponentialRampToValueAtTime(0.055 * volume, now + t + 0.018);
          g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.52);

          osc.connect(g);
          g.connect(pan);
          pan.connect(dest);
          osc.start(now + t);
          osc.stop(now + t + 0.56);
        });
      } catch {
        // Ignore browser audio errors
      }
    },

    dispose() {
      graphAttached = false;
      dryGainNode = null;
      wetGainNode = null;
      subShelf = null;
      presencePeak = null;
      airShelf = null;
      midGainNode = null;
      sideGainNode = null;
      haasGainL = null;
      haasGainR = null;
      directStereoGainNode = null;
      hrtfGainNode = null;
      hrtfPanner = null;
      reverbSendNode = null;
      reverbConvolver = null;
      makeupGainNode = null;
      masterLimiter = null;
      sfxInputNode = null;
      sfxReverbSend = null;
      audioCtx = null;
    },
  };
}
