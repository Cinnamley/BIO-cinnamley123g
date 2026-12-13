import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeIntroToRuin3DCamera,
  computeIntroToRuin3DState,
  fillAltarLightningPositions,
  ruinGroundHeightAt,
} from './introToRuin3dMath';

test('ruinGroundHeightAt keeps ceremonial causeway and boss altar flat while raising natural outer canyon cliffs', () => {
  // Causeway center & Boss Altar plaza stay flat at 0
  assert.equal(ruinGroundHeightAt(0, 10), 0);
  assert.equal(ruinGroundHeightAt(3.5, 4), 0);
  assert.equal(ruinGroundHeightAt(0, -12), 0);

  // Outer canyon cliffs rise smoothly for natural outdoor perimeter framing
  const leftCliff = ruinGroundHeightAt(-36, 0);
  const rightCliff = ruinGroundHeightAt(36, 0);
  const backCliff = ruinGroundHeightAt(0, -44);
  assert.ok(leftCliff > 4.0, `Expected left cliff > 4, got ${leftCliff}`);
  assert.ok(rightCliff > 4.0, `Expected right cliff > 4, got ${rightCliff}`);
  assert.ok(backCliff > 6.0, `Expected back cliff > 6, got ${backCliff}`);
});

test('computeIntroToRuin3DState matches canonical Intro to Ruin 5-act choreography, monochrome window, and Boss Awakening', () => {
  const act1 = computeIntroToRuin3DState({ songTimeSec: 5.0, bass: 0.3, playing: true });
  assert.equal(act1.act, 1);
  assert.equal(act1.monochromeFactor, 0);
  assert.equal(act1.bossAwakening, 0);
  assert.equal(act1.showChildOfMan, false);

  // Exact "BE AFRAID. / CHILD OF MAN." cut-in window (45.943s..46.629s)
  const cutIn = computeIntroToRuin3DState({ songTimeSec: 46.2, bass: 0.85, playing: true });
  assert.equal(cutIn.act, 3);
  assert.equal(cutIn.showChildOfMan, true);

  // Act IV Hollow Monochrome desaturation window (91.514s..112.457s = full monochrome)
  const mono = computeIntroToRuin3DState({ songTimeSec: 100.0, bass: 0.25, playing: true });
  assert.equal(mono.act, 4);
  assert.equal(mono.monochromeFactor, 1);

  // Act V Boss Awakening (118.5s+)
  const boss = computeIntroToRuin3DState({ songTimeSec: 122.0, bass: 0.9, playing: true });
  assert.equal(boss.act, 5);
  assert.equal(boss.bossAwakening, 1);
  assert.ok(boss.ringSpinSpeed > mono.ringSpinSpeed, 'Boss act rings must spin faster than Hollow Monochrome');

  // Interactive Boss Altar click/hold surge boosts spin, beam intensity, and flash impulse
  const surged = computeIntroToRuin3DState({ songTimeSec: 10.0, bass: 0.3, playing: true, altarSurge: 0.95 });
  assert.ok(surged.ringSpinSpeed > act1.ringSpinSpeed + 1.0);
  assert.ok(surged.beamIntensity > act1.beamIntensity + 0.3);
  assert.ok(surged.flashImpulse > act1.flashImpulse + 0.4);
});

test('fillAltarLightningPositions generates finite jagged 3D lightning segments cleanly in-place', () => {
  const buf = new Float32Array(6 * 10 * 2 * 3);
  fillAltarLightningPositions(buf, 6, 10, 42.5, 0.85);
  let nonZero = 0;
  for (let i = 0; i < buf.length; i++) {
    assert.ok(Number.isFinite(buf[i]), `Lightning coordinate at ${i} must be finite`);
    if (Math.abs(buf[i]) > 0.01) nonZero++;
  }
  assert.ok(nonZero > buf.length * 0.7, 'Lightning buffer must be populated with active 3D coordinates');
});

test('computeIntroToRuin3DCamera produces valid finite poses across all camera modes, drag-orbit, and altarSurge', () => {
  const modes = ['auto', 'wide', 'low', 'orbit', 'close'] as const;
  for (const cameraMode of modes) {
    const pose = computeIntroToRuin3DCamera({
      songTimeSec: 55.0,
      timeSec: 55.0,
      act: 3,
      bass: 0.65,
      parallaxX: 0.25,
      parallaxY: -0.15,
      cameraMode,
      dragOrbit: null,
      flashImpulse: 0.4,
      glitchPulse: 0.3,
      showChildOfMan: false,
    });
    assert.ok(Number.isFinite(pose.posX) && Number.isFinite(pose.posY) && Number.isFinite(pose.posZ));
    assert.ok(pose.posY >= 1.2, `Camera must stay above causeway floor in ${cameraMode}`);
    assert.ok(pose.fov >= 38 && pose.fov <= 68);
  }

  const calmPose = computeIntroToRuin3DCamera({
    songTimeSec: 10.0,
    timeSec: 10.0,
    act: 1,
    bass: 0.2,
    parallaxX: 0,
    parallaxY: 0,
    cameraMode: 'wide',
    dragOrbit: null,
    flashImpulse: 0,
    glitchPulse: 0,
    showChildOfMan: false,
    altarSurge: 0,
  });
  const surgePose = computeIntroToRuin3DCamera({
    songTimeSec: 10.0,
    timeSec: 10.0,
    act: 1,
    bass: 0.2,
    parallaxX: 0,
    parallaxY: 0,
    cameraMode: 'wide',
    dragOrbit: null,
    flashImpulse: 0,
    glitchPulse: 0,
    showChildOfMan: false,
    altarSurge: 1.0,
  });
  assert.ok(surgePose.fov < calmPose.fov, 'Boss Altar surge must tighten camera FOV for tactile focus punch');

  const orbited = computeIntroToRuin3DCamera({
    songTimeSec: 125.0,
    timeSec: 125.0,
    act: 5,
    bass: 0.7,
    parallaxX: 0,
    parallaxY: 0,
    cameraMode: 'auto',
    dragOrbit: { yawOffsetRad: 0.9, pitchOffsetRad: 0.25, distOffset: 3.0, active: true },
    flashImpulse: 0,
    glitchPulse: 0,
    showChildOfMan: false,
  });
  assert.ok(Number.isFinite(orbited.posX) && orbited.posY >= 1.2);
});
