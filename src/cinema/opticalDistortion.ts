/**
 * Genuine Optical CRT Barrel-Curved Raster & Pixel-Buffer Displacement Suite
 *
 * Replaces flat geometric scanline bars (`fillRect` / `repeating-linear-gradient`)
 * and fake colored glitch rectangles with physically grounded optical effects:
 *  1. Radial Brown-Conrady barrel-curved CRT scanline raster + RGB aperture-grille phosphor mask
 *     (cached per viewport size so runtime cost is a single 60fps `drawImage` blit).
 *  2. True pixel-buffer VHS magnetic head-tracking S-wave horizontal shear & chroma bleed
 *     sampling actual rendered scene pixels (zero floating gradient rectangles).
 *  3. True pixel-buffer horizontal glitch tear slices with per-channel R/C optical offset
 *     sampling actual rendered scene pixels (zero painted neon interference bars).
 *  4. Organic curved 35mm emulsion micro-hairs & gate dust flecks (zero full-height straight lines).
 */

import {
  resolveBinaryDataDrumSpam,
  resolveBinaryDataSectionImpact,
  resolveBinaryDataStutterGateDim,
} from './pianoFlashbackReel';

export interface CurvedCrtRasterSpec {
  width: number;
  height: number;
  /** Radial barrel curvature factor k (>0 curves scanlines like a convex CRT glass tube) */
  barrelK: number;
  /** Nominal scanline spacing in logical pixels at screen center */
  linePitchPx: number;
  /** Subtle RGB aperture-grille phosphor mask strength (0..1) */
  phosphorStrength: number;
}

export interface BarrelPoint {
  x: number;
  y: number;
  /** Radial edge attenuation (1 at center, smoothly tapering toward curved tube corners) */
  edgeWeight: number;
}

export interface VhsTrackingSlice {
  /** Source/destination vertical coordinate in pixels */
  y: number;
  /** Slice height in pixels */
  height: number;
  /** Horizontal pixel shear displacement (positive = right, negative = left) */
  shiftX: number;
  /** Subtle red/cyan magnetic chroma phase lag in pixels */
  chromaLagX: number;
  /** Subtle luminance jitter factor (-0.1..+0.12) */
  lumaJitter: number;
}

export interface GlitchPixelSlice {
  /** Vertical start coordinate in physical canvas pixels */
  sy: number;
  /** Slice height in physical canvas pixels */
  height: number;
  /** Real horizontal pixel displacement applied to the sampled scene strip */
  offsetX: number;
  /** Additional optical red/cyan chromatic separation along this torn slice */
  rgbSplitX: number;
  /** Blend alpha of the displaced slice */
  alpha: number;
}

export interface FilmEmulsionFleck {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  widthPx: number;
  alpha: number;
  isSpeck: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function deterministicHash(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Pure Brown-Conrady radial barrel curvature mapping for a physical CRT glass face.
 * Maps normalized tube coordinates `(u, v) in [-1, 1]` to curved screen pixels.
 * Notice that for a constant scanline `v != 0`, as `|u|` increases toward left/right edges,
 * `r2 = u^2 + v^2` grows and `vCurved = v * (1 + k * r2)` bows outward symmetrically —
 * creating authentic convex cathode-ray scanline curvature instead of flat straight bars.
 */
export function computeBarrelCurvedCrtPoint(
  u: number,
  v: number,
  width: number,
  height: number,
  barrelK: number,
): BarrelPoint {
  const k = clamp(Number.isFinite(barrelK) ? barrelK : 0.14, 0, 0.45);
  const r2 = u * u + v * v;
  // Normalize scale so center remains 1:1 and curved corners stay gracefully inside the viewport
  const normScale = 1 / (1 + k * 0.42);
  const distort = (1 + k * r2) * normScale;
  const cu = u * distort;
  const cv = v * distort;
  const x = (cu * 0.5 + 0.5) * width;
  const y = (cv * 0.5 + 0.5) * height;
  const radialDist = Math.sqrt(r2 * 0.5);
  const edgeWeight = clamp(1 - Math.max(0, radialDist - 0.68) * 1.15, 0.25, 1);
  return { x, y, edgeWeight };
}

/**
 * Computes curved scanline polyline sample points across X for a single CRT raster row `v`.
 */
export function computeCurvedScanlinePath(
  v: number,
  width: number,
  height: number,
  barrelK: number,
  segments = 24,
): BarrelPoint[] {
  const segCount = Math.max(8, Math.round(segments));
  const pts: BarrelPoint[] = [];
  for (let i = 0; i <= segCount; i++) {
    const u = -1.04 + (2.08 * i) / segCount;
    pts.push(computeBarrelCurvedCrtPoint(u, v, width, height, barrelK));
  }
  return pts;
}

/**
 * Pure VHS magnetic tape head-tracking distortion solver.
 * Instead of painting a flat gradient rectangle scrolling up/down, this computes real
 * horizontal pixel-displacement slices across a Gaussian-windowed tracking distortion band
 * (plus authentic bottom-edge VHS head-switching skew).
 */
export function computeVhsTrackingSlices(params: {
  height: number;
  timeSec: number;
  strength: number;
  maxShiftPx?: number;
}): VhsTrackingSlice[] {
  const height = Math.max(1, Math.round(params.height));
  const strength = clamp(Number.isFinite(params.strength) ? params.strength : 0, 0, 1);
  if (strength <= 0.03 || height < 32) return [];

  const t = Number.isFinite(params.timeSec) ? params.timeSec : 0;
  const maxShift = clamp(params.maxShiftPx ?? Math.max(5, height * 0.016), 3, 28) * strength;
  const slices: VhsTrackingSlice[] = [];

  // 1. Slow-moving magnetic head-tracking S-wave warp zone (smooth pixel shear, ZERO colored rect!)
  const bandCenterFrac = ((t * 0.09) % 1.18) - 0.09;
  const bandCenterY = bandCenterFrac * height;
  const bandHalfH = clamp(Math.round(height * (0.028 + strength * 0.022)), 10, 48);
  const sliceH = Math.max(2, Math.round(bandHalfH / 7));

  for (let dy = -bandHalfH; dy <= bandHalfH; dy += sliceH) {
    const y = Math.round(bandCenterY + dy);
    if (y + sliceH < 0 || y >= height) continue;
    const norm = dy / Math.max(1, bandHalfH); // -1..+1
    const envelope = Math.exp(-norm * norm * 3.2);
    if (envelope < 0.08) continue;

    // Asymmetric analog horizontal sync wobble (curved S-wave + high-frequency tape flutter)
    const flutter = Math.sin(t * 29.0 + dy * 0.55) * 0.35 + Math.cos(t * 13.7 - dy * 0.22) * 0.25;
    const wave = Math.sin(norm * Math.PI * 1.45 + t * 4.2) + flutter;
    const shiftX = wave * maxShift * envelope;
    const chromaLagX = (1.8 + strength * 3.8) * envelope * (shiftX >= 0 ? 1 : -1);
    const lumaJitter = (deterministicHash(Math.floor(t * 24) * 11.3 + dy) - 0.45) * 0.14 * envelope * strength;

    slices.push({
      y: clamp(y, 0, height - 1),
      height: Math.min(sliceH, height - clamp(y, 0, height - 1)),
      shiftX,
      chromaLagX,
      lumaJitter,
    });
  }

  // 2. Authentic VHS bottom-edge helical head-switching skew (bottom ~2.2% of frame)
  const headSwitchH = clamp(Math.round(height * 0.022), 4, 16);
  const hsSliceH = Math.max(2, Math.floor(headSwitchH / 3));
  for (let i = 0; i < 3; i++) {
    const sy = height - headSwitchH + i * hsSliceH;
    const weight = (i + 1) / 3;
    const jitter = Math.sin(t * 37.0 + i * 2.3) * 0.5 + 0.5;
    slices.push({
      y: clamp(sy, 0, height - 1),
      height: Math.min(hsSliceH, height - clamp(sy, 0, height - 1)),
      shiftX: maxShift * (0.45 + jitter * 0.65) * weight,
      chromaLagX: 2.2 * weight * strength,
      lumaJitter: 0.04 * weight * strength,
    });
  }

  return slices;
}

/**
 * Pure horizontal pixel-buffer glitch displacement solver.
 * Replaces painted pink/cyan `fillRect` bars with real displaced image strips sampled
 * from the rendered scene buffer.
 */
export function computeGlitchDisplacementSlices(params: {
  physHeight: number;
  splitPx: number;
  overdriveLevel: number;
  seed: number;
  dpr: number;
}): GlitchPixelSlice[] {
  const physH = Math.max(1, Math.round(params.physHeight));
  const splitPx = Math.max(0, Number.isFinite(params.splitPx) ? params.splitPx : 0);
  const overdrive = clamp(Number.isFinite(params.overdriveLevel) ? params.overdriveLevel : 0, 0, 1);
  const dpr = clamp(Number.isFinite(params.dpr) ? params.dpr : 1, 1, 3);
  if (splitPx < 2.2 || physH < 24) return [];

  const intensity = clamp((splitPx - 2.0) / 8.5 + overdrive * 0.45, 0, 1.85);
  const sliceCount = splitPx >= 14.0 ? 8 : splitPx >= 8.0 ? 6 : splitPx >= 4.5 ? 4 : 2;
  const slices: GlitchPixelSlice[] = [];

  for (let i = 0; i < sliceCount; i++) {
    const h0 = deterministicHash(params.seed * 3.17 + i * 19.31);
    const h1 = deterministicHash(params.seed * 7.43 + i * 29.73);
    const h2 = deterministicHash(params.seed * 11.19 + i * 41.17);

    // Keep slices organically varied in height and spread cleanly across the frame
    const yFrac = 0.05 + h0 * 0.86;
    const bandH = Math.max(
      Math.round(3 * dpr),
      Math.round(physH * (0.008 + h1 * (splitPx >= 13 ? 0.036 : 0.026))),
    );
    const sy = clamp(Math.round(yFrac * physH), 0, Math.max(0, physH - bandH));
    const dir = h2 >= 0.5 ? 1 : -1;
    const offsetX = dir * Math.round((4 + h1 * 22) * intensity * dpr);
    const rgbSplitX = Math.round((2 + h0 * 7) * intensity * dpr);
    const alpha = clamp(0.68 + overdrive * 0.24, 0.55, 0.96);

    slices.push({
      sy,
      height: Math.min(bandH, physH - sy),
      offsetX,
      rgbSplitX,
      alpha,
    });
  }

  return slices;
}

/**
 * Pure generator for organic curved 35mm film emulsion micro-hairs & gate dust specks.
 * Replaces crude full-height vertical 1px `fillRect(sx, 0, 1, height)` lines.
 */
export function computeFilmEmulsionArtifacts(params: {
  width: number;
  height: number;
  timeSec: number;
  alpha: number;
}): FilmEmulsionFleck[] {
  const alpha = clamp(Number.isFinite(params.alpha) ? params.alpha : 0, 0, 1);
  if (alpha <= 0.04 || params.width < 32 || params.height < 32) return [];

  // Authentic 24fps film gate cadence (12-24Hz discrete emulsion frames)
  const tick = Math.floor((Number.isFinite(params.timeSec) ? params.timeSec : 0) * 16);
  const count = alpha > 0.28 ? 5 : 3;
  const out: FilmEmulsionFleck[] = [];

  for (let i = 0; i < count; i++) {
    const h0 = deterministicHash(tick * 13.7 + i * 37.3);
    const h1 = deterministicHash(tick * 23.1 + i * 53.9);
    const h2 = deterministicHash(tick * 31.3 + i * 71.1);
    const h3 = deterministicHash(tick * 41.9 + i * 89.7);

    const x0 = h0 * params.width;
    const y0 = h1 * params.height;
    const isSpeck = h2 < 0.48;
    const segLen = isSpeck
      ? 2 + h3 * 3.5
      : Math.min(params.height * 0.14, 18 + h3 * 54);
    const angle = (h2 - 0.5) * Math.PI * 1.4;
    const bend = (h3 - 0.5) * segLen * 0.55;

    const x1 = x0 + Math.cos(angle) * segLen;
    const y1 = y0 + Math.sin(angle) * segLen;
    const cx = (x0 + x1) * 0.5 - Math.sin(angle) * bend;
    const cy = (y0 + y1) * 0.5 + Math.cos(angle) * bend;

    out.push({
      x0,
      y0,
      cx,
      cy,
      x1,
      y1,
      widthPx: isSpeck ? 1.1 + h0 * 0.8 : 0.75 + h1 * 0.45,
      alpha: clamp(alpha * (isSpeck ? 0.34 : 0.26), 0.04, 0.38),
      isSpeck,
    });
  }

  return out;
}

// ============================================================================
// CACHED BARREL-CURVED CRT OVERLAY & REAL PIXEL-DISPLACEMENT CANVAS PASSES
// ============================================================================

interface CachedCrtTexture {
  key: string;
  canvas: HTMLCanvasElement;
}

const crtOverlayCache = new Map<string, CachedCrtTexture>();
const MAX_CRT_CACHE = 4;

/**
 * Builds (or returns cached) genuine Brown-Conrady barrel-curved CRT scanline +
 * subtle RGB aperture-grille phosphor overlay + curved glass bezel shadow.
 * Drawn in a single `drawImage` blit per frame (zero per-frame geometry loops!).
 */
function acquireCurvedCrtCanvas(spec: CurvedCrtRasterSpec): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || spec.width < 32 || spec.height < 32) return null;
  // Quantize resolution slightly (half-res or capped 960px wide) for ultra-crisp curved optics + fast 60fps blit
  const w = Math.max(160, Math.min(960, Math.round(spec.width)));
  const h = Math.max(90, Math.min(540, Math.round(spec.height)));
  const pitch = clamp(Math.round(spec.linePitchPx), 3, 6);
  const k = clamp(spec.barrelK, 0.06, 0.32);
  const phos = clamp(spec.phosphorStrength, 0, 1);
  const key = `${w}x${h}:${pitch}:${k.toFixed(2)}:${phos.toFixed(2)}`;

