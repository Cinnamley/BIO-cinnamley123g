/**
 * Ep.Custom 3 ("Binary Data") Procedural Mechanical 35mm & Tape-Gate SFX Engine.
 *
 * Pure cue scheduling is decoupled from Web Audio synthesis so every 35mm camera shutter
 * micro-click (locked to exact 210.000 BPM Intro & Reprise phrase downbeats),
 * real vinyl/filter brake deceleration (17.76s & 91.16s), CRT stutter-gate relay click
 * (12 exact 8th-note silence chops), explosive drop air-shutter slam (18.29, 36.57, 91.43, 109.71s),
 * and 02:08.00 CRT degauss power-off is sub-millisecond accurate and playback-speed aware.
 */

import {
  BINARY_DATA_BAR_SEC,
  BINARY_DATA_BEAT_SEC,
  BINARY_DATA_SECTION_DROPS,
  BINARY_DATA_STUTTER_GAPS,
  type PianoFlashbackPhase,
} from './pianoFlashbackReel';

export type Custom3SfxEventType =
  | 'shutter-click'
  | 'vinyl-brake'
  | 'stutter-gate-click'
  | 'drop-shutter-slam'
  | 'crt-power-off';

export interface Custom3SfxEvent {
  type: Custom3SfxEventType;
  /** Subtle stereo azimuth (-1 left .. +1 right) */
  pan: number;
  /** Relative intensity (0.3..1.0) */
  intensity: number;
  /** Exact Web Audio scheduling offset in real-time seconds from ctx.currentTime (0..0.06s) */
  delaySec: number;
  /** Optional real-time duration override (already scaled by 1 / playbackSpeed) */
  durationSec?: number;
}

export interface Custom3BrakeCueSpec {
  timeSec: number;
  /** Base 1.0x duration in song-seconds so the brake lands cleanly BEFORE the drop downbeat */
  durationSec: number;
  intensity: number;
}

export interface Custom3SfxSchedulerState {
  lastSongTimeSec: number;
  firedBrakeIndices: Set<number>;
  firedStutterIndices: Set<number>;
  firedDropIndices: Set<number>;
  firedShutterIndices: Set<number>;
  firedPowerOff: boolean;
}

/**
 * Only the 2 spectral-verified tape/filter brakes in binary_data.mp3:
 *  - Brake I:  17.76s .. 18.286s (0.48s deceleration landing right before Drop I slam)
 *  - Brake II: 91.16s .. 91.429s (0.25s tight low-pass drop landing right before Overdrive slam)
 * (72.52..73.14s is a real loud kick+snare fill — NEVER a vinyl brake!)
 */
export const CUSTOM3_VINYL_BRAKE_CUES: readonly Custom3BrakeCueSpec[] = [
  { timeSec: 17.76, durationSec: 0.48, intensity: 0.84 },
  { timeSec: 91.16, durationSec: 0.25, intensity: 0.92 },
] as const;

export const CUSTOM3_VINYL_BRAKE_TIMES: readonly number[] = CUSTOM3_VINYL_BRAKE_CUES.map(
  (c) => c.timeSec,
);

/**
 * Exact 210.000 BPM quantized 35mm shutter micro-click phrase grid for quiet Intro & Reprise:
 *  - Intro 0..9.143s: half-bar downbeats (every 2 beats = 0.5714s), starting at 0.571s
 *  - Intro Strings 9.143..13.714s: 1-bar holds (1.1429s)
 *  - Lucid Reprise 73.143..86.857s: 1-bar phrase holds (1.1429s)
 */
export const CUSTOM3_SHUTTER_GRID_TIMES: readonly number[] = (() => {
  const times: number[] = [];
  const halfBar = BINARY_DATA_BEAT_SEC * 2;
  // Intro (half-bar cuts from Bar 0.5 up to Bar 8)
  for (let i = 1; i < 16; i++) {
    times.push(Number((i * halfBar).toFixed(3)));
  }
  // Intro Strings (1-bar cuts from Bar 8 to Bar 11)
  for (let bar = 8; bar < 12; bar++) {
    times.push(Number((bar * BINARY_DATA_BAR_SEC).toFixed(3)));
  }
  // Lucid Reprise (1-bar cuts from Bar 65 to Bar 75, skipping Bar 64 downbeat transition)
  for (let bar = 65; bar < 76; bar++) {
    times.push(Number((bar * BINARY_DATA_BAR_SEC).toFixed(3)));
  }
  return times;
})();

