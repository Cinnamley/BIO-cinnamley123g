import { MB_NOTES, clamp, clamp01 } from './trackCatalog';

/**
 * Pure narrative heartbeat curve across all Observatory episodes.
 */
export function computeHeartForTrack(trackId: string, t: number): number {
  if (trackId === 'custom') {
    // Ep.Custom Hypertrance Pulse: calm 86 in intro/bridge -> surges to 100 in drops & 600 BPM singularity
    if ((t >= 152.2 && t < 176.2) || t >= 285.0) return 86;
    if (t >= 196.8 && t < 238.5) return clamp(Math.round(92 + Math.sin(t * 14.0) * 8), 80, 100);
    return clamp(Math.round(90 + Math.sin(t * 3.8) * 9), 76, 100);
  }
  if (trackId === 'custom6') {
    // Ep.Custom 6 (Looking for Edge of Ground · 192 BPM Artcore × DnB): serene 84 in prelude/plastic moon/coda, surging 92..100 in neurofunk drops & final climax
    if (t < 20.30 || (t >= 214.98 && t < 230.40) || t >= 453.23) return 84;
    if (
      (t >= 127.93 && t < 154.50) ||
      (t >= 174.97 && t < 214.98) ||
      (t >= 299.00 && t < 344.18) ||
      (t >= 377.22 && t < 453.23)
    ) {
      return clamp(Math.round(94 + Math.sin(t * 8.4) * 6), 86, 100);
    }
    return clamp(Math.round(89 + Math.sin(t * 4.4) * 6), 80, 96);
  }
  if (trackId === 'custom5') {
    // Ep.Custom 5 (for.loop · 165 BPM Hardwave): pulse drops during blackout/break, peaks at Drop 1 & Climax
    if (t >= 165.8 || (t >= 56.5 && t < 61.1)) return 28;
    if (t >= 96.0 && t < 154.0) return clamp(Math.round(95 + Math.sin(t * 7.8) * 5), 88, 100);
    if (t >= 26.2 && t < 56.5) return clamp(Math.round(91 + Math.sin(t * 6.0) * 6), 82, 99);
    return clamp(Math.round(84 + Math.sin(t * 3.6) * 6), 74, 94);
  }
  if (trackId === 'custom4') {
    // Ep.Custom 4 (Intro to Ruin · 175 BPM Boss): drops during Hollow Monochrome (87.77..112.46s), surges at Boss CG
    if (t >= 87.771 && t <= 112.457) return clamp(Math.round(34 + Math.sin(t * 2.1) * 6), 24, 44);
    if (t >= 117.943) return clamp(Math.round(95 + Math.sin(t * 8.2) * 5), 88, 100);
    if (t >= 45.943) return clamp(Math.round(92 + Math.sin(t * 6.4) * 7), 82, 100);
    return clamp(Math.round(86 + Math.sin(t * 3.8) * 6), 78, 96);
  }
  if (trackId === 'custom3') {
    // Ep.Custom 3 (Binary Data): kinetic piano pulse -> glitch drop -> overdrive rush -> sudden 128.05s stop
    if (t >= 128.05) return 0;
    if (t >= 91.5) return clamp(Math.round(92 + Math.sin(t * 7.5) * 8), 84, 100);
    if (t >= 55.0 && t < 64.0) return clamp(Math.round(78 + Math.sin(t * 11.0) * 10), 68, 88);
    return clamp(Math.round(88 + Math.sin(t * 4.2) * 8), 78, 98);
  }
  if (trackId === 'custom2') {
    // Ep.Custom 2 Orbital Winter Pulse: serene 88 in Stellar Sky & Winter Coda, gentle 82..98 during ignition/climax
    if ((t >= 52.5 && t < 74.2) || t >= 163.0) return 88;
    if (t >= 96.2 && t < 163.0) return clamp(Math.round(91 + Math.sin(t * 2.9) * 7), 82, 98);
    if (t >= 27.5 && t < 52.5) return clamp(Math.round(89 + Math.sin(t * 2.5) * 6), 82, 96);
    return 86;
  }
  if (trackId === 'huntress') {
    // Episode 1 Finale: Shiro's faint ELOXSPHERE heartbeat (12/100) heals back to 100/100 by the reunion climax
    return Math.min(100, Math.max(12, Math.round(12 + clamp01(t / 245.0) * 88)));
  }
  if (t < 80.44) return 100;
  if (t < 121.48) return Math.round(100 - ((t - 80.44) / (121.48 - 80.44)) * 56); // Smooth 100 -> 44 across Act III Vertigo
  if (t < 156.02) return Math.max(1, Math.round(44 - ((t - 121.48) / (156.02 - 121.48)) * 43)); // Smooth 44 -> 1 across Act IV Plea -> early Act V
  if (t < 212.00) return 0; // Flatlines at 0/100 from 02:36.02 ("My breath fading") through crash debris
  // Faint living heartbeat returns (1 -> 12/100) as Okaan rescues Shiro on ELOXSPHERE (1 is no longer ≈ 0)
  return Math.min(12, Math.max(1, Math.round(1 + ((t - 212.00) / 6.5) * 11)));
}