  const hit = crtOverlayCache.get(key);
  if (hit) return hit.canvas;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.clearRect(0, 0, w, h);

  // 1. Barrel-curved cathode-ray scanlines (genuinely bow along radial CRT glass curvature!)
  const rowCount = Math.ceil((h * 1.12) / pitch);
  octx.lineCap = 'round';
  octx.lineJoin = 'round';
  for (let row = 0; row <= rowCount; row++) {
    const v = -1.06 + (2.12 * row) / Math.max(1, rowCount);
    const pts = computeCurvedScanlinePath(v, w, h, k, 22);

    // Dark inter-scanline phosphor gap (curved!)
    octx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) octx.moveTo(pts[i].x, pts[i].y);
      else octx.lineTo(pts[i].x, pts[i].y);
    }
    octx.strokeStyle = 'rgba(5, 2, 12, 0.72)';
    octx.lineWidth = Math.max(1, pitch * 0.34);
    octx.stroke();

    // Subtle warm/cool phosphor bloom lip just below the curved scan beam
    if (phos > 0.05) {
      octx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) octx.moveTo(pts[i].x, pts[i].y + pitch * 0.38);
        else octx.lineTo(pts[i].x, pts[i].y + pitch * 0.38);
      }
      const triadColor =
        row % 3 === 0
          ? `rgba(255, 118, 152, ${(0.085 * phos).toFixed(3)})`
          : row % 3 === 1
            ? `rgba(128, 255, 198, ${(0.072 * phos).toFixed(3)})`
            : `rgba(112, 206, 255, ${(0.085 * phos).toFixed(3)})`;
      octx.strokeStyle = triadColor;
      octx.lineWidth = Math.max(0.75, pitch * 0.18);
      octx.stroke();
    }
  }

  // 2. Curved CRT vertical aperture-grille ribs (subtle bowed phosphor columns near edges)
  if (phos > 0.08) {
    const colSteps = 36;
    octx.lineWidth = 0.85;
    octx.strokeStyle = `rgba(10, 5, 18, ${(0.14 * phos).toFixed(3)})`;
    for (let c = 0; c <= colSteps; c++) {
      const u = -1.04 + (2.08 * c) / colSteps;
      octx.beginPath();
      for (let s = 0; s <= 14; s++) {
        const v = -1.06 + (2.12 * s) / 14;
        const p = computeBarrelCurvedCrtPoint(u, v, w, h, k);
        if (s === 0) octx.moveTo(p.x, p.y);
        else octx.lineTo(p.x, p.y);
      }
      octx.stroke();
    }
  }

  // 3. Curved CRT glass-tube corner shadow (authentic rounded cathode-ray bezel falloff)
  const cx = w * 0.5;
  const cy = h * 0.5;
  const outerR = Math.hypot(w, h) * 0.54;
  const glassVig = octx.createRadialGradient(cx, cy, outerR * 0.62, cx, cy, outerR * 1.04);
  glassVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  glassVig.addColorStop(0.78, 'rgba(6, 2, 12, 0.22)');
  glassVig.addColorStop(1, 'rgba(3, 1, 8, 0.74)');
  octx.fillStyle = glassVig;
  octx.fillRect(0, 0, w, h);

  if (crtOverlayCache.size >= MAX_CRT_CACHE) {
    const firstKey = crtOverlayCache.keys().next().value;
    if (firstKey !== undefined) crtOverlayCache.delete(firstKey);
  }
  crtOverlayCache.set(key, { key, canvas: off });
  return off;
}

/**
 * Draws the barrel-curved CRT optical raster & phosphor mask onto the active 2D canvas.
 * Replaces flat horizontal `getScanlinePattern` tiles everywhere.
 */
export function renderCurvedCrtOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  alpha: number,
  options?: { barrelK?: number; linePitchPx?: number; phosphorStrength?: number },
): void {
  const a = clamp(alpha, 0, 0.55);
  if (a <= 0.02 || width < 32 || height < 32) return;
  const tex = acquireCurvedCrtCanvas({
    width,
    height,
    barrelK: options?.barrelK ?? 0.14,
    linePitchPx: options?.linePitchPx ?? 4,
    phosphorStrength: options?.phosphorStrength ?? 0.72,
  });
  if (!tex) return;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tex, 0, 0, tex.width, tex.height, 0, 0, width, height);
  ctx.restore();
}

let vhsScratchCanvas: HTMLCanvasElement | null = null;
let vhsScratchCtx: CanvasRenderingContext2D | null = null;

/**
 * True Pixel-Displaced VHS Magnetic Head-Tracking & Head-Switching Pass.
 * Captures the live rendered canvas into a half-res scratch buffer and re-projects
 * curved S-wave displaced horizontal pixel strips with subtle magnetic chroma lag —
 * completely eliminating fake floating gradient rectangles!
 */
