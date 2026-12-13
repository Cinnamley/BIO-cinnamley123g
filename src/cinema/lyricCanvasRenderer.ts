import { computeLyricBeatKick } from './director';
import {
  classifySpecialLyricWord,
  computeJizuraRulePlayhead,
  computeJizuraSwipeBar,
  computeJizuraTokenPose,
  computeLyricPhaseEnvelope,
  computeLyricScratchBounds,
  computeWireframeShockwave,
  getLyricPalette,
  pickChoreographyStyle,
  splitLyricKineticTokens,
} from './lyricChoreography';
import {
  clamp,
  clamp01,
  easeInExpo,
  easeOutBack,
  easeOutExpo,
  easeOutQuint,
} from './trackCatalog';

export const RECIPES: readonly string[] = [
  'RIBBON_WIPE',
  'MASK_SLIDE',
  'TAPE_STAMP',
  'SLIT_SHEAR',
  'INVERT_WIPE',
  'VENETIAN_SLICE',
  'ECHO_CASCADE',
  'CHROMATIC_SHIVER',
  'CAROUSEL_REVOLVE',
  'SILK_CURTAIN',
  'ASTRAL_BLOOM',
];

export interface LyricMicroOffset {
  text: string;
  x: number;
  w: number;
}

export interface LyricClauseNode {
  text: string;
  micro: string[] | null;
  microOffsets: LyricMicroOffset[] | null;
  isThai: boolean;
  isPrimary?: boolean;
  weight: number;
  font: string;
  size: number;
  x: number;
  y: number;
  rot: number;
  start: number;
  dur: number;
  inDur: number;
  outStart: number;
  outDur: number;
  recipe: string;
  inStyle?: ReturnType<typeof pickChoreographyStyle>['inStyle'];
  holdStyle?: ReturnType<typeof pickChoreographyStyle>['holdStyle'];
  outStyle?: ReturnType<typeof pickChoreographyStyle>['outStyle'];
  specialKind?: ReturnType<typeof classifySpecialLyricWord>;
  accentCrimson: boolean;
  abrupt: boolean;
  baseAlpha: number;
  phase: number;
  exitAngle: number;
  measuredW: number;
}

export interface LyricClauseRendererDeps {
  getDpr: () => number;
  getParallax: () => { px: number; py: number };
  is3dLyricPass: () => boolean;
}