export const CUSTOM3_POWER_OFF_TIME_SEC = 128.0;

/** Minimum section-drop strength to fire an explosive drop-shutter-slam (excludes soft 54.86/64.00 transitions) */
const DROP_SLAM_MIN_STRENGTH = 0.9;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function sanitizeSpeed(speed?: number): number {
  if (typeof speed !== 'number' || !Number.isFinite(speed)) return 1.0;
  return clamp(speed, 0.5, 2.0);
}

export function createCustom3SfxSchedulerState(): Custom3SfxSchedulerState {
  return {
    lastSongTimeSec: -1,
    firedBrakeIndices: new Set<number>(),
    firedStutterIndices: new Set<number>(),
    firedDropIndices: new Set<number>(),
    firedShutterIndices: new Set<number>(),
    firedPowerOff: false,
  };
}

export function resetCustom3SfxScheduler(state: Custom3SfxSchedulerState): void {
  state.lastSongTimeSec = -1;
  state.firedBrakeIndices.clear();
  state.firedStutterIndices.clear();
  state.firedDropIndices.clear();
  state.firedShutterIndices.clear();
  state.firedPowerOff = false;
}

/**
 * Pure frame evaluator that emits exact mechanical SFX events between `lastSongTimeSec`
 * and `songTimeSec`, scheduling each cue with sub-millisecond `delaySec` scaled to
 * `playbackSpeed` and safely suppressing stale past events after seeks or pauses.
 */
