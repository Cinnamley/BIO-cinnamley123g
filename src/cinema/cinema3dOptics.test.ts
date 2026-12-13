import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCinema3DReactiveOptics } from './cinema3dOptics';

test('computeCinema3DReactiveOptics applies distinct 35mm Look film stocks to 3D Stage across presets', () => {
  const base = {
    trackId: 'custom' as const,
    songTimeSec: 32,
    timeSec: 32,
    playing: true,
    bass: 0.45,
    mid: 0.38,
    treble: 0.42,
    kickImpulse: 0.3,
    snareImpulse: 0.15,
    dropImpact: 0.1,
  };

  const auto = computeCinema3DReactiveOptics({ ...base, filterMode: 'auto' });
  const kodak = computeCinema3DReactiveOptics({ ...base, filterMode: 'kodak2383' });
  const vhs = computeCinema3DReactiveOptics({ ...base, filterMode: 'vhs' });
  const mono = computeCinema3DReactiveOptics({ ...base, filterMode: 'mono' });

  assert.match(kodak.cssFilter, /film-lut-kodak2383/, 'Kodak 2383 Look must attach SVG 35mm LUT');
  assert.notEqual(auto.cssFilter, kodak.cssFilter, 'Manual Look preset must override auto grade');
  assert.ok(vhs.overlay.scanlineAlpha > 0.08, 'VHS Look must activate scanlines in 3D overlay');
  assert.ok(vhs.overlay.vhsTrackBandAlpha > 0.08, 'VHS Look must activate tracking bands');
  assert.ok(vhs.overlay.rgbSplitPx > 1.2, 'VHS Look must activate chromatic split');
  assert.ok(mono.shader.desat >= 0.7, 'Mono/Archival Look must desaturate WebGL film shader');
});

test('computeCinema3DReactiveOptics cleanly zeroes filters and flashes when bypass is held', () => {
  const bypassed = computeCinema3DReactiveOptics({
    trackId: 'custom3',
    songTimeSec: 60,
    timeSec: 60,
    playing: true,
    bass: 0.9,
    mid: 0.85,
    treble: 0.9,
    kickImpulse: 0.95,
    snareImpulse: 0.9,
    dropImpact: 0.95,
    filterMode: 'vhs',
    sceneFlash: 0.8,
    bypass: true,
  });

  assert.equal(bypassed.cssFilter, 'none');
  assert.equal(bypassed.fovPunchDeg, 0);
  assert.equal(bypassed.rollKickRad, 0);
  assert.equal(bypassed.exposureBoost, 0);
  assert.equal(bypassed.overlay.proMistAlpha, 0);
  assert.equal(bypassed.overlay.anamorphicFlareAlpha, 0);
  assert.equal(bypassed.overlay.beatFlashAlpha, 0);
  assert.equal(bypassed.overlay.scanlineAlpha, 0);
});

