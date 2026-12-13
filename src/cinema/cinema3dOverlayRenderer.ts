import type { Cinema3DOverlayParams } from './cinema3dOptics';

export interface Cinema3DOverlayRenderer {
  canvas: HTMLCanvasElement;
  resize: (width: number, height: number) => void;
  render: (
    params: Cinema3DOverlayParams,
    timeSec: number,
    bass: number,
    parallaxX: number,
    parallaxY: number,
    ambientOnly?: boolean,
  ) => void;
  clear: () => void;
  dispose: () => void;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [245, 224, 200];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return [245, 224, 200];
  }
  return [r, g, b];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/** Pre-baked 128x128 organic monochrome 35mm silver-halide grain tile (zero per-frame noise cost) */
function createFilmGrainTile(): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  let seed = 0x51a7c3d9;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n1 = (seed >>> 24) & 255;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n2 = (seed >>> 24) & 255;
    // Triangular distribution around mid-gray for authentic organic film grain
    const lum = (n1 + n2) >> 1;
    data[i] = lum;
    data[i + 1] = lum;
    data[i + 2] = lum;
    data[i + 3] = Math.abs(lum - 128) * 1.65;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Pre-baked smooth cinema lens-falloff radial vignette sprite */
function createVignetteSprite(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, half * 0.34, half, half, half * 1.05);
  g.addColorStop(0, 'rgba(4,5,10,0)');
  g.addColorStop(0.58, 'rgba(4,5,10,0.08)');
  g.addColorStop(0.84, 'rgba(4,5,10,0.48)');
  g.addColorStop(1, 'rgba(3,4,8,0.88)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** Pre-baked subtle CRT/VHS horizontal scanline pattern tile */
function createScanlineTile(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 4;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fillRect(0, 0, 4, 1.5);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 2, 4, 1);
  return c;
}

/**
 * Lightweight half-res screen-space 35mm cinema optical overlay for the 3D WebGL stage.
 * Guarantees rich Pro-Mist halation, light leaks, beat-reactive anamorphic flares,
 * split-tone film grade, chromatic edge split, VHS bands, 24fps grain, and shutter flashes
 * on ALL devices — including Balanced/Lite tiers and software WebGL where EffectComposer is bypassed.
 */
