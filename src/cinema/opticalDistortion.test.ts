import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAudioReactiveStageOptics,
  computeBarrelCurvedCrtPoint,
  computeCinemaOpticsFrameState,
  computeCurvedScanlinePath,
  computeFilmEmulsionArtifacts,
  computeGlitchDisplacementSlices,
  computeVhsTrackingSlices,
  createSmoothReactiveCameraRig,
  stepSmoothReactiveCameraRig,
} from './opticalDistortion';
import {
  computeOrbitalExplosionCamera,
  computeOrbitalExplosionState,
  computeSpaceshipFlightPose,
  resolveSupernovaCutId,
} from './orbitalExplosion3d';
import { eloxGroundHeightAt } from './eloxsphereGround3d';

test('computeBarrelCurvedCrtPoint genuinely bends scanlines along Brown-Conrady radial glass curvature (never flat straight bars)', () => {
  const w = 1280;
  const h = 720;
  const k = 0.16;

  // Center of top scanline (u=0, v=-0.8) vs left/right edges (u=±1, v=-0.8)
  const centerTop = computeBarrelCurvedCrtPoint(0, -0.8, w, h, k);
  const leftTop = computeBarrelCurvedCrtPoint(-1, -0.8, w, h, k);
  const rightTop = computeBarrelCurvedCrtPoint(1, -0.8, w, h, k);

  assert.ok(
    leftTop.y < centerTop.y - 8,
    `Top CRT scanline must bow upward toward the outer corner (leftY=${leftTop.y}, centerY=${centerTop.y})`,
  );
  assert.ok(
    Math.abs(leftTop.y - rightTop.y) < 0.001,
    'CRT barrel curvature must be symmetric across left and right edges',
  );

  // Bottom scanline bows symmetrically in the opposite direction
  const centerBot = computeBarrelCurvedCrtPoint(0, 0.8, w, h, k);
  const rightBot = computeBarrelCurvedCrtPoint(1, 0.8, w, h, k);
  assert.ok(
    rightBot.y > centerBot.y + 8,
    `Bottom CRT scanline must bow downward toward the outer corner (rightY=${rightBot.y}, centerY=${centerBot.y})`,
  );

  // Center scanline (v=0) stays strictly centered horizontally
  const midPath = computeCurvedScanlinePath(0, w, h, k, 16);
  assert.equal(midPath.length, 17);
  for (const pt of midPath) {
    assert.ok(Math.abs(pt.y - h * 0.5) < 0.01);
  }
});

test('computeVhsTrackingSlices emits smooth S-wave pixel-shear slices & bottom head-switching skew with zero output when disabled', () => {
  assert.deepEqual(
    computeVhsTrackingSlices({ height: 720, timeSec: 4.5, strength: 0 }),
    [],
  );

  const slices = computeVhsTrackingSlices({ height: 720, timeSec: 4.5, strength: 0.65 });
  assert.ok(slices.length >= 6, 'Active VHS tracking must produce multi-slice pixel shear band + bottom head-switch');
  assert.ok(
    slices.some((s) => Math.abs(s.shiftX) >= 2.0),
    'VHS tracking slices must genuinely displace horizontal pixels',
  );
  assert.ok(
    slices.some((s) => s.y >= 720 - 20),
    'VHS tracking must include authentic bottom-edge helical head-switching skew',
  );
  for (const s of slices) {
    assert.ok(s.y >= 0 && s.y < 720 && s.height > 0 && s.y + s.height <= 720);
  }
});

test('computeGlitchDisplacementSlices produces bounded real pixel-displacement strips scaling with prism split & overdrive', () => {
  assert.deepEqual(
    computeGlitchDisplacementSlices({
      physHeight: 1080,
      splitPx: 1.0,
      overdriveLevel: 0,
      seed: 12,
      dpr: 1,
    }),
    [],
  );

  const peak = computeGlitchDisplacementSlices({
    physHeight: 1080,
    splitPx: 9.2,
    overdriveLevel: 0.9,
    seed: 42,
    dpr: 2,
  });
  assert.equal(peak.length, 6);
  for (const sl of peak) {
    assert.ok(sl.sy >= 0 && sl.sy + sl.height <= 1080);
    assert.ok(Math.abs(sl.offsetX) >= 6, 'Glitch slice must actually shift image pixels horizontally');
    assert.ok(sl.rgbSplitX >= 2, 'Glitch slice must include optical RGB prism channel separation');
  }
});

