import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeActCameraBlocking,
  computeAutoHideState,
  computeLetterboxHeight,
  computeRackFocus,
  computeVolumetricSweep,
  sampleSmoothNoise,
} from './director';

test('computeLetterboxHeight tightens during Act IV Plea and intertitles while respecting mobile cap', () => {
  const act1 = computeLetterboxHeight({
    act: 1,
    deadProgress: 0,
    intertitleActive: false,
    bass: 0.1,
    viewportHeight: 900,
    viewportWidth: 1440,
  });
  const act4 = computeLetterboxHeight({
    act: 4,
    deadProgress: 0,
    intertitleActive: false,
    bass: 0.1,
    viewportHeight: 900,
    viewportWidth: 1440,
  });
  const act4Intertitle = computeLetterboxHeight({
    act: 4,
    deadProgress: 0,
    intertitleActive: true,
    bass: 0.1,
    viewportHeight: 900,
    viewportWidth: 1440,
  });
  const mobile = computeLetterboxHeight({
    act: 4,
    deadProgress: 0,
    intertitleActive: true,
    bass: 0,
    viewportHeight: 844,
    viewportWidth: 390,
  });

  assert.ok(act4.barHeightPx > act1.barHeightPx, 'Act IV letterbox should be tighter than Act I');
  assert.ok(act4Intertitle.barHeightPx > act4.barHeightPx, 'Intertitle should tighten framing');
  assert.ok(mobile.ratio <= 0.055, 'Mobile letterbox stays subtle and compact');
});

test('computeRackFocus blurs card during climax cuts and pulls crisp focus back on hover', () => {
  const climax = computeRackFocus({
    isClimaxCut: true,
    isHoveringCard: false,
    act: 4,
    deadProgress: 0,
    bass: 0.6,
  });
  const hovered = computeRackFocus({
    isClimaxCut: true,
    isHoveringCard: true,
    act: 4,
    deadProgress: 0,
    bass: 0.6,
  });

  assert.ok(climax.cardBlurPx > 1.2, 'Card softens during Act IV climax cut');
  assert.ok(climax.cardScaleOffset < 0, 'Card subtly recedes during climax');
  assert.equal(hovered.cardBlurPx, 0, 'Hovering card pulls crisp rack focus back');
  assert.ok(hovered.cardScaleOffset > 0, 'Hovered card leans slightly toward lens');
});

test('computeActCameraBlocking produces distinct blocking per Act and step-prints Act V', () => {
  const act1 = computeActCameraBlocking({ act: 1, timeSec: 12.34, bass: 0.2, deadProgress: 0 });
  const act3 = computeActCameraBlocking({ act: 3, timeSec: 12.34, bass: 0.4, deadProgress: 0 });
  const act5a = computeActCameraBlocking({ act: 5, timeSec: 10.01, bass: 0.5, deadProgress: 0 });
  const act5b = computeActCameraBlocking({ act: 5, timeSec: 10.04, bass: 0.5, deadProgress: 0 });

  assert.equal(act1.isStepPrinted, false);
  assert.equal(act3.isStepPrinted, false);
  assert.equal(act5a.isStepPrinted, true);
  assert.equal(act5a.steppedTimeSec, act5b.steppedTimeSec, '12fps step-printing quantizes close timestamps');
  assert.ok(Math.abs(sampleSmoothNoise(3.2, 1) - sampleSmoothNoise(3.21, 1)) < 0.05, 'Noise is smooth');
});

test('computeVolumetricSweep aligns card sheen and shifts color temperature across Acts', () => {
  const act1 = computeVolumetricSweep({ timeSec: 0, act: 1, bass: 0.2 });
  const act3 = computeVolumetricSweep({ timeSec: 0, act: 3, bass: 0.4 });
  const act4 = computeVolumetricSweep({ timeSec: 0, act: 4, bass: 0.7 });

  assert.ok(act1.cardGlintBoost > 0.5, 'Beam at center aligns strongly with Bio Card sheen');
  assert.ok(act1.primaryRgb[0] > act1.primaryRgb[2], 'Act I-II uses warm antique brass');
  assert.ok(act3.primaryRgb[2] > act3.primaryRgb[0], 'Act III shifts to cool vertigo slate');
  assert.ok(act4.primaryRgb[0] > 160 && act4.primaryRgb[1] < 80, 'Act IV-V shifts to deep crimson');
});