test('computeCinema3DReactiveOptics reacts unmistakably and safely to kicks, drops, snares, and piano flashes', () => {
  const calm = computeCinema3DReactiveOptics({
    trackId: 'custom',
    songTimeSec: 52,
    timeSec: 52,
    playing: true,
    bass: 0.05,
    mid: 0.05,
    treble: 0.05,
    kickImpulse: 0,
    snareImpulse: 0,
    dropImpact: 0,
  });

  const dropHit = computeCinema3DReactiveOptics({
    trackId: 'custom',
    songTimeSec: 52,
    timeSec: 52,
    playing: true,
    bass: 0.92,
    mid: 0.78,
    treble: 0.84,
    kickImpulse: 0.95,
    kickFired: true,
    snareImpulse: 0.85,
    dropImpact: 0.92,
    sceneOverdrive: 0.9,
  });

  assert.ok(dropHit.fovPunchDeg < calm.fovPunchDeg - 1.2, 'Kick + drop must punch 3D camera FOV inward');
  assert.ok(dropHit.fovPunchDeg >= -6.5, 'FOV punch must stay comfortably bounded');
  assert.ok(
    dropHit.overlay.anamorphicFlareAlpha > calm.overlay.anamorphicFlareAlpha + 0.15,
    'Anamorphic flare must surge strongly on drops/kicks',
  );
  assert.ok(
    dropHit.shader.bloomStrength > calm.shader.bloomStrength + 0.15,
    'Bloom strength must surge on drops/kicks',
  );
  assert.ok(
    dropHit.overlay.beatFlashAlpha > calm.overlay.beatFlashAlpha + 0.08,
    'Beat shutter exposure flash must ignite on heavy drops',
  );
  assert.ok(
    dropHit.overlay.rgbSplitPx > calm.overlay.rgbSplitPx + 1.5,
    'RGB split must flare on drop hits',
  );

  // Ep.Custom 4 ("Intro to Ruin") must also get beat reactivity in 3D mode
  const ruinCalm = computeCinema3DReactiveOptics({
    trackId: 'custom4',
    songTimeSec: 40,
    timeSec: 40,
    playing: true,
    bass: 0.08,
    kickImpulse: 0,
    dropImpact: 0,
  });
  const ruinDrop = computeCinema3DReactiveOptics({
    trackId: 'custom4',
    songTimeSec: 40,
    timeSec: 40,
    playing: true,
    bass: 0.9,
    kickImpulse: 0.9,
    dropImpact: 0.85,
    sceneFlash: 0.75,
  });
  assert.ok(ruinDrop.fovPunchDeg < ruinCalm.fovPunchDeg - 1.0, 'Custom 4 3D must react to kicks/drops');
  assert.ok(ruinDrop.overlay.beatFlashAlpha > ruinCalm.overlay.beatFlashAlpha + 0.12);
});

test('computeCinema3DReactiveOptics prevents double-exposure glare in Spatial 3D Theater on Ep.Custom 3 overdrive drops', () => {
  const custom3TheaterPeak = computeCinema3DReactiveOptics({
    trackId: 'custom3',
    songTimeSec: 112.0,
    timeSec: 112.0,
    playing: true,
    bass: 0.95,
    mid: 0.88,
    treble: 0.92,
    kickImpulse: 0.95,
    kickFired: true,
    snareImpulse: 0.9,
    dropImpact: 0.95,
    sceneFlash: 0.8,
    sceneOverdrive: 0.85,
    filterMode: 'kodak2383',
    spatialTheater: true,
  });

  assert.match(
    custom3TheaterPeak.cssFilter,
    /film-lut-kodak2383/,
    'Spatial Theater must still preserve manual 35mm Look stock LUT',
  );
  assert.ok(
    custom3TheaterPeak.shader.bloomThreshold >= 0.84,
    `Spatial Theater bloomThreshold must stay >= 0.84 to prevent white-out screen bloom (got ${custom3TheaterPeak.shader.bloomThreshold})`,
  );
  assert.ok(
    custom3TheaterPeak.shader.bloomStrength <= 0.26,
    `Spatial Theater bloomStrength must stay <= 0.26 (got ${custom3TheaterPeak.shader.bloomStrength})`,
  );
  assert.ok(
    custom3TheaterPeak.shader.flare <= 0.16,
    `Spatial Theater shader flare must stay <= 0.16 (got ${custom3TheaterPeak.shader.flare})`,
  );
  assert.ok(
    custom3TheaterPeak.exposureBoost <= 0.10,
    `Spatial Theater exposureBoost must stay <= 0.10 (got ${custom3TheaterPeak.exposureBoost})`,
  );
  assert.ok(
    custom3TheaterPeak.overlay.proMistAlpha <= 0.12,
    `Spatial Theater overlay proMistAlpha must stay <= 0.12 (got ${custom3TheaterPeak.overlay.proMistAlpha})`,
  );
  assert.ok(
    custom3TheaterPeak.overlay.anamorphicFlareAlpha <= 0.15,
    `Spatial Theater overlay anamorphicFlareAlpha must stay <= 0.15 (got ${custom3TheaterPeak.overlay.anamorphicFlareAlpha})`,
  );
  assert.ok(
    custom3TheaterPeak.overlay.beatFlashAlpha <= 0.07,
    `Spatial Theater overlay beatFlashAlpha must stay <= 0.07 (got ${custom3TheaterPeak.overlay.beatFlashAlpha})`,
  );
});