test('computeFilmEmulsionArtifacts generates short organic curved hairs/specks instead of full-height vertical lines', () => {
  const flecks = computeFilmEmulsionArtifacts({
    width: 1280,
    height: 720,
    timeSec: 12.4,
    alpha: 0.35,
  });
  assert.ok(flecks.length >= 3);
  for (const f of flecks) {
    const len = Math.hypot(f.x1 - f.x0, f.y1 - f.y0);
    assert.ok(len <= 720 * 0.16, `Organic 35mm emulsion artifact must never span full viewport height (len=${len})`);
  }
});

test('computeCinemaOpticsFrameState drives smooth scene rack-focus pulls, bounded 24fps gate weave, aerial depth haze, and clean bypass', () => {
  const steady = computeCinemaOpticsFrameState({
    fadeAlpha: 1,
    timeSec: 4.12,
    intensity: 1,
    enableGlow: true,
    enableAnalog: true,
    layerCount: 3,
  });
  assert.equal(steady.rackFocusAlpha, 0, 'Steady non-transitioning shot must have 0 rack focus blur');
  assert.ok(steady.fieldCurvatureAlpha > 0.15, 'Active cinema shot should apply subtle peripheral lens softness');
  assert.ok(Math.abs(steady.gateWeaveX) <= 0.4 && Math.abs(steady.gateWeaveY) <= 0.4, '35mm gate weave must stay sub-pixel');
  assert.ok(steady.aerialHazeAlpha > 0.05, 'Multi-layer scenes must receive subtle aerial perspective separation');

  const midCut = computeCinemaOpticsFrameState({
    fadeAlpha: 0.5,
    timeSec: 4.12,
    intensity: 1,
    enableGlow: true,
    enableAnalog: true,
    layerCount: 2,
  });
  assert.ok(midCut.rackFocusAlpha >= 0.35, 'Mid-transition cut must smoothly peak optical rack-focus pull');

  const singlePlane = computeCinemaOpticsFrameState({
    fadeAlpha: 1,
    timeSec: 4.12,
    layerCount: 1,
  });
  assert.equal(singlePlane.aerialHazeAlpha, 0, 'Single-layer CGs should not inject inter-plane aerial haze');

  const bypassed = computeCinemaOpticsFrameState({
    fadeAlpha: 0.5,
    timeSec: 4.12,
    bypass: true,
    layerCount: 4,
  });
  assert.equal(bypassed.rackFocusAlpha, 0);
  assert.equal(bypassed.fieldCurvatureAlpha, 0);
  assert.equal(bypassed.gateWeaveX, 0);
  assert.equal(bypassed.gateWeaveY, 0);
  assert.equal(bypassed.aerialHazeAlpha, 0);
});

test('computeAudioReactiveStageOptics couples real audio transients to camera & optical passes without AI-slop', () => {
  const quiet = computeAudioReactiveStageOptics({
    trackId: 'custom',
    songTimeSec: 92.0,
    timeSec: 10.0,
    bass: 0.08,
    mid: 0.06,
    treble: 0.05,
    kickImpulse: 0.02,
    snareImpulse: 0,
    dropImpact: 0,
    minigunHeat: 0,
    playing: true,
  });

  const hardHit = computeAudioReactiveStageOptics({
    trackId: 'custom',
    songTimeSec: 92.0,
    timeSec: 10.0,
    bass: 0.92,
    mid: 0.78,
    treble: 0.84,
    kickImpulse: 0.95,
    kickFired: true,
    kickCount: 4,
    snareImpulse: 0.85,
    dropImpact: 0.72,
    minigunHeat: 0.4,
    playing: true,
  });

  assert.ok(hardHit.zoomPunch > quiet.zoomPunch + 0.025 && hardHit.zoomPunch <= 0.062, 'Kick + drop must drive silky bounded focal-length zoom punch');
  assert.ok(hardHit.rgbSplitAddPx > quiet.rgbSplitAddPx + 8, 'Kick + snare must surge real RGB optical prism split');
  assert.ok(hardHit.radialZoomBlur > quiet.radialZoomBlur + 0.35, 'Drop impact must trigger real pixel-buffer radial zoom blur');
  assert.ok(hardHit.vhsShearAdd > quiet.vhsShearAdd + 0.35, 'Snare + drop must drive magnetic VHS S-wave shear');
  assert.ok(hardHit.proMistAdd > quiet.proMistAdd + 0.12, 'Treble energy must drive Black Pro-Mist luminance halation');
  assert.ok(Math.abs(hardHit.recoilX) <= 4.5 && hardHit.recoilY >= 2.0 && hardHit.recoilY <= 4.6, 'Heavy transients must produce smooth bounded gimbal recoil without violent shake');
});

