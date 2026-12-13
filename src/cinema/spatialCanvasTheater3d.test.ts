import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeFlashbackWindowState,
  createMemoryFlashbackShards3D,
  MEMORY_FLASHBACK_CG_URLS,
} from './memoryFlashbackShards3d';
import {
  computeSpatialTheaterCamera,
  createSpatialCanvasTheater3D,
} from './spatialCanvasTheater3d';
import {
  computeSpatialLyricsPose,
  computeTheaterSpatialLyricsFit,
  createSpatialLyrics3D,
} from './spatialLyrics3d';
import { computeNeoStageState } from './neoStory';

describe('Memory Flashback 3D Frames & Shattered Shards', () => {
  it('activates intermittently on Ep.Custom theater with smooth fade-in/out and clear rest intervals', () => {
    let activeSamples = 0;
    let dormantSamples = 0;
    const seenWaves = new Set<number>();

    for (let t = 0; t <= 120; t += 0.5) {
      const st = computeFlashbackWindowState(t, 'theater');
      assert.ok(st.opacity >= 0 && st.opacity <= 1, `opacity out of bounds at t=${t}: ${st.opacity}`);
      assert.ok(st.waveProgress >= 0 && st.waveProgress <= 1, `waveProgress out of bounds at t=${t}`);
      assert.ok(MEMORY_FLASHBACK_CG_URLS.length >= 6, 'Expected curated memory CG pool');
      if (st.active) {
        activeSamples++;
        seenWaves.add(st.waveIndex);
      } else {
        dormantSamples++;
        assert.ok(st.opacity <= 0.005);
      }
    }

    assert.ok(activeSamples > 30, 'Expected periodic active flashback windows');
    assert.ok(dormantSamples > 30, 'Expected clear dormant intervals between flashbacks');
    assert.ok(seenWaves.size >= 6, 'Expected flashbacks to advance cleanly through multiple wave indices');
  });

  it('strictly gates Ep.Custom 2 orbital memories to chill segments ONLY (zero spam during action) with 22 rich pieces', () => {
    // Intense supernova action & plunge timestamps MUST stay completely clear
    for (const actionT of [0, 12, 27.5, 33, 45, 51.5, 75, 96, 115, 138, 152, 160]) {
      const st = computeFlashbackWindowState(actionT, 'orbital');
      assert.equal(st.active, false, `Expected zero memory spam during action at t=${actionT}s`);
      assert.equal(st.opacity, 0);
    }

    // Both chill segments ("The Stellar Sky" 52.26..74.0s and "Ethereal Winter Coda" 162.5..192.5s) MUST bloom smoothly
    const chill1 = computeFlashbackWindowState(62.5, 'orbital');
    assert.equal(chill1.active, true, 'Expected active memory constellation during Stellar Sky chill break');
    assert.ok(chill1.opacity > 0.85, `Expected full bloom in mid-chill 1, got ${chill1.opacity}`);

    const chill2 = computeFlashbackWindowState(176.0, 'orbital');
    assert.equal(chill2.active, true, 'Expected active memory constellation during Ethereal Winter chill coda');
    assert.ok(chill2.opacity > 0.85, `Expected full bloom in mid-chill 2, got ${chill2.opacity}`);

    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.needsUpdate = true;

    const orbitalShards = createMemoryFlashbackShards3D(() => dummyTex, 'orbital');
    assert.equal(
      orbitalShards.group.children.length,
      22,
      'Expected 22 abundant memory pieces (4 sculpted frames + 18 shattered crystal shards) for Ep.Custom 2 chill segments',
    );

    // Action timestamp keeps group hidden
    orbitalShards.update(0.016, {
      songTimeSec: 33.0,
      timeSec: 33.0,
      bass: 0.8,
      active: true,
      accentHex: 0xffa86a,
      anchorX: 1.0,
      anchorY: 0.5,
      anchorZ: 2.0,
      groundSkyMode: false,
    });
    assert.equal(orbitalShards.group.visible, false);

    // Chill 1 space constellation activates cleanly
    orbitalShards.update(0.016, {
      songTimeSec: 62.5,
      timeSec: 62.5,
      bass: 0.35,
      active: true,
      accentHex: 0x76dcff,
      anchorX: 0.5,
      anchorY: 0.4,
      anchorZ: 1.8,
      groundSkyMode: false,
    });
    assert.equal(orbitalShards.group.visible, true);

    // Chill 2 ground sky constellation activates cleanly
    orbitalShards.update(0.016, {
      songTimeSec: 176.0,
      timeSec: 176.0,
      bass: 0.25,
      active: true,
      accentHex: 0x6ce8ff,
      groundSkyMode: true,
    });
    assert.equal(orbitalShards.group.visible, true);

    orbitalShards.group.traverse((obj) => {
      assert.ok(Number.isFinite(obj.position.x) && Number.isFinite(obj.position.y) && Number.isFinite(obj.position.z));
      if ((obj as THREE.Mesh).isMesh) {
        const pos = (obj as THREE.Mesh).geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
        }
      }
    });

    orbitalShards.dispose();
    dummyTex.dispose();
  });
});

