import {
  BINARY_DATA_ACTS,
  getBinaryDataArchiveFrames,
  resolvePianoFlashbackFrame,
  type BinaryDataArchiveFrame,
  type PianoFlashbackPhase,
} from './pianoFlashbackReel';

export interface Custom3TitleIntercutState {
  active: boolean;
  /** 0..1 progress across the 0.28s hard-cut title interlude */
  progress: number;
  actCode: string;
  title: string;
  subtitle: string;
  reelTag: string;
  /** Authentic Criterion / Japanese PV polarity: ivory film flash vs jet obsidian stock */
  stock: 'ivory' | 'obsidian';
  /** Thin vermilion splice accent bar on peak cuts */
  accentHex: string;
}

export interface Custom3OpticalCraftState {
  /** 0..1 organic warm celluloid film-splice edge burn across the 3 vinyl brakes */
  spliceBurn: number;
  /** 0..1 sweep position of the horizontal film-cement splice seam across the gate */
  spliceSweep: number;
  /** 0..1 peripheral anamorphic optical edge softness strictly during Liquid Strings & Reprise */
  anamorphicFocus: number;
}

export interface ContactSheetSelectionFrame extends BinaryDataArchiveFrame {
  /** True for the 3 climactic frames circled with red darkroom grease pencil */
  greasePencilSelect: boolean;
  /** Short darkroom proof annotation */
  proofNote: string;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

interface TitleCueSpec {
  startSec: number;
  endSec: number;
  actCode: string;
  title: string;
  subtitle: string;
  reelTag: string;
  stock: 'ivory' | 'obsidian';
  accentHex: string;
}

/**
 * Four razor-sharp hard-cut title intercuts aligned strictly to Binary Data's real audio pockets:
 *  - ACT II:  17.98..18.286s — sits cleanly inside the real 320ms dead-air pocket before Drop I
 *  - ACT III: 54.857..55.143s — snaps on Bar 48 drum cut-out and clears right at the 1st stutter silence chop
 *  - ACT IV:  73.143..73.429s — opens right on Bar 64 after the 72.52..73.14s snare roll finishes
 *  - ACT V:   91.16..91.429s — locks to the exact 269ms low-pass filter-drop brake before Final Overdrive
 */
export const CUSTOM3_TITLE_INTERCUTS: readonly TitleCueSpec[] = [
  {
    startSec: 17.98,
    endSec: 18.286,
    actCode: 'ACT II',
    title: 'BREAKCORE SURGE',
    subtitle: 'DROP I · AMEN RUSH · 210 BPM',
    reelTag: 'REEL 02 // KODAK 5222',
    stock: 'ivory',
    accentHex: '#d9264b',
  },
  {
    startSec: 54.857,
    endSec: 55.143,
    actCode: 'ACT III',
    title: 'STUTTER GATE',
    subtitle: '1/16 SILENCE CHOP · TAPE RELAY',
    reelTag: 'REEL 03 // SIGNAL BREAK',
    stock: 'obsidian',
    accentHex: '#e04f6e',
  },
  {
    startSec: 73.143,
    endSec: 73.429,
    actCode: 'ACT IV',
    title: 'LUCID REPRISE',
    subtitle: '35MM ARCHIVE · ANAMORPHIC',
    reelTag: 'REEL 04 // SILK MEMORY',
    stock: 'obsidian',
    accentHex: '#c8b8ff',
  },
  {
    startSec: 91.16,
    endSec: 91.429,
    actCode: 'ACT V',
    title: 'FINAL OVERDRIVE',
    subtitle: 'MAXIMUM VELOCITY · 02:08 CUT',
    reelTag: 'REEL 05 // TERMINAL',
    stock: 'ivory',
    accentHex: '#d9264b',
  },
] as const;

/**
 * Resolves whether Ep.Custom 3 is inside one of its 4 hard-cut Criterion/Japanese-PV title cards.
 */
export function resolveCustom3TitleIntercut(songTimeSec: number): Custom3TitleIntercutState {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  for (const cue of CUSTOM3_TITLE_INTERCUTS) {
    if (t >= cue.startSec && t < cue.endSec) {
      const progress = clamp((t - cue.startSec) / Math.max(0.001, cue.endSec - cue.startSec), 0, 1);
      return {
        active: true,
        progress,
        actCode: cue.actCode,
        title: cue.title,
        subtitle: cue.subtitle,
        reelTag: cue.reelTag,
        stock: cue.stock,
        accentHex: cue.accentHex,
      };
    }
  }
  return {
    active: false,
    progress: 0,
    actCode: '',
    title: '',
    subtitle: '',
    reelTag: '',
    stock: 'obsidian',
    accentHex: '#ffffff',
  };
}

const SPLICE_BRAKE_WINDOWS: ReadonlyArray<readonly [number, number]> = [
  [17.76, 18.286],
  [91.16, 91.429],
];

/**
 * Resolves organic 35mm celluloid splice burns across the 3 exact heard vinyl brakes,
 * plus genuine peripheral anamorphic optical softness strictly during Liquid Strings & Reprise.
 */
export function resolveCustom3OpticalCraft(
  songTimeSec: number,
  phase: PianoFlashbackPhase,
): Custom3OpticalCraftState {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);

