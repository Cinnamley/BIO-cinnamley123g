import { clamp, clamp01 } from './trackCatalog';

export type BioCardFxMode =
  | 'porcelain'
  | 'frost'
  | 'ember'
  | 'prism'
  | 'glitch'
  | 'mono'
  | 'overdrive';

export type BioCardFilterMode =
  | 'sync'
  | 'off'
  | 'cinestill'
  | 'kodak2383'
  | 'vhs'
  | 'glitch'
  | 'frost'
  | 'mono'
  | 'archival'
  | 'bleach'
  | 'dream';

export interface BioCardFilterPresetMeta {
  id: BioCardFilterMode;
  label: string;
  hint: string;
  swatchA: string;
  swatchB: string;
}

export const BIO_CARD_FILTER_PRESETS: readonly BioCardFilterPresetMeta[] = [
  { id: 'sync',      label: 'Sync',      hint: 'Follow active Look & scene optics',     swatchA: '#d8b0f6', swatchB: '#6ce8ff' },
  { id: 'cinestill', label: '800T',      hint: 'Tungsten red halation & cyan shadow',   swatchA: '#ff5244', swatchB: '#48dce8' },
  { id: 'vhs',       label: 'VHS',       hint: 'Analog tracking sweep & RGB bleed',     swatchA: '#ff6488', swatchB: '#5ef0e4' },
  { id: 'frost',     label: 'Frost',     hint: 'Crystalline frosted glass refraction',  swatchA: '#7cd8ff', swatchB: '#e0f6ff' },
  { id: 'glitch',    label: 'Glitch',    hint: 'Chromatic slices & sharp scan edge',    swatchA: '#ff4488', swatchB: '#52f6f2' },
  { id: 'archival',  label: '16mm',      hint: 'Warm archival sepia matte & grain',     swatchA: '#d8b682', swatchB: '#8e7c62' },
  { id: 'bleach',    label: 'Bleach',    hint: 'Metallic silver-retention contrast',    swatchA: '#c8d2dc', swatchB: '#6d7888' },
  { id: 'mono',      label: 'Mono',      hint: 'Darkroom silver-gelatin B&W card',      swatchA: '#dce0e8', swatchB: '#5e6470' },
  { id: 'dream',     label: 'Pro-Mist',  hint: 'Soft pearlescent highlight bloom',      swatchA: '#f2c2f8', swatchB: '#fae0be' },
  { id: 'off',       label: 'Off',       hint: 'Clean ungraded glass card',             swatchA: '#443e52', swatchB: '#262232' },
];

export const BIO_CARD_FILTER_MODES: readonly BioCardFilterMode[] = [
  'sync',
  'off',
  'cinestill',
  'kodak2383',
  'vhs',
  'glitch',
  'frost',
  'mono',
  'archival',
  'bleach',
  'dream',
];

export function isBioCardFilterMode(val: unknown): val is BioCardFilterMode {
  return typeof val === 'string' && (BIO_CARD_FILTER_MODES as readonly string[]).includes(val);
}

export interface BioCardSyncInput {
  trackId: string;
  act: number;
  songTimeSec: number;
  bass: number;
  beatPulse?: number;
  filterMode?: string;
  effectiveFilter?: string;
  cardFilterMode?: BioCardFilterMode;
  opticalIntensity?: number;
  opticalHalation?: number;
  opticalGrain?: number;
  opticalWarmth?: number;
  opticalFade?: number;
  enableGlow?: boolean;
  enableAnalog?: boolean;
  bypass?: boolean;
  isDrained?: boolean;
  isClimaxCut?: boolean;
}

export interface BioCardPalette {
  primaryHex: string;
  secondaryHex: string;
  surfaceHex: string;
  fxMode: BioCardFxMode;
  themeKey: string;
  bannerSat: number;
  bannerContrast: number;
  bannerHueDeg: number;
  scanlineBase: number;
  chromaBase: number;
  shimmerSec: number;
}

export interface BioCardSyncState {
  themeKey: string;
  fxMode: BioCardFxMode;
  cardFilterId: string;
  primaryHex: string;
  secondaryHex: string;
  primaryRgb: string;
  secondaryRgb: string;
  surfaceRgb: string;
  surfaceBg: string;
  borderColor: string;
  innerBorderColor: string;
  auraColor: string;
  auraBlurPx: number;
  seamColor: string;
  avatarRingColor: string;
  avatarGlowAlpha: number;
  avatarPulseScale: number;
  statusBg: string;
  statusBorder: string;
  statusTextHex: string;
  whisperColor: string;
  ecgRgb: string;
  chromaPx: number;
  scanlineOpacity: number;
  shimmerSpeedSec: number;
  bannerFilter: string;
  beatGlow: number;
  // Dedicated per-card physical optical filter reaction properties
  cardFilterCss: string;
  cardHalationOpacity: number;
  cardHalationRgb: string;
  cardGrainOpacity: number;
  cardFadeOpacity: number;
  cardTempTint: string;
  cardGlassBlurPx: number;
  cardTrackingOpacity: number;
}

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

