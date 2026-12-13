
export type QualityPreference = 'auto' | 'ultra' | 'balanced' | 'lite';
export type EffectiveQuality = 'ultra' | 'balanced' | 'lite';

export interface QualityEnvironment {
  prefersReducedMotion: boolean;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  saveData?: boolean;
  isCoarsePointer?: boolean;
}

export interface QualityProfile {
  preference: QualityPreference;
  effective: EffectiveQuality;
  maxDpr: number;
  max3dDpr: number;
  particleScale: number;
  enableAtmosphere: boolean;
  enableHeavyPostFx: boolean;
  enablePostFx3d: boolean;
  enableSpectrum: boolean;
  enableBackdropBlur: boolean;
  enableDecoFiligree: boolean;
  corridorFrameCount: number;
}

export interface QualityPresetOption {
  id: QualityPreference;
  label: string;
  hint: string;
}

export const QUALITY_PRESET_OPTIONS: readonly QualityPresetOption[] = [
  { id: 'auto', label: 'Auto', hint: 'Match device hardware & motion preference' },
  { id: 'ultra', label: 'Ultra', hint: 'Full DPR, 3D bloom & all particles' },
  { id: 'balanced', label: 'Balanced', hint: 'Smooth 60 FPS for laptops & phones' },
  { id: 'lite', label: 'Lite', hint: 'Low-GPU / battery-saving 1x render' },
];

export const QUALITY_STORAGE_KEY = 'neoditronix_quality_pref_v1';
export const KEEPSAKE_STORAGE_KEY = 'neoditronix_pinned_chibi_v1';
export const SUB_LANG_STORAGE_KEY = 'neoditronix_sub_lang_v1';

export type SubtitleLang = 'vi' | 'en';

/**
 * Resolves the effective rendering tier from user preference + device environment.
 * - `'lite'` for explicit `prefers-reduced-motion`, Save-Data, or severely constrained dual-core/2GB hardware
 * - `'balanced'` for mobile touchscreens or mid-range <=4-core / <=4GB devices
 * - `'ultra'` for full desktop GPUs
 */
export function resolveEffectiveQuality(
  preference: QualityPreference,
  env: QualityEnvironment,
): EffectiveQuality {
  if (preference === 'ultra') return 'ultra';
  if (preference === 'balanced') return 'balanced';
  if (preference === 'lite') return 'lite';

  if (env.prefersReducedMotion) return 'lite';
  if (env.saveData) return 'lite';

  const cores = typeof env.hardwareConcurrency === 'number' ? env.hardwareConcurrency : 8;
  const mem = typeof env.deviceMemory === 'number' ? env.deviceMemory : 8;
  if (cores <= 2 && mem <= 2) return 'lite';
  if (env.isCoarsePointer || cores <= 4 || mem <= 4) return 'balanced';

  return 'ultra';
}

export function buildQualityProfile(
  preference: QualityPreference,
  env: QualityEnvironment,
): QualityProfile {
  const effective = resolveEffectiveQuality(preference, env);
  if (effective === 'lite') {
    return {
      preference,
      effective,
      maxDpr: 0.85,
      max3dDpr: 0.85,
      particleScale: 0.3,
      enableAtmosphere: false,
      enableHeavyPostFx: false,
      enablePostFx3d: false,
      enableSpectrum: false,
      enableBackdropBlur: false,
      enableDecoFiligree: false,
      corridorFrameCount: 6,
    };
  }

  if (effective === 'balanced') {
    return {
      preference,
      effective,
      maxDpr: 1,
      max3dDpr: 1,
      particleScale: 0.45,
      enableAtmosphere: true,
      enableHeavyPostFx: false,
      enablePostFx3d: false,
      enableSpectrum: true,
      enableBackdropBlur: false,
      enableDecoFiligree: true,
      corridorFrameCount: 8,
    };
  }

  return {
    preference,
    effective,
    maxDpr: 1.75,
    max3dDpr: 1.5,
    particleScale: 1,
    enableAtmosphere: true,
    enableHeavyPostFx: true,
    enablePostFx3d: true,
    enableSpectrum: true,
    enableBackdropBlur: true,
    enableDecoFiligree: true,
    corridorFrameCount: 12,
  };
}

