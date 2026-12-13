import { clamp, clamp01 } from './trackCatalog';
import {
  resolveEdgeOfGroundPhase,
  type EdgeOfGroundPhase,
} from './edgeOfGroundTrack';

export interface EdgeOfGroundChapterIntercut {
  actRoman: 'I' | 'II' | 'III' | 'IV' | 'V';
  jpTitle: string;
  enTitle: string;
  alpha: number;
}

export interface EdgeOfGroundDirectorState {
  phase: EdgeOfGroundPhase;
  actRoman: 'I' | 'II' | 'III' | 'IV' | 'V';
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  /** Celestial star-chart / armillary astrolabe rings (0..1) */
  astrolabeAlpha: number;
  /** Smooth continuous rotation angle for astrolabe rings */
  astrolabeSpinRad: number;
  /** Perspective ruler-drawn road & centimeter horizon grid (0..1) */
  rulerRoadAlpha: number;
  /** Sea-meets-earth glowing horizon line & compass ticks (0..1) */
  horizonRimAlpha: number;
  /** Artificial double-halo moon + stitched miniature-garden seam (0..1) */
  plasticMoonAlpha: number;
  /** 192 BPM Artcore / Neurofunk expanding astrolabe shockwave rings (0..1) */
  shockwaveAlpha: number;
  /** Normalized 0..1 phase of current 192 BPM bar cycle */
  shockwaveCycle: number;
  /** Diagonal unmelting-snow dawn sunbeams (0..1) */
  dawnSunbeamAlpha: number;
  /** Expanding acoustic echo ripples atop the nameless cliff (0..1) */
  echoRippleAlpha: number;
  /** Optional subtle film chapter intercut at act openings */
  chapterIntercut: EdgeOfGroundChapterIntercut | null;
}

interface ChapterStampSpec {
  startSec: number;
  durationSec: number;
  actRoman: 'I' | 'II' | 'III' | 'IV' | 'V';
  jpTitle: string;
  enTitle: string;
}

const CHAPTER_STAMPS: readonly ChapterStampSpec[] = [
  { startSec: 0.4,    durationSec: 4.8, actRoman: 'I',   jpTitle: '醒めない正夢',       enTitle: 'WAKING DREAM' },
  { startSec: 62.76,  durationSec: 4.4, actRoman: 'II',  jpTitle: '大地の閾を探して',   enTitle: 'HORIZON THRESHOLD' },
  { startSec: 154.50, durationSec: 4.4, actRoman: 'III', jpTitle: '小狐と偽の月',       enTitle: 'LITTLE FOX · PLASTIC MOON' },
  { startSec: 230.40, durationSec: 4.4, actRoman: 'IV',  jpTitle: '永遠の証明',         enTitle: 'PROOF OF ETERNITY' },
  { startSec: 344.18, durationSec: 4.6, actRoman: 'V',   jpTitle: '名前のない崖の上で', enTitle: 'EDGE OF GROUND' },
];

