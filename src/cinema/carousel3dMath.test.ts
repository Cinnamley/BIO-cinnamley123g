import test from 'node:test';
import assert from 'node:assert/strict';
import { computeActCameraBlocking } from './director';
import {
  computeBulletTimeScale,
  computeCameraOrbitRig,
  computeCarouselKinematics,
  computeFilmShaderParams,
  computePoleBobY,
  createBulletTimeShards,
  evaluateBulletTimeShard,
  normalizeAngleDelta,
  stepDoubleDamped,
  stepDoubleDampedAngle,
} from './carousel3dMath';

test('computeCarouselKinematics escalates speed and shifts color temperature across Acts I-V', () => {
  const act1 = computeCarouselKinematics({ act: 1, timeSec: 5, bass: 0.1, deadProgress: 0 });
  const act3 = computeCarouselKinematics({ act: 3, timeSec: 5, bass: 0.3, deadProgress: 0 });
  const act4 = computeCarouselKinematics({ act: 4, timeSec: 5, bass: 0.7, deadProgress: 0 });
  const act5Dead = computeCarouselKinematics({ act: 5, timeSec: 5, bass: 0.2, deadProgress: 0.85 });

  assert.ok(Math.abs(act3.angularVelocityRad) > Math.abs(act1.angularVelocityRad), 'Act III spins faster than Act I');
  assert.ok(Math.abs(act4.angularVelocityRad) > Math.abs(act3.angularVelocityRad), 'Act IV surges faster than Act III');
  assert.ok(act5Dead.bulbIntensity < act1.bulbIntensity, 'Lamps dim during Act V dead shatter');
  assert.notEqual(act1.keyColorHex, act4.keyColorHex, 'Act IV shifts to crimson lighting');
});

test('computePoleBobY produces staggered sinusoidal motion around carousel perimeter', () => {
  const p0 = computePoleBobY(0, 8, 0, 0.4);
  const p1 = computePoleBobY(1, 8, 0, 0.4);
  const p2 = computePoleBobY(2, 8, 0, 0.4);

  assert.ok(Math.abs(p0) < 0.001, 'Pole 0 starts at midpoint');
  assert.ok(p1 > 0.35, 'Pole 1 rises to crest');
  assert.ok(Math.abs(p2) < 0.001, 'Pole 2 crosses midpoint in opposite phase');
});

test('computeFilmShaderParams adapts halation, aberration, and desaturation across Acts and filters', () => {
  const act1 = computeFilmShaderParams({
    act: 1,
    filterMode: 'porcelain',
    bass: 0.1,
    deadProgress: 0,
    isClimaxCut: false,
    filmBurnFlash: 0,
  });
  const act4 = computeFilmShaderParams({
    act: 4,
    filterMode: 'vhs',
    bass: 0.8,
    deadProgress: 0,
    isClimaxCut: true,
    filmBurnFlash: 0.6,
  });
  const act5Mono = computeFilmShaderParams({
    act: 5,
    filterMode: 'mono',
    bass: 0.2,
    deadProgress: 0.9,
    isClimaxCut: false,
    filmBurnFlash: 0,
  });

  assert.ok(act4.chromaticAberration > act1.chromaticAberration, 'Act IV VHS increases chromatic aberration');
  assert.ok(act4.anamorphicFlare > act1.anamorphicFlare, 'Climax + burn boosts anamorphic flare');
  assert.ok(act5Mono.desaturation >= 0.94, 'Act V monochrome filter desaturates frame');
});

test('bullet-time porcelain shards stay hidden at rest, slow time at apex, and disperse in 3D space', () => {
  const shards = createBulletTimeShards(36, 419);
  assert.equal(shards.length, 36);

  const rest = evaluateBulletTimeShard(shards[0], 0, 0, 10);
  assert.equal(rest.visible, false, 'Shards are hidden before fracture');

  const active = evaluateBulletTimeShard(shards[0], 0.45, 0, 10);
  assert.equal(active.visible, true, 'Shards appear during shatter');
  const distFromOrigin = Math.hypot(
    active.x - shards[0].originX,
    active.y - shards[0].originY,
    active.z - shards[0].originZ,
  );
  assert.ok(distFromOrigin > 0.4, 'Active shards travel outward in 3D');

  const normalTime = computeBulletTimeScale(0, 0);
  const apexTime = computeBulletTimeScale(0.38, 0);
  assert.equal(normalTime, 1);
  assert.ok(apexTime < 0.25, 'Bullet-time slows dramatically at shatter apex');
});

