import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFreeDragDelta,
  applyFreeZoomDelta,
  computeCockpitPovCamera,
  createCutOpticalImpulseState,
  createFreeDragOrbitState,
  resetFreeDragOrbit,
  rotateShipLocalToWorld,
  stepCutOpticalImpulse,
  stepFreeDragOrbit,
  triggerCutOpticalImpulse,
} from './orbitalCinemaCraft';
import {
  computeMemoryTimeDilation,
  computeOrbitalExplosionCamera,
  computeSpaceshipFlightPose,
} from './orbitalExplosion3d';
import { computeGroundMeteorProgress } from './eloxsphereGround3d';
import { computeCustom2ContinuousBeds } from './custom2SfxEngine';

describe('Ep.Custom 2 Pro-Grade Cinema Craft — Free-Drag 360° Orbit', () => {
  it('converts pointer drag deltas into bounded azimuth/elevation and elastically returns to 0 after idle', () => {
    const st = createFreeDragOrbitState();
    applyFreeDragDelta(st, -260, 120, 1440, 900, 0.016);
    assert.ok(st.yawOffsetRad > 0.5, 'horizontal drag should rotate azimuth smoothly');
    assert.ok(st.pitchOffsetRad > 0.2, 'vertical drag should adjust elevation smoothly');
    assert.equal(st.isDragging, true);

    applyFreeZoomDelta(st, 180);
    assert.ok(st.distOffset > 0.5, 'wheel zoom should smoothly offset dolly distance');

    // Release pointer -> inertial coasting first, then smooth elastic return after 2.6s idle
    st.isDragging = false;
    const coasted = stepFreeDragOrbit(st, 0.032);
    assert.equal(coasted.active, true);

    for (let i = 0; i < 240; i++) {
      stepFreeDragOrbit(st, 0.033);
    }
    const settled = stepFreeDragOrbit(st, 0.033);
    assert.ok(Math.abs(settled.yawOffsetRad) < 0.01, `expected elastic return near 0, got ${settled.yawOffsetRad}`);
    assert.ok(Math.abs(settled.pitchOffsetRad) < 0.01, `expected pitch return near 0, got ${settled.pitchOffsetRad}`);
    assert.ok(Math.abs(settled.distOffset) < 0.02, `expected zoom return near 0, got ${settled.distOffset}`);
  });

  it('clamps extreme drags to ±PI / ±0.92 and resets cleanly on track switch', () => {
    const st = createFreeDragOrbitState();
    for (let i = 0; i < 10; i++) {
      applyFreeDragDelta(st, 900, -900, 1000, 800, 0.016);
    }
    assert.ok(st.yawOffsetRad >= -Math.PI - 1e-6 && st.yawOffsetRad <= Math.PI + 1e-6);
    assert.ok(st.pitchOffsetRad >= -0.92 - 1e-6 && st.pitchOffsetRad <= 0.92 + 1e-6);

    resetFreeDragOrbit(st);
    assert.equal(st.yawOffsetRad, 0);
    assert.equal(st.pitchOffsetRad, 0);
    assert.equal(st.distOffset, 0);
    assert.equal(st.isDragging, false);
  });
});

describe('Ep.Custom 2 Pro-Grade Cinema Craft — Restrained Anamorphic Cut Impulse', () => {
  it('caps peak intensity and exposure breath to prevent blinding whiteout and decays monotonically', () => {
    const st = createCutOpticalImpulseState();
    triggerCutOpticalImpulse(st, 9.9, 0.8);
    assert.ok(st.intensity <= 0.72, 'cut impulse must stay strictly capped <= 0.72 (zero whiteout)');

    const u0 = stepCutOpticalImpulse(st, 0.016);
    assert.ok(u0.anamorphicStreak > 0.1 && u0.anamorphicStreak <= 0.45);
    assert.ok(u0.exposureBreath <= 0.10, 'exposure breath must stay subtle and filmic');

    let prev = u0.intensity;
    for (let i = 0; i < 45; i++) {
      const next = stepCutOpticalImpulse(st, 0.016);
      assert.ok(next.intensity <= prev + 1e-9, 'cut optical impulse must decay monotonically');
      prev = next.intensity;
    }
    assert.ok(prev < 0.02, `expected impulse to decay cleanly in ~700ms, got ${prev}`);
  });
});