export function applyTrueVhsTrackingWarp(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  timeSec: number,
  strength: number,
): void {
  const s = clamp(strength, 0, 1);
  const physW = sourceCanvas.width;
  const physH = sourceCanvas.height;
  if (s <= 0.03 || physW < 32 || physH < 32 || typeof document === 'undefined') return;

  const slices = computeVhsTrackingSlices({
    height: physH,
    timeSec,
    strength: s,
  });
  if (slices.length === 0) return;

  if (!vhsScratchCanvas) {
    vhsScratchCanvas = document.createElement('canvas');
    vhsScratchCtx = vhsScratchCanvas.getContext('2d', { alpha: false });
  }
  if (!vhsScratchCanvas || !vhsScratchCtx) return;

  // Capture half-res snapshot of live scene for ultra-fast slice displacement
  const sw = Math.max(64, Math.round(physW * 0.5));
  const sh = Math.max(36, Math.round(physH * 0.5));
  if (vhsScratchCanvas.width !== sw || vhsScratchCanvas.height !== sh) {
    vhsScratchCanvas.width = sw;
    vhsScratchCanvas.height = sh;
  }
  vhsScratchCtx.setTransform(1, 0, 0, 1, 0, 0);
  vhsScratchCtx.imageSmoothingEnabled = true;
  vhsScratchCtx.drawImage(sourceCanvas, 0, 0, physW, physH, 0, 0, sw, sh);

  const scaleY = sh / physH;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    const srcY = clamp(sl.y * scaleY, 0, Math.max(0, sh - 1));
    const srcH = Math.max(1, Math.min(sh - srcY, sl.height * scaleY));
    const dx = Math.round(sl.shiftX);

    // 1. Displace actual underlying artwork pixels horizontally along the tracking curve
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.92;
    ctx.drawImage(vhsScratchCanvas, 0, srcY, sw, srcH, dx, sl.y, physW, sl.height);

    // Edge wrap fill when shifted so no black seam appears on left/right border
    if (dx > 0) {
      ctx.drawImage(vhsScratchCanvas, 0, srcY, Math.max(2, sw * 0.04), srcH, 0, sl.y, dx + 1, sl.height);
    } else if (dx < 0) {
      ctx.drawImage(
        vhsScratchCanvas,
        Math.max(0, sw - Math.max(2, sw * 0.04)),
        srcY,
        Math.max(2, sw * 0.04),
        srcH,
        physW + dx - 1,
        sl.y,
        -dx + 2,
        sl.height,
      );
    }

    // 2. Authentic analog tape chroma lag (real shifted scene pixels blended lightly!)
    if (Math.abs(sl.chromaLagX) >= 1.2) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = clamp(0.14 * s, 0.04, 0.16);
      ctx.drawImage(
        vhsScratchCanvas,
        0,
        srcY,
        sw,
        srcH,
        dx + Math.round(sl.chromaLagX),
        sl.y,
        physW,
        sl.height,
      );
    }
  }

  ctx.restore();
}

/**
 * True Pixel-Displaced Glitch Tear Pass (operates directly on the captured `prismSrcCanvas`
 * and `prismTintCanvas` buffers). Displaces actual horizontal slices of the rendered scene
 * with per-channel RGB prism offset — ZERO painted colored rectangles!
 */
export function applyTrueGlitchPixelSlices(params: {
  ctx: CanvasRenderingContext2D;
  srcCanvas: HTMLCanvasElement;
  tintCanvas: HTMLCanvasElement;
  tintCtx: CanvasRenderingContext2D;
  physW: number;
  physH: number;
  splitPx: number;
  overdriveLevel: number;
  seed: number;
  dpr: number;
}): void {
  const { ctx, srcCanvas, tintCanvas, tintCtx, physW, physH, splitPx, overdriveLevel, seed, dpr } = params;
  const slices = computeGlitchDisplacementSlices({
    physHeight: physH,
    splitPx,
    overdriveLevel,
    seed,
    dpr,
  });
  if (slices.length === 0) return;

  const sw = srcCanvas.width;
  const sh = srcCanvas.height;
  const scaleY = sh / physH;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;

  // Pre-build crimson & cyan tinted versions of the scene once if needed (tiny 1/4-res canvas!)
  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    const srcY = clamp(sl.sy * scaleY, 0, Math.max(0, sh - 1));
    const srcH = Math.max(1, Math.min(sh - srcY, sl.height * scaleY));

    // 1. Real displaced pixel slice copied from live scene (with edge-wrap fill so no dark border notch appears)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = sl.alpha;
    ctx.drawImage(srcCanvas, 0, srcY, sw, srcH, sl.offsetX, sl.sy, physW, sl.height);
    const edgeW = Math.max(2, sw * 0.04);
    if (sl.offsetX > 0) {
      ctx.drawImage(srcCanvas, 0, srcY, edgeW, srcH, 0, sl.sy, sl.offsetX + 1, sl.height);
    } else if (sl.offsetX < 0) {
      ctx.drawImage(srcCanvas, Math.max(0, sw - edgeW), srcY, edgeW, srcH, physW + sl.offsetX - 1, sl.sy, -sl.offsetX + 2, sl.height);
    }

    // 2. Per-channel optical prism fringe along the displaced slice edge (crisp real image edge refraction, never opaque bars!)
    if (sl.rgbSplitX >= 2) {
      tintCtx.setTransform(1, 0, 0, 1, 0, 0);
      tintCtx.globalCompositeOperation = 'copy';
      tintCtx.drawImage(srcCanvas, 0, srcY, sw, srcH, 0, srcY, sw, srcH);
      tintCtx.globalCompositeOperation = 'multiply';
      tintCtx.fillStyle = i % 2 === 0 ? '#ff3b7c' : '#38e8ff';
      tintCtx.fillRect(0, srcY, sw, srcH);

      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = clamp(0.14 + overdriveLevel * 0.10, 0.12, 0.24);
      ctx.drawImage(
        tintCanvas,
        0,
        srcY,
        sw,
        srcH,
        sl.offsetX + (i % 2 === 0 ? sl.rgbSplitX : -sl.rgbSplitX),
        sl.sy,
        physW,
        sl.height,
      );
    }
  }

  ctx.restore();
}

/**
 * Renders subtle, curved organic 35mm emulsion micro-hairs & gate dust specks
 * (replaces full-viewport straight 1px geometric vertical rectangles).
 */
