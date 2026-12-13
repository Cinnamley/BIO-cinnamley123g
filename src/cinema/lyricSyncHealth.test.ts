import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeWingSafeClauseLayout,
  computeWingSafeFontSize,
  resolvePlaybackStallRecovery,
  shouldSpawnActiveLyricCut,
} from './lyricSyncHealth';
import {
  computeCameraFramedSpatialLyricsConfig,
  createSpatialLyrics3D,
} from './spatialLyrics3d';
import {
  computeOrbitalExplosionCamera,
  computeSpaceshipFlightPose,
} from './orbitalExplosion3d';

describe('Lyric Sync Health & MP3 Stall Recovery', () => {
  it('recovers sticky stalled state on progressive MP3 playback when currentTime advances at readyState=2', () => {
    const stuck = resolvePlaybackStallRecovery({
      stalled: true,
      audioLocked: true,
      seeking: false,
      paused: false,
      readyState: 2,
      currentTime: 30.12,
      lastAudioTime: 30.08,
      stalledElapsedMs: 60,
    });
    assert.equal(stuck.audioAdvanced, true);
    assert.equal(stuck.shouldClearStall, true);

    const playingUnpaused = resolvePlaybackStallRecovery({
      stalled: true,
      audioLocked: true,
      seeking: false,
      paused: false,
      readyState: 2,
      currentTime: 30.12,
      lastAudioTime: 30.12,
      stalledElapsedMs: 420,
    });
    assert.equal(playingUnpaused.shouldClearStall, true);

    const activelySeeking = resolvePlaybackStallRecovery({
      stalled: true,
      audioLocked: true,
      seeking: true,
      paused: false,
      readyState: 2,
      currentTime: 45.0,
      lastAudioTime: 30.12,
      stalledElapsedMs: 500,
    });
    assert.equal(activelySeeking.shouldClearStall, false);
  });

  it('performs one-shot mid-cue lyric respawn when activeGroups drops empty without looping', () => {
    const recovered = shouldSpawnActiveLyricCut({
      idx: 4,
      lastCutIdx: 4,
      lastRespawnedCutIdx: -1,
      forceSpawn: false,
      isInstrumental: false,
      activeGroupsCount: 0,
      lyricTime: 38.9,
      cutStart: 38.3,
      cutEnd: 41.2,
    });
    assert.equal(recovered.shouldSpawn, true);
    assert.equal(recovered.isRecoveryRespawn, true);

    // Already respawned for cut 4 -> do not spam after natural fade-out
    const noLoop = shouldSpawnActiveLyricCut({
      idx: 4,
      lastCutIdx: 4,
      lastRespawnedCutIdx: 4,
      forceSpawn: false,
      isInstrumental: false,
      activeGroupsCount: 0,
      lyricTime: 39.5,
      cutStart: 38.3,
      cutEnd: 41.2,
    });
    assert.equal(noLoop.shouldSpawn, false);

    // Instrumental tracks strictly stay silent
    const instrumental = shouldSpawnActiveLyricCut({
      idx: 2,
      lastCutIdx: 1,
      lastRespawnedCutIdx: -1,
      forceSpawn: true,
      isInstrumental: true,
      activeGroupsCount: 0,
      lyricTime: 25.0,
      cutStart: 24.0,
      cutEnd: 28.0,
    });
    assert.equal(instrumental.shouldSpawn, false);
  });

  it('auto-fits wide English Ep.Custom 2 clauses into open left/right wings completely clear of the Bio Card', () => {
    // Wide 540px phrase shrinks cleanly to fit inside the 1440px side wing
    const fitted = computeWingSafeFontSize({
      fontSize: 38,
      measuredWidth: 540,
      viewportWidth: 1440,
      groupOffsetX: 25,
      cardHidden: false,
      allowOverlap: false,
    });
    assert.ok(fitted < 38 && fitted >= 18, `Expected wide clause font to shrink cleanly into wing, got ${fitted}`);
    const fittedWidth = 540 * (fitted / 38);

    const wingPt = computeWingSafeClauseLayout({
      x: 120,
      y: 0,
      boxWidth: fittedWidth,
      boxHeight: 42,
      viewportWidth: 1440,
      viewportHeight: 900,
      groupOffsetX: 25,
      cardHidden: false,
      allowOverlap: false,
      preferSide: 1,
    });
    assert.equal(wingPt.pushedToWing, true);
    assert.ok(
      Math.abs(wingPt.x) - fittedWidth * 0.5 >= 238,
      `Wing clause inner edge must stay well clear of center Bio Card, got innerEdge=${(Math.abs(wingPt.x) - fittedWidth * 0.5).toFixed(1)}`,
    );

    // When Bio Card is hidden, font size & center stage stay completely unrestricted
    const freeSize = computeWingSafeFontSize({
      fontSize: 38,
      measuredWidth: 540,
      viewportWidth: 1440,
      groupOffsetX: 20,
      cardHidden: true,
      allowOverlap: false,
    });
    assert.equal(freeSize, 38);
    const freeStage = computeWingSafeClauseLayout({
      x: 40,
      y: 10,
      boxWidth: 540,
      boxHeight: 44,
      viewportWidth: 1440,
      viewportHeight: 900,
      groupOffsetX: 20,
      cardHidden: true,
      allowOverlap: false,
      preferSide: 1,
    });
    assert.equal(freeStage.pushedToWing, false);
  });
});

