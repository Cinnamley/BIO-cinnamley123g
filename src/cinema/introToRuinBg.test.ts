import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INTRO_K6_MS,
  INTRO_M6_MS,
  INTRO_TO_RUIN_ACTS,
  INTRO_TO_RUIN_DURATION_SEC,
  computeCoverUvTransform,
  evaluateIntroToRuinState,
} from './introToRuinBg';

describe('introToRuinBg — Authentic WebGL Shader BG Choreography (Zero Highway)', () => {
  it('exposes exact canonical k6 (9 drops), M6 (127 glitch beats), and 5 acts', () => {
    assert.equal(INTRO_K6_MS.length, 9);
    assert.equal(INTRO_M6_MS.length, 127);
    assert.equal(INTRO_TO_RUIN_ACTS.length, 5);
    assert.equal(INTRO_TO_RUIN_DURATION_SEC, 173.0);
    for (let i = 1; i < INTRO_K6_MS.length; i++) {
      assert.ok(INTRO_K6_MS[i] > INTRO_K6_MS[i - 1]);
    }
    for (let i = 1; i < INTRO_M6_MS.length; i++) {
      assert.ok(INTRO_M6_MS[i] >= INTRO_M6_MS[i - 1]);
    }
  });

  it('evaluates neutral baseline at 0ms before first drop', () => {
    const st = evaluateIntroToRuinState(0, 1920);
    assert.equal(st.brightVal, 1.0);
    assert.equal(st.satVal, 1.0);
    assert.equal(st.bossCgAlpha, 0);
    assert.equal(st.showBossText, false);
    assert.equal(st.rgbX, 0);
    assert.equal(st.rgbY, 0);
    assert.equal(st.glitchOffset, 0);
    assert.equal(st.useGlitch, false);
  });

  it('fires brightness flash and radial RGB split on k6 drops (#1 at 2743ms)', () => {
    const atDrop = evaluateIntroToRuinState(2743, 1920);
    assert.ok(Math.abs(atDrop.brightVal - 1.3) < 1e-6);
    assert.ok(Math.abs(atDrop.rgbX - -0.005) < 1e-6);
    assert.ok(Math.abs(atDrop.rgbY - -0.0075) < 1e-6);
    assert.equal(atDrop.useGlitch, false);

    const afterDecay = evaluateIntroToRuinState(2743 + 520, 1920);
    assert.equal(afterDecay.brightVal, 1.0);
    assert.equal(afterDecay.rgbX, 0);
    assert.equal(afterDecay.rgbY, 0);
  });

  it('activates 50-slice glitch displacement on M6 triggers (24686ms+)', () => {
    const firstM6 = INTRO_M6_MS[0];
    const onBeat = evaluateIntroToRuinState(firstM6 + 10, 1920);
    assert.equal(onBeat.useGlitch, true);
    assert.ok(onBeat.glitchOffset > 10);
    assert.ok(onBeat.rgbX < 0);

    const cooled = evaluateIntroToRuinState(firstM6 + 520, 1920);
    assert.equal(cooled.useGlitch, false);
    assert.equal(cooled.glitchOffset, 0);
  });

  it('reveals "BE AFRAID. / CHILD OF MAN." cut-in strictly within 45943..46629ms', () => {
    assert.equal(evaluateIntroToRuinState(45943, 1920).showBossText, false);
    assert.equal(evaluateIntroToRuinState(46250, 1920).showBossText, true);
    assert.equal(evaluateIntroToRuinState(46629, 1920).showBossText, false);
  });

  it('executes monochrome desaturation (87771..112457ms) and restores color (112457..114857ms)', () => {
    const midDrain = evaluateIntroToRuinState(89142, 1920);
    assert.ok(midDrain.satVal > 0.3 && midDrain.satVal < 0.7);

    const monochrome = evaluateIntroToRuinState(100000, 1920);
    assert.equal(monochrome.satVal, 0);

    const midRestore = evaluateIntroToRuinState(113657, 1920);
    assert.ok(midRestore.satVal > 0.3 && midRestore.satVal < 0.7);

    const restored = evaluateIntroToRuinState(115500, 1920);
    assert.equal(restored.satVal, 1);
  });

  it('fades in Boss CG via easeOutQuint across 117943..118443ms and holds at 1.0', () => {
    assert.equal(evaluateIntroToRuinState(117900, 1920).bossCgAlpha, 0);
    const mid = evaluateIntroToRuinState(118193, 1920).bossCgAlpha;
    assert.ok(mid > 0.9 && mid < 1.0, `Expected easeOutQuint mid > 0.9, got ${mid}`);
    assert.equal(evaluateIntroToRuinState(118443, 1920).bossCgAlpha, 1);
    assert.equal(evaluateIntroToRuinState(150000, 1920).bossCgAlpha, 1);
  });

  it('keeps cover UV transforms in-bounds across ultrawide, 16:9, and portrait viewports', () => {
    const cases: Array<[number, number, number, number]> = [
      [1920, 1080, 1600, 900],
      [2560, 1080, 1600, 900],
      [390, 844, 1600, 900],
    ];
    for (const [vw, vh, iw, ih] of cases) {
      for (const [px, py] of [[-1, -1], [0, 0], [1, 1]] as const) {
        const uv = computeCoverUvTransform(vw, vh, iw, ih, px, py);
        assert.ok(uv.scaleX > 0 && uv.scaleX <= 1);
        assert.ok(uv.scaleY > 0 && uv.scaleY <= 1);
        assert.ok(uv.offsetX >= -1e-6 && uv.offsetX + uv.scaleX <= 1 + 1e-6);
        assert.ok(uv.offsetY >= -1e-6 && uv.offsetY + uv.scaleY <= 1 + 1e-6);
      }
    }
  });
});