export function createLyricClauseRenderer(deps: LyricClauseRendererDeps) {
  // Reusable offscreen scratch canvas (zero per-frame allocation)
  const scratchCanvas = document.createElement('canvas');
  const scratchCtx = scratchCanvas.getContext('2d', { alpha: true })!;
  scratchCanvas.width = 1280;
  scratchCanvas.height = 440;

  function ensureScratchSize(reqW: number, reqH: number, dpr = 1) {
    const w = Math.ceil(reqW * dpr);
    const h = Math.ceil(reqH * dpr);
    if (w > scratchCanvas.width || h > scratchCanvas.height) {
      scratchCanvas.width = Math.max(scratchCanvas.width, w + 120);
      scratchCanvas.height = Math.max(scratchCanvas.height, h + 80);
    }
  }

  /**
   * Draws a single spoken clause (or English anchor) using 3 distinct animated passes:
   *   L0: Shadow / wireframe / rose-lilac ghost underprint (recedes with -parallax)
   *   L1: Core masked / sliced / curtain / bloom ink via reusable offscreen scratch canvas
   *   L2: Crisp leading-edge / sheen / special-word aura highlight (floats forward with +parallax)
   */
  function drawThreeLayerClause(
    mainCtx: CanvasRenderingContext2D,
    node: LyricClauseNode,
    nowSec: number,
    act: number,
    bass: number,
  ) {
    const safeAct = clamp(Math.round(act), 1, 5) as 1 | 2 | 3 | 4 | 5;
    const env = computeLyricPhaseEnvelope({
      nowSec,
      start: node.start,
      inDur: node.inDur,
      outStart: node.outStart,
      outDur: node.outDur,
      dur: node.dur,
      phase: node.phase,
      act: safeAct,
      weight: node.weight,
      isThai: node.isThai,
      bass,
      exitAngle: node.exitAngle,
      baseAlpha: node.baseAlpha,
      inStyle: node.inStyle,
      holdStyle: node.holdStyle,
      outStyle: node.outStyle,
      specialKind: node.specialKind || 'none',
    });
    if (!env.active) return;

    const parallax = deps.getParallax();
    const tIn = (nowSec - node.start) / Math.max(0.14, node.inDur);
    const tOut = (nowSec - node.outStart) / Math.max(0.14, node.outDur);
    const pIn = env.inProgress;
    const pOut = env.outProgress;
    const eIn = easeOutExpo(pIn);
    const eBack = easeOutBack(pIn);
    const eOut = easeInExpo(pOut);
    const alpha = env.alpha;
    const holdT = env.holdT;

    const isPrimary = node.isPrimary !== undefined ? Boolean(node.isPrimary) : Boolean(node.isThai);

    mainCtx.font = node.font;
    // Pre-measure kinetic token offsets for BOTH Ch.0 Thai micro-segments and Ep.1 English vocal words
    if (isPrimary && !node.microOffsets) {
      const freshFullW = Math.max(28, mainCtx.measureText(node.text).width);
      const tokens = splitLyricKineticTokens(node.text, node.micro, isPrimary);
      if (tokens.length > 1) {
        let runX = 0;
        node.microOffsets = tokens.map(piece => {
          const w = mainCtx.measureText(piece).width;
          const obj = { text: piece, x: runX, w };
          runX += w;
          return obj;
        });
        node.measuredW = Math.max(freshFullW, runX);
      } else {
        node.microOffsets = [];
        node.measuredW = freshFullW;
      }
    } else if (!node.measuredW) {
      node.measuredW = Math.max(28, mainCtx.measureText(node.text).width);
    }

    const { bw, bh, cx, cy } = computeLyricScratchBounds(node.measuredW, node.size, 20);

    const is3dLyricPass = deps.is3dLyricPass();
    const sDpr = is3dLyricPass ? 1 : deps.getDpr();
    ensureScratchSize(bw, bh, sDpr);

    // Physical 3D separation between L0 (back), L1 (core), and L2 (front)
    const depthScale = isPrimary ? (0.85 + node.weight * 0.25) : 0.65;
    const l0ShiftX = -parallax.px * 8.5 * depthScale;
    const l0ShiftY = -parallax.py * 6.5 * depthScale;
    const l2ShiftX = parallax.px * 6.8 * depthScale;
    const l2ShiftY = parallax.py * 5.2 * depthScale;

    // Calm beat-locked glow bloom without shake
    const clauseProgress = env.vocalSweep;
    const beatKick = isPrimary
      ? computeLyricBeatKick({
          bass,
          act: safeAct,
          weight: node.weight,
          isSkip: Boolean(node.abrupt || act === 5),
        })
      : null;
    const kickScale = beatKick ? (1 + beatKick.scaleBoost * 0.28) : 1;

    mainCtx.save();
    mainCtx.translate(node.x + env.offsetX, node.y + env.offsetY);
    mainCtx.rotate(node.rot + env.rotOffset);
    mainCtx.scale(env.scaleX * kickScale, env.scaleY * kickScale);
    mainCtx.globalAlpha = alpha;

    const recipe = node.recipe;
    const pal = getLyricPalette(safeAct, node.accentCrimson);
    const ivory = isPrimary ? pal.ivory : '#ddd0f0';
    const crimson = '#d45276';
    const brass = pal.lilac;
    const ashSlate = pal.astral;

    // Signature JIZURA focal-impact wireframe acoustic echo on weight >= 3 primary keywords
    if (isPrimary && node.weight >= 3) {
      const shock = computeWireframeShockwave(pIn, node.weight);
      if (shock.active) {
        mainCtx.save();
        mainCtx.scale(shock.scale, shock.scale);
        mainCtx.font = node.font;
        mainCtx.textAlign = 'center';
        mainCtx.textBaseline = 'middle';
        mainCtx.lineWidth = shock.lineWidth;
        mainCtx.strokeStyle = pal.strokeAccent(shock.alpha);
        mainCtx.strokeText(node.text, l0ShiftX * 0.45, l0ShiftY * 0.45);
        mainCtx.restore();
      }
    }

    // Helper to draw JIZURA token-staggered clauses with lilac-porcelain gradient & vocal sweep highlight
    const fillMicroText = (
      targetCtx: CanvasRenderingContext2D,
      xCenter: number,
      yCenter: number,
      fillStyle: string | CanvasGradient,
      clipToBaseline = false,
      skipTokenInHide = false,
    ) => {
      let styledFill: string | CanvasGradient = fillStyle;
      const applyRimGlow = Boolean(beatKick && isPrimary && targetCtx === scratchCtx);
      if (applyRimGlow && beatKick) {
        const sweepShift = (env.vocalSweep - 0.5) * node.measuredW * 0.72 + parallax.px * (bw * 0.16);
        const g = targetCtx.createLinearGradient(
          xCenter - node.measuredW * 0.58 + sweepShift, yCenter - node.size * 0.65,
          xCenter + node.measuredW * 0.58 + sweepShift, yCenter + node.size * 0.65,
        );
        if (act <= 2) {
          g.addColorStop(0.0, '#efe6ff');
          g.addColorStop(0.42, '#ffffff');
          g.addColorStop(0.58, '#e0c0fa');
          g.addColorStop(1.0, '#ece0fa');
        } else if (act === 3) {
          g.addColorStop(0.0, '#ecf0ff');
          g.addColorStop(0.5, '#fcf9ff');
          g.addColorStop(0.74, '#c4c0f8');
          g.addColorStop(1.0, '#e0d8f8');
        } else {
          // Keep Act IV/V ink 100% opaque so phrases never look faded or missing
          const roseTint = bass > 0.35 ? '#f6a8cc' : '#f2bdd8';
          g.addColorStop(0.0, '#fff2f8');
          g.addColorStop(0.46, '#ffffff');
          g.addColorStop(0.70, roseTint);
          g.addColorStop(1.0, '#f6e0ec');
        }
        styledFill = g;
        targetCtx.save();
        targetCtx.shadowColor = pal.glowRgba(0.32 + env.auraIntensity * 0.28);
        const rawBlur = (beatKick.glowBlur * 0.75) + env.auraIntensity * 8;
        targetCtx.shadowBlur = is3dLyricPass ? Math.min(8, rawBlur * 0.5) : Math.min(20, rawBlur);
        targetCtx.shadowOffsetX = 0;
        targetCtx.shadowOffsetY = 0;
      }

      targetCtx.fillStyle = styledFill;
      const tokenInP = skipTokenInHide ? 1 : pIn;
      if (!isPrimary || !node.microOffsets || node.microOffsets.length <= 1) {
        if (clipToBaseline) {
          const pose = computeJizuraTokenPose(0, 1, tokenInP, clauseProgress, holdT);
          targetCtx.save();
          targetCtx.globalAlpha *= pose.alpha;
          targetCtx.fillText(node.text, xCenter + pose.offsetX * 0.45, yCenter + (1 - pose.clipReveal) * (node.size * 0.62));
          targetCtx.restore();
        } else {
          targetCtx.fillText(node.text, xCenter, yCenter);
        }
      } else {
        const n = node.microOffsets.length;
        const leftEdge = xCenter - node.measuredW * 0.5;
        targetCtx.textAlign = 'left';
        for (let m = 0; m < n; m++) {
          const seg = node.microOffsets[m];
          const pose = computeJizuraTokenPose(m, n, tokenInP, clauseProgress, holdT);
          const drawX = leftEdge + seg.x + pose.offsetX * (clipToBaseline ? 0.40 : 0.65);
          const drawY = yCenter + (clipToBaseline ? (1 - pose.clipReveal) * (node.size * 0.64) : pose.offsetY);
          targetCtx.save();
          targetCtx.globalAlpha *= pose.alpha;
          if (Math.abs(pose.scale - 1) > 0.004) {
            const segCenterX = drawX + (seg.w || 16) * 0.5;
            targetCtx.translate(segCenterX, drawY);
            targetCtx.scale(pose.scale, pose.scale);
            targetCtx.fillText(seg.text, -(seg.w || 16) * 0.5, 0);
          } else {
            targetCtx.fillText(seg.text, drawX, drawY);
          }
          targetCtx.restore();
        }
        targetCtx.textAlign = 'center';
      }
      if (applyRimGlow) {
        targetCtx.restore();
      }

      // Clipped vocal karaoke luminous glint sweeping gracefully during HOLD
      if (isPrimary && targetCtx === scratchCtx && env.phaseName !== 'inactive') {
        targetCtx.save();
        targetCtx.globalCompositeOperation = 'source-atop';
        const rectLeft = xCenter - bw * 0.5;
        const rectTop = yCenter - bh * 0.5;
        const sweepX = xCenter - node.measuredW * 0.55 + env.vocalSweep * (node.measuredW * 1.15);
        const bandW = Math.max(36, node.size * 1.35);
        const kGrad = targetCtx.createLinearGradient(sweepX - bandW, rectTop, sweepX + bandW, rectTop);
        kGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        kGrad.addColorStop(0.5, `rgba(255, 250, 255, ${(0.36 * env.auraIntensity).toFixed(3)})`);
        kGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        targetCtx.fillStyle = kGrad;
        targetCtx.fillRect(rectLeft, rectTop, bw, bh);

        if (act >= 3) {
          targetCtx.strokeStyle = act === 3
            ? 'rgba(212, 166, 244, 0.18)'
            : 'rgba(229, 138, 184, 0.18)';
          targetCtx.lineWidth = 1;
          const offset = (nowSec * 10) % 16;
          targetCtx.beginPath();
          for (let sx = rectLeft - bh + offset; sx < rectLeft + bw + bh; sx += 16) {
            targetCtx.moveTo(sx, rectTop);
            targetCtx.lineTo(sx - bh * 0.45, rectTop + bh);
          }
          targetCtx.stroke();
        }
        targetCtx.restore();
      }
    };

    const clearScratch = () => {
      scratchCtx.setTransform(sDpr, 0, 0, sDpr, 0, 0);
      scratchCtx.globalCompositeOperation = 'source-over';
      scratchCtx.globalAlpha = 1;
      scratchCtx.shadowColor = 'transparent';
      scratchCtx.shadowBlur = 0;
      scratchCtx.shadowOffsetX = 0;
      scratchCtx.shadowOffsetY = 0;
      scratchCtx.clearRect(0, 0, bw, bh);
      scratchCtx.font = node.font;
      scratchCtx.textAlign = 'center';
      scratchCtx.textBaseline = 'middle';
    };

    /* RECIPE 0A: RIBBON_WIPE (Signature JIZURA solid-bar editorial swipe reveal) */
    if (recipe === 'RIBBON_WIPE') {
      const bar = computeJizuraSwipeBar(pIn, pOut);
      const boxW = node.measuredW + 24;
      const boxH = node.size * 1.24;
      const textLeft = cx - boxW * 0.5;

      // L0: Offset architectural wireframe underprint
      if (bar.textRevealFrac > 0.08) {
        mainCtx.save();
        mainCtx.font = node.font;
        mainCtx.textAlign = 'center';
        mainCtx.textBaseline = 'middle';
        mainCtx.lineWidth = isPrimary ? 1.05 : 0.8;
        mainCtx.strokeStyle = pal.strokeAccent(0.34 * bar.textRevealFrac);
        mainCtx.strokeText(node.text, 3 + l0ShiftX * 0.8, 3 + l0ShiftY * 0.8);
        mainCtx.restore();
      }

      // L1: Crisp text aligned strictly to the wiping bar's text-box span (unclipped in HOLD)
      if (bar.textRevealFrac > 0.01) {
        clearScratch();
        const fullUnclipped = bar.textStartFrac <= 0.01 && bar.textEndFrac >= 0.99;
        scratchCtx.save();
        if (!fullUnclipped) {
          const clipLeft = bar.textStartFrac <= 0.01 ? 0 : textLeft + bar.textStartFrac * boxW;
          const clipRight = bar.textEndFrac >= 0.99 ? bw : textLeft + bar.textEndFrac * boxW;
          const clipW = Math.max(0, clipRight - clipLeft);
          scratchCtx.beginPath();
          scratchCtx.rect(clipLeft, 0, clipW, bh);
          scratchCtx.clip();
        }
        scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.84)';
        scratchCtx.shadowBlur = 12;
        // Mask bar already choreographs the reveal, so skip extra per-token IN fade
        fillMicroText(scratchCtx, cx, cy, ivory, false, true);
        scratchCtx.restore();
        mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);
      }

      // L2: Signature JIZURA solid graphic swipe bar + luminous leading edge blade
      if (bar.active) {
        const x0 = -boxW * 0.5 + bar.leftFrac * boxW;
        const x1 = -boxW * 0.5 + bar.rightFrac * boxW;
        const barW = Math.max(0, x1 - x0);
        if (barW > 1) {
          mainCtx.save();
          const bGrad = mainCtx.createLinearGradient(x0, 0, x1, 0);
          if (node.accentCrimson) {
            bGrad.addColorStop(0, 'rgba(212, 82, 118, 0.86)');
            bGrad.addColorStop(1, 'rgba(248, 206, 228, 0.92)');
          } else {
            bGrad.addColorStop(0, 'rgba(212, 166, 244, 0.84)');
            bGrad.addColorStop(1, 'rgba(248, 240, 255, 0.92)');
          }
          mainCtx.fillStyle = bGrad;
          mainCtx.fillRect(x0 + l2ShiftX * 0.35, -boxH * 0.5 + l2ShiftY * 0.35, barW, boxH);

          // Crisp white leading edge highlight
          mainCtx.fillStyle = `rgba(255, 255, 255, ${(0.88 * bar.edgeGlow).toFixed(3)})`;
          mainCtx.fillRect(x1 - 2 + l2ShiftX * 0.35, -boxH * 0.52 + l2ShiftY * 0.35, 2.5, boxH * 1.04);
          mainCtx.restore();
        }
      }
    }

    /* RECIPE 0B: MASK_SLIDE (After-Effects / JIZURA track-matte baseline pop-up) */
    else if (recipe === 'MASK_SLIDE') {
      const slitSpan = easeOutExpo(clamp01(pIn * 1.45)) * (1 - easeInExpo(clamp01(pOut * 1.2)));
      const slitHalfW = (node.measuredW * 0.56 + 16) * slitSpan;
      const baselineY = cy + node.size * 0.76;
      const inHoldUnclipped = pIn >= 0.96 && pOut <= 0.01;

      // L0: Delicate offset ghost line
      mainCtx.save();
      mainCtx.font = node.font;
      mainCtx.textAlign = 'center';
      mainCtx.textBaseline = 'middle';
      mainCtx.lineWidth = 0.9;
      mainCtx.strokeStyle = pal.strokeSoft(0.24 * slitSpan);
      mainCtx.strokeText(node.text, l0ShiftX * 0.75, l0ShiftY * 0.75 + 2);
      mainCtx.restore();

      // L1: Track-matte clipped upward pop from baseline slit (unclipped in calm HOLD so descenders/glow never chop)
      clearScratch();
      scratchCtx.save();
      if (!inHoldUnclipped) {
        scratchCtx.beginPath();
        scratchCtx.rect(0, 0, bw, baselineY);
        scratchCtx.clip();
      }
      scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.82)';
      scratchCtx.shadowBlur = 12;
      fillMicroText(scratchCtx, cx, cy, ivory, true, false);
      scratchCtx.restore();

      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);

      // L2: Razor-sharp glowing mask baseline slit during IN/OUT
      const slitGlow = Math.max(
        pIn < 0.95 ? Math.sin(clamp01(pIn / 0.95) * Math.PI) : 0,
        pOut > 0.02 ? Math.sin(clamp01(pOut) * Math.PI) : 0,
      );
      if (slitHalfW > 4 && slitGlow > 0.03) {
        mainCtx.save();
        const baseRelY = node.size * 0.68;
        mainCtx.strokeStyle = pal.strokeAccent(0.72 * slitGlow);
        mainCtx.lineWidth = 1.3;
        mainCtx.beginPath();
        mainCtx.moveTo(-slitHalfW, baseRelY);
        mainCtx.lineTo(slitHalfW, baseRelY);
        mainCtx.stroke();
        mainCtx.restore();
      }
    }

    /* RECIPE 0C: TAPE_STAMP (High-contrast JIZURA graphic tape backing + crisp porcelain ink) */
    else if (recipe === 'TAPE_STAMP') {
      const tapeOpen = easeOutQuint(clamp01(pIn * 1.45)) * (1 - easeInExpo(pOut));
      const tapeW = (node.measuredW + 30) * tapeOpen;
      const tapeH = node.size * 1.22;

      // L0: High-contrast obsidian-plum editorial tape strip with razor lilac/rose borders
      if (tapeW > 4) {
        mainCtx.save();
        mainCtx.translate(l0ShiftX * 0.5, l0ShiftY * 0.5);
        mainCtx.fillStyle = node.accentCrimson
          ? 'rgba(32, 10, 22, 0.78)'
          : 'rgba(16, 11, 30, 0.78)';
        mainCtx.fillRect(-tapeW * 0.5, -tapeH * 0.5, tapeW, tapeH);

        // Top & bottom crisp graphic rules
        mainCtx.strokeStyle = pal.strokeAccent(0.68 * tapeOpen);
        mainCtx.lineWidth = 1.05;
        mainCtx.beginPath();
        mainCtx.moveTo(-tapeW * 0.5, -tapeH * 0.5);
        mainCtx.lineTo(tapeW * 0.5, -tapeH * 0.5);
        mainCtx.moveTo(-tapeW * 0.5, tapeH * 0.5);
        mainCtx.lineTo(tapeW * 0.5, tapeH * 0.5);
        mainCtx.stroke();

        // Left accent vertical bar marker (authentic JIZURA label tag)
        mainCtx.fillStyle = node.accentCrimson ? crimson : brass;
        mainCtx.fillRect(-tapeW * 0.5, -tapeH * 0.5, 3.5, tapeH);
        mainCtx.restore();
      }

      // L1: Crisp token-staggered porcelain typography over the tape
      clearScratch();
      scratchCtx.save();
      scratchCtx.shadowColor = 'rgba(8, 4, 18, 0.88)';
      scratchCtx.shadowBlur = 10;
      fillMicroText(scratchCtx, cx, cy, ivory, false, false);
      scratchCtx.restore();
      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);
    }

    /* RECIPE 1: SLIT_SHEAR */
    else if (recipe === 'SLIT_SHEAR') {
      const shear = (1 - eIn) * (node.size * 0.64) + eOut * (node.size * 0.78);
      const lagIn = easeOutExpo(clamp01((tIn - 0.14) / 0.86));

      // L0: Delayed wireframe underprint receding along -parallax
      mainCtx.save();
      mainCtx.font = node.font;
      mainCtx.textAlign = 'center';
      mainCtx.textBaseline = 'middle';
      mainCtx.lineWidth = node.isThai ? 1.15 : 0.85;
      mainCtx.strokeStyle = pal.strokeAccent(node.accentCrimson ? 0.48 : 0.36);
      mainCtx.strokeText(node.text, (1 - lagIn) * 12 + 2.5 + l0ShiftX, 3.5 + l0ShiftY);
      mainCtx.restore();

      // L1: Upper & lower halves shear in/out via scratch canvas (unclipped during calm HOLD)
      clearScratch();
      if (shear < 0.35) {
        scratchCtx.save();
        scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.80)';
        scratchCtx.shadowBlur = 12;
        fillMicroText(scratchCtx, cx, cy, ivory);
        scratchCtx.restore();
      } else {
        scratchCtx.save();
        scratchCtx.beginPath();
        scratchCtx.rect(0, 0, bw, cy);
        scratchCtx.clip();
        scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.80)';
        scratchCtx.shadowBlur = 12;
        fillMicroText(scratchCtx, cx - shear, cy, ivory);
        scratchCtx.restore();

        scratchCtx.save();
        scratchCtx.beginPath();
        scratchCtx.rect(0, cy, bw, bh - cy);
        scratchCtx.clip();
        scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.80)';
        scratchCtx.shadowBlur = 12;
        fillMicroText(scratchCtx, cx + shear, cy, ivory);
        scratchCtx.restore();
      }

      // L2: Specular lilac/rose glint clipped to glyph
      const glintT = env.enterSheen;
      if (glintT > 0 && glintT < 1) {
        scratchCtx.save();
        scratchCtx.globalCompositeOperation = 'source-atop';
        const gx = (glintT * 1.5 - 0.25) * bw + l2ShiftX * 3.0;
        const grad = scratchCtx.createLinearGradient(gx - 38, 0, gx + 38, bh);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.45, node.accentCrimson ? 'rgba(229, 138, 184, 0.88)' : 'rgba(250, 246, 255, 0.90)');
        grad.addColorStop(0.58, 'rgba(212, 166, 244, 0.72)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        scratchCtx.fillStyle = grad;
        scratchCtx.fillRect(0, 0, bw, bh);
        scratchCtx.restore();
      }

      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);

      if (Math.abs(parallax.px) + Math.abs(parallax.py) > 0.14) {
        mainCtx.save();
        mainCtx.font = node.font;
        mainCtx.textAlign = 'center';
        mainCtx.textBaseline = 'middle';
        mainCtx.lineWidth = 0.7;
        mainCtx.strokeStyle = pal.strokeAccent(node.accentCrimson ? 0.36 : 0.24);
        mainCtx.strokeText(node.text, l2ShiftX * 0.55, l2ShiftY * 0.55);
        mainCtx.restore();
      }
    }

    /* RECIPE 2: INVERT_WIPE */
    else if (recipe === 'INVERT_WIPE') {
      // L0: Expanded lilac outline underprint
      mainCtx.save();
      mainCtx.translate(l0ShiftX, l0ShiftY);
      mainCtx.scale(1.032, 1.032);
      mainCtx.font = node.font;
      mainCtx.textAlign = 'center';
      mainCtx.textBaseline = 'middle';
      mainCtx.lineWidth = node.isThai ? 1.1 : 0.8;
      mainCtx.strokeStyle = pal.strokeSoft(0.36);
      mainCtx.strokeText(node.text, 0, 0);
      mainCtx.restore();

      // L1: Diagonal sweeping clip fill aligned directly to text box (unclipped in calm HOLD)
      clearScratch();
      const wipeIn = easeOutExpo(clamp01(pIn * 1.15));
      const wipeOut = easeInExpo(pOut);
      const textSpanW = node.measuredW + 52;
      const textStartX = cx - textSpanW * 0.5;
      const cutLeft = wipeOut <= 0.01 ? 0 : textStartX + wipeOut * (textSpanW + 44);
      const cutRight = wipeIn >= 0.99 ? bw + 44 : textStartX + wipeIn * (textSpanW + 44);

      scratchCtx.save();
      if (wipeIn < 0.99 || wipeOut > 0.01) {
        scratchCtx.beginPath();
        scratchCtx.moveTo(cutLeft, 0);
        scratchCtx.lineTo(cutRight, 0);
        scratchCtx.lineTo(cutRight - 36, bh);
        scratchCtx.lineTo(cutLeft - 36, bh);
        scratchCtx.closePath();
        scratchCtx.clip();
      }
      scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.76)';
      scratchCtx.shadowBlur = 10;
      fillMicroText(scratchCtx, cx, cy, ivory, false, true);
      scratchCtx.restore();

      // L2: Crisp luminous leading-edge blade
      if (wipeIn > 0.02 && wipeIn < 0.99) {
        scratchCtx.save();
        scratchCtx.globalCompositeOperation = 'source-atop';
        scratchCtx.strokeStyle = '#ffffff';
        scratchCtx.lineWidth = 5;
        scratchCtx.shadowColor = node.accentCrimson ? crimson : brass;
        scratchCtx.shadowBlur = 14;
        scratchCtx.beginPath();
        scratchCtx.moveTo(cutRight - 2 + l2ShiftX * 0.5, 0);
        scratchCtx.lineTo(cutRight - 38 + l2ShiftX * 0.5, bh);
        scratchCtx.stroke();
        scratchCtx.restore();
      }

      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);
    }

    /* RECIPE 3: VENETIAN_SLICE */
    else if (recipe === 'VENETIAN_SLICE') {
      // L0: Diffuse under-shadow
      mainCtx.save();
      mainCtx.font = node.font;
      mainCtx.textAlign = 'center';
      mainCtx.textBaseline = 'middle';
      mainCtx.fillStyle = pal.strokeAccent(node.accentCrimson ? 0.26 : 0.18);
      mainCtx.shadowColor = 'rgba(10, 6, 20, 0.86)';
      mainCtx.shadowBlur = 16;
      mainCtx.fillText(node.text, 3.5 + l0ShiftX, 5 + l0ShiftY);
      mainCtx.restore();

      // L1: 4 staggered horizontal shutter strips (outer strips extend to full buffer so glow never chops)
      clearScratch();
      const strips = 4;
      const textTop = cy - node.size * 0.72;
      const textH = node.size * 1.44;
      const sliceH = textH / strips;
      const stripOffsets: number[] = [];
      let maxAbsOffX = 0;
      for (let s = 0; s < strips; s++) {
        const dir = s % 2 === 0 ? -1 : 1;
        const staggerIn = easeOutExpo(clamp01((tIn - s * 0.08) / 0.76));
        const staggerOut = easeInExpo(clamp01((tOut - s * 0.06) / 0.82));
        const tiltSlice = (s - 1.5) * parallax.px * 2.2;
        const offX = dir * ((1 - staggerIn) * 38 + staggerOut * 46) + tiltSlice;
        stripOffsets.push(offX);
        if (Math.abs(offX) > maxAbsOffX) maxAbsOffX = Math.abs(offX);
      }

      if (maxAbsOffX < 0.35) {
        fillMicroText(scratchCtx, cx, cy, ivory);
      } else {
        for (let s = 0; s < strips; s++) {
          const clipY = s === 0 ? 0 : textTop + s * sliceH;
          const clipBottom = s === strips - 1 ? bh : textTop + (s + 1) * sliceH + 1;
          scratchCtx.save();
          scratchCtx.beginPath();
          scratchCtx.rect(0, clipY, bw, Math.max(1, clipBottom - clipY));
          scratchCtx.clip();
          fillMicroText(scratchCtx, cx + stripOffsets[s], cy, ivory);
          scratchCtx.restore();
        }
      }

      // L2: Serene scanning sheen band clipped to glyph
      const scanP = (nowSec * 0.92 + node.phase) % 1;
      const scanY = textTop + scanP * textH + l2ShiftY * 1.2;
      scratchCtx.save();
      scratchCtx.globalCompositeOperation = 'source-atop';
      const sGrad = scratchCtx.createLinearGradient(0, scanY - 9, 0, scanY + 9);
      sGrad.addColorStop(0, 'rgba(255,255,255,0)');
      sGrad.addColorStop(0.5, node.accentCrimson ? 'rgba(229, 138, 184, 0.84)' : 'rgba(246, 240, 255, 0.82)');
      sGrad.addColorStop(1, 'rgba(255,255,255,0)');
      scratchCtx.fillStyle = sGrad;
      scratchCtx.fillRect(0, scanY - 9, bw, 18);
      scratchCtx.restore();

      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);
    }

    /* RECIPE 4: ECHO_CASCADE */
    else if (recipe === 'ECHO_CASCADE') {
      // L0: 2 decaying trajectory ghost outlines amplified by 3D parallax
      mainCtx.save();
      mainCtx.font = node.font;
      mainCtx.textAlign = 'center';
      mainCtx.textBaseline = 'middle';
      for (let g = 2; g >= 1; g--) {
        const lagIn = easeOutExpo(clamp01(tIn - g * 0.14));
        const leadOut = easeInExpo(clamp01(tOut + g * 0.12));
        const gx = -(1 - lagIn) * (22 * g) + leadOut * (24 * g) + l0ShiftX * g * 0.85;
        const gy = (1 - lagIn) * (7 * g) - leadOut * (6 * g) + l0ShiftY * g * 0.85;
        mainCtx.lineWidth = 1;
        mainCtx.strokeStyle = g === 1
          ? pal.strokeAccent(node.accentCrimson ? 0.50 : 0.44)
          : pal.strokeSoft(0.22);
        mainCtx.strokeText(node.text, gx, gy);
      }
      mainCtx.restore();

      // L1: Elastic unfurl fill
      const sx = 1 + (1 - eBack) * 0.20 + eOut * 0.16;
      const sy = Math.max(0.54, 1 - (1 - eBack) * 0.15 - eOut * 0.12);

      clearScratch();
      scratchCtx.save();
      scratchCtx.translate(cx, cy);
      scratchCtx.scale(sx, sy);
      scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.78)';
      scratchCtx.shadowBlur = 12;
      fillMicroText(scratchCtx, 0, 0, ivory);

      // L2: Clipped impact rim highlight
      const flashP = clamp01(1 - Math.abs(pIn - 0.72) * 3.2);
      scratchCtx.globalCompositeOperation = 'source-atop';
      scratchCtx.lineWidth = node.isThai ? 2.0 : 1.3;
      scratchCtx.strokeStyle = flashP > 0.2
        ? `rgba(255,255,255,${(0.84 * flashP).toFixed(2)})`
        : pal.strokeAccent(node.accentCrimson ? 0.56 : 0.42);
      scratchCtx.strokeText(node.text, l2ShiftX * 0.28, l2ShiftY * 0.28);
      scratchCtx.restore();

      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);
    }

    /* RECIPE 5: CALM PRISMATIC HALO (zero shiver/slice) */
    else if (recipe === 'CHROMATIC_SHIVER') {
      const spread = (1 - eIn) * 5.5 + 1.6 + eOut * 7;

      // Soft rose & astral-blue parallax halo with zero shake
      mainCtx.save();
      mainCtx.font = node.font;
      mainCtx.textAlign = 'center';
      mainCtx.textBaseline = 'middle';
      mainCtx.fillStyle = crimson;
      mainCtx.globalAlpha = alpha * 0.34;
      mainCtx.fillText(node.text, -spread + l0ShiftX * 0.6, l0ShiftY * 0.6);

      mainCtx.fillStyle = ashSlate;
      mainCtx.globalAlpha = alpha * 0.32;
      mainCtx.fillText(node.text, spread + l2ShiftX * 0.6, l2ShiftY * 0.6);
      mainCtx.restore();

      // L1: Crisp luminous porcelain core with zero horizontal slicing
      clearScratch();
      scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.84)';
      scratchCtx.shadowBlur = 10;
      fillMicroText(scratchCtx, cx, cy, ivory);

      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);
    }

    /* RECIPE 6: CAROUSEL_REVOLVE */
    else if (recipe === 'CAROUSEL_REVOLVE') {
      const horseDip = Math.sin(nowSec * 2.1 + node.phase) * (node.isThai ? 5.2 : 3.2);
      const enterY = (1 - eBack) * 20;

      // L0: Orbital shadow stroke receding behind
      mainCtx.save();
      mainCtx.font = node.font;
      mainCtx.textAlign = 'center';
      mainCtx.textBaseline = 'middle';
      mainCtx.lineWidth = 1;
      mainCtx.strokeStyle = pal.strokeSoft(0.32);
      mainCtx.strokeText(node.text, l0ShiftX, enterY + horseDip * 0.42 + 6 + l0ShiftY);
      mainCtx.restore();

      // L1: Solid ink dipping with carousel pole rhythm
      clearScratch();
      scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.76)';
      scratchCtx.shadowBlur = 12;
      fillMicroText(scratchCtx, cx, cy, ivory);

      // L2: Clipped light-sweep sheen + floating lilac/rose crest diamond
      const sheenP = ((nowSec * 0.56 + node.phase * 0.2 + parallax.px * 0.22) % 1 + 1) % 1;
      const sx = sheenP * bw;
      scratchCtx.save();
      scratchCtx.globalCompositeOperation = 'source-atop';
      const shGrad = scratchCtx.createLinearGradient(sx - 44, 0, sx + 44, 0);
      shGrad.addColorStop(0, 'rgba(255,255,255,0)');
      shGrad.addColorStop(0.5, 'rgba(250, 246, 255, 0.84)');
      shGrad.addColorStop(1, 'rgba(255,255,255,0)');
      scratchCtx.fillStyle = shGrad;
      scratchCtx.fillRect(0, 0, bw, bh);
      scratchCtx.restore();

      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy + enterY + horseDip, bw, bh);

      mainCtx.save();
      mainCtx.translate(l2ShiftX * 0.85, enterY + horseDip - node.size * 0.66 + l2ShiftY * 0.85);
      mainCtx.rotate(Math.PI * 0.25);
      mainCtx.fillStyle = node.accentCrimson ? crimson : brass;
      mainCtx.fillRect(-2.1, -2.1, 4.2, 4.2);
      mainCtx.restore();
    }

    /* RECIPE 7: SILK_CURTAIN (Center-out velvet curtain reveal + glowing vertical seam) */
    else if (recipe === 'SILK_CURTAIN') {
      const curtainOpen = easeOutExpo(clamp01(pIn * 1.15)) * (1 - easeInExpo(pOut) * 0.92);
      const openHalfW = (node.measuredW * 0.56 + 24) * curtainOpen;
      const curtainFull = pIn >= 0.96 && pOut <= 0.01;

      // L0: Faint porcelain outline whisper behind curtain
      mainCtx.save();
      mainCtx.font = node.font;
      mainCtx.textAlign = 'center';
      mainCtx.textBaseline = 'middle';
      mainCtx.lineWidth = 0.9;
      mainCtx.strokeStyle = pal.strokeSoft(0.28);
      mainCtx.strokeText(node.text, l0ShiftX * 0.8, l0ShiftY * 0.8 + 2);
      mainCtx.restore();

      clearScratch();
      scratchCtx.save();
      if (!curtainFull) {
        scratchCtx.beginPath();
        scratchCtx.rect(cx - openHalfW, 0, openHalfW * 2, bh);
        scratchCtx.clip();
      }
      scratchCtx.shadowColor = 'rgba(10, 6, 20, 0.82)';
      scratchCtx.shadowBlur = 12;
      fillMicroText(scratchCtx, cx, cy, ivory, false, true);
      scratchCtx.restore();

      // Luminous vertical silk threads at both curtain edges during IN / OUT
      if (curtainOpen > 0.04 && curtainOpen < 0.96) {
        scratchCtx.save();
        const seamAlpha = Math.sin(curtainOpen * Math.PI) * 0.85;
        scratchCtx.strokeStyle = node.accentCrimson
          ? `rgba(246, 178, 204, ${seamAlpha.toFixed(3)})`
          : `rgba(232, 206, 255, ${seamAlpha.toFixed(3)})`;
        scratchCtx.lineWidth = 1.4;
        scratchCtx.beginPath();
        scratchCtx.moveTo(cx - openHalfW, cy - node.size * 0.72);
        scratchCtx.lineTo(cx - openHalfW, cy + node.size * 0.72);
        scratchCtx.moveTo(cx + openHalfW, cy - node.size * 0.72);
        scratchCtx.lineTo(cx + openHalfW, cy + node.size * 0.72);
        scratchCtx.stroke();
        scratchCtx.restore();
      }

      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);
    }

    /* RECIPE 8: ASTRAL_BLOOM (Luminous porcelain bloom + drifting stardust motes) */
    else {
      // L0: Soft radial porcelain halo bloom scaled cleanly to elliptical aspect so glow never clips
      const haloR = Math.max(node.measuredW * 0.56, node.size * 1.4);
      const haloRatioY = Math.min(1, (node.size * 1.25) / haloR);
      mainCtx.save();
      mainCtx.scale(1, haloRatioY);
      const hGrad = mainCtx.createRadialGradient(
        l0ShiftX * 0.5,
        (l0ShiftY * 0.5) / Math.max(0.25, haloRatioY),
        4,
        0,
        0,
        haloR,
      );
      hGrad.addColorStop(0, pal.glowRgba(0.24 * (0.6 + env.auraIntensity * 0.4)));
      hGrad.addColorStop(0.55, pal.glowRgba(0.08 * (0.6 + env.auraIntensity * 0.4)));
      hGrad.addColorStop(1, 'rgba(212, 166, 244, 0)');
      mainCtx.fillStyle = hGrad;
      mainCtx.beginPath();
      mainCtx.arc(0, 0, haloR, 0, Math.PI * 2);
      mainCtx.fill();
      mainCtx.restore();

      clearScratch();
      scratchCtx.shadowColor = pal.glowRgba(0.45);
      scratchCtx.shadowBlur = 14;
      fillMicroText(scratchCtx, cx, cy, ivory);
      mainCtx.drawImage(scratchCanvas, 0, 0, bw * sDpr, bh * sDpr, -cx, -cy, bw, bh);

      // 2 tiny orbiting starlight specks gliding serenely during HOLD
      for (let k = 0; k < 2; k++) {
        const ang = holdT * (k === 0 ? 1.1 : -0.85) + node.phase + k * Math.PI;
        const mx = Math.cos(ang) * (node.measuredW * 0.46 + 10);
        const my = Math.sin(ang) * (node.size * 0.68);
        mainCtx.save();
        mainCtx.fillStyle = k === 0 ? pal.roseGold : pal.lilac;
        mainCtx.globalAlpha = alpha * (0.45 + 0.45 * Math.sin(holdT * 2.6 + k));
        mainCtx.beginPath();
        mainCtx.arc(mx, my, 1.8, 0, Math.PI * 2);
        mainCtx.fill();
        mainCtx.restore();
      }
    }

    // Special-Word Signature Animations (self / "tôi", carousel, emotion, plea — zero shake)
    const spKind = node.specialKind || 'none';
    if (spKind !== 'none' && env.specialBloom > 0.03) {
      const halfW = node.measuredW * 0.52;
      const halfH = node.size * 0.62;
      const sb = env.specialBloom;

      if (spKind === 'self') {
        // Radiant porcelain-rose halo crest + twinkling 4-point star beside first glyph
        mainCtx.save();
        const ringR = (halfW * 0.72 + node.size * 0.48) * (0.94 + sb * 0.14);
        mainCtx.strokeStyle = `rgba(248, 214, 240, ${(0.34 * sb).toFixed(3)})`;
        mainCtx.lineWidth = 0.9;
        mainCtx.beginPath();
        mainCtx.ellipse(0, 0, ringR, halfH * (1.28 + sb * 0.14), 0, 0, Math.PI * 2);
        mainCtx.stroke();

        // 4-point porcelain starlight crest at top-left shoulder of the word
        const sx = -halfW - 10;
        const sy = -halfH * 0.62 + Math.sin(holdT * 2.2) * 2.5;
        const st = (5.5 + sb * 3.2) * env.underlineProgress;
        mainCtx.translate(sx, sy);
        mainCtx.rotate(holdT * 0.45);
        mainCtx.fillStyle = `rgba(255, 244, 255, ${(0.88 * sb).toFixed(3)})`;
        mainCtx.beginPath();
        mainCtx.moveTo(0, -st);
        mainCtx.quadraticCurveTo(0, 0, st, 0);
        mainCtx.quadraticCurveTo(0, 0, 0, st);
        mainCtx.quadraticCurveTo(0, 0, -st, 0);
        mainCtx.quadraticCurveTo(0, 0, 0, -st);
        mainCtx.closePath();
        mainCtx.fill();
        mainCtx.restore();
      } else if (spKind === 'carousel') {
        // Tilted elliptical orbital ribbon sweeping smoothly around carousel / spin clauses
        mainCtx.save();
        mainCtx.rotate(-0.14 + Math.sin(holdT * 0.9) * 0.05);
        mainCtx.strokeStyle = `rgba(212, 166, 244, ${(0.44 * sb).toFixed(3)})`;
        mainCtx.lineWidth = 0.95;
        mainCtx.setLineDash([5, 6]);
        mainCtx.beginPath();
        mainCtx.ellipse(0, 0, halfW + 18, halfH * 1.18, 0, env.specialOrbitAngle, env.specialOrbitAngle + Math.PI * 1.35);
        mainCtx.stroke();
        const orbX = Math.cos(env.specialOrbitAngle + Math.PI * 1.35) * (halfW + 18);
        const orbY = Math.sin(env.specialOrbitAngle + Math.PI * 1.35) * (halfH * 1.18);
        mainCtx.setLineDash([]);
        mainCtx.fillStyle = `rgba(250, 242, 255, ${(0.85 * sb).toFixed(3)})`;
        mainCtx.beginPath();
        mainCtx.arc(orbX, orbY, 2.3, 0, Math.PI * 2);
        mainCtx.fill();
        mainCtx.restore();
      } else if (spKind === 'emotion') {
        // 3 gentle rising rose-lilac motes lifting off emotional keywords
        mainCtx.save();
        for (let m = 0; m < 3; m++) {
          const frac = ((holdT * 0.45 + m * 0.33 + node.phase * 0.1) % 1 + 1) % 1;
          const mx = (m - 1) * (halfW * 0.62) + Math.sin(holdT * 1.5 + m * 2.1) * 6;
          const my = halfH * 0.5 - frac * (halfH * 2.4);
          const mAlpha = Math.sin(frac * Math.PI) * 0.78 * sb;
          mainCtx.fillStyle = m === 1
            ? `rgba(246, 178, 204, ${mAlpha.toFixed(3)})`
            : `rgba(232, 206, 255, ${mAlpha.toFixed(3)})`;
          mainCtx.beginPath();
          mainCtx.arc(mx, my, 1.9 + (m % 2) * 0.6, 0, Math.PI * 2);
          mainCtx.fill();
        }
        mainCtx.restore();
      } else if (spKind === 'plea') {
        // Expanding double rose-hairline echo framing urgent plea words
        const pulse = (holdT * 0.52) % 1;
        const pad = 8 + pulse * 16;
        const pAlpha = (1 - pulse) * 0.42 * sb;
        mainCtx.save();
        mainCtx.strokeStyle = `rgba(229, 138, 184, ${pAlpha.toFixed(3)})`;
        mainCtx.lineWidth = 0.85;
        mainCtx.beginPath();
        mainCtx.moveTo(-halfW - pad, -halfH * 0.4);
        mainCtx.lineTo(-halfW - pad, halfH * 0.4);
        mainCtx.moveTo(halfW + pad, -halfH * 0.4);
        mainCtx.lineTo(halfW + pad, halfH * 0.4);
        mainCtx.stroke();
        mainCtx.restore();
      }
    }

    // Upgraded Clause-Level DECO (IN draw -> HOLD luminous vocal playhead -> OUT clean retract)
    if ((isPrimary || spKind !== 'none') && node.weight >= 2 && (env.underlineProgress > 0.02 || env.bracketReveal > 0.02)) {
      const halfW = node.measuredW * 0.52;
      const halfH = node.size * 0.62;

      // 1) JIZURA Editorial Vocal-Playhead Rule (━━━◆─── tracking sung position)
      if (env.underlineProgress > 0.02) {
        const lineY = halfH + 8;
        const rule = computeJizuraRulePlayhead(env.underlineProgress, env.vocalSweep, halfW);
        mainCtx.save();
        // Base subtle track hairline
        mainCtx.strokeStyle = pal.strokeSoft(0.28 * env.underlineProgress);
        mainCtx.lineWidth = 0.85;
        mainCtx.beginPath();
        mainCtx.moveTo(rule.lineLeft, lineY);
        mainCtx.lineTo(rule.lineRight, lineY);
        mainCtx.stroke();

        // Active vocal-progress illuminated rule
        mainCtx.strokeStyle = pal.strokeAccent(0.72 * env.underlineProgress);
        mainCtx.lineWidth = 1.25;
        mainCtx.beginPath();
        mainCtx.moveTo(rule.lineLeft, lineY);
        mainCtx.lineTo(rule.activeRight, lineY);
        mainCtx.stroke();

        // End-cap micro ticks
        mainCtx.fillStyle = pal.strokeAccent(0.55 * env.underlineProgress);
        mainCtx.fillRect(rule.lineLeft - 0.5, lineY - 2.5, 1, 5);
        mainCtx.fillRect(rule.lineRight - 0.5, lineY - 2.5, 1, 5);

        // Sliding glowing diamond playhead
        const dSize = 3.8 * env.underlineProgress;
        mainCtx.translate(rule.playheadX, lineY);
        mainCtx.rotate(Math.PI * 0.25);
        mainCtx.fillStyle = '#faf6ff';
        mainCtx.fillRect(-dSize * 0.5, -dSize * 0.5, dSize, dSize);
        mainCtx.restore();
      }

      // 2) Delicate architectural corner crop brackets on high-impact clauses
      if (node.weight >= 3 && env.bracketReveal > 0.04) {
        const br = env.bracketReveal;
        const bx = halfW + 12 + (1 - br) * 8;
        const by = halfH + 6 + (1 - br) * 5;
        const arm = Math.min(13, node.size * 0.28) * br;
        mainCtx.save();
        mainCtx.strokeStyle = pal.strokeAccent(0.46 * br);
        mainCtx.lineWidth = 0.95;
        mainCtx.beginPath();
        // Top-left bracket
        mainCtx.moveTo(-bx, -by + arm);
        mainCtx.lineTo(-bx, -by);
        mainCtx.lineTo(-bx + arm, -by);
        // Bottom-right bracket
        mainCtx.moveTo(bx, by - arm);
        mainCtx.lineTo(bx, by);
        mainCtx.lineTo(bx - arm, by);
        mainCtx.stroke();
        mainCtx.restore();
      }
    }

    mainCtx.restore();
  }

  /**
   * Draws the deep 3D sandwich under-echo on #jizura-back-canvas (z-index: 5, BEHIND the bio card)
   * so tilting or moving the mouse reveals genuine volumetric separation across 3 planes
   * for BOTH Chapter 0 (Thai) and Episode 1 (English Huntress).
   */
  function drawBackEchoClause(
    bCtx: CanvasRenderingContext2D,
    node: LyricClauseNode,
    nowSec: number,
    act: number,
    bass: number,
  ) {
    const isPrimary = node.isPrimary !== undefined ? Boolean(node.isPrimary) : Boolean(node.isThai);
    if (!isPrimary) return;
    const safeAct = clamp(Math.round(act), 1, 5) as 1 | 2 | 3 | 4 | 5;
    const env = computeLyricPhaseEnvelope({
      nowSec,
      start: node.start,
      inDur: node.inDur * 1.18,
      outStart: node.outStart,
      outDur: node.outDur * 1.15,
      dur: node.dur,
      phase: node.phase,
      act: safeAct,
      weight: node.weight,
      isThai: isPrimary,
      bass,
      exitAngle: node.exitAngle,
      baseAlpha: node.baseAlpha,
    });
    if (!env.active) return;

    const alpha = env.alpha * (node.weight === 3 ? 0.30 : 0.18);
    if (alpha <= 0.01) return;

    const pal = getLyricPalette(safeAct, node.accentCrimson);
    const echoScale = (1.22 + (node.weight === 3 ? 0.12 : 0.04) + (1 - env.inProgress) * 0.10 + bass * 0.03) * env.scaleX;

    bCtx.save();
    bCtx.translate(node.x + env.offsetX * 0.55, node.y + env.offsetY * 0.85);
    bCtx.rotate((node.rot + env.rotOffset) * 0.85);
    bCtx.scale(echoScale, echoScale);
    bCtx.globalAlpha = alpha;
    bCtx.font = node.font;
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.lineWidth = node.weight === 3 ? 1.35 : 0.95;
    bCtx.strokeStyle = pal.strokeAccent(node.accentCrimson || act >= 4 ? 0.72 : 0.56);
    bCtx.strokeText(node.text, 0, 0);
    bCtx.restore();
  }

  return { drawThreeLayerClause, drawBackEchoClause };
}