const BPM_192_BAR_SEC = (60 / 192) * 4; // 1.25s per 4-beat bar

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  const r = Number.isFinite(num) ? (num >> 16) & 255 : 140;
  const g = Number.isFinite(num) ? (num >> 8) & 255 : 210;
  const b = Number.isFinite(num) ? num & 255 : 255;
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha).toFixed(3)})`;
}

function resolveChapterIntercut(songTimeSec: number): EdgeOfGroundChapterIntercut | null {
  for (const stamp of CHAPTER_STAMPS) {
    const dt = songTimeSec - stamp.startSec;
    if (dt >= 0 && dt <= stamp.durationSec) {
      const fadeIn = clamp01(dt / 0.85);
      const fadeOut = clamp01((stamp.durationSec - dt) / 1.15);
      const smoothIn = fadeIn * fadeIn * (3 - 2 * fadeIn);
      const smoothOut = fadeOut * fadeOut * (3 - 2 * fadeOut);
      const alpha = Math.min(smoothIn, smoothOut);
      if (alpha > 0.01) {
        return {
          actRoman: stamp.actRoman,
          jpTitle: stamp.jpTitle,
          enTitle: stamp.enTitle,
          alpha,
        };
      }
    }
  }
  return null;
}

/**
 * Pure deterministic visual director solver for Ep.Custom 6
 * (Camellia feat. 初音ミク — 大地の閾を探して / Looking for Edge of Ground).
 * Computes bespoke celestial star-chart, ruler-drawn road, plastic moon seam,
 * 192 BPM Artcore shockwaves, and cliff echo ripples cleanly from song time & audio telemetry.
 */
export function resolveEdgeOfGroundDirectorState(
  songTimeSec: number,
  bass = 0,
  kick = 0,
  playing = true,
): EdgeOfGroundDirectorState {
  const t = Number.isFinite(songTimeSec) ? Math.max(0, songTimeSec) : 0;
  const b = clamp01(Number.isFinite(bass) ? bass : 0);
  const k = clamp01(Number.isFinite(kick) ? kick : 0);
  const phase = resolveEdgeOfGroundPhase(t);
  const shockwaveCycle = ((t % BPM_192_BAR_SEC) + BPM_192_BAR_SEC) % BPM_192_BAR_SEC / BPM_192_BAR_SEC;
  const chapterIntercut = resolveChapterIntercut(t);
  const speedScale = playing ? 1 : 0.3;

  let actRoman: EdgeOfGroundDirectorState['actRoman'] = 'I';
  if (t >= 344.18) actRoman = 'V';
  else if (t >= 230.40) actRoman = 'IV';
  else if (t >= 154.50) actRoman = 'III';
  else if (t >= 62.76) actRoman = 'II';

  let primaryHex = '#82d8ff';
  let secondaryHex = '#d8a8ff';
  let accentHex = '#f5e4b8';
  let astrolabeAlpha = 0.28;
  let astrolabeRate = 0.14;
  let rulerRoadAlpha = 0;
  let horizonRimAlpha = 0.22;
  let plasticMoonAlpha = 0;
  let shockwaveAlpha = 0;
  let dawnSunbeamAlpha = 0;
  let echoRippleAlpha = 0;

  switch (phase) {
    case 'prelude': {
      primaryHex = '#88dcff';
      secondaryHex = '#c8a6ff';
      accentHex = '#f4e6c8';
      astrolabeAlpha = 0.44 + b * 0.14;
      astrolabeRate = 0.12;
      horizonRimAlpha = 0.28 + b * 0.08;
      break;
    }
    case 'verse1': {
      primaryHex = '#9ec6ff';
      secondaryHex = '#e6c4a4';
      accentHex = '#d2b4ff';
      astrolabeAlpha = 0.24 + b * 0.10;
      astrolabeRate = 0.10;
      horizonRimAlpha = t >= 46.82 ? 0.34 : 0.20;
      break;
    }
    case 'chorus1': {
      primaryHex = '#6ae4ff';
      secondaryHex = '#e0acff';
      accentHex = '#ffe2a6';
      astrolabeAlpha = 0.48 + b * 0.18;
      astrolabeRate = 0.22;
      horizonRimAlpha = 0.56 + b * 0.18;
      shockwaveAlpha = t >= 85.37 ? 0.22 + k * 0.18 : 0.10;
      break;
    }
    case 'drop1-neuro': {
      primaryHex = '#48f0ff';
      secondaryHex = '#d86eff';
      accentHex = '#ff84c8';
      astrolabeAlpha = 0.52 + b * 0.22;
      astrolabeRate = 0.46;
      rulerRoadAlpha = 0.42 + b * 0.18;
      horizonRimAlpha = 0.44;
      shockwaveAlpha = 0.54 + k * 0.32;
      break;
    }
    case 'little-fox': {
      primaryHex = '#ffb478';
      secondaryHex = '#84d0ff';
      accentHex = '#ffdcb0';
      astrolabeAlpha = 0.24;
      astrolabeRate = 0.15;
      rulerRoadAlpha = 0.68 + b * 0.16;
      horizonRimAlpha = 0.48 + b * 0.12;
      break;
    }
    case 'drop2-neuro': {
      primaryHex = '#42ecff';
      secondaryHex = '#b274ff';
      accentHex = '#ff98b8';
      astrolabeAlpha = 0.56 + b * 0.20;
      astrolabeRate = 0.52;
      rulerRoadAlpha = 0.56 + b * 0.18;
      horizonRimAlpha = 0.46;
      shockwaveAlpha = 0.58 + k * 0.30;
      break;
    }
    case 'plastic-moon': {
      primaryHex = '#c8bcff';
      secondaryHex = '#8ed8ff';
      accentHex = '#f2ecff';
      astrolabeAlpha = 0.22;
      astrolabeRate = 0.08;
      horizonRimAlpha = 0.18;
      plasticMoonAlpha = 0.72 + b * 0.14;
      break;
    }
    case 'eternity-chorus': {
      primaryHex = '#a8c6ff';
      secondaryHex = '#f0b8ff';
      accentHex = '#ffe2b6';
      astrolabeAlpha = 0.38 + b * 0.16;
      astrolabeRate = 0.18;
      horizonRimAlpha = 0.38 + b * 0.12;
      plasticMoonAlpha = t < 271.68 ? 0.52 + b * 0.12 : 0.26;
      shockwaveAlpha = t >= 271.68 ? 0.26 + k * 0.18 : 0.08;
      break;
    }
    case 'drop3-artcore': {
      primaryHex = '#ff6ae4';
      secondaryHex = '#4ef2ff';
      accentHex = '#ffe08a';
      astrolabeAlpha = 0.74 + b * 0.22;
      astrolabeRate = 0.68;
      rulerRoadAlpha = 0.34 + b * 0.16;
      horizonRimAlpha = 0.52;
      shockwaveAlpha = 0.76 + k * 0.22;
      break;
    }
    case 'dawn-bridge': {
      primaryHex = '#b2e8ff';
      secondaryHex = '#ffddb6';
      accentHex = '#eef8ff';
      astrolabeAlpha = 0.26;
      astrolabeRate = 0.10;
      horizonRimAlpha = 0.52 + b * 0.10;
      dawnSunbeamAlpha = 0.64 + b * 0.14;
      break;
    }
    case 'final-climax': {
      const isNamelessCliff = t >= 421.82;
      primaryHex = isNamelessCliff ? '#ffe092' : '#7ae8ff';
      secondaryHex = isNamelessCliff ? '#7ce6ff' : '#ffd898';
      accentHex = '#fff4d6';
      astrolabeAlpha = 0.66 + b * 0.20;
      astrolabeRate = isNamelessCliff ? 0.34 : 0.44;
      rulerRoadAlpha = !isNamelessCliff && t >= 399.93 ? 0.48 + b * 0.14 : 0.16;
      horizonRimAlpha = 0.74 + b * 0.18;
      shockwaveAlpha = isNamelessCliff ? 0.42 + k * 0.24 : 0.56 + k * 0.26;
      dawnSunbeamAlpha = 0.46 + b * 0.14;
      echoRippleAlpha = isNamelessCliff ? 0.78 + k * 0.20 : 0.24;
      break;
    }
    case 'coda': {
      primaryHex = '#b8e0ff';
      secondaryHex = '#f5d9a8';
      accentHex = '#e6f4ff';
      const fadeOut = clamp01(1 - (t - 453.23) / 56);
      astrolabeAlpha = (0.34 + b * 0.08) * (0.45 + 0.55 * fadeOut);
      astrolabeRate = 0.07;
      horizonRimAlpha = (0.46 + b * 0.06) * (0.4 + 0.6 * fadeOut);
      echoRippleAlpha = 0.42 * fadeOut;
      dawnSunbeamAlpha = 0.24 * fadeOut;
      break;
    }
  }

  return {
    phase,
    actRoman,
    primaryHex,
    secondaryHex,
    accentHex,
    astrolabeAlpha: clamp01(astrolabeAlpha),
    astrolabeSpinRad: t * astrolabeRate * speedScale,
    rulerRoadAlpha: clamp01(rulerRoadAlpha),
    horizonRimAlpha: clamp01(horizonRimAlpha),
    plasticMoonAlpha: clamp01(plasticMoonAlpha),
    shockwaveAlpha: clamp01(shockwaveAlpha),
    shockwaveCycle,
    dawnSunbeamAlpha: clamp01(dawnSunbeamAlpha),
    echoRippleAlpha: clamp01(echoRippleAlpha),
    chapterIntercut,
  };
}

/**
 * Lightweight, 60fps mobile-safe 2D Canvas director overlay for Ep.Custom 6.
 * Uses strictly zero ctx.filter and zero ctx.shadowBlur so mobile Balanced/Lite stays silky smooth.
 */
export function drawEdgeOfGroundDirectorOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  songTimeSec: number,
  timeSec: number,
  bass: number,
  kick: number,
  playing: boolean,
  parallaxX: number,
  parallaxY: number,
  detailScale = 1,
): void {
  if (width < 40 || height < 40) return;

  const state = resolveEdgeOfGroundDirectorState(songTimeSec, bass, kick, playing);
  const scale = clamp(Number.isFinite(detailScale) ? detailScale : 1, 0.35, 1);
  const minDim = Math.min(width, height);
  const cx = width * 0.5 + parallaxX * 16;
  const horizonY = height * 0.56 + parallaxY * 10;
  const skyCenterY = height * 0.42 + parallaxY * 14;

  ctx.save();

  // 1. Diagonal Unmelting-Snow Dawn Sunbeams (Act V Dawn & Climax)
  if (state.dawnSunbeamAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rayCount = scale < 0.65 ? 2 : 4;
    for (let i = 0; i < rayCount; i++) {
      const sway = Math.sin(timeSec * 0.24 + i * 1.35) * width * 0.04;
      const xTop = width * (0.14 + i * 0.22) + sway + parallaxX * 18;
      const beamW = width * (0.11 + (i % 2) * 0.05);
      const grad = ctx.createLinearGradient(xTop, 0, xTop + width * 0.16, height * 0.85);
      const tintHex = i % 2 === 0 ? state.primaryHex : state.secondaryHex;
      grad.addColorStop(0, hexToRgba(tintHex, state.dawnSunbeamAlpha * 0.16));
      grad.addColorStop(0.55, hexToRgba(tintHex, state.dawnSunbeamAlpha * 0.07));
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(xTop - beamW * 0.35, 0);
      ctx.lineTo(xTop + beamW * 0.35, 0);
      ctx.lineTo(xTop + width * 0.20 + beamW, height);
      ctx.lineTo(xTop + width * 0.20 - beamW * 0.5, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Perspective Ruler-Drawn Road & Centimeter Scale (Little Fox + 192 BPM Neuro Drops)
  if (state.rulerRoadAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const roadAlpha = state.rulerRoadAlpha;
    const vanishX = cx;
    const vanishY = horizonY;

    // Perspective converging rays from vanishing point to bottom edge
    const rayOffsets = scale < 0.65 ? [-1.15, -0.45, 0, 0.45, 1.15] : [-1.4, -0.82, -0.36, 0, 0.36, 0.82, 1.4];
    ctx.lineWidth = 1;
    for (const offset of rayOffsets) {
      const isCenter = offset === 0;
      ctx.strokeStyle = hexToRgba(
        isCenter ? state.accentHex : state.primaryHex,
        roadAlpha * (isCenter ? 0.38 : 0.22),
      );
      ctx.beginPath();
      ctx.moveTo(vanishX, vanishY);
      ctx.lineTo(vanishX + offset * width * 0.56, height + 10);
      ctx.stroke();
    }

    // Scrolling perspective horizontal ruler cross-lines
    const stepCount = scale < 0.65 ? 7 : 12;
    const scrollSpeed = state.phase === 'little-fox' ? 0.42 : 1.35;
    const scrollPhase = ((timeSec * scrollSpeed) % 1 + 1) % 1;
    for (let i = 0; i < stepCount; i++) {
      const frac = (i + scrollPhase) / stepCount;
      // Exponential perspective spacing
      const persp = frac * frac;
      const y = vanishY + persp * (height - vanishY + 12);
      const halfSpan = (0.04 + persp * 0.72) * width;
      const lineAlpha = roadAlpha * (0.08 + persp * 0.32);
      ctx.strokeStyle = hexToRgba(state.secondaryHex, lineAlpha);
      ctx.lineWidth = i % 3 === 0 ? 1.35 : 0.85;
      ctx.beginPath();
      ctx.moveTo(vanishX - halfSpan, y);
      ctx.lineTo(vanishX + halfSpan, y);
      ctx.stroke();

      // Tiny ruler notch ticks along outer road edges
      if (i % 2 === 0 && persp > 0.12) {
        const tickLen = 4 + persp * 9;
        ctx.strokeStyle = hexToRgba(state.accentHex, lineAlpha * 1.15);
        ctx.beginPath();
        ctx.moveTo(vanishX - halfSpan, y - tickLen * 0.5);
        ctx.lineTo(vanishX - halfSpan, y + tickLen * 0.5);
        ctx.moveTo(vanishX + halfSpan, y - tickLen * 0.5);
        ctx.lineTo(vanishX + halfSpan, y + tickLen * 0.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 3. Celestial Star-Chart / Armillary Astrolabe Rings
  if (state.astrolabeAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const baseR = minDim * 0.34;
    const pulseR = baseR * (1 + bass * 0.045 + kick * 0.03);
    const a = state.astrolabeAlpha;

    // Outer dashed celestial meridian
    ctx.save();
    ctx.translate(cx, skyCenterY);
    ctx.rotate(state.astrolabeSpinRad);

    ctx.strokeStyle = hexToRgba(state.primaryHex, a * 0.36);
    ctx.lineWidth = 1.15;
    ctx.setLineDash([7, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Degree tick marks around outer astrolabe
    const tickCount = scale < 0.65 ? 24 : 48;
    ctx.strokeStyle = hexToRgba(state.primaryHex, a * 0.32);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < tickCount; i++) {
      const ang = (i / tickCount) * Math.PI * 2;
      const major = i % 6 === 0;
      const r0 = pulseR - (major ? 10 : 4.5);
      const r1 = pulseR + (major ? 5 : 2);
      ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
      ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
    }
    ctx.stroke();

    // Inner counter-rotating elliptical orbital ring
    ctx.rotate(-state.astrolabeSpinRad * 1.75);
    ctx.strokeStyle = hexToRgba(state.secondaryHex, a * 0.34);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, pulseR * 0.76, pulseR * 0.34, Math.PI * 0.14, 0, Math.PI * 2);
    ctx.stroke();

    // 4-point cardinal star nodes riding the ring
    const starNodes = scale < 0.65 ? 4 : 6;
    for (let i = 0; i < starNodes; i++) {
      const ang = (i / starNodes) * Math.PI * 2 + state.astrolabeSpinRad * 0.5;
      const sx = Math.cos(ang) * pulseR * 0.76;
      const sy = Math.sin(ang) * pulseR * 0.76;
      const sr = 2.6 + (i % 2) * 1.4 + kick * 1.6;
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? state.accentHex : state.primaryHex, a * 0.72);
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr * 2.1);
      ctx.lineTo(sx + sr * 0.45, sy - sr * 0.45);
      ctx.lineTo(sx + sr * 2.1, sy);
      ctx.lineTo(sx + sr * 0.45, sy + sr * 0.45);
      ctx.lineTo(sx, sy + sr * 2.1);
      ctx.lineTo(sx - sr * 0.45, sy + sr * 0.45);
      ctx.lineTo(sx - sr * 2.1, sy);
      ctx.lineTo(sx - sr * 0.45, sy - sr * 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  // 4. Plastic Moon Double-Halo & Stitched Picture-Book Seam (Act III/IV)
  if (state.plasticMoonAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const pm = state.plasticMoonAlpha;
    const moonX = width * 0.5 + parallaxX * 10;
    const moonY = height * 0.34 + parallaxY * 10;
    const moonR = minDim * 0.15;

    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.55, moonX, moonY, moonR * 1.9);
    halo.addColorStop(0, hexToRgba(state.accentHex, pm * 0.14));
    halo.addColorStop(0.55, hexToRgba(state.primaryHex, pm * 0.10));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Slightly offset double plastic rim (artificial/imitation moon motif)
    ctx.strokeStyle = hexToRgba(state.primaryHex, pm * 0.46);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(state.secondaryHex, pm * 0.34);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(moonX + 4, moonY - 3, moonR * 1.07, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Delicate stitched diagonal "frayed picture-book seam" (ほころんだ縫い跡)
    ctx.strokeStyle = hexToRgba(state.accentHex, pm * 0.30);
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(width * 0.18, height * 0.72);
    ctx.quadraticCurveTo(width * 0.50, height * 0.62, width * 0.82, height * 0.69);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 5. Sea-Meets-Earth Horizon Rim & Star-Compass Calibration
  if (state.horizonRimAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const ha = state.horizonRimAlpha;
    const hGrad = ctx.createLinearGradient(0, horizonY, width, horizonY);
    hGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    hGrad.addColorStop(0.22, hexToRgba(state.primaryHex, ha * 0.34));
    hGrad.addColorStop(0.5, hexToRgba(state.accentHex, ha * 0.58));
    hGrad.addColorStop(0.78, hexToRgba(state.secondaryHex, ha * 0.34));
    hGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.strokeStyle = hGrad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(width * 0.05, horizonY);
    ctx.lineTo(width * 0.95, horizonY);
    ctx.stroke();

    // Subtle horizon glow band
    const band = ctx.createLinearGradient(0, horizonY - 22, 0, horizonY + 22);
    band.addColorStop(0, 'rgba(0, 0, 0, 0)');
    band.addColorStop(0.5, hexToRgba(state.primaryHex, ha * 0.12));
    band.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(width * 0.08, horizonY - 22, width * 0.84, 44);
    ctx.restore();
  }

  // 6. 192 BPM Artcore / Neurofunk Astrolabe Shockwave Rings
  if (state.shockwaveAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const ringCount = scale < 0.65 ? 2 : 3;
    for (let i = 0; i < ringCount; i++) {
      const p = (state.shockwaveCycle + i / ringCount) % 1;
      const eased = 1 - (1 - p) * (1 - p);
      const radius = minDim * (0.09 + eased * 0.56);
      const fade = (1 - p) * (1 - p);
      const alpha = state.shockwaveAlpha * fade * 0.44;
      if (alpha < 0.01) continue;
      ctx.strokeStyle = hexToRgba(i % 2 === 0 ? state.primaryHex : state.secondaryHex, alpha);
      ctx.lineWidth = 1.2 + (1 - p) * 1.4;
      ctx.beginPath();
      ctx.arc(cx, skyCenterY, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Nameless Cliff Unfading Echo Ripples (Final Climax & Coda)
  if (state.echoRippleAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const ripples = scale < 0.65 ? 2 : 4;
    for (let i = 0; i < ripples; i++) {
      const p = (((timeSec * 0.34 + i / ripples) % 1) + 1) % 1;
      const rx = width * (0.14 + p * 0.52);
      const ry = minDim * (0.05 + p * 0.24);
      const alpha = state.echoRippleAlpha * (1 - p) * 0.38;
      if (alpha < 0.01) continue;
      ctx.strokeStyle = hexToRgba(i % 2 === 0 ? state.primaryHex : state.secondaryHex, alpha);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(cx, horizonY, rx, ry, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 8. Tasteful Film Chapter Title Intercut (Act I..V openings)
  if (state.chapterIntercut && state.chapterIntercut.alpha > 0.02) {
    const ic = state.chapterIntercut;
    const isNarrow = width < 520;
    const stampY = isNarrow ? height * 0.165 : height * 0.155;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Hairline rule framing the chapter numeral
    const ruleHalf = isNarrow ? 54 : 84;
    ctx.strokeStyle = hexToRgba(state.primaryHex, ic.alpha * 0.42);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width * 0.5 - ruleHalf, stampY - 17);
    ctx.lineTo(width * 0.5 + ruleHalf, stampY - 17);
    ctx.stroke();

    ctx.font = `600 ${isNarrow ? 10 : 11}px "Space Grotesk", system-ui, sans-serif`;
    ctx.fillStyle = hexToRgba(state.primaryHex, ic.alpha * 0.88);
    ctx.fillText(`ACT ${ic.actRoman}  ·  ${ic.enTitle}`, width * 0.5, stampY - 6);

    ctx.font = `500 ${isNarrow ? 14 : 17}px "Cormorant Garamond", "Noto Serif JP", serif`;
    ctx.fillStyle = hexToRgba('#f8f4ff', ic.alpha * 0.92);
    ctx.fillText(ic.jpTitle, width * 0.5, stampY + 13);
    ctx.restore();
  }

  ctx.restore();
}
