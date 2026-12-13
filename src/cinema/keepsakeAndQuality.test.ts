import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OPTICAL_SETTINGS_STORAGE_KEY,
  QUALITY_STORAGE_KEY,
  buildQualityProfile,
  classifyStageTouchSwipe,
  formatQualityDockLabel,
  loadOpticalSettings,
  loadPinnedChibiId,
  loadQualityPreference,
  loadSubtitleLang,
  nextQualityPreference,
  resolveEffectiveQuality,
  saveOpticalSettings,
  savePinnedChibiId,
  saveQualityPreference,
  saveSubtitleLang,
  stepLightboxIndex,
} from './keepsakeAndQuality';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('resolveEffectiveQuality resolves Auto into ultra, balanced, or lite based on device & motion prefs', () => {
  assert.equal(
    resolveEffectiveQuality('auto', { prefersReducedMotion: false, hardwareConcurrency: 8, deviceMemory: 8 }),
    'ultra',
  );
  assert.equal(
    resolveEffectiveQuality('auto', { prefersReducedMotion: false }),
    'ultra',
    'Missing desktop browser hints should resolve auto to ultra',
  );
  assert.equal(
    resolveEffectiveQuality('auto', { prefersReducedMotion: false, isCoarsePointer: true, hardwareConcurrency: 8, deviceMemory: 8 }),
    'balanced',
    'Coarse-pointer mobile devices should resolve auto to balanced for smooth 60fps',
  );
  assert.equal(
    resolveEffectiveQuality('auto', { prefersReducedMotion: false, hardwareConcurrency: 4, deviceMemory: 8 }),
    'balanced',
  );
  assert.equal(
    resolveEffectiveQuality('auto', { prefersReducedMotion: true, hardwareConcurrency: 12, deviceMemory: 16 }),
    'lite',
  );
  assert.equal(
    resolveEffectiveQuality('auto', { prefersReducedMotion: false, saveData: true }),
    'lite',
  );
  assert.equal(
    resolveEffectiveQuality('auto', { prefersReducedMotion: false, hardwareConcurrency: 2, deviceMemory: 2 }),
    'lite',
  );
  assert.equal(
    resolveEffectiveQuality('ultra', { prefersReducedMotion: true, hardwareConcurrency: 2, deviceMemory: 2 }),
    'ultra',
    'Explicit ultra override forces ultra',
  );
  assert.equal(
    resolveEffectiveQuality('balanced', { prefersReducedMotion: false, hardwareConcurrency: 16, deviceMemory: 32 }),
    'balanced',
  );
  assert.equal(
    resolveEffectiveQuality('lite', { prefersReducedMotion: false, hardwareConcurrency: 16, deviceMemory: 32 }),
    'lite',
  );
});

test('buildQualityProfile scales 2D DPR, 3D DPR, particles, 3D post-FX, corridor frames, and blur per tier', () => {
  const ultra = buildQualityProfile('ultra', { prefersReducedMotion: false });
  const bal = buildQualityProfile('balanced', { prefersReducedMotion: false });
  const lite = buildQualityProfile('lite', { prefersReducedMotion: false });

  assert.equal(ultra.effective, 'ultra');
  assert.ok(ultra.maxDpr > bal.maxDpr && bal.maxDpr > lite.maxDpr);
  assert.ok(ultra.max3dDpr > bal.max3dDpr && bal.max3dDpr > lite.max3dDpr);
  assert.ok(ultra.particleScale > bal.particleScale && bal.particleScale > lite.particleScale);
  assert.ok(ultra.corridorFrameCount > bal.corridorFrameCount && bal.corridorFrameCount > lite.corridorFrameCount);
  assert.equal(ultra.enablePostFx3d, true);
  assert.equal(bal.enablePostFx3d, false);
  assert.equal(lite.enablePostFx3d, false);
  assert.equal(ultra.enableHeavyPostFx, true);
  assert.equal(bal.enableHeavyPostFx, false);
  assert.equal(lite.enableHeavyPostFx, false);
  assert.equal(bal.maxDpr, 1);
  assert.equal(bal.enableBackdropBlur, false);
  assert.equal(lite.enableAtmosphere, false);
});

