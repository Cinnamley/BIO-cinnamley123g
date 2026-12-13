import type { CinemaTrackId } from './neoStory';
import { formatMMSS } from './trackCatalog';
import { selectCustom3ContactSheetFrames } from './custom3DirectorCut';

export type SnapshotFormat = '16:9' | '9:16' | 'polaroid';

export interface SnapshotFormatOption {
  id: SnapshotFormat;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  hint: string;
}

export const SNAPSHOT_FORMAT_OPTIONS: readonly SnapshotFormatOption[] = [
  {
    id: '16:9',
    label: '16:9 Cinema',
    shortLabel: '16:9',
    width: 1920,
    height: 1080,
    hint: 'Desktop widescreen still (1920×1080)',
  },
  {
    id: '9:16',
    label: '9:16 Poster',
    shortLabel: '9:16',
    width: 1080,
    height: 1920,
    hint: 'Mobile wallpaper / vertical story (1080×1920)',
  },
  {
    id: 'polaroid',
    label: 'Polaroid',
    shortLabel: 'Polaroid',
    width: 1200,
    height: 1480,
    hint: 'Archival instant print with timecode stamp',
  },
];

export interface CoverCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface CinemaSnapshotMetadata {
  trackId: CinemaTrackId;
  episodeCode: string;
  episodeTitle: string;
  chapterTag: string;
  locationLabel: string;
  timeSec: number;
  filterLabel?: string;
}

/**
 * Computes a centered aspect-preserving cover crop rectangle from source dimensions into destination dimensions.
 */
export function computeCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): CoverCropRect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeDstW = Math.max(1, dstW);
  const safeDstH = Math.max(1, dstH);

  const srcAspect = safeSrcW / safeSrcH;
  const dstAspect = safeDstW / safeDstH;

  if (srcAspect > dstAspect) {
    const sw = safeSrcH * dstAspect;
    return {
      sx: (safeSrcW - sw) * 0.5,
      sy: 0,
      sw,
      sh: safeSrcH,
    };
  }

  const sh = safeSrcW / dstAspect;
  return {
    sx: 0,
    sy: (safeSrcH - sh) * 0.5,
    sw: safeSrcW,
    sh,
  };
}

export function getSnapshotFormatSpec(format: SnapshotFormat): SnapshotFormatOption {
  return SNAPSHOT_FORMAT_OPTIONS.find((opt) => opt.id === format) ?? SNAPSHOT_FORMAT_OPTIONS[0];
}

export function buildSnapshotFilename(
  trackId: CinemaTrackId,
  timeSec: number,
  format: SnapshotFormat,
): string {
  const safeTime = formatMMSS(Math.max(0, timeSec)).replace(':', 'm') + 's';
  const formatSlug = format === '16:9' ? '16x9' : format === '9:16' ? '9x16' : 'polaroid';
  return `neoditronix-${trackId}-${safeTime}-${formatSlug}.png`;
}

function drawCroppedLayer(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  if (source.width <= 0 || source.height <= 0) return;
  const crop = computeCoverCrop(source.width, source.height, dw, dh);
  ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, dx, dy, dw, dh);
}

/**
 * Composites the live stage canvas (+ optional JIZURA kinetic lyrics canvas) into a high-resolution
 * 16:9 cinema still, 9:16 vertical poster, or archival Polaroid instant print.
 */