  let spliceBurn = 0;
  let spliceSweep = 0;
  for (const [start, end] of SPLICE_BRAKE_WINDOWS) {
    if (t >= start && t <= end) {
      const u = clamp((t - start) / Math.max(0.01, end - start), 0, 1);
      spliceBurn = Math.sin(u * Math.PI) * 0.94;
      spliceSweep = u;
      break;
    }
  }

  // Anamorphic peripheral optical focus breathes in ONLY during Liquid Strings (27.43..36.57)
  // and Lucid Reprise (73.14..86.86) so center subject pops while corners soften optically.
  let anamorphicFocus = 0;
  if (phase === 'strings' || (t >= 27.43 && t <= 36.57)) {
    const enter = smoothstep(27.43, 28.25, t);
    const exit = 1 - smoothstep(35.85, 36.57, t);
    anamorphicFocus = clamp(enter * exit * 0.92, 0, 1);
  } else if (phase === 'reprise' || (t >= 73.14 && t <= 86.86)) {
    const enter = smoothstep(73.14, 74.05, t);
    const exit = 1 - smoothstep(85.9, 86.86, t);
    anamorphicFocus = clamp(enter * exit * 0.96, 0, 1);
  }

  return {
    spliceBurn: clamp(spliceBurn, 0, 1),
    spliceSweep,
    anamorphicFocus,
  };
}

/**
 * Deterministically curates 12 iconic frames across all 5 Acts for the darkroom 35mm Contact Sheet poster,
 * sampling exact musical milestones (00:02 -> 02:04) via resolvePianoFlashbackFrame and marking
 * 3 signature climax frames for red wax grease-pencil proof circles.
 */
