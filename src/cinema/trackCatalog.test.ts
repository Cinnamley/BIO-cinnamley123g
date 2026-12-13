import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAM_MODES_CUSTOM2,
  CAM_MODES_DEFAULT,
  CAROUSEL_ACTS,
  FILTER_MODES,
  RAW_CUES,
  TRACK_CATALOG,
  clamp,
  clamp01,
  compileCuts,
  easeInCubic,
  easeInExpo,
  easeInOutCubic,
  easeInOutSine,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  easeOutQuint,
  formatMMSS,
  mulberry32,
  segmentClauseMicro,
} from './trackCatalog';
import { computeHeartForTrack, ecgWaveValue } from './audioSynthHelpers';
import { JizuraCameraRig } from './backdrop2dRenderer';

test('TRACK_CATALOG exposes all 8 episodes with valid audio files and acts', () => {
  const ids = ['carousel', 'huntress', 'custom', 'custom2', 'custom3', 'custom4', 'custom5', 'custom6'];
  for (const id of ids) {
    const entry = TRACK_CATALOG[id];
    assert.ok(entry, `Missing track ${id}`);
    assert.equal(entry.id, id);
    assert.ok(entry.audioFiles.length >= 1);
    assert.ok(entry.acts.length >= 3);
    assert.ok(entry.defaultDuration > 60);
  }
  assert.equal(CAROUSEL_ACTS.length, 5);
  assert.ok(CAM_MODES_CUSTOM2.includes('cockpit'));
  assert.ok(!CAM_MODES_DEFAULT.includes('cockpit'));
  assert.ok(FILTER_MODES.includes('auto'));
});

test('compileCuts compiles all 72 carousel cues with valid monotonic timing', () => {
  const cuts = compileCuts(RAW_CUES);
  assert.equal(cuts.length, 72);
  for (let i = 0; i < cuts.length; i++) {
    const c = cuts[i];
    assert.equal(c.idx, i);
    assert.ok(c.clauses.length >= 1);
    assert.ok(c.end >= c.t);
    if (i > 0) {
      assert.ok(c.t > cuts[i - 1].t, `Cut ${i} timestamp should increase monotonically`);
    }
    for (const cl of c.clauses) {
      assert.ok(cl.absStart >= c.t - 1e-6);
      assert.ok(cl.absEnd > cl.absStart);
      assert.ok(cl.micro.length >= 1 && cl.micro.length <= 3);
    }
  }
});

test('segmentClauseMicro preserves short strings and spaced syllables cleanly', () => {
  assert.deepEqual(segmentClauseMicro('หมุน'), ['หมุน']);
  assert.deepEqual(segmentClauseMicro('ไ ด้'), ['ไ ด้']);
  const chunks = segmentClauseMicro('สนุกมากเลยแหละ');
  assert.ok(chunks.length >= 1 && chunks.length <= 3);
  assert.equal(chunks.join(''), 'สนุกมากเลยแหละ');
});

test('mulberry32 is deterministic and stays in [0, 1)', () => {
  const a = mulberry32(852);
  const b = mulberry32(852);
  for (let i = 0; i < 32; i++) {
    const va = a();
    const vb = b();
    assert.equal(va, vb);
    assert.ok(va >= 0 && va < 1);
  }
});

test('math, easing functions, and formatMMSS satisfy exact boundary contracts', () => {
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(easeOutExpo(1), 1);
  assert.equal(easeInExpo(0), 0);
  assert.equal(easeOutQuint(0), 0);
  assert.equal(easeOutQuint(1), 1);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeInCubic(0), 0);
  assert.ok(Math.abs(easeInOutSine(0)) < 1e-12);
  assert.equal(easeInOutSine(1), 1);
  assert.ok(easeOutBack(0.5) > 0.5);
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);

  assert.equal(formatMMSS(0), '00:00');
  assert.equal(formatMMSS(-10), '00:00');
  assert.equal(formatMMSS(125.9), '02:05');
});

test('computeHeartForTrack models narrative vitality curves across episodes', () => {
  assert.equal(computeHeartForTrack('carousel', 10), 100);
  assert.ok(computeHeartForTrack('carousel', 100) < 100 && computeHeartForTrack('carousel', 100) > 40);
  assert.equal(computeHeartForTrack('carousel', 180), 0);
  assert.ok(computeHeartForTrack('carousel', 216) >= 1 && computeHeartForTrack('carousel', 216) <= 12);

  assert.equal(computeHeartForTrack('huntress', 0), 12);
  assert.equal(computeHeartForTrack('huntress', 245), 100);

  assert.equal(computeHeartForTrack('custom2', 60), 88);
  assert.equal(computeHeartForTrack('custom2', 175), 88);
});

test('ecgWaveValue flatlines at hp <= 0 and spikes positively on R wave', () => {
  assert.equal(ecgWaveValue(0.34, 0, 5, 0.5), 0);
  const rPeak = ecgWaveValue(0.349, 100, 1, 0);
  const sDip = ecgWaveValue(0.399, 100, 1, 0);
  assert.ok(rPeak > 0.85, `Expected strong R peak, got ${rPeak}`);
  assert.ok(sDip < -0.25, `Expected negative S dip, got ${sDip}`);
});

test('JizuraCameraRig springs smoothly toward whipTo targets', () => {
  const cam = new JizuraCameraRig({
    getBlocking: () => ({ dollyZoom: 1.1 }),
    getParallaxPx: () => 0.5,
  });
  cam.whipTo(40, -24, 1.08, 0.05);
  for (let i = 0; i < 260; i++) {
    cam.update(0.016, 2, true, 0.1);
  }
  assert.ok(Math.abs(cam.x - 40) < 0.5);
  assert.ok(Math.abs(cam.y - -24) < 0.5);
  assert.ok(Math.abs(cam.zoom - 1.08) < 0.02);
  const tf = cam.getTransform(2, 0.1);
  assert.ok(tf.zoom > cam.zoom);
  assert.ok(Math.abs(tf.rot - (cam.rot + 0.006)) < 1e-6);
});