test('computeAutoHideState hides HUD only when idle past threshold and outside entry grace period', () => {
  assert.equal(
    computeAutoHideState({
      idleMs: 3200,
      sinceEnterMs: 9000,
      playing: true,
      gateOpen: false,
      transcriptOpen: false,
      hoveringDock: false,
      manualCinemaMode: false,
    }),
    false,
    'Should remain visible below 6.5s idle threshold',
  );
  assert.equal(
    computeAutoHideState({
      idleMs: 7000,
      sinceEnterMs: 4000,
      playing: true,
      gateOpen: false,
      transcriptOpen: false,
      hoveringDock: false,
      manualCinemaMode: false,
    }),
    false,
    'Should remain visible during post-entry grace period',
  );
  assert.equal(
    computeAutoHideState({
      idleMs: 7000,
      sinceEnterMs: 9000,
      playing: true,
      gateOpen: false,
      transcriptOpen: false,
      hoveringDock: false,
      manualCinemaMode: false,
    }),
    true,
    'Should auto-hide after 6.5s idle once grace period passes',
  );
  assert.equal(
    computeAutoHideState({
      idleMs: 9000,
      sinceEnterMs: 12000,
      playing: true,
      gateOpen: false,
      transcriptOpen: false,
      hoveringDock: true,
      manualCinemaMode: false,
    }),
    false,
    'Should remain visible when hovering dock',
  );
  assert.equal(
    computeAutoHideState({
      idleMs: 100,
      sinceEnterMs: 100,
      playing: false,
      gateOpen: false,
      transcriptOpen: false,
      hoveringDock: false,
      manualCinemaMode: true,
    }),
    true,
    'Manual cinema mode overrides idle and grace timers',
  );
});

test('computeLyricCardSafePoint pushes overlapping desktop clauses to cinema wings', async () => {
  const { computeLyricCardSafePoint, computeLyricBeatKick } = await import('./director');
  const pushed = computeLyricCardSafePoint({
    rawX: 40,
    rawY: 20,
    viewportWidth: 1440,
    viewportHeight: 900,
    allowOverlap: false,
  });
  assert.equal(pushed.pushed, true, 'Center clause should be pushed clear of Bio Card');
  assert.ok(Math.abs(pushed.x) >= 252, 'Pushed clause clears Bio Card half-width');

  const outside = computeLyricCardSafePoint({
    rawX: -360,
    rawY: 0,
    viewportWidth: 1440,
    viewportHeight: 900,
    allowOverlap: false,
  });
  assert.equal(outside.pushed, false, 'Wing clause stays untouched');

  const mobilePortraitLifted = computeLyricCardSafePoint({
    rawX: 30,
    rawY: 140,
    viewportWidth: 390,
    viewportHeight: 844,
    allowOverlap: false,
  });
  assert.equal(mobilePortraitLifted.pushed, true, 'Lower mobile portrait clause lifts into open upper Observatory sky');
  assert.ok(mobilePortraitLifted.y <= -844 * 0.07, 'Lifted mobile clause stays above compact bottom Bio Card');

  const kickAct1 = computeLyricBeatKick({ bass: 0.85, act: 1, weight: 3, isSkip: false });
  const kickAct4 = computeLyricBeatKick({ bass: 0.85, act: 4, weight: 3, isSkip: true });
  assert.ok(kickAct4.scaleBoost > kickAct1.scaleBoost, 'Skip + Act IV increases kinetic kick');
  assert.ok(kickAct4.glowColor.includes('214, 58, 76'), 'Act IV uses crimson rim glow');
});