export function createCinema3DOverlayRenderer(container: HTMLElement): Cinema3DOverlayRenderer {
  const canvas = document.createElement('canvas');
  canvas.className = 'neo-3d-optics-overlay';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  const ctx = canvas.getContext('2d', { alpha: true });
  const grainTile = createFilmGrainTile();
  const scanTile = createScanlineTile();
  const vignetteSprite = createVignetteSprite();
  const grainPattern = ctx ? ctx.createPattern(grainTile, 'repeat') : null;
  const scanPattern = ctx ? ctx.createPattern(scanTile, 'repeat') : null;

  let drawW = 640;
  let drawH = 360;

  const resize = (width: number, height: number) => {
    const safeW = Math.max(320, Math.round(width));
    const safeH = Math.max(200, Math.round(height));
    // Half-res optical overlay (max 860px wide): ultra-fast GPU composite + silky optical softness!
    const scale = Math.min(0.65, 860 / safeW);
    const nextW = Math.max(240, Math.round(safeW * scale));
    const nextH = Math.max(150, Math.round(safeH * scale));
    if (nextW !== drawW || nextH !== drawH || canvas.width !== nextW || canvas.height !== nextH) {
      drawW = nextW;
      drawH = nextH;
      canvas.width = drawW;
      canvas.height = drawH;
    }
  };

  resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

  const clear = () => {
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, drawW, drawH);
  };

  const render = (
    p: Cinema3DOverlayParams,
    timeSec: number,
    bass: number,
    parallaxX: number,
    parallaxY: number,
    ambientOnly = false,
  ) => {
    if (!ctx) return;
    const w = drawW;
    const h = drawH;
    const cx = w * 0.5;
    const cy = h * 0.46;
    const maxR = Math.hypot(w, h) * 0.62;
    const scaleMult = ambientOnly ? 0.32 : 1.0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. Matte Film Black-Point Lift + Split-Tone Shadow/Highlight Wash
    if (p.blackLiftAlpha * scaleMult > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = hexToRgba(p.blackLiftColor, p.blackLiftAlpha * 0.58 * scaleMult);
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (p.splitShadowAlpha * scaleMult > 0.015 || p.splitHighlightAlpha * scaleMult > 0.015) {
      ctx.save();
      const splitGrad = ctx.createLinearGradient(0, 0, 0, h);
      splitGrad.addColorStop(0, hexToRgba(p.splitHighlightColor, p.splitHighlightAlpha * 0.46 * scaleMult));
      splitGrad.addColorStop(0.52, 'rgba(0,0,0,0)');
      splitGrad.addColorStop(1, hexToRgba(p.splitShadowColor, p.splitShadowAlpha * 0.52 * scaleMult));
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = splitGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Optional Warmth / Cool Temperature Tint Shift from user Look slider
    if (Math.abs(p.warmthShift) > 0.02 && !ambientOnly) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const warmCol = p.warmthShift > 0 ? '#ffb870' : '#78b8ff';
      ctx.fillStyle = hexToRgba(warmCol, Math.abs(p.warmthShift) * 0.14);
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 2. Pro-Mist 1/4 Atmospheric Halation Bloom (silky luminous haze breathing with music)
    const mistAlpha = (p.proMistAlpha * 0.42 + p.halationAlpha * 0.28) * scaleMult;
    if (mistAlpha > 0.012) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const mx = cx + parallaxX * w * 0.05 + Math.sin(timeSec * 0.37) * w * 0.03;
      const my = cy + parallaxY * h * 0.04;
      const mistG = ctx.createRadialGradient(mx, my, 0, mx, my, maxR * 0.85);
      mistG.addColorStop(0, hexToRgba(p.proMistColor, mistAlpha * 0.72));
      mistG.addColorStop(0.42, hexToRgba(p.halationColor, mistAlpha * 0.36));
      mistG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mistG;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 3. Drifting Dual Cinema Film-Gate Light Leaks
    const leakAlpha = p.lightLeakAlpha * 0.56 * scaleMult;
    if (leakAlpha > 0.012) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const lxA = w * (0.08 + Math.sin(timeSec * 0.24) * 0.06) + parallaxX * w * 0.04;
      const lyA = h * (0.24 + Math.cos(timeSec * 0.19) * 0.08);
      const leakGA = ctx.createRadialGradient(lxA, lyA, 0, lxA, lyA, maxR * 0.56);
      leakGA.addColorStop(0, hexToRgba(p.lightLeakColorA, leakAlpha * (0.72 + bass * 0.28)));
      leakGA.addColorStop(0.5, hexToRgba(p.lightLeakColorA, leakAlpha * 0.22));
      leakGA.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = leakGA;
      ctx.fillRect(0, 0, w, h);

      const lxB = w * (0.92 + Math.cos(timeSec * 0.21) * 0.06) - parallaxX * w * 0.04;
      const lyB = h * (0.76 + Math.sin(timeSec * 0.17) * 0.08);
      const leakGB = ctx.createRadialGradient(lxB, lyB, 0, lxB, lyB, maxR * 0.54);
      leakGB.addColorStop(0, hexToRgba(p.lightLeakColorB, leakAlpha * (0.66 + bass * 0.26)));
      leakGB.addColorStop(0.5, hexToRgba(p.lightLeakColorB, leakAlpha * 0.20));
      leakGB.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = leakGB;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 4. Beat-Reactive Anamorphic Horizontal Cinema Lens Flare Streak (true elliptical Gaussian falloff in X & Y!)
    const flareAlpha = p.anamorphicFlareAlpha * scaleMult;
    if (flareAlpha > 0.025) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const flareY = h * (0.43 + parallaxY * 0.04 + Math.sin(timeSec * 0.6) * 0.012);
      const flareX = cx + parallaxX * w * 0.08;
      const streakRx = w * (0.34 + Math.min(0.24, flareAlpha * 0.36));
      const streakRy = Math.max(4, h * (0.016 + flareAlpha * 0.026));

      // Soft wide anamorphic outer bloom halo (elliptical radial falloff = zero hard rect edges!)
      ctx.save();
      ctx.translate(flareX, flareY);
      ctx.scale(1, streakRy / Math.max(1, streakRx));
      const haloG = ctx.createRadialGradient(0, 0, 0, 0, 0, streakRx);
      haloG.addColorStop(0, hexToRgba(p.anamorphicFlareColor, Math.min(0.72, flareAlpha * 0.68)));
      haloG.addColorStop(0.28, hexToRgba(p.anamorphicFlareColor, flareAlpha * 0.34));
      haloG.addColorStop(0.65, hexToRgba(p.anamorphicFlareColor, flareAlpha * 0.09));
      haloG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = haloG;
      ctx.beginPath();
      ctx.arc(0, 0, streakRx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Razor-fine incandescent core filament
      ctx.save();
      ctx.translate(flareX, flareY);
      ctx.scale(1, Math.max(1.2, streakRy * 0.16) / Math.max(1, streakRx * 0.62));
      const coreG = ctx.createRadialGradient(0, 0, 0, 0, 0, streakRx * 0.62);
      coreG.addColorStop(0, `rgba(255,252,248,${Math.min(0.76, flareAlpha * 0.66).toFixed(3)})`);
      coreG.addColorStop(0.45, hexToRgba(p.anamorphicFlareColor, flareAlpha * 0.28));
      coreG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.arc(0, 0, streakRx * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // 5. Chromatic Edge Prism Refraction Halo (reactive to beats, drops, & VHS/Glitch Look!)
    if (!ambientOnly && p.rgbSplitPx >= 1.35) {
      const splitNorm = Math.min(1, (p.rgbSplitPx - 0.6) / 10);
      const edgeW = Math.max(18, w * (0.05 + splitNorm * 0.065));
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Left crimson-magenta optical fringe (smooth exponential feather)
      const leftG = ctx.createLinearGradient(0, 0, edgeW, 0);
      leftG.addColorStop(0, `rgba(255,44,112,${(splitNorm * 0.28).toFixed(3)})`);
      leftG.addColorStop(0.42, `rgba(255,44,112,${(splitNorm * 0.10).toFixed(3)})`);
      leftG.addColorStop(1, 'rgba(255,44,112,0)');
      ctx.fillStyle = leftG;
      ctx.fillRect(0, 0, edgeW, h);

      // Right electric-cyan optical fringe (smooth exponential feather)
      const rightG = ctx.createLinearGradient(w, 0, w - edgeW, 0);
      rightG.addColorStop(0, `rgba(48,236,255,${(splitNorm * 0.28).toFixed(3)})`);
      rightG.addColorStop(0.42, `rgba(48,236,255,${(splitNorm * 0.10).toFixed(3)})`);
      rightG.addColorStop(1, 'rgba(48,236,255,0)');
      ctx.fillStyle = rightG;
      ctx.fillRect(w - edgeW, 0, edgeW, h);
      ctx.restore();
    }

    // 6. VHS Analog Scanlines & Rolling Tracking Band
    if (!ambientOnly && p.scanlineAlpha > 0.02 && scanPattern) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.36, p.scanlineAlpha * 0.95);
      ctx.fillStyle = scanPattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (!ambientOnly && p.vhsTrackBandAlpha > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const bandY = ((timeSec * 0.22) % 1.25 - 0.12) * h;
      const bandH = Math.max(8, h * (0.035 + p.vhsTrackBandAlpha * 0.045));
      const bandG = ctx.createLinearGradient(0, bandY - bandH, 0, bandY + bandH);
      bandG.addColorStop(0, 'rgba(255,255,255,0)');
      bandG.addColorStop(0.45, `rgba(220,242,255,${(p.vhsTrackBandAlpha * 0.20).toFixed(3)})`);
      bandG.addColorStop(0.55, `rgba(255,108,168,${(p.vhsTrackBandAlpha * 0.16).toFixed(3)})`);
      bandG.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bandG;
      ctx.fillRect(0, bandY - bandH, w, bandH * 2);
      ctx.restore();
    }

    // 7. Sakuga Optical Shutter / Supernova Beat Flash Veil
    if (!ambientOnly && p.beatFlashAlpha > 0.015) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const flashG = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
      flashG.addColorStop(0, `rgba(252,250,255,${(p.beatFlashAlpha * 0.68).toFixed(3)})`);
      flashG.addColorStop(0.5, hexToRgba(p.beatFlashColor, p.beatFlashAlpha * 0.44));
      flashG.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = flashG;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 8. Atmospheric Rim Tint + Cinema Lens Falloff Vignette
    if (p.rimTintAlpha * scaleMult > 0.015) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const rimG = ctx.createRadialGradient(cx, cy, maxR * 0.42, cx, cy, maxR * 1.05);
      rimG.addColorStop(0, 'rgba(0,0,0,0)');
      rimG.addColorStop(1, hexToRgba(p.rimTintColor, p.rimTintAlpha * 0.42 * scaleMult));
      ctx.fillStyle = rimG;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (p.vignetteAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.76, p.vignetteAlpha * (ambientOnly ? 0.55 : 1.0));
      ctx.drawImage(vignetteSprite, 0, 0, w, h);
      ctx.restore();
    }

    // 9. Organic 24fps Monochrome 35mm Film Grain
    if (!ambientOnly && p.grainAlpha > 0.008 && grainPattern) {
      const grainStep = Math.floor(timeSec * 24);
      const gx = (grainStep * 47) % 128;
      const gy = (grainStep * 83) % 128;
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = Math.min(0.32, p.grainAlpha * 2.1);
      ctx.translate(-gx, -gy);
      ctx.fillStyle = grainPattern;
      ctx.fillRect(gx, gy, w + 128, h + 128);
      ctx.restore();
    }

    // 10. Crisp Dead-Stop Blackout Veil (e.g. Ep.Custom 3 ending)
    if (p.blackoutAlpha > 0.005) {
      ctx.save();
      ctx.fillStyle = `rgba(5,3,10,${Math.min(1, p.blackoutAlpha).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  };

  const dispose = () => {
    clear();
    if (canvas.parentElement === container) {
      container.removeChild(canvas);
    }
  };

  return {
    canvas,
    resize,
    render,
    clear,
    dispose,
  };
}
