import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBioCardSyncState,
  computeScrambleFrame,
  resolveTrackBioPalette,
} from './bioCardSync';

describe('Bio Card Reactive Color & Effect Sync Engine', () => {
  it('resolves distinct, domain-authentic palettes and effect modes across all 7 episodes', () => {
    const carouselAct1 = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 10,
      bass: 0.25,
    });
    const carouselAwake = computeBioCardSyncState({
      trackId: 'carousel',
      act: 5,
      songTimeSec: 214,
      bass: 0.3,
    });
    const huntressSnow = computeBioCardSyncState({
      trackId: 'huntress',
      act: 3,
      songTimeSec: 135,
      bass: 0.35,
    });
    const custom600 = computeBioCardSyncState({
      trackId: 'custom',
      act: 5,
      songTimeSec: 205,
      bass: 0.85,
    });
    const custom2Frost = computeBioCardSyncState({
      trackId: 'custom2',
      act: 3,
      songTimeSec: 58,
      bass: 0.3,
    });
    const custom3Stutter = computeBioCardSyncState({
      trackId: 'custom3',
      act: 3,
      songTimeSec: 60,
      bass: 0.72,
    });
    const custom4Gold = computeBioCardSyncState({
      trackId: 'custom4',
      act: 1,
      songTimeSec: 10,
      bass: 0.4,
    });
    const custom4Hollow = computeBioCardSyncState({
      trackId: 'custom4',
      act: 4,
      songTimeSec: 95,
      bass: 0.25,
    });
    const custom5Climax = computeBioCardSyncState({
      trackId: 'custom5',
      act: 5,
      songTimeSec: 105,
      bass: 0.82,
    });

    assert.equal(carouselAct1.fxMode, 'porcelain');
    assert.equal(carouselAwake.fxMode, 'ember');
    assert.equal(huntressSnow.fxMode, 'frost');
    assert.equal(custom600.fxMode, 'glitch');
    assert.equal(custom2Frost.fxMode, 'frost');
    assert.equal(custom3Stutter.fxMode, 'glitch');
    assert.equal(custom4Gold.fxMode, 'ember');
    assert.equal(custom4Hollow.fxMode, 'mono');
    assert.equal(custom5Climax.fxMode, 'prism');

    assert.notEqual(carouselAct1.primaryHex, custom4Gold.primaryHex);
    assert.notEqual(custom4Gold.primaryHex, custom4Hollow.primaryHex);
    assert.notEqual(custom2Frost.primaryHex, custom5Climax.primaryHex);
    assert.ok(custom5Climax.chromaPx > 0.5, 'Hardwave climax should carry reactive chromatic split');
    assert.ok(custom3Stutter.scanlineOpacity > 0.12, 'Breakcore stutter should raise scanline shimmer');
    assert.ok(custom4Hollow.bannerFilter.includes('saturate(0.12)'), 'Hollow drain should desaturate card banner');
  });

  it('blends manual cinema look / film stock overrides cleanly into the bio card palette', () => {
    const autoState = computeBioCardSyncState({
      trackId: 'custom5',
      act: 2,
      songTimeSec: 32,
      bass: 0.5,
      filterMode: 'auto',
    });
    const monoState = computeBioCardSyncState({
      trackId: 'custom5',
      act: 2,
      songTimeSec: 32,
      bass: 0.5,
      filterMode: 'mono',
    });
    const vhsState = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 10,
      bass: 0.4,
      filterMode: 'vhs',
    });

    assert.equal(monoState.fxMode, 'mono');
    assert.notEqual(monoState.primaryHex, autoState.primaryHex);
    assert.equal(vhsState.fxMode, 'glitch');
    assert.ok(vhsState.scanlineOpacity >= 0.16, 'VHS look should activate tactile scanline texture');
    assert.ok(vhsState.chromaPx > 0.5, 'VHS look should activate subtle chromatic text echo');
  });

  it('keeps all numeric style outputs finite and strictly bounded even on extreme inputs', () => {
    const extreme = computeBioCardSyncState({
      trackId: 'custom5',
      act: 5,
      songTimeSec: 100,
      bass: 99,
      beatPulse: -5,
      isClimaxCut: true,
    });
    assert.ok(extreme.auraBlurPx >= 22 && extreme.auraBlurPx <= 68);
    assert.ok(extreme.chromaPx >= 0 && extreme.chromaPx <= 2.4);
    assert.ok(extreme.scanlineOpacity >= 0 && extreme.scanlineOpacity <= 0.24);
    assert.ok(extreme.shimmerSpeedSec >= 3.2 && extreme.shimmerSpeedSec <= 12.0);
    assert.ok(extreme.avatarPulseScale >= 1 && extreme.avatarPulseScale <= 1.08);
    assert.match(extreme.ecgRgb, /^\d+, \d+, \d+$/);

    const pal = resolveTrackBioPalette('unknown-track', 1, Number.NaN, false);
    assert.equal(pal.themeKey, 'carousel-porcelain');
  });

  it('generates deterministic kinetic decode frames while preserving Thai text integrity', () => {
    const target = '165 bpm hardwave bloom';
    const start = computeScrambleFrame(target, 0, { seed: 3 });
    const mid = computeScrambleFrame(target, 0.5, { seed: 3 });
    const end = computeScrambleFrame(target, 1, { seed: 3 });

    assert.equal(start.length, target.length);
    assert.notEqual(start, target);
    assert.ok(mid.startsWith(target.slice(0, 10)), 'First half should lock in cleanly at 50% progress');
    assert.equal(end, target);

    // Thai strings must remain intact so combining marks never corrupt
    const thai = 'ไ ด้ ไ ห ม';
    assert.equal(computeScrambleFrame(thai, 0.25, { isThai: true }), thai);
    assert.equal(computeScrambleFrame('ลองมาเล่นม้าหมุน', 0.3), 'ลองมาเล่นม้าหมุน');
  });

  it('produces distinct physical per-card optical reactions for each film stock and scene filter', () => {
    const cinestill = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.4,
      filterMode: 'cinestill',
      effectiveFilter: 'cinestill',
      opticalIntensity: 1,
      opticalHalation: 0.6,
      opticalGrain: 0.4,
      enableGlow: true,
      enableAnalog: true,
    });
    const vhs = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.4,
      filterMode: 'vhs',
      effectiveFilter: 'vhs',
      enableGlow: true,
      enableAnalog: true,
    });
    const frost = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.4,
      filterMode: 'frost',
      effectiveFilter: 'frost',
    });
    const mono = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.4,
      filterMode: 'mono',
      effectiveFilter: 'mono',
    });
    const archival = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.4,
      filterMode: 'archival',
      effectiveFilter: 'archival',
      opticalGrain: 0.4,
      opticalFade: 0.2,
    });
    const bleach = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.4,
      filterMode: 'bleach',
      effectiveFilter: 'bleach',
    });

    assert.equal(cinestill.cardFilterId, 'cinestill');
    assert.equal(cinestill.cardHalationRgb, '255, 72, 54');
    assert.ok(cinestill.cardHalationOpacity >= 0.35, 'CineStill 800T should drive strong red halation on card');

    assert.equal(vhs.cardFilterId, 'vhs');
    assert.ok(vhs.cardTrackingOpacity >= 0.35, 'VHS should activate analog tracking bar on card');
    assert.ok(vhs.cardGrainOpacity > 0.08, 'VHS should add analog tape grain');

    assert.equal(frost.cardFilterId, 'frost');
    assert.ok(frost.cardGlassBlurPx >= 15, 'Frost should deepen card frosted glass blur');

    assert.equal(mono.cardFilterId, 'mono');
    assert.ok(mono.cardFilterCss.includes('grayscale('), 'Mono should apply grayscale lens grade to card');

    assert.equal(archival.cardFilterId, 'archival');
    assert.ok(archival.cardFilterCss.includes('sepia('), '16mm Archival should apply warm sepia grade');
    assert.ok(archival.cardFadeOpacity > 0.08, '16mm Archival should lift matte black fade');
    assert.ok(archival.cardGrainOpacity > 0.08, '16mm Archival should increase organic film grain');

    assert.equal(bleach.cardFilterId, 'bleach');
    assert.ok(bleach.cardFilterCss.includes('contrast(') && bleach.cardFilterCss.includes('saturate('));
  });

  it('supports independent cardFilterMode overrides, clean off/bypass disabling, and optical slider modulation', () => {
    // Stage is auto/cinema, but user picks dedicated Frost filter for Bio Card
    const independentFrost = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.35,
      filterMode: 'auto',
      effectiveFilter: 'cinema',
      cardFilterMode: 'frost',
    });
    assert.equal(independentFrost.cardFilterId, 'frost');
    assert.equal(independentFrost.fxMode, 'frost');
    assert.ok(independentFrost.cardGlassBlurPx >= 15);

    // Turning card filter Off strips all optical overlays cleanly
    const offCard = computeBioCardSyncState({
      trackId: 'custom5',
      act: 5,
      songTimeSec: 105,
      bass: 0.85,
      filterMode: 'cinestill',
      effectiveFilter: 'cinestill',
      cardFilterMode: 'off',
    });
    assert.equal(offCard.cardFilterId, 'none');
    assert.equal(offCard.cardFilterCss, 'none');
    assert.equal(offCard.cardHalationOpacity, 0);
    assert.equal(offCard.cardGrainOpacity, 0);
    assert.equal(offCard.cardFadeOpacity, 0);
    assert.equal(offCard.cardTrackingOpacity, 0);

    // Hold A/B bypass also clears card optical filter cleanly
    const bypassed = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.4,
      filterMode: 'vhs',
      effectiveFilter: 'vhs',
      cardFilterMode: 'cinestill',
      bypass: true,
    });
    assert.equal(bypassed.cardFilterId, 'none');
    assert.equal(bypassed.cardFilterCss, 'none');
    assert.equal(bypassed.cardHalationOpacity, 0);
    assert.equal(bypassed.cardTrackingOpacity, 0);

    // Optical sliders scale card halation, grain, warmth tint, and fade smoothly
    const lowOpt = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.3,
      filterMode: 'cinestill',
      effectiveFilter: 'cinestill',
      opticalHalation: 0.1,
      opticalGrain: 0.05,
      opticalFade: 0,
      opticalWarmth: -0.8,
    });
    const highOpt = computeBioCardSyncState({
      trackId: 'carousel',
      act: 1,
      songTimeSec: 12,
      bass: 0.3,
      filterMode: 'cinestill',
      effectiveFilter: 'cinestill',
      opticalHalation: 1.2,
      opticalGrain: 1.0,
      opticalFade: 0.6,
      opticalWarmth: 0.9,
    });
    assert.ok(highOpt.cardHalationOpacity > lowOpt.cardHalationOpacity);
    assert.ok(highOpt.cardGrainOpacity > lowOpt.cardGrainOpacity);
    assert.ok(highOpt.cardFadeOpacity > lowOpt.cardFadeOpacity);
    assert.notEqual(highOpt.cardTempTint, lowOpt.cardTempTint);
  });
});