test('computeAudioReactiveStageOptics triggers genuine extreme cinema moments at Switch!, 600 BPM Singularity, and Supernova while keeping Calm Bridge & Outro strictly serene', () => {
  const switchShock = computeAudioReactiveStageOptics({
    trackId: 'custom',
    songTimeSec: 46.25,
    timeSec: 46.25,
    bass: 0.95,
    mid: 0.8,
    treble: 0.75,
    kickImpulse: 0.92,
    kickCount: 1,
    snareImpulse: 0.7,
    dropImpact: 0.9,
    minigunHeat: 0.2,
    playing: true,
  });
  assert.equal(switchShock.extremePhase, 'switch-shock');
  assert.ok(switchShock.negativeFlash >= 0.85, 'SWITCH! moment must trigger sakuga film-negative impact flash');
  assert.ok(Math.abs(switchShock.rollTargetRad) >= 0.03 && switchShock.rollTargetRad < 0, 'SWITCH! must sweep into a single committed Dutch-angle lens lean without whipping');
  assert.ok(switchShock.rgbSplitAddPx >= 14, 'SWITCH! must violently fracture real pixel prism slices');
  assert.ok(switchShock.crtBarrelK >= 0.22, 'SWITCH! must visibly bow curved CRT glass');

  const extratone = computeAudioReactiveStageOptics({
    trackId: 'custom',
    songTimeSec: 228.0,
    timeSec: 228.0,
    bass: 0.96,
    mid: 0.9,
    treble: 0.88,
    kickImpulse: 0.94,
    kickCount: 88,
    snareImpulse: 0.65,
    dropImpact: 0.6,
    minigunHeat: 0.95,
    playing: true,
  });
  assert.equal(extratone.extremePhase, 'extratone-singularity');
  assert.ok(extratone.radialZoomBlur >= 0.65, '600 BPM Singularity must drive deep radial zoom-blur warp');
  assert.ok(extratone.echoTrailAlpha >= 0.25, '600 BPM Singularity must drive real optical echo trail');
  assert.ok(extratone.rgbSplitAddPx >= 16, '600 BPM Singularity must surge real pixel glitch slices');
  assert.ok(extratone.crtBarrelK >= 0.24, '600 BPM Singularity must push convex CRT glass curvature');

  const supernova = computeAudioReactiveStageOptics({
    trackId: 'custom',
    songTimeSec: 238.7,
    timeSec: 238.7,
    bass: 0.92,
    mid: 0.88,
    treble: 0.95,
    kickImpulse: 0.88,
    snareImpulse: 0.3,
    dropImpact: 0.85,
    minigunHeat: 0.2,
    playing: true,
  });
  assert.equal(supernova.extremePhase, 'supernova-climax');
  assert.ok(supernova.exposureFlash >= 0.35 && supernova.exposureFlash <= 0.65, 'Supernova ignition must bloom photographic optical overexposure without clipping');
  assert.ok(supernova.proMistAdd >= 0.18, 'Supernova must surge highlight-extracted Pro-Mist radiance');

  for (const calmTime of [154.0, 294.0]) {
    const calm = computeAudioReactiveStageOptics({
      trackId: 'custom',
      songTimeSec: calmTime,
      timeSec: calmTime,
      bass: 0.4,
      mid: 0.4,
      treble: 0.5,
      kickImpulse: 0.5,
      snareImpulse: 0.4,
      dropImpact: 0.5,
      minigunHeat: 0.5,
      playing: true,
    });
    assert.equal(calm.extremePhase, 'calm-bridge');
    assert.equal(calm.negativeFlash, 0);
    assert.equal(calm.zoomPunch, 0);
    assert.equal(calm.rollTargetRad, 0);
    assert.equal(calm.rgbSplitAddPx, 0);
    assert.equal(calm.radialZoomBlur, 0);
    assert.equal(calm.echoTrailAlpha, 0);
  }

  // Real heard 303 Acid / Hard-Trance Arpeggio (155.8..174.6s) must stay actively kinetic!
  const acidArp = computeAudioReactiveStageOptics({
    trackId: 'custom',
    songTimeSec: 165.0,
    timeSec: 165.0,
    bass: 0.72,
    mid: 0.78,
    treble: 0.80,
    kickImpulse: 0.75,
    snareImpulse: 0.55,
    dropImpact: 0.45,
    minigunHeat: 0.35,
    playing: true,
  });
  assert.equal(acidArp.extremePhase, 'speedcore-surge');
  assert.ok(acidArp.zoomPunch > 0.015, '303 Acid Acceleration must drive active camera punch');
  assert.ok(acidArp.radialZoomBlur > 0.2, '303 Acid Acceleration must drive radial speed-warp');

  // Ep.Custom 3 (Binary Data): Liquid Strings (28..37s) serene, Overdrive (91.55..128.05s) kinetic
  const c3Strings = computeAudioReactiveStageOptics({
    trackId: 'custom3',
    songTimeSec: 32.0,
    timeSec: 32.0,
    bass: 0.35,
    mid: 0.45,
    treble: 0.55,
    kickImpulse: 0.3,
    snareImpulse: 0.2,
    dropImpact: 0.2,
    minigunHeat: 0,
    playing: true,
  });
  assert.equal(c3Strings.extremePhase, 'calm-bridge');
  assert.ok(c3Strings.zoomPunch <= 0.012, 'Liquid Strings lift keeps camera breathing silky and bounded');
  assert.equal(c3Strings.rgbSplitAddPx, 0);
  assert.equal(c3Strings.vhsShearAdd, 0);
  assert.equal(c3Strings.negativeFlash, 0);

  const c3Overdrive = computeAudioReactiveStageOptics({
    trackId: 'custom3',
    songTimeSec: 115.0,
    timeSec: 115.0,
    bass: 0.85,
    mid: 0.78,
    treble: 0.82,
    kickImpulse: 0.85,
    snareImpulse: 0.8,
    dropImpact: 0.75,
    minigunHeat: 0.5,
    playing: true,
  });
  assert.equal(c3Overdrive.extremePhase, 'extratone-singularity');
  assert.ok(c3Overdrive.zoomPunch > 0.02);

  const bypassed = computeAudioReactiveStageOptics({
    trackId: 'custom',
    songTimeSec: 46.25,
    timeSec: 46.25,
    bass: 1,
    mid: 1,
    treble: 1,
    kickImpulse: 1,
    snareImpulse: 1,
    dropImpact: 1,
    minigunHeat: 1,
    playing: true,
    bypass: true,
  });
  assert.equal(bypassed.extremePhase, 'none');
  assert.equal(bypassed.zoomPunch, 0);
  assert.equal(bypassed.negativeFlash, 0);
  assert.equal(bypassed.rgbSplitAddPx, 0);
  assert.equal(bypassed.radialZoomBlur, 0);

  const storyTrack = computeAudioReactiveStageOptics({
    trackId: 'carousel',
    songTimeSec: 120,
    timeSec: 120,
    bass: 0.9,
    mid: 0.8,
    treble: 0.8,
    kickImpulse: 0.9,
    snareImpulse: 0.8,
    dropImpact: 0.8,
    minigunHeat: 0.5,
    playing: true,
  });
  assert.equal(storyTrack.negativeFlash, 0);
  assert.equal(storyTrack.rollTargetRad, 0);
  assert.equal(storyTrack.echoTrailAlpha, 0);
  assert.ok(storyTrack.zoomPunch > 0 && storyTrack.zoomPunch <= 0.03);
});