describe('Ep.Custom 2 Pro-Grade Cinema Craft — Exact World-Space Cockpit POV', () => {
  it('aligns local ship forward (-Z) strictly to world +Z when yaw=PI and tilts down on Cut 7 plunge', () => {
    const [fx, fy, fz] = rotateShipLocalToWorld(0, 0, -1, Math.PI, 0, 0);
    assert.ok(Math.abs(fx) < 1e-6);
    assert.ok(Math.abs(fy) < 1e-6);
    assert.ok(Math.abs(fz - 1) < 1e-6, `expected world +Z forward, got ${fz}`);

    const [, plungeY, plungeZ] = rotateShipLocalToWorld(0, 0, -1, Math.PI, -0.58, 0);
    assert.ok(plungeY < -0.45, `expected downward plunge sightline, got y=${plungeY}`);
    assert.ok(plungeZ > 0.75, `expected forward plunge sightline, got z=${plungeZ}`);
  });

  it('seats pilot eye inside ASTRA-0 canopy in cam:cockpit and during Cut 7B automatic re-entry beat', () => {
    const ship = computeSpaceshipFlightPose({ songTimeSec: 32.0, timeSec: 32.0, explosionIntensity: 0.8 });
    const pov = computeCockpitPovCamera({
      ship,
      timeSec: 32.0,
      parallaxX: 0,
      parallaxY: 0,
      dragYawRad: 0.65,
      dragPitchRad: 0.12,
      reentryIntensity: 0.0,
      damageIntensity: 0.0,
    });
    const eyeDist = Math.hypot(pov.posX - ship.posX, pov.posY - ship.posY, pov.posZ - ship.posZ);
    assert.ok(eyeDist > 0.7 && eyeDist < 1.35, `pilot eye should sit inside canopy (~1.05m from origin), got ${eyeDist}`);
    assert.ok(pov.fov >= 66 && pov.fov <= 74, `cockpit FOV should be wide IMAX 66..74, got ${pov.fov}`);
    assert.ok(Math.abs(pov.headYawRad) > 0.4, 'free drag in cockpit should smoothly pan pilot head-look');

    // Verify Cut 7B automatic editorial Cockpit POV beat at t=142s
    const cut7b = computeOrbitalExplosionCamera({
      songTimeSec: 142.0,
      timeSec: 142.0,
      parallaxX: 0,
      parallaxY: 0,
      explosionIntensity: 0.85,
      cameraMode: 'auto',
    });
    assert.equal(cut7b.isCockpitPov, true, 'Cut 7B (139..146.5s) should cut into dramatic Cockpit POV');
    assert.equal(cut7b.subShotId, 71);

    // Verify manual cam:cockpit works on any space cut and external free-drag orbit keeps safe clearance
    const manualCockpit = computeOrbitalExplosionCamera({
      songTimeSec: 44.0,
      timeSec: 44.0,
      parallaxX: 0,
      parallaxY: 0,
      explosionIntensity: 0.7,
      cameraMode: 'cockpit',
    });
    assert.equal(manualCockpit.isCockpitPov, true);

    const draggedExt = computeOrbitalExplosionCamera({
      songTimeSec: 44.0,
      timeSec: 44.0,
      parallaxX: 0,
      parallaxY: 0,
      explosionIntensity: 0.7,
      cameraMode: 'auto',
      dragOrbit: { yawOffsetRad: 1.85, pitchOffsetRad: -0.45, distOffset: -2.0, active: true },
    });
    assert.equal(draggedExt.isCockpitPov, false);
    const ship44 = computeSpaceshipFlightPose({ songTimeSec: 44.0, timeSec: 44.0, explosionIntensity: 0.7 });
    const clearance = Math.hypot(
      draggedExt.posX - ship44.posX,
      draggedExt.posY - ship44.posY,
      draggedExt.posZ - ship44.posZ,
    );
    assert.ok(clearance >= 7.2, `free-drag exterior orbit must never clip inside hull, got clearance=${clearance}`);
  });
});