test('computeCameraOrbitRig syncs parallax and applies Hitchcock FOV shift in Act III', () => {
  const blocking1 = computeActCameraBlocking({ act: 1, timeSec: 2.5, bass: 0.1, deadProgress: 0 });
  const blocking3 = computeActCameraBlocking({ act: 3, timeSec: 2.5, bass: 0.4, deadProgress: 0 });

  const camLeft = computeCameraOrbitRig({
    act: 1,
    timeSec: 2.5,
    parallaxX: -0.8,
    parallaxY: 0,
    blocking: blocking1,
    deadProgress: 0,
    bulletTimeAmount: 0,
  });
  const camRight = computeCameraOrbitRig({
    act: 1,
    timeSec: 2.5,
    parallaxX: 0.8,
    parallaxY: 0,
    blocking: blocking1,
    deadProgress: 0,
    bulletTimeAmount: 0,
  });
  const camAct3 = computeCameraOrbitRig({
    act: 3,
    timeSec: 2.5,
    parallaxX: 0,
    parallaxY: 0,
    blocking: blocking3,
    deadProgress: 0,
    bulletTimeAmount: 0,
  });
  const camLow = computeCameraOrbitRig({
    act: 2,
    timeSec: 2.5,
    parallaxX: 0,
    parallaxY: 0,
    blocking: blocking1,
    deadProgress: 0,
    bulletTimeAmount: 0,
    cameraMode: 'low',
  });
  const camClose = computeCameraOrbitRig({
    act: 4,
    timeSec: 2.5,
    parallaxX: 0,
    parallaxY: 0,
    blocking: blocking3,
    deadProgress: 0,
    bulletTimeAmount: 0,
    cameraMode: 'close',
  });
  const camBullet = computeCameraOrbitRig({
    act: 5,
    timeSec: 6.0,
    parallaxX: 0,
    parallaxY: 0,
    blocking: blocking3,
    deadProgress: 0.45,
    bulletTimeAmount: 1,
    cameraMode: 'auto',
  });

  assert.ok(camRight.posX > camLeft.posX, 'Camera tracks horizontal parallax');
  assert.notEqual(camAct3.fov, 42, 'Act III applies dynamic Vertigo FOV shift');
  assert.equal(camLow.shotId, 'low');
  assert.ok(camLow.posY < 0 && camLow.lookAtY > 0.5, 'Low-angle hero shot looks upward into canopy');
  assert.ok(camClose.posZ < camLow.posZ, 'Close push-in moves tighter toward carousel');
  assert.equal(camBullet.shotId, 'bullet_orbit', 'Dead shatter switches to 360 bullet-time orbit');
  assert.ok(Math.abs(camRight.lyricTiltYDeg) > 0, 'Camera yaw couples to 3D lyric perspective tilt');
  assert.ok(camLow.dampingLambda <= 2.0, 'Steadicam damping stays gentle and unhurried');
});

test('stepDoubleDamped produces silky S-curve ease-in without frame-1 snap or overshoot', () => {
  const ch = { mid: 0, value: 0 };
  const target = 10;
  const lambda = 1.6;
  const dt = 1 / 60;

  const firstFrameStep = stepDoubleDamped(ch, target, lambda, dt);
  const singleStageFirstFrame = target * (1 - Math.exp(-lambda * dt));

  assert.ok(
    firstFrameStep < singleStageFirstFrame * 0.15,
    '2-stage S-curve starts far gentler than single-stage exponential step',
  );

  let maxVal = firstFrameStep;
  for (let i = 0; i < 360; i++) {
    maxVal = Math.max(maxVal, stepDoubleDamped(ch, target, lambda, dt));
  }
  assert.ok(ch.value > 9.85 && ch.value <= 10.0001, 'Converges cleanly to target after ~6s without overshoot');
  assert.ok(maxVal <= 10.0001, 'Never overshoots target');
});

test('stepDoubleDampedAngle and bullet_orbit never pinwheel when scrubbing into/out of Act V at large timeSec', () => {
  assert.ok(Math.abs(normalizeAngleDelta(Math.PI * 12 + 0.25) - 0.25) < 1e-6);
  assert.ok(Math.abs(normalizeAngleDelta(-Math.PI * 10 - 0.4) + 0.4) < 1e-6);

  const blocking = computeActCameraBlocking({ act: 5, timeSec: 300, bass: 0.3, deadProgress: 0.4 });
  const camLateBullet = computeCameraOrbitRig({
    act: 5,
    timeSec: 300,
    parallaxX: 0,
    parallaxY: 0,
    blocking,
    deadProgress: 0.45,
    bulletTimeAmount: 1,
    cameraMode: 'auto',
  });
  assert.ok(
    Math.abs(camLateBullet.yawRad) < 1.6,
    `bullet_orbit yawRad stays bounded at t=300s (got ${camLateBullet.yawRad})`,
  );

  // Even if fed a massive synthetic 35-radian angle jump, shortest-arc damping caps velocity and travel <= PI
  const ch = { mid: 0, value: 0 };
  const dt = 1 / 60;
  let prev = ch.value;
  let totalTravel = 0;
  let maxAngularVel = 0;
  for (let i = 0; i < 360; i++) {
    const next = stepDoubleDampedAngle(ch, 35.0, 1.5, dt, 1.05);
    const delta = Math.abs(next - prev);
    totalTravel += delta;
    maxAngularVel = Math.max(maxAngularVel, delta / dt);
    prev = next;
  }
  assert.ok(totalTravel <= Math.PI + 0.05, `Shortest-arc travel stayed <= PI (got ${totalTravel.toFixed(3)})`);
  assert.ok(maxAngularVel <= 1.06, `Angular velocity stayed capped <= 1.05 rad/s (got ${maxAngularVel.toFixed(3)})`);
});

