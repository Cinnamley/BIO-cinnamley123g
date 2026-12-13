import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCustom2ContinuousBeds,
  createCustom2SfxSchedulerState,
  CUSTOM2_SFX_CUES,
  evaluateCustom2SfxFrame,
} from './custom2SfxEngine';

test('CUSTOM2_SFX_CUES are strictly ordered chronologically across all 8 cuts', () => {
  assert.ok(CUSTOM2_SFX_CUES.length >= 10);
  for (let i = 1; i < CUSTOM2_SFX_CUES.length; i++) {
    assert.ok(
      CUSTOM2_SFX_CUES[i].timeSec > CUSTOM2_SFX_CUES[i - 1].timeSec,
      `Cue ${CUSTOM2_SFX_CUES[i].id} must come after ${CUSTOM2_SFX_CUES[i - 1].id}`,
    );
  }
});

test('evaluateCustom2SfxFrame triggers each cue exactly once during normal playback', () => {
  const sched = createCustom2SfxSchedulerState();
  const fired: string[] = [];

  for (let t = 0; t <= 170; t += 0.25) {
    const res = evaluateCustom2SfxFrame(sched, {
      songTimeSec: t,
      playing: true,
      bass: 0.4,
      isCockpitPov: false,
    });
    fired.push(...res.triggeredCues);
  }

  // Every cue in CUSTOM2_SFX_CUES should fire exactly once
  assert.equal(fired.length, CUSTOM2_SFX_CUES.length);
  for (const cue of CUSTOM2_SFX_CUES) {
    assert.equal(
      fired.filter((id) => id === cue.id).length,
      1,
      `Expected cue ${cue.id} to fire once`,
    );
  }
});

test('seeking forward or backward re-syncs cleanly without firing stale past cues', () => {
  const sched = createCustom2SfxSchedulerState();

  // Start near beginning
  evaluateCustom2SfxFrame(sched, {
    songTimeSec: 1.0,
    playing: true,
    bass: 0.3,
    isCockpitPov: false,
  });

  // Jump directly to 121.6s (skipping breath, ignition, broadside, climax, breach)
  const jumpRes = evaluateCustom2SfxFrame(sched, {
    songTimeSec: 121.6,
    playing: true,
    bass: 0.5,
    isCockpitPov: false,
  });
  assert.deepEqual(jumpRes.triggeredCues, []);

  // Stepping forward to 122.1s SHOULD trigger reentry-entry-crack
  const nextRes = evaluateCustom2SfxFrame(sched, {
    songTimeSec: 122.1,
    playing: true,
    bass: 0.5,
    isCockpitPov: false,
  });
  assert.deepEqual(nextRes.triggeredCues, ['reentry-entry-crack']);

  // Seeking backward to 25.0s resets and allows breath-riser to fire again at 25.5s
  const backRes = evaluateCustom2SfxFrame(sched, {
    songTimeSec: 25.0,
    playing: true,
    bass: 0.2,
    isCockpitPov: false,
  });
  assert.deepEqual(backRes.triggeredCues, []);

  const afterBackRes = evaluateCustom2SfxFrame(sched, {
    songTimeSec: 25.5,
    playing: true,
    bass: 0.2,
    isCockpitPov: false,
  });
  assert.deepEqual(afterBackRes.triggeredCues, ['breath-riser']);
});

test('computeCustom2ContinuousBeds adapts across orbital flight, cockpit POV, re-entry plunge, and ground view', () => {
  // Paused -> all beds silent
  const paused = computeCustom2ContinuousBeds({
    songTimeSec: 132,
    playing: false,
    bass: 0.5,
    isCockpitPov: false,
  });
  assert.equal(paused.engineHumGain, 0);
  assert.equal(paused.reentryRoarGain, 0);
  assert.equal(paused.winterWindGain, 0);

  // Orbital plunge Cut 7 (132s) outside vs cockpit POV
  const plungeOutside = computeCustom2ContinuousBeds({
    songTimeSec: 132,
    playing: true,
    bass: 0.6,
    isCockpitPov: false,
  });
  const plungeCockpit = computeCustom2ContinuousBeds({
    songTimeSec: 132,
    playing: true,
    bass: 0.6,
    isCockpitPov: true,
  });
  assert.ok(plungeOutside.reentryRoarGain > 0.45);
  assert.ok(plungeOutside.damageCrackleLevel > 0.5);
  assert.ok(
    plungeCockpit.cabinLowpassHz < plungeOutside.cabinLowpassHz * 0.2,
    'Cockpit POV should muffle exterior acoustics into warm pressurized cabin resonance',
  );
  assert.ok(plungeCockpit.reentryFilterHz < plungeOutside.reentryFilterHz);

  // Cut 8 Ground View & Winter Coda (172s): engine hum off, frozen winter wind active
  const groundCoda = computeCustom2ContinuousBeds({
    songTimeSec: 172,
    playing: true,
    bass: 0.2,
    isCockpitPov: false,
  });
  assert.equal(groundCoda.engineHumGain, 0);
  assert.ok(groundCoda.winterWindGain > 0.35);
});
