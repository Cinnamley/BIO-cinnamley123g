export interface PlaybackStallCheckInput {
  stalled: boolean;
  audioLocked: boolean;
  seeking: boolean;
  paused: boolean;
  readyState: number;
  currentTime: number;
  lastAudioTime: number;
  stalledElapsedMs: number;
}

export interface PlaybackStallCheckResult {
  shouldClearStall: boolean;
  audioAdvanced: boolean;
}

/**
 * Pure stall-recovery heuristic protecting progressive MP3 streams (such as
 * Ep.Custom 2's `Ethereal_Winter.mp3`) from getting stuck in `state.stalled = true`
 * when Chromium reports `readyState === 2` (`HAVE_CURRENT_DATA`) while audio
 * decoding/playback is actually progressing.
 */
export function resolvePlaybackStallRecovery(
  input: PlaybackStallCheckInput,
): PlaybackStallCheckResult {
  const curT = Number.isFinite(input.currentTime) ? input.currentTime : 0;
  const prevT = Number.isFinite(input.lastAudioTime) ? input.lastAudioTime : 0;
  const audioAdvanced = Math.abs(curT - prevT) > 0.004;

  if (!input.stalled) {
    return { shouldClearStall: false, audioAdvanced };
  }
  if (!input.audioLocked || input.seeking) {
    return { shouldClearStall: false, audioAdvanced };
  }

  // Clear immediately when enough future data is buffered, when currentTime
  // visibly advanced, or when the element is actively unpaused with current data.
  const hasFutureData = input.readyState >= 3;
  const activelyPlayingCurrentData =
    !input.paused && input.readyState >= 2 && input.stalledElapsedMs >= 350;

  return {
    shouldClearStall: hasFutureData || audioAdvanced || activelyPlayingCurrentData,
    audioAdvanced,
  };
}

export interface ActiveLyricCutSpawnInput {
  idx: number;
  lastCutIdx: number;
  lastRespawnedCutIdx: number;
  forceSpawn: boolean;
  isInstrumental: boolean;
  activeGroupsCount: number;
  lyricTime: number;
  cutStart: number;
  cutEnd: number;
}

export interface ActiveLyricCutSpawnDecision {
  shouldSpawn: boolean;
  isRecoveryRespawn: boolean;
}

/**
 * Determines whether `syncCutForTime` should spawn a new `GroupLayer`.
 * Besides standard cut-index transitions and forced seeks, performs a one-shot
 * mid-cue recovery respawn if `activeGroupsCount === 0` while `lyricTime` is
 * strictly inside the active cue window (e.g., after stage switches, resizes,
 * or transient audio-lock races), preventing intermittent missing lyrics.
 */
export function shouldSpawnActiveLyricCut(
  input: ActiveLyricCutSpawnInput,
): ActiveLyricCutSpawnDecision {
  if (input.isInstrumental || input.idx < 0) {
    return { shouldSpawn: false, isRecoveryRespawn: false };
  }

  const withinSpawnWindow = input.lyricTime <= input.cutEnd + 0.65;
  if (input.idx !== input.lastCutIdx || input.forceSpawn) {
    return {
      shouldSpawn: withinSpawnWindow,
      isRecoveryRespawn: false,
    };
  }

  const strictlyInsideCue =
    input.lyricTime >= input.cutStart - 0.05 &&
    input.lyricTime <= input.cutEnd + 0.15;

  if (
    input.activeGroupsCount === 0 &&
    strictlyInsideCue &&
    input.lastRespawnedCutIdx !== input.idx
  ) {
    return {
      shouldSpawn: true,
      isRecoveryRespawn: true,
    };
  }

  return { shouldSpawn: false, isRecoveryRespawn: false };
}

export interface WingSafeClauseLayoutInput {
  x: number;
  y: number;
  boxWidth: number;
  boxHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  groupOffsetX: number;
  cardHidden: boolean;
  allowOverlap: boolean;
  preferSide: 1 | -1;
}

export interface WingSafeClauseLayoutResult {
  x: number;
  y: number;
  /** True when clause was pushed outward into a Bio-Card-safe side wing */
  pushedToWing: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Scales a clause font size down cleanly when needed so that its rendered width
 * fits 100% inside the unobstructed left or right side wing beside the central
 * Discord Bio Card on desktop viewports without touching the card or viewport edge.
 */
export function computeWingSafeFontSize(params: {
  fontSize: number;
  measuredWidth: number;
  viewportWidth: number;
  groupOffsetX: number;
  cardHidden: boolean;
  allowOverlap: boolean;
  minSize?: number;
}): number {
  const {
    fontSize,
    measuredWidth,
    viewportWidth: vw,
    groupOffsetX,
    cardHidden,
    allowOverlap,
    minSize = 15,
  } = params;

  if (cardHidden || allowOverlap || vw < 960 || measuredWidth <= 0) {
    return fontSize;
  }

  // Real Bio Card is ~378px wide centered -> 240px half-clearance absorbs 3D card tilt + 0.91x spatial lyric projection
  const cardClearHalfW = 240;
  const outerPad = Math.abs(groupOffsetX) * 0.85 + 26;
  const maxWingWidth = Math.max(165, vw * 0.475 - cardClearHalfW - outerPad);

  if (measuredWidth <= maxWingWidth) {
    return fontSize;
  }

  const ratio = maxWingWidth / measuredWidth;
  return Math.max(minSize, Math.floor(fontSize * ratio));
}

/**
 * Ensures kinetic lyric clauses (especially long English lines in Ep.Custom 2)
 * stay 100% inside the wide-open left/right cinema wings beside the central
 * 378x565px Discord Bio Card (accounting for #stage's upward shift & 0.91x 3D
 * spatial frustum scale) so ZERO letters ever hide behind the Bio Card or clip
 * past viewport edges.
 */
export function computeWingSafeClauseLayout(
  input: WingSafeClauseLayoutInput,
): WingSafeClauseLayoutResult {
  const {
    x,
    y,
    boxWidth,
    viewportWidth: vw,
    viewportHeight: vh,
    groupOffsetX,
    cardHidden,
    allowOverlap,
    preferSide,
  } = input;

  const edgeMarginX = Math.abs(groupOffsetX) * 0.85 + 24;
  const maxAbsX = Math.max(24, vw * 0.475 - boxWidth * 0.5 - edgeMarginX);
  const minY = -vh * 0.34;
  const maxY = vh * 0.25;
  const clampedY = clamp(y, minY, maxY);

  if (cardHidden || allowOverlap || vw < 960) {
    return {
      x: clamp(x, -maxAbsX, maxAbsX),
      y: clampedY,
      pushedToWing: false,
    };
  }

  // Account for actual Bio Card half-width (189px) + 3D tilt + 0.91x spatial lyric projection = 240px
  const cardClearHalfW = 240;
  const side: 1 | -1 = preferSide === -1 ? -1 : 1;
  const requiredWingCenterX = cardClearHalfW + boxWidth * 0.5 + 14;

  // Place cleanly inside the chosen side wing, prioritizing Bio Card clearance first
  const wingCenterX =
    requiredWingCenterX <= maxAbsX
      ? clamp(Math.max(Math.abs(x), requiredWingCenterX), requiredWingCenterX, maxAbsX)
      : Math.max(maxAbsX, cardClearHalfW + boxWidth * 0.42);

  const pushed = Math.abs(x) < requiredWingCenterX || Math.sign(x || side) !== side;
  return {
    x: side * wingCenterX,
    y: clampedY,
    pushedToWing: pushed,
  };
}
