import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAudioPresetToSettings,
  AUDIO_SPEED_PRESETS,
  computeBinauralHeadPose,
  computeEffectiveBpm,
  DEFAULT_SPATIAL_AUDIO_SETTINGS,
  formatAudioDockLabel,
  formatPlaybackSpeed,
  generateObservatoryImpulseData,
  loadSpatialAudioSettings,
  resolveSpatialDspTargets,
  sanitizePlaybackSpeed,
  sanitizeSpatialAudioSettings,
  saveSpatialAudioSettings,
  SPATIAL_AUDIO_PRESETS,
  SPATIAL_AUDIO_STORAGE_KEY,
  stepPlaybackSpeed,
} from './spatialAudioEngine';

test('presets cover cinema3d, imax, intimate, and flat with clean dock labels', () => {
  const ids = SPATIAL_AUDIO_PRESETS.map((p) => p.id);
  assert.deepEqual(ids, ['cinema3d', 'imax', 'intimate', 'flat']);
  assert.equal(formatAudioDockLabel(DEFAULT_SPATIAL_AUDIO_SETTINGS), 'audio: 3d');
  assert.equal(
    formatAudioDockLabel(applyAudioPresetToSettings(DEFAULT_SPATIAL_AUDIO_SETTINGS, 'imax')),
    'audio: imax',
  );
  assert.equal(
    formatAudioDockLabel({ ...DEFAULT_SPATIAL_AUDIO_SETTINGS, bypass: true }),
    'audio: raw',
  );
});

test('resolveSpatialDspTargets returns pure dry bypass for flat preset or A/B bypass', () => {
  const flat = applyAudioPresetToSettings(DEFAULT_SPATIAL_AUDIO_SETTINGS, 'flat');
  const flatTargets = resolveSpatialDspTargets(flat);
  assert.equal(flatTargets.isBypassed, true);
  assert.equal(flatTargets.dryGain, 1);
  assert.equal(flatTargets.wetGain, 0);
  assert.equal(flatTargets.reverbSendGain, 0);
  assert.equal(flatTargets.bassDb, 0);

  const abTargets = resolveSpatialDspTargets({ ...DEFAULT_SPATIAL_AUDIO_SETTINGS, bypass: true });
  assert.equal(abTargets.isBypassed, true);
  assert.equal(abTargets.dryGain, 1);
  assert.equal(abTargets.wetGain, 0);
});

test('resolveSpatialDspTargets produces expanded Mid/Side, HRTF blend & reverb for 3D Cinema / IMAX', () => {
  const cinema = resolveSpatialDspTargets(DEFAULT_SPATIAL_AUDIO_SETTINGS);
  assert.equal(cinema.isBypassed, false);
  assert.equal(cinema.wetGain, 1);
  assert.ok(cinema.sideGain > 1.3 && cinema.sideGain <= 1.72);
  assert.ok(cinema.reverbSendGain > 0.1 && cinema.reverbSendGain <= 0.34);
  assert.ok(cinema.hrtfBlendGain > 0.25 && cinema.hrtfBlendGain <= 0.62);
  assert.ok(cinema.makeupGain > 0.75 && cinema.makeupGain <= 1.0);

  const imax = resolveSpatialDspTargets(
    applyAudioPresetToSettings(DEFAULT_SPATIAL_AUDIO_SETTINGS, 'imax'),
  );
  assert.ok(imax.sideGain > cinema.sideGain);
  assert.ok(imax.bassDb > cinema.bassDb);
  assert.ok(imax.reverbSendGain > cinema.reverbSendGain);

  const mutedSfx = resolveSpatialDspTargets({
    ...DEFAULT_SPATIAL_AUDIO_SETTINGS,
    sfxEnabled: false,
  });
  assert.equal(mutedSfx.sfxGain, 0);
});

test('computeBinauralHeadPose smoothly tracks parallax & drag orbit within comfortable bounds', () => {
  const disabled = computeBinauralHeadPose({
    parallaxX: 0.9,
    parallaxY: -0.7,
    dragYawRad: 1.2,
    headTracking: false,
    spaceDepth: 0.9,
  });
  assert.equal(disabled.azimuthRad, 0);
  assert.equal(disabled.pannerX, 0);
  assert.equal(disabled.pannerZ, -2.0);

  const rightLook = computeBinauralHeadPose({
    parallaxX: 1.0,
    parallaxY: 0.5,
    dragYawRad: -1.4,
    dragPitchRad: 0.4,
    headTracking: true,
    spaceDepth: 1.1,
    timeSec: 0,
  });
  assert.ok(Math.abs(rightLook.azimuthRad) <= 0.55);
  assert.ok(Math.abs(rightLook.elevationRad) <= 0.34);
  assert.ok(rightLook.pannerZ < -1.2); // Stage stays comfortably in front of listener
});