export function evaluateCustom3SfxFrame(
  scheduler: Custom3SfxSchedulerState,
  params: {
    songTimeSec: number;
    playing: boolean;
    noteIndex: number;
    phase: PianoFlashbackPhase;
    playbackSpeed?: number;
  },
): Custom3SfxEvent[] {
  const t = Math.max(0, Number.isFinite(params.songTimeSec) ? params.songTimeSec : 0);
  const speed = sanitizeSpeed(params.playbackSpeed);

  if (!params.playing) {
    scheduler.lastSongTimeSec = t;
    return [];
  }

  const prev = scheduler.lastSongTimeSec;
  const isFirstFrame = prev < 0;
  const jumpedBackward = !isFirstFrame && t < prev - 0.14;
  const jumpedForwardFar = !isFirstFrame && t - prev > Math.max(0.45, 0.35 * speed);

  if (isFirstFrame || jumpedBackward || jumpedForwardFar) {
    scheduler.firedBrakeIndices.clear();
    CUSTOM3_VINYL_BRAKE_CUES.forEach((cue, idx) => {
      if (cue.timeSec < t - 0.04) scheduler.firedBrakeIndices.add(idx);
    });
    scheduler.firedStutterIndices.clear();
    BINARY_DATA_STUTTER_GAPS.forEach((gap, idx) => {
      if (gap[0] < t - 0.03) scheduler.firedStutterIndices.add(idx);
    });
    scheduler.firedDropIndices.clear();
    BINARY_DATA_SECTION_DROPS.forEach((drop, idx) => {
      if (drop.timeSec < t - 0.04) scheduler.firedDropIndices.add(idx);
    });
    scheduler.firedShutterIndices.clear();
    CUSTOM3_SHUTTER_GRID_TIMES.forEach((st, idx) => {
      if (st < t - 0.03) scheduler.firedShutterIndices.add(idx);
    });
    scheduler.firedPowerOff = CUSTOM3_POWER_OFF_TIME_SEC < t - 0.04;
    scheduler.lastSongTimeSec = t;
    return [];
  }

  // Tight lookahead (18ms of real time converted to song-time) so Web Audio schedules
  // attacks on the exact hardware sample instead of firing early on the rAF tick!
  const lookaheadSongSec = clamp(0.018 * speed, 0.01, 0.04);
  const catchupSongSec = clamp(0.035 * speed, 0.02, 0.07);
  const computeDelay = (cueTimeSec: number) => clamp((cueTimeSec - t) / speed, 0, 0.05);

  const events: Custom3SfxEvent[] = [];

  // 1. 2 Exact Spectral-Verified Tape/Filter Brakes (17.76s & 91.16s)
  for (let i = 0; i < CUSTOM3_VINYL_BRAKE_CUES.length; i++) {
    const cue = CUSTOM3_VINYL_BRAKE_CUES[i];
    if (
      !scheduler.firedBrakeIndices.has(i) &&
      cue.timeSec >= prev - catchupSongSec &&
      cue.timeSec <= t + lookaheadSongSec
    ) {
      scheduler.firedBrakeIndices.add(i);
      events.push({
        type: 'vinyl-brake',
        pan: 0,
        intensity: cue.intensity,
        delaySec: computeDelay(cue.timeSec),
        durationSec: clamp(cue.durationSec / speed, 0.11, 0.96),
      });
    }
  }

  // 2. 12 Exact Stutter-Gate Silence Chops (55.143..62.000s) -> razor-short CRT relay click
  for (let i = 0; i < BINARY_DATA_STUTTER_GAPS.length; i++) {
    const gapStart = BINARY_DATA_STUTTER_GAPS[i][0];
    if (
      !scheduler.firedStutterIndices.has(i) &&
      gapStart >= prev - catchupSongSec &&
      gapStart <= t + lookaheadSongSec
    ) {
      scheduler.firedStutterIndices.add(i);
      events.push({
        type: 'stutter-gate-click',
        pan: i % 2 === 0 ? -0.26 : 0.26,
        intensity: 0.72,
        delaySec: computeDelay(gapStart),
      });
    }
  }

  // 3. 4 Explosive Breakcore Drop Ignitions ONLY (18.286, 36.571, 91.429, 109.714s)
  for (let i = 0; i < BINARY_DATA_SECTION_DROPS.length; i++) {
    const drop = BINARY_DATA_SECTION_DROPS[i];
    if (
      drop.strength >= DROP_SLAM_MIN_STRENGTH &&
      !scheduler.firedDropIndices.has(i) &&
      drop.timeSec >= prev - catchupSongSec &&
      drop.timeSec <= t + lookaheadSongSec
    ) {
      scheduler.firedDropIndices.add(i);
      events.push({
        type: 'drop-shutter-slam',
        pan: 0,
        intensity: clamp(drop.strength, 0.55, 1),
        delaySec: computeDelay(drop.timeSec),
      });
    }
  }

  // 4. Dead-stop 02:08.00 CRT power-off degauss click
  if (
    !scheduler.firedPowerOff &&
    CUSTOM3_POWER_OFF_TIME_SEC >= prev - catchupSongSec &&
    CUSTOM3_POWER_OFF_TIME_SEC <= t + lookaheadSongSec
  ) {
    scheduler.firedPowerOff = true;
    events.push({
      type: 'crt-power-off',
      pan: 0,
      intensity: 0.92,
      delaySec: computeDelay(CUSTOM3_POWER_OFF_TIME_SEC),
    });
  }

  // 5. Delicate 35mm Camera Shutter Click strictly on exact 210 BPM Intro & Reprise phrase downbeats
  for (let i = 0; i < CUSTOM3_SHUTTER_GRID_TIMES.length; i++) {
    const st = CUSTOM3_SHUTTER_GRID_TIMES[i];
    if (
      !scheduler.firedShutterIndices.has(i) &&
      st >= prev - catchupSongSec &&
      st <= t + lookaheadSongSec
    ) {
      scheduler.firedShutterIndices.add(i);
      const isReprise = st >= 73.14;
      events.push({
        type: 'shutter-click',
        pan: i % 2 === 0 ? -0.2 : 0.2,
        intensity: isReprise ? 0.48 : 0.58,
        delaySec: computeDelay(st),
      });
    }
  }

  scheduler.lastSongTimeSec = t;
  return events;
}

export interface Custom3SfxEngine {
  update: (params: {
    ctx: AudioContext | null;
    destination: AudioNode | null;
    active: boolean;
    playing: boolean;
    songTimeSec: number;
    noteIndex: number;
    phase: PianoFlashbackPhase;
    volume: number;
    muted: boolean;
    sfxEnabled: boolean;
    playbackSpeed?: number;
  }) => void;
  reset: () => void;
  triggerPreview: (
    ctx: AudioContext,
    destination: AudioNode,
    type: Custom3SfxEventType,
    volume: number,
  ) => void;
  dispose: () => void;
}

