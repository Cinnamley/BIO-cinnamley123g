/**
 * Pure, zero-allocation silky audio wave solver for the bottom timeline dock.
 * Replaces blocky vertical spectrum bars with a fluid dual-strand harmonic ribbon
 * driven by real time-domain audio samples and bass/mid/high energy envelopes.
 */

export const DOCK_WAVE_POINTS = 72;

export interface DockWaveInput {
  outPrimary: Float32Array;
  outEcho: Float32Array;
  scratch: Float32Array;
  timeData: Uint8Array | null;
  bass: number;
  mid: number;
  high: number;
  playing: boolean;
  stalled: boolean;
  timeSec: number;
  dt: number;
}

function clampVal(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function findRisingZeroCrossing(timeData: Uint8Array): number {
  const limit = Math.min(128, timeData.length - 1);
  for (let i = 1; i < limit; i++) {
    if (timeData[i - 1] < 128 && timeData[i] >= 128) {
      return i;
    }
  }
  return 0;
}

/**
 * Updates `outPrimary` and `outEcho` in-place with normalized displacements in [-1, 1].
 * Both endpoints (index 0 and length - 1) are guaranteed to equal 0 for seamless edge tapering.
 */
export function computeDockWaveSamples(input: DockWaveInput): void {
  const {
    outPrimary,
    outEcho,
    scratch,
    timeData,
    playing,
    stalled,
    timeSec,
  } = input;

  const n = outPrimary.length;
  if (n < 3 || outEcho.length < n || scratch.length < n) return;

  const dt = clampVal(input.dt, 0, 0.12);
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const active = Boolean(playing && !stalled);

  const bassE = active ? clampVal(input.bass, 0, 1.4) : 0;
  const midE = active ? clampVal(input.mid, 0, 1.4) : 0;
  const highE = active ? clampVal(input.high, 0, 1.4) : 0;

  const hasTimeData = Boolean(active && timeData && timeData.length >= 64);
  const zcOffset = hasTimeData && timeData ? findRisingZeroCrossing(timeData) : 0;
  const pcmSpan = hasTimeData && timeData ? Math.max(32, Math.min(220, timeData.length - zcOffset - 6)) : 0;

  scratch[0] = 0;
  scratch[n - 1] = 0;

  for (let i = 1; i < n - 1; i++) {
    const u = i / (n - 1);
    const win = Math.pow(Math.sin(Math.PI * u), 1.65);

    if (active) {
      const c1 = Math.sin(u * Math.PI * 3.0 - t * 3.1) * (0.28 + bassE * 0.56);
      const c2 = Math.sin(u * Math.PI * 5.6 + t * 4.3) * (0.13 + midE * 0.34);
      const c3 = Math.sin(u * Math.PI * 9.2 - t * 6.1) * (0.04 + highE * 0.16);
      const harmonic = (c1 + c2 + c3) * 0.72;

      let raw = harmonic;
      if (hasTimeData && timeData) {
        const centerIdx = zcOffset + Math.floor(u * pcmSpan);
        const idx0 = Math.max(0, centerIdx - 2);
        const idx1 = Math.max(0, centerIdx - 1);
        const idx2 = Math.min(timeData.length - 1, centerIdx);
        const idx3 = Math.min(timeData.length - 1, centerIdx + 1);
        const idx4 = Math.min(timeData.length - 1, centerIdx + 2);
        const avg = (timeData[idx0] + timeData[idx1] + timeData[idx2] + timeData[idx3] + timeData[idx4]) * 0.2;
        const pcmNorm = (avg - 128) / 128;
        const pcmSoft = Math.tanh(pcmNorm * 1.45);
        raw = harmonic * 0.68 + pcmSoft * 0.42;
      }

      scratch[i] = clampVal(raw * win, -1, 1);
    } else {
      const idleWave = Math.sin(u * Math.PI * 2.4 - t * 1.35) * 0.12 * win;
      scratch[i] = clampVal(idleWave, -1, 1);
    }
  }

  const primaryAlpha = clampVal(dt * 14, 0.08, 1);
  const echoAlpha = clampVal(dt * 10, 0.06, 1);

  outPrimary[0] = 0;
  outPrimary[n - 1] = 0;
  outEcho[0] = 0;
  outEcho[n - 1] = 0;

  for (let i = 1; i < n - 1; i++) {
    const u = i / (n - 1);
    const win = Math.pow(Math.sin(Math.PI * u), 1.65);

    // 3-tap spatial smoothing keeps the curve liquid-smooth with zero jaggedness
    const smoothedTarget = clampVal(
      scratch[i - 1] * 0.22 + scratch[i] * 0.56 + scratch[i + 1] * 0.22,
      -1,
      1,
    );
    const nextPrimary = outPrimary[i] + (smoothedTarget - outPrimary[i]) * primaryAlpha;
    outPrimary[i] = clampVal(nextPrimary, -1, 1);

    const echoTarget = active
      ? clampVal(
          (Math.sin(u * Math.PI * 2.6 + t * 2.35) * (0.20 + bassE * 0.34) +
            Math.sin(u * Math.PI * 5.0 - t * 3.55) * (0.10 + midE * 0.22)) *
            win *
            0.62 -
            outPrimary[i] * 0.22,
          -1,
          1,
        )
      : clampVal(Math.sin(u * Math.PI * 2.0 + t * 1.05) * 0.08 * win, -1, 1);

    const nextEcho = outEcho[i] + (echoTarget - outEcho[i]) * echoAlpha;
    outEcho[i] = clampVal(nextEcho, -1, 1);
  }
}
