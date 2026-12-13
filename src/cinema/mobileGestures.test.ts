import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDoubleTapEdgeSeek,
  evaluateSheetDismissDrag,
  evaluateStageHorizontalSwipe,
} from './mobileGestures';

describe('mobileGestures', () => {
  it('classifies bottom-sheet swipe-down dismiss by distance or flick velocity', () => {
    assert.deepEqual(evaluateSheetDismissDrag(-14, 120), {
      offsetY: 0,
      progress: 0,
      shouldDismiss: false,
    });

    const partial = evaluateSheetDismissDrag(32, 300);
    assert.equal(partial.shouldDismiss, false);
    assert.equal(partial.offsetY, 32);
    assert.equal(partial.progress, 0.5);

    const byDistance = evaluateSheetDismissDrag(72, 420);
    assert.equal(byDistance.shouldDismiss, true);
    assert.equal(byDistance.progress, 1);

    const byFlick = evaluateSheetDismissDrag(36, 60);
    assert.equal(byFlick.shouldDismiss, true);
  });

  it('locks horizontal stage swipe only when horizontal motion clearly beats vertical scroll', () => {
    const verticalScroll = evaluateStageHorizontalSwipe(22, 40, 140);
    assert.equal(verticalScroll.lockedHorizontal, false);
    assert.equal(verticalScroll.shouldCommit, false);

    const swipeNext = evaluateStageHorizontalSwipe(-88, 12, 240);
    assert.equal(swipeNext.lockedHorizontal, true);
    assert.equal(swipeNext.direction, 'next');
    assert.equal(swipeNext.shouldCommit, true);

    const swipePrevFast = evaluateStageHorizontalSwipe(54, -8, 90);
    assert.equal(swipePrevFast.lockedHorizontal, true);
    assert.equal(swipePrevFast.direction, 'prev');
    assert.equal(swipePrevFast.shouldCommit, true);
  });

  it('triggers double-tap ±10s seek on left/right edges while ignoring center band and slow taps', () => {
    const leftDoubleTap = evaluateDoubleTapEdgeSeek({
      lastTapTimeMs: 1000,
      lastTapX: 60,
      lastTapY: 220,
      nowMs: 1210,
      tapX: 64,
      tapY: 225,
      viewportWidth: 390,
    });
    assert.deepEqual(leftDoubleTap, { triggered: true, deltaSec: -10, side: 'left' });

    const rightDoubleTap = evaluateDoubleTapEdgeSeek({
      lastTapTimeMs: 2000,
      lastTapX: 330,
      lastTapY: 240,
      nowMs: 2180,
      tapX: 338,
      tapY: 236,
      viewportWidth: 390,
    });
    assert.deepEqual(rightDoubleTap, { triggered: true, deltaSec: 10, side: 'right' });

    const centerDoubleTap = evaluateDoubleTapEdgeSeek({
      lastTapTimeMs: 3000,
      lastTapX: 195,
      lastTapY: 240,
      nowMs: 3150,
      tapX: 196,
      tapY: 240,
      viewportWidth: 390,
    });
    assert.equal(centerDoubleTap.triggered, false);

    const tooSlow = evaluateDoubleTapEdgeSeek({
      lastTapTimeMs: 1000,
      lastTapX: 50,
      lastTapY: 200,
      nowMs: 1500,
      tapX: 50,
      tapY: 200,
      viewportWidth: 390,
    });
    assert.equal(tooSlow.triggered, false);
  });
});