/**
 * Procedural Web Audio mechanical 35mm / tape-gate synthesizer for Ep.Custom 3 ("Binary Data").
 * Every cue is hardware-scheduled at `ctx.currentTime + ev.delaySec` and scaled to `playbackSpeed`
 * so transients hit dead-on the 210 BPM master grid at any speed (0.50x..2.00x).
 */
export function createCustom3SfxEngine(): Custom3SfxEngine {
  const scheduler = createCustom3SfxSchedulerState();
  let audioCtx: AudioContext | null = null;
  let noiseBuf: AudioBuffer | null = null;

  function ensureBuffer(ctx: AudioContext) {
    if (audioCtx === ctx && noiseBuf) return;
    audioCtx = ctx;
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 1.1);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuf = buf;
  }

  function createPanner(ctx: AudioContext, pan: number): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      return p;
    }
    const g = ctx.createGain();
    g.gain.value = 1;
    return g;
  }

  function synthEvent(
    ctx: AudioContext,
    dest: AudioNode,
    ev: Custom3SfxEvent,
    volume: number,
  ) {
    ensureBuffer(ctx);
    if (!noiseBuf) return;
    const v = clamp(volume, 0, 1.25) * clamp(ev.intensity, 0.25, 1.0);
    if (v <= 0.01) return;
    const startAt = ctx.currentTime + clamp(ev.delaySec, 0, 0.08);

    try {
      const pan = createPanner(ctx, ev.pan);
      pan.connect(dest);

      switch (ev.type) {
        case 'shutter-click': {
          // Crisp 2-stage mechanical 35mm camera leaf-shutter micro-click (18ms + 24ms echo)
          [0, 0.024].forEach((offset, stage) => {
            const src = ctx.createBufferSource();
            src.buffer = noiseBuf;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.value = stage === 0 ? 3400 : 2150;
            bp.Q.value = stage === 0 ? 3.2 : 2.6;
            const g = ctx.createGain();
            const peak = (stage === 0 ? 0.042 : 0.024) * v;
            g.gain.setValueAtTime(0.0001, startAt + offset);
            g.gain.exponentialRampToValueAtTime(peak, startAt + offset + 0.0022);
            g.gain.exponentialRampToValueAtTime(0.0001, startAt + offset + 0.02);
            src.connect(bp);
            bp.connect(g);
            g.connect(pan);
            src.start(startAt + offset, (stage * 0.13) % 0.7, 0.028);
          });
          break;
        }

        case 'vinyl-brake': {
          // Authentic tape/turntable motor drag sized cleanly to the exact measured brake window
          const dur = clamp(ev.durationSec ?? 0.44, 0.11, 0.96);
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(245, startAt);
          osc.frequency.exponentialRampToValueAtTime(42, startAt + dur * 0.92);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(980, startAt);
          lp.frequency.exponentialRampToValueAtTime(160, startAt + dur * 0.92);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, startAt);
          g.gain.exponentialRampToValueAtTime(0.085 * v, startAt + Math.min(0.03, dur * 0.1));
          g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
          osc.connect(lp);
          lp.connect(g);
          g.connect(pan);
          osc.start(startAt);
          osc.stop(startAt + dur + 0.02);

          // Soft tape hiss scrape tail finishing cleanly BEFORE the drop downbeat
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = noiseBuf;
          const nBp = ctx.createBiquadFilter();
          nBp.type = 'bandpass';
          nBp.frequency.setValueAtTime(1900, startAt);
          nBp.frequency.exponentialRampToValueAtTime(340, startAt + dur * 0.9);
          nBp.Q.value = 1.8;
          const nG = ctx.createGain();
          nG.gain.setValueAtTime(0.0001, startAt);
          nG.gain.exponentialRampToValueAtTime(0.034 * v, startAt + Math.min(0.035, dur * 0.12));
          nG.gain.exponentialRampToValueAtTime(0.0001, startAt + dur * 0.96);
          nSrc.connect(nBp);
          nBp.connect(nG);
          nG.connect(pan);
          nSrc.start(startAt, 0.05, Math.min(1.0, dur));
          break;
        }

        case 'stutter-gate-click': {
          // Razor-tight 12ms electrostatic CRT relay chop click on exact silence pockets
          const src = ctx.createBufferSource();
          src.buffer = noiseBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.value = 4600;
          hp.Q.value = 4.2;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, startAt);
          g.gain.exponentialRampToValueAtTime(0.036 * v, startAt + 0.0018);
          g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.014);
          src.connect(hp);
          hp.connect(g);
          g.connect(pan);
          src.start(startAt, Math.random() * 0.5, 0.02);
          break;
        }

        case 'drop-shutter-slam': {
          // Clean air-compressed camera mirror slap + subtle low body thump (never muddies the kick!)
          const thump = ctx.createOscillator();
          thump.type = 'sine';
          thump.frequency.setValueAtTime(118, startAt);
          thump.frequency.exponentialRampToValueAtTime(38, startAt + 0.15);
          const tG = ctx.createGain();
          tG.gain.setValueAtTime(0.0001, startAt);
          tG.gain.exponentialRampToValueAtTime(0.105 * v, startAt + 0.006);
          tG.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.19);
          thump.connect(tG);
          tG.connect(pan);
          thump.start(startAt);
          thump.stop(startAt + 0.21);

          const air = ctx.createBufferSource();
          air.buffer = noiseBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2800, startAt);
          bp.frequency.exponentialRampToValueAtTime(720, startAt + 0.13);
          bp.Q.value = 1.4;
          const aG = ctx.createGain();
          aG.gain.setValueAtTime(0.0001, startAt);
          aG.gain.exponentialRampToValueAtTime(0.052 * v, startAt + 0.004);
          aG.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.15);
          air.connect(bp);
          bp.connect(aG);
          aG.connect(pan);
          air.start(startAt, 0.2, 0.17);
          break;
        }

        case 'crt-power-off': {
          // Authentic CRT monitor shutoff: crisp relay snap + fast descending flyback chirp
          const chirp = ctx.createOscillator();
          chirp.type = 'sine';
          chirp.frequency.setValueAtTime(5200, startAt);
          chirp.frequency.exponentialRampToValueAtTime(220, startAt + 0.18);
          const cG = ctx.createGain();
          cG.gain.setValueAtTime(0.0001, startAt);
          cG.gain.exponentialRampToValueAtTime(0.032 * v, startAt + 0.004);
          cG.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.22);
          chirp.connect(cG);
          cG.connect(pan);
          chirp.start(startAt);
          chirp.stop(startAt + 0.25);

          const snap = ctx.createBufferSource();
          snap.buffer = noiseBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1850;
          bp.Q.value = 2.0;
          const sG = ctx.createGain();
          sG.gain.setValueAtTime(0.0001, startAt);
          sG.gain.exponentialRampToValueAtTime(0.072 * v, startAt + 0.003);
          sG.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.042);
          snap.connect(bp);
          bp.connect(sG);
          sG.connect(pan);
          snap.start(startAt, 0.1, 0.05);
          break;
        }
      }
    } catch {
      // Never throw from Web Audio synthesis
    }
  }

  return {
    update({
      ctx,
      destination,
      active,
      playing,
      songTimeSec,
      noteIndex,
      phase,
      volume,
      muted,
      sfxEnabled,
      playbackSpeed,
    }) {
      if (!active || !ctx || !destination || muted || !sfxEnabled || volume <= 0.01) {
        if (!active) resetCustom3SfxScheduler(scheduler);
        return;
      }
      if (ctx.state === 'suspended') return;

      const events = evaluateCustom3SfxFrame(scheduler, {
        songTimeSec,
        playing,
        noteIndex,
        phase,
        playbackSpeed,
      });

      for (const ev of events) {
        synthEvent(ctx, destination, ev, volume);
      }
    },

    reset() {
      resetCustom3SfxScheduler(scheduler);
    },

    triggerPreview(ctx, destination, type, volume) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      synthEvent(ctx, destination, { type, pan: 0, intensity: 0.9, delaySec: 0 }, volume);
    },

    dispose() {
      resetCustom3SfxScheduler(scheduler);
      noiseBuf = null;
      audioCtx = null;
    },
  };
}