export function nextQualityPreference(current: QualityPreference): QualityPreference {
  if (current === 'auto') return 'ultra';
  if (current === 'ultra') return 'balanced';
  if (current === 'balanced') return 'lite';
  return 'auto';
}

export function formatQualityDockLabel(
  preference: QualityPreference,
  effective: EffectiveQuality,
): string {
  if (preference === 'auto') {
    return `Auto · ${effective}`;
  }
  if (preference === 'ultra') return 'Ultra';
  if (preference === 'balanced') return 'Balanced';
  return 'Lite';
}

export function detectBrowserQualityEnvironment(): QualityEnvironment {
  if (typeof window === 'undefined') {
    return { prefersReducedMotion: false };
  }
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return {
    prefersReducedMotion,
    isCoarsePointer,
    hardwareConcurrency: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    saveData: Boolean(nav.connection?.saveData),
  };
}

export function loadQualityPreference(storage?: Pick<Storage, 'getItem'> | null): QualityPreference {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const raw = store?.getItem(QUALITY_STORAGE_KEY);
    if (raw === 'auto' || raw === 'ultra' || raw === 'balanced' || raw === 'lite') return raw;
    if (raw === 'high') return 'ultra'; // Seamless migration from v1 'high'
  } catch {
    // Ignore storage restriction
  }
  return 'auto';
}

export function saveQualityPreference(
  pref: QualityPreference,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    store?.setItem(QUALITY_STORAGE_KEY, pref);
  } catch {
    // Ignore storage restriction
  }
}

export type StageTouchSwipeDirection = 'next' | 'prev' | null;

/**
 * Classifies a single-finger open-stage swipe gesture into episode navigation.
 * Requires decisive horizontal travel (>= 72px), strong horizontal dominance (|dx| > |dy| * 1.85),
 * and snappy flick timing (<= 520ms) so vertical scrolling or long-press inspect never triggers it.
 */
export function classifyStageTouchSwipe(
  dx: number,
  dy: number,
  durationMs: number,
): StageTouchSwipeDirection {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(durationMs)) return null;
  if (durationMs <= 0 || durationMs > 520) return null;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < 72) return null;
  if (absX <= absY * 1.85) return null;
  // Swipe left (dx < 0) advances to next episode; swipe right (dx > 0) goes to previous episode
  return dx < 0 ? 'next' : 'prev';
}

export function loadPinnedChibiId(
  validIds: readonly string[],
  storage?: Pick<Storage, 'getItem'> | null,
): string | null {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const raw = store?.getItem(KEEPSAKE_STORAGE_KEY);
    if (raw && validIds.includes(raw)) return raw;
  } catch {
    // Ignore storage restriction
  }
  return null;
}

export function savePinnedChibiId(
  id: string | null,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null,
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return;
    if (!id) {
      store.removeItem(KEEPSAKE_STORAGE_KEY);
    } else {
      store.setItem(KEEPSAKE_STORAGE_KEY, id);
    }
  } catch {
    // Ignore storage restriction
  }
}

export function loadSubtitleLang(storage?: Pick<Storage, 'getItem'> | null): SubtitleLang {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const raw = store?.getItem(SUB_LANG_STORAGE_KEY);
    if (raw === 'vi' || raw === 'en') return raw;
  } catch {
    // Ignore storage restriction
  }
  return 'vi';
}

export function saveSubtitleLang(
  lang: SubtitleLang,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    store?.setItem(SUB_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage restriction
  }
}

export const AUTO_PLAYLIST_STORAGE_KEY = 'neoditronix_auto_playlist_v1';

export type EpisodePackId = 'story' | 'custom';

export const STORY_PLAYLIST_ORDER = ['carousel', 'huntress'] as const;

export const CUSTOM_PLAYLIST_ORDER = [
  'custom',
  'custom2',
  'custom3',
  'custom4',
  'custom5',
  'custom6',
] as const;

export const PLAYLIST_REEL_ORDER = [
  ...STORY_PLAYLIST_ORDER,
  ...CUSTOM_PLAYLIST_ORDER,
] as const;

