import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudioTransientDetector } from './audioTransientDetector';

function makeSpectrum(subLevel: number, midLevel = 0.08, highLevel = 0.06, clickLevel = 0.06): Uint8Array {
  // 256 bins for fftSize=512 at 48kHz -> 93.75 Hz per bin
  // Sub/kick 35..175Hz -> bin 1..2; mid 220..2000Hz -> bin 2..22; click 2200..5200Hz -> bin 23..56; high -> bin 43..150
  const data = new Uint8Array(256);
  for (let i = 1; i < 256; i++) {
    const hz = i * (48000 / 512);
    let val = 0.02;
    if (hz >= 35 && hz <= 185) val = Math.max(val, subLevel);
    if (hz >= 220 && hz <= 2000) val = Math.max(val, midLevel);
    if (hz >= 2200 && hz <= 5200) val = Math.max(val, clickLevel);
    if (hz >= 4000 && hz <= 14000) val = Math.max(val, highLevel);
    data[i] = Math.min(255, Math.max(0, Math.round(val * 255)));
  }
  return data;
}

test('AudioTransientDetector tracks 300 BPM (5 Hz) kicks discretely with crisp inter-beat decay', () => {
  const det = createAudioTransientDetector();
  const dt = 1 / 60;
  let kickFires = 0;
  let minMidBeatImpulse = 1;

  // Simulate 2.0 seconds of 300 BPM quarter-note kicks (every 0.200s -> 10 kicks total)
  for (let frame = 0; frame < 120; frame++) {
    const t = frame * dt;
    const phase = (t % 0.2) / 0.2;
    const isHit = phase < 0.14;
    const freq = makeSpectrum(isHit ? 0.92 : 0.06, 0.12, 0.10, isHit ? 0.72 : 0.05);
    const out = det.update({ nowSec: t, dt, freqData: freq, sampleRate: 48000, fftSize: 512, playing: true });
    if (out.kickFired) kickFires++;
    if (phase > 0.72 && phase < 0.92 && frame > 15) {
      minMidBeatImpulse = Math.min(minMidBeatImpulse, out.kickImpulse);
    }
  }

  assert.ok(kickFires >= 9 && kickFires <= 11, `Expected ~10 discrete 300 BPM kicks, got ${kickFires}`);
  assert.ok(minMidBeatImpulse < 0.35, `Kick impulse must decay crisply between 300 BPM hits, got ${minMidBeatImpulse}`);
});

test('AudioTransientDetector detects rapid-fire minigun kick-spam (12 Hz = 720 BPM) and ramps minigunHeat', () => {
  const det = createAudioTransientDetector();
  const dt = 1 / 60;
  let lastOut = det.update({ nowSec: 0, dt, freqData: makeSpectrum(0.05), playing: true });
  let fires = 0;

  // 12 kicks/sec -> period = 83.3ms (well above 42ms refractory gate)
  const period = 1 / 12;
  for (let frame = 1; frame <= 90; frame++) {
    const t = frame * dt;
    const phase = (t % period) / period;
    const isHit = phase < 0.26;
    const freq = makeSpectrum(isHit ? 0.95 : 0.05, 0.22, 0.18, isHit ? 0.85 : 0.06);
    lastOut = det.update({ nowSec: t, dt, freqData: freq, sampleRate: 48000, fftSize: 512, playing: true });
    if (lastOut.kickFired) fires++;
  }

  assert.ok(fires >= 14, `Expected >=14 discrete minigun triggers in 1.5s at 12Hz, got ${fires}`);
  assert.ok(lastOut.kickRateHz >= 8.5, `Expected high kickRateHz >= 8.5, got ${lastOut.kickRateHz}`);
  assert.ok(lastOut.minigunHeat >= 0.7, `Expected minigunHeat >= 0.7 during kick-spam, got ${lastOut.minigunHeat}`);
});

test('AudioTransientDetector enforces 42ms refractory gate and detects snare + heavy drop impacts', () => {
  const det = createAudioTransientDetector();
  const dt = 0.016;

  // Quiet floor
  det.update({ nowSec: 0.0, dt, freqData: makeSpectrum(0.04, 0.04, 0.04, 0.04), playing: true });

  // Heavy kick + snare simultaneous hit -> dropImpact fires
  const hit1 = det.update({
    nowSec: 0.016,
    dt,
    freqData: makeSpectrum(0.96, 0.88, 0.82, 0.90),
    playing: true,
  });
  assert.equal(hit1.kickFired, true);
  assert.equal(hit1.snareFired, true);
  assert.ok(hit1.dropImpact >= 0.65, `Expected strong dropImpact on simultaneous kick+snare, got ${hit1.dropImpact}`);

  // 16ms later (inside 42ms refractory window): must NOT double-trigger kick
  const blocked = det.update({
    nowSec: 0.032,
    dt,
    freqData: makeSpectrum(0.99, 0.2, 0.2, 0.95),
    playing: true,
  });
  assert.equal(blocked.kickFired, false, 'Refractory gate must suppress double-fire within 42ms');
});

test('AudioTransientDetector synthetic 300 BPM minigun fallback fires crisply and respects calmPiano', () => {
  const det = createAudioTransientDetector();
  const dt = 1 / 60;
  let intenseKicks = 0;
  let peakHeat = 0;

  for (let i = 0; i < 120; i++) {
    const out = det.updateSynthetic({
      songTimeSec: 170 + i * dt,
      dt,
      bpm: 300,
      intensity: 0.98,
      calmPiano: false,
      minigunBurst: true,
      playing: true,
    });
    if (out.kickFired) intenseKicks++;
    peakHeat = Math.max(peakHeat, out.minigunHeat);
  }
  assert.ok(intenseKicks >= 15, `Synthetic 300 BPM minigun should fire rapid kicks, got ${intenseKicks}`);
  assert.ok(peakHeat > 0.65, `Synthetic minigunBurst should ramp minigunHeat, got ${peakHeat}`);

  det.reset();
  const calm = det.updateSynthetic({
    songTimeSec: 5.0,
    dt,
    bpm: 120,
    intensity: 0.2,
    calmPiano: true,
    minigunBurst: false,
    playing: true,
  });
  assert.equal(calm.minigunHeat, 0);
  assert.equal(calm.snareFired, false);
});