describe('Spatial 3D 2.5D-Canvas Theater Sanctuary', () => {
  it('computes valid smooth camera framing across all presets', () => {
    const modes = ['auto', 'wide', 'low', 'close', 'orbit'] as const;
    for (const mode of modes) {
      const pose = computeSpatialTheaterCamera({
        timeSec: 14.2,
        act: 2,
        trackId: 'custom',
        parallaxX: 0.35,
        parallaxY: -0.25,
        bass: 0.6,
        cameraMode: mode,
      });
      assert.ok(Number.isFinite(pose.posX) && Number.isFinite(pose.posY) && Number.isFinite(pose.posZ));
      assert.ok(pose.posZ > 5.0, `Camera should stay comfortably in front of curved screen for mode=${mode}`);
      assert.ok(pose.fov >= 40 && pose.fov <= 55);
    }
  });

  it('builds a non-mirrored curved screen with strictly concentric backing shell (zero center Z-fighting stripe!)', () => {
    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.needsUpdate = true;

    const theater = createSpatialCanvasTheater3D(4, () => dummyTex);

    const screenMesh = theater.group.getObjectByName('SpatialCurvedScreen25D') as THREE.Mesh | undefined;
    const backingMesh = theater.group.getObjectByName('SpatialCurvedScreenBacking') as THREE.Mesh | undefined;
    assert.ok(screenMesh, 'Expected SpatialCurvedScreen25D mesh');
    assert.ok(backingMesh, 'Expected SpatialCurvedScreenBacking mesh');

    const sPos = screenMesh.geometry.getAttribute('position');
    const sUv = screenMesh.geometry.getAttribute('uv');
    const bPos = backingMesh.geometry.getAttribute('position');

    let leftU = -1;
    let rightU = -1;
    let minX = Infinity;
    let maxX = -Infinity;
    let screenCenterZ = -Infinity;
    let backingCenterZ = -Infinity;

    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const z = sPos.getZ(i);
      if (x < minX) {
        minX = x;
        leftU = sUv.getX(i);
      }
      if (x > maxX) {
        maxX = x;
        rightU = sUv.getX(i);
      }
      if (Math.abs(x) < 0.25) {
        screenCenterZ = Math.max(screenCenterZ, z);
      }
    }

    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i);
      const z = bPos.getZ(i);
      if (Math.abs(x) < 0.25) {
        backingCenterZ = Math.max(backingCenterZ, z);
      }
    }

    assert.ok(leftU < 0.15, `Expected left edge UV near 0 (non-mirrored), got ${leftU}`);
    assert.ok(rightU > 0.85, `Expected right edge UV near 1 (non-mirrored), got ${rightU}`);
    assert.ok(
      screenCenterZ - backingCenterZ >= 0.18,
      `Backing shell MUST stay strictly behind curved screen at center x=0 (screenZ=${screenCenterZ}, backingZ=${backingCenterZ}) to prevent center vertical Z-fighting stripe!`,
    );

    // Update on Ep.Custom at active flashback timestamp
    theater.update(0.016, {
      timeSec: 10.5,
      songTimeSec: 10.5,
      trackId: 'custom',
      act: 2,
      bass: 0.5,
      deadProgress: 0,
      storyCanvas: null,
      accentColorHex: 0x6ce8ff,
      rimColorHex: 0xff7ad9,
    });
    const shardGroup = theater.group.getObjectByName('MemoryFlashbackShards3D_theater');
    assert.ok(shardGroup, 'Expected MemoryFlashbackShards3D_theater child group');
    assert.equal(shardGroup.visible, true, 'Memory shards should activate during Ep.Custom flashback window');

    theater.update(0.016, {
      timeSec: 10.5,
      songTimeSec: 10.5,
      trackId: 'carousel',
      act: 1,
      bass: 0.2,
      deadProgress: 0,
      storyCanvas: null,
      accentColorHex: 0xd4b679,
      rimColorHex: 0x7b93ad,
    });
    assert.equal(shardGroup.visible, false, 'Memory shards should stay hidden on non-custom tracks');

    // Verify CanvasTexture is cleanly recreated when the SAME canvas changes dimensions
    // (critical for Ep.Custom 4 WebGL canvas switching between full viewport and 960x540 headless 3D!)
    const mockCanvas = { width: 1920, height: 1080 } as unknown as HTMLCanvasElement;
    theater.update(0.016, {
      timeSec: 12.0,
      songTimeSec: 12.0,
      trackId: 'custom4',
      act: 1,
      bass: 0.4,
      deadProgress: 0,
      storyCanvas: mockCanvas,
      storyVersion: 1,
      accentColorHex: 0xf0a958,
      rimColorHex: 0x5efafa,
    });
    const screenMat = screenMesh.material as THREE.MeshBasicMaterial;
    const firstTex = screenMat.map;
    assert.ok(firstTex, 'Expected CanvasTexture bound to curved screen');

    // Resize the same canvas instance to 960x540 headless resolution
    (mockCanvas as unknown as { width: number; height: number }).width = 960;
    (mockCanvas as unknown as { width: number; height: number }).height = 540;
    theater.update(0.016, {
      timeSec: 12.05,
      songTimeSec: 12.05,
      trackId: 'custom4',
      act: 1,
      bass: 0.45,
      deadProgress: 0,
      storyCanvas: mockCanvas,
      storyVersion: 2,
      accentColorHex: 0xf0a958,
      rimColorHex: 0x5efafa,
    });
    const resizedTex = screenMat.map;
    assert.ok(resizedTex, 'Expected recreated CanvasTexture after canvas resize');
    assert.notEqual(
      resizedTex,
      firstTex,
      'CanvasTexture MUST be recreated when backing canvas dimensions change to avoid WebGL2 immutable storage mismatch',
    );

    // Verify Ep.Custom 4 dedicated 3D camera & stage palette (including Hollow Monochrome window)
    const cam4 = computeSpatialTheaterCamera({
      timeSec: 46.2,
      act: 3,
      trackId: 'custom4',
      parallaxX: 0.2,
      parallaxY: -0.1,
      bass: 0.7,
      cameraMode: 'auto',
    });
    assert.ok(Number.isFinite(cam4.posZ) && cam4.posZ > 5.0);

    const monoStage = computeNeoStageState({
      act: 4,
      trackId: 'custom4',
      timeSec: 95.0,
      songTimeSec: 95.0,
      bass: 0.3,
      deadProgress: 0,
      windUpFactor: 1,
    });
    const bossStage = computeNeoStageState({
      act: 5,
      trackId: 'custom4',
      timeSec: 125.0,
      songTimeSec: 125.0,
      bass: 0.8,
      deadProgress: 0,
      windUpFactor: 1,
    });
    assert.notEqual(monoStage.ringColorHex, bossStage.ringColorHex);
    assert.equal(bossStage.memoryTier, 'crashout');

    theater.dispose();
    dummyTex.dispose();
  });

  it('streams Ep.Custom 5 via native WebGL2 ShaderMaterial without competing WebGL1 contexts and restores standard material on track switch', () => {
    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.needsUpdate = true;
    const theater = createSpatialCanvasTheater3D(4, () => dummyTex);
    const screenMesh = theater.group.getObjectByName('SpatialCurvedScreen25D') as THREE.Mesh;
    assert.ok(screenMesh, 'Expected SpatialCurvedScreen25D mesh');

    const mock2dCanvas = { width: 960, height: 540 } as unknown as HTMLCanvasElement;

    // 1. Ep.Custom 5 during Drop 1 bulge & RGB split (26.25s)
    theater.update(0.016, {
      timeSec: 26.25,
      songTimeSec: 26.25,
      trackId: 'custom5',
      act: 2,
      bass: 0.72,
      deadProgress: 0,
      storyCanvas: mock2dCanvas,
      storyVersion: 1,
      accentColorHex: 0x44e6ff,
      rimColorHex: 0xff4fd8,
    });

    assert.ok(
      screenMesh.material instanceof THREE.ShaderMaterial,
      'Ep.Custom 5 must use native Three.js ShaderMaterial to avoid WebGL1/WebGL2 context conflict',
    );
    const shaderMat = screenMesh.material as THREE.ShaderMaterial;
    assert.equal(shaderMat.uniforms.uHasMap.value, 1.0, 'uHasMap must be enabled when 2D storyCanvas is attached');
    assert.ok(shaderMat.uniforms.uMap.value, 'uMap must hold the CanvasTexture bound from 2D sceneCanvas');
    assert.ok(
      Math.abs(shaderMat.uniforms.uBulgeStrength.value) > 0.01,
      'for.loop bulge shader uniform must respond to Drop 1 timeline',
    );

    // 2. Ep.Custom 5 during mosaic pixelate transition (82.0s)
    theater.update(0.016, {
      timeSec: 82.0,
      songTimeSec: 82.0,
      trackId: 'custom5',
      act: 3,
      bass: 0.55,
      deadProgress: 0,
      storyCanvas: mock2dCanvas,
      storyVersion: 2,
      accentColorHex: 0x44e6ff,
      rimColorHex: 0xff4fd8,
    });
    assert.ok(
      shaderMat.uniforms.uPixSize.value > 1.5,
      `Expected mosaic pixelation active at 82.0s, got uPixSize=${shaderMat.uniforms.uPixSize.value}`,
    );

    // 3. Switching back to Ep.Custom 3 restores MeshBasicMaterial cleanly
    theater.update(0.016, {
      timeSec: 40.0,
      songTimeSec: 40.0,
      trackId: 'custom3',
      act: 2,
      bass: 0.5,
      deadProgress: 0,
      storyCanvas: mock2dCanvas,
      storyVersion: 3,
      accentColorHex: 0x62d6ff,
      rimColorHex: 0xff8c66,
    });
    assert.ok(
      screenMesh.material instanceof THREE.MeshBasicMaterial,
      'Switching away from custom5 must restore standard MeshBasicMaterial',
    );

    theater.dispose();
    dummyTex.dispose();
  });
});

