export interface CinemaFoleyEngine {
  attachToAudioContext: (
    ctx: AudioContext,
    mediaSource?: MediaElementAudioSourceNode | null,
    sfxDestination?: AudioNode | null,
  ) => {
    filterNode: BiquadFilterNode | null;
  };
  setSfxDestination: (dest: AudioNode | null) => void;
  setSfxEnabled: (enabled: boolean) => void;
  playWindUpFoley: (volume: number, muted: boolean) => void;
  playPorcelainCrack: (volume: number, muted: boolean) => void;
  playHeartbeatThump: (volume: number, muted: boolean, intensity: number) => void;
  playCrtPowerOff: (volume: number, muted: boolean) => void;
  playActTransitionChime: (volume: number, muted: boolean, act: number) => void;
  playReelSwitchClick: (volume: number, muted: boolean) => void;
  playCameraShutter: (volume: number, muted: boolean) => void;
  triggerMufflePulse: (intensity?: number, durationSec?: number) => void;
}

/**
 * Procedural Web Audio Foley & Dynamic Biquad Low-Pass Filter for Package 1 Cinematic Core.
 * Zero extra audio assets required; all foley sounds are cleanly synthesized on-demand.
 */
export function createCinemaFoleyEngine(): CinemaFoleyEngine {
  let audioCtx: AudioContext | null = null;
  let masterFilter: BiquadFilterNode | null = null;
  let sfxDest: AudioNode | null = null;
  let sfxEnabled = true;

  function ensureContext(): AudioContext | null {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      audioCtx = new AudioCtx();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function resolveOutput(ctx: AudioContext): AudioNode {
    return sfxDest && audioCtx === ctx ? sfxDest : ctx.destination;
  }

  return {
    attachToAudioContext(
      ctx: AudioContext,
      mediaSource?: MediaElementAudioSourceNode | null,
      sfxDestination?: AudioNode | null,
    ) {
      audioCtx = ctx;
      if (sfxDestination !== undefined) {
        sfxDest = sfxDestination;
      }
      if (!masterFilter && mediaSource) {
        try {
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 20000;
          filter.Q.value = 0.85;
          masterFilter = filter;
        } catch {
          masterFilter = null;
        }
      }
      return { filterNode: masterFilter };
    },

    setSfxDestination(dest: AudioNode | null) {
      sfxDest = dest;
    },

    setSfxEnabled(enabled: boolean) {
      sfxEnabled = Boolean(enabled);
    },

    /** Mechanical brass music-box key winding clicks on Entry Gate tap */
    playWindUpFoley(volume: number, muted: boolean) {
      if (!sfxEnabled || muted || volume <= 0.01) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const out = resolveOutput(ctx);
        const now = ctx.currentTime;
        const clicks = [0, 0.065, 0.13, 0.21, 0.30];
        clicks.forEach((offset, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          const baseFreq = 920 + idx * 140;
          osc.frequency.setValueAtTime(baseFreq, now + offset);
          osc.frequency.exponentialRampToValueAtTime(340, now + offset + 0.032);

          g.gain.setValueAtTime(0.0001, now + offset);
          g.gain.exponentialRampToValueAtTime(0.028 * volume, now + offset + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.042);

          osc.connect(g);
          g.connect(out);
          osc.start(now + offset);
          osc.stop(now + offset + 0.048);
        });
      } catch {
        // Ignore browser audio errors
      }
    },

    /** Crystalline porcelain fracture crack + subtle metallic resonance at 02:45.72 */
    playPorcelainCrack(volume: number, muted: boolean) {
      if (!sfxEnabled || muted || volume <= 0.01) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const out = resolveOutput(ctx);
        const now = ctx.currentTime;
        const freqs = [2480, 3920, 5140, 1760, 6240];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
          const t0 = now + idx * 0.038;
          osc.frequency.setValueAtTime(f, t0);
          osc.frequency.exponentialRampToValueAtTime(f * 0.58, t0 + 0.19);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.036 * volume, t0 + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
          osc.connect(g);
          g.connect(out);
          osc.start(t0);
          osc.stop(t0 + 0.28);
        });
      } catch {
        // Ignore
      }
    },

    /** Soft cinematic sub-bass lub-dub heartbeat synced to ECG R-spike */
    playHeartbeatThump(volume: number, muted: boolean, intensity: number) {
      if (!sfxEnabled || muted || volume <= 0.01 || intensity <= 0.02) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const out = resolveOutput(ctx);
        const now = ctx.currentTime;
        const beats = [
          { delay: 0, freq: 72, gain: 0.075 * intensity },
          { delay: 0.16, freq: 58, gain: 0.052 * intensity },
        ];
        beats.forEach(({ delay, freq, gain }) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + delay);
          osc.frequency.exponentialRampToValueAtTime(30, now + delay + 0.12);
          g.gain.setValueAtTime(0.0001, now + delay);
          g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * volume), now + delay + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.15);
          osc.connect(g);
          g.connect(out);
          osc.start(now + delay);
          osc.stop(now + delay + 0.17);
        });
      } catch {
        // Ignore
      }
    },

    /** Authentic analog CRT power-cut snap + descending flyback whine at 03:28.15 */
    playCrtPowerOff(volume: number, muted: boolean) {
      if (!sfxEnabled || muted || volume <= 0.01) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const out = resolveOutput(ctx);
        const now = ctx.currentTime;
        // Power switch thump
        const thump = ctx.createOscillator();
        const thumpGain = ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(140, now);
        thump.frequency.exponentialRampToValueAtTime(28, now + 0.09);
        thumpGain.gain.setValueAtTime(0.09 * volume, now);
        thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        thump.connect(thumpGain);
        thumpGain.connect(out);
        thump.start(now);
        thump.stop(now + 0.13);

        // Descending CRT tube discharge whine
        const whine = ctx.createOscillator();
        const whineGain = ctx.createGain();
        whine.type = 'sine';
        whine.frequency.setValueAtTime(7800, now);
        whine.frequency.exponentialRampToValueAtTime(640, now + 0.42);
        whineGain.gain.setValueAtTime(0.0001, now);
        whineGain.gain.exponentialRampToValueAtTime(0.022 * volume, now + 0.02);
        whineGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
        whine.connect(whineGain);
        whineGain.connect(out);
        whine.start(now);
        whine.stop(now + 0.5);
      } catch {
        // Ignore
      }
    },

    /** Subtle low cinematic resonant swell when transitioning Acts */
    playActTransitionChime(volume: number, muted: boolean, act: number) {
      if (!sfxEnabled || muted || volume <= 0.01) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const out = resolveOutput(ctx);
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const freq = act >= 4 ? 110 : act === 3 ? 146.8 : 220;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.65);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.024 * volume, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.74);
      } catch {
        // Ignore
      }
    },

    /** Authentic 35mm film-projector gate clack + soft mechanical transport relay on Reel Switch */
    playReelSwitchClick(volume: number, muted: boolean) {
      if (!sfxEnabled || muted || volume <= 0.01) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const out = resolveOutput(ctx);
        const now = ctx.currentTime;
        // Two crisp mechanical gate clicks + warm low projector body thump
        [0, 0.085].forEach((offset, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(idx === 0 ? 1180 : 860, now + offset);
          osc.frequency.exponentialRampToValueAtTime(220, now + offset + 0.026);
          g.gain.setValueAtTime(0.0001, now + offset);
          g.gain.exponentialRampToValueAtTime((idx === 0 ? 0.032 : 0.024) * volume, now + offset + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.034);
          osc.connect(g);
          g.connect(out);
          osc.start(now + offset);
          osc.stop(now + offset + 0.04);
        });

        const thump = ctx.createOscillator();
        const tg = ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(145, now + 0.02);
        thump.frequency.exponentialRampToValueAtTime(58, now + 0.14);
        tg.gain.setValueAtTime(0.0001, now + 0.02);
        tg.gain.exponentialRampToValueAtTime(0.03 * volume, now + 0.032);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        thump.connect(tg);
        tg.connect(out);
        thump.start(now + 0.02);
        thump.stop(now + 0.18);
      } catch {
        // Ignore
      }
    },

    /** Crisp 35mm dual-curtain mechanical camera shutter click on Cinema Snapshot capture */
    playCameraShutter(volume: number, muted: boolean) {
      if (!sfxEnabled || muted || volume <= 0.01) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const out = resolveOutput(ctx);
        const now = ctx.currentTime;
        [0, 0.052].forEach((offset, idx) => {
          const len = Math.floor(ctx.sampleRate * 0.028);
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            const env = Math.exp((-i / len) * 6.5);
            data[i] = (Math.random() * 2 - 1) * env;
          }
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = idx === 0 ? 2900 : 1950;
          bp.Q.value = 1.6;
          const g = ctx.createGain();
          g.gain.setValueAtTime((idx === 0 ? 0.11 : 0.075) * volume, now + offset);
          src.connect(bp);
          bp.connect(g);
          g.connect(out);
          src.start(now + offset);
        });
      } catch {
        // Ignore
      }
    },

    /**
     * Momentary underwater / antique music-box low-pass muffle pulse on
     * [ step down ] refusal jolts or heart-zero shutter flash.
     */
    triggerMufflePulse(intensity = 0.8, durationSec = 0.65) {
      if (!audioCtx || !masterFilter) return;
      try {
        const now = audioCtx.currentTime;
        const targetHz = Math.max(420, 2200 - intensity * 1650);
        masterFilter.frequency.cancelScheduledValues(now);
        masterFilter.frequency.setValueAtTime(masterFilter.frequency.value, now);
        masterFilter.frequency.exponentialRampToValueAtTime(targetHz, now + 0.06);
        masterFilter.frequency.exponentialRampToValueAtTime(20000, now + Math.max(0.25, durationSec));
      } catch {
        // Ignore
      }
    },
  };
}