test('nextQualityPreference cycles auto -> ultra -> balanced -> lite -> auto and formats labels', () => {
  assert.equal(nextQualityPreference('auto'), 'ultra');
  assert.equal(nextQualityPreference('ultra'), 'balanced');
  assert.equal(nextQualityPreference('balanced'), 'lite');
  assert.equal(nextQualityPreference('lite'), 'auto');

  assert.equal(formatQualityDockLabel('auto', 'ultra'), 'Auto · ultra');
  assert.equal(formatQualityDockLabel('auto', 'balanced'), 'Auto · balanced');
  assert.equal(formatQualityDockLabel('ultra', 'ultra'), 'Ultra');
  assert.equal(formatQualityDockLabel('balanced', 'balanced'), 'Balanced');
  assert.equal(formatQualityDockLabel('lite', 'lite'), 'Lite');
});

test('classifyStageTouchSwipe distinguishes decisive horizontal episode swipes from vertical scroll or slow holds', () => {
  assert.equal(classifyStageTouchSwipe(-110, 14, 210), 'next');
  assert.equal(classifyStageTouchSwipe(95, -18, 180), 'prev');
  assert.equal(classifyStageTouchSwipe(-48, 4, 150), null, 'Short swipe must not fire');
  assert.equal(classifyStageTouchSwipe(-90, 70, 200), null, 'Diagonal swipe must not fire');
  assert.equal(classifyStageTouchSwipe(-120, 8, 680), null, 'Slow drag / hold must not fire');
});

test('storage helpers persist quality preference (migrating legacy high -> ultra), keepsake, and subtitle language', () => {
  const storage = createMemoryStorage();
  const validChibis = ['chibi-shiro', 'chibi-rei', 'chibi-okaan'];

  assert.equal(loadQualityPreference(storage), 'auto');
  storage.setItem(QUALITY_STORAGE_KEY, 'high');
  assert.equal(loadQualityPreference(storage), 'ultra');
  saveQualityPreference('balanced', storage);
  assert.equal(loadQualityPreference(storage), 'balanced');
  saveQualityPreference('lite', storage);
  assert.equal(loadQualityPreference(storage), 'lite');

  assert.equal(loadPinnedChibiId(validChibis, storage), null);
  savePinnedChibiId('chibi-rei', storage);
  assert.equal(loadPinnedChibiId(validChibis, storage), 'chibi-rei');
  savePinnedChibiId(null, storage);
  assert.equal(loadPinnedChibiId(validChibis, storage), null);

  assert.equal(loadSubtitleLang(storage), 'vi');
  saveSubtitleLang('en', storage);
  assert.equal(loadSubtitleLang(storage), 'en');
});

test('stepLightboxIndex wraps circularly in both directions', () => {
  assert.equal(stepLightboxIndex(0, -1, 8), 7);
  assert.equal(stepLightboxIndex(7, 1, 8), 0);
  assert.equal(stepLightboxIndex(2, 1, 8), 3);
  assert.equal(stepLightboxIndex(0, 1, 0), 0);
});

test('optical settings storage helper persists, clamps intensity & grading controls, and recovers from malformed JSON', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadOpticalSettings(storage), {
    intensity: 1,
    enableGlow: true,
    enableAnalog: true,
    halation: 0.55,
    grain: 0.35,
    warmth: 0,
    fade: 0.12,
    letterbox: 'auto',
    cardFilter: 'sync',
    bypass: false,
  });

  saveOpticalSettings(
    {
      intensity: 1.8,
      enableGlow: false,
      enableAnalog: true,
      halation: 1.9,
      grain: -0.4,
      warmth: 1.5,
      fade: 0.9,
      letterbox: 'scope',
      cardFilter: 'cinestill',
    },
    storage,
  );
  assert.deepEqual(loadOpticalSettings(storage), {
    intensity: 1.25,
    enableGlow: false,
    enableAnalog: true,
    halation: 1.2,
    grain: 0,
    warmth: 1,
    fade: 0.6,
    letterbox: 'scope',
    cardFilter: 'cinestill',
    bypass: false,
  });

  storage.setItem(OPTICAL_SETTINGS_STORAGE_KEY, '{broken');
  assert.deepEqual(loadOpticalSettings(storage), {
    intensity: 1,
    enableGlow: true,
    enableAnalog: true,
    halation: 0.55,
    grain: 0.35,
    warmth: 0,
    fade: 0.12,
    letterbox: 'auto',
    cardFilter: 'sync',
    bypass: false,
  });
});