test('generateObservatoryImpulseData creates normalized, finite, decorrelated stereo IR', () => {
  const ir = generateObservatoryImpulseData(44100, 1.0);
  assert.equal(ir.length, 44100);
  assert.equal(ir.left.length, ir.length);
  assert.equal(ir.right.length, ir.length);

  let maxAbs = 0;
  let diffSum = 0;
  for (let i = 0; i < ir.length; i++) {
    assert.ok(Number.isFinite(ir.left[i]));
    assert.ok(Number.isFinite(ir.right[i]));
    maxAbs = Math.max(maxAbs, Math.abs(ir.left[i]), Math.abs(ir.right[i]));
    diffSum += Math.abs(ir.left[i] - ir.right[i]);
  }
  assert.ok(maxAbs > 0.7 && maxAbs <= 0.86);
  assert.ok(diffSum > 50, 'L/R channels should be acoustically decorrelated for 3D width');
});

test('storage helpers sanitize, round-trip, and recover from invalid payloads', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  saveSpatialAudioSettings(
    {
      preset: 'imax',
      spaceDepth: 1.25,
      bassDb: 6,
      presenceDb: 2,
      airDb: 4,
      headTracking: true,
      sfxEnabled: false,
      sfxLevel: 1.2,
      playbackSpeed: 1.25,
      preservePitch: false,
      bypass: true, // Should never persist bypass=true
    },
    mockStorage,
  );
  const loaded = loadSpatialAudioSettings(mockStorage);
  assert.equal(loaded.preset, 'imax');
  assert.equal(loaded.spaceDepth, 1.25);
  assert.equal(loaded.bassDb, 6);
  assert.equal(loaded.sfxEnabled, false);
  assert.equal(loaded.sfxLevel, 1.2);
  assert.equal(loaded.playbackSpeed, 1.25);
  assert.equal(loaded.preservePitch, false);
  assert.equal(loaded.bypass, false);

  // Corrupt JSON falls back cleanly
  map.set(SPATIAL_AUDIO_STORAGE_KEY, '{bad-json');
  const recovered = loadSpatialAudioSettings(mockStorage);
  assert.deepEqual(recovered, DEFAULT_SPATIAL_AUDIO_SETTINGS);

  // Out-of-range values clamp safely
  const clamped = sanitizeSpatialAudioSettings({
    spaceDepth: 99,
    bassDb: -50,
    presenceDb: 20,
    airDb: Number.NaN,
    sfxLevel: 9,
    playbackSpeed: 4.5,
  });
  assert.equal(clamped.spaceDepth, 1.4);
  assert.equal(clamped.bassDb, -6);
  assert.equal(clamped.presenceDb, 5);
  assert.equal(clamped.airDb, DEFAULT_SPATIAL_AUDIO_SETTINGS.airDb);
  assert.equal(clamped.sfxLevel, 1.5);
  assert.equal(clamped.playbackSpeed, 2.0);
});

test('custom audio speed helpers clamp, step, format, and scale BPM cleanly', () => {
  assert.deepEqual(Array.from(AUDIO_SPEED_PRESETS), [0.75, 0.85, 1.0, 1.15, 1.25, 1.5]);
  assert.equal(sanitizePlaybackSpeed(0.1), 0.5);
  assert.equal(sanitizePlaybackSpeed(3.2), 2.0);
  assert.equal(sanitizePlaybackSpeed(Number.NaN), 1.0);
  assert.equal(sanitizePlaybackSpeed(1.126), 1.13);

  assert.equal(stepPlaybackSpeed(1.0, 0.05), 1.05);
  assert.equal(stepPlaybackSpeed(0.52, -0.05), 0.5);
  assert.equal(stepPlaybackSpeed(1.98, 0.05), 2.0);

  assert.equal(formatPlaybackSpeed(1.0), '1.0x');
  assert.equal(formatPlaybackSpeed(1.0, true), '1.00x');
  assert.equal(formatPlaybackSpeed(0.85), '0.85x');
  assert.equal(formatPlaybackSpeed(1.5), '1.5x');

  assert.equal(computeEffectiveBpm(210, 1.0), 210);
  assert.equal(computeEffectiveBpm(210, 1.25), 263);
  assert.equal(computeEffectiveBpm(210, 0.85), 179);
});