test('computeGlitchDisplacementSlices scales gracefully up to extreme 18px splits with bounded coordinates', () => {
  const extreme = computeGlitchDisplacementSlices({
    physHeight: 1080,
    splitPx: 18.0,
    overdriveLevel: 0.9,
    seed: 99,
    dpr: 2,
  });
  assert.equal(extreme.length, 8);
  for (const sl of extreme) {
    assert.ok(sl.sy >= 0 && sl.sy + sl.height <= 1080);
    assert.ok(Math.abs(sl.offsetX) >= 12);
  }
});

test('stepSmoothReactiveCameraRig glides smoothly with zero harsh shake even under 600 BPM alternating kicks', () => {
  const rig = createSmoothReactiveCameraRig();
  const dt = 1 / 60;
  let prev = stepSmoothReactiveCameraRig(
    rig,
    computeAudioReactiveStageOptics({
      trackId: 'custom',
      songTimeSec: 224.0,
      timeSec: 224.0,
      bass: 0.9,
      mid: 0.85,
      treble: 0.85,
      kickImpulse: 0.95,
      kickCount: 0,
      snareImpulse: 0.7,
      dropImpact: 0.75,
      minigunHeat: 0.95,
      playing: true,
    }),
    dt,
    1280,
    720,
  );

  let maxDeltaX = 0;
  let maxDeltaY = 0;
  let maxDeltaRoll = 0;
  let maxDeltaZoom = 0;

  // Simulate 1.5 seconds of 600 BPM (10 kicks/sec) alternating kicks & snares at 60fps
  for (let frame = 1; frame <= 90; frame++) {
    const t = 224.0 + frame * dt;
    const kickCount = Math.floor(frame / 6);
    const kickImpulse = frame % 6 === 0 ? 1.0 : Math.max(0.1, 1.0 - (frame % 6) * 0.18);
    const snareImpulse = frame % 6 === 3 ? 0.9 : 0.1;
    const target = computeAudioReactiveStageOptics({
      trackId: 'custom',
      songTimeSec: t,
      timeSec: t,
      bass: 0.92,
      mid: 0.85,
      treble: 0.85,
      kickImpulse,
      kickCount,
      snareImpulse,
      dropImpact: 0.7,
      minigunHeat: 0.95,
      playing: true,
    });
    const cur = stepSmoothReactiveCameraRig(rig, target, dt, 1280, 720);
    maxDeltaX = Math.max(maxDeltaX, Math.abs(cur.shiftX - prev.shiftX));
    maxDeltaY = Math.max(maxDeltaY, Math.abs(cur.shiftY - prev.shiftY));
    maxDeltaRoll = Math.max(maxDeltaRoll, Math.abs(cur.roll - prev.roll));
    maxDeltaZoom = Math.max(maxDeltaZoom, Math.abs(cur.zoom - prev.zoom));
    assert.ok(cur.safeScale >= 1, 'Overscan scale must never shrink below 1');
    prev = cur;
  }

  assert.ok(maxDeltaX < 0.35, `Lateral camera glide must stay silky smooth per 60fps frame (got ${maxDeltaX.toFixed(3)}px)`);
  assert.ok(maxDeltaY < 0.45, `Vertical hydraulic cushion must stay smooth per 60fps frame (got ${maxDeltaY.toFixed(3)}px)`);
  assert.ok(maxDeltaRoll < 0.002, `Dutch-angle roll must glide smoothly without whipping (got ${maxDeltaRoll.toFixed(5)}rad)`);
  assert.ok(maxDeltaZoom < 0.004, `Zoom compression must breathe smoothly without twitching (got ${maxDeltaZoom.toFixed(5)})`);
});

