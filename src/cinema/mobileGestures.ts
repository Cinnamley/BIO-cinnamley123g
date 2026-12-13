export type HorizontalSwipeDirection = 'prev' | 'next';

export interface SheetDragDecision {
  /** Clamped visual downward translation in pixels (>= 0) */
  offsetY: number;
  /** Normalized progress 0..1 toward dismiss threshold */
  progress: number;
  /** True when releasing now should dismiss the bottom sheet */
  shouldDismiss: boolean;
}

export interface StageSwipeDecision {
  /** True when horizontal intent clearly beats vertical scrolling */
  lockedHorizontal: boolean;
  /** Direction: dragging right reveals previous episode ('prev'), dragging left reveals next ('next') */
  direction: HorizontalSwipeDirection | null;
  /** Normalized progress 0..1 toward committing the episode switch */
  progress: number;
  /** True when releasing now should commit the episode switch */
  shouldCommit: boolean;
}

export interface DoubleTapSeekDecision {
  triggered: boolean;
  deltaSec: number;
  side: 'left' | 'right' | null;
}

export const SHEET_DISMISS_DISTANCE_PX = 64;
export const SHEET_DISMISS_VELOCITY_PX_MS = 0.45;
export const STAGE_SWIPE_LOCK_PX = 18;
export const STAGE_SWIPE_COMMIT_PX = 76;
export const STAGE_SWIPE_COMMIT_VELOCITY_PX_MS = 0.48;
export const DOUBLE_TAP_WINDOW_MS = 310;
export const DOUBLE_TAP_MAX_DIST_PX = 48;

/**
 * Evaluates a downward touch drag on a mobile bottom sheet handle/header.
 * Upward drags are damped to 0 so the sheet never detaches upward.
 */
export function evaluateSheetDismissDrag(
  deltaY: number,
  elapsedMs: number,
): SheetDragDecision {
  if (!Number.isFinite(deltaY) || deltaY <= 0) {
    return { offsetY: 0, progress: 0, shouldDismiss: false };
  }
  const offsetY = Math.min(180, deltaY);
  const progress = Math.min(1, deltaY / SHEET_DISMISS_DISTANCE_PX);
  const safeElapsed = Math.max(16, Number.isFinite(elapsedMs) ? elapsedMs : 16);
  const velocity = deltaY / safeElapsed;
  const shouldDismiss =
    deltaY >= SHEET_DISMISS_DISTANCE_PX ||
    (deltaY >= 28 && velocity >= SHEET_DISMISS_VELOCITY_PX_MS);

  return { offsetY, progress, shouldDismiss };
}

/**
 * Evaluates a horizontal touch swipe on the mobile stage for episode switching.
 * Requires horizontal travel to clearly dominate vertical travel so vertical scrolls are never hijacked.
 */
export function evaluateStageHorizontalSwipe(
  deltaX: number,
  deltaY: number,
  elapsedMs: number,
): StageSwipeDecision {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < STAGE_SWIPE_LOCK_PX || absX < absY * 1.35) {
    return {
      lockedHorizontal: false,
      direction: null,
      progress: 0,
      shouldCommit: false,
    };
  }
  const direction: HorizontalSwipeDirection = deltaX < 0 ? 'next' : 'prev';
  const progress = Math.min(1, absX / STAGE_SWIPE_COMMIT_PX);
  const safeElapsed = Math.max(16, Number.isFinite(elapsedMs) ? elapsedMs : 16);
  const velocity = absX / safeElapsed;
  const shouldCommit =
    absX >= STAGE_SWIPE_COMMIT_PX ||
    (absX >= 42 && velocity >= STAGE_SWIPE_COMMIT_VELOCITY_PX_MS);

  return {
    lockedHorizontal: true,
    direction,
    progress,
    shouldCommit,
  };
}

/**
 * Evaluates double-tap on the left or right third of the stage viewport for quick ±10s seeking.
 * The center band (34%..66%) is intentionally ignored so normal center taps never accidentally seek.
 */
export function evaluateDoubleTapEdgeSeek(params: {
  lastTapTimeMs: number;
  lastTapX: number;
  lastTapY: number;
  nowMs: number;
  tapX: number;
  tapY: number;
  viewportWidth: number;
  seekSeconds?: number;
}): DoubleTapSeekDecision {
  const {
    lastTapTimeMs,
    lastTapX,
    lastTapY,
    nowMs,
    tapX,
    tapY,
    viewportWidth,
    seekSeconds = 10,
  } = params;

  if (viewportWidth <= 0 || lastTapTimeMs <= 0) {
    return { triggered: false, deltaSec: 0, side: null };
  }

  const dt = nowMs - lastTapTimeMs;
  if (dt <= 0 || dt > DOUBLE_TAP_WINDOW_MS) {
    return { triggered: false, deltaSec: 0, side: null };
  }

  const dist = Math.hypot(tapX - lastTapX, tapY - lastTapY);
  if (dist > DOUBLE_TAP_MAX_DIST_PX) {
    return { triggered: false, deltaSec: 0, side: null };
  }

  const ratioX = tapX / viewportWidth;
  if (ratioX <= 0.34) {
    return { triggered: true, deltaSec: -seekSeconds, side: 'left' };
  }
  if (ratioX >= 0.66) {
    return { triggered: true, deltaSec: seekSeconds, side: 'right' };
  }

  return { triggered: false, deltaSec: 0, side: null };
}
