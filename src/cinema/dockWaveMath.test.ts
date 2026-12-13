import test from 'node:test';
import assert from 'node:assert/strict';
import { DOCK_WAVE_POINTS, computeDockWaveSamples } from './dockWaveMath';

test('computeDockWaveSamples strictly tapers endpoints to 0 and keeps all samples bounded', () => {
  const primary = new Float32Array(DOCK_WAVE_POINTS);
  const echo = new Float32Array(DOCK_WAVE_POINTS);
  const scratch = new Float32Array(DOCK_WAVE_POINTS);
  const timeData = new Uint8Array(512);

  for (let i = 0; i < timeData.length; i++) {
    timeData[i] = Math.round(128 + Math.sin(i * 0.14) * 110);
  }

  for (let frame = 0; frame < 15; frame++) {
    computeDockWaveSamples({
      outPrimary: primary,
      outEcho: echo,
      scratch,
      timeData,
      bass: 0.9,
      mid: 0.7,
      high: 0.5,
      playing: true,
      stalled: false,
      timeSec: frame * 0.016,
      dt: 0.016,
    });
  }

  assert.equal(primary[0], 0);
  assert.equal(primary[DOCK_WAVE_POINTS - 1], 0);
  assert.equal(echo[0], 0);
  assert.equal(echo[DOCK_WAVE_POINTS - 1], 0);

  let maxPrimary = 0;
  let maxStep = 0;
  for (let i = 0; i < DOCK_WAVE_POINTS; i++) {
    assert.ok(Number.isFinite(primary[i]), 'primary must be finite');
    assert.ok(Number.isFinite(echo[i]), 'echo must be finite');
    assert.ok(primary[i] >= -1 && primary[i] <= 1, 'primary bounded in [-1, 1]');
    assert.ok(echo[i] >= -1 && echo[i] <= 1, 'echo bounded in [-1, 1]');
    maxPrimary = Math.max(maxPrimary, Math.abs(primary[i]));
    if (i > 0) {
      maxStep = Math.max(maxStep, Math.abs(primary[i] - primary[i - 1]));
    }
  }

  assert.ok(maxPrimary > 0.2, 'active playing audio should drive visible wave displacement');
  assert.ok(maxStep < 0.35, 'adjacent wave points must transition smoothly without harsh spikes');
});

test('computeDockWaveSamples settles to a calm breathing wave when paused and handles extreme inputs safely', () => {
  const primary = new Float32Array(DOCK_WAVE_POINTS);
  const echo = new Float32Array(DOCK_WAVE_POINTS);
  const scratch = new Float32Array(DOCK_WAVE_POINTS);

  for (let frame = 0; frame < 30; frame++) {
    computeDockWaveSamples({
      outPrimary: primary,
      outEcho: echo,
      scratch,
      timeData: null,
      bass: Number.NaN,
      mid: Number.POSITIVE_INFINITY,
      high: -10,
      playing: false,
      stalled: false,
      timeSec: 1.5 + frame * 0.03,
      dt: 0.03,
    });
  }

  let peakIdle = 0;
  for (let i = 0; i < DOCK_WAVE_POINTS; i++) {
    assert.ok(Number.isFinite(primary[i]));
    assert.ok(Number.isFinite(echo[i]));
    peakIdle = Math.max(peakIdle, Math.abs(primary[i]));
  }

  assert.ok(peakIdle > 0.01 && peakIdle <= 0.14, `idle breathing wave should stay gentle, got ${peakIdle}`);
});
