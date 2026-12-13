/**
 * Ultra-Low-Latency 300+ BPM Audio Transient & Minigun Kick-Spam Detector.
 *
 * Designed for speedcore / rhythm-boss soundtracks (e.g. FINAL PHASE · Ep.Cin)
 * where consecutive kicks can fire at 240–300+ BPM (4–5 Hz quarter notes) and
 * 16th-note / minigun kick-spam rolls hit 10–20 kicks/sec (50–100ms spacing).
 *
 * Pure DSP module — zero DOM dependencies, 100% unit-testable via node:test.
 */

export interface TransientFrameInput {
  /** Monotonic frame timestamp in seconds */
  nowSec: number;
  /** Clamped frame delta in seconds */
  dt: number;
  /** Low-smoothing FFT frequency byte array (0..255), ideally smoothingTimeConstant <= 0.2 */
  freqData?: Uint8Array | ArrayLike<number> | null;
  /** Optional time-domain waveform byte array (0..255, center=128) for sub-10ms click transients */
  timeData?: Uint8Array | ArrayLike<number> | null;
  /** AudioContext sampleRate for accurate Hz-to-bin mapping (default 48000) */
  sampleRate?: number;
  /** FFT size used by the analyser (default 512) */
  fftSize?: number;
  /** True when live audio is actively playing */
  playing: boolean;
}

export interface TransientTelemetry {
  /** Fast-tracking sub-bass energy (0..1) */
  bass: number;
  /** Mid-range harmonic energy (0..1) */
  mid: number;
  /** High-frequency sheen/cymbal energy (0..1) */
  treble: number;
  /** Razor-sharp kick envelope (0..1), fast decay (~55ms) so 300 BPM kicks never smear */
  kickImpulse: number;
  /** True strictly on frames where a discrete kick onset fired */
  kickFired: boolean;
  /** Monotonic integer count of discrete kick triggers (drives alternating left/right minigun volleys) */
  kickCount: number;
  /** Estimated kicks per second over the last 0.75s sliding window (0..24 Hz) */
  kickRateHz: number;
  /** 0..1 minigun overdrive intensity (ramps when kickRateHz >= 4.2 Hz / 252+ BPM) */
  minigunHeat: number;
  /** Sharp broadband snare / chord-stab impulse (0..1) */
  snareImpulse: number;
  /** True strictly on frames where a heavy snare/drop hit fired */
  snareFired: boolean;
  /** Heavy drop / phase-impact transient (0..1) for sakuga hitstop & camera tilt */
  dropImpact: number;
  /** Aggregate perceptual energy (0..1) */
  energy: number;
}

export interface SyntheticBossInput {
  songTimeSec: number;
  dt: number;
  bpm: number;
  intensity: number;
  calmPiano: boolean;
  playing: boolean;
  /** True during rapid minigun kick-spam windows */
  minigunBurst?: boolean;
}

