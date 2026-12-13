/**
 * Ep.Custom 2 ("Ethereal Winter") Procedural 3D Orbital Cinema SFX Engine.
 *
 * Pure timeline cue scheduling & continuous ambient bed envelopes are decoupled from
 * Web Audio synthesis so every supernova detonation, planetoid flyby, hull breach,
 * atmospheric re-entry plunge, and ground-level sonic boom is unit-testable.
 */

import { computeOrbitalExplosionState } from './orbitalExplosionMath';

export type Custom2SfxCueId =
  | 'breath-riser'
  | 'ignition-boom'
  | 'broadside-whoosh'
  | 'planetoid-pass'
  | 'stellar-chime'
  | 'fade-spool'
  | 'climax-detonation'
  | 'engine-breach'
  | 'reentry-entry-crack'
  | 'sonic-boom-ground'
  | 'winter-coda-bell';

export interface Custom2SfxCueSpec {
  id: Custom2SfxCueId;
  timeSec: number;
  label: string;
  /** Stereo/3D azimuth pan (-1 left .. +1 right) */
  pan: number;
}

export const CUSTOM2_SFX_CUES: readonly Custom2SfxCueSpec[] = [
  { id: 'breath-riser', timeSec: 25.4, label: 'Pre-ignition vacuum draw', pan: 0 },
  { id: 'ignition-boom', timeSec: 27.46, label: 'Supernova detonation I', pan: 0.08 },
  { id: 'broadside-whoosh', timeSec: 38.3, label: 'Mach-25 broadside flyby', pan: -0.55 },
  { id: 'planetoid-pass', timeSec: 44.8, label: 'Close minor planetoid pass', pan: 0.62 },
  { id: 'stellar-chime', timeSec: 52.26, label: 'The Stellar Sky opening chime', pan: 0 },
  { id: 'fade-spool', timeSec: 73.72, label: 'Ventral turbine overdrive spool', pan: -0.18 },
  { id: 'climax-detonation', timeSec: 96.08, label: 'Relativistic supernova climax', pan: 0 },
  { id: 'engine-breach', timeSec: 112.0, label: 'Port engine breach & hull stress', pan: -0.68 },
  { id: 'reentry-entry-crack', timeSec: 122.0, label: 'ELOXSPHERE atmospheric interface', pan: 0.12 },
  { id: 'sonic-boom-ground', timeSec: 148.15, label: 'Ground-view double sonic boom', pan: -0.25 },
  { id: 'winter-coda-bell', timeSec: 163.0, label: 'Ethereal Winter frost coda', pan: 0 },
] as const;

export interface Custom2SfxSchedulerState {
  lastSongTimeSec: number;
  firedIds: Set<Custom2SfxCueId>;
  lastShockCycle: number;
}

export interface Custom2ContinuousBeds {
  /** Ion drive / cockpit hull sub-hum (0..1) */
  engineHumGain: number;
  /** Ion drive pitch frequency in Hz */
  enginePitchHz: number;
  /** Atmospheric re-entry bow-shock plasma roar (0..1) */
  reentryRoarGain: number;
  /** Re-entry bandpass center frequency in Hz */
  reentryFilterHz: number;
  /** Frozen ELOXSPHERE winter wind bed (0..1) */
  winterWindGain: number;
  /** Interior cabin low-pass cutoff (tighter & warmer inside cockpit POV) */
  cabinLowpassHz: number;
  /** Hull damage crackling / sputter probability factor (0..1) */
  damageCrackleLevel: number;
}