export function composeCinemaSnapshotCanvas(options: {
  stageCanvas: HTMLCanvasElement;
  lyricCanvas?: HTMLCanvasElement | null;
  lyricBackCanvas?: HTMLCanvasElement | null;
  includeLyrics?: boolean;
  format: SnapshotFormat;
  meta: CinemaSnapshotMetadata;
  scale?: number;
}): HTMLCanvasElement {
  const {
    stageCanvas,
    lyricCanvas = null,
    lyricBackCanvas = null,
    includeLyrics = true,
    format,
    meta,
    scale = 1,
  } = options;

  const spec = getSnapshotFormatSpec(format);
  const clampedScale = Math.min(1, Math.max(0.25, scale));
  const outW = Math.round(spec.width * clampedScale);
  const outH = Math.round(spec.height * clampedScale);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const timeLabel = formatMMSS(Math.max(0, meta.timeSec));

  if (format === 'polaroid') {
    // Archival warm-obsidian museum matte paper backing
    const bgGrad = ctx.createLinearGradient(0, 0, outW, outH);
    bgGrad.addColorStop(0, '#f3efe6');
    bgGrad.addColorStop(0.55, '#ebe4d6');
    bgGrad.addColorStop(1, '#e1d8c8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, outW, outH);

    // Subtle matte border hairline
    ctx.strokeStyle = 'rgba(34, 28, 24, 0.14)';
    ctx.lineWidth = Math.max(1, 2 * clampedScale);
    ctx.strokeRect(
      10 * clampedScale,
      10 * clampedScale,
      outW - 20 * clampedScale,
      outH - 20 * clampedScale,
    );

    const padX = Math.round(68 * clampedScale);
    const padTop = Math.round(74 * clampedScale);
    const photoW = outW - padX * 2;
    const photoH = Math.round(photoW * 0.98);

    // Dark recessed photo bed
    ctx.fillStyle = '#09090d';
    ctx.fillRect(padX, padTop, photoW, photoH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(padX, padTop, photoW, photoH);
    ctx.clip();
    drawCroppedLayer(ctx, stageCanvas, padX, padTop, photoW, photoH);
    if (includeLyrics && lyricBackCanvas) {
      drawCroppedLayer(ctx, lyricBackCanvas, padX, padTop, photoW, photoH);
    }
    if (includeLyrics && lyricCanvas) {
      drawCroppedLayer(ctx, lyricCanvas, padX, padTop, photoW, photoH);
    }
    // Delicate photographic inner vignette
    const vig = ctx.createRadialGradient(
      padX + photoW * 0.5,
      padTop + photoH * 0.5,
      photoW * 0.28,
      padX + photoW * 0.5,
      padTop + photoH * 0.5,
      photoW * 0.72,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,5,10,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(padX, padTop, photoW, photoH);
    ctx.restore();

    // Inner photo frame line
    ctx.strokeStyle = 'rgba(20, 18, 22, 0.25)';
    ctx.lineWidth = Math.max(1, 1.5 * clampedScale);
    ctx.strokeRect(padX, padTop, photoW, photoH);

    // Bottom Polaroid typography — archival gallery print
    const textY = padTop + photoH + Math.round(74 * clampedScale);
    ctx.fillStyle = '#1b1815';
    ctx.font = `600 ${Math.round(42 * clampedScale)}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${meta.episodeCode} · ${meta.episodeTitle}`, padX, textY);

    ctx.fillStyle = '#5a5047';
    ctx.font = `500 ${Math.round(24 * clampedScale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(
      `${meta.locationLabel}  ·  ${meta.chapterTag}`,
      padX,
      textY + Math.round(46 * clampedScale),
    );

    ctx.fillStyle = '#8b775c';
    ctx.font = `500 ${Math.round(20 * clampedScale)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillText(
      `NEODITRONIX ARCHIVE  ·  ${timeLabel}`,
      padX,
      outH - Math.round(52 * clampedScale),
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(27, 24, 21, 0.45)';
    ctx.fillText('35MM STILL', outW - padX, outH - Math.round(52 * clampedScale));
    return canvas;
  }

  // 16:9 Cinema Frame or 9:16 Vertical Poster
  ctx.fillStyle = '#07070a';
  ctx.fillRect(0, 0, outW, outH);

  drawCroppedLayer(ctx, stageCanvas, 0, 0, outW, outH);
  if (includeLyrics && lyricBackCanvas) {
    drawCroppedLayer(ctx, lyricBackCanvas, 0, 0, outW, outH);
  }
  if (includeLyrics && lyricCanvas) {
    drawCroppedLayer(ctx, lyricCanvas, 0, 0, outW, outH);
  }

  // Measured bottom contrast scrim for clean archival corner caption
  const scrimH = Math.round(outH * (format === '9:16' ? 0.24 : 0.2));
  const scrim = ctx.createLinearGradient(0, outH - scrimH, 0, outH);
  scrim.addColorStop(0, 'rgba(6, 6, 10, 0)');
  scrim.addColorStop(0.55, 'rgba(6, 6, 10, 0.48)');
  scrim.addColorStop(1, 'rgba(6, 6, 10, 0.84)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, outH - scrimH, outW, scrimH);

  // Subtle top cinema letterbox hairline for 16:9 / 9:16 polish
  const marginX = Math.round((format === '9:16' ? 60 : 68) * clampedScale);
  const marginBottom = Math.round((format === '9:16' ? 76 : 52) * clampedScale);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(238, 232, 222, 0.94)';
  ctx.font = `italic 600 ${Math.round((format === '9:16' ? 44 : 38) * clampedScale)}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(
    `${meta.episodeCode} · ${meta.episodeTitle}`,
    marginX,
    outH - marginBottom - Math.round(34 * clampedScale),
  );

  ctx.fillStyle = 'rgba(209, 196, 174, 0.82)';
  ctx.font = `500 ${Math.round((format === '9:16' ? 22 : 19) * clampedScale)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillText(
    `${meta.locationLabel}  ·  ${timeLabel}`,
    marginX,
    outH - marginBottom,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(191, 167, 122, 0.72)';
  ctx.font = `500 ${Math.round((format === '9:16' ? 19 : 17) * clampedScale)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillText('NEODITRONIX', outW - marginX, outH - marginBottom);

  return canvas;
}

export function triggerCanvasPngDownload(canvas: HTMLCanvasElement, filename: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => {
          if (!blob) {
            resolve(false);
            return;
          }
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          link.rel = 'noopener';
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          resolve(true);
        }, 'image/png');
        return;
      }
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      resolve(true);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Loads any archival memory still URL (e.g. from Ep.Custom 3's 45-frame archive or Hold-to-Inspect)
 * and downloads a crisp 1200×1480 museum Polaroid PNG stamped with its frame number & track timecode.
 */
export async function exportMemoryPolaroidPng(options: {
  imageUrl: string;
  frameNumber: number;
  totalFrames?: number;
  actLabel: string;
  timeSec: number;
}): Promise<boolean> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return false;
  const { imageUrl, frameNumber, totalFrames = 45, actLabel, timeSec } = options;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.decoding = 'async';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load memory image'));
      el.src = imageUrl;
    });

    const stageCanvas = document.createElement('canvas');
    stageCanvas.width = Math.max(1, img.naturalWidth || 1200);
    stageCanvas.height = Math.max(1, img.naturalHeight || 1200);
    const sCtx = stageCanvas.getContext('2d');
    if (!sCtx) return false;
    sCtx.drawImage(img, 0, 0, stageCanvas.width, stageCanvas.height);

    const frameTag = `FRAME #${String(frameNumber).padStart(2, '0')}/${String(totalFrames).padStart(2, '0')}`;
    const polaroidCanvas = composeCinemaSnapshotCanvas({
      stageCanvas,
      includeLyrics: false,
      format: 'polaroid',
      meta: {
        trackId: 'custom3',
        episodeCode: 'EP.CUSTOM 3',
        episodeTitle: 'Binary Data',
        chapterTag: frameTag,
        locationLabel: actLabel,
        timeSec,
      },
      scale: 1,
    });

    const safeTime = formatMMSS(Math.max(0, timeSec)).replace(':', 'm') + 's';
    const filename = `binary-data-frame-${String(frameNumber).padStart(2, '0')}-${safeTime}-polaroid.png`;
    return await triggerCanvasPngDownload(polaroidCanvas, filename);
  } catch {
    return false;
  }
}

/**
 * Generates and downloads an archival darkroom 35mm Contact Sheet Poster PNG (1800×2280):
 * 4 perforated 35mm celluloid film strips × 3 curated frames (= 12 iconic stills spanning Acts I–V),
 * authentic lab edge markings, and hand-drawn red wax grease-pencil proof circles on the 3 peak moments.
 */
export async function exportCustom3ContactSheetPng(): Promise<boolean> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return false;
  const selections = selectCustom3ContactSheetFrames();
  if (selections.length === 0) return false;

  try {
    const loadImg = (url: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.decoding = 'async';
        el.onload = () => resolve(el);
        el.onerror = () => resolve(null);
        el.src = url;
      });

    const images = await Promise.all(selections.map((item) => loadImg(item.url)));

    const outW = 1800;
    const outH = 2280;
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    // 1. Matte Ilford/Kodak darkroom proof paper background
    const bgGrad = ctx.createLinearGradient(0, 0, outW, outH);
    bgGrad.addColorStop(0, '#0c0b10');
    bgGrad.addColorStop(0.5, '#09080c');
    bgGrad.addColorStop(1, '#07060a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, outW, outH);

    // Subtle matte archival paper border rule
    ctx.strokeStyle = 'rgba(244, 238, 224, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, outW - 72, outH - 72);

    // 2. Authentic Darkroom Proof Sheet Header
    ctx.fillStyle = '#f3ede0';
    ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('NEODITRONIX DARKROOM — 35MM CONTACT SHEET', 84, 118);

    ctx.fillStyle = 'rgba(243, 237, 224, 0.62)';
    ctx.font = '500 20px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      'EP.CUSTOM 3 · BINARY DATA (COLLAB) · 210 BPM · 12 CURATED STILLS / 45 REEL FRAMES',
      84,
      154,
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#d93848';
    ctx.font = '600 19px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('PROOF SHEET 01/01 · TRI-X ARCHIVE', outW - 84, 114);
    ctx.fillStyle = 'rgba(243, 237, 224, 0.45)';
    ctx.fillText('RED WAX = DIRECTOR SELECTS', outW - 84, 152);

    ctx.strokeStyle = 'rgba(243, 237, 224, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(84, 178);
    ctx.lineTo(outW - 84, 178);
    ctx.stroke();

    // 3. Render 4 Horizontal 35mm Celluloid Film Strips (3 frames per strip = 12 frames)
    const stripX = 76;
    const stripW = outW - stripX * 2;
    const stripH = 442;
    const stripGap = 32;
    const stripStartY = 212;
    const sprocketBandH = 42;
    const cols = 3;
    const frameGap = 24;
    const innerPadX = 34;
    const frameW = Math.floor((stripW - innerPadX * 2 - frameGap * (cols - 1)) / cols);
    const frameH = 310;

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    for (let row = 0; row < 4; row++) {
      const sy = stripStartY + row * (stripH + stripGap);

      // Deep celluloid film strip base
      ctx.fillStyle = '#121018';
      ctx.fillRect(stripX, sy, stripW, stripH);
      ctx.strokeStyle = 'rgba(245, 238, 220, 0.12)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(stripX, sy, stripW, stripH);

      // Top & bottom 35mm sprocket perforations
      const perfW = 24;
      const perfH = 16;
      const perfPitch = 56;
      ctx.fillStyle = '#07060a';
      for (let px = stripX + 22; px < stripX + stripW - 30; px += perfPitch) {
        drawRoundedRect(px, sy + 13, perfW, perfH, 3);
        ctx.fill();
        drawRoundedRect(px, sy + stripH - 29, perfW, perfH, 3);
        ctx.fill();
      }

      // Authentic warm amber Kodak/Ilford edge stock markings along sprocket rail
      ctx.fillStyle = 'rgba(232, 184, 114, 0.66)';
      ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`NEODITRONIX 5222 SAFETY FILM · STRIP 0${row + 1}`, stripX + innerPadX, sy + sprocketBandH + 8);
      ctx.textAlign = 'right';
      ctx.fillText(`210 BPM · 35MM ARCHIVE`, stripX + stripW - innerPadX, sy + sprocketBandH + 8);

      // Draw 3 frames in this strip
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col;
        const item = selections[idx];
        if (!item) continue;
        const img = images[idx];

        const fx = stripX + innerPadX + col * (frameW + frameGap);
        const fy = sy + sprocketBandH + 22;

        // Frame exposure bed
        ctx.fillStyle = '#050408';
        ctx.fillRect(fx, fy, frameW, frameH);

        if (img && img.naturalWidth > 0) {
          const imgRatio = img.naturalWidth / img.naturalHeight;
          const boxRatio = frameW / frameH;
          let sx = 0;
          let syCrop = 0;
          let sW = img.naturalWidth;
          let sH = img.naturalHeight;
          if (imgRatio > boxRatio) {
            sW = img.naturalHeight * boxRatio;
            sx = (img.naturalWidth - sW) * 0.5;
          } else {
            sH = img.naturalWidth / boxRatio;
            syCrop = (img.naturalHeight - sH) * 0.5;
          }
          ctx.drawImage(img, sx, syCrop, sW, sH, fx, fy, frameW, frameH);
        }

        // Crisp photographic rebate hairline
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.2)';
        ctx.lineWidth = 1;
        ctx.strokeRect(fx + 0.5, fy + 0.5, frameW - 1, frameH - 1);

        // Edge frame numbering + Act + Timecode below each negative frame
        const labelY = fy + frameH + 20;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(232, 184, 114, 0.84)';
        ctx.font = '600 14px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(
          `${String(idx + 1).padStart(2, '0')}A  ·  FRM #${String(item.frameNumber).padStart(2, '0')}`,
          fx,
          labelY,
        );
        ctx.textAlign = 'right';
        ctx.fillStyle = item.greasePencilSelect ? '#ff5f6d' : 'rgba(243, 237, 224, 0.65)';
        ctx.fillText(
          `ACT ${item.actRoman} · ${formatMMSS(item.seekSec)} · ${item.proofNote}`,
          fx + frameW,
          labelY,
        );

        // Hand-drawn Darkroom Red Wax Grease-Pencil Proof Ring & Crop Marks on the 3 signature Director Selects!
        if (item.greasePencilSelect) {
          ctx.save();
          ctx.strokeStyle = 'rgba(226, 52, 68, 0.88)';
          ctx.lineWidth = 4.2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          // Organic imperfect double-loop grease-pencil rectangle around the chosen frame
          const pad = 10;
          ctx.beginPath();
          ctx.moveTo(fx - pad + 18, fy - pad - 2);
          ctx.bezierCurveTo(
            fx + frameW * 0.38,
            fy - pad - 6,
            fx + frameW * 0.72,
            fy - pad + 2,
            fx + frameW + pad + 3,
            fy - pad + 6,
          );
          ctx.bezierCurveTo(
            fx + frameW + pad + 6,
            fy + frameH * 0.44,
            fx + frameW + pad - 2,
            fy + frameH * 0.78,
            fx + frameW + pad - 4,
            fy + frameH + pad + 2,
          );
          ctx.bezierCurveTo(
            fx + frameW * 0.62,
            fy + frameH + pad + 6,
            fx + frameW * 0.25,
            fy + frameH + pad - 2,
            fx - pad - 4,
            fy + frameH + pad - 5,
          );
          ctx.bezierCurveTo(
            fx - pad - 7,
            fy + frameH * 0.56,
            fx - pad - 2,
            fy + frameH * 0.22,
            fx - pad + 24,
            fy - pad + 3,
          );
          ctx.stroke();

          // Small wax-pencil check tick in top-right corner
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(fx + frameW - 22, fy - pad - 18);
          ctx.lineTo(fx + frameW - 10, fy - pad - 6);
          ctx.lineTo(fx + frameW + 10, fy - pad - 26);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 4. Archival Footer Stamp
    ctx.strokeStyle = 'rgba(243, 237, 224, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(84, outH - 122);
    ctx.lineTo(outW - 84, outH - 122);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(243, 237, 224, 0.55)';
    ctx.font = '500 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      'PRINTED FROM 45-FRAME BINARY DATA REEL  ·  00:00 → 02:08.00 DEAD-STOP',
      84,
      outH - 76,
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(232, 184, 114, 0.72)';
    ctx.fillText('NEODITRONIX OBSERVATORY LAB', outW - 84, outH - 76);

    return await triggerCanvasPngDownload(canvas, 'neoditronix-ep3-binary-data-35mm-contact-sheet.png');
  } catch {
    return false;
  }
}