test('Ep.Custom 2 (Ethereal Winter) optical reaction and 3D orbital explosion state/camera remain silky smooth across distant detonations and winter stillness', () => {
  const blast1Optics = computeAudioReactiveStageOptics({
    trackId: 'custom2',
    songTimeSec: 28.0,
    timeSec: 28.0,
    bass: 0.82,
    mid: 0.72,
    treble: 0.8,
    kickImpulse: 0.85,
    snareImpulse: 0.4,
    dropImpact: 0.8,
    minigunHeat: 0,
    playing: true,
  });
  const stellarOptics = computeAudioReactiveStageOptics({
    trackId: 'custom2',
    songTimeSec: 60.0,
    timeSec: 60.0,
    bass: 0.25,
    mid: 0.3,
    treble: 0.4,
    kickImpulse: 0.2,
    snareImpulse: 0.1,
    dropImpact: 0.1,
    minigunHeat: 0,
    playing: true,
  });
  const winterOptics = computeAudioReactiveStageOptics({
    trackId: 'custom2',
    songTimeSec: 175.0,
    timeSec: 175.0,
    bass: 0.2,
    mid: 0.2,
    treble: 0.3,
    kickImpulse: 0.1,
    snareImpulse: 0,
    dropImpact: 0,
    minigunHeat: 0,
    playing: true,
  });

  assert.equal(blast1Optics.extremePhase, 'drop-ignition');
  assert.equal(blast1Optics.negativeFlash, 0, 'Ep.Custom 2 never uses harsh negative strobes');
  assert.equal(blast1Optics.crtAlphaAdd, 0);
  assert.ok(blast1Optics.anamorphicAdd > 0.15 && blast1Optics.proMistAdd > 0.15);
  assert.equal(stellarOptics.extremePhase, 'calm-bridge');
  assert.equal(stellarOptics.zoomPunch, 0);
  assert.equal(winterOptics.extremePhase, 'calm-bridge');
  assert.equal(winterOptics.zoomPunch, 0);

  const drift = computeOrbitalExplosionState({ songTimeSec: 8, timeSec: 8, bass: 0.25, kickImpulse: 0.1, playing: true });
  const ignEarly = computeOrbitalExplosionState({ songTimeSec: 28.5, timeSec: 28.5, bass: 0.8, kickImpulse: 0.75, playing: true });
  const ignLate = computeOrbitalExplosionState({ songTimeSec: 32.5, timeSec: 32.5, bass: 0.75, kickImpulse: 0.5, playing: true });
  const sky = computeOrbitalExplosionState({ songTimeSec: 60, timeSec: 60, bass: 0.2, kickImpulse: 0.1, playing: true });
  const climax = computeOrbitalExplosionState({ songTimeSec: 98.0, timeSec: 98.0, bass: 0.88, kickImpulse: 0.8, playing: true });
  const coda = computeOrbitalExplosionState({ songTimeSec: 180, timeSec: 180, bass: 0.12, kickImpulse: 0, playing: true });

  assert.equal(drift.phase, 'drift');
  assert.equal(ignEarly.phase, 'ignition');
  assert.equal(sky.phase, 'stellar-sky');
  assert.equal(climax.phase, 'climax');
  assert.equal(coda.phase, 'winter-coda');
  assert.ok(ignEarly.explosionIntensity > sky.explosionIntensity + 0.4);
  assert.ok(climax.explosionIntensity > coda.explosionIntensity + 0.4);
  assert.ok(ignLate.shockwaveProgress > ignEarly.shockwaveProgress, 'Shockwave ring must expand smoothly over time');
  assert.ok(ignEarly.shockwaveOpacity > 0.2 && climax.shockwaveOpacity > 0.2);

  let prevCam = computeOrbitalExplosionCamera({ songTimeSec: 28.0, timeSec: 28.0, parallaxX: 0.1, parallaxY: -0.05, explosionIntensity: 0.8 });
  for (let i = 1; i <= 60; i++) {
    const t = 28.0 + i / 60;
    const cam = computeOrbitalExplosionCamera({ songTimeSec: t, timeSec: t, parallaxX: 0.1, parallaxY: -0.05, explosionIntensity: 0.8 });
    assert.ok(Math.abs(cam.posX - prevCam.posX) < 0.08, 'Orbital camera X must glide smoothly');
    assert.ok(Math.abs(cam.posY - prevCam.posY) < 0.08, 'Orbital camera Y must glide smoothly');
    assert.ok(Math.abs(cam.posZ - prevCam.posZ) < 0.08, 'Orbital camera Z must glide smoothly');
    assert.ok(cam.dampingLambda >= 1.5 && cam.dampingLambda <= 6.0);
    prevCam = cam;
  }

  // Verify active high-speed escape flight AWAY from Supernova (yaw ≈ PI -> flying toward +Z)
  const flightDrift = computeSpaceshipFlightPose({ songTimeSec: 10.0, timeSec: 10.0, explosionIntensity: 0.3 });
  const flightBlast = computeSpaceshipFlightPose({ songTimeSec: 36.0, timeSec: 36.0, explosionIntensity: 0.85 });
  const flightStellar = computeSpaceshipFlightPose({ songTimeSec: 65.0, timeSec: 65.0, explosionIntensity: 0.25 });
  const flightClimax = computeSpaceshipFlightPose({ songTimeSec: 106.0, timeSec: 106.0, explosionIntensity: 0.92 });
  const flightCoda = computeSpaceshipFlightPose({ songTimeSec: 185.0, timeSec: 185.0, explosionIntensity: 0.15 });

  assert.ok(Math.abs(flightBlast.yawRad - Math.PI) < 0.9, 'Fleeing starship must face AWAY from the Supernova (-Z) toward +Z');
  assert.ok(flightBlast.flightSpeed >= 40, 'Escape flight speed must be blistering fast through the asteroid belt');
  assert.ok(Math.hypot(flightBlast.posX - flightDrift.posX, flightBlast.posZ - flightDrift.posZ) > 0.8, 'Starship must actively fly through 3D space');
  assert.ok(
    Math.hypot(
      flightStellar.posX - flightBlast.posX,
      flightStellar.posY - flightBlast.posY,
      flightStellar.posZ - flightBlast.posZ,
    ) > 0.8,
    'Starship must travel to a distinct 3D flight position between Blast I and Stellar Sky',
  );
  assert.ok(flightClimax.flightSpeed > flightStellar.flightSpeed * 1.8, 'Climax escape flight must accelerate faster than Stellar Sky coasting');
  assert.ok(flightCoda.posZ < flightBlast.posZ - 3.0, 'Winter Coda starship should glide forward into the cosmic distance');

  // Verify 8 discrete cinematic film cuts across the full 03:13 timeline (Cut 8 at 148s = Ground View!)
  const expectedCuts: Array<[number, number]> = [
    [5.0, 1],
    [29.0, 2],
    [42.0, 3],
    [60.0, 4],
    [82.0, 5],
    [104.0, 6],
    [135.0, 7],
    [156.0, 8],
  ];
  for (const [sec, expectedCut] of expectedCuts) {
    assert.equal(resolveSupernovaCutId(sec), expectedCut, `Expected Cut ${expectedCut} at ${sec}s`);
    const cam = computeOrbitalExplosionCamera({ songTimeSec: sec, timeSec: sec, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.7 });
    assert.equal(cam.cutId, expectedCut, `Camera cutId must match Cut ${expectedCut} at ${sec}s`);
  }

  // Verify Cut 3 (broadside tracking) and Cut 4 (high overhead) occupy genuinely distinct 3D vantage points
  const camCut2 = computeOrbitalExplosionCamera({ songTimeSec: 30.0, timeSec: 30.0, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.8 });
  const camCut3 = computeOrbitalExplosionCamera({ songTimeSec: 44.0, timeSec: 44.0, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.7 });
  const camCut4 = computeOrbitalExplosionCamera({ songTimeSec: 62.0, timeSec: 62.0, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.3 });
  assert.ok(
    Math.hypot(camCut3.posX - camCut2.posX, camCut3.posY - camCut2.posY, camCut3.posZ - camCut2.posZ) > 2.2,
    'Cut 3 broadside tracking shot must jump to a distinct 3D vantage point from Cut 2',
  );
  assert.ok(camCut4.posY > camCut2.posY + 2.0, 'Cut 4 overhead Stellar Sky shot must elevate cleanly above Cut 2');

  // Verify Cut 7 orbital plunge & Cut 8 ground-level ELOXSPHERE looking-up scene
  const plungeState = computeOrbitalExplosionState({ songTimeSec: 135.0, timeSec: 135.0, bass: 0.82, kickImpulse: 0.7, playing: true });
  const plungeFlight = computeSpaceshipFlightPose({ songTimeSec: 135.0, timeSec: 135.0, explosionIntensity: 0.8 });
  const groundState = computeOrbitalExplosionState({ songTimeSec: 158.0, timeSec: 158.0, bass: 0.65, kickImpulse: 0.5, playing: true });
  const groundCam = computeOrbitalExplosionCamera({ songTimeSec: 158.0, timeSec: 158.0, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.6 });

  assert.equal(drift.damageIntensity, 0);
  assert.equal(drift.reentryIntensity, 0);
  assert.equal(drift.isGroundView, false);
  assert.ok(plungeState.damageIntensity > 0.75, 'Cut 7 starship must register severe hull damage & smoke wake');
  assert.ok(plungeState.reentryIntensity > 0.65, 'Cut 7 starship must ignite atmospheric re-entry bow-shock plasma');
  assert.ok(plungeState.eloxDescentProgress > 0.1, 'Cut 7 must actively descend toward ELOXSPHERE');
  assert.ok(plungeFlight.pitchRad < -0.45, 'Cut 7 damaged starship must pitch unmistakably nose-down toward ELOXSPHERE');
  assert.equal(groundState.isGroundView, true, 'Cut 8 (148..193s) must switch to 3D ground-level ELOXSPHERE view');
  assert.ok(groundCam.lookAtY > groundCam.posY + 6.0, 'Cut 8 ground camera must tilt UP toward the falling burning starship in the sky');
  assert.ok(eloxGroundHeightAt(0, -68) > eloxGroundHeightAt(0, 12) + 4.0, 'ELOXSPHERE far horizon mountains must rise above the foreground snowy valley');
});