/**
 * Pure P-QRS-T cardiac waveform over cycle p in [0, 1).
 */
export function ecgWaveValue(p: number, hp: number, _act: number, bass: number): number {
  if (hp <= 0) return 0; // Flatline at 0/100
  const ampScale = (0.45 + 0.55 * (hp / 100)) * (1 + bass * 0.22);
  let v = 0;
  if (p > 0.10 && p < 0.22) {
    v = 0.18 * Math.sin(((p - 0.10) / 0.12) * Math.PI); // P wave
  } else if (p >= 0.26 && p < 0.30) {
    v = -0.22 * ((p - 0.26) / 0.04); // Q dip
  } else if (p >= 0.30 && p < 0.35) {
    v = -0.22 + 1.22 * ((p - 0.30) / 0.05); // R spike up
  } else if (p >= 0.35 && p < 0.40) {
    v = 1.0 - 1.38 * ((p - 0.35) / 0.05); // S sharp drop
  } else if (p >= 0.40 && p < 0.45) {
    v = -0.38 * (1 - (p - 0.40) / 0.05); // Return to baseline
  } else if (p >= 0.54 && p < 0.72) {
    v = 0.28 * Math.sin(((p - 0.54) / 0.18) * Math.PI); // T wave
  }
  return v * ampScale;
}

export interface EcgMeterDeps {
  ecgCanvas: HTMLCanvasElement | null;
  ecgCtx: CanvasRenderingContext2D | null;
  getPlaybackState: () => {
    playing: boolean;
    stalled: boolean;
    volume: number;
    muted: boolean;
  };
  onHeartbeatThump: (volume: number, muted: boolean, intensity: number) => void;
}