export interface Custom2SfxFrameResult {
  triggeredCues: Custom2SfxCueId[];
  triggerShockwavePulse: boolean;
  beds: Custom2ContinuousBeds;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

export function createCustom2SfxSchedulerState(): Custom2SfxSchedulerState {
  return {
    lastSongTimeSec: -1,
    firedIds: new Set<Custom2SfxCueId>(),
    lastShockCycle: -1,
  };
}

export function resetCustom2SfxScheduler(state: Custom2SfxSchedulerState): void {
  state.lastSongTimeSec = -1;
  state.firedIds.clear();
  state.lastShockCycle = -1;
}

/**
 * Pure continuous bed solver driven by `computeOrbitalExplosionState`.
 */
export function computeCustom2ContinuousBeds(params: {
  songTimeSec: number;
  playing: boolean;
  bass: number;
  isCockpitPov: boolean;
}): Custom2ContinuousBeds {
  if (!params.playing) {
    return {
      engineHumGain: 0,
      enginePitchHz: 60,
      reentryRoarGain: 0,
      reentryFilterHz: 420,
      winterWindGain: 0,
      cabinLowpassHz: params.isCockpitPov ? 1150 : 14000,
      damageCrackleLevel: 0,
    };
  }

  const orb = computeOrbitalExplosionState({
    songTimeSec: params.songTimeSec,
    timeSec: params.songTimeSec,
    bass: params.bass,
    kickImpulse: params.bass * 0.5,
    playing: true,
    isCockpitPov: params.isCockpitPov,
  });

  const t = Math.max(0, Number.isFinite(params.songTimeSec) ? params.songTimeSec : 0);
  const freeze = orb.memoryFreezeFactor;
  // Ion engine hum softens and pitches down smoothly during temporal memory freeze, fading out in ground view
  const inSpaceFlight = orb.isGroundView ? 0 : t >= 163 ? 0 : 1;
  const engineHumGain = clamp(
    inSpaceFlight *
      (0.18 + orb.thrusterGlow * 0.24 + (params.isCockpitPov ? 0.14 : 0)) *
      (1 - orb.damageIntensity * 0.35) *
      (1 - freeze * 0.56),
    0,
    0.72,
  );
  const enginePitchHz = clamp(
    56 + orb.thrusterGlow * 18 + (orb.phase === 'fade-build' ? 14 : 0) - orb.damageIntensity * 12 - freeze * 16,
    36,
    112,
  );

  // Re-entry bow-shock plasma roar peaks during Cut 7 orbital plunge (122..148s) and suspends gently in Wave 1 memory freeze
  const groundAtten = orb.isGroundView ? 0.32 : 1.0;
  const reentryRoarGain = clamp(orb.reentryIntensity * 0.78 * groundAtten * (1 - freeze * 0.48), 0, 0.85);
  const reentryFilterHz = params.isCockpitPov
    ? clamp(320 + orb.reentryIntensity * 340, 260, 740)
    : orb.isGroundView
      ? clamp(240 + orb.reentryIntensity * 280, 220, 620)
      : clamp(460 + orb.reentryIntensity * 680, 380, 1320);

  // Crisp frozen wind sweeps across ELOXSPHERE in Cut 8 & Winter Coda
  const winterWindGain =
    orb.isGroundView || orb.phase === 'winter-coda'
      ? clamp(0.28 + (orb.phase === 'winter-coda' ? 0.24 : 0.14), 0, 0.56)
      : orb.phase === 'stellar-sky'
        ? 0.12
        : 0;

  // Cockpit POV wraps exterior beds inside pressurized cabin; memory freeze adds a dreamy suspended acoustic veil
  const baseCabinLp = params.isCockpitPov ? 980 : orb.isGroundView ? 4200 : 15500;
  const freezeTargetLp = params.isCockpitPov ? 680 : 1850;
  const cabinLowpassHz = baseCabinLp + (freezeTargetLp - baseCabinLp) * freeze;
  const damageCrackleLevel = orb.isGroundView
    ? orb.damageIntensity * 0.15
    : clamp(orb.damageIntensity * 0.85, 0, 0.9);

  return {
    engineHumGain,
    enginePitchHz,
    reentryRoarGain,
    reentryFilterHz,
    winterWindGain,
    cabinLowpassHz,
    damageCrackleLevel,
  };
}

/**
 * Pure frame evaluator that resolves which discrete Custom 2 SFX cues should fire
 * between `lastSongTimeSec` and `songTimeSec`, handling seeks & loop wraps cleanly.
 */
export function evaluateCustom2SfxFrame(
  scheduler: Custom2SfxSchedulerState,
  params: {
    songTimeSec: number;
    playing: boolean;
    bass: number;
    isCockpitPov: boolean;
  },
): Custom2SfxFrameResult {
  const t = Math.max(0, Number.isFinite(params.songTimeSec) ? params.songTimeSec : 0);
  const beds = computeCustom2ContinuousBeds(params);

  if (!params.playing) {
    scheduler.lastSongTimeSec = t;
    return { triggeredCues: [], triggerShockwavePulse: false, beds };
  }

  const prev = scheduler.lastSongTimeSec;
  const isFirstFrame = prev < 0;
  const jumpedBackward = !isFirstFrame && t < prev - 0.15;
  const jumpedForwardFar = !isFirstFrame && t - prev > 1.35;

  if (isFirstFrame || jumpedBackward || jumpedForwardFar) {
    // Re-sync cleanly on seek without firing a wall of stale past cues
    scheduler.firedIds.clear();
    for (const cue of CUSTOM2_SFX_CUES) {
      if (cue.timeSec < t - 0.12) {
        scheduler.firedIds.add(cue.id);
      }
    }
    scheduler.lastSongTimeSec = t;
    scheduler.lastShockCycle = -1;
    return { triggeredCues: [], triggerShockwavePulse: false, beds };
  }

  const triggeredCues: Custom2SfxCueId[] = [];
  for (const cue of CUSTOM2_SFX_CUES) {
    if (
      !scheduler.firedIds.has(cue.id) &&
      cue.timeSec >= prev - 0.05 &&
      cue.timeSec <= t + 0.03
    ) {
      scheduler.firedIds.add(cue.id);
      triggeredCues.push(cue.id);
    }
  }

  // Subtle repeating shockwave pressure pulse during active supernova blasts (Cut 2/3 & Cut 6)
  let triggerShockwavePulse = false;
  if (t >= 30.6 && t < 51.0) {
    const cycleIdx = Math.floor((t - 27.46) / 3.2);
    if (cycleIdx > 0 && cycleIdx !== scheduler.lastShockCycle) {
      scheduler.lastShockCycle = cycleIdx;
      triggerShockwavePulse = true;
    }
  } else if (t >= 99.1 && t < 121.0) {
    const cycleIdx = 100 + Math.floor((t - 96.08) / 3.1);
    if (cycleIdx > 100 && cycleIdx !== scheduler.lastShockCycle) {
      scheduler.lastShockCycle = cycleIdx;
      triggerShockwavePulse = true;
    }
  } else {
    scheduler.lastShockCycle = -1;
  }

  scheduler.lastSongTimeSec = t;
  return { triggeredCues, triggerShockwavePulse, beds };
}

export interface Custom2SfxEngine {
  update: (params: {
    ctx: AudioContext | null;
    destination: AudioNode | null;
    active: boolean;
    playing: boolean;
    songTimeSec: number;
    bass: number;
    volume: number;
    muted: boolean;
    sfxEnabled: boolean;
    isCockpitPov: boolean;
  }) => void;
  reset: () => void;
  /** Trigger an instant preview detonation/flyby cue (e.g. from Audio Studio preview) */
  triggerCuePreview: (
    ctx: AudioContext,
    destination: AudioNode,
    cueId: Custom2SfxCueId,
    volume: number,
  ) => void;
  dispose: () => void;
}

/**
 * Procedural Web Audio synthesizer for Ep.Custom 2 ("Ethereal Winter").
 * All noise buffers are created once per AudioContext and all continuous beds use
 * clickless `setTargetAtTime` envelopes.
 */
export function createCustom2SfxEngine(): Custom2SfxEngine {
  const scheduler = createCustom2SfxSchedulerState();
  let audioCtx: AudioContext | null = null;
  let pinkNoiseBuf: AudioBuffer | null = null;
  let whiteNoiseBuf: AudioBuffer | null = null;

  // Continuous bed nodes
  let bedsInited = false;
  let bedMasterLp: BiquadFilterNode | null = null;
  let engineOscA: OscillatorNode | null = null;
  let engineOscB: OscillatorNode | null = null;
  let engineGain: GainNode | null = null;
  let reentryNoise: AudioBufferSourceNode | null = null;
  let reentryFilter: BiquadFilterNode | null = null;
  let reentryGain: GainNode | null = null;
  let windNoise: AudioBufferSourceNode | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let windGain: GainNode | null = null;
  let lastCrackleAtMs = 0;

  function ensureBuffers(ctx: AudioContext) {
    if (audioCtx === ctx && pinkNoiseBuf && whiteNoiseBuf) return;
    audioCtx = ctx;
    const sr = ctx.sampleRate;
    const len = sr * 3;

    const pBuf = ctx.createBuffer(2, len, sr);
    const wBuf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const pOut = pBuf.getChannelData(ch);
      const wOut = wBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        wOut[i] = w;
        // Paul Kellet pink-noise approximation for warm cinematic plasma & shockwaves
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        pOut[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    pinkNoiseBuf = pBuf;
    whiteNoiseBuf = wBuf;
  }

  function ensureBeds(ctx: AudioContext, destination: AudioNode) {
    ensureBuffers(ctx);
    if (bedsInited && audioCtx === ctx) return;
    try {
      const masterLp = ctx.createBiquadFilter();
      masterLp.type = 'lowpass';
      masterLp.frequency.value = 14000;
      masterLp.Q.value = 0.7;
      masterLp.connect(destination);
      bedMasterLp = masterLp;

      // 1. ASTRA-0 dual-detuned warm ion turbine hum
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.value = 60;
      oscB.frequency.value = 120.4;
      const engLp = ctx.createBiquadFilter();
      engLp.type = 'lowpass';
      engLp.frequency.value = 220;
      const engG = ctx.createGain();
      engG.gain.value = 0;
      oscA.connect(engLp);
      oscB.connect(engLp);
      engLp.connect(engG);
      engG.connect(masterLp);
      oscA.start();
      oscB.start();
      engineOscA = oscA;
      engineOscB = oscB;
      engineGain = engG;

      // 2. Atmospheric re-entry bow-shock plasma roar
      const rSrc = ctx.createBufferSource();
      rSrc.buffer = pinkNoiseBuf;
      rSrc.loop = true;
      const rBp = ctx.createBiquadFilter();
      rBp.type = 'bandpass';
      rBp.frequency.value = 460;
      rBp.Q.value = 0.75;
      const rG = ctx.createGain();
      rG.gain.value = 0;
      rSrc.connect(rBp);
      rBp.connect(rG);
      rG.connect(masterLp);
      rSrc.start();
      reentryNoise = rSrc;
      reentryFilter = rBp;
      reentryGain = rG;

      // 3. Frozen ELOXSPHERE winter wind
      const wSrc = ctx.createBufferSource();
      wSrc.buffer = whiteNoiseBuf;
      wSrc.loop = true;
      const wBp = ctx.createBiquadFilter();
      wBp.type = 'bandpass';
      wBp.frequency.value = 920;
      wBp.Q.value = 2.6;
      const wG = ctx.createGain();
      wG.gain.value = 0;
      wSrc.connect(wBp);
      wBp.connect(wG);
      wG.connect(masterLp);
      wSrc.start();
      windNoise = wSrc;
      windFilter = wBp;
      windGain = wG;

      bedsInited = true;
    } catch {
      // Ignore Web Audio init errors
    }
  }

  function createStereoPanner(ctx: AudioContext, panVal: number): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(panVal, -1, 1);
      return p;
    }
    const g = ctx.createGain();
    g.gain.value = 1;
    return g;
  }

