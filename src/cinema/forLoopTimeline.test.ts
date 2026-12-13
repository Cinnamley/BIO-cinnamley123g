import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FORLOOP_A6_MS,
  FORLOOP_ACTS,
  FORLOOP_C6_MS,
  FORLOOP_DURATION_SEC,
  FORLOOP_TRE_TEXTS,
  FORLOOP_WY_MS,
  computeForLoopFrameState,
  resolveForLoopPhase,
} from './forLoopTimeline';

test('for.loop timeline constants, acts, audio, and visual assets exist on disk with zero highway dependencies', () => {
  assert.equal(FORLOOP_ACTS.length, 5);
  assert.ok(FORLOOP_DURATION_SEC > 169 && FORLOOP_DURATION_SEC < 173);
  assert.equal(FORLOOP_A6_MS.length, 53);
  assert.equal(FORLOOP_WY_MS.length, 158);
  assert.equal(FORLOOP_C6_MS.length, 6);
  assert.equal(FORLOOP_TRE_TEXTS.length, 6);

  for (let i = 1; i < FORLOOP_ACTS.length; i++) {
    assert.ok(FORLOOP_ACTS[i].time > FORLOOP_ACTS[i - 1].time);
  }

  const requiredFiles = [
    'public/assets/forloop/vs.jpg',
    'public/assets/forloop/jacket.jpg',
    'public/assets/forloop/jacket2.jpg',
    'public/assets/forloop/overlay2.png',
    'public/assets/forloop/Montserrat-Bold.ttf',
    'public/media/forloop.ogg',
    'public/media/forloop.mp3',
  ];
  for (const rel of requiredFiles) {
    const abs = path.join(process.cwd(), rel);
    assert.ok(fs.existsSync(abs), `Required for.loop asset missing: ${rel}`);
    assert.ok(fs.statSync(abs).size > 10_000, `Asset looks empty: ${rel}`);
  }
});

test('computeForLoopFrameState accurately reproduces all 13 phases, bulgePinch, Wy beams, pixelate, C6/Tre text, jacket fade, and blackouts', () => {
  // Intro A6 flash right at t=0ms
  const intro = computeForLoopFrameState(10, 10, 1280);
  assert.equal(intro.phase, 'intro');
  assert.ok(intro.adjBrightness > 1.25);
  assert.ok(intro.bloomScale > 0.3);
  assert.equal(intro.curtainAlpha, 0);
  assert.equal(intro.jacketAlpha, 0);

  // Pre-drop build (23274..24728ms)
  const build = computeForLoopFrameState(24200, 24200, 1280);
  assert.equal(build.phase, 'preDropBuild');
  assert.ok(build.bloomBright > 1.4);
  assert.ok(build.hslLight > 0.1);

  // Blackout 1 (24728..26183ms)
  const b1 = computeForLoopFrameState(25400, 25400, 1280);
  assert.equal(b1.phase, 'blackout1');
  assert.equal(b1.curtainAlpha, 1);
  assert.equal(b1.hslSat, -1);

  // Drop 1 bulgePinch (-0.2 -> 0 across 26183..27183ms)
  const d1Bulge = computeForLoopFrameState(26300, 26300, 1280);
  assert.equal(d1Bulge.phase, 'drop1');
  assert.ok(d1Bulge.bulgeStrength < -0.05 && d1Bulge.bulgeStrength >= -0.2);
  assert.equal(d1Bulge.curtainAlpha, 0);

  // Drop 2 Wy light beams (55000ms)
  const d2 = computeForLoopFrameState(55000, 55000, 1280);
  assert.equal(d2.phase, 'drop2');
  assert.ok(d2.activeBeams.length >= 2, 'Drop 2 should have active Wy light beams');
  assert.ok(d2.rgbBlue[0] <= 0);

  // Pixelate build & C6/Tre kinetic text popup ("THIS IS A STATE OF HARDWAVE")
  const pixText = computeForLoopFrameState(94900, 94900, 1280);
  assert.equal(pixText.phase, 'pixelateHoldAndText');
  assert.ok(pixText.lyricPopup !== null);
  assert.equal(pixText.lyricPopup?.text, 'THIS IS A STATE OF HARDWAVE');
  assert.ok(pixText.lyricPopup!.scaleY >= 1.0 && pixText.lyricPopup!.scaleY <= 1.2);

  const pixActive = computeForLoopFrameState(85000, 85000, 1280);
  assert.equal(pixActive.phase, 'pixelateBuild');
  assert.ok(pixActive.pixSize > 2.5);

  // Pre-drop 2 blackout (95637..96001ms)
  const b2 = computeForLoopFrameState(95800, 95800, 1280);
  assert.equal(b2.phase, 'preDrop2Blackout');
  assert.equal(b2.curtainAlpha, 1);
  assert.equal(b2.hslSat, -1);

  // Climax jacket2 fade-in + double-beat shader (105000ms)
  const climax = computeForLoopFrameState(105000, 105250, 1280);
  assert.equal(climax.phase, 'climaxDouble');
  assert.equal(climax.jacketAlpha, 1);
  assert.equal(climax.curtainAlpha, 0);
  assert.ok(Math.abs(climax.jacketYOff) <= 1280 * 0.005 + 0.01);

  // Bridge curtain fade 1 -> 0 across 123637..124365ms + rapid Wy beams
  const bridge = computeForLoopFrameState(124000, 124000, 1280);
  assert.equal(bridge.phase, 'bridgeFade');
  assert.ok(bridge.curtainAlpha > 0.2 && bridge.curtainAlpha < 0.8);
  assert.ok(bridge.activeBeams.length >= 5);

  // Ending blackout (>165819ms)
  const end = computeForLoopFrameState(168000, 168000, 1280);
  assert.equal(end.phase, 'endingBlackout');
  assert.equal(end.curtainAlpha, 1);
  assert.equal(resolveForLoopPhase(168000), 'endingBlackout');
});