describe('True In-World 3D Spatial Lyrics Projector', () => {
  it('computes genuine 3D angled poses for Theater front space, Orbital cosmic corridor, and Cut 8 aurora sky', () => {
    const theaterPose = computeSpatialLyricsPose({
      mode: 'theater',
      timeSec: 6.4,
      parallaxX: 0.4,
      parallaxY: -0.2,
      bass: 0.5,
      cameraMode: 'auto',
    });
    assert.ok(theaterPose.posZ > 0.8, 'Theater 3D lyrics must float cleanly in front of curved screen');
    assert.ok(Math.abs(theaterPose.rotY) > 0.02, 'Theater 3D lyrics must have genuine 3D yaw angle');

    const spaceCut3 = computeSpatialLyricsPose({
      mode: 'orbital',
      timeSec: 42.0,
      parallaxX: 0,
      parallaxY: 0,
      bass: 0.6,
      cutId: 3,
      isGroundView: false,
      anchorX: 0.5,
      anchorY: 0.8,
      anchorZ: 2.0,
    });
    assert.ok(spaceCut3.rotY > 0.4, 'Broadside Cut 3 lyrics should tilt sharply in 3D along flight deck');
    assert.ok(spaceCut3.envBlend >= 0.8, 'Orbital lyrics must blend deeply into cosmic environment');

    const groundSky = computeSpatialLyricsPose({
      mode: 'orbital',
      timeSec: 172.0,
      parallaxX: 0,
      parallaxY: 0,
      bass: 0.3,
      cutId: 8,
      isGroundView: true,
    });
    assert.ok(groundSky.posY > 8.0, 'Cut 8 lyrics must float high in the ELOXSPHERE aurora sky');
    assert.ok(groundSky.rotX > 0.15, 'Cut 8 sky lyrics must angle downward toward ground viewer');

    const lyricsRig = createSpatialLyrics3D(4, 'orbital');
    assert.ok(lyricsRig.group.getObjectByName('SpatialLyricsHeroPlane'));
    assert.ok(lyricsRig.group.getObjectByName('SpatialLyricsEchoPlane'));
    lyricsRig.dispose();
  });

  it('fits Theater 3D spatial lyrics cleanly inside portrait mobile frustums without clipping and renders Ep.Custom 6 lyrics with depthTest disabled', () => {
    // Desktop 16:9 keeps full lush 8.55 horizontal span
    const desktopFit = computeTheaterSpatialLyricsFit({
      desiredScaleX: 8.55,
      canvasAspect: 16 / 9,
      cameraFov: 45.5,
      cameraAspect: 16 / 9,
      cameraPosZ: 8.45,
      lyricPosZ: 1.45,
    });
    assert.ok(Math.abs(desktopFit.scaleX - 8.55) < 0.01, `Desktop should preserve 8.55 span, got ${desktopFit.scaleX}`);
    assert.ok(Math.abs(desktopFit.scaleX / desktopFit.scaleY - 16 / 9) < 0.01);

    // Portrait mobile (390x844, aspect 0.462) must clamp strictly inside visible frustum width & height!
    const mobileAspect = 390 / 844;
    const mobileCamZ = 12.85;
    const mobileFov = 54;
    const lyricZ = 1.45;
    const visH = 2 * (mobileCamZ - lyricZ) * Math.tan((mobileFov * Math.PI) / 360);
    const visW = visH * mobileAspect;

    const mobileFit = computeTheaterSpatialLyricsFit({
      desiredScaleX: 8.55,
      canvasAspect: mobileAspect,
      cameraFov: mobileFov,
      cameraAspect: mobileAspect,
      cameraPosZ: mobileCamZ,
      lyricPosZ: lyricZ,
    });
    assert.ok(mobileFit.scaleX <= visW * 0.91, `Portrait scaleX=${mobileFit.scaleX} exceeded visibleWidth=${visW}`);
    assert.ok(mobileFit.scaleY <= visH * 0.91, `Portrait scaleY=${mobileFit.scaleY} exceeded visibleHeight=${visH}`);
    assert.ok(
      Math.abs(mobileFit.scaleX / mobileFit.scaleY - mobileAspect) < 0.01,
      'Portrait 3D lyrics must preserve exact mobile aspect ratio without horizontal stretching',
    );
    assert.ok(mobileFit.posXScale < 0.6, 'Portrait 3D lyrics should tighten horizontal drift to stay centered');

    // Verify Ep.Custom 6 renders active 3D lyrics inside SpatialCanvasTheater3D with depthTest disabled
    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.needsUpdate = true;
    const theater = createSpatialCanvasTheater3D(4, () => dummyTex);
    const mockStory = { width: 960, height: 540 } as unknown as HTMLCanvasElement;
    const mockLyrics = { width: 390, height: 844 } as unknown as HTMLCanvasElement;

    theater.update(0.016, {
      timeSec: 24.5,
      songTimeSec: 24.5,
      trackId: 'custom6',
      act: 1,
      bass: 0.42,
      deadProgress: 0,
      storyCanvas: mockStory,
      storyVersion: 1,
      lyricCanvas: mockLyrics,
      hasActiveLyrics: true,
      lyricVersion: 1,
      accentColorHex: 0x9cd2ff,
      rimColorHex: 0xffd7a8,
      cameraFov: mobileFov,
      cameraAspect: mobileAspect,
      cameraPosZ: mobileCamZ,
    });

    const lyricsGroup = theater.group.getObjectByName('SpatialLyrics3D_theater');
    const heroMesh = theater.group.getObjectByName('SpatialLyricsHeroPlane') as THREE.Mesh | undefined;
    assert.ok(lyricsGroup && lyricsGroup.visible, 'Ep.Custom 6 SpatialLyrics3D_theater must be visible when lyrics are active');
    assert.ok(heroMesh, 'Expected SpatialLyricsHeroPlane mesh');
    assert.equal((heroMesh.material as THREE.ShaderMaterial).depthTest, false, 'Theater 3D lyrics must disable depthTest to prevent occlusion');
    assert.ok(heroMesh.scale.x <= visW * 0.91, `Hero plane scaleX=${heroMesh.scale.x} must stay inside portrait viewport`);

    theater.dispose();
    dummyTex.dispose();
  });
});