  function synthOneShot(
    ctx: AudioContext,
    dest: AudioNode,
    cueId: Custom2SfxCueId,
    vol: number,
  ) {
    ensureBuffers(ctx);
    const now = ctx.currentTime;
    const v = clamp(vol, 0, 1.4);
    if (v <= 0.01) return;

    try {
      switch (cueId) {
        case 'breath-riser': {
          // Vacuum pre-ignition air pull + glassy upward harmonic tension
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = pinkNoiseBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 1.6;
          bp.frequency.setValueAtTime(160, now);
          bp.frequency.exponentialRampToValueAtTime(1450, now + 1.85);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.11 * v, now + 1.75);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.98);
          nSrc.connect(bp);
          bp.connect(g);
          g.connect(dest);
          nSrc.start(now);
          nSrc.stop(now + 2.02);
          break;
        }

        case 'ignition-boom':
        case 'climax-detonation': {
          const heavy = cueId === 'climax-detonation' ? 1.2 : 1.0;
          // 1. Seismic relativistic sub-bass drop
          const sub = ctx.createOscillator();
          const subG = ctx.createGain();
          sub.type = 'sine';
          sub.frequency.setValueAtTime(heavy > 1 ? 128 : 110, now);
          sub.frequency.exponentialRampToValueAtTime(24, now + 1.65);
          subG.gain.setValueAtTime(0.0001, now);
          subG.gain.exponentialRampToValueAtTime(0.28 * v * heavy, now + 0.018);
          subG.gain.exponentialRampToValueAtTime(0.0001, now + 2.15);
          sub.connect(subG);
          subG.connect(dest);
          sub.start(now);
          sub.stop(now + 2.2);

          // 2. Plasma shockwave blast tail
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = pinkNoiseBuf;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(4200, now);
          lp.frequency.exponentialRampToValueAtTime(140, now + 1.9);
          const nG = ctx.createGain();
          nG.gain.setValueAtTime(0.0001, now);
          nG.gain.exponentialRampToValueAtTime(0.22 * v * heavy, now + 0.014);
          nG.gain.exponentialRampToValueAtTime(0.0001, now + 2.05);
          nSrc.connect(lp);
          lp.connect(nG);
          nG.connect(dest);
          nSrc.start(now);
          nSrc.stop(now + 2.1);
          break;
        }

        case 'broadside-whoosh':
        case 'planetoid-pass': {
          const isLeftToRight = cueId === 'broadside-whoosh';
          const dur = isLeftToRight ? 1.05 : 0.72;
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = pinkNoiseBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 1.9;
          bp.frequency.setValueAtTime(isLeftToRight ? 240 : 420, now);
          bp.frequency.exponentialRampToValueAtTime(isLeftToRight ? 1750 : 1280, now + dur * 0.42);
          bp.frequency.exponentialRampToValueAtTime(190, now + dur);

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime((isLeftToRight ? 0.16 : 0.13) * v, now + dur * 0.42);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

          const panNode = createStereoPanner(ctx, isLeftToRight ? -0.82 : 0.85);
          if ('pan' in panNode) {
            const p = (panNode as StereoPannerNode).pan;
            p.setValueAtTime(isLeftToRight ? -0.82 : 0.85, now);
            p.linearRampToValueAtTime(isLeftToRight ? 0.82 : -0.85, now + dur);
          }

          nSrc.connect(bp);
          bp.connect(g);
          g.connect(panNode);
          panNode.connect(dest);
          nSrc.start(now);
          nSrc.stop(now + dur + 0.06);
          break;
        }

        case 'stellar-chime':
        case 'winter-coda-bell': {
          // Subtle velvet temporal-deceleration sub-drop as time slows down for the memory constellation
          const dropOsc = ctx.createOscillator();
          const dropG = ctx.createGain();
          dropOsc.type = 'sine';
          dropOsc.frequency.setValueAtTime(cueId === 'stellar-chime' ? 96 : 78, now);
          dropOsc.frequency.exponentialRampToValueAtTime(32, now + 1.45);
          dropG.gain.setValueAtTime(0.0001, now);
          dropG.gain.exponentialRampToValueAtTime((cueId === 'stellar-chime' ? 0.11 : 0.075) * v, now + 0.08);
          dropG.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
          dropOsc.connect(dropG);
          dropG.connect(dest);
          dropOsc.start(now);
          dropOsc.stop(now + 1.62);

          const freqs = cueId === 'winter-coda-bell' ? [1174.66, 1760.0, 2349.32] : [587.33, 880.0, 1318.51];
          freqs.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const pan = createStereoPanner(ctx, (idx - 1) * 0.42);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now + idx * 0.08);
            g.gain.setValueAtTime(0.0001, now + idx * 0.08);
            g.gain.exponentialRampToValueAtTime(0.042 * v, now + idx * 0.08 + 0.04);
            g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 1.8);
            osc.connect(g);
            g.connect(pan);
            pan.connect(dest);
            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 1.9);
          });
          break;
        }

        case 'fade-spool': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(320, now);
          lp.frequency.exponentialRampToValueAtTime(1400, now + 1.4);
          osc.frequency.setValueAtTime(118, now);
          osc.frequency.exponentialRampToValueAtTime(340, now + 1.45);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.065 * v, now + 0.9);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
          osc.connect(lp);
          lp.connect(g);
          g.connect(dest);
          osc.start(now);
          osc.stop(now + 1.7);
          break;
        }

        case 'engine-breach': {
          // Port-side metallic tear + electrical arc crackles + 2 clinical cockpit caution pings
          const pan = createStereoPanner(ctx, -0.68);
          pan.connect(dest);

          const tear = ctx.createBufferSource();
          tear.buffer = whiteNoiseBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2200, now);
          bp.frequency.exponentialRampToValueAtTime(340, now + 0.55);
          bp.Q.value = 2.4;
          const tG = ctx.createGain();
          tG.gain.setValueAtTime(0.0001, now);
          tG.gain.exponentialRampToValueAtTime(0.18 * v, now + 0.012);
          tG.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
          tear.connect(bp);
          bp.connect(tG);
          tG.connect(pan);
          tear.start(now);
          tear.stop(now + 0.66);

          // Restrained clinical cockpit caution double-ping
          [0.18, 0.44].forEach((offset) => {
            const ping = ctx.createOscillator();
            const pG = ctx.createGain();
            ping.type = 'sine';
            ping.frequency.setValueAtTime(1480, now + offset);
            pG.gain.setValueAtTime(0.0001, now + offset);
            pG.gain.exponentialRampToValueAtTime(0.036 * v, now + offset + 0.01);
            pG.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.14);
            ping.connect(pG);
            pG.connect(pan);
            ping.start(now + offset);
            ping.stop(now + offset + 0.16);
          });
          break;
        }

        case 'reentry-entry-crack': {
          // Aerodynamic shock interface slam + ignition swoosh
          const thump = ctx.createOscillator();
          const tG = ctx.createGain();
          thump.type = 'sine';
          thump.frequency.setValueAtTime(92, now);
          thump.frequency.exponentialRampToValueAtTime(28, now + 0.45);
          tG.gain.setValueAtTime(0.0001, now);
          tG.gain.exponentialRampToValueAtTime(0.2 * v, now + 0.016);
          tG.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
          thump.connect(tG);
          tG.connect(dest);
          thump.start(now);
          thump.stop(now + 0.56);

          const air = ctx.createBufferSource();
          air.buffer = pinkNoiseBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1600, now);
          bp.frequency.exponentialRampToValueAtTime(420, now + 0.9);
          const aG = ctx.createGain();
          aG.gain.setValueAtTime(0.0001, now);
          aG.gain.exponentialRampToValueAtTime(0.16 * v, now + 0.06);
          aG.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
          air.connect(bp);
          bp.connect(aG);
          aG.connect(dest);
          air.start(now);
          air.stop(now + 1.1);
          break;
        }

        case 'sonic-boom-ground': {
          // Authentic overhead N-wave double sonic boom across the frozen ELOXSPHERE sky
          [0, 0.11].forEach((offset, idx) => {
            const boom = ctx.createOscillator();
            const bG = ctx.createGain();
            boom.type = 'sine';
            boom.frequency.setValueAtTime(idx === 0 ? 84 : 68, now + offset);
            boom.frequency.exponentialRampToValueAtTime(22, now + offset + 0.55);
            bG.gain.setValueAtTime(0.0001, now + offset);
            bG.gain.exponentialRampToValueAtTime((idx === 0 ? 0.24 : 0.19) * v, now + offset + 0.012);
            bG.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.72);
            boom.connect(bG);
            bG.connect(dest);
            boom.start(now + offset);
            boom.stop(now + offset + 0.78);
          });

          const thunder = ctx.createBufferSource();
          thunder.buffer = pinkNoiseBuf;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(980, now);
          lp.frequency.exponentialRampToValueAtTime(120, now + 2.2);
          const thG = ctx.createGain();
          thG.gain.setValueAtTime(0.0001, now);
          thG.gain.exponentialRampToValueAtTime(0.18 * v, now + 0.03);
          thG.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
          thunder.connect(lp);
          lp.connect(thG);
          thG.connect(dest);
          thunder.start(now);
          thunder.stop(now + 2.35);
          break;
        }
      }
    } catch {
      // Never throw from Web Audio synthesis
    }
  }

  function synthShockwavePulse(ctx: AudioContext, dest: AudioNode, vol: number) {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.exponentialRampToValueAtTime(26, now + 0.55);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.095 * vol, now + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.66);
    } catch {
      // Ignore
    }
  }

  function synthDamageSpark(ctx: AudioContext, dest: AudioNode, vol: number) {
    if (!whiteNoiseBuf) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2600 + Math.random() * 2400;
      hp.Q.value = 3.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.045 * vol, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      const pan = createStereoPanner(ctx, -0.7 + Math.random() * 0.5);
      src.connect(hp);
      hp.connect(g);
      g.connect(pan);
      pan.connect(dest);
      src.start(now, Math.random() * 1.5, 0.08);
    } catch {
      // Ignore
    }
  }

  function silenceBeds(ctx: AudioContext | null) {
    if (!ctx || !bedsInited) return;
    const now = ctx.currentTime;
    try {
      engineGain?.gain.setTargetAtTime(0, now, 0.06);
      reentryGain?.gain.setTargetAtTime(0, now, 0.06);
      windGain?.gain.setTargetAtTime(0, now, 0.06);
    } catch {
      // Ignore
    }
  }

  return {
    update({
      ctx,
      destination,
      active,
      playing,
      songTimeSec,
      bass,
      volume,
      muted,
      sfxEnabled,
      isCockpitPov,
    }) {
      if (!active || !ctx || !destination || muted || !sfxEnabled || volume <= 0.01) {
        silenceBeds(ctx);
        if (!active) resetCustom2SfxScheduler(scheduler);
        return;
      }

      if (ctx.state === 'suspended') {
        // Don't spam audio nodes while suspended before user gesture
        silenceBeds(ctx);
        return;
      }

      ensureBeds(ctx, destination);

      const frame = evaluateCustom2SfxFrame(scheduler, {
        songTimeSec,
        playing,
        bass,
        isCockpitPov,
      });

      const now = ctx.currentTime;
      const vol = clamp(volume, 0, 1.2);
      try {
        bedMasterLp?.frequency.setTargetAtTime(frame.beds.cabinLowpassHz, now, 0.09);
        engineOscA?.frequency.setTargetAtTime(frame.beds.enginePitchHz, now, 0.12);
        engineOscB?.frequency.setTargetAtTime(frame.beds.enginePitchHz * 2.01, now, 0.12);
        engineGain?.gain.setTargetAtTime(frame.beds.engineHumGain * 0.055 * vol, now, 0.12);

        reentryFilter?.frequency.setTargetAtTime(frame.beds.reentryFilterHz, now, 0.1);
        reentryGain?.gain.setTargetAtTime(frame.beds.reentryRoarGain * 0.14 * vol, now, 0.12);

        const windDriftHz = 780 + Math.sin(songTimeSec * 0.55) * 260;
        windFilter?.frequency.setTargetAtTime(windDriftHz, now, 0.16);
        windGain?.gain.setTargetAtTime(frame.beds.winterWindGain * 0.065 * vol, now, 0.16);
      } catch {
        // Ignore AudioParam timing quirks
      }

      for (const cueId of frame.triggeredCues) {
        synthOneShot(ctx, destination, cueId, vol);
      }
      if (frame.triggerShockwavePulse) {
        synthShockwavePulse(ctx, destination, vol);
      }

      // Intermittent hull damage electrical arcs during breach & atmospheric plunge
      if (playing && frame.beds.damageCrackleLevel > 0.25) {
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (nowMs - lastCrackleAtMs > 520 && Math.random() < frame.beds.damageCrackleLevel * 0.14) {
          lastCrackleAtMs = nowMs;
          synthDamageSpark(ctx, destination, vol);
        }
      }
    },

    reset() {
      resetCustom2SfxScheduler(scheduler);
      silenceBeds(audioCtx);
    },

    triggerCuePreview(ctx, destination, cueId, volume) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      synthOneShot(ctx, destination, cueId, volume);
    },

    dispose() {
      silenceBeds(audioCtx);
      try {
        engineOscA?.stop();
        engineOscB?.stop();
        reentryNoise?.stop();
        windNoise?.stop();
      } catch {
        // Ignore already-stopped nodes
      }
      bedsInited = false;
      bedMasterLp = null;
      engineOscA = null;
      engineOscB = null;
      engineGain = null;
      reentryNoise = null;
      reentryFilter = null;
      reentryGain = null;
      windNoise = null;
      windFilter = null;
      windGain = null;
      pinkNoiseBuf = null;
      whiteNoiseBuf = null;
      audioCtx = null;
    },
  };
}