export interface AudioTransientDetector {
  update: (input: TransientFrameInput) => TransientTelemetry;
  updateSynthetic: (input: SyntheticBossInput) => TransientTelemetry;
  reset: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

const KICK_REFRACTORY_SEC = 0.042; // 42ms -> supports up to 23.8 hits/sec (1,428 BPM)
const SNARE_REFRACTORY_SEC = 0.085;
const KICK_WINDOW_SEC = 0.78;
const MAX_KICK_HISTORY = 32;

export function createAudioTransientDetector(): AudioTransientDetector {
  let prevKickBand = 0;
  let prevClickBand = 0;
  let prevSnareBand = 0;
  let kickFluxEma = 0.04;
  let snareFluxEma = 0.04;
  let prevEnergyEma = 0.15;

  let bass = 0;
  let mid = 0;
  let treble = 0;
  let kickImpulse = 0;
  let snareImpulse = 0;
  let dropImpact = 0;
  let minigunHeat = 0;
  let kickCount = 0;

  let lastKickSec = -10;
  let lastSnareSec = -10;
  let lastSynthStepIdx = -1;
  let lastSynthSnareIdx = -1;

  // Zero-GC circular buffer of kick trigger timestamps
  const kickTimes = new Float64Array(MAX_KICK_HISTORY);
  let kickWriteIdx = 0;
  let kickStored = 0;

  const pushKickTimestamp = (t: number) => {
    kickTimes[kickWriteIdx] = t;
    kickWriteIdx = (kickWriteIdx + 1) % MAX_KICK_HISTORY;
    if (kickStored < MAX_KICK_HISTORY) kickStored++;
  };

  const countRecentKicks = (nowSec: number): number => {
    let count = 0;
    const cutoff = nowSec - KICK_WINDOW_SEC;
    for (let i = 0; i < kickStored; i++) {
      const ts = kickTimes[i];
      if (ts >= cutoff && ts <= nowSec + 0.05) {
        count++;
      }
    }
    return count;
  };

  const reset = () => {
    prevKickBand = 0;
    prevClickBand = 0;
    prevSnareBand = 0;
    kickFluxEma = 0.04;
    snareFluxEma = 0.04;
    prevEnergyEma = 0.15;
    bass = 0;
    mid = 0;
    treble = 0;
    kickImpulse = 0;
    snareImpulse = 0;
    dropImpact = 0;
    minigunHeat = 0;
    kickCount = 0;
    lastKickSec = -10;
    lastSnareSec = -10;
    lastSynthStepIdx = -1;
    lastSynthSnareIdx = -1;
    kickWriteIdx = 0;
    kickStored = 0;
  };

  const decayOnIdle = (dt: number): TransientTelemetry => {
    const kDecay = Math.exp(-dt / 0.09);
    bass *= kDecay;
    mid *= kDecay;
    treble *= kDecay;
    kickImpulse *= Math.exp(-dt / 0.055);
    snareImpulse *= Math.exp(-dt / 0.075);
    dropImpact *= Math.exp(-dt / 0.12);
    minigunHeat *= Math.exp(-dt / 0.25);
    return {
      bass,
      mid,
      treble,
      kickImpulse,
      kickFired: false,
      kickCount,
      kickRateHz: 0,
      minigunHeat,
      snareImpulse,
      snareFired: false,
      dropImpact,
      energy: clamp(bass * 0.52 + mid * 0.30 + treble * 0.18, 0, 1),
    };
  };

  const update = (input: TransientFrameInput): TransientTelemetry => {
    const dt = clamp(Number.isFinite(input.dt) ? input.dt : 0.016, 0.001, 0.06);
    if (!input.playing || !input.freqData || input.freqData.length < 16) {
      return decayOnIdle(dt);
    }

    const nowSec = Number.isFinite(input.nowSec) ? input.nowSec : 0;
    const freq = input.freqData;
    const bins = freq.length;
    const sampleRate = input.sampleRate && input.sampleRate > 8000 ? input.sampleRate : 48000;
    const fftSize = input.fftSize && input.fftSize >= 64 ? input.fftSize : bins * 2;
    const hzPerBin = sampleRate / fftSize;

    const avgBand = (loHz: number, hiHz: number): number => {
      const i0 = clamp(Math.floor(loHz / hzPerBin), 1, bins - 1);
      const i1 = clamp(Math.ceil(hiHz / hzPerBin), i0, bins - 1);
      let sum = 0;
      for (let i = i0; i <= i1; i++) sum += freq[i] || 0;
      return sum / ((i1 - i0 + 1) * 255);
    };

    // Sub/punch kick (35..170Hz), kick beater click (2.2k..5.2kHz), snare body (220..1.8kHz), highs (4k..14kHz)
    const rawSub = avgBand(35, 175);
    const rawClick = avgBand(2200, 5200);
    const rawMid = avgBand(220, 2000);
    const rawHigh = avgBand(4000, 14000);

    // Optional time-domain instantaneous peak excursion (catches razor-sharp 300 BPM speedcore kicks immediately)
    let tdPeak = 0;
    if (input.timeData && input.timeData.length > 0) {
      const td = input.timeData;
      const step = Math.max(1, Math.floor(td.length / 128));
      for (let i = 0; i < td.length; i += step) {
        const dev = Math.abs((td[i] || 128) - 128) / 128;
        if (dev > tdPeak) tdPeak = dev;
      }
    }

    const rawBass = clamp(rawSub * 1.38 + tdPeak * 0.16, 0, 1);
    const rawMidNorm = clamp(rawMid * 1.48, 0, 1);
    const rawTrebNorm = clamp(rawHigh * 1.65, 0, 1);

    // Half-wave rectified spectral flux for razor-sharp onset detection
    const subFlux = Math.max(0, rawSub - prevKickBand);
    const clickFlux = Math.max(0, rawClick - prevClickBand);
    const kickFlux = subFlux * 1.25 + clickFlux * 0.45 + Math.max(0, tdPeak - 0.55) * 0.22;

    const snareBand = rawMid * 0.62 + rawHigh * 0.38;
    const snareFlux = Math.max(0, snareBand - prevSnareBand);

    prevKickBand = rawSub;
    prevClickBand = rawClick;
    prevSnareBand = snareBand;

    // Fast adaptive baseline (tracks rapid minigun rolls without drowning out consecutive kicks)
    const emaAlpha = 1 - Math.exp(-dt * 4.5);
    kickFluxEma += (kickFlux - kickFluxEma) * emaAlpha;
    snareFluxEma += (snareFlux - snareFluxEma) * emaAlpha;

    // Ultra-fast impulse decay (~55ms) so 300 BPM (200ms) and 600 BPM (100ms) kicks separate crisply
    kickImpulse *= Math.exp(-dt / 0.055);
    snareImpulse *= Math.exp(-dt / 0.075);
    dropImpact *= Math.exp(-dt / 0.14);

    // Discrete Kick Onset Gate (42ms refractory -> handles 300 BPM & 16th-note minigun spam!)
    const kickThreshold = Math.max(0.048, kickFluxEma * 1.48 + 0.022);
    let kickFired = false;
    const canFireKick = nowSec - lastKickSec >= KICK_REFRACTORY_SEC;
    if (canFireKick && (kickFlux > kickThreshold || (rawSub > 0.72 && subFlux > 0.032))) {
      kickFired = true;
      lastKickSec = nowSec;
      kickCount++;
      pushKickTimestamp(nowSec);
      const strength = clamp(0.55 + kickFlux * 3.8 + rawSub * 0.32, 0.58, 1);
      kickImpulse = Math.max(kickImpulse, strength);
    }

    // Discrete Snare / Broadband Impact Gate
    const snareThreshold = Math.max(0.062, snareFluxEma * 1.72 + 0.03);
    let snareFired = false;
    if (nowSec - lastSnareSec >= SNARE_REFRACTORY_SEC && snareFlux > snareThreshold && rawMidNorm > 0.25) {
      snareFired = true;
      lastSnareSec = nowSec;
      const strength = clamp(0.5 + snareFlux * 4.4, 0.52, 1);
      snareImpulse = Math.max(snareImpulse, strength);
    }

    // Fast-tracking band envelopes (snappier attack than release)
    const attackRate = 1 - Math.exp(-dt * 34);
    const releaseRate = 1 - Math.exp(-dt * 14);
    bass += (rawBass - bass) * (rawBass > bass ? attackRate : releaseRate);
    mid += (rawMidNorm - mid) * (rawMidNorm > mid ? attackRate : releaseRate);
    treble += (rawTrebNorm - treble) * (rawTrebNorm > treble ? attackRate : releaseRate);

    const instantEnergy = clamp(bass * 0.50 + mid * 0.30 + treble * 0.20, 0, 1);
    const energyJump = Math.max(0, instantEnergy - prevEnergyEma);
    prevEnergyEma += (instantEnergy - prevEnergyEma) * (1 - Math.exp(-dt * 2.2));

    if ((kickFired && snareFired) || energyJump > 0.24 || (kickFired && rawSub > 0.82 && rawHigh > 0.52)) {
      dropImpact = Math.max(dropImpact, clamp(0.68 + energyJump * 1.8, 0.68, 1));
    }

    // Minigun kick-spam rate (kicks/sec in last 0.78s)
    const recentKicks = countRecentKicks(nowSec);
    const kickRateHz = recentKicks / KICK_WINDOW_SEC;
    // >= 4.0 Hz (240 BPM) starts warming up; 10+ Hz (300 BPM 8ths/16ths minigun!) hits full 1.0 overdrive
    const targetHeat = clamp((kickRateHz - 3.6) / 6.8, 0, 1);
    const heatLerp = 1 - Math.exp(-dt * (targetHeat > minigunHeat ? 7.5 : 3.2));
    minigunHeat += (targetHeat - minigunHeat) * heatLerp;

    return {
      bass,
      mid,
      treble,
      kickImpulse,
      kickFired,
      kickCount,
      kickRateHz,
      minigunHeat,
      snareImpulse,
      snareFired,
      dropImpact,
      energy: instantEnergy,
    };
  };

  /**
   * Deterministic 300 BPM-capable synthetic transient clock for preview/fallback mode
   * when Web Audio FFT is unavailable (e.g. file:// or muted headless verification).
   */
  const updateSynthetic = (input: SyntheticBossInput): TransientTelemetry => {
    const dt = clamp(Number.isFinite(input.dt) ? input.dt : 0.016, 0.001, 0.06);
    if (!input.playing) {
      return decayOnIdle(dt);
    }

    const t = Math.max(0, Number.isFinite(input.songTimeSec) ? input.songTimeSec : 0);
    const bpm = clamp(Number.isFinite(input.bpm) ? input.bpm : 180, 60, 360);
    const intensity = clamp(Number.isFinite(input.intensity) ? input.intensity : 0.5, 0.1, 1);

    // During minigunBurst windows (high-intensity speedcore drops), fire 2x or 4x 300 BPM rapid-fire kick rolls!
    const barBeat = (t * bpm) / 60;
    const barIndex = Math.floor(barBeat / 4);
    const inRollWindow =
      !input.calmPiano &&
      Boolean(input.minigunBurst) &&
      (barIndex % 2 === 1 || intensity >= 0.94);
    const subDiv = input.calmPiano ? 0.5 : inRollWindow ? 2.0 : 1.0; // up to 2 kicks/beat -> 600 hits/min (10 Hz) at 300 BPM!
    const stepPos = barBeat * subDiv;
    const stepIdx = Math.floor(stepPos);
    const stepFrac = ((stepPos % 1) + 1) % 1;

    kickImpulse *= Math.exp(-dt / 0.055);
    snareImpulse *= Math.exp(-dt / 0.075);
    dropImpact *= Math.exp(-dt / 0.14);

    let kickFired = false;
    if (stepIdx !== lastSynthStepIdx) {
      lastSynthStepIdx = stepIdx;
      if (!input.calmPiano || stepIdx % 2 === 0) {
        kickFired = true;
        kickCount++;
        pushKickTimestamp(t);
        const accent = stepIdx % 4 === 0 ? 1 : 0.84;
        kickImpulse = Math.max(kickImpulse, clamp((0.42 + intensity * 0.58) * accent, 0.3, 1));
      }
    }

    const snareIdx = Math.floor((barBeat + 1) / 2);
    let snareFired = false;
    if (!input.calmPiano && snareIdx !== lastSynthSnareIdx) {
      lastSynthSnareIdx = snareIdx;
      snareFired = true;
      snareImpulse = Math.max(snareImpulse, clamp(0.48 + intensity * 0.52, 0.48, 1));
      if (snareIdx % 4 === 0 && intensity >= 0.8) {
        dropImpact = Math.max(dropImpact, clamp(0.75 + intensity * 0.25, 0.75, 1));
      }
    }

    const synthKickWave = Math.pow(1 - stepFrac, input.calmPiano ? 3.8 : 2.6) * intensity;
    const targetB = clamp(Math.max(synthKickWave, kickImpulse * 0.9), 0, 1);
    const targetM = clamp((0.28 + 0.34 * Math.abs(Math.sin(t * 3.9))) * intensity + snareImpulse * 0.35, 0, 1);
    const targetT = clamp((0.22 + 0.42 * Math.abs(Math.sin(t * 7.2))) * intensity + (inRollWindow ? 0.24 : 0), 0, 1);

    bass += (targetB - bass) * (1 - Math.exp(-dt * 26));
    mid += (targetM - mid) * (1 - Math.exp(-dt * 20));
    treble += (targetT - treble) * (1 - Math.exp(-dt * 22));

    const recentKicks = countRecentKicks(t);
    const liveRate = recentKicks / KICK_WINDOW_SEC;
    const expectedRate = input.calmPiano ? 0 : (bpm / 60) * subDiv;
    const kickRateHz = Math.max(liveRate, expectedRate * 0.85);
    const targetHeat = input.calmPiano ? 0 : clamp((kickRateHz - 3.6) / 6.2, 0, 1);
    minigunHeat += (targetHeat - minigunHeat) * (1 - Math.exp(-dt * 6.0));

    return {
      bass,
      mid,
      treble,
      kickImpulse,
      kickFired,
      kickCount,
      kickRateHz,
      minigunHeat,
      snareImpulse,
      snareFired,
      dropImpact,
      energy: clamp(bass * 0.50 + mid * 0.30 + treble * 0.20, 0, 1),
    };
  };

  return {
    update,
    updateSynthetic,
    reset,
  };
}