describe('Ep.Custom 2 Widened Orbital Camera & Non-Occluded 3D Spatial Lyrics', () => {
  it('widens orbital camera framing across all 8 cuts for generous spatial breathing room', () => {
    const spaceTimestamps = [10, 30, 44, 62, 84, 108, 134];
    for (const sec of spaceTimestamps) {
      const ship = computeSpaceshipFlightPose({ songTimeSec: sec, timeSec: sec, explosionIntensity: 0.7 });
      const cam = computeOrbitalExplosionCamera({
        songTimeSec: sec,
        timeSec: sec,
        parallaxX: 0,
        parallaxY: 0,
        explosionIntensity: 0.7,
      });
      const dist = Math.hypot(cam.posX - ship.posX, cam.posY - ship.posY, cam.posZ - ship.posZ);
      assert.ok(cam.fov >= 58, `Expected wide FOV >= 58° at t=${sec}s (cut ${cam.cutId}), got ${cam.fov}`);
      assert.ok(dist >= 10.0, `Expected wide camera standoff >= 10.0 units at t=${sec}s (cut ${cam.cutId}), got ${dist.toFixed(2)}`);
    }

    const groundCam = computeOrbitalExplosionCamera({
      songTimeSec: 158,
      timeSec: 158,
      parallaxX: 0,
      parallaxY: 0,
      explosionIntensity: 0.4,
    });
    assert.ok(groundCam.fov >= 58, `Expected wide Cut 8 ground FOV >= 58°, got ${groundCam.fov}`);
    assert.ok(groundCam.posZ >= 15.0, `Expected wide Cut 8 ground standoff Z >= 15, got ${groundCam.posZ}`);
  });

  it('configures orbital 3D spatial lyrics with depthTest=false, DoubleSide, high renderOrder, and frustum-safe scale', () => {
    const rig = createSpatialLyrics3D(4, 'orbital');
    const hero = rig.group.getObjectByName('SpatialLyricsHeroPlane') as THREE.Mesh;
    const echo = rig.group.getObjectByName('SpatialLyricsEchoPlane') as THREE.Mesh;
    assert.ok(hero && echo);

    const heroMat = hero.material as THREE.ShaderMaterial;
    const echoMat = echo.material as THREE.ShaderMaterial;
    assert.equal(heroMat.depthTest, false, 'Orbital 3D lyrics must not be occluded by 3D ships/asteroids/shards');
    assert.equal(echoMat.depthTest, false, 'Orbital 3D echo plane must not be occluded by 3D scene geometry');
    assert.equal(heroMat.side, THREE.DoubleSide);
    assert.ok(hero.renderOrder >= 40, `Expected high renderOrder >= 40, got ${hero.renderOrder}`);

    for (const cutId of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const cfg = computeCameraFramedSpatialLyricsConfig({
        timeSec: 42.0,
        parallaxX: 0.2,
        parallaxY: -0.1,
        bass: 0.6,
        cutId,
        isGroundView: cutId === 8,
        cameraFov: 62,
        cameraAspect: 16 / 9,
        canvasAspect: 16 / 9,
      });
      const visH = 2 * cfg.distance * Math.tan(THREE.MathUtils.degToRad(62) * 0.5);
      const visW = visH * (16 / 9);
      assert.ok(cfg.scaleX < visW && cfg.scaleX > visW * 0.75, `Cut ${cutId} lyric width must fit cleanly inside camera frustum`);
      assert.ok(cfg.scaleY < visH && cfg.scaleY > visH * 0.75, `Cut ${cutId} lyric height must fit cleanly inside camera frustum`);
      assert.ok(Math.abs(cfg.obliqueRotY) < 0.25 && Math.abs(cfg.obliqueRotX) < 0.22, `Cut ${cutId} oblique angle must stay clearly legible`);
    }

    rig.dispose();
  });

  it('keeps ASTRA-0 starship sleek & level during cruise and varies orbital camera across port, starboard, overhead, low, broadside & Cut 6 sub-shots', () => {
    // 1. Verify level, balanced starship attitude across normal flight Cuts 1..5 & early Cut 6
    for (const sec of [4, 15, 29, 34, 42, 48, 58, 66, 80, 90, 100, 108]) {
      const flight = computeSpaceshipFlightPose({ songTimeSec: sec, timeSec: sec, explosionIntensity: 0.7 });
      assert.ok(
        Math.abs(flight.rollRad) <= 0.16,
        `Starship should fly sleek & level at t=${sec}s (expected |rollRad| <= 0.16, got ${flight.rollRad.toFixed(3)})`,
      );
      assert.ok(
        Math.abs(flight.yawRad - Math.PI) <= 0.22,
        `Starship nose should align cleanly along escape vector at t=${sec}s (got yawOffset=${(flight.yawRad - Math.PI).toFixed(3)})`,
      );
    }

    // 2. Verify multi-angle camera sweeps cover BOTH port (-X) and starboard (+X), low (-Y) and high (+Y), plus 3 Cut 6 sub-shots
    const portCut2 = computeOrbitalExplosionCamera({ songTimeSec: 30, timeSec: 30, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.8 });
    const stbdCut3 = computeOrbitalExplosionCamera({ songTimeSec: 40, timeSec: 40, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.7 });
    const highCut4 = computeOrbitalExplosionCamera({ songTimeSec: 60, timeSec: 60, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.3 });
    const lowCut5 = computeOrbitalExplosionCamera({ songTimeSec: 80, timeSec: 80, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.6 });
    const ship5 = computeSpaceshipFlightPose({ songTimeSec: 80, timeSec: 80, explosionIntensity: 0.6 });
    assert.ok(portCut2.posX < -4.0, `Cut 2 should shoot from port side (-X), got ${portCut2.posX.toFixed(2)}`);
    assert.ok(stbdCut3.posX > 8.0, `Cut 3 should shoot true starboard broadside (+X), got ${stbdCut3.posX.toFixed(2)}`);
    assert.ok(highCut4.posY > 7.0, `Cut 4 should shoot high dorsal zenith (+Y), got ${highCut4.posY.toFixed(2)}`);
    assert.ok(lowCut5.posY < ship5.posY - 1.5, `Cut 5 should shoot low ventral under-wing (-Y), got ${lowCut5.posY.toFixed(2)}`);

    const c6a = computeOrbitalExplosionCamera({ songTimeSec: 99, timeSec: 99, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.9 });
    const c6b = computeOrbitalExplosionCamera({ songTimeSec: 108, timeSec: 108, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.9 });
    const c6c = computeOrbitalExplosionCamera({ songTimeSec: 117, timeSec: 117, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.9 });
    assert.equal(c6a.subShotId, 61);
    assert.equal(c6b.subShotId, 62);
    assert.equal(c6c.subShotId, 63);
    assert.ok(c6a.posX < 0 && c6b.posX > 5 && c6c.posX < 0, 'Cut 6 sub-shots must alternate dramatically across port & starboard angles');

    // 3. Verify live interactive cameraMode overrides (wide, close, low, orbit) produce distinct viewpoints
    const mWide = computeOrbitalExplosionCamera({ songTimeSec: 30, timeSec: 30, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.7, cameraMode: 'wide' });
    const mClose = computeOrbitalExplosionCamera({ songTimeSec: 30, timeSec: 30, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.7, cameraMode: 'close' });
    const mLow = computeOrbitalExplosionCamera({ songTimeSec: 30, timeSec: 30, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.7, cameraMode: 'low' });
    assert.ok(mWide.fov > mClose.fov + 4, 'Wide cameraMode must use a noticeably wider FOV than close');
    assert.ok(mLow.posY < mWide.posY - 2.5, 'Low cameraMode must dip cleanly below the starship wings');

    // Orbit mode must smoothly visit all 4 horizontal quadrants (+X, -X, +Z, -Z) around the ship
    let sawPosX = false;
    let sawNegX = false;
    let sawPosZ = false;
    let sawNegZ = false;
    for (let s = 0; s < 20; s++) {
      const shipNow = computeSpaceshipFlightPose({ songTimeSec: 40, timeSec: s, explosionIntensity: 0.6 });
      const orb = computeOrbitalExplosionCamera({ songTimeSec: 40, timeSec: s, parallaxX: 0, parallaxY: 0, explosionIntensity: 0.6, cameraMode: 'orbit' });
      if (orb.posX - shipNow.posX > 6) sawPosX = true;
      if (orb.posX - shipNow.posX < -6) sawNegX = true;
      if (orb.posZ - shipNow.posZ > 6) sawPosZ = true;
      if (orb.posZ - shipNow.posZ < -6) sawNegZ = true;
    }
    assert.ok(sawPosX && sawNegX && sawPosZ && sawNegZ, 'Orbit cameraMode must circle full 360° around ASTRA-0');
  });
});