describe('Ep.Custom 2 Memory Flashback Bullet-Time Temporal Freeze', () => {
  it('freezes worldTimeScale during Wave 0 (52.26..74.0s) and Wave 1 (162.5..192.5s) and stays 1.0x during action', () => {
    for (const actionSec of [8, 32, 44, 82, 105, 136, 155]) {
      const d = computeMemoryTimeDilation(actionSec);
      assert.equal(d.memoryFreezeFactor, 0, `expected zero freeze at action t=${actionSec}s`);
      assert.equal(d.worldTimeScale, 1.0, `expected 1.0x speed at action t=${actionSec}s`);
      assert.equal(d.memoryWaveIndex, -1);
    }

    // Wave 0 peak ("The Stellar Sky" orbital memory freeze)
    const w0Peak = computeMemoryTimeDilation(62.0);
    assert.equal(w0Peak.memoryWaveIndex, 0);
    assert.ok(w0Peak.memoryFreezeFactor >= 0.98, `expected deep freeze at 62s, got ${w0Peak.memoryFreezeFactor}`);
    assert.ok(w0Peak.worldTimeScale <= 0.06, `expected <=0.06x world time at 62s, got ${w0Peak.worldTimeScale}`);

    // Clean re-ignition back to full speed right after Wave 0 ends
    const afterW0 = computeMemoryTimeDilation(74.2);
    assert.equal(afterW0.memoryFreezeFactor, 0);
    assert.equal(afterW0.worldTimeScale, 1.0);

    // Wave 1 peak (Cut 8 aurora sky memory freeze while falling starship is overhead)
    const w1Ship = computeMemoryTimeDilation(168.0);
    assert.equal(w1Ship.memoryWaveIndex, 1);
    assert.ok(w1Ship.memoryFreezeFactor >= 0.98);
    assert.ok(w1Ship.worldTimeScale <= 0.10, `expected deep slow-mo overhead at 168s, got ${w1Ship.worldTimeScale}`);
  });

  it('suspends ASTRA-0 flight velocity and position nearly motionless in Cut 4 while camera keeps sweeping around it', () => {
    const rush = computeSpaceshipFlightPose({ songTimeSec: 44.0, timeSec: 44.0, explosionIntensity: 0.7 });
    const frozenA = computeSpaceshipFlightPose({ songTimeSec: 58.0, timeSec: 58.0, explosionIntensity: 0.25 });
    const frozenB = computeSpaceshipFlightPose({ songTimeSec: 64.0, timeSec: 64.0, explosionIntensity: 0.25 });

    assert.ok(rush.flightSpeed > 130, `Cut 3 escape should be blistering fast, got ${rush.flightSpeed}`);
    assert.ok(frozenA.flightSpeed < 5.0, `Cut 4 memory freeze should slow flightSpeed < 5, got ${frozenA.flightSpeed}`);
    assert.ok(frozenB.flightSpeed < 5.0);

    // Over 6 full seconds of peak memory freeze, ASTRA-0 barely moves (< 0.45 units) while camera sweeps dramatically!
    const shipDrift = Math.hypot(
      frozenB.posX - frozenA.posX,
      frozenB.posY - frozenA.posY,
      frozenB.posZ - frozenA.posZ,
    );
    assert.ok(shipDrift < 0.45, `ASTRA-0 should hang nearly motionless during 58..64s memory freeze, drifted ${shipDrift.toFixed(3)}`);

    const camA = computeOrbitalExplosionCamera({ songTimeSec: 58.0, timeSec: 58.0, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.25 });
    const camB = computeOrbitalExplosionCamera({ songTimeSec: 64.0, timeSec: 64.0, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.25 });
    const camSweep = Math.hypot(camB.posX - camA.posX, camB.posY - camA.posY, camB.posZ - camA.posZ);
    assert.ok(camSweep > 4.0, `Bullet-time camera should keep gliding around frozen ship, moved ${camSweep.toFixed(2)}`);
  });

  it('visibly slows Cut 8 falling starship progression and softens engine acoustics during memory freeze', () => {
    const preRate = (computeGroundMeteorProgress(160.0) - computeGroundMeteorProgress(150.0)) / 10.0;
    const freezeRate = (computeGroundMeteorProgress(173.0) - computeGroundMeteorProgress(163.0)) / 10.0;
    assert.ok(
      freezeRate < preRate * 0.45,
      `Cut 8 falling starship should decelerate cleanly during Wave 1 memories (pre=${preRate.toFixed(4)}/s, freeze=${freezeRate.toFixed(4)}/s)`,
    );

    const normalBeds = computeCustom2ContinuousBeds({ songTimeSec: 42.0, playing: true, bass: 0.5, isCockpitPov: false });
    const frozenBeds = computeCustom2ContinuousBeds({ songTimeSec: 62.0, playing: true, bass: 0.3, isCockpitPov: false });
    assert.ok(frozenBeds.enginePitchHz < normalBeds.enginePitchHz - 10, 'Engine pitch should dip during memory time-freeze');
    assert.ok(frozenBeds.engineHumGain < normalBeds.engineHumGain * 0.6, 'Engine hum should soften during memory time-freeze');
    assert.ok(frozenBeds.cabinLowpassHz < 2500, 'Memory freeze should apply a warm suspended acoustic veil');
  });
});