export function renderOrganicFilmEmulsionArtifacts(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  alpha: number,
  tintColor: string,
): void {
  const artifacts = computeFilmEmulsionArtifacts({ width, height, timeSec, alpha });
  if (artifacts.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (let i = 0; i < artifacts.length; i++) {
    const a = artifacts[i];
    ctx.globalAlpha = a.alpha;
    if (a.isSpeck) {
      ctx.fillStyle = tintColor;
      ctx.beginPath();
      ctx.arc(a.x0, a.y0, a.widthPx, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = tintColor;
      ctx.lineWidth = a.widthPx;
      ctx.beginPath();
      ctx.moveTo(a.x0, a.y0);
      ctx.quadraticCurveTo(a.cx, a.cy, a.x1, a.y1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export interface CinemaOpticsFrameState {
  /** Bell-curved optical focus-pull intensity during scene transitions (0 at rest, peaks mid-cut) */
  rackFocusAlpha: number;
  /** Vintage anamorphic lens peripheral field-curvature softness (0..0.38; center stays razor sharp) */
  fieldCurvatureAlpha: number;
  /** Subtle 24fps 35mm optical projector gate-weave horizontal offset in CSS pixels (-0.38..+0.38) */
  gateWeaveX: number;
  /** Subtle 24fps 35mm optical projector gate-weave vertical offset in CSS pixels (-0.38..+0.38) */
  gateWeaveY: number;
  /** Multi-plane atmospheric aerial perspective haze inserted between far & near parallax planes */
  aerialHazeAlpha: number;
}

/**
 * Pure deterministic cinema-camera optics solver for 2.5D Story Diorama rendering.
 * Computes:
 *  - Smooth bell-curved optical rack focus during scene transitions (`fadeAlpha < 1`)
 *  - Vintage anamorphic peripheral field-curvature softness (razor-sharp focal center)
 *  - Authentic 24fps 35mm gate-weave micro-breathing (±0.35px when analog is enabled)
 *  - Subtle aerial perspective depth veil separating distant sky/backdrop from foreground planes
 */
export function computeCinemaOpticsFrameState(params: {
  fadeAlpha: number;
  timeSec: number;
  intensity?: number;
  enableGlow?: boolean;
  enableAnalog?: boolean;
  bypass?: boolean;
  layerCount?: number;
}): CinemaOpticsFrameState {
  if (params.bypass) {
    return {
      rackFocusAlpha: 0,
      fieldCurvatureAlpha: 0,
      gateWeaveX: 0,
      gateWeaveY: 0,
      aerialHazeAlpha: 0,
    };
  }

  const intensity = clamp(params.intensity ?? 1, 0, 1.25);
  const glowScale = params.enableGlow === false ? 0 : 1;
  const analogScale = params.enableAnalog === false ? 0 : 1;
  const fade = clamp(Number.isFinite(params.fadeAlpha) ? params.fadeAlpha : 1, 0, 1);

  // Bell-curved rack focus on scene transitions (strictly 0 when fade === 0 or fade === 1)
  const rackBell = fade > 0.001 && fade < 0.999 ? Math.sin(fade * Math.PI) : 0;
  const rackFocusAlpha = clamp(rackBell * rackBell * 0.42 * intensity, 0, 0.48);

  // Vintage anamorphic prime peripheral lens field-curvature softness
  const fieldCurvatureAlpha = clamp(0.24 * intensity * glowScale, 0, 0.36);

  // 24fps 35mm projector optical gate weave (organic sub-pixel micro-tremor)
  const t = Number.isFinite(params.timeSec) ? params.timeSec : 0;
  const frame24 = Math.floor(t * 24);
  const weaveScale = 0.34 * analogScale * Math.min(1, intensity);
  const gateWeaveX =
    weaveScale > 0
      ? (Math.sin(frame24 * 0.71) * 0.6 + (deterministicHash(frame24 * 3.17) - 0.5) * 0.8) * weaveScale
      : 0;
  const gateWeaveY =
    weaveScale > 0
      ? (Math.cos(frame24 * 0.53) * 0.6 + (deterministicHash(frame24 * 5.93 + 11) - 0.5) * 0.8) * weaveScale
      : 0;

  // Multi-plane aerial perspective haze (only when scene has >= 2 distinct depth layers)
  const layers = Math.max(0, Math.round(params.layerCount ?? 1));
  const aerialHazeAlpha = layers >= 2 ? clamp(0.085 * intensity * (0.4 + 0.6 * glowScale), 0, 0.14) : 0;

  return {
    rackFocusAlpha,
    fieldCurvatureAlpha,
    gateWeaveX,
    gateWeaveY,
    aerialHazeAlpha,
  };
}

let lensSoftCanvas: HTMLCanvasElement | null = null;
let lensSoftCtx: CanvasRenderingContext2D | null = null;
let lensMaskCanvas: HTMLCanvasElement | null = null;
let lensMaskCtx: CanvasRenderingContext2D | null = null;
let lensMaskDims = '';

/**
 * GPU-fast Cinema Lens Optics Pass (ZERO `ctx.filter` stalls!).
 * Downsamples the rendered frame to a soft 1/6-res mipmap and composites it through:
 *  1. An inverted elliptical focal-plane aperture mask (razor-sharp center focal plane,
 *     silky anamorphic lens field-curvature falloff at the extreme corners & top/bottom edges).
 *  2. Full-frame smooth rack-focus breathing during scene transitions (`rackFocusAlpha > 0`).
 */
export function applyCinemaLensOpticsPass(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  optics: Pick<CinemaOpticsFrameState, 'rackFocusAlpha' | 'fieldCurvatureAlpha'>,
  preDownsampledCanvas?: HTMLCanvasElement | null,
): void {
  const edgeAlpha = clamp(optics.fieldCurvatureAlpha, 0, 0.38);
  const rackAlpha = clamp(optics.rackFocusAlpha, 0, 0.48);
  if ((edgeAlpha <= 0.02 && rackAlpha <= 0.02) || typeof document === 'undefined') return;

  const physW = sourceCanvas.width;
  const physH = sourceCanvas.height;
  if (physW < 32 || physH < 32) return;

  const sw = Math.max(48, Math.round(physW / 6));
  const sh = Math.max(28, Math.round(physH / 6));

  if (!lensSoftCanvas) {
    lensSoftCanvas = document.createElement('canvas');
    lensSoftCtx = lensSoftCanvas.getContext('2d');
    lensMaskCanvas = document.createElement('canvas');
    lensMaskCtx = lensMaskCanvas.getContext('2d');
  }
  if (!lensSoftCanvas || !lensSoftCtx || !lensMaskCanvas || !lensMaskCtx) return;

  if (lensSoftCanvas.width !== sw || lensSoftCanvas.height !== sh) {
    lensSoftCanvas.width = sw;
    lensSoftCanvas.height = sh;
  }

  // 1. Capture soft optical mipmap (reuses shared quarter-res frame snapshot when available to avoid duplicate full-Retina readbacks!)
  const sampleSrc =
    preDownsampledCanvas && preDownsampledCanvas.width >= sw && preDownsampledCanvas.height >= sh
      ? preDownsampledCanvas
      : sourceCanvas;
  lensSoftCtx.setTransform(1, 0, 0, 1, 0, 0);
  lensSoftCtx.globalCompositeOperation = 'copy';
  lensSoftCtx.imageSmoothingEnabled = true;
  lensSoftCtx.imageSmoothingQuality = 'medium';
  lensSoftCtx.drawImage(sampleSrc, 0, 0, sampleSrc.width, sampleSrc.height, 0, 0, sw, sh);

  // 2. Full-frame optical rack-focus breath during scene transitions
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'medium';

  if (rackAlpha > 0.02) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = rackAlpha;
    ctx.drawImage(lensSoftCanvas, 0, 0, sw, sh, 0, 0, physW, physH);
  }

  // 3. Peripheral anamorphic lens field-curvature softness (center 56% stays 100% razor sharp!)
  if (edgeAlpha > 0.02) {
    const dimKey = `${sw}x${sh}`;
    if (lensMaskDims !== dimKey) {
      lensMaskDims = dimKey;
      lensMaskCanvas.width = sw;
      lensMaskCanvas.height = sh;
      lensMaskCtx.clearRect(0, 0, sw, sh);
      const r = Math.hypot(sw, sh) * 0.52;
      const g = lensMaskCtx.createRadialGradient(sw * 0.5, sh * 0.48, r * 0.54, sw * 0.5, sh * 0.48, r * 1.04);
      g.addColorStop(0, 'rgba(0, 0, 0, 0)');
      g.addColorStop(0.58, 'rgba(0, 0, 0, 0.22)');
      g.addColorStop(1, 'rgba(0, 0, 0, 1)');
      lensMaskCtx.fillStyle = g;
      lensMaskCtx.fillRect(0, 0, sw, sh);
    }

    // Apply aperture mask directly onto the 1/6-res soft buffer via destination-in
    lensSoftCtx.globalCompositeOperation = 'destination-in';
    lensSoftCtx.drawImage(lensMaskCanvas, 0, 0);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = edgeAlpha;
    ctx.drawImage(lensSoftCanvas, 0, 0, sw, sh, 0, 0, physW, physH);
  }

  ctx.restore();
}

// ============================================================================
// AUDIO-REACTIVE CAMERA & EXTREME OPTICAL PEAK SOLVER (ZERO AI-SLOP)
// ============================================================================

export type ExtremeOpticsPhase =
  | 'none'
  | 'calm-bridge'
  | 'drop-ignition'
  | 'switch-shock'
  | 'breakbeat-strobe'
  | 'speedcore-surge'
  | 'rawstyle-detonation'
  | 'extratone-singularity'
  | 'supernova-climax';

export interface AudioReactiveOpticsInput {
  trackId: 'carousel' | 'huntress' | 'custom' | 'custom2' | 'custom3' | 'custom4' | 'custom5' | 'custom6';
  songTimeSec: number;
  timeSec: number;
  bass: number;
  mid: number;
  treble: number;
  kickImpulse: number;
  kickFired?: boolean;
  kickCount?: number;
  snareImpulse: number;
  snareFired?: boolean;
  dropImpact: number;
  minigunHeat: number;
  playing: boolean;
  intensity?: number;
  enableGlow?: boolean;
  enableAnalog?: boolean;
  bypass?: boolean;
}

export interface AudioReactiveOpticsState {
  zoomPunch: number;
  rollTargetRad: number;
  recoilX: number;
  recoilY: number;
  rgbSplitAddPx: number;
  vhsShearAdd: number;
  radialZoomBlur: number;
  echoTrailAlpha: number;
  proMistAdd: number;
  anamorphicAdd: number;
  crtBarrelK: number;
  crtAlphaAdd: number;
  negativeFlash: number;
  exposureFlash: number;
  contrastBoost: number;
  saturateBoost: number;
  extremePhase: ExtremeOpticsPhase;
}

const NEUTRAL_REACTIVE_OPTICS: AudioReactiveOpticsState = {
  zoomPunch: 0,
  rollTargetRad: 0,
  recoilX: 0,
  recoilY: 0,
  rgbSplitAddPx: 0,
  vhsShearAdd: 0,
  radialZoomBlur: 0,
  echoTrailAlpha: 0,
  proMistAdd: 0,
  anamorphicAdd: 0,
  crtBarrelK: 0.14,
  crtAlphaAdd: 0,
  negativeFlash: 0,
  exposureFlash: 0,
  contrastBoost: 0,
  saturateBoost: 0,
  extremePhase: 'none',
};

export function computeAudioReactiveStageOptics(
  input: AudioReactiveOpticsInput,
): AudioReactiveOpticsState {
  if (input.bypass) {
    return { ...NEUTRAL_REACTIVE_OPTICS };
  }

  const intensity = clamp(Number.isFinite(input.intensity) ? (input.intensity as number) : 1, 0, 1.25);
  if (intensity <= 0.01) {
    return { ...NEUTRAL_REACTIVE_OPTICS };
  }

  const glowScale = input.enableGlow === false ? 0 : 1;
  const analogScale = input.enableAnalog === false ? 0 : 1;
  const t = Number.isFinite(input.songTimeSec) ? Math.max(0, input.songTimeSec) : 0;
  const bass = clamp(Number.isFinite(input.bass) ? input.bass : 0, 0, 1);
  const mid = clamp(Number.isFinite(input.mid) ? input.mid : 0, 0, 1);
  const treble = clamp(Number.isFinite(input.treble) ? input.treble : 0, 0, 1);
  const kick = clamp(Number.isFinite(input.kickImpulse) ? input.kickImpulse : 0, 0, 1);
  const snare = clamp(Number.isFinite(input.snareImpulse) ? input.snareImpulse : 0, 0, 1);
  const drop = clamp(Number.isFinite(input.dropImpact) ? input.dropImpact : 0, 0, 1);
  const heat = clamp(Number.isFinite(input.minigunHeat) ? input.minigunHeat : 0, 0, 1);
  // Continuous smooth phrase sway (replaces harsh per-kick ±1 sign-flipping that caused violent screen shake)
  const phraseSway = Math.sin(t * 0.92) * 0.72 + Math.cos(t * 0.43 + 0.8) * 0.28;
  const playScale = input.playing ? 1 : 0.18;

  if (input.trackId === 'custom4' || input.trackId === 'custom5') {
    // Ep.Custom 4 ("Intro to Ruin") & Ep.Custom 5 ("for.loop"): native WebGL shader BG drives bloom, bulge, pixelate & RGB split directly
    return { ...NEUTRAL_REACTIVE_OPTICS };
  }

  if (input.trackId === 'custom3') {
    // Ep.Custom 3 ("Binary Data"): Artcore × Breakcore musical choreography locked to exact 210.000 BPM bars
    if (t >= 128.0) {
      return { ...NEUTRAL_REACTIVE_OPTICS };
    }
    const spam = resolveBinaryDataDrumSpam(t);
    const spamI = spam.intensity;
    const isStrings = t >= 27.43 && t < 36.57 && spamI < 0.25;
    if (isStrings) {
      // Soaring Liquid DnB strings (Bars 24..32): silky breathing bloom, zero jagged shear or twitch
      const softGlow = clamp((treble * 0.12 + mid * 0.08) * playScale * glowScale * intensity, 0, 0.20);
      return {
        ...NEUTRAL_REACTIVE_OPTICS,
        zoomPunch: clamp(kick * 0.008 * playScale * intensity, 0, 0.012),
        rollTargetRad: clamp(phraseSway * 0.005 * playScale * intensity, -0.008, 0.008),
        proMistAdd: softGlow,
        anamorphicAdd: clamp(softGlow * 1.15, 0, 0.24),
        echoTrailAlpha: clamp(0.08 * playScale * glowScale * intensity, 0, 0.10),
        extremePhase: 'calm-bridge',
      };
    }

    const isGlitch = t >= 54.86 && t < 64.0;
    const isRiser1 = t >= 13.71 && t < 17.76;
    const isRiser2 = t >= 86.86 && t < 91.02;
    const isVinylBrake =
      (t >= 17.76 && t < 18.286) || (t >= 72.54 && t < 73.143) || (t >= 91.02 && t < 91.429);
    const isOverdrive = t >= 91.43;
    const isMaxClimax = t >= 109.71;
    const isDrop = (t >= 18.29 && t < 27.43) || (t >= 36.57 && t < 54.86) || isOverdrive;
    const riserRamp = isRiser1
      ? clamp((t - 13.71) / 4.05, 0, 1)
      : isRiser2
        ? clamp((t - 86.86) / 4.16, 0, 1)
        : 0;
    const sectionImpact = resolveBinaryDataSectionImpact(t);
    const stutterGate = resolveBinaryDataStutterGateDim(t);
    const pScale = playScale * intensity;

    // 400-600 BPM rapid drum-spam micro-alternation for sharp glitch recoil & crisp full-invert flash
    const spamSign = spam.step % 2 === 0 ? 1 : -1;
    const spamNegative =
      spamI >= 0.84 && spam.step % 12 === 0 && analogScale > 0 && pScale >= 0.55
        ? 0.92
        : 0;

    return {
      zoomPunch: clamp(
        (snare * (isDrop ? 0.024 : 0.015) +
          kick * 0.015 +
          riserRamp * 0.020 +
          spamI * 0.028 +
          sectionImpact * 0.032 +
          (isMaxClimax ? 0.012 : 0)) *
          pScale,
        0,
        0.068,
      ),
      rollTargetRad: clamp(
        (phraseSway * (isVinylBrake ? 0.024 : isMaxClimax ? 0.020 : isDrop ? 0.014 : 0.008) +
          spamSign * spamI * 0.012 +
          (phraseSway >= 0 ? 1 : -1) * sectionImpact * 0.014) *
          pScale,
        -0.034,
        0.034,
      ),
      recoilX: clamp(
        (phraseSway * (isGlitch ? 2.8 : isDrop ? 1.8 : 0.9) +
          spamSign * spamI * 2.4 +
          (stutterGate > 0.2 ? -phraseSway * 2.2 : 0)) *
          pScale,
        -4.6,
        4.6,
      ),
      recoilY: clamp((snare * 2.1 + kick * 1.3 + spamI * 1.8 + sectionImpact * 1.6) * pScale, 0, 4.4),
      rgbSplitAddPx: clamp(
        ((isGlitch ? 3.8 : isVinylBrake ? 4.2 : isMaxClimax ? 3.6 : isDrop ? 2.2 : 1.0) *
          (0.45 + snare * 0.72 + drop * 0.45 + riserRamp * 0.35) +
          spamI * 6.2 +
          sectionImpact * 3.4 +
          stutterGate * 2.4) *
          analogScale *
          pScale,
        0,
        13.0,
      ),
      vhsShearAdd:
        spamI > 0.25 || isGlitch || isVinylBrake || sectionImpact > 0.45
          ? clamp(
              ((isVinylBrake ? 0.46 : isGlitch ? 0.40 : 0.14) +
                spamI * 0.50 +
                snare * 0.28 +
                stutterGate * 0.28 +
                sectionImpact * 0.22) *
                analogScale *
                pScale,
              0,
              0.82,
            )
          : isMaxClimax
            ? clamp((0.16 + snare * 0.24) * analogScale * pScale, 0, 0.38)
            : 0,
      radialZoomBlur: clamp(
        ((isMaxClimax ? 0.28 : isOverdrive ? 0.22 : isDrop ? 0.16 : 0.06) * (0.45 + snare * 0.55) +
          riserRamp * 0.24 +
          spamI * 0.26 +
          sectionImpact * 0.28) *
          glowScale *
          pScale,
        0,
        0.58,
      ),
      echoTrailAlpha: clamp(
        (0.11 + snare * 0.15 + spamI * 0.16 + sectionImpact * 0.10 + (isOverdrive ? 0.08 : 0)) *
          glowScale *
          pScale *
          (1 - stutterGate * 0.75),
        0,
        0.38,
      ),
      proMistAdd: clamp(
        (treble * 0.16 + mid * 0.09 + riserRamp * 0.11 + spamI * 0.08 + sectionImpact * 0.12) *
          glowScale *
          pScale,
        0,
        0.34,
      ),
      anamorphicAdd: clamp(
        (treble * 0.20 + snare * 0.14 + spamI * 0.14 + sectionImpact * 0.18) * glowScale * pScale,
        0,
        0.40,
      ),
      crtBarrelK: spamI > 0.45 || isGlitch || isVinylBrake ? 0.18 : 0.14,
      crtAlphaAdd:
        spamI > 0.35 || isGlitch
          ? clamp((0.08 + spamI * 0.08 + stutterGate * 0.06) * analogScale * pScale, 0, 0.18)
          : 0,
      negativeFlash: spamNegative,
      exposureFlash: clamp(
        (snare * 0.18 + drop * 0.16 + riserRamp * 0.09 + spamI * 0.18 + sectionImpact * 0.24) *
          pScale *
          (1 - stutterGate * 0.8),
        0,
        0.42,
      ),
      contrastBoost: clamp((0.06 + snare * 0.10 + spamI * 0.10 + sectionImpact * 0.06 + (isMaxClimax ? 0.05 : 0)) * pScale, 0, 0.26),
      saturateBoost: isGlitch ? -0.18 * pScale : clamp((0.06 + treble * 0.09 + spamI * 0.08) * pScale, 0, 0.20),
      extremePhase:
        spamI >= 0.65 || isMaxClimax
          ? 'extratone-singularity'
          : isOverdrive
            ? 'speedcore-surge'
            : isGlitch
              ? 'rawstyle-detonation'
              : 'none',
    };
  }

  if (input.trackId === 'custom2') {
    // Ep.Custom 2 ("Ethereal Winter"): silky orbital Steadicam — zero harsh shake,
    // luminous supernova shockwave swells at Blast I (27.46s) & Blast II (96.08s),
    // and crystal-clear stillness during The Stellar Sky (52.26..73.72s) & Winter Coda (>=163.0s).
    const isSerene = (t >= 52.26 && t < 73.72) || t >= 163.0;
    if (isSerene) {
      const gentleGlow = clamp((treble * 0.045 + mid * 0.025) * playScale * glowScale * intensity, 0, 0.065);
      return {
        ...NEUTRAL_REACTIVE_OPTICS,
        proMistAdd: gentleGlow,
        anamorphicAdd: clamp(gentleGlow * 1.25, 0, 0.08),
        extremePhase: 'calm-bridge',
      };
    }

    const blast1 = t >= 27.46 && t < 31.2 ? 1 - clamp((t - 27.46) / 3.74, 0, 1) : 0;
    const blast2 = t >= 96.08 && t < 100.8 ? 1 - clamp((t - 96.08) / 4.72, 0, 1) : 0;
    const blast = Math.max(blast1, blast2);
    const blastCurve = blast * blast;
    const pScale = playScale * intensity;

    return {
      zoomPunch: clamp((kick * 0.012 + blastCurve * 0.026 + drop * 0.008) * pScale, 0, 0.042),
      rollTargetRad: clamp(phraseSway * (0.006 + blast * 0.010) * pScale, -0.018, 0.018),
      recoilX: clamp(phraseSway * (0.9 + blast * 1.1) * pScale, -2.4, 2.4),
      recoilY: clamp((kick * 1.1 + blastCurve * 1.6) * pScale, 0, 2.8),
      rgbSplitAddPx: clamp((blastCurve * 4.4 + Math.max(0, drop - 0.5) * 2.2) * analogScale * pScale, 0, 5.2),
      vhsShearAdd: 0,
      radialZoomBlur: clamp((blastCurve * 0.30 + Math.max(0, drop - 0.45) * 0.14) * glowScale * pScale, 0, 0.34),
      echoTrailAlpha: clamp(blastCurve * 0.12 * glowScale * pScale, 0, 0.14),
      proMistAdd: clamp((treble * 0.10 + bass * 0.05 + blastCurve * 0.22) * glowScale * pScale, 0, 0.32),
      anamorphicAdd: clamp((treble * 0.14 + kick * 0.06 + blastCurve * 0.24) * glowScale * pScale, 0, 0.36),
      crtBarrelK: 0.14,
      crtAlphaAdd: 0,
      negativeFlash: 0,
      exposureFlash: clamp(Math.pow(blast, 2.4) * 0.34 * pScale, 0, 0.36),
      contrastBoost: clamp((kick * 0.05 + blastCurve * 0.08) * pScale, 0, 0.14),
      saturateBoost: clamp((kick * 0.05 + blastCurve * 0.09) * pScale, 0, 0.16),
      extremePhase: blast2 > 0.02 ? 'supernova-climax' : blast1 > 0.02 ? 'drop-ignition' : 'none',
    };
  }

  if (input.trackId !== 'custom') {
    const subtleKick = kick * playScale * intensity;
    const subtleTreble = treble * playScale * intensity;
    const subtleDrop = Math.max(0, drop - 0.35) * playScale * intensity;
    return {
      zoomPunch: clamp(subtleKick * 0.012 + subtleDrop * 0.010, 0, 0.022),
      rollTargetRad: 0,
      recoilX: 0,
      recoilY: clamp(subtleKick * 0.9, 0, 1.4),
      rgbSplitAddPx: clamp(subtleDrop * 2.8 * analogScale, 0, 3.2),
      vhsShearAdd: 0,
      radialZoomBlur: clamp(subtleDrop * 0.14 * glowScale, 0, 0.14),
      echoTrailAlpha: 0,
      proMistAdd: clamp((subtleTreble * 0.07 + bass * 0.03 * playScale) * glowScale, 0, 0.10),
      anamorphicAdd: clamp((subtleTreble * 0.10 + subtleKick * 0.06) * glowScale, 0, 0.16),
      crtBarrelK: 0.14,
      crtAlphaAdd: 0,
      negativeFlash: 0,
      exposureFlash: 0,
      contrastBoost: clamp(subtleKick * 0.05, 0, 0.08),
      saturateBoost: clamp(subtleKick * 0.04, 0, 0.07),
      extremePhase: 'none',
    };
  }

  // True calm stillness ONLY during the spoken "Cradle of Time" breath (152.0..155.8s),
  // whispered "The stars..." breath (174.6..176.0s), and Vinyl Tape-Stop Winddown (>=290.0s)!
  if ((t >= 152.0 && t < 155.8) || (t >= 174.6 && t < 176.0) || t >= 290.0) {
    const gentleGlow = clamp((treble * 0.045 + mid * 0.025) * playScale * glowScale * intensity, 0, 0.06);
    return {
      ...NEUTRAL_REACTIVE_OPTICS,
      proMistAdd: gentleGlow,
      anamorphicAdd: clamp(gentleGlow * 1.2, 0, 0.07),
      extremePhase: 'calm-bridge',
    };
  }

  let extremePhase: ExtremeOpticsPhase = 'none';
  let phaseIntensity = 0.25;
  let negativeFlash = 0;
  let exposureFlash = 0;
  let barrelBonus = 0;
  let crtAlphaBonus = 0;
  let rollAmp = 0.008;
  let committedRollDir: number | null = null;
  let radialBase = 0;
  let echoBase = 0;
  let prismBase = 0;
  let vhsBase = 0;

  if (t >= 25.8 && t < 27.6) {
    const local = 1 - clamp((t - 25.8) / 1.8, 0, 1);
    extremePhase = 'drop-ignition';
    phaseIntensity = 0.86;
    exposureFlash = clamp(local * local * 0.54, 0, 0.56);
    negativeFlash = t < 26.0 ? 0.88 : 0;
    radialBase = 0.34 * local + 0.16;
    echoBase = 0.14 * local;
    prismBase = 6.5 * local + 2.5;
    vhsBase = 0.24 * local;
    barrelBonus = 0.06 * local;
    rollAmp = 0.022 * local;
    committedRollDir = 1;
  } else if (t >= 46.2 && t < 49.2) {
    const local = 1 - clamp((t - 46.2) / 3.0, 0, 1);
    extremePhase = 'switch-shock';
    phaseIntensity = 1.0;
    const hit1 = t >= 46.2 && t < 46.52 ? 1.0 : 0;
    const hit2 = t >= 46.84 && t < 47.06 ? 0.88 : 0;
    negativeFlash = Math.max(hit1, hit2);
    exposureFlash = t >= 46.52 && t < 46.80 ? 0.36 * (1 - (t - 46.52) / 0.28) : 0;
    radialBase = 0.44 * local + 0.22;
    echoBase = 0.24 * local + 0.06;
    prismBase = 11.5 * local + 4.0;
    vhsBase = 0.42 * local + 0.12;
    barrelBonus = 0.11 * local + 0.03;
    crtAlphaBonus = 0.12 * local;
    // Smooth committed Dutch-angle cinema lean (zero back-and-forth whipping)
    rollAmp = 0.044 * (0.35 + 0.65 * local);
    committedRollDir = -1;
  } else if ((t >= 65.6 && t < 69.2) || (t >= 77.5 && t < 87.6)) {
    // 65.6..69.2s rave kick ignition + 77.5..87.6s real Jungle/Breakbeat chop switch!
    const isBreakbeatSwitch = t >= 77.5;
    const local = isBreakbeatSwitch
      ? 1 - clamp((t - 77.5) / 10.1, 0, 1) * 0.45
      : 1 - clamp((t - 65.6) / 3.6, 0, 1);
    extremePhase = 'breakbeat-strobe';
    phaseIntensity = isBreakbeatSwitch ? 0.86 : 0.82;
    negativeFlash = (t < 65.80 || (t >= 77.5 && t < 77.72)) ? 0.78 : 0;
    exposureFlash = clamp(snare * 0.24 + (t < 66.2 || (t >= 77.5 && t < 78.1) ? 0.24 : 0), 0, 0.34);
    radialBase = 0.26 * local + 0.12;
    echoBase = 0.16 * local;
    prismBase = 6.2 * local + 2.6;
    vhsBase = (isBreakbeatSwitch ? 0.34 : 0.28) * local;
    barrelBonus = 0.07 * local;
    crtAlphaBonus = 0.08 * local;
    rollAmp = 0.022 * (0.35 + 0.65 * local);
  } else if (t >= 119.0 && t < 152.0) {
    // Drop II: Speedcore Surge (119..139s) -> Pitched-Up Frenchcore Climax (139..152s) -> White-Noise Crash!
    const ramp = clamp((t - 119.0) / (152.0 - 119.0), 0, 1);
    const isFrenchcore = t >= 139.0;
    extremePhase = 'speedcore-surge';
    phaseIntensity = (isFrenchcore ? 0.82 : 0.66) + ramp * 0.22;
    const barHit =
      (t >= 119.0 && t < 119.22) ||
      (t >= 139.0 && t < 139.24) ||
      (t >= 148.6 && t < 148.78);
    negativeFlash = barHit ? 0.84 : 0;
    exposureFlash =
      t < 119.7
        ? 0.32 * (1 - (t - 119.0) / 0.7)
        : t >= 151.45
          ? clamp((t - 151.45) / 0.55, 0, 0.52)
          : 0;
    radialBase = (isFrenchcore ? 0.30 : 0.16) + ramp * 0.32;
    echoBase = (isFrenchcore ? 0.16 : 0.10) + ramp * 0.16;
    prismBase = (isFrenchcore ? 4.4 : 2.8) + ramp * 6.4;
    vhsBase = (isFrenchcore ? 0.22 : 0.14) + ramp * 0.26;
    barrelBonus = 0.04 + ramp * 0.08;
    crtAlphaBonus = 0.05 + ramp * 0.08;
    rollAmp = 0.015 + ramp * 0.015;
  } else if (t >= 155.8 && t < 174.6) {
    // REAL HEARD SECTION: Racing 303 Acid / Hard-Trance Arpeggio Acceleration right after Cradle of Time!
    const ramp = clamp((t - 155.8) / (174.6 - 155.8), 0, 1);
    extremePhase = 'speedcore-surge';
    phaseIntensity = 0.48 + ramp * 0.42;
    radialBase = 0.12 + ramp * 0.34;
    echoBase = 0.08 + ramp * 0.16;
    prismBase = 2.0 + ramp * 5.8;
    vhsBase = 0.08 + ramp * 0.22;
    barrelBonus = 0.02 + ramp * 0.07;
    crtAlphaBonus = 0.03 + ramp * 0.06;
    rollAmp = 0.012 + ramp * 0.016;
  } else if (t >= 176.0 && t < 178.8) {
    const local = 1 - clamp((t - 176.0) / 2.8, 0, 1);
    extremePhase = 'rawstyle-detonation';
    phaseIntensity = 1.0;
    negativeFlash = t < 176.48 ? 0.96 : 0;
    exposureFlash = t >= 176.48 && t < 177.2 ? 0.48 * (1 - (t - 176.48) / 0.72) : 0;
    radialBase = 0.46 * local + 0.18;
    echoBase = 0.24 * local + 0.06;
    prismBase = 10.8 * local + 3.5;
    vhsBase = 0.40 * local + 0.10;
    barrelBonus = 0.11 * local + 0.02;
    crtAlphaBonus = 0.12 * local;
    rollAmp = 0.042 * (0.35 + 0.65 * local);
    committedRollDir = 1;
  } else if (t >= 196.8 && t < 238.5) {
    // Real 3-stage Extratone Singularity: 196.8..207s Speedcore -> 207..217.5s Double-Speed -> 217.5..238.5s 600 BPM Minigun!
    const ramp = clamp((t - 196.8) / (238.5 - 196.8), 0, 1);
    const stageBoost = t >= 217.5 ? 0.20 : t >= 207.0 ? 0.10 : 0;
    extremePhase = 'extratone-singularity';
    phaseIntensity = clamp(0.80 + ramp * 0.18 + stageBoost * 0.35, 0.8, 1.0);
    const cyclePhase = (t - 207.0) % 1.2;
    const periodicShock = t >= 207.0 && cyclePhase >= 0 && cyclePhase < 0.14;
    const stageEntryShock =
      (t >= 196.8 && t < 197.02) ||
      (t >= 207.0 && t < 207.20) ||
      (t >= 217.5 && t < 217.72);
    const preClimaxShock = t >= 237.5 && t < 238.45 && Math.floor(t * 9) % 2 === 0;
    negativeFlash = preClimaxShock ? 0.94 : stageEntryShock ? 0.88 : periodicShock ? 0.78 + ramp * 0.22 : 0;
    exposureFlash = t >= 237.8 ? clamp((t - 237.8) / 0.7, 0, 0.55) : 0;
    radialBase = 0.28 + ramp * 0.42 + stageBoost * 0.35;
    echoBase = 0.15 + ramp * 0.16 + stageBoost * 0.15;
    prismBase = 6.0 + ramp * 9.8 + stageBoost * 6.0;
    vhsBase = 0.24 + ramp * 0.34 + stageBoost * 0.20;
    barrelBonus = 0.07 + ramp * 0.08;
    crtAlphaBonus = 0.08 + ramp * 0.09;
    rollAmp = 0.018 + ramp * 0.015;
  } else if (t >= 238.5 && t < 241.8) {
    const local = 1 - clamp((t - 238.5) / 3.3, 0, 1);
    extremePhase = 'supernova-climax';
    phaseIntensity = 0.92;
    // Fast-decaying celestial flash so bright artwork stays rich & legible instead of washing out white
    exposureFlash = clamp(Math.pow(local, 2.3) * 0.44, 0, 0.44);
    radialBase = 0.26 * local + 0.08;
    echoBase = 0.14 * local + 0.04;
    prismBase = 4.2 * local;
    vhsBase = 0.08 * local;
    barrelBonus = 0.04 * local;
    rollAmp = 0.012 * local;
  } else {
    const isDropZone =
      (t >= 27.6 && t < 46.2) ||
      (t >= 49.2 && t < 65.6) ||
      (t >= 178.8 && t < 196.8) ||
      (t >= 241.8 && t < 280.0);
    const isSnareBuild = (t >= 16.0 && t < 25.8) || (t >= 109.0 && t < 119.0);
    phaseIntensity = isDropZone ? 0.66 : isSnareBuild ? 0.54 : 0.36;
    radialBase = isDropZone ? 0.09 : isSnareBuild ? 0.06 : 0.02;
    echoBase = isDropZone ? 0.06 : 0;
    prismBase = isDropZone ? 1.6 : isSnareBuild ? 0.8 : 0;
    rollAmp = isDropZone ? 0.013 : isSnareBuild ? 0.009 : 0.006;
    if (isDropZone && drop >= 0.84 && kick >= 0.78) {
      negativeFlash = 0.72;
    }
  }

  const transientScale = playScale * intensity;
  const kickDrive = kick * transientScale;
  const snareDrive = snare * transientScale;
  const dropDrive = drop * transientScale;
  const heatDrive = heat * transientScale;
  const trebleDrive = treble * transientScale;
  const phaseScale = playScale * intensity;

  // Silky focal-length compression (weighty hydraulic push-in, never twitchy zoom-bouncing)
  const zoomPunch = clamp(
    kickDrive * (0.014 + phaseIntensity * 0.016) +
      dropDrive * 0.022 +
      heatDrive * 0.014 +
      (extremePhase === 'switch-shock' || extremePhase === 'rawstyle-detonation' ? 0.018 * phaseScale : 0) +
      (extremePhase === 'extratone-singularity' ? 0.016 * phaseScale : 0),
    0,
    0.062,
  );

  // Smooth Steadicam Dutch-angle lean: committed sweep on Switch!/Rawstyle, continuous phrase glide elsewhere
  const rollWeight = clamp(
    0.35 * phaseScale +
      bass * 0.32 * transientScale +
      dropDrive * 0.42 +
      (committedRollDir !== null ? 0.55 * phaseScale : 0),
    0,
    1.05,
  );
  const rollDir = committedRollDir !== null ? committedRollDir : phraseSway;
  const rollTargetRad = clamp(rollDir * rollAmp * rollWeight, -0.046, 0.046);

  // Gentle gimbal sway & cushioned vertical lens drop (zero violent high-frequency screen shake)
  const recoilX = clamp(
    phraseSway * (1.4 * phaseScale + snareDrive * 1.8 + dropDrive * 1.6 + heatDrive * 1.2),
    -4.5,
    4.5,
  );
  const recoilY = clamp(
    kickDrive * (1.6 + phaseIntensity * 1.6) + dropDrive * 1.6,
    0,
    4.6,
  );

  const rgbSplitAddPx = clamp(
    (prismBase * phaseScale + kickDrive * (2.6 + phaseIntensity * 3.8) + snareDrive * 4.8 + dropDrive * 6.4 + heatDrive * 4.2) *
      analogScale,
    0,
    22,
  );

  const vhsShearAdd = clamp(
    (vhsBase * phaseScale + snareDrive * 0.24 + dropDrive * 0.34 + heatDrive * 0.24) * analogScale,
    0,
    0.85,
  );

  const radialZoomBlur = clamp(
    (radialBase * phaseScale + kickDrive * (0.18 + phaseIntensity * 0.22) + dropDrive * 0.32 + heatDrive * 0.28) *
      (0.35 + 0.65 * glowScale),
    0,
    0.86,
  );

  const echoTrailAlpha = clamp(
    (echoBase * phaseScale + heatDrive * 0.16 + dropDrive * 0.14 + kickDrive * phaseIntensity * 0.08) *
      (0.35 + 0.65 * glowScale),
    0,
    0.36,
  );

  const proMistAdd = clamp(
    (trebleDrive * 0.15 + mid * 0.05 * transientScale + kickDrive * 0.08 + exposureFlash * 0.26 * phaseScale) *
      glowScale,
    0,
    0.34,
  );

  const anamorphicAdd = clamp(
    (trebleDrive * 0.24 + kickDrive * 0.14 + dropDrive * 0.18 + exposureFlash * 0.22 * phaseScale) * glowScale,
    0,
    0.42,
  );

  const crtBarrelK = clamp(
    0.14 + (barrelBonus * phaseScale + dropDrive * 0.06 + heatDrive * 0.05) * analogScale,
    0.14,
    0.29,
  );

  const crtAlphaAdd = clamp(
    (crtAlphaBonus * phaseScale + heatDrive * 0.07 + dropDrive * 0.06) * analogScale,
    0,
    0.18,
  );

  const finalNegative = clamp(negativeFlash * phaseScale * (0.4 + 0.6 * analogScale), 0, 1);
  const finalExposure = clamp(
    (exposureFlash * phaseScale + dropDrive * 0.12 + (extremePhase === 'supernova-climax' ? kickDrive * 0.10 : 0)) *
      (0.45 + 0.55 * glowScale),
    0,
    0.72,
  );

  const contrastBoost = clamp(
    kickDrive * (0.11 + phaseIntensity * 0.14) + dropDrive * 0.20 + finalNegative * 0.34,
    0,
    0.48,
  );

  const saturateBoost = clamp(
    kickDrive * 0.14 + trebleDrive * 0.12 + (extremePhase === 'supernova-climax' ? 0.22 * phaseScale : 0) - finalNegative * 0.22,
    -0.25,
    0.42,
  );

  return {
    zoomPunch,
    rollTargetRad,
    recoilX,
    recoilY,
    rgbSplitAddPx,
    vhsShearAdd,
    radialZoomBlur,
    echoTrailAlpha,
    proMistAdd,
    anamorphicAdd,
    crtBarrelK,
    crtAlphaAdd,
    negativeFlash: finalNegative,
    exposureFlash: finalExposure,
    contrastBoost,
    saturateBoost,
    extremePhase,
  };
}

// ============================================================================
// CRITICALLY-DAMPED 2ND-ORDER CINEMA CAMERA RIG (SILKY SMOOTH, ZERO SHAKE!)
// ============================================================================

export interface SpringChannel {
  value: number;
  velocity: number;
}

export interface SmoothReactiveCameraRig {
  zoom: SpringChannel;
  roll: SpringChannel;
  shiftX: SpringChannel;
  shiftY: SpringChannel;
  overscanScale: number;
  rgbSplitAddPx: number;
  radialZoomBlur: number;
  vhsShearAdd: number;
}

export interface SteppedReactiveCameraFrame {
  zoom: number;
  roll: number;
  shiftX: number;
  shiftY: number;
  safeScale: number;
  rgbSplitAddPx: number;
  radialZoomBlur: number;
  vhsShearAdd: number;
}

export function createSmoothReactiveCameraRig(): SmoothReactiveCameraRig {
  return {
    zoom: { value: 0, velocity: 0 },
    roll: { value: 0, velocity: 0 },
    shiftX: { value: 0, velocity: 0 },
    shiftY: { value: 0, velocity: 0 },
    overscanScale: 1,
    rgbSplitAddPx: 0,
    radialZoomBlur: 0,
    vhsShearAdd: 0,
  };
}

export function resetSmoothReactiveCameraRig(rig: SmoothReactiveCameraRig): void {
  rig.zoom.value = 0;
  rig.zoom.velocity = 0;
  rig.roll.value = 0;
  rig.roll.velocity = 0;
  rig.shiftX.value = 0;
  rig.shiftX.velocity = 0;
  rig.shiftY.value = 0;
  rig.shiftY.velocity = 0;
  rig.overscanScale = 1;
  rig.rgbSplitAddPx = 0;
  rig.radialZoomBlur = 0;
  rig.vhsShearAdd = 0;
}

/**
 * Exact analytical closed-form critically damped spring-damper (zeta = 1.0).
 * Guarantees C¹ continuous velocity (zero instant jolt/snap), zero overshoot/ringing,
 * and unconditional numerical stability at any frame rate or BPM (up to 600 BPM).
 */
export function stepCriticallyDampedSpring(
  ch: SpringChannel,
  target: number,
  omega: number,
  dt: number,
): number {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0.0005, 0.1);
  const w = Math.max(0.5, Number.isFinite(omega) ? omega : 6);
  const d = ch.value - target;
  const e = Math.exp(-w * safeDt);
  const vPlusWd = ch.velocity + w * d;
  ch.value = target + (d + vPlusWd * safeDt) * e;
  ch.velocity = (ch.velocity - w * vPlusWd * safeDt) * e;
  return ch.value;
}

function smoothEnvelope(current: number, target: number, attackRate: number, releaseRate: number, dt: number): number {
  const rate = target > current ? attackRate : releaseRate;
  const alpha = 1 - Math.exp(-rate * dt);
  return current + (target - current) * alpha;
}

/**
 * Advances the cinema optical camera rig smoothly with 2nd-order critically-damped springs
 * and smoothly envelopes corner-safe overscan + post-process optical passes.
 */
export function stepSmoothReactiveCameraRig(
  rig: SmoothReactiveCameraRig,
  target: AudioReactiveOpticsState,
  dt: number,
  viewportWidth: number,
  viewportHeight: number,
): SteppedReactiveCameraFrame {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0.001, 0.08);

  // Weighty cinema Steadicam natural frequencies (silky glide, zero jitter)
  const zoom = stepCriticallyDampedSpring(rig.zoom, target.zoomPunch, 8.2, safeDt);
  const roll = stepCriticallyDampedSpring(rig.roll, target.rollTargetRad, 4.4, safeDt);
  const shiftX = stepCriticallyDampedSpring(rig.shiftX, target.recoilX, 5.2, safeDt);
  const shiftY = stepCriticallyDampedSpring(rig.shiftY, target.recoilY, 6.4, safeDt);

  // Compute minimum corner-safe overscan for current roll & shift, with smooth release so rotation never pumps zoom
  const sinR = Math.abs(Math.sin(roll));
  const cosR = Math.cos(roll);
  const w = Math.max(viewportWidth, 1);
  const h = Math.max(viewportHeight, 1);
  const aspect = w / h;
  const rotScale = Math.max(cosR + sinR * aspect, cosR + sinR / aspect);
  const shiftScale = 1 + (Math.abs(shiftX) * 2.1) / w + (Math.abs(shiftY) * 2.1) / h;
  const neededOverscan = rotScale * shiftScale + (Math.abs(roll) > 0.0005 || Math.abs(shiftX) > 0.25 || Math.abs(shiftY) > 0.25 ? 0.012 : 0);

  // Instant cover upward (never expose black corners), ultra-smooth release downward (zero zoom throbbing)
  if (neededOverscan >= rig.overscanScale) {
    rig.overscanScale = neededOverscan;
  } else {
    rig.overscanScale = smoothEnvelope(rig.overscanScale, neededOverscan, 20, 3.2, safeDt);
  }
  const safeScale = Math.max(1 + Math.max(0, zoom), rig.overscanScale);

  // Smooth post-process optical passes (crisp musical attack, buttery cinema decay)
  rig.rgbSplitAddPx = smoothEnvelope(rig.rgbSplitAddPx, target.rgbSplitAddPx, 16, 7.2, safeDt);
  rig.radialZoomBlur = smoothEnvelope(rig.radialZoomBlur, target.radialZoomBlur, 13, 6.2, safeDt);
  rig.vhsShearAdd = smoothEnvelope(rig.vhsShearAdd, target.vhsShearAdd, 14, 6.8, safeDt);

  return {
    zoom,
    roll,
    shiftX,
    shiftY,
    safeScale,
    rgbSplitAddPx: rig.rgbSplitAddPx,
    radialZoomBlur: rig.radialZoomBlur,
    vhsShearAdd: rig.vhsShearAdd,
  };
}

let radialSrcCanvas: HTMLCanvasElement | null = null;
let radialSrcCtx: CanvasRenderingContext2D | null = null;
let radialTintCanvas: HTMLCanvasElement | null = null;
let radialTintCtx: CanvasRenderingContext2D | null = null;

export function applyRadialZoomBlurPass(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  strength: number,
): void {
  const s = clamp(strength, 0, 0.9);
  if (s <= 0.03 || typeof document === 'undefined') return;
  const physW = sourceCanvas.width;
  const physH = sourceCanvas.height;
  if (physW < 32 || physH < 32) return;

  const sw = Math.max(64, Math.round(physW / 3));
  const sh = Math.max(36, Math.round(physH / 3));

  if (!radialSrcCanvas) {
    radialSrcCanvas = document.createElement('canvas');
    radialSrcCtx = radialSrcCanvas.getContext('2d', { alpha: false });
    radialTintCanvas = document.createElement('canvas');
    radialTintCtx = radialTintCanvas.getContext('2d', { alpha: false });
  }
  if (!radialSrcCanvas || !radialSrcCtx || !radialTintCanvas || !radialTintCtx) return;
  if (radialSrcCanvas.width !== sw || radialSrcCanvas.height !== sh) {
    radialSrcCanvas.width = sw;
    radialSrcCanvas.height = sh;
    radialTintCanvas.width = sw;
    radialTintCanvas.height = sh;
  }

  radialSrcCtx.setTransform(1, 0, 0, 1, 0, 0);
  radialSrcCtx.globalCompositeOperation = 'copy';
  radialSrcCtx.imageSmoothingEnabled = true;
  radialSrcCtx.imageSmoothingQuality = 'low';
  radialSrcCtx.drawImage(sourceCanvas, 0, 0, physW, physH, 0, 0, sw, sh);

  const cx = physW * 0.5;
  const cy = physH * 0.48;
  const taps = s >= 0.45 ? 4 : 3;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'low';
  ctx.globalCompositeOperation = 'screen';

  for (let i = 1; i <= taps; i++) {
    const frac = i / taps;
    const scale = 1 + (0.028 + s * 0.145) * frac;
    const dw = physW * scale;
    const dh = physH * scale;
    const dx = cx - dw * 0.5;
    const dy = cy - dh * 0.48;
    ctx.globalAlpha = clamp(s * (0.21 - frac * 0.12), 0.03, 0.20);
    ctx.drawImage(radialSrcCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
  }

  if (s >= 0.34) {
    const outerScale = 1 + 0.045 + s * 0.11;
    const dw = physW * outerScale;
    const dh = physH * outerScale;
    const dx = cx - dw * 0.5;
    const dy = cy - dh * 0.48;

    radialTintCtx.setTransform(1, 0, 0, 1, 0, 0);
    radialTintCtx.globalCompositeOperation = 'copy';
    radialTintCtx.drawImage(radialSrcCanvas, 0, 0);
    radialTintCtx.globalCompositeOperation = 'multiply';
    radialTintCtx.fillStyle = '#38e8ff';
    radialTintCtx.fillRect(0, 0, sw, sh);

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp((s - 0.30) * 0.24, 0.02, 0.16);
    ctx.drawImage(radialTintCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
  }

  ctx.restore();
}

let echoPrevCanvas: HTMLCanvasElement | null = null;
let echoPrevCtx: CanvasRenderingContext2D | null = null;
let echoHasFrame = false;

export function resetOpticalEchoBuffer(): void {
  echoHasFrame = false;
}

export function applyOpticalEchoTrailPass(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  alpha: number,
  zoomDrift = 0.018,
  shiftX = 0,
): void {
  const a = clamp(alpha, 0, 0.38);
  if (typeof document === 'undefined') return;
  if (a <= 0.015) {
    echoHasFrame = false;
    return;
  }

  const physW = sourceCanvas.width;
  const physH = sourceCanvas.height;
  if (physW < 32 || physH < 32) return;

  const sw = Math.max(64, Math.round(physW * 0.5));
  const sh = Math.max(36, Math.round(physH * 0.5));

  if (!echoPrevCanvas) {
    echoPrevCanvas = document.createElement('canvas');
    echoPrevCtx = echoPrevCanvas.getContext('2d', { alpha: false });
  }
  if (!echoPrevCanvas || !echoPrevCtx) return;

  if (echoPrevCanvas.width !== sw || echoPrevCanvas.height !== sh) {
    echoPrevCanvas.width = sw;
    echoPrevCanvas.height = sh;
    echoHasFrame = false;
  }

  if (echoHasFrame) {
    const scale = 1 + clamp(zoomDrift, 0.004, 0.06);
    const dw = physW * scale;
    const dh = physH * scale;
    const dx = (physW - dw) * 0.5 + shiftX;
    const dy = (physH - dh) * 0.48;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = clamp(a * 0.72, 0, 0.28);
    ctx.drawImage(echoPrevCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
    ctx.restore();
  }

  echoPrevCtx.setTransform(1, 0, 0, 1, 0, 0);
  echoPrevCtx.globalCompositeOperation = 'copy';
  echoPrevCtx.imageSmoothingEnabled = true;
  echoPrevCtx.imageSmoothingQuality = 'low';
  echoPrevCtx.drawImage(sourceCanvas, 0, 0, physW, physH, 0, 0, sw, sh);
  echoHasFrame = true;
}