test('computeAudioReactiveStageOptics fires aggressive >575 BPM drum-spam glitch optics ONLY on verified machine-gun rolls while keeping normal beats & Liquid Strings clean', () => {
  const normalBeat = computeAudioReactiveStageOptics({
    trackId: 'custom3',
    songTimeSec: 21.2,
    timeSec: 21.2,
    bass: 0.85,
    mid: 0.78,
    treble: 0.86,
    kickImpulse: 0.82,
    snareImpulse: 0.90,
    dropImpact: 0.70,
    minigunHeat: 0.6,
    playing: true,
  });
  const spamBurst = computeAudioReactiveStageOptics({
    trackId: 'custom3',
    songTimeSec: 24.85,
    timeSec: 24.85,
    bass: 0.85,
    mid: 0.78,
    treble: 0.86,
    kickImpulse: 0.82,
    snareImpulse: 0.90,
    dropImpact: 0.70,
    minigunHeat: 0.6,
    playing: true,
  });
  const maxBurst = computeAudioReactiveStageOptics({
    trackId: 'custom3',
    songTimeSec: 116.30,
    timeSec: 116.30,
    bass: 0.92,
    mid: 0.86,
    treble: 0.90,
    kickImpulse: 0.90,
    snareImpulse: 0.94,
    dropImpact: 0.85,
    minigunHeat: 0.88,
    playing: true,
  });
  const strings = computeAudioReactiveStageOptics({
    trackId: 'custom3',
    songTimeSec: 32.0,
    timeSec: 32.0,
    bass: 0.4,
    mid: 0.45,
    treble: 0.55,
    kickImpulse: 0.25,
    snareImpulse: 0.1,
    dropImpact: 0,
    minigunHeat: 0,
    playing: true,
  });

  assert.notEqual(normalBeat.extremePhase, 'extratone-singularity', 'Normal 215/430 BPM breakbeat must NOT misfire drum-spam glitch');

  assert.equal(spamBurst.extremePhase, 'extratone-singularity');
  assert.ok(spamBurst.rgbSplitAddPx >= 7.5, 'Verified machine-gun snare roll must surge RGB prism split');
  assert.ok(spamBurst.vhsShearAdd >= 0.50, 'Verified machine-gun snare roll must surge pixel VHS head-tracking shear');
  assert.ok(spamBurst.radialZoomBlur >= 0.25, 'Verified machine-gun snare roll must surge radial zoom blur');
  assert.ok(maxBurst.rgbSplitAddPx >= 9.5 && maxBurst.vhsShearAdd >= 0.60);

  assert.equal(strings.extremePhase, 'calm-bridge');
  assert.equal(strings.rgbSplitAddPx, 0);
  assert.equal(strings.vhsShearAdd, 0);
  assert.equal(strings.negativeFlash, 0);
});