export function selectCustom3ContactSheetFrames(): ContactSheetSelectionFrame[] {
  const all = getBinaryDataArchiveFrames();
  if (all.length === 0) return [];

  const cueSheet: ReadonlyArray<{
    cueSec: number;
    actId: 1 | 2 | 3 | 4 | 5;
    greasePencilSelect?: boolean;
    note: string;
  }> = [
    { cueSec: 2.2, actId: 1, note: 'SIGNAL INTRO' },
    { cueSec: 12.6, actId: 1, note: 'SNARE RISER' },
    { cueSec: 18.55, actId: 2, greasePencilSelect: true, note: 'DROP I · AMEN' },
    { cueSec: 31.2, actId: 2, note: 'LIQUID STRINGS' },
    { cueSec: 44.0, actId: 2, note: 'CASCADE II' },
    { cueSec: 56.4, actId: 3, greasePencilSelect: true, note: 'STUTTER CHOP' },
    { cueSec: 67.2, actId: 3, note: 'HALF-TIME GROOVE' },
    { cueSec: 76.5, actId: 4, note: 'LUCID REPRISE' },
    { cueSec: 86.2, actId: 4, note: 'FINAL RISER' },
    { cueSec: 94.8, actId: 5, note: 'OVERDRIVE I' },
    { cueSec: 112.4, actId: 5, note: '3D TUNNEL RUSH' },
    { cueSec: 124.2, actId: 5, greasePencilSelect: true, note: 'MAX VELOCITY' },
  ];

  const picked: ContactSheetSelectionFrame[] = [];
  const usedUrls = new Set<string>();

  for (const cue of cueSheet) {
    const fb = resolvePianoFlashbackFrame(cue.cueSec, 0.72);
    let baseFrame = all.find((f) => f.url === fb.memoryUrl);
    if (!baseFrame || usedUrls.has(baseFrame.url)) {
      // Pick the nearest unused frame from the 45-frame pool so every sheet cell is visually unique
      const rawIdx = Number.isFinite(fb.noteIndex) ? fb.noteIndex : picked.length * 3;
      const startIdx = ((rawIdx % all.length) + all.length) % all.length;
      for (let offset = 0; offset < all.length; offset++) {
        const candidate = all[(startIdx + offset) % all.length];
        if (candidate && !usedUrls.has(candidate.url)) {
          baseFrame = candidate;
          break;
        }
      }
    }
    if (!baseFrame) baseFrame = all[0];
    usedUrls.add(baseFrame.url);

    const actMeta = BINARY_DATA_ACTS.find((a) => a.id === cue.actId) ?? BINARY_DATA_ACTS[0];
    picked.push({
      ...baseFrame,
      actId: cue.actId,
      actRoman: actMeta.roman,
      actName: actMeta.name,
      seekSec: cue.cueSec,
      greasePencilSelect: Boolean(cue.greasePencilSelect),
      proofNote: cue.greasePencilSelect ? `★ ${cue.note}` : cue.note,
    });
  }

  return picked;
}

export interface Custom3FilmGateSlipState {
  active: boolean;
  /** Vertical projector gate misregistration slip as fraction of viewport height (-0.09..+0.09) */
  slipFrac: number;
  /** Opacity of the dark 35mm inter-frame bar peeking during the physical gate kick */
  interframeBarAlpha: number;
  /** Subtle horizontal optical split-prism refraction shift in px (warm/cool glass, never neon) */
  prismOffsetPx: number;
}

/**
 * Authentic 35mm projector gate vertical misregistration slip & optical split-prism refraction
 * firing briefly (~55ms) ONLY on heavy Drop downbeats & peak snare bursts.
 */
export function resolveCustom3FilmGateSlip(
  songTimeSec: number,
  sectionImpact: number,
  drumSpamIntensity: number,
): Custom3FilmGateSlipState {
  const impact = clamp(sectionImpact, 0, 1);
  const spam = clamp(drumSpamIntensity, 0, 1);
  const energy = Math.max(impact, spam * 0.85);
  if (energy < 0.54 || songTimeSec >= 127.95) {
    return { active: false, slipFrac: 0, interframeBarAlpha: 0, prismOffsetPx: 0 };
  }

  const strength = smoothstep(0.54, 0.96, energy);
  // Quantize to 24fps film claw pulses so the slip feels physically mechanical, not smooth digital bobbing
  const clawFrame = Math.floor(Math.max(0, songTimeSec) * 24);
  const dir = clawFrame % 2 === 0 ? 1 : -1;
  const slipFrac = dir * strength * 0.052;
  const interframeBarAlpha = clamp(strength * 0.78, 0, 0.82);
  const prismOffsetPx = strength * 11.5;

  return {
    active: true,
    slipFrac,
    interframeBarAlpha,
    prismOffsetPx,
  };
}