function parseHexRgb(hex: string): RgbTuple {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3
    ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
    : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return { r: 212, g: 166, b: 244 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex({ r, g, b }: RgbTuple): string {
  const c = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function rgbToTupleStr({ r, g, b }: RgbTuple): string {
  return `${Math.round(clamp(r, 0, 255))}, ${Math.round(clamp(g, 0, 255))}, ${Math.round(clamp(b, 0, 255))}`;
}

function mixRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = clamp01(t);
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  };
}

function liftForLegibility(rgb: RgbTuple, minLum = 158): RgbTuple {
  const lum = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
  if (lum >= minLum) return rgb;
  const boost = clamp01((minLum - lum) / Math.max(1, 255 - lum));
  return mixRgb(rgb, { r: 248, g: 244, b: 255 }, boost * 0.78);
}

/**
 * Resolves the curated base visual palette & effect signature for any episode + timestamp + act.
 * Uses domain-authentic color harmonies (60-30-10 discipline) synced to the stage visuals.
 */
export function resolveTrackBioPalette(
  trackId: string,
  act: number,
  songTimeSec: number,
  isDrained = false,
): BioCardPalette {
  const t = Number.isFinite(songTimeSec) ? Math.max(0, songTimeSec) : 0;

  if (trackId === 'custom6') {
    if (t >= 453.23) {
      return {
        primaryHex: '#b4dcff',
        secondaryHex: '#f6d8a8',
        surfaceHex: '#0e1022',
        fxMode: 'porcelain',
        themeKey: 'custom6-coda',
        bannerSat: 0.96,
        bannerContrast: 1.03,
        bannerHueDeg: -8,
        scanlineBase: 0.04,
        chromaBase: 0.20,
        shimmerSec: 10.2,
      };
    }
    if (t >= 421.82) {
      return {
        primaryHex: '#ffe090',
        secondaryHex: '#6ce8ff',
        surfaceHex: '#181124',
        fxMode: 'prism',
        themeKey: 'custom6-nameless-cliff',
        bannerSat: 1.22,
        bannerContrast: 1.09,
        bannerHueDeg: 8,
        scanlineBase: 0.09,
        chromaBase: 0.96,
        shimmerSec: 4.6,
      };
    }
    if (t >= 377.22) {
      return {
        primaryHex: '#76e8ff',
        secondaryHex: '#ffd88e',
        surfaceHex: '#131128',
        fxMode: 'prism',
        themeKey: 'custom6-infinite-road',
        bannerSat: 1.18,
        bannerContrast: 1.08,
        bannerHueDeg: -4,
        scanlineBase: 0.11,
        chromaBase: 0.88,
        shimmerSec: 5.0,
      };
    }
    if (t >= 344.18) {
      return {
        primaryHex: '#a8e4ff',
        secondaryHex: '#ffd8b8',
        surfaceHex: '#101424',
        fxMode: 'frost',
        themeKey: 'custom6-unmelting-dawn',
        bannerSat: 1.02,
        bannerContrast: 1.04,
        bannerHueDeg: -10,
        scanlineBase: 0.05,
        chromaBase: 0.30,
        shimmerSec: 8.6,
      };
    }
    if (t >= 299.00) {
      return {
        primaryHex: '#ff6ae4',
        secondaryHex: '#4ef2ff',
        surfaceHex: '#170d26',
        fxMode: 'overdrive',
        themeKey: 'custom6-artcore-overdrive',
        bannerSat: 1.26,
        bannerContrast: 1.13,
        bannerHueDeg: 10,
        scanlineBase: 0.17,
        chromaBase: 1.48,
        shimmerSec: 3.9,
      };
    }
    if (t >= 230.40) {
      return {
        primaryHex: '#b8c4ff',
        secondaryHex: '#f2b8ff',
        surfaceHex: '#121026',
        fxMode: 'prism',
        themeKey: 'custom6-proof-eternity',
        bannerSat: 1.08,
        bannerContrast: 1.05,
        bannerHueDeg: 4,
        scanlineBase: 0.07,
        chromaBase: 0.52,
        shimmerSec: 6.8,
      };
    }
    if (t >= 214.98) {
      return {
        primaryHex: '#c6b4ff',
        secondaryHex: '#84d8ff',
        surfaceHex: '#110f24',
        fxMode: 'frost',
        themeKey: 'custom6-plastic-moon',
        bannerSat: 0.96,
        bannerContrast: 1.03,
        bannerHueDeg: -6,
        scanlineBase: 0.05,
        chromaBase: 0.26,
        shimmerSec: 9.2,
      };
    }
    if (t >= 174.97 || (t >= 127.93 && t < 154.50)) {
      return {
        primaryHex: '#4eeeff',
        secondaryHex: '#d474ff',
        surfaceHex: '#120d26',
        fxMode: 'glitch',
        themeKey: 'custom6-neuro-drop',
        bannerSat: 1.22,
        bannerContrast: 1.11,
        bannerHueDeg: -12,
        scanlineBase: 0.16,
        chromaBase: 1.38,
        shimmerSec: 4.3,
      };
    }
    if (t >= 154.50) {
      return {
        primaryHex: '#ffb67a',
        secondaryHex: '#7ad4ff',
        surfaceHex: '#181222',
        fxMode: 'ember',
        themeKey: 'custom6-little-fox',
        bannerSat: 1.12,
        bannerContrast: 1.06,
        bannerHueDeg: 10,
        scanlineBase: 0.09,
        chromaBase: 0.56,
        shimmerSec: 6.4,
      };
    }
    if (t >= 62.76) {
      return {
        primaryHex: '#6ae4ff',
        secondaryHex: '#dca4ff',
        surfaceHex: '#101226',
        fxMode: 'prism',
        themeKey: 'custom6-horizon-chorus',
        bannerSat: 1.12,
        bannerContrast: 1.06,
        bannerHueDeg: -6,
        scanlineBase: 0.08,
        chromaBase: 0.62,
        shimmerSec: 6.0,
      };
    }
    if (t >= 20.30) {
      return {
        primaryHex: '#9ac6ff',
        secondaryHex: '#ecc4a0',
        surfaceHex: '#121224',
        fxMode: 'porcelain',
        themeKey: 'custom6-waking-dream',
        bannerSat: 1.02,
        bannerContrast: 1.04,
        bannerHueDeg: 2,
        scanlineBase: 0.06,
        chromaBase: 0.36,
        shimmerSec: 7.8,
      };
    }
    return {
      primaryHex: '#84dcff',
      secondaryHex: '#cfa8ff',
      surfaceHex: '#0e1024',
      fxMode: 'porcelain',
      themeKey: 'custom6-star-prelude',
      bannerSat: 1.04,
      bannerContrast: 1.04,
      bannerHueDeg: -6,
      scanlineBase: 0.05,
      chromaBase: 0.34,
      shimmerSec: 8.8,
    };
  }

  if (trackId === 'custom5') {
    if (t >= 154.0) {
      return {
        primaryHex: '#8fa4e6',
        secondaryHex: '#c88ce6',
        surfaceHex: '#100e20',
        fxMode: 'porcelain',
        themeKey: 'custom5-shutdown',
        bannerSat: 0.92,
        bannerContrast: 1.04,
        bannerHueDeg: -8,
        scanlineBase: 0.06,
        chromaBase: 0.25,
        shimmerSec: 9.5,
      };
    }
    if (t >= 96.0) {
      return {
        primaryHex: '#ff5cd6',
        secondaryHex: '#54eeff',
        surfaceHex: '#150d24',
        fxMode: 'prism',
        themeKey: 'custom5-climax',
        bannerSat: 1.18,
        bannerContrast: 1.08,
        bannerHueDeg: 8,
        scanlineBase: 0.12,
        chromaBase: 1.15,
        shimmerSec: 4.8,
      };
    }
    if (t >= 92.64) {
      return {
        primaryHex: '#52f0ff',
        secondaryHex: '#ff48b8',
        surfaceHex: '#110d22',
        fxMode: 'glitch',
        themeKey: 'custom5-hardwave-break',
        bannerSat: 1.2,
        bannerContrast: 1.12,
        bannerHueDeg: -10,
        scanlineBase: 0.18,
        chromaBase: 1.55,
        shimmerSec: 4.2,
      };
    }
    if (t >= 56.5) {
      return {
        primaryHex: '#66dcff',
        secondaryHex: '#d48cff',
        surfaceHex: '#110e22',
        fxMode: 'prism',
        themeKey: 'custom5-beam-drift',
        bannerSat: 1.06,
        bannerContrast: 1.04,
        bannerHueDeg: -6,
        scanlineBase: 0.08,
        chromaBase: 0.5,
        shimmerSec: 7.4,
      };
    }
    if (t >= 26.27) {
      return {
        primaryHex: '#ff58c8',
        secondaryHex: '#52e6ff',
        surfaceHex: '#160d24',
        fxMode: 'prism',
        themeKey: 'custom5-drop1',
        bannerSat: 1.16,
        bannerContrast: 1.07,
        bannerHueDeg: 6,
        scanlineBase: 0.11,
        chromaBase: 0.95,
        shimmerSec: 5.2,
      };
    }
    return {
      primaryHex: '#5ee2ff',
      secondaryHex: '#cf8aff',
      surfaceHex: '#100d20',
      fxMode: 'prism',
      themeKey: 'custom5-prelude',
      bannerSat: 1.05,
      bannerContrast: 1.04,
      bannerHueDeg: -4,
      scanlineBase: 0.07,
      chromaBase: 0.4,
      shimmerSec: 8.2,
    };
  }

  if (trackId === 'custom4') {
    if (t >= 87.771 && t <= 112.457) {
      return {
        primaryHex: '#b4bcc8',
        secondaryHex: '#7d8594',
        surfaceHex: '#111216',
        fxMode: 'mono',
        themeKey: 'custom4-hollow-drain',
        bannerSat: 0.12,
        bannerContrast: 1.16,
        bannerHueDeg: 0,
        scanlineBase: 0.09,
        chromaBase: 0.1,
        shimmerSec: 11.0,
      };
    }
    if (t >= 117.943) {
      return {
        primaryHex: '#ff6454',
        secondaryHex: '#f5c26b',
        surfaceHex: '#1b1110',
        fxMode: 'overdrive',
        themeKey: 'custom4-boss-awakened',
        bannerSat: 1.15,
        bannerContrast: 1.1,
        bannerHueDeg: -14,
        scanlineBase: 0.1,
        chromaBase: 1.15,
        shimmerSec: 4.8,
      };
    }
    if (t >= 45.943) {
      return {
        primaryHex: '#f08650',
        secondaryHex: '#64ecec',
        surfaceHex: '#19120f',
        fxMode: 'glitch',
        themeKey: 'custom4-be-afraid',
        bannerSat: 1.12,
        bannerContrast: 1.1,
        bannerHueDeg: -12,
        scanlineBase: 0.16,
        chromaBase: 1.35,
        shimmerSec: 5.0,
      };
    }
    return {
      primaryHex: '#f0b65e',
      secondaryHex: '#68e2e6',
      surfaceHex: '#18130e',
      fxMode: 'ember',
      themeKey: 'custom4-sanctuary-gold',
      bannerSat: 1.06,
      bannerContrast: 1.05,
      bannerHueDeg: -10,
      scanlineBase: 0.05,
      chromaBase: 0.35,
      shimmerSec: 7.8,
    };
  }

  if (trackId === 'custom3') {
    if (t >= 128.0) {
      return {
        primaryHex: '#bcc2cc',
        secondaryHex: '#848b99',
        surfaceHex: '#111217',
        fxMode: 'mono',
        themeKey: 'custom3-end-reel',
        bannerSat: 0.14,
        bannerContrast: 1.12,
        bannerHueDeg: 0,
        scanlineBase: 0.08,
        chromaBase: 0.05,
        shimmerSec: 11.5,
      };
    }
    if (t >= 91.429) {
      return {
        primaryHex: '#ff6c68',
        secondaryHex: '#68dcff',
        surfaceHex: '#17101c',
        fxMode: 'overdrive',
        themeKey: 'custom3-overdrive',
        bannerSat: 1.16,
        bannerContrast: 1.09,
        bannerHueDeg: -8,
        scanlineBase: 0.12,
        chromaBase: 1.1,
        shimmerSec: 4.6,
      };
    }
    if (t >= 73.143) {
      return {
        primaryHex: '#f2c074',
        secondaryHex: '#9ec8ff',
        surfaceHex: '#15121d',
        fxMode: 'ember',
        themeKey: 'custom3-lucid-reprise',
        bannerSat: 1.04,
        bannerContrast: 1.03,
        bannerHueDeg: -6,
        scanlineBase: 0.05,
        chromaBase: 0.2,
        shimmerSec: 7.6,
      };
    }
    if (t >= 54.857) {
      return {
        primaryHex: '#ff6482',
        secondaryHex: '#5ee8e0',
        surfaceHex: '#15101d',
        fxMode: 'glitch',
        themeKey: 'custom3-glitch-stutter',
        bannerSat: 1.14,
        bannerContrast: 1.12,
        bannerHueDeg: 4,
        scanlineBase: 0.17,
        chromaBase: 1.45,
        shimmerSec: 4.5,
      };
    }
    if (t >= 27.429 && t < 36.571) {
      return {
        primaryHex: '#9ebcff',
        secondaryHex: '#f2d6b6',
        surfaceHex: '#101423',
        fxMode: 'frost',
        themeKey: 'custom3-liquid-strings',
        bannerSat: 0.96,
        bannerContrast: 1.02,
        bannerHueDeg: -10,
        scanlineBase: 0.04,
        chromaBase: 0.15,
        shimmerSec: 8.8,
      };
    }
    if (t >= 18.286) {
      return {
        primaryHex: '#f29a5e',
        secondaryHex: '#66d6ff',
        surfaceHex: '#16111e',
        fxMode: 'overdrive',
        themeKey: 'custom3-breakcore-drop',
        bannerSat: 1.12,
        bannerContrast: 1.07,
        bannerHueDeg: -6,
        scanlineBase: 0.1,
        chromaBase: 0.85,
        shimmerSec: 5.4,
      };
    }
    return {
      primaryHex: '#70d8ff',
      secondaryHex: '#cadfff',
      surfaceHex: '#0e1422',
      fxMode: 'frost',
      themeKey: 'custom3-signal-intro',
      bannerSat: 1.0,
      bannerContrast: 1.04,
      bannerHueDeg: -12,
      scanlineBase: 0.07,
      chromaBase: 0.3,
      shimmerSec: 8.0,
    };
  }

  if (trackId === 'custom2') {
    if (t >= 27.5 && t < 52.5) {
      return {
        primaryHex: '#f5a858',
        secondaryHex: '#78d2ff',
        surfaceHex: '#171217',
        fxMode: 'ember',
        themeKey: 'custom2-ignition',
        bannerSat: 1.14,
        bannerContrast: 1.08,
        bannerHueDeg: -10,
        scanlineBase: 0.06,
        chromaBase: 0.55,
        shimmerSec: 5.8,
      };
    }
    if (t >= 74.2 && t < 96.2) {
      return {
        primaryHex: '#e69cbe',
        secondaryHex: '#9ad0f5',
        surfaceHex: '#151120',
        fxMode: 'porcelain',
        themeKey: 'custom2-fading-spring',
        bannerSat: 1.02,
        bannerContrast: 1.03,
        bannerHueDeg: 4,
        scanlineBase: 0.04,
        chromaBase: 0.2,
        shimmerSec: 8.6,
      };
    }
    if (t >= 96.2 && t < 163.0) {
      return {
        primaryHex: '#9c92ff',
        secondaryHex: '#6ee4f8',
        surfaceHex: '#0f1324',
        fxMode: 'prism',
        themeKey: 'custom2-become-one',
        bannerSat: 1.08,
        bannerContrast: 1.05,
        bannerHueDeg: -8,
        scanlineBase: 0.06,
        chromaBase: 0.45,
        shimmerSec: 6.8,
      };
    }
    return {
      primaryHex: '#7cd4ff',
      secondaryHex: '#cbeaff',
      surfaceHex: '#0d1524',
      fxMode: 'frost',
      themeKey: 'custom2-orbital-frost',
      bannerSat: 0.98,
      bannerContrast: 1.04,
      bannerHueDeg: -14,
      scanlineBase: 0.05,
      chromaBase: 0.2,
      shimmerSec: 8.5,
    };
  }

  if (trackId === 'custom') {
    if (t >= 280.0) {
      return {
        primaryHex: '#e8aa7a',
        secondaryHex: '#b890e8',
        surfaceHex: '#16111e',
        fxMode: 'ember',
        themeKey: 'custom-tape-stop',
        bannerSat: 0.92,
        bannerContrast: 1.03,
        bannerHueDeg: -6,
        scanlineBase: 0.07,
        chromaBase: 0.25,
        shimmerSec: 9.8,
      };
    }
    if ((t >= 46.2 && t < 87.6) || (t >= 139.0 && t < 152.0) || (t >= 176.0 && t < 238.5)) {
      return {
        primaryHex: '#ff4882',
        secondaryHex: '#6ce2ff',
        surfaceHex: '#190d1f',
        fxMode: t >= 196.8 ? 'glitch' : 'overdrive',
        themeKey: t >= 196.8 ? 'custom-600bpm' : 'custom-assault',
        bannerSat: 1.18,
        bannerContrast: 1.12,
        bannerHueDeg: 8,
        scanlineBase: 0.15,
        chromaBase: t >= 196.8 ? 1.55 : 1.05,
        shimmerSec: 4.3,
      };
    }
    if (t >= 152.0 && t < 155.8) {
      return {
        primaryHex: '#8cd8ff',
        secondaryHex: '#d4b4ff',
        surfaceHex: '#101424',
        fxMode: 'frost',
        themeKey: 'custom-cradle',
        bannerSat: 0.96,
        bannerContrast: 1.03,
        bannerHueDeg: -10,
        scanlineBase: 0.04,
        chromaBase: 0.15,
        shimmerSec: 9.0,
      };
    }
    if ((t >= 25.8 && t < 46.2) || (t >= 119.0 && t < 139.0) || (t >= 155.8 && t < 176.0) || (t >= 238.5 && t < 280.0)) {
      return {
        primaryHex: '#5ce0ff',
        secondaryHex: '#ff6ac8',
        surfaceHex: '#111024',
        fxMode: 'prism',
        themeKey: 'custom-hypertrance-drop',
        bannerSat: 1.15,
        bannerContrast: 1.08,
        bannerHueDeg: -4,
        scanlineBase: 0.1,
        chromaBase: 0.9,
        shimmerSec: 5.0,
      };
    }
    return {
      primaryHex: '#cc92ff',
      secondaryHex: '#74e6ff',
      surfaceHex: '#141024',
      fxMode: 'prism',
      themeKey: 'custom-euphoria',
      bannerSat: 1.06,
      bannerContrast: 1.04,
      bannerHueDeg: 0,
      scanlineBase: 0.06,
      chromaBase: 0.35,
      shimmerSec: 7.5,
    };
  }

  if (trackId === 'huntress') {
    if (t >= 229.04) {
      return {
        primaryHex: '#ecb88e',
        secondaryHex: '#bda2f7',
        surfaceHex: '#16111c',
        fxMode: 'ember',
        themeKey: 'huntress-reunion',
        bannerSat: 1.04,
        bannerContrast: 1.04,
        bannerHueDeg: -6,
        scanlineBase: 0.04,
        chromaBase: 0.25,
        shimmerSec: 8.2,
      };
    }
    if (t >= 176.29) {
      return {
        primaryHex: '#f0a25e',
        secondaryHex: '#e0667c',
        surfaceHex: '#1a1115',
        fxMode: 'ember',
        themeKey: 'huntress-ember',
        bannerSat: 1.08,
        bannerContrast: 1.06,
        bannerHueDeg: -10,
        scanlineBase: 0.05,
        chromaBase: 0.4,
        shimmerSec: 7.2,
      };
    }
    if (t >= 120.5) {
      return {
        primaryHex: '#96daf7',
        secondaryHex: '#f0d6bc',
        surfaceHex: '#0f1726',
        fxMode: 'frost',
        themeKey: 'huntress-soft-snow',
        bannerSat: 0.94,
        bannerContrast: 1.03,
        bannerHueDeg: -12,
        scanlineBase: 0.04,
        chromaBase: 0.15,
        shimmerSec: 9.0,
      };
    }
    if (t >= 91.92) {
      return {
        primaryHex: '#e25678',
        secondaryHex: '#9482d4',
        surfaceHex: '#190f18',
        fxMode: 'glitch',
        themeKey: 'huntress-nightmares',
        bannerSat: 1.08,
        bannerContrast: 1.1,
        bannerHueDeg: 6,
        scanlineBase: 0.13,
        chromaBase: 0.95,
        shimmerSec: 5.8,
      };
    }
    return {
      primaryHex: '#92aef8',
      secondaryHex: '#cbb8f8',
      surfaceHex: '#101424',
      fxMode: 'frost',
      themeKey: 'huntress-nocturne',
      bannerSat: 0.96,
      bannerContrast: 1.04,
      bannerHueDeg: -10,
      scanlineBase: 0.05,
      chromaBase: 0.2,
      shimmerSec: 8.6,
    };
  }

  // Default: Chapter 0 · Merry Go Round (carousel)
  if (t >= 212.0) {
    return {
      primaryHex: '#f2cb80',
      secondaryHex: '#92d6ff',
      surfaceHex: '#15131f',
      fxMode: 'ember',
      themeKey: 'carousel-awake',
      bannerSat: 1.06,
      bannerContrast: 1.04,
      bannerHueDeg: -8,
      scanlineBase: 0.03,
      chromaBase: 0.15,
      shimmerSec: 8.4,
    };
  }
  if (isDrained || t >= 156.02) {
    return {
      primaryHex: '#c85870',
      secondaryHex: '#909bb0',
      surfaceHex: '#120e18',
      fxMode: t >= 172.2 ? 'glitch' : 'mono',
      themeKey: 'carousel-drained',
      bannerSat: 0.34,
      bannerContrast: 1.12,
      bannerHueDeg: 0,
      scanlineBase: 0.14,
      chromaBase: t >= 172.2 ? 1.1 : 0.35,
      shimmerSec: 10.5,
    };
  }
  if (act >= 4) {
    return {
      primaryHex: '#e4567a',
      secondaryHex: '#98c4f4',
      surfaceHex: '#190e1a',
      fxMode: 'glitch',
      themeKey: 'carousel-plea',
      bannerSat: 1.06,
      bannerContrast: 1.08,
      bannerHueDeg: 6,
      scanlineBase: 0.12,
      chromaBase: 0.85,
      shimmerSec: 5.8,
    };
  }
  if (act === 3) {
    return {
      primaryHex: '#cb8ef5',
      secondaryHex: '#e67498',
      surfaceHex: '#160f22',
      fxMode: 'porcelain',
      themeKey: 'carousel-vertigo',
      bannerSat: 1.04,
      bannerContrast: 1.05,
      bannerHueDeg: 4,
      scanlineBase: 0.06,
      chromaBase: 0.35,
      shimmerSec: 6.8,
    };
  }
  return {
    primaryHex: '#d8b0f6',
    secondaryHex: '#f0d4a0',
    surfaceHex: '#130e20',
    fxMode: 'porcelain',
    themeKey: 'carousel-porcelain',
    bannerSat: 1.0,
    bannerContrast: 1.02,
    bannerHueDeg: 0,
    scanlineBase: 0.03,
    chromaBase: 0.08,
    shimmerSec: 8.8,
  };
}

interface FilterOpticalProfile {
  primaryHex: string;
  secondaryHex: string;
  blend: number;
  fxMode?: BioCardFxMode;
  halationRgb: string;
  halationBoost: number;
  grainBoost: number;
  fadeBoost: number;
  glassBlurPx: number;
  trackingBase: number;
  scanlineAdd?: number;
  chromaAdd?: number;
  satMult?: number;
  cardContrast?: number;
  cardSaturate?: number;
  cardSepia?: number;
  cardGrayscale?: number;
  cardBrightness?: number;
  tempTintRgba?: string;
}

const FILTER_OPTICAL_PROFILES: Record<string, FilterOpticalProfile> = {
  kodak2383: {
    primaryHex: '#f0bc74',
    secondaryHex: '#7ac4d4',
    blend: 0.45,
    fxMode: 'ember',
    halationRgb: '246, 186, 102',
    halationBoost: 0.46,
    grainBoost: 0.14,
    fadeBoost: 0.04,
    glassBlurPx: 11,
    trackingBase: 0,
    cardContrast: 1.07,
    cardSaturate: 1.09,
    tempTintRgba: 'rgba(244, 188, 104, 0.07)',
  },
  eterna: {
    primaryHex: '#9cc4bc',
    secondaryHex: '#d6c8b2',
    blend: 0.45,
    fxMode: 'porcelain',
    halationRgb: '188, 220, 212',
    halationBoost: 0.34,
    grainBoost: 0.09,
    fadeBoost: 0.11,
    glassBlurPx: 12,
    trackingBase: 0,
    cardContrast: 0.96,
    cardSaturate: 0.86,
    tempTintRgba: 'rgba(154, 198, 192, 0.06)',
  },
  cinestill: {
    primaryHex: '#ff6454',
    secondaryHex: '#4ee2ec',
    blend: 0.56,
    fxMode: 'prism',
    halationRgb: '255, 72, 54',
    halationBoost: 0.78,
    grainBoost: 0.13,
    fadeBoost: 0.05,
    glassBlurPx: 12,
    trackingBase: 0.16,
    scanlineAdd: 0.04,
    chromaAdd: 0.35,
    cardContrast: 1.06,
    cardSaturate: 1.14,
    tempTintRgba: 'rgba(64, 210, 224, 0.06)',
  },
  bleach: {
    primaryHex: '#c2ccd8',
    secondaryHex: '#8894a6',
    blend: 0.65,
    fxMode: 'mono',
    halationRgb: '214, 224, 238',
    halationBoost: 0.32,
    grainBoost: 0.17,
    fadeBoost: 0.02,
    glassBlurPx: 8,
    trackingBase: 0.12,
    satMult: 0.42,
    cardContrast: 1.18,
    cardSaturate: 0.44,
    cardBrightness: 1.02,
    tempTintRgba: 'rgba(196, 210, 228, 0.06)',
  },
  archival: {
    primaryHex: '#deb882',
    secondaryHex: '#a49074',
    blend: 0.62,
    fxMode: 'ember',
    halationRgb: '226, 178, 114',
    halationBoost: 0.44,
    grainBoost: 0.22,
    fadeBoost: 0.16,
    glassBlurPx: 10,
    trackingBase: 0.08,
    satMult: 0.68,
    scanlineAdd: 0.06,
    cardContrast: 0.96,
    cardSaturate: 0.78,
    cardSepia: 0.32,
    tempTintRgba: 'rgba(218, 172, 110, 0.10)',
  },
  cinema: {
    primaryHex: '#d8b0f6',
    secondaryHex: '#f0cc96',
    blend: 0.18,
    halationRgb: '234, 198, 255',
    halationBoost: 0.32,
    grainBoost: 0.08,
    fadeBoost: 0.04,
    glassBlurPx: 10,
    trackingBase: 0,
    cardContrast: 1.03,
    cardSaturate: 1.04,
  },
  lilac: {
    primaryHex: '#d8a6f8',
    secondaryHex: '#f0b8dc',
    blend: 0.52,
    fxMode: 'porcelain',
    halationRgb: '218, 166, 252',
    halationBoost: 0.44,
    grainBoost: 0.06,
    fadeBoost: 0.05,
    glassBlurPx: 12,
    trackingBase: 0,
    cardContrast: 1.02,
    cardSaturate: 1.08,
    tempTintRgba: 'rgba(212, 158, 248, 0.07)',
  },
  nocturne: {
    primaryHex: '#84a4f6',
    secondaryHex: '#b4a0e8',
    blend: 0.52,
    fxMode: 'frost',
    halationRgb: '126, 164, 248',
    halationBoost: 0.42,
    grainBoost: 0.08,
    fadeBoost: 0.04,
    glassBlurPx: 12,
    trackingBase: 0,
    cardContrast: 1.05,
    cardSaturate: 0.94,
    tempTintRgba: 'rgba(92, 132, 232, 0.08)',
  },
  frost: {
    primaryHex: '#7cd8ff',
    secondaryHex: '#d8f4ff',
    blend: 0.64,
    fxMode: 'frost',
    halationRgb: '142, 224, 255',
    halationBoost: 0.62,
    grainBoost: 0.05,
    fadeBoost: 0.08,
    glassBlurPx: 16,
    trackingBase: 0.22,
    cardContrast: 1.04,
    cardSaturate: 0.92,
    cardBrightness: 1.04,
    tempTintRgba: 'rgba(128, 218, 255, 0.11)',
  },
  dream: {
    primaryHex: '#ebb8f6',
    secondaryHex: '#fae0be',
    blend: 0.55,
    fxMode: 'porcelain',
    halationRgb: '246, 206, 255',
    halationBoost: 0.74,
    grainBoost: 0.06,
    fadeBoost: 0.13,
    glassBlurPx: 15,
    trackingBase: 0.18,
    cardContrast: 0.95,
    cardSaturate: 1.06,
    cardBrightness: 1.04,
    tempTintRgba: 'rgba(244, 208, 252, 0.09)',
  },
  velvet: {
    primaryHex: '#e45c86',
    secondaryHex: '#b680e6',
    blend: 0.54,
    fxMode: 'ember',
    halationRgb: '234, 86, 132',
    halationBoost: 0.54,
    grainBoost: 0.1,
    fadeBoost: 0.06,
    glassBlurPx: 11,
    trackingBase: 0,
    cardContrast: 1.08,
    cardSaturate: 1.12,
    tempTintRgba: 'rgba(218, 68, 118, 0.08)',
  },
  porcelain: {
    primaryHex: '#e4d6f4',
    secondaryHex: '#eed4a8',
    blend: 0.32,
    fxMode: 'porcelain',
    halationRgb: '238, 224, 248',
    halationBoost: 0.28,
    grainBoost: 0.04,
    fadeBoost: 0.04,
    glassBlurPx: 11,
    trackingBase: 0,
    cardContrast: 1.01,
    cardSaturate: 1.0,
  },
  mono: {
    primaryHex: '#c6ccd6',
    secondaryHex: '#848c9a',
    blend: 0.88,
    fxMode: 'mono',
    halationRgb: '214, 220, 232',
    halationBoost: 0.26,
    grainBoost: 0.16,
    fadeBoost: 0.06,
    glassBlurPx: 10,
    trackingBase: 0,
    satMult: 0.08,
    cardContrast: 1.14,
    cardGrayscale: 0.96,
    tempTintRgba: 'rgba(210, 216, 228, 0.04)',
  },
  vhs: {
    primaryHex: '#ff6c8c',
    secondaryHex: '#5ef0e4',
    blend: 0.58,
    fxMode: 'glitch',
    halationRgb: '255, 88, 132',
    halationBoost: 0.46,
    grainBoost: 0.22,
    fadeBoost: 0.09,
    glassBlurPx: 9,
    trackingBase: 0.44,
    scanlineAdd: 0.16,
    chromaAdd: 0.95,
    cardContrast: 1.08,
    cardSaturate: 1.16,
    tempTintRgba: 'rgba(255, 92, 146, 0.07)',
  },
  glitch: {
    primaryHex: '#ff4a82',
    secondaryHex: '#4ef6f2',
    blend: 0.62,
    fxMode: 'glitch',
    halationRgb: '82, 244, 242',
    halationBoost: 0.48,
    grainBoost: 0.14,
    fadeBoost: 0.02,
    glassBlurPx: 8,
    trackingBase: 0.42,
    scanlineAdd: 0.14,
    chromaAdd: 1.25,
    cardContrast: 1.14,
    cardSaturate: 1.18,
    tempTintRgba: 'rgba(72, 240, 240, 0.07)',
  },
  overdrive: {
    primaryHex: '#ff5c6c',
    secondaryHex: '#64deff',
    blend: 0.56,
    fxMode: 'overdrive',
    halationRgb: '255, 92, 112',
    halationBoost: 0.58,
    grainBoost: 0.11,
    fadeBoost: 0.02,
    glassBlurPx: 9,
    trackingBase: 0.24,
    chromaAdd: 0.72,
    cardContrast: 1.12,
    cardSaturate: 1.16,
    tempTintRgba: 'rgba(255, 84, 112, 0.08)',
  },
  dawn: {
    primaryHex: '#f4c07e',
    secondaryHex: '#e6a0c8',
    blend: 0.5,
    fxMode: 'ember',
    halationRgb: '248, 194, 124',
    halationBoost: 0.54,
    grainBoost: 0.07,
    fadeBoost: 0.08,
    glassBlurPx: 12,
    trackingBase: 0,
    cardContrast: 1.01,
    cardSaturate: 1.06,
    tempTintRgba: 'rgba(248, 192, 128, 0.08)',
  },
};

/**
 * Computes the complete live bio card visual synchronization AND dedicated optical filter
 * reaction payload (colors, surface tint, ECG RGB, card-specific lens CSS filter, halation,
 * 24fps card grain, matte fade, glass frost blur, and VHS/glitch tracking sweep).
 */
export function computeBioCardSyncState(input: BioCardSyncInput): BioCardSyncState {
  const bass = clamp01(Number.isFinite(input.bass) ? input.bass : 0);
  const beatPulse = clamp01(Number.isFinite(input.beatPulse) ? (input.beatPulse as number) : bass);
  const base = resolveTrackBioPalette(input.trackId, input.act, input.songTimeSec, Boolean(input.isDrained));

  const cardFilterMode: BioCardFilterMode = isBioCardFilterMode(input.cardFilterMode)
    ? input.cardFilterMode
    : 'sync';
  const isBypass = Boolean(input.bypass);
  const isCardFilterOff = isBypass || cardFilterMode === 'off';

  const optIntensity = isCardFilterOff
    ? 0
    : clamp(Number.isFinite(input.opticalIntensity) ? (input.opticalIntensity as number) : 1, 0, 1.25);
  const optHalation = isCardFilterOff
    ? 0
    : clamp(Number.isFinite(input.opticalHalation) ? (input.opticalHalation as number) : 0.55, 0, 1.2);
  const optGrain = isCardFilterOff
    ? 0
    : clamp(Number.isFinite(input.opticalGrain) ? (input.opticalGrain as number) : 0.35, 0, 1);
  const optWarmth = isCardFilterOff
    ? 0
    : clamp(Number.isFinite(input.opticalWarmth) ? (input.opticalWarmth as number) : 0, -1, 1);
  const optFade = isCardFilterOff
    ? 0
    : clamp(Number.isFinite(input.opticalFade) ? (input.opticalFade as number) : 0.12, 0, 0.6);
  const enableGlow = !isCardFilterOff && input.enableGlow !== false;
  const enableAnalog = !isCardFilterOff && input.enableAnalog !== false;

  const manualStageFilter = (input.filterMode || 'auto').toLowerCase();
  const stageEffectiveFilter = (input.effectiveFilter || '').toLowerCase();

  // Determine which optical filter drives the card's dedicated reaction:
  // - 'off' / bypass -> 'none' (raw ungraded card)
  // - explicit independent cardFilterMode -> uses that exact card filter
  // - 'sync' -> uses manual stage Look if chosen, else follows active scene's effectiveFilter
  let resolvedCardFilter = 'none';
  let isIndependentOrManualFilter = false;
  if (!isCardFilterOff) {
    if (cardFilterMode !== 'sync') {
      resolvedCardFilter = cardFilterMode;
      isIndependentOrManualFilter = true;
    } else if (manualStageFilter !== 'auto' && FILTER_OPTICAL_PROFILES[manualStageFilter]) {
      resolvedCardFilter = manualStageFilter;
      isIndependentOrManualFilter = true;
    } else if (stageEffectiveFilter && FILTER_OPTICAL_PROFILES[stageEffectiveFilter]) {
      resolvedCardFilter = stageEffectiveFilter;
    }
  }

  let primaryRgb = parseHexRgb(base.primaryHex);
  let secondaryRgb = parseHexRgb(base.secondaryHex);
  let surfaceRgb = parseHexRgb(base.surfaceHex);
  let fxMode: BioCardFxMode = base.fxMode;
  let bannerSat = base.bannerSat;
  let scanlineBase = base.scanlineBase;
  let chromaBase = base.chromaBase;

  const profile = resolvedCardFilter !== 'none' ? FILTER_OPTICAL_PROFILES[resolvedCardFilter] : undefined;
  const strength = clamp01(optIntensity / 1.0);

  if (profile && strength > 0.01) {
    // Independent or manual filter blends strongly into the card palette; auto-synced effective filter blends subtly so track identity shines
    const colorBlend = (isIndependentOrManualFilter ? profile.blend : profile.blend * 0.28) * strength;
    primaryRgb = mixRgb(primaryRgb, parseHexRgb(profile.primaryHex), colorBlend);
    secondaryRgb = mixRgb(secondaryRgb, parseHexRgb(profile.secondaryHex), colorBlend);
    surfaceRgb = mixRgb(surfaceRgb, mixRgb({ r: 14, g: 13, b: 19 }, primaryRgb, 0.14), colorBlend * 0.62);
    if (isIndependentOrManualFilter && profile.fxMode) fxMode = profile.fxMode;
    if (isIndependentOrManualFilter && typeof profile.satMult === 'number') {
      bannerSat = bannerSat + (bannerSat * profile.satMult - bannerSat) * strength;
    }
    if (typeof profile.scanlineAdd === 'number') {
      scanlineBase += profile.scanlineAdd * (isIndependentOrManualFilter ? 1 : 0.45) * strength;
    }
    if (typeof profile.chromaAdd === 'number') {
      chromaBase += profile.chromaAdd * (isIndependentOrManualFilter ? 1 : 0.45) * strength;
    }
  }

  // Apply warmth slider shift (-1 cool moonlight <-> +1 warm amber) directly into card accents
  if (Math.abs(optWarmth) > 0.02) {
    const tempTarget = optWarmth > 0 ? { r: 248, g: 186, b: 110 } : { r: 112, g: 204, b: 255 };
    primaryRgb = mixRgb(primaryRgb, tempTarget, Math.abs(optWarmth) * 0.34);
  }

  // Subtle reactive pulse toward secondary accent on strong bass hits
  const reactivePrimary = mixRgb(primaryRgb, secondaryRgb, beatPulse * 0.22);
  const statusTextRgb = liftForLegibility(mixRgb(reactivePrimary, { r: 248, g: 244, b: 255 }, 0.36), 178);
  const whisperRgb = liftForLegibility(mixRgb(reactivePrimary, { r: 236, g: 230, b: 244 }, 0.44), 166);

  const primaryStr = rgbToTupleStr(reactivePrimary);
  const secondaryStr = rgbToTupleStr(secondaryRgb);
  const surfaceStr = rgbToTupleStr(surfaceRgb);

  const climaxBoost = input.isClimaxCut ? 0.14 : 0;
  const beatGlow = clamp01(0.18 + bass * 0.56 + beatPulse * 0.24 + climaxBoost);
  const auraBlurPx = Math.round(clamp(26 + bass * 34 + (input.isClimaxCut ? 8 : 0), 22, 68));
  const auraAlpha = clamp(0.14 + bass * 0.26 + climaxBoost * 0.4, 0.12, 0.48);
  const seamAlpha = clamp(0.24 + bass * 0.42 + climaxBoost * 0.3, 0.2, 0.78);
  const borderAlpha = clamp(0.24 + bass * 0.26, 0.2, 0.62);
  const innerBorderAlpha = clamp(0.12 + bass * 0.16, 0.1, 0.34);

  const chromaPx = isCardFilterOff
    ? 0
    : Number(
        clamp(
          chromaBase * (0.45 + beatPulse * 0.95) + (fxMode === 'glitch' || fxMode === 'overdrive' ? bass * 0.65 : 0),
          0,
          2.4,
        ).toFixed(2),
      );
  const scanlineOpacity = isCardFilterOff || !enableAnalog
    ? 0
    : Number(clamp(scanlineBase + bass * 0.04, 0, 0.26).toFixed(3));
  const shimmerSpeedSec = Number(clamp(base.shimmerSec / (1 + bass * 0.28), 3.2, 12.0).toFixed(2));

  // Dedicated card optical CSS filter string (applied cleanly without blurring text)
  let cardFilterCss = 'none';
  if (!isCardFilterOff && strength > 0.02) {
    const parts: string[] = [];
    const targetContrast = profile?.cardContrast ?? 1;
    const contrast = 1 + (targetContrast - 1) * strength;
    if (Math.abs(contrast - 1) > 0.015) parts.push(`contrast(${contrast.toFixed(2)})`);

    const targetSat = profile?.cardSaturate ?? 1;
    const saturate = 1 + (targetSat - 1) * strength;
    if (Math.abs(saturate - 1) > 0.02) parts.push(`saturate(${saturate.toFixed(2)})`);

    const targetBright = profile?.cardBrightness ?? 1;
    const brightness = 1 + (targetBright - 1) * strength;
    if (Math.abs(brightness - 1) > 0.015) parts.push(`brightness(${brightness.toFixed(2)})`);

    const sepia = clamp((profile?.cardSepia ?? 0) * strength + (optWarmth > 0 ? optWarmth * 0.14 : 0), 0, 0.55);
    if (sepia > 0.02) parts.push(`sepia(${sepia.toFixed(2)})`);

    const grayscale = clamp((profile?.cardGrayscale ?? 0) * strength, 0, 1);
    if (grayscale > 0.02) parts.push(`grayscale(${grayscale.toFixed(2)})`);

    const hueShift = Math.round(optWarmth * -12);
    if (Math.abs(hueShift) >= 2) parts.push(`hue-rotate(${hueShift}deg)`);

    if (parts.length > 0) cardFilterCss = parts.join(' ');
  }

  // Dedicated card halation, 24fps film grain, matte black fade, frost glass blur & VHS/glitch sweep
  const halationScale = enableGlow ? (0.35 + optHalation * 0.72) * optIntensity : 0;
  const cardHalationOpacity = isCardFilterOff || !enableGlow
    ? 0
    : Number(clamp(((profile?.halationBoost ?? 0.24) + bass * 0.22) * halationScale, 0, 0.85).toFixed(3));
  const cardHalationRgb = profile?.halationRgb ?? primaryStr;

  const cardGrainOpacity = isCardFilterOff || !enableAnalog
    ? 0
    : Number(clamp(((profile?.grainBoost ?? 0.06) + optGrain * 0.22) * optIntensity, 0, 0.28).toFixed(3));

  const cardFadeOpacity = isCardFilterOff
    ? 0
    : Number(clamp(((profile?.fadeBoost ?? 0.02) + optFade * 0.28) * optIntensity, 0, 0.26).toFixed(3));

  const cardGlassBlurPx = isCardFilterOff
    ? 10
    : Math.round(clamp(10 + ((profile?.glassBlurPx ?? 10) - 10) * strength, 6, 18));

  const cardTrackingOpacity = isCardFilterOff || !enableAnalog
    ? 0
    : Number(clamp(((profile?.trackingBase ?? 0) + (resolvedCardFilter === 'vhs' || resolvedCardFilter === 'glitch' ? bass * 0.14 : 0)) * optIntensity, 0, 0.55).toFixed(3));

  // Color temperature / filter glass glaze
  let cardTempTint = 'transparent';
  if (!isCardFilterOff) {
    if (Math.abs(optWarmth) > 0.06) {
      cardTempTint = optWarmth > 0
        ? `rgba(248, 182, 98, ${(Math.abs(optWarmth) * 0.13).toFixed(3)})`
        : `rgba(98, 198, 255, ${(Math.abs(optWarmth) * 0.13).toFixed(3)})`;
    } else if (profile?.tempTintRgba && strength > 0.15) {
      cardTempTint = profile.tempTintRgba;
    }
  }

  const satClamped = clamp(bannerSat, 0.08, 1.28);
  const contrastClamped = clamp(base.bannerContrast + (input.isClimaxCut ? 0.04 : 0), 0.92, 1.22);
  const bannerFilter = input.isDrained
    ? `grayscale(0.84) contrast(${contrastClamped.toFixed(2)}) brightness(0.80)`
    : `saturate(${satClamped.toFixed(2)}) contrast(${contrastClamped.toFixed(2)}) hue-rotate(${Math.round(base.bannerHueDeg)}deg)`;

  return {
    themeKey: resolvedCardFilter !== 'none' ? `${base.themeKey}+${resolvedCardFilter}` : base.themeKey,
    fxMode,
    cardFilterId: resolvedCardFilter,
    primaryHex: rgbToHex(reactivePrimary),
    secondaryHex: rgbToHex(secondaryRgb),
    primaryRgb: primaryStr,
    secondaryRgb: secondaryStr,
    surfaceRgb: surfaceStr,
    surfaceBg: `rgba(${surfaceStr}, ${input.isDrained ? '0.90' : '0.84'})`,
    borderColor: `rgba(${primaryStr}, ${borderAlpha.toFixed(2)})`,
    innerBorderColor: `rgba(${secondaryStr}, ${innerBorderAlpha.toFixed(2)})`,
    auraColor: `rgba(${primaryStr}, ${auraAlpha.toFixed(2)})`,
    auraBlurPx,
    seamColor: `rgba(${primaryStr}, ${seamAlpha.toFixed(2)})`,
    avatarRingColor: `rgba(${primaryStr}, ${clamp(0.42 + bass * 0.36, 0.36, 0.84).toFixed(2)})`,
    avatarGlowAlpha: Number(clamp(0.16 + bass * 0.34 + climaxBoost * 0.5, 0.14, 0.58).toFixed(2)),
    avatarPulseScale: Number((1 + bass * 0.075).toFixed(3)),
    statusBg: `rgba(${primaryStr}, ${clamp(0.12 + bass * 0.08, 0.1, 0.24).toFixed(2)})`,
    statusBorder: `rgba(${primaryStr}, ${clamp(0.32 + bass * 0.24, 0.26, 0.64).toFixed(2)})`,
    statusTextHex: rgbToHex(statusTextRgb),
    whisperColor: rgbToHex(whisperRgb),
    ecgRgb: primaryStr,
    chromaPx,
    scanlineOpacity,
    shimmerSpeedSec,
    bannerFilter,
    beatGlow: Number(beatGlow.toFixed(3)),
    cardFilterCss,
    cardHalationOpacity,
    cardHalationRgb,
    cardGrainOpacity,
    cardFadeOpacity,
    cardTempTint,
    cardGlassBlurPx,
    cardTrackingOpacity,
  };
}

const SCRAMBLE_GLYPHS = '·✦✧◦◇◆×+:-=/';

/**
 * Pure deterministic kinetic glyph-decode frame generator for short editorial bio text updates.
 * Preserves whitespace, punctuation, and Thai Unicode clusters cleanly without mangling diacritics.
 */
export function computeScrambleFrame(
  target: string,
  progress: number,
  options?: { isThai?: boolean; seed?: number },
): string {
  const p = clamp01(Number.isFinite(progress) ? progress : 1);
  if (p >= 1 || !target) return target;
  const isThai = Boolean(options?.isThai) || /[\u0E00-\u0E7F]/.test(target);
  if (isThai) {
    // Never scramble Thai vowel/tone combining marks — let CSS dissolve handle Thai cleanly.
    return target;
  }

  const len = target.length;
  const settledCount = Math.floor(p * len);
  const seed = Math.floor(options?.seed ?? 7);
  let out = '';

  for (let i = 0; i < len; i++) {
    const ch = target[i];
    if (i < settledCount || ch === ' ' || ch === '·' || ch === '—' || ch === ':' || ch === '.' || ch === '!' || ch === '?') {
      out += ch;
    } else if (i < settledCount + 4) {
      const idx = Math.abs((i * 13 + seed * 7 + Math.floor(p * 29)) % SCRAMBLE_GLYPHS.length);
      out += SCRAMBLE_GLYPHS[idx];
    } else {
      const idx = Math.abs((i * 5 + seed * 11 + Math.floor(p * 17)) % SCRAMBLE_GLYPHS.length);
      out += SCRAMBLE_GLYPHS[idx];
    }
  }
  return out;
}