export type PlaylistTrackId = (typeof PLAYLIST_REEL_ORDER)[number];

export function getTrackPackId(trackId: PlaylistTrackId): EpisodePackId {
  return (STORY_PLAYLIST_ORDER as readonly string[]).includes(trackId) ? 'story' : 'custom';
}

export function getPlaylistOrderForPack(packId: EpisodePackId): readonly PlaylistTrackId[] {
  return packId === 'story' ? STORY_PLAYLIST_ORDER : CUSTOM_PLAYLIST_ORDER;
}

export function getPlaylistOrderForTrack(trackId: PlaylistTrackId): readonly PlaylistTrackId[] {
  return getPlaylistOrderForPack(getTrackPackId(trackId));
}

/**
 * Steps forward (+1) or backward (-1) strictly inside the active track's pack
 * (Story Pack cycles Ch.0 <-> Ep.1; Custom Pack cycles Custom 1..4).
 */
export function stepTrackWithinPack(
  currentTrackId: PlaylistTrackId,
  delta: 1 | -1 = 1,
): PlaylistTrackId {
  const packOrder = getPlaylistOrderForTrack(currentTrackId);
  const idx = packOrder.indexOf(currentTrackId);
  if (idx < 0) return packOrder[0];
  const nextIdx = (idx + delta + packOrder.length) % packOrder.length;
  return packOrder[nextIdx];
}

export function loadAutoPlaylistEnabled(storage?: Pick<Storage, 'getItem'> | null): boolean {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const raw = store?.getItem(AUTO_PLAYLIST_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
  } catch {
    // Ignore storage restriction
  }
  return true;
}

export function saveAutoPlaylistEnabled(
  enabled: boolean,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    store?.setItem(AUTO_PLAYLIST_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage restriction
  }
}

/**
 * Resolves the next episode reel when a track reaches its end, strictly isolated by pack:
 * - Story Pack (`carousel`, `huntress`) NEVER advances into Custom Pack.
 * - Custom Pack (`custom`, `custom2`, `custom3`, `custom4`) NEVER advances into Story Pack.
 * - When Auto-Playlist is ON: loops continuously within the active track's pack.
 * - When Auto-Playlist is OFF: preserves the canon Ch.0 -> Ep.1 handoff inside Story Pack, and stops after other reels.
 */
export function resolveNextPlaylistTrack(
  currentTrackId: PlaylistTrackId,
  autoPlaylistEnabled: boolean,
): PlaylistTrackId | null {
  if (!autoPlaylistEnabled) {
    return currentTrackId === 'carousel' ? 'huntress' : null;
  }
  return stepTrackWithinPack(currentTrackId, 1);
}

export function getReelNumber(trackId: PlaylistTrackId): string {
  const packOrder = getPlaylistOrderForTrack(trackId);
  const idx = packOrder.indexOf(trackId);
  return String(idx >= 0 ? idx + 1 : 1).padStart(2, '0');
}

export function getPackReelBadge(trackId: PlaylistTrackId): string {
  const pack = getTrackPackId(trackId);
  const packOrder = getPlaylistOrderForPack(pack);
  const idx = Math.max(0, packOrder.indexOf(trackId));
  const prefix = pack === 'story' ? 'STORY' : 'CUSTOM';
  return `${prefix} ${String(idx + 1).padStart(2, '0')}/${String(packOrder.length).padStart(2, '0')}`;
}

/**
 * Circular index step for the Fullscreen Archive Lightbox.
 */
export function stepLightboxIndex(current: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  const safe = Number.isFinite(current) ? Math.trunc(current) : 0;
  return (((safe + delta) % total) + total) % total;
}

export const OPTICAL_SETTINGS_STORAGE_KEY = 'neoditronix_optical_settings_v1';

export interface StoredOpticalSettings {
  intensity: number;
  enableGlow: boolean;
  enableAnalog: boolean;
  halation?: number;
  grain?: number;
  warmth?: number;
  fade?: number;
  letterbox?: 'auto' | 'scope' | 'off';
  cardFilter?: import('./bioCardSync').BioCardFilterMode;
  bypass?: boolean;
}