test('Auto-Playlist storage and pack-isolated queues keep Story Pack and Custom Pack strictly separate', async () => {
  const {
    CUSTOM_PLAYLIST_ORDER,
    STORY_PLAYLIST_ORDER,
    getPackReelBadge,
    getReelNumber,
    getTrackPackId,
    loadAutoPlaylistEnabled,
    resolveNextPlaylistTrack,
    saveAutoPlaylistEnabled,
    stepTrackWithinPack,
  } = await import('./keepsakeAndQuality');

  const storage = createMemoryStorage();
  assert.equal(loadAutoPlaylistEnabled(storage), true, 'Auto-Playlist defaults to enabled');
  saveAutoPlaylistEnabled(false, storage);
  assert.equal(loadAutoPlaylistEnabled(storage), false);
  saveAutoPlaylistEnabled(true, storage);
  assert.equal(loadAutoPlaylistEnabled(storage), true);

  assert.deepEqual(STORY_PLAYLIST_ORDER, ['carousel', 'huntress']);
  assert.deepEqual(CUSTOM_PLAYLIST_ORDER, ['custom', 'custom2', 'custom3', 'custom4', 'custom5', 'custom6']);
  assert.equal(getTrackPackId('carousel'), 'story');
  assert.equal(getTrackPackId('huntress'), 'story');
  assert.equal(getTrackPackId('custom'), 'custom');
  assert.equal(getTrackPackId('custom4'), 'custom');
  assert.equal(getTrackPackId('custom5'), 'custom');
  assert.equal(getTrackPackId('custom6'), 'custom');

  // Story Pack loops strictly within Story Pack (never jumps into Custom Pack)
  assert.equal(resolveNextPlaylistTrack('carousel', true), 'huntress');
  assert.equal(resolveNextPlaylistTrack('huntress', true), 'carousel');

  // Custom Pack loops strictly within Custom Pack (never jumps into Story Pack)
  assert.equal(resolveNextPlaylistTrack('custom', true), 'custom2');
  assert.equal(resolveNextPlaylistTrack('custom2', true), 'custom3');
  assert.equal(resolveNextPlaylistTrack('custom3', true), 'custom4');
  assert.equal(resolveNextPlaylistTrack('custom4', true), 'custom5');
  assert.equal(resolveNextPlaylistTrack('custom5', true), 'custom6');
  assert.equal(resolveNextPlaylistTrack('custom6', true), 'custom');

  // Bidirectional pack stepping stays strictly within active pack
  assert.equal(stepTrackWithinPack('carousel', -1), 'huntress');
  assert.equal(stepTrackWithinPack('custom', -1), 'custom6');
  assert.equal(stepTrackWithinPack('custom6', 1), 'custom');

  // Canon-only Ch.0 -> Ep.1 handoff when Auto-Playlist is disabled
  assert.equal(resolveNextPlaylistTrack('carousel', false), 'huntress');
  assert.equal(resolveNextPlaylistTrack('huntress', false), null);
  assert.equal(resolveNextPlaylistTrack('custom3', false), null);
  assert.equal(resolveNextPlaylistTrack('custom4', false), null);
  assert.equal(resolveNextPlaylistTrack('custom5', false), null);
  assert.equal(resolveNextPlaylistTrack('custom6', false), null);

  // Pack-scoped reel numbering & badges
  assert.equal(getReelNumber('carousel'), '01');
  assert.equal(getReelNumber('huntress'), '02');
  assert.equal(getReelNumber('custom'), '01');
  assert.equal(getReelNumber('custom3'), '03');
  assert.equal(getReelNumber('custom4'), '04');
  assert.equal(getReelNumber('custom5'), '05');
  assert.equal(getReelNumber('custom6'), '06');
  assert.equal(getPackReelBadge('huntress'), 'STORY 02/02');
  assert.equal(getPackReelBadge('custom4'), 'CUSTOM 04/06');
  assert.equal(getPackReelBadge('custom5'), 'CUSTOM 05/06');
  assert.equal(getPackReelBadge('custom6'), 'CUSTOM 06/06');
});