export function createEcgMeterRenderer(deps: EcgMeterDeps) {
  const ecgState = {
    phase: 0,
    cursor: 0,
    samples: new Float32Array(110),
    lastSampleMs: 0,
  };

  function renderEcgMeter(dt: number, hp: number, act: number, bass: number, customRgb?: string) {
    const { ecgCtx, ecgCanvas } = deps;
    if (!ecgCtx || !ecgCanvas) return;
    const w = ecgCanvas.width;
    const h = ecgCanvas.height;
    const N = ecgState.samples.length;

    // Heart rate accelerates with emotional distress, flatlines at 0/100
    const bpm = hp <= 0 ? 0 : (act <= 2 ? 74 : (act === 3 ? 106 : 142));
    const beatsPerSec = bpm / 60;
    const stepsPerSec = 52;
    const advance = Math.max(1, Math.round(dt * stepsPerSec));
    const playback = deps.getPlaybackState();

    for (let k = 0; k < advance; k++) {
      const subDt = dt / advance;
      if (beatsPerSec > 0) {
        const prevPhase = ecgState.phase;
        ecgState.phase = (ecgState.phase + subDt * beatsPerSec) % 1;
        // Trigger subtle cinematic sub-bass heartbeat synced to R-spike when heart < 85%
        if (prevPhase < 0.31 && ecgState.phase >= 0.31 && playback.playing && !playback.stalled && hp > 0 && hp < 85) {
          const intensity = clamp((100 - hp) / 100, 0.2, 0.9);
          deps.onHeartbeatThump(playback.volume, playback.muted, intensity);
        }
      }
      ecgState.cursor = (ecgState.cursor + 1) % N;
      ecgState.samples[ecgState.cursor] = ecgWaveValue(ecgState.phase, hp, act, bass);
    }

    ecgCtx.clearRect(0, 0, w, h);

    // Faint monitor grid midline
    const midY = h * 0.56;
    ecgCtx.strokeStyle = customRgb ? `rgba(${customRgb}, 0.14)` : 'rgba(226, 208, 246, 0.09)';
    ecgCtx.lineWidth = 1;
    ecgCtx.beginPath();
    ecgCtx.moveTo(0, midY);
    ecgCtx.lineTo(w, midY);
    ecgCtx.stroke();

    const isFlat = hp <= 0;
    const isCrimson = act >= 3 || hp < 80;
    const strokeRGB = isFlat
      ? '122, 110, 136'
      : (customRgb || (isCrimson ? '212, 82, 118' : '212, 166, 244'));

    // Draw sweeping phosphor trace with fading tail behind cursor
    const stepX = w / (N - 1);
    ecgCtx.lineCap = 'round';
    ecgCtx.lineJoin = 'round';
    ecgCtx.lineWidth = 2.0;

    for (let i = 1; i < N; i++) {
      const distFromHead = (ecgState.cursor - i + N) % N;
      if (distFromHead > N - 8) continue; // Small dark gap right ahead of scan beam
      const fade = clamp01(1 - distFromHead / (N - 10));
      const prevIdx = (i - 1 + N) % N;
      const x0 = prevIdx * stepX;
      const y0 = midY - ecgState.samples[prevIdx] * (h * 0.42);
      const x1 = i * stepX;
      const y1 = midY - ecgState.samples[i] * (h * 0.42);

      ecgCtx.strokeStyle = `rgba(${strokeRGB}, ${(0.12 + fade * 0.88).toFixed(3)})`;
      ecgCtx.beginPath();
      ecgCtx.moveTo(x0, y0);
      ecgCtx.lineTo(x1, y1);
      ecgCtx.stroke();
    }

    // Glowing phosphor head dot
    const headX = ecgState.cursor * stepX;
    const headY = midY - ecgState.samples[ecgState.cursor] * (h * 0.42);
    ecgCtx.fillStyle = isFlat ? 'rgba(212, 82, 118, 0.55)' : '#faf6ff';
    ecgCtx.shadowColor = isFlat
      ? 'rgba(122, 110, 136, 0.55)'
      : `rgba(${strokeRGB}, 0.94)`;
    ecgCtx.shadowBlur = isFlat ? 4 : 9;
    ecgCtx.beginPath();
    ecgCtx.arc(headX, headY, isFlat ? 1.8 : 2.5, 0, Math.PI * 2);
    ecgCtx.fill();
    ecgCtx.shadowBlur = 0;
  }

  return { renderEcgMeter };
}

export interface MusicBoxFallbackDeps {
  getState: () => {
    audioExhausted: boolean;
    playing: boolean;
    audioLocked: boolean;
    act: number;
    audioCtx: AudioContext | null;
  };
  setAudioCtx: (ctx: AudioContext) => void;
  getEffectiveVolume: () => number;
}

export function createMusicBoxFallback(deps: MusicBoxFallbackDeps) {
  let mbInterval: ReturnType<typeof setInterval> | null = null;
  let mbStep = 0;

  function stopMusicBox() {
    if (mbInterval) {
      clearInterval(mbInterval);
      mbInterval = null;
    }
  }

  function startMusicBox() {
    const st = deps.getState();
    if (!st.audioExhausted || mbInterval) return;
    try {
      const AudioCtxCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return;
      let audioCtx = st.audioCtx;
      if (!audioCtx) {
        audioCtx = new AudioCtxCtor();
        deps.setAudioCtx(audioCtx);
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();

      mbInterval = setInterval(() => {
        const cur = deps.getState();
        if (!cur.playing || cur.audioLocked || !cur.audioCtx) {
          stopMusicBox();
          return;
        }
        const now = cur.audioCtx.currentTime;
        const freq = MB_NOTES[mbStep % MB_NOTES.length];
        const detune = cur.act >= 4
          ? Math.sin(mbStep * 1.15) * 18
          : (cur.act === 3 ? Math.sin(mbStep * 0.6) * 7 : 0);

        const osc = cur.audioCtx.createOscillator();
        const gain = cur.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(detune, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.032 * deps.getEffectiveVolume()), now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.74);

        osc.connect(gain);
        gain.connect(cur.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.78);
        mbStep++;
      }, 430);
    } catch (_) {}
  }

  return { startMusicBox, stopMusicBox };
}
