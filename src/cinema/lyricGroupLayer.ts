import { computeLyricCardSafePoint } from './director';
import {
  classifySpecialLyricWord,
  computeDecoPhaseState,
  pickChoreographyStyle,
} from './lyricChoreography';
import {
  computeWingSafeClauseLayout,
  computeWingSafeFontSize,
} from './lyricSyncHealth';
import type { LyricClauseNode } from './lyricCanvasRenderer';
import {
  clamp,
  clamp01,
  easeInExpo,
  easeOutExpo,
  mulberry32,
  type CompiledClause,
  type CompiledCut,
} from './trackCatalog';

export interface LyricGroupLayerDeps {
  measureCtx: CanvasRenderingContext2D;
  hasCinemaSubtitle: () => boolean;
  getParallax: () => { px: number; py: number };
  getBass: () => number;
  isDecoFiligreeEnabled: () => boolean;
  drawThreeLayerClause: (
    mainCtx: CanvasRenderingContext2D,
    node: LyricClauseNode,
    nowSec: number,
    act: number,
    bass: number,
  ) => void;
  drawBackEchoClause: (
    bCtx: CanvasRenderingContext2D,
    node: LyricClauseNode,
    nowSec: number,
    act: number,
    bass: number,
  ) => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DecoDescriptor = Record<string, any> & { type: string; crimson?: boolean };

export function createLyricGroupLayerClass(deps: LyricGroupLayerDeps) {
  return class GroupLayer {
    cut: CompiledCut;
    startTime: number;
    outStart: number;
    outDur: number;
    endTime: number;
    layout: string;
    recipe: string;
    zDepth: number;
    decoZDepth: number;
    wx: number;
    wy: number;
    rot: number;
    camTarget: { x: number; y: number; zoom: number; rot: number; punch: number };
    nodes: LyricClauseNode[];
    decos: DecoDescriptor[];
    maxNodeEnd: number;

    constructor(cut: CompiledCut, seed: number, vw: number, vh: number) {
      const rng = mulberry32(seed + (cut.idx + 1) * 7919);
      this.cut = cut;
      this.startTime = cut.t;

      // Natural phrase hold: keep clauses gracefully visible past vocal finish
      const naturalHold = cut.abrupt ? 0.08 : (cut.skip ? 0.68 : 0.52);
      this.outStart = Math.max(cut.end - 0.14, cut.nextT - 0.22);
      this.outDur = cut.abrupt ? 0.08 : (cut.skip ? 0.72 : 0.46);
      this.endTime = this.outStart + this.outDur + naturalHold;

      this.layout = this.pickLayout(cut, rng);
      this.recipe = this.pickRecipe(cut, rng);

      // Independent 3D zDepth for text group vs DECO vectors
      this.zDepth = 0.55 + rng() * 1.25;      // 0.55 .. 1.80
      this.decoZDepth = 0.40 + rng() * 0.90;  // 0.40 .. 1.30

      const isEnTrackCut = cut.lang === 'en';
      const spanX = Math.min(vw * (isEnTrackCut ? 0.065 : 0.13), isEnTrackCut ? 64 : 128);
      const spanY = Math.min(vh * (isEnTrackCut ? 0.065 : 0.10), isEnTrackCut ? 52 : 82);
      this.wx = (rng() - 0.5) * spanX * (isEnTrackCut ? 1.0 : 1.5);
      this.wy = (rng() - 0.5) * spanY * (isEnTrackCut ? 0.95 : 1.3);
      this.rot = (rng() - 0.5) * (isEnTrackCut ? 0.025 : (cut.act >= 4 ? 0.10 : 0.045));

      this.camTarget = {
        x: this.wx * 0.34,
        y: this.wy * 0.30,
        zoom: cut.act === 4 ? 1.09
          : (cut.skip ? 1.08 + (rng() - 0.5) * 0.06
          : (cut.clauses.some(c => c.weight === 3) ? 1.06 : 1.0 + (rng() - 0.5) * 0.05)),
        rot: -this.rot * 0.48,
        punch: (cut.act >= 4 || cut.clauses.some(c => c.weight === 3)) ? 0.85 : 0.24,
      };

      const minDim = Math.min(vw, vh);
      const baseThai = Math.round(clamp(minDim * 0.056, 20, 42));
      const baseEn = Math.round(clamp(minDim * 0.025, 13, 21));
      const accentCrimson = cut.act >= 4 || (cut.act === 3 && cut.clauses.some(c => c.weight === 3));

      this.nodes = [];
      this.decos = [];

      this.choreographClauses(cut, rng, vw, vh, baseThai, baseEn, accentCrimson);
      this.maxNodeEnd = this.nodes.reduce(
        (maxT, n) => Math.max(maxT, n.outStart + n.outDur),
        this.outStart + this.outDur,
      );
    }

    pickLayout(cut: CompiledCut, rng: () => number): string {
      if (cut.skip) return 'VINYL_SKIP_STAMP';
      if (cut.idx === 0 || cut.idx === 1) return 'INVITATION_SPREAD';
      if (cut.act === 4) {
        const pool4 = [
          'FRACTURE_QUADRANTS',
          'VERTICAL_EDITORIAL',
          'CORNER_ANCHOR_SPLIT',
          'KINETIC_GATEFOLD',
          'MAGAZINE_GRID',
          'STAGGER_CASCADE',
          'TWIN_PILLAR_WINGS',
          'CROSS_AXIS_EDITORIAL',
          'DIAGONAL_RIBBON',
        ];
        return pool4[Math.floor(rng() * pool4.length)];
      }
      if (cut.act === 3) {
        const pool3 = [
          'CLOCKWORK_DIAL',
          'CAROUSEL_ORBIT',
          'KINETIC_GATEFOLD',
          'VERTICAL_EDITORIAL',
          'STAGGER_CASCADE',
          'CORNER_ANCHOR_SPLIT',
          'CRESCENT_CASCADE',
          'DIAGONAL_RIBBON',
          'FLOATING_MANIFESTO',
          'CROSS_AXIS_EDITORIAL',
          'TWIN_PILLAR_WINGS',
        ];
        return pool3[Math.floor(rng() * pool3.length)];
      }
      const pool = [
        'MAGAZINE_GRID',
        'KINETIC_GATEFOLD',
        'CLOCKWORK_DIAL',
        'STAGGER_CASCADE',
        'CORNER_ANCHOR_SPLIT',
        'FLOATING_MANIFESTO',
        'VERTICAL_EDITORIAL',
        'CLAUSE_CALL_RESPONSE',
        'CADENCE_STAIRS',
        'CAROUSEL_ORBIT',
        'CROSS_AXIS_EDITORIAL',
        'TWIN_PILLAR_WINGS',
        'CRESCENT_CASCADE',
        'DIAGONAL_RIBBON',
      ];
      return pool[Math.floor(rng() * pool.length)];
    }

    pickRecipe(cut: CompiledCut, rng: () => number): string {
      if (cut.skip || cut.act === 4) {
        const pool4 = ['TAPE_STAMP', 'RIBBON_WIPE', 'SLIT_SHEAR', 'MASK_SLIDE', 'VENETIAN_SLICE'];
        return pool4[Math.floor(rng() * pool4.length)];
      }
      if (cut.act === 3) {
        const pool3 = ['RIBBON_WIPE', 'MASK_SLIDE', 'ASTRAL_BLOOM', 'SILK_CURTAIN', 'CAROUSEL_REVOLVE', 'ECHO_CASCADE'];
        return pool3[Math.floor(rng() * pool3.length)];
      }
      if (cut.act === 2) {
        const pool2 = ['RIBBON_WIPE', 'MASK_SLIDE', 'TAPE_STAMP', 'CAROUSEL_REVOLVE', 'SILK_CURTAIN', 'INVERT_WIPE', 'ECHO_CASCADE'];
        return pool2[Math.floor(rng() * pool2.length)];
      }
      const pool1 = ['RIBBON_WIPE', 'MASK_SLIDE', 'TAPE_STAMP', 'INVERT_WIPE', 'SILK_CURTAIN', 'ASTRAL_BLOOM', 'ECHO_CASCADE'];
      return pool1[Math.floor(rng() * pool1.length)];
    }

    weightToScale(weight: number, rng: () => number): number {
      if (weight === 1) return 0.78;
      if (weight === 2) return 1.15;
      return 1.55 + rng() * 0.35; // 1.55x .. 1.90x focal impact
    }

    choreographClauses(
      cut: CompiledCut,
      rng: () => number,
      vw: number,
      vh: number,
      baseThai: number,
      baseEn: number,
      accentCrimson: boolean,
    ) {
      const cls = cut.clauses;
      const count = cls.length;
      const safeX = Math.min(vw * 0.36, 315);
      const safeY = Math.min(vh * 0.30, 215);
      const anchors: Array<{ x: number; y: number; size: number; w: number; h: number }> = [];
      const ctx = deps.measureCtx;

      // Strict card-safe bounding wings so desktop Thai clauses frame the 3D Bio Card cleanly
      const nudgeOutsideCard = (rawX: number, rawY: number, allowOverlap: boolean): [number, number] => {
        const pt = computeLyricCardSafePoint({
          rawX,
          rawY,
          viewportWidth: vw,
          viewportHeight: vh,
          allowOverlap,
          preferSide: rng() > 0.5 ? 1 : -1,
        });
        return [pt.x, pt.y];
      };

      const measureBox = (text: string, font: string, size: number, rot = 0) => {
        ctx.save();
        ctx.font = font;
        const rawW = Math.max(28, ctx.measureText(text).width);
        ctx.restore();
        const rawH = size * 1.46;
        const cA = Math.abs(Math.cos(rot));
        const sA = Math.abs(Math.sin(rot));
        return {
          w: rawW * cA + rawH * sA,
          h: rawW * sA + rawH * cA,
          rawW,
        };
      };

      const calcOverlapArea = (
        ax: number, ay: number, aw: number, ah: number,
        bx: number, by: number, bw: number, bh: number,
        pad = 14,
      ): number => {
        const ox = Math.min(ax + aw * 0.5 + pad, bx + bw * 0.5) - Math.max(ax - aw * 0.5 - pad, bx - bw * 0.5);
        const oy = Math.min(ay + ah * 0.5 + pad, by + bh * 0.5) - Math.max(ay - ah * 0.5 - pad, by - bh * 0.5);
        return (ox > 0 && oy > 0) ? ox * oy : 0;
      };

      const resolveNoOverlap = (
        candX: number, candY: number, boxW: number, boxH: number,
        minY: number, maxY: number, pad = 14,
      ): [number, number] => {
        const totalOverlap = (tx: number, ty: number) => {
          let sum = 0;
          for (let k = 0; k < anchors.length; k++) {
            const a = anchors[k];
            sum += calcOverlapArea(tx, ty, boxW, boxH, a.x, a.y, a.w, a.h, pad);
          }
          return sum;
        };
        if (totalOverlap(candX, candY) === 0) return [candX, candY];

        // Build systematic vertical & horizontal escape candidates
        const candidates: Array<[number, number]> = [];
        const stepY = Math.max(32, boxH * 0.95 + pad);
        for (let m = 1; m <= 5; m++) {
          candidates.push([candX, clamp(candY + stepY * m, minY, maxY)]);
          candidates.push([candX, clamp(candY - stepY * m, minY, maxY)]);
        }
        // Also try clean top/bottom centered editorial bands
        candidates.push([0, maxY]);
        candidates.push([0, minY]);
        candidates.push([-candX * 0.75, clamp(candY, minY, maxY)]);
        candidates.push([0, clamp(candY + stepY * 1.5, minY, maxY)]);
        candidates.push([0, clamp(candY - stepY * 1.5, minY, maxY)]);

        let bestX = candX;
        let bestY = candY;
        let bestScore = totalOverlap(candX, candY);

        for (let i = 0; i < candidates.length; i++) {
          const [tx, ty] = candidates[i];
          const score = totalOverlap(tx, ty);
          if (score === 0) return [tx, ty];
          if (score < bestScore) {
            bestScore = score;
            bestX = tx;
            bestY = ty;
          }
        }
        return [bestX, bestY];
      };

      const pushClauseNode = (
        cl: CompiledClause,
        x: number,
        y: number,
        rot: number,
        scaleMult: number,
        recipeOverride?: string,
        alphaMult = 1,
      ) => {
        const isEnClause = cut.lang === 'en';
        const enLenFit = isEnClause && cl.text.length > 22
          ? clamp(24 / cl.text.length, 0.68, 1.0)
          : 1.0;
        const rawSize = isEnClause
          ? baseThai * scaleMult * 0.80 * enLenFit
          : baseThai * scaleMult;
        let size = Math.round(clamp(rawSize, 16, Math.min(vw * 0.14, isEnClause ? 50 : 72)));
        let font = isEnClause
          ? `italic 600 ${size}px "Cormorant Garamond", Georgia, serif`
          : `700 ${size}px "Noto Serif Thai", serif`;
        let box = measureBox(cl.text, font, size, rot);
        const cardHiddenNow = document.body.dataset.cardHidden === '1';

        // Auto-fit wide clauses cleanly inside the left/right open wings when Bio Card is visible
        const fittedSize = computeWingSafeFontSize({
          fontSize: size,
          measuredWidth: box.w,
          viewportWidth: vw,
          groupOffsetX: this.wx,
          cardHidden: cardHiddenNow,
          allowOverlap: Boolean(cut.abrupt),
          minSize: 15,
        });
        if (fittedSize !== size) {
          size = fittedSize;
          font = isEnClause
            ? `italic 600 ${size}px "Cormorant Garamond", Georgia, serif`
            : `700 ${size}px "Noto Serif Thai", serif`;
          box = measureBox(cl.text, font, size, rot);
        }

        // Alternate clauses symmetrically across left & right wings around the Bio Card
        const baseParity: -1 | 1 = cut.idx % 2 === 0 ? -1 : 1;
        const preferSide: -1 | 1 = cl.idx % 2 === 0 ? baseParity : (baseParity === 1 ? -1 : 1);
        const [sx, sy] = nudgeOutsideCard(x, y, Boolean(cut.abrupt) || cardHiddenNow);

        const safePt = computeWingSafeClauseLayout({
          x: sx,
          y: sy,
          boxWidth: box.w,
          boxHeight: box.h,
          viewportWidth: vw,
          viewportHeight: vh,
          groupOffsetX: this.wx,
          cardHidden: cardHiddenNow,
          allowOverlap: Boolean(cut.abrupt),
          preferSide: x === 0 ? preferSide : (x > 0 ? 1 : -1),
        });
        const minY = -vh * 0.34 + Math.max(0, -this.wy) * 0.35;
        const maxY = vh * 0.25 - Math.max(0, this.wy) * 0.35;
        const [cx, cy] = resolveNoOverlap(
          safePt.x,
          safePt.y,
          box.w,
          box.h,
          minY,
          maxY,
          10,
        );

        // Overlap gracefully: each clause stays alive past its vocal finish until group out
        const nodeOutStart = Math.max(cl.absEnd + (cut.abrupt ? 0.02 : 0.18), this.outStart - (count - 1 - cl.idx) * 0.05);
        const specialKind = classifySpecialLyricWord(cl.text);
        const safeAct = clamp(Math.round(cut.act), 1, 5) as 1 | 2 | 3 | 4 | 5;
        const styleTrio = pickChoreographyStyle({
          act: safeAct,
          specialKind,
          seedIdx: cut.idx * 7 + cl.idx * 3,
        });

        anchors.push({ x: cx, y: cy, size, w: box.w, h: box.h });
        this.nodes.push({
          text: cl.text,
          micro: cl.micro,
          microOffsets: null,
          isThai: !isEnClause,
          isPrimary: true,
          weight: cl.weight,
          font,
          size,
          x: cx,
          y: cy,
          rot,
          start: cl.absStart,
          dur: cl.relDur,
          inDur: clamp(cl.relDur * 0.36, 0.20, 0.44),
          outStart: nodeOutStart,
          outDur: this.outDur,
          recipe: recipeOverride || this.recipe,
          inStyle: styleTrio.inStyle,
          holdStyle: styleTrio.holdStyle,
          outStyle: styleTrio.outStyle,
          specialKind,
          accentCrimson: accentCrimson || cl.weight === 3 || specialKind === 'plea',
          abrupt: cut.abrupt,
          baseAlpha: alphaMult,
          phase: rng() * Math.PI * 2,
          exitAngle: rng() * Math.PI * 2,
          measuredW: box.rawW,
        });
      };

      const pushEnglishNote = (x: number, y: number, rot = 0) => {
        // English translations render exclusively in the dedicated Cinema Subtitle Safe-Zone bar
        if (!cut.en || deps.hasCinemaSubtitle()) return;
        const size = baseEn;
        const font = `italic 600 ${size}px "Cormorant Garamond", Georgia, serif`;
        const box = measureBox(cut.en, font, size, rot);
        const minY = -vh * 0.38;
        const maxY = vh * 0.35;
        const maxAbsX = Math.max(18, vw * 0.44 - box.w * 0.5);
        const startX = clamp(x, -maxAbsX, maxAbsX);
        const startY = clamp(y, minY, maxY);

        // Guaranteed AABB separation so English subtitles never overlap Thai clauses
        const [ex, ey] = resolveNoOverlap(startX, startY, box.w, box.h, minY, maxY, 16);

        anchors.push({ x: ex, y: ey, size, w: box.w, h: box.h });
        this.nodes.push({
          text: cut.en,
          micro: null,
          microOffsets: null,
          isThai: false,
          isPrimary: false,
          weight: 1,
          font,
          size,
          x: clamp(ex, -maxAbsX, maxAbsX),
          y: ey,
          rot,
          start: cut.t + 0.14,
          dur: Math.max(1.0, cut.end - cut.t),
          inDur: 0.36,
          outStart: this.outStart,
          outDur: this.outDur,
          recipe: 'INVERT_WIPE',
          accentCrimson: false,
          abrupt: cut.abrupt,
          baseAlpha: 0.88,
          phase: rng() * Math.PI * 2,
          exitAngle: Math.PI * 0.5,
          measuredW: box.rawW,
        });
      };

      /* 0. INVITATION_SPREAD (Balanced full-frame widescreen opener for Cut 1 & Cut 2) */
      if (this.layout === 'INVITATION_SPREAD') {
        const wingX = Math.min(vw * 0.345, 355);
        const wingY = Math.min(vh * 0.25, 190);
        const isSecondCut = cut.idx === 1;

        const primarySlots = isSecondCut
          ? [
              { x:  wingX * 0.94, y: -wingY * 0.80, rot:  0.022, scale: 1.12 },
              { x: -wingX * 0.94, y:  wingY * 0.56, rot: -0.020, scale: 1.28 },
            ]
          : [
              { x: -wingX * 0.95, y: -wingY * 0.84, rot: -0.024, scale: 1.02 },
              { x:  wingX * 0.96, y: -wingY * 0.12, rot:  0.022, scale: 1.32 },
              { x: -wingX * 0.90, y:  wingY * 0.68, rot:  0.018, scale: 1.06 },
            ];

        cls.forEach((cl, i) => {
          const sl = primarySlots[i % primarySlots.length];
          pushClauseNode(cl, sl.x, sl.y, sl.rot, sl.scale, i === 1 ? 'CAROUSEL_REVOLVE' : 'INVERT_WIPE', 1.0);
        });

        // Subtle balanced opposite-wing echo glyphs so all 4 quadrants feel intentionally composed
        if (isSecondCut && cls.length >= 2) {
          pushClauseNode(
            { ...cls[0], idx: 2, absStart: cls[0].absStart + 0.18 },
            -wingX * 0.88, -wingY * 0.72, -0.016, 0.76, 'ECHO_CASCADE', 0.42,
          );
          pushClauseNode(
            { ...cls[1], idx: 3, absStart: cls[1].absStart + 0.16 },
             wingX * 0.88,  wingY * 0.66,  0.018, 0.80, 'ECHO_CASCADE', 0.44,
          );
        } else if (!isSecondCut && cls.length >= 2) {
          pushClauseNode(
            { ...cls[1], idx: 3, absStart: cls[1].absStart + 0.20 },
             wingX * 0.88,  wingY * 0.72, -0.018, 0.82, 'ECHO_CASCADE', 0.42,
          );
        }

        const arcR = Math.min(vw * 0.30, vh * 0.44, 315);
        this.decos.push(
          {
            type: 'ARC',
            x: 0, y: 0,
            r: arcR,
            startAng: -Math.PI * 0.86,
            sweep: Math.PI * 0.44,
            spinRate: 0.14,
            crimson: false,
          },
          {
            type: 'ARC',
            x: 0, y: 0,
            r: arcR * 1.04,
            startAng: Math.PI * 0.12,
            sweep: Math.PI * 0.44,
            spinRate: -0.14,
            crimson: false,
          },
          {
            type: 'HAIRLINE',
            x: -wingX * 1.08, y: 0,
            ang: Math.PI * 0.5,
            len: Math.min(vh * 0.52, 340),
            crimson: false,
          },
          {
            type: 'HAIRLINE',
            x: wingX * 1.08, y: 0,
            ang: Math.PI * 0.5,
            len: Math.min(vh * 0.52, 340),
            crimson: false,
          },
          {
            type: 'CROSSHAIR',
            x: -wingX * 0.68, y: -wingY * 1.02,
            size: 11,
            spin: 0.55,
            crimson: false,
          },
          {
            type: 'CROSSHAIR',
            x: wingX * 0.68, y: wingY * 0.94,
            size: 11,
            spin: -0.55,
            crimson: false,
          },
        );
        if (anchors.length >= 2) {
          this.decos.push({
            type: 'LEADER',
            x1: anchors[0].x, y1: anchors[0].y + anchors[0].size * 0.42,
            x2: anchors[1].x, y2: anchors[1].y - anchors[1].size * 0.42,
            crimson: false,
          });
        }
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 1. CLAUSE_CALL_RESPONSE */
      else if (this.layout === 'CLAUSE_CALL_RESPONSE') {
        const flip = rng() > 0.5 ? 1 : -1;
        const slots = [
          { x: -safeX * 0.62 * flip, y: -safeY * 0.74, rot: -0.025 * flip },
          { x:  safeX * 0.60 * flip, y:  safeY * 0.72, rot:  0.025 * flip },
          { x:  safeX * 0.56 * flip, y: -safeY * 0.52, rot: -0.018 * flip },
          { x: -safeX * 0.52 * flip, y:  safeY * 0.50, rot:  0.020 * flip },
        ];
        cls.forEach((cl, i) => {
          const sl = slots[i % slots.length];
          pushClauseNode(cl, sl.x, sl.y, sl.rot, this.weightToScale(cl.weight, rng));
        });
        // Connect Call -> Response with animated DECO leader line
        if (anchors.length >= 2) {
          this.decos.push({
            type: 'LEADER',
            x1: anchors[0].x, y1: anchors[0].y + anchors[0].size * 0.45,
            x2: anchors[1].x, y2: anchors[1].y - anchors[1].size * 0.45,
            crimson: accentCrimson,
          });
        }
        const enAnchor = anchors[anchors.length - 1] || { x: 0, y: safeY * 0.6, size: baseEn };
        pushEnglishNote(enAnchor.x * 0.72, enAnchor.y + enAnchor.size * 0.72);
      }

      /* 2. CADENCE_STAIRS */
      else if (this.layout === 'CADENCE_STAIRS') {
        const dir = rng() > 0.5 ? 1 : -1;
        const descend = rng() > 0.5 ? 1 : -1;
        cls.forEach((cl, i) => {
          const frac = count > 1 ? (i / (count - 1)) - 0.5 : 0;
          const isSmallConnector = cl.weight === 1 && count >= 2;
          const stepX = frac * safeX * 1.18 * dir + (isSmallConnector ? -dir * 26 : 0);
          const stepY = frac * safeY * 1.38 * descend + (isSmallConnector ? -24 : 0);
          pushClauseNode(cl, stepX, stepY, dir * descend * 0.032, this.weightToScale(cl.weight, rng));
        });
        if (anchors.length >= 2) {
          this.decos.push({
            type: 'LEADER',
            x1: anchors[0].x, y1: anchors[0].y,
            x2: anchors[anchors.length - 1].x, y2: anchors[anchors.length - 1].y,
            crimson: accentCrimson,
          });
        }
        pushEnglishNote(-dir * safeX * 0.42, -descend * safeY * 0.78);
      }

      /* 3. CAROUSEL_ORBIT */
      else if (this.layout === 'CAROUSEL_ORBIT') {
        const rX = Math.min(vw * 0.34, 290);
        const rY = Math.min(vh * 0.30, 210);
        const startAng = -Math.PI * 0.72 + (rng() - 0.5) * 0.5;
        const arcSpan = Math.min(Math.PI * 1.28, Math.max(0.95, count * 0.68));
        cls.forEach((cl, i) => {
          const frac = count > 1 ? i / (count - 1) : 0.5;
          const ang = startAng + frac * arcSpan;
          const x = Math.cos(ang) * rX;
          const y = Math.sin(ang) * rY;
          const tangentRot = clamp((ang + Math.PI * 0.5) * 0.16, -0.22, 0.22);
          pushClauseNode(cl, x, y, tangentRot, this.weightToScale(cl.weight, rng));
        });
        this.decos.push({
          type: 'ARC',
          x: 0, y: 0,
          r: Math.min(rX, rY) * 0.96,
          startAng,
          sweep: arcSpan * 1.12,
          spinRate: (rng() > 0.5 ? 1 : -1) * 0.34,
          crimson: accentCrimson,
        });
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 4. CROSS_AXIS_EDITORIAL */
      else if (this.layout === 'CROSS_AXIS_EDITORIAL') {
        const flank = rng() > 0.5 ? 1 : -1;
        const vertIdx = cls.reduce((best, cl, idx) => (cl.weight > cls[best].weight ? idx : best), 0);
        const crossX = flank * Math.min(vw * 0.25, 215);
        const crossY = (rng() - 0.5) * safeY * 0.45;

        cls.forEach((cl, i) => {
          if (i === vertIdx) {
            pushClauseNode(cl, crossX, crossY, flank > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, this.weightToScale(cl.weight, rng) * 0.94);
          } else {
            const offsetDir = i < vertIdx ? -1 : 1;
            const hx = -flank * Math.min(vw * 0.14, 125) + offsetDir * 24;
            const hy = crossY + (offsetDir * 68) + (i % 2 === 0 ? -24 : 24);
            pushClauseNode(cl, hx, hy, 0, this.weightToScale(cl.weight, rng));
          }
        });

        // Rotating crosshair pinned right at the vertical/horizontal axis intersection
        this.decos.push({
          type: 'CROSSHAIR',
          x: crossX * 0.58,
          y: crossY,
          size: 13,
          spin: flank * 1.15,
          crimson: true,
        });
        this.decos.push({
          type: 'HAIRLINE',
          x: crossX, y: crossY,
          ang: Math.PI * 0.5,
          len: safeY * 1.75,
          crimson: accentCrimson,
        });
        pushEnglishNote(-flank * safeX * 0.34, crossY + safeY * 0.66);
      }

      /* 5. FRACTURE_QUADRANTS (Act IV Panic Pleading) */
      else if (this.layout === 'FRACTURE_QUADRANTS') {
        const quads = [
          { x: -safeX * 0.72, y: -safeY * 0.76 },
          { x:  safeX * 0.72, y:  safeY * 0.68 },
          { x:  safeX * 0.68, y: -safeY * 0.72 },
          { x: -safeX * 0.68, y:  safeY * 0.72 },
        ];
        const startQ = cut.idx % 4;
        cls.forEach((cl, i) => {
          const q = quads[(startQ + i) % 4];
          const rot = (rng() - 0.5) * 0.08;
          pushClauseNode(cl, q.x, q.y, rot, this.weightToScale(cl.weight, rng), 'CHROMATIC_SHIVER');
        });
        if (anchors.length >= 2) {
          this.decos.push({
            type: 'LEADER',
            x1: anchors[0].x, y1: anchors[0].y,
            x2: anchors[1].x, y2: anchors[1].y,
            crimson: true,
          });
        }
        pushEnglishNote(0, -safeY * 0.94);
      }

      /* 6. TWIN_PILLAR_WINGS (Symmetrical editorial pillars flanking Bio Card) */
      else if (this.layout === 'TWIN_PILLAR_WINGS') {
        const wingX = Math.min(vw * 0.35, 348);
        const wingY = Math.min(vh * 0.24, 185);
        cls.forEach((cl, i) => {
          const side = i % 2 === 0 ? -1 : 1;
          const row = Math.floor(i / 2);
          const py = (row === 0 ? -0.58 : 0.58) * wingY * (side < 0 ? 1 : -1);
          pushClauseNode(cl, side * wingX * 0.94, py, side * 0.018, this.weightToScale(cl.weight, rng), i % 2 === 0 ? 'SILK_CURTAIN' : 'ASTRAL_BLOOM');
        });
        this.decos.push(
          {
            type: 'HAIRLINE',
            x: -wingX * 1.06, y: 0,
            ang: Math.PI * 0.5,
            len: Math.min(vh * 0.58, 360),
            crimson: accentCrimson,
          },
          {
            type: 'HAIRLINE',
            x: wingX * 1.06, y: 0,
            ang: Math.PI * 0.5,
            len: Math.min(vh * 0.58, 360),
            crimson: accentCrimson,
          },
          {
            type: 'COMPASS_ROSE',
            x: 0, y: 0,
            r: Math.min(vw, vh) * 0.22,
            spin: 0.18,
            crimson: accentCrimson,
          },
        );
        if (anchors.length >= 2) {
          this.decos.push({
            type: 'DIAMOND_CHAIN',
            x1: anchors[0].x, y1: anchors[0].y,
            x2: anchors[1].x, y2: anchors[1].y,
            count: 6,
            crimson: accentCrimson,
          });
        }
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 7. CRESCENT_CASCADE (Graceful sweeping crescent arc with harmonic wave ribbon) */
      else if (this.layout === 'CRESCENT_CASCADE') {
        const flip = rng() > 0.5 ? 1 : -1;
        const rX = Math.min(vw * 0.35, 345);
        const rY = Math.min(vh * 0.27, 200);
        cls.forEach((cl, i) => {
          const frac = count > 1 ? i / (count - 1) : 0.5;
          const ang = (-0.75 + frac * 1.5) * Math.PI * 0.52;
          const px = Math.cos(ang) * rX * flip;
          const py = Math.sin(ang) * rY;
          pushClauseNode(cl, px, py, flip * (frac - 0.5) * 0.06, this.weightToScale(cl.weight, rng), 'ASTRAL_BLOOM');
        });
        this.decos.push({
          type: 'WAVE_RIBBON',
          x: 0, y: safeY * 0.52,
          len: Math.min(vw * 0.68, 620),
          amp: 12,
          freq: 2.4,
          crimson: accentCrimson,
        });
        if (anchors.length >= 2) {
          this.decos.push({
            type: 'DIAMOND_CHAIN',
            x1: anchors[0].x, y1: anchors[0].y,
            x2: anchors[anchors.length - 1].x, y2: anchors[anchors.length - 1].y,
            count: 7,
            crimson: accentCrimson,
          });
        }
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 8. DIAGONAL_RIBBON (Sweeping editorial diagonal with parallel silk rails & bloom halo) */
      else if (this.layout === 'DIAGONAL_RIBBON') {
        const dir = rng() > 0.5 ? 1 : -1;
        const wingX = Math.min(vw * 0.34, 335);
        const wingY = Math.min(vh * 0.26, 195);
        cls.forEach((cl, i) => {
          const frac = count > 1 ? (i / (count - 1)) - 0.5 : 0;
          const px = frac * wingX * 1.95 * dir;
          const py = frac * wingY * 1.65;
          pushClauseNode(cl, px, py, dir * 0.032, this.weightToScale(cl.weight, rng), 'SILK_CURTAIN');
        });
        this.decos.push(
          {
            type: 'WAVE_RIBBON',
            x: 0, y: -wingY * 0.72,
            len: Math.min(vw * 0.62, 540),
            amp: 9,
            freq: 2.0,
            crimson: accentCrimson,
          },
          {
            type: 'BLOOM_RING',
            x: anchors[0] ? anchors[0].x : -wingX * 0.7,
            y: anchors[0] ? anchors[0].y : -wingY * 0.4,
            r: 54,
            crimson: accentCrimson,
          },
        );
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 8B. VERTICAL_EDITORIAL (Authentic JIZURA asymmetric spine + staggered mask stack) */
      else if (this.layout === 'VERTICAL_EDITORIAL') {
        const side = rng() > 0.5 ? 1 : -1;
        const wingX = Math.min(vw * 0.35, 342);
        const wingY = Math.min(vh * 0.25, 190);
        const focalIdx = cls.reduce((best, cl, idx) => (cl.weight > cls[best].weight ? idx : best), 0);

        cls.forEach((cl, i) => {
          if (i === focalIdx) {
            pushClauseNode(
              cl,
              side * wingX * 0.94,
              -wingY * 0.22,
              0,
              Math.max(1.25, this.weightToScale(cl.weight, rng)),
              cl.weight >= 3 ? 'TAPE_STAMP' : 'RIBBON_WIPE',
              1.0,
            );
          } else {
            const stackIdx = i < focalIdx ? i : i - 1;
            const stackY = -wingY * 0.72 + stackIdx * (wingY * 0.68);
            pushClauseNode(
              cl,
              -side * wingX * 0.92,
              stackY,
              0,
              this.weightToScale(cl.weight, rng) * 0.96,
              stackIdx % 2 === 0 ? 'MASK_SLIDE' : 'RIBBON_WIPE',
              0.96,
            );
          }
        });

        // Crisp JIZURA vertical editorial spine & cross-tick framing
        this.decos.push(
          {
            type: 'HAIRLINE',
            x: side * wingX * 1.12, y: 0,
            ang: Math.PI * 0.5,
            len: Math.min(vh * 0.58, 360),
            crimson: accentCrimson,
          },
          {
            type: 'HAIRLINE',
            x: -side * wingX * 1.12, y: 0,
            ang: Math.PI * 0.5,
            len: Math.min(vh * 0.44, 280),
            crimson: false,
          },
          {
            type: 'CROSSHAIR',
            x: side * wingX * 1.12,
            y: -wingY * 0.92,
            size: 9,
            spin: side * 0.45,
            crimson: accentCrimson,
          },
        );
        if (anchors.length >= 2) {
          this.decos.push({
            type: 'LEADER',
            x1: anchors[0].x, y1: anchors[0].y,
            x2: anchors[1].x, y2: anchors[1].y,
            crimson: accentCrimson,
          });
        }
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 8C. MAGAZINE_GRID (Editorial JIZURA masthead + stepped pull-quote column + rule ladder) */
      else if (this.layout === 'MAGAZINE_GRID') {
        const side = rng() > 0.5 ? 1 : -1;
        const wingX = Math.min(vw * 0.35, 346);
        const wingY = Math.min(vh * 0.25, 192);
        const focalIdx = cls.reduce((best, cl, idx) => (cl.weight > cls[best].weight ? idx : best), 0);

        cls.forEach((cl, i) => {
          if (i === focalIdx) {
            pushClauseNode(
              cl,
              side * wingX * 0.90,
              -wingY * 0.54,
              0,
              Math.max(1.24, this.weightToScale(cl.weight, rng)),
              'TAPE_STAMP',
              1.0,
            );
          } else {
            const rowIdx = i < focalIdx ? i : i - 1;
            const px = -side * wingX * (0.86 + (rowIdx % 2) * 0.08);
            const py = -wingY * 0.42 + rowIdx * (wingY * 0.64);
            pushClauseNode(
              cl,
              px,
              py,
              0,
              this.weightToScale(cl.weight, rng) * 0.94,
              rowIdx % 2 === 0 ? 'RIBBON_WIPE' : 'MASK_SLIDE',
              0.97,
            );
          }
        });

        this.decos.push(
          {
            type: 'RULE_LADDER',
            x: side * wingX * 0.92,
            y: wingY * 0.34,
            w: Math.min(vw * 0.16, 150),
            rows: 7,
            gap: 11,
            dir: -side,
            crimson: accentCrimson,
          },
          {
            type: 'CROP_FRAME',
            x: Math.min(vw * 0.44, 480),
            y: Math.min(vh * 0.34, 256),
            arm: 16,
            crimson: accentCrimson,
          },
          {
            type: 'COORD_TAG',
            x: -side * wingX * 0.92,
            y: -wingY * 1.05,
            label: `GRID // ${String(cut.idx + 1).padStart(2, '0')} · SEC ${Math.floor(cut.t)}S`,
            crimson: accentCrimson,
          },
        );
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 8D. KINETIC_GATEFOLD (Opposing book-fold wings with chevron stream & diagonal slash rails) */
      else if (this.layout === 'KINETIC_GATEFOLD') {
        const wingX = Math.min(vw * 0.355, 352);
        const wingY = Math.min(vh * 0.24, 186);

        cls.forEach((cl, i) => {
          const side = i % 2 === 0 ? -1 : 1;
          const tier = Math.floor(i / 2);
          const py = (tier === 0 ? -0.46 : 0.56) * wingY;
          pushClauseNode(
            cl,
            side * wingX * 0.94,
            py,
            0,
            this.weightToScale(cl.weight, rng) * (tier === 0 ? 1.06 : 0.96),
            side < 0 ? 'RIBBON_WIPE' : 'MASK_SLIDE',
            1.0,
          );
        });

        this.decos.push(
          {
            type: 'DIAGONAL_SLASH_PAIR',
            x: -wingX * 0.94,
            y: wingY * 0.12,
            len: Math.min(vh * 0.34, 210),
            spread: 24,
            dir: 1,
            crimson: accentCrimson,
          },
          {
            type: 'DIAGONAL_SLASH_PAIR',
            x: wingX * 0.94,
            y: -wingY * 0.12,
            len: Math.min(vh * 0.34, 210),
            spread: 24,
            dir: -1,
            crimson: false,
          },
          {
            type: 'CHEVRON_STREAM',
            x: -wingX * 0.94,
            y: -wingY * 0.98,
            count: 4,
            dir: 1,
            crimson: accentCrimson,
          },
          {
            type: 'CHEVRON_STREAM',
            x: wingX * 0.94,
            y: wingY * 0.96,
            count: 4,
            dir: -1,
            crimson: false,
          },
        );
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 8E. CLOCKWORK_DIAL (Radial JIZURA horology perimeter with graduated degree arc) */
      else if (this.layout === 'CLOCKWORK_DIAL') {
        const rX = Math.min(vw * 0.355, 344);
        const rY = Math.min(vh * 0.28, 206);
        const baseAng = (cut.idx * 0.42) % (Math.PI * 2);

        cls.forEach((cl, i) => {
          const side = i % 2 === 0 ? -1 : 1;
          const angOffset = (Math.floor(i / 2) - 0.35) * 0.72;
          const ang = (side < 0 ? Math.PI : 0) + angOffset;
          const px = Math.cos(ang) * rX;
          const py = Math.sin(ang) * rY;
          pushClauseNode(
            cl,
            px,
            py,
            clamp(Math.sin(ang) * 0.04, -0.04, 0.04),
            this.weightToScale(cl.weight, rng),
            i === 0 ? 'TAPE_STAMP' : 'CAROUSEL_REVOLVE',
            1.0,
          );
        });

        this.decos.push(
          {
            type: 'MEASURE_ARC',
            x: 0,
            y: 0,
            r: Math.min(vw * 0.31, vh * 0.41, 295),
            startAng: baseAng - 0.9,
            sweep: Math.PI * 0.72,
            spinRate: 0.22,
            crimson: accentCrimson,
          },
          {
            type: 'MEASURE_ARC',
            x: 0,
            y: 0,
            r: Math.min(vw * 0.31, vh * 0.41, 295) * 0.92,
            startAng: baseAng + Math.PI - 0.6,
            sweep: Math.PI * 0.55,
            spinRate: -0.18,
            crimson: false,
          },
          {
            type: 'COORD_TAG',
            x: rX * 0.82,
            y: -rY * 1.02,
            label: `DIAL // ${Math.round(((baseAng * 180) / Math.PI) % 360)}° · ACT ${cut.act}`,
            crimson: accentCrimson,
          },
        );
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 8F. STAGGER_CASCADE (Stepped JIZURA editorial waterfall + live audio-reactive equalizer bars) */
      else if (this.layout === 'STAGGER_CASCADE') {
        const dir = rng() > 0.5 ? 1 : -1;
        const wingX = Math.min(vw * 0.35, 342);
        const wingY = Math.min(vh * 0.26, 194);

        cls.forEach((cl, i) => {
          const frac = count > 1 ? i / (count - 1) : 0.5;
          const side = (i % 2 === 0 ? 1 : -1) * dir;
          const px = side * (wingX * (0.86 + frac * 0.12));
          const py = (-0.78 + frac * 1.48) * wingY;
          const rec = i % 3 === 0 ? 'MASK_SLIDE' : (i % 3 === 1 ? 'RIBBON_WIPE' : 'TAPE_STAMP');
          pushClauseNode(cl, px, py, 0, this.weightToScale(cl.weight, rng), rec, 1.0);
        });

        this.decos.push(
          {
            type: 'EQUALIZER_BARS',
            x: -dir * wingX * 0.94,
            y: wingY * 0.84,
            bars: 7,
            maxH: 26,
            crimson: accentCrimson,
          },
          {
            type: 'RULE_LADDER',
            x: dir * wingX * 0.96,
            y: -wingY * 0.72,
            w: Math.min(vw * 0.14, 132),
            rows: 5,
            gap: 9,
            dir: -dir,
            crimson: false,
          },
        );
        if (anchors.length >= 2) {
          this.decos.push({
            type: 'DIAMOND_CHAIN',
            x1: anchors[0].x, y1: anchors[0].y,
            x2: anchors[anchors.length - 1].x, y2: anchors[anchors.length - 1].y,
            count: 5,
            crimson: accentCrimson,
          });
        }
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 8G. CORNER_ANCHOR_SPLIT (High-tension 4-corner editorial frame + viewfinder crop marks) */
      else if (this.layout === 'CORNER_ANCHOR_SPLIT') {
        const wingX = Math.min(vw * 0.355, 354);
        const wingY = Math.min(vh * 0.265, 198);
        const corners = [
          { x: -wingX * 0.92, y: -wingY * 0.80, rec: 'TAPE_STAMP' },
          { x:  wingX * 0.92, y:  wingY * 0.66, rec: 'RIBBON_WIPE' },
          { x:  wingX * 0.92, y: -wingY * 0.76, rec: 'MASK_SLIDE' },
          { x: -wingX * 0.92, y:  wingY * 0.68, rec: 'INVERT_WIPE' },
        ];
        const rotIdx = cut.idx % 4;
        cls.forEach((cl, i) => {
          const cSlot = corners[(rotIdx + i) % corners.length];
          pushClauseNode(
            cl,
            cSlot.x,
            cSlot.y,
            0,
            this.weightToScale(cl.weight, rng),
            cSlot.rec,
            1.0,
          );
        });

        this.decos.push(
          {
            type: 'CROP_FRAME',
            x: Math.min(vw * 0.445, 488),
            y: Math.min(vh * 0.35, 264),
            arm: 20,
            crimson: accentCrimson,
          },
          {
            type: 'DIAGONAL_SLASH_PAIR',
            x: 0,
            y: -wingY * 1.04,
            len: 88,
            spread: 18,
            dir: 1,
            crimson: accentCrimson,
          },
          {
            type: 'EQUALIZER_BARS',
            x: wingX * 0.94,
            y: 0,
            bars: 6,
            maxH: 22,
            crimson: accentCrimson,
          },
        );
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 8H. FLOATING_MANIFESTO (Poetic horizon banner + wing counterweights + chevron/ladder framing) */
      else if (this.layout === 'FLOATING_MANIFESTO') {
        const side = rng() > 0.5 ? 1 : -1;
        const wingX = Math.min(vw * 0.35, 344);
        const wingY = Math.min(vh * 0.27, 202);

        cls.forEach((cl, i) => {
          if (i === 0) {
            pushClauseNode(
              cl,
              0,
              -wingY * 1.04,
              0,
              Math.max(1.16, this.weightToScale(cl.weight, rng)),
              cl.weight >= 3 ? 'TAPE_STAMP' : 'SILK_CURTAIN',
              1.0,
            );
          } else {
            const flankSide = i % 2 === 1 ? side : -side;
            const py = wingY * (0.12 + Math.floor((i - 1) / 2) * 0.58);
            pushClauseNode(
              cl,
              flankSide * wingX * 0.94,
              py,
              0,
              this.weightToScale(cl.weight, rng) * 0.96,
              i % 2 === 1 ? 'RIBBON_WIPE' : 'MASK_SLIDE',
              0.98,
            );
          }
        });

        this.decos.push(
          {
            type: 'WAVE_RIBBON',
            x: 0,
            y: -wingY * 0.72,
            len: Math.min(vw * 0.56, 480),
            amp: 8,
            freq: 2.2,
            crimson: accentCrimson,
          },
          {
            type: 'CHEVRON_STREAM',
            x: side * wingX * 0.94,
            y: -wingY * 0.36,
            count: 4,
            dir: -side,
            crimson: accentCrimson,
          },
          {
            type: 'COORD_TAG',
            x: -side * wingX * 0.94,
            y: -wingY * 0.36,
            label: `LOG // ${String(cut.idx + 1).padStart(2, '0')} · ${(cut.lang || 'jp').toUpperCase()}`,
            crimson: false,
          },
        );
        pushEnglishNote(0, safeY * 0.88);
      }

      /* 9. VINYL_SKIP_STAMP (Act V Broken-Vinyl Polar Overprint) */
      else {
        const polarStep = (cut.idx * 0.62) % (Math.PI * 2);
        const rOrbit = Math.min(vw * 0.22, vh * 0.22, 165);
        cls.forEach((cl, i) => {
          const ang = polarStep + i * 2.15;
          const px = Math.cos(ang) * rOrbit;
          const py = Math.sin(ang) * rOrbit * 0.85;
          const rot = (rng() - 0.5) * 0.22;
          pushClauseNode(cl, px, py, rot, this.weightToScale(cl.weight, rng), i % 2 === 0 ? 'CHROMATIC_SHIVER' : 'SLIT_SHEAR');
        });
        this.decos.push({
          type: 'ARC',
          x: 0, y: 0,
          r: rOrbit * 1.15,
          startAng: polarStep,
          sweep: Math.PI * 0.85,
          spinRate: -0.95,
          crimson: true,
        });
        pushEnglishNote(Math.cos(polarStep + 1.2) * rOrbit * 0.7, Math.sin(polarStep + 1.2) * rOrbit * 0.8 + 46);
      }

      // Universal lightweight JIZURA DECO accents (orbital dot, starlight crest, compass/bloom, corner filigree & editorial index)
      const decoSpan = Math.min(vw, vh) * 0.36;
      this.decos.push({
        type: 'ORBIT_DOT',
        cx: (rng() - 0.5) * decoSpan * 0.5,
        cy: (rng() - 0.5) * decoSpan * 0.5,
        r: 42 + rng() * 68,
        speed: (0.95 + rng() * 1.1) * (rng() > 0.5 ? 1 : -1),
        phase: rng() * Math.PI * 2,
        crimson: accentCrimson,
      });

      // Celestial 4-point starlight filigree near primary anchor
      if (anchors.length > 0) {
        const a0 = anchors[0];
        const side = a0.x >= 0 ? 1 : -1;
        this.decos.push({
          type: 'STAR_CREST',
          x: a0.x + side * (a0.w * 0.44 + 18),
          y: a0.y - a0.h * 0.42,
          size: 9 + (cut.act >= 3 ? 3 : 0),
          spin: side * 0.28,
          crimson: accentCrimson,
        });
      }

      // Subtle outer-frame architectural corner filigree (always clear of center card)
      if (vw >= 900 && cut.idx % 2 === 0) {
        const fx = Math.min(vw * 0.43, 470);
        const fy = Math.min(vh * 0.33, 250);
        this.decos.push({
          type: 'CORNER_FILIGREE',
          x: fx,
          y: fy,
          arm: 18,
          crimson: accentCrimson,
        });
      }

      // Delicate concentric orbital halo or compass rose for focal beats
      if (cut.act >= 2 && (cut.clauses.some(c => c.weight === 3) || cut.idx % 3 === 0)) {
        this.decos.push(
          cut.idx % 2 === 0
            ? {
                type: 'RIBBON_RING',
                x: anchors[0] ? anchors[0].x * 0.45 : 0,
                y: anchors[0] ? anchors[0].y * 0.45 : 0,
                r: Math.min(vw, vh) * 0.14 + rng() * 24,
                spin: (rng() > 0.5 ? 1 : -1) * 0.22,
                crimson: accentCrimson,
              }
            : {
                type: 'BLOOM_RING',
                x: anchors[0] ? anchors[0].x : 0,
                y: anchors[0] ? anchors[0].y : 0,
                r: 46 + rng() * 22,
                crimson: accentCrimson,
              },
        );
      }

      const actRoman = ['I', 'II', 'III', 'IV', 'V'][Math.max(0, Math.min(4, (cut.act || 1) - 1))];
      this.decos.push({
        type: 'TICK',
        x: (rng() > 0.5 ? 1 : -1) * decoSpan * 0.72,
        y: (rng() - 0.5) * decoSpan * 1.05,
        label: `${String(cut.idx + 1).padStart(2, '0')} // ${this.recipe.split('_')[0]} · ${actRoman}`,
        crimson: accentCrimson,
      });
    }

    renderDecos(c: CanvasRenderingContext2D, nowSec: number, layerFilter: 'all' | 'front' | 'back' = 'all') {
      const ds = computeDecoPhaseState(nowSec, this.startTime, this.outStart, this.outDur);
      if (!ds.active) return;

      const parallax = deps.getParallax();
      const bass = deps.getBass();
      const pIn = ds.inProgress;
      const pOut = ds.outProgress;
      const a = ds.alpha;
      const holdT = ds.holdT;
      const drawSpan = ds.drawSpan;
      const decoPx = parallax.px * 38 * this.decoZDepth;
      const decoPy = parallax.py * 28 * this.decoZDepth;

      c.save();
      c.translate(decoPx, decoPy);

      const enableFiligree = deps.isDecoFiligreeEnabled();
      for (let i = 0; i < this.decos.length; i++) {
        const d = this.decos[i];
        const isFrontDeco =
          d.type === 'STAR_CREST' ||
          d.type === 'TICK' ||
          d.type === 'CORNER_FILIGREE' ||
          d.type === 'CHEVRON_STREAM' ||
          d.type === 'CROP_FRAME' ||
          d.type === 'EQUALIZER_BARS' ||
          d.type === 'COORD_TAG';
        if (layerFilter === 'front' && !isFrontDeco) continue;
        if (layerFilter === 'back' && isFrontDeco) continue;
        if (
          !enableFiligree &&
          (d.type === 'WAVE_RIBBON' ||
            d.type === 'COMPASS_ROSE' ||
            d.type === 'DIAMOND_CHAIN' ||
            d.type === 'BLOOM_RING' ||
            d.type === 'MEASURE_ARC' ||
            d.type === 'RULE_LADDER' ||
            d.type === 'DIAGONAL_SLASH_PAIR')
        ) continue;
        const strokeCol = d.crimson
          ? `rgba(212, 82, 118, ${(0.52 * a).toFixed(3)})`
          : `rgba(212, 166, 244, ${(0.40 * a).toFixed(3)})`;
        const softCol = d.crimson
          ? `rgba(246, 178, 204, ${(0.70 * a * ds.holdPulse).toFixed(3)})`
          : `rgba(246, 240, 255, ${(0.64 * a * ds.holdPulse).toFixed(3)})`;

        if (d.type === 'LEADER') {
          const ex = d.x1 + (d.x2 - d.x1) * drawSpan;
          const ey = d.y1 + (d.y2 - d.y1) * drawSpan;
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.85;
          c.beginPath();
          c.moveTo(d.x1, d.y1);
          c.lineTo(ex, ey);
          c.stroke();

          // Diamond endpoints
          const drawDiamond = (px: number, py: number, r: number) => {
            c.save();
            c.translate(px, py);
            c.rotate(Math.PI * 0.25);
            c.fillStyle = softCol;
            c.fillRect(-r, -r, r * 2, r * 2);
            c.restore();
          };
          drawDiamond(d.x1, d.y1, 1.8);
          drawDiamond(ex, ey, 2.0);

          // Smooth luminous pulse traveling along leader line during HOLD
          if (pIn > 0.7 && pOut < 0.3) {
            const tx = d.x1 + (d.x2 - d.x1) * ds.travelDotT;
            const ty = d.y1 + (d.y2 - d.y1) * ds.travelDotT;
            c.fillStyle = softCol;
            c.beginPath();
            c.arc(tx, ty, 2.2, 0, Math.PI * 2);
            c.fill();
          }
        } else if (d.type === 'HAIRLINE') {
          const curLen = d.len * drawSpan;
          const x1 = d.x - Math.cos(d.ang) * curLen * 0.5;
          const y1 = d.y - Math.sin(d.ang) * curLen * 0.5;
          const x2 = d.x + Math.cos(d.ang) * curLen * 0.5;
          const y2 = d.y + Math.sin(d.ang) * curLen * 0.5;
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.85;
          c.beginPath();
          c.moveTo(x1, y1);
          c.lineTo(x2, y2);
          c.stroke();
        } else if (d.type === 'ARC') {
          const rot = d.startAng + holdT * d.spinRate;
          const curSweep = d.sweep * drawSpan;
          c.save();
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.9;
          c.setLineDash([4, 7]);
          c.beginPath();
          c.arc(d.x, d.y, d.r, rot, rot + curSweep, curSweep < 0);
          c.stroke();
          c.restore();
        } else if (d.type === 'RIBBON_RING') {
          const rNow = d.r * (0.86 + pIn * 0.14) * (1 + pOut * 0.08);
          c.save();
          c.translate(d.x, d.y);
          c.rotate(holdT * d.spin);
          c.strokeStyle = d.crimson
            ? `rgba(212, 82, 118, ${(0.24 * a).toFixed(3)})`
            : `rgba(212, 166, 244, ${(0.22 * a).toFixed(3)})`;
          c.lineWidth = 0.8;
          c.beginPath();
          c.arc(0, 0, rNow, 0, Math.PI * 2 * drawSpan);
          c.stroke();

          c.rotate(-holdT * d.spin * 1.7);
          c.setLineDash([3, 9]);
          c.strokeStyle = softCol;
          c.beginPath();
          c.arc(0, 0, rNow * 1.12, 0.3, 0.3 + Math.PI * 1.4 * drawSpan);
          c.stroke();
          c.restore();
        } else if (d.type === 'COMPASS_ROSE') {
          // Rotating celestial 4-needle compass + nested diamond astrolabe ring
          const rNow = d.r * drawSpan;
          c.save();
          c.translate(d.x, d.y);
          c.rotate(holdT * d.spin);
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.8;
          c.beginPath();
          c.arc(0, 0, rNow * 0.62, 0, Math.PI * 2);
          c.stroke();
          // 4 cardinal needles
          c.beginPath();
          c.moveTo(-rNow, 0); c.lineTo(rNow, 0);
          c.moveTo(0, -rNow); c.lineTo(0, rNow);
          c.stroke();
          // Counter-rotating inner diamond
          c.rotate(-holdT * d.spin * 2.1 + Math.PI * 0.25);
          const dsR = rNow * 0.32;
          c.strokeStyle = softCol;
          c.strokeRect(-dsR, -dsR, dsR * 2, dsR * 2);
          c.restore();
        } else if (d.type === 'DIAMOND_CHAIN') {
          // Animated constellation chain of twinkling rotating diamonds
          const cnt = d.count || 6;
          for (let k = 0; k < cnt; k++) {
            const frac = cnt > 1 ? k / (cnt - 1) : 0.5;
            if (frac > drawSpan) continue;
            const dx = d.x1 + (d.x2 - d.x1) * frac;
            const dy = d.y1 + (d.y2 - d.y1) * frac;
            const tw = 0.45 + 0.55 * Math.sin(ds.wavePhase + k * 0.9);
            const sz = 1.6 + tw * 1.5;
            c.save();
            c.translate(dx, dy);
            c.rotate(Math.PI * 0.25 + holdT * 0.6 + k * 0.3);
            c.fillStyle = k % 2 === 0 ? softCol : strokeCol;
            c.globalAlpha = a * tw;
            c.fillRect(-sz, -sz, sz * 2, sz * 2);
            c.restore();
          }
        } else if (d.type === 'WAVE_RIBBON') {
          // Flowing sinusoidal silk ribbon line undulating smoothly during HOLD
          const curLen = d.len * drawSpan;
          const steps = 28;
          const ampNow = d.amp * (0.75 + bass * 0.65);
          c.save();
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.85;
          c.beginPath();
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const wx = d.x - curLen * 0.5 + u * curLen;
            const wy = d.y + Math.sin(u * Math.PI * 2 * (d.freq || 2) + ds.wavePhase) * ampNow * Math.sin(u * Math.PI);
            if (s === 0) c.moveTo(wx, wy);
            else c.lineTo(wx, wy);
          }
          c.stroke();
          c.restore();
        } else if (d.type === 'BLOOM_RING') {
          // Rhythmic expanding double halo ring
          const p = ds.bloomRingProgress;
          const r1 = d.r * (0.55 + p * 0.95);
          const r2 = d.r * (0.38 + ((p + 0.48) % 1) * 0.85);
          c.save();
          c.strokeStyle = d.crimson
            ? `rgba(212, 82, 118, ${((1 - p) * 0.34 * a).toFixed(3)})`
            : `rgba(212, 166, 244, ${((1 - p) * 0.34 * a).toFixed(3)})`;
          c.lineWidth = 0.9;
          c.beginPath();
          c.arc(d.x, d.y, r1, 0, Math.PI * 2);
          c.stroke();
          const p2 = (p + 0.48) % 1;
          c.strokeStyle = `rgba(246, 240, 255, ${((1 - p2) * 0.24 * a).toFixed(3)})`;
          c.beginPath();
          c.arc(d.x, d.y, r2, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        } else if (d.type === 'CORNER_FILIGREE') {
          // Outer-frame architectural L-brackets (top-left & bottom-right)
          const arm = (d.arm || 18) * drawSpan;
          const ox = d.x + (1 - pIn) * 14;
          const oy = d.y + (1 - pIn) * 10;
          c.save();
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.9;
          c.beginPath();
          // Top-left
          c.moveTo(-ox, -oy + arm); c.lineTo(-ox, -oy); c.lineTo(-ox + arm, -oy);
          // Bottom-right
          c.moveTo(ox, oy - arm); c.lineTo(ox, oy); c.lineTo(ox - arm, oy);
          c.stroke();
          // Micro diamond ticks on outer corners
          c.fillStyle = softCol;
          c.fillRect(-ox - 1.5, -oy - 1.5, 3, 3);
          c.fillRect(ox - 1.5, oy - 1.5, 3, 3);
          c.restore();
        } else if (d.type === 'STAR_CREST') {
          const s = d.size * drawSpan * (0.85 + 0.15 * ds.holdPulse);
          c.save();
          c.translate(d.x, d.y);
          c.rotate(holdT * d.spin);
          c.fillStyle = softCol;
          c.beginPath();
          // Graceful 4-point celestial star
          c.moveTo(0, -s);
          c.quadraticCurveTo(0, 0, s, 0);
          c.quadraticCurveTo(0, 0, 0, s);
          c.quadraticCurveTo(0, 0, -s, 0);
          c.quadraticCurveTo(0, 0, 0, -s);
          c.closePath();
          c.fill();
          c.restore();
        } else if (d.type === 'CROSSHAIR') {
          c.save();
          c.translate(d.x, d.y);
          c.rotate(holdT * d.spin);
          const s = d.size * drawSpan;
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.9;
          c.beginPath();
          c.moveTo(-s, 0); c.lineTo(s, 0);
          c.moveTo(0, -s); c.lineTo(0, s);
          c.stroke();
          c.restore();
        } else if (d.type === 'ORBIT_DOT') {
          const ang = d.phase + holdT * d.speed;
          const ox = d.cx + Math.cos(ang) * d.r;
          const oy = d.cy + Math.sin(ang) * d.r * 0.65;
          c.fillStyle = d.crimson
            ? `rgba(212, 82, 118, ${(0.28 * a).toFixed(3)})`
            : `rgba(212, 166, 244, ${(0.26 * a).toFixed(3)})`;
          c.beginPath();
          c.arc(ox, oy, 5.2, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = softCol;
          c.beginPath();
          c.arc(ox, oy, 2.0, 0, Math.PI * 2);
          c.fill();
        } else if (d.type === 'TICK') {
          const tx = d.x + (1 - pIn) * 14;
          c.save();
          c.font = '500 9px "IBM Plex Mono", monospace';
          const labelW = c.measureText(d.label).width;
          // Crisp JIZURA square bullet + micro rule beside cut index
          c.fillStyle = d.crimson
            ? `rgba(212, 82, 118, ${(0.82 * a).toFixed(3)})`
            : `rgba(212, 166, 244, ${(0.76 * a).toFixed(3)})`;
          c.fillRect(tx - labelW * 0.5 - 10, d.y - 2, 4, 4);
          c.fillStyle = d.crimson
            ? `rgba(246, 178, 204, ${(0.76 * a).toFixed(3)})`
            : `rgba(230, 214, 250, ${(0.62 * a).toFixed(3)})`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(d.label, tx, d.y);
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.75;
          c.beginPath();
          c.moveTo(tx + labelW * 0.5 + 6, d.y);
          c.lineTo(tx + labelW * 0.5 + 6 + 18 * drawSpan, d.y);
          c.stroke();
          c.restore();
        } else if (d.type === 'MEASURE_ARC') {
          // Graduated JIZURA horology/astrolabe arc with 15° tick marks & sliding vernier dot
          const rot = d.startAng + holdT * (d.spinRate || 0.2);
          const curSweep = d.sweep * drawSpan;
          c.save();
          c.translate(d.x, d.y);
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.85;
          c.beginPath();
          c.arc(0, 0, d.r, rot, rot + curSweep, curSweep < 0);
          c.stroke();

          const tickCount = Math.max(4, Math.round(Math.abs(curSweep) / (Math.PI / 14)));
          for (let t = 0; t <= tickCount; t++) {
            const frac = tickCount > 0 ? t / tickCount : 0;
            const ang = rot + curSweep * frac;
            const isMajor = t % 3 === 0;
            const tLen = isMajor ? 8 : 4;
            c.strokeStyle = isMajor ? softCol : strokeCol;
            c.lineWidth = isMajor ? 1.05 : 0.7;
            c.beginPath();
            c.moveTo(Math.cos(ang) * (d.r - tLen * 0.5), Math.sin(ang) * (d.r - tLen * 0.5));
            c.lineTo(Math.cos(ang) * (d.r + tLen * 0.8), Math.sin(ang) * (d.r + tLen * 0.8));
            c.stroke();
          }
          const needleAng = rot + curSweep * ds.travelDotT;
          c.fillStyle = softCol;
          c.beginPath();
          c.arc(Math.cos(needleAng) * d.r, Math.sin(needleAng) * d.r, 2.3, 0, Math.PI * 2);
          c.fill();
          c.restore();
        } else if (d.type === 'RULE_LADDER') {
          // Rhythmic parallel editorial micro-rule ladder breathing softly with bass
          const rows = d.rows || 6;
          const gap = d.gap || 10;
          const baseW = d.w || 120;
          const dir = d.dir || 1;
          const startY = d.y - ((rows - 1) * gap) * 0.5;
          c.save();
          for (let r = 0; r < rows; r++) {
            const rowSpan = clamp01(drawSpan * 1.35 - r * 0.08);
            if (rowSpan <= 0.02) continue;
            const wave = 0.45 + 0.55 * Math.abs(Math.sin(r * 0.85 + holdT * 1.4));
            const len = baseW * (0.28 + wave * 0.72 + bass * 0.16) * rowSpan;
            const ry = startY + r * gap;
            c.strokeStyle = r === 0 ? softCol : strokeCol;
            c.lineWidth = r === 0 ? 1.1 : 0.75;
            c.beginPath();
            c.moveTo(d.x, ry);
            c.lineTo(d.x + dir * len, ry);
            c.stroke();
          }
          c.restore();
        } else if (d.type === 'DIAGONAL_SLASH_PAIR') {
          // Twin sleek 45° architectural slash rails gliding behind phrases
          const curLen = (d.len || 160) * drawSpan;
          const spread = d.spread || 22;
          const dir = d.dir || 1;
          const dx = Math.cos(Math.PI * 0.25) * curLen * 0.5 * dir;
          const dy = Math.sin(Math.PI * 0.25) * curLen * 0.5;
          c.save();
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.9;
          for (let s = -1; s <= 1; s += 2) {
            const ox = s * spread * 0.5;
            c.beginPath();
            c.moveTo(d.x + ox - dx, d.y - dy);
            c.lineTo(d.x + ox + dx, d.y + dy);
            c.stroke();
          }
          c.restore();
        } else if (d.type === 'CHEVRON_STREAM') {
          // Animated sequential JIZURA kinetic chevrons (› › › ›)
          const cnt = d.count || 4;
          const dir = d.dir || 1;
          const step = 11;
          c.save();
          c.translate(d.x, d.y);
          c.lineWidth = 1.15;
          for (let k = 0; k < cnt; k++) {
            const pulse = 0.28 + 0.72 * Math.max(0, Math.sin(holdT * 4.2 - k * 0.75));
            const cxPos = (k - (cnt - 1) * 0.5) * step * dir;
            c.strokeStyle = d.crimson
              ? `rgba(246, 178, 204, ${(pulse * 0.78 * a * drawSpan).toFixed(3)})`
              : `rgba(236, 222, 255, ${(pulse * 0.74 * a * drawSpan).toFixed(3)})`;
            c.beginPath();
            c.moveTo(cxPos - 3.5 * dir, -4.5);
            c.lineTo(cxPos + 2.5 * dir, 0);
            c.lineTo(cxPos - 3.5 * dir, 4.5);
            c.stroke();
          }
          c.restore();
        } else if (d.type === 'CROP_FRAME') {
          // Broadcast viewfinder corner crop marks + mid-side micro cross-ticks
          const arm = (d.arm || 18) * drawSpan;
          const ox = d.x + (1 - pIn) * 12;
          const oy = d.y + (1 - pIn) * 8;
          c.save();
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.9;
          c.beginPath();
          // All 4 outer corners
          c.moveTo(-ox, -oy + arm); c.lineTo(-ox, -oy); c.lineTo(-ox + arm, -oy);
          c.moveTo(ox - arm, -oy); c.lineTo(ox, -oy); c.lineTo(ox, -oy + arm);
          c.moveTo(-ox, oy - arm); c.lineTo(-ox, oy); c.lineTo(-ox + arm, oy);
          c.moveTo(ox - arm, oy); c.lineTo(ox, oy); c.lineTo(ox, oy - arm);
          // Mid-left & mid-right micro registration ticks
          c.moveTo(-ox - 5, 0); c.lineTo(-ox + 5, 0);
          c.moveTo(ox - 5, 0); c.lineTo(ox + 5, 0);
          c.stroke();
          c.restore();
        } else if (d.type === 'EQUALIZER_BARS') {
          // Audio-reactive crisp JIZURA micro equalizer strip
          const bars = d.bars || 7;
          const maxH = d.maxH || 24;
          const gap = 6;
          const totalW = (bars - 1) * gap;
          c.save();
          c.translate(d.x, d.y);
          for (let b = 0; b < bars; b++) {
            const envWave = 0.30 + 0.70 * Math.abs(Math.sin(holdT * 3.8 + b * 0.92));
            const h = Math.max(3, maxH * envWave * (0.55 + bass * 0.75) * drawSpan);
            const bx = -totalW * 0.5 + b * gap;
            c.fillStyle = b % 2 === 0 ? softCol : strokeCol;
            c.fillRect(bx - 1.25, -h * 0.5, 2.5, h);
          }
          c.restore();
        } else if (d.type === 'COORD_TAG') {
          // Minimal Japanese editorial coordinate registration stamp
          const tx = d.x + (1 - pIn) * 10;
          c.save();
          c.font = '500 8.5px "IBM Plex Mono", monospace';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          const labelW = c.measureText(d.label).width;
          c.strokeStyle = strokeCol;
          c.lineWidth = 0.75;
          c.strokeRect(tx - labelW * 0.5 - 7, d.y - 7, labelW + 14, 14);
          c.fillStyle = softCol;
          c.fillText(d.label, tx, d.y + 0.5);
          c.restore();
        }
      }
      c.restore();
    }

    render(mainCtx: CanvasRenderingContext2D, nowSec: number, act: number, bass: number, ghostFade = 1): boolean {
      const gIn = easeOutExpo(clamp01((nowSec - this.startTime) / 0.30));
      const gOut = easeInExpo(clamp01((nowSec - this.outStart) / this.outDur));
      const killAt = this.maxNodeEnd || (this.outStart + this.outDur);
      if (nowSec >= killAt + 0.04) return false;

      const parallax = deps.getParallax();
      const s = (0.94 + gIn * 0.06) * (1 + gOut * 0.03);
      const groupPx = clamp(parallax.px * 36 * this.zDepth, -48, 48);
      const groupPy = clamp(parallax.py * 28 * this.zDepth, -36, 36);

      // Localized clause accents (STAR_CREST & editorial index) on foreground canvas
      mainCtx.save();
      mainCtx.globalAlpha = ghostFade;
      mainCtx.translate(this.wx, this.wy);
      mainCtx.rotate(this.rot);
      mainCtx.scale(s, s);
      this.renderDecos(mainCtx, nowSec, 'front');
      mainCtx.restore();

      // Spoken-phrase 3-layer composited clauses at group zDepth
      mainCtx.save();
      mainCtx.globalAlpha = ghostFade;
      mainCtx.translate(this.wx + groupPx, this.wy + groupPy);
      mainCtx.rotate(this.rot);
      mainCtx.scale(s, s);
      for (let i = 0; i < this.nodes.length; i++) {
        deps.drawThreeLayerClause(mainCtx, this.nodes[i], nowSec, act, bass);
      }
      mainCtx.restore();

      return true;
    }

    renderBack(bCtx: CanvasRenderingContext2D, nowSec: number, act: number, bass: number, isGhostVinyl = false) {
      const gIn = easeOutExpo(clamp01((nowSec - this.startTime) / 0.34));
      const gOut = easeInExpo(clamp01((nowSec - this.outStart) / this.outDur));
      const killAt = this.maxNodeEnd || (this.outStart + this.outDur);
      if (nowSec >= killAt + 0.04) return;

      // Receding parallax opposite to foreground JIZURA (true 3D sandwich depth)
      const parallax = deps.getParallax();
      const backPx = -parallax.px * 26 * this.zDepth;
      const backPy = -parallax.py * 20 * this.zDepth;
      const s = (0.96 + gIn * 0.05) * (1 + gOut * 0.04);

      // Spanning architectural DECOs (LEADER, ARC, RIBBON_RING, HAIRLINE, ORBIT_DOT) glide cleanly BEHIND Bio Card
      bCtx.save();
      bCtx.globalAlpha = isGhostVinyl ? 0.56 : 0.94;
      bCtx.translate(this.wx, this.wy);
      bCtx.rotate(this.rot);
      bCtx.scale(s, s);
      this.renderDecos(bCtx, nowSec, 'back');
      bCtx.restore();

      bCtx.save();
      bCtx.globalAlpha = isGhostVinyl ? 0.52 : 0.88;
      bCtx.translate(this.wx * 0.85 + backPx, this.wy * 0.85 + backPy);
      bCtx.rotate(this.rot * 0.75);
      bCtx.scale(s, s);
      for (let i = 0; i < this.nodes.length; i++) {
        deps.drawBackEchoClause(bCtx, this.nodes[i], nowSec, act, bass);
      }
      bCtx.restore();
    }
  };
}