const VALID_CARD_FILTERS = new Set([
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
]);

export function loadOpticalSettings(
  storage?: Pick<Storage, 'getItem'> | null,
): StoredOpticalSettings {
  const fallback: StoredOpticalSettings = {
    intensity: 1,
    enableGlow: true,
    enableAnalog: true,
    halation: 0.55,
    grain: 0.35,
    warmth: 0,
    fade: 0.12,
    letterbox: 'auto',
    cardFilter: 'sync',
    bypass: false,
  };
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const raw = store?.getItem(OPTICAL_SETTINGS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredOpticalSettings>;
    const intensity =
      typeof parsed.intensity === 'number' && Number.isFinite(parsed.intensity)
        ? Math.min(1.25, Math.max(0, Math.round(parsed.intensity * 20) / 20))
        : 1;
    const halation =
      typeof parsed.halation === 'number' && Number.isFinite(parsed.halation)
        ? Math.min(1.2, Math.max(0, Math.round(parsed.halation * 20) / 20))
        : 0.55;
    const grain =
      typeof parsed.grain === 'number' && Number.isFinite(parsed.grain)
        ? Math.min(1, Math.max(0, Math.round(parsed.grain * 20) / 20))
        : 0.35;
    const warmth =
      typeof parsed.warmth === 'number' && Number.isFinite(parsed.warmth)
        ? Math.min(1, Math.max(-1, Math.round(parsed.warmth * 20) / 20))
        : 0;
    const fade =
      typeof parsed.fade === 'number' && Number.isFinite(parsed.fade)
        ? Math.min(0.6, Math.max(0, Math.round(parsed.fade * 20) / 20))
        : 0.12;
    const letterbox =
      parsed.letterbox === 'scope' || parsed.letterbox === 'off' || parsed.letterbox === 'auto'
        ? parsed.letterbox
        : 'auto';
    const cardFilter =
      typeof parsed.cardFilter === 'string' && VALID_CARD_FILTERS.has(parsed.cardFilter)
        ? (parsed.cardFilter as import('./bioCardSync').BioCardFilterMode)
        : 'sync';
    return {
      intensity,
      enableGlow: typeof parsed.enableGlow === 'boolean' ? parsed.enableGlow : true,
      enableAnalog: typeof parsed.enableAnalog === 'boolean' ? parsed.enableAnalog : true,
      halation,
      grain,
      warmth,
      fade,
      letterbox,
      cardFilter,
      bypass: false,
    };
  } catch {
    return fallback;
  }
}

export function saveOpticalSettings(
  settings: StoredOpticalSettings,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const halation =
      typeof settings.halation === 'number' && Number.isFinite(settings.halation)
        ? Math.min(1.2, Math.max(0, Math.round(settings.halation * 20) / 20))
        : 0.55;
    const grain =
      typeof settings.grain === 'number' && Number.isFinite(settings.grain)
        ? Math.min(1, Math.max(0, Math.round(settings.grain * 20) / 20))
        : 0.35;
    const warmth =
      typeof settings.warmth === 'number' && Number.isFinite(settings.warmth)
        ? Math.min(1, Math.max(-1, Math.round(settings.warmth * 20) / 20))
        : 0;
    const fade =
      typeof settings.fade === 'number' && Number.isFinite(settings.fade)
        ? Math.min(0.6, Math.max(0, Math.round(settings.fade * 20) / 20))
        : 0.12;
    const letterbox =
      settings.letterbox === 'scope' || settings.letterbox === 'off' ? settings.letterbox : 'auto';
    const cardFilter =
      typeof settings.cardFilter === 'string' && VALID_CARD_FILTERS.has(settings.cardFilter)
        ? settings.cardFilter
        : 'sync';
    store?.setItem(
      OPTICAL_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        intensity: Math.min(1.25, Math.max(0, Math.round(settings.intensity * 20) / 20)),
        enableGlow: Boolean(settings.enableGlow),
        enableAnalog: Boolean(settings.enableAnalog),
        halation,
        grain,
        warmth,
        fade,
        letterbox,
        cardFilter,
      }),
    );
  } catch {
    // Ignore storage restriction
  }
}
