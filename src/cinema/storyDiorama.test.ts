import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPTER0_STORY_BEATS,
  CUSTOM_STORY_BEATS,
  CUSTOM2_STORY_BEATS,
  CUSTOM3_STORY_BEATS,
  CUSTOM6_STORY_BEATS,
  EPISODE1_STORY_BEATS,
  computeAmbientDioramaMotion,
  computeSceneTransitionPose,
  computeStoryCinemaFilterState,
  nextStageEngineMode,
  resolveStoryDioramaBeat,
} from './storyDiorama';

test('Chapter 0, Episode 1, Ep.Custom, Ep.Custom 2, Ep.Custom 3, and Ep.Custom 6 Story Diorama timelines are contiguous, monotonic, and reference real assets on disk', () => {
  for (const [label, beats, minBeats] of [
    ['Chapter 0', CHAPTER0_STORY_BEATS, 10],
    ['Episode 1', EPISODE1_STORY_BEATS, 10],
    ['Ep.Custom Hypertrance', CUSTOM_STORY_BEATS, 18],
    ['Ep.Custom 2 Ethereal Winter', CUSTOM2_STORY_BEATS, 9],
    ['Ep.Custom 3 Binary Data', CUSTOM3_STORY_BEATS, 8],
    ['Ep.Custom 6 Looking for Edge of Ground', CUSTOM6_STORY_BEATS, 8],
  ] as const) {
    assert.ok(beats.length >= minBeats, `${label} should have rich multi-scene story progression`);
    assert.equal(beats[0].startSec, 0, `${label} must begin at t=0`);

    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      assert.ok(b.endSec > b.startSec, `${label} beat ${b.id} must have positive duration`);
      if (i > 0) {
        assert.equal(
          b.startSec,
          beats[i - 1].endSec,
          `${label} beat ${b.id} must join seamlessly without gaps`,
        );
      }
      assert.ok(b.layers.length >= 1, `${label} beat ${b.id} must have at least 1 visual layer`);

      for (const layer of b.layers) {
        const diskPath = path.join(process.cwd(), 'public', layer.url.replace(/^\.?\//, ''));
        assert.ok(fs.existsSync(diskPath), `Story diorama layer must exist on disk: ${layer.url}`);
      }
      if (b.sprites) {
        for (const sp of b.sprites) {
          const diskPath = path.join(process.cwd(), 'public', sp.url.replace(/^\.?\//, ''));
          assert.ok(fs.existsSync(diskPath), `Story diorama sprite must exist on disk: ${sp.url}`);
        }
      }
    }
  }
});

test('resolveStoryDioramaBeat matches canonical NEODITRONIX story beats across both soundtracks', () => {
  const ch0Start = resolveStoryDioramaBeat('carousel', 4);
  const ch0Garden = resolveStoryDioramaBeat('carousel', 16);
  const ch0Lab = resolveStoryDioramaBeat('carousel', 86);
  const ch0Plea = resolveStoryDioramaBeat('carousel', 128);
  const ch0Dawn = resolveStoryDioramaBeat('carousel', 215);

  assert.equal(ch0Start.beat.id, 'ch0-bedroom');
  assert.equal(ch0Garden.beat.id, 'ch0-flower-garden');
  assert.equal(ch0Lab.beat.id, 'ch0-flashback-lab');
  assert.equal(ch0Plea.beat.id, 'ch0-calamity-plea-1');
  assert.equal(ch0Dawn.beat.id, 'ch0-eloxsphere-dawn');
  assert.ok(ch0Garden.panT > ch0Garden.beat.panStart && ch0Garden.panT < ch0Garden.beat.panEnd);

  const ep1Village = resolveStoryDioramaBeat('huntress', 20);
  const ep1Forest = resolveStoryDioramaBeat('huntress', 70);
  const ep1Shrine = resolveStoryDioramaBeat('huntress', 96);
  const ep1Snow = resolveStoryDioramaBeat('huntress', 165);
  const ep1Grave = resolveStoryDioramaBeat('huntress', 195);
  const ep1Rei = resolveStoryDioramaBeat('huntress', 235);
  const ep1Credits = resolveStoryDioramaBeat('huntress', 278);

  assert.equal(ep1Village.beat.id, 'ep1-village-nocturne');
  const ep1VillageUrls = ep1Village.beat.layers.map((l) => l.url);
  assert.ok(
    !ep1VillageUrls.includes('./media/story/ep1-village-l3.webp') &&
      !ep1VillageUrls.includes('./media/story/ep1-village-1.webp'),
    'Ep.1 opening town scene must exclude non-canon foreground fence and block layers',
  );
  assert.equal(ep1Forest.beat.id, 'ep1-dark-forest');
  assert.equal(ep1Shrine.beat.id, 'ep1-shrine-nightmares');
  assert.equal(ep1Snow.beat.id, 'ep1-soft-snow-cg');
  assert.equal(ep1Grave.beat.id, 'ep1-purple-grave');
  assert.equal(ep1Rei.beat.id, 'ep1-rei-wolf-reunion');
  assert.equal(ep1Credits.beat.id, 'ep1-credits-scroll');
  assert.equal(ep1Credits.beat.mode, 'credits');

  const customIntro = resolveStoryDioramaBeat('custom', 12);
  const customSwitch = resolveStoryDioramaBeat('custom', 50);
  const customBridge = resolveStoryDioramaBeat('custom', 154);
  const customAcid = resolveStoryDioramaBeat('custom', 165);
  const customExtratone = resolveStoryDioramaBeat('custom', 210);
  const customOutro = resolveStoryDioramaBeat('custom', 295);
  assert.equal(customIntro.beat.id, 'custom-intro-prism');
  assert.equal(customSwitch.beat.id, 'custom-switch-rawstyle');
  assert.equal(customBridge.beat.id, 'custom-cradle-bridge');
  assert.equal(customAcid.beat.id, 'custom-acid-arpeggio');
  assert.equal(customExtratone.beat.id, 'custom-extratone-cataclysm');
  assert.equal(customOutro.beat.id, 'custom-vinyl-outro');

  const c2Drift = resolveStoryDioramaBeat('custom2', 10);
  const c2Ignition = resolveStoryDioramaBeat('custom2', 30);
  const c2Stellar = resolveStoryDioramaBeat('custom2', 62);
  const c2Climax = resolveStoryDioramaBeat('custom2', 102);
  const c2Winter = resolveStoryDioramaBeat('custom2', 175);
  assert.equal(c2Drift.beat.trackId, 'custom2');
  assert.notEqual(c2Drift.beat.id, c2Ignition.beat.id);
  assert.notEqual(c2Ignition.beat.id, c2Stellar.beat.id);
  assert.notEqual(c2Stellar.beat.id, c2Climax.beat.id);
  assert.notEqual(c2Climax.beat.id, c2Winter.beat.id);

  const c3Intro = resolveStoryDioramaBeat('custom3', 4);
  const c3Glitch = resolveStoryDioramaBeat('custom3', 58);
  const c3Climax = resolveStoryDioramaBeat('custom3', 105);
  assert.equal(c3Intro.beat.trackId, 'custom3');
  assert.notEqual(c3Intro.beat.id, c3Glitch.beat.id);
  assert.notEqual(c3Glitch.beat.id, c3Climax.beat.id);
});

test('computeAmbientDioramaMotion produces smooth bounded living drift with zero shake', () => {
  const m1 = computeAmbientDioramaMotion({ timeSec: 4.2, bass: 0.4, playing: true, mode: 'diorama' });
  const m2 = computeAmbientDioramaMotion({ timeSec: 4.216, bass: 0.4, playing: true, mode: 'diorama' });
  assert.ok(Math.abs(m1.driftX) <= 0.3 && Math.abs(m1.driftY) <= 0.25);
  assert.ok(Math.abs(m2.driftX - m1.driftX) < 0.01, 'Adjacent frames must glide smoothly with zero jitter');
  assert.ok(m1.breathZoom >= 1.0 && m1.breathZoom <= 1.03);
  assert.ok(m1.lightBeamAlpha >= 0.25 && m1.lightBeamAlpha <= 1.0);
  assert.ok(m1.overlayOpacityMult >= 0.72 && m1.overlayOpacityMult <= 1.25);
});

test('computeSceneTransitionPose smoothly interpolates depth scales and twilight veil', () => {
  const start = computeSceneTransitionPose(0);
  const mid = computeSceneTransitionPose(0.5);
  const end = computeSceneTransitionPose(1);

  assert.equal(start.incomingAlpha, 0);
  assert.equal(start.veilAlpha, 0);
  assert.ok(mid.incomingAlpha > 0.45 && mid.incomingAlpha < 0.55);
  assert.ok(mid.veilAlpha > 0.1, 'Mid-transition twilight veil peaks smoothly');
  assert.equal(end.incomingAlpha, 1);
  assert.equal(end.incomingScale, 1);
  assert.ok(Math.abs(end.veilAlpha) < 0.001);
});

test('nextStageEngineMode cycles story -> neo3d -> minimal -> story', () => {
  assert.equal(nextStageEngineMode('story'), 'neo3d');
  assert.equal(nextStageEngineMode('neo3d'), 'minimal');
  assert.equal(nextStageEngineMode('minimal'), 'story');
});

test('computeStoryCinemaFilterState delivers distinct cinematic optical filters across Ch.0 and Ep.1 acts', () => {
  const ch0Intro = computeStoryCinemaFilterState({
    trackId: 'carousel',
    songTimeSec: 15,
    act: 1,
    bass: 0.3,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });
  const ch0Vhs = computeStoryCinemaFilterState({
    trackId: 'carousel',
    songTimeSec: 130,
    act: 4,
    bass: 0.72,
    deadProgress: 0,
    glitchIntensity: 0.4,
    isClimaxCut: true,
  });
  const ch0Glitch = computeStoryCinemaFilterState({
    trackId: 'carousel',
    songTimeSec: 185,
    act: 5,
    bass: 0.8,
    deadProgress: 0.9,
    glitchIntensity: 0.88,
    isClimaxCut: true,
  });
  const ch0Dawn = computeStoryCinemaFilterState({
    trackId: 'carousel',
    songTimeSec: 215,
    act: 5,
    bass: 0.35,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });

  assert.equal(ch0Intro.presetTag, 'cinema');
  assert.equal(ch0Intro.scanlineAlpha, 0);
  assert.equal(ch0Intro.rgbSplitPx, 0);
  assert.equal(ch0Vhs.presetTag, 'vhs');
  assert.ok(ch0Vhs.scanlineAlpha > 0.12 && ch0Vhs.rgbSplitPx >= 3);
  assert.equal(ch0Glitch.presetTag, 'glitch');
  assert.ok(ch0Glitch.rgbSplitPx > ch0Vhs.rgbSplitPx && ch0Glitch.filmScratchAlpha > 0.3);
  assert.equal(ch0Dawn.presetTag, 'dawn');
  assert.equal(ch0Dawn.scanlineAlpha, 0);
  assert.ok(ch0Dawn.godRayAlpha >= 0.3);

  const ep1Nocturne = computeStoryCinemaFilterState({
    trackId: 'huntress',
    songTimeSec: 25,
    act: 1,
    bass: 0.35,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });
  const ep1Snow = computeStoryCinemaFilterState({
    trackId: 'huntress',
    songTimeSec: 155,
    act: 3,
    bass: 0.4,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });
  const ep1Howl = computeStoryCinemaFilterState({
    trackId: 'huntress',
    songTimeSec: 230.5,
    act: 5,
    bass: 0.85,
    deadProgress: 0,
    glitchIntensity: 0.5,
    isClimaxCut: true,
  });
  const ep1Dawn = computeStoryCinemaFilterState({
    trackId: 'huntress',
    songTimeSec: 268,
    act: 5,
    bass: 0.3,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });

  assert.equal(ep1Nocturne.presetTag, 'nocturne');
  assert.equal(ep1Nocturne.rgbSplitPx, 0);
  assert.ok(ep1Nocturne.godRayAlpha > 0.2);
  assert.equal(ep1Snow.presetTag, 'dream');
  assert.ok(ep1Snow.halationAlpha >= 0.3);
  assert.equal(ep1Howl.presetTag, 'velvet');
  assert.equal(ep1Howl.rgbSplitPx, 0);
  assert.equal(ep1Howl.scanlineAlpha, 0);
  assert.equal(ep1Howl.filmScratchAlpha, 0);
  assert.equal(ep1Howl.vhsTrackBandAlpha, 0);
  assert.equal(ep1Dawn.presetTag, 'dawn');
  assert.equal(ep1Dawn.rgbSplitPx, 0);

  const customIntro = computeStoryCinemaFilterState({
    trackId: 'custom',
    songTimeSec: 12,
    act: 1,
    bass: 0.4,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });
  const customBridge = computeStoryCinemaFilterState({
    trackId: 'custom',
    songTimeSec: 154,
    act: 4,
    bass: 0.25,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });
  const customAcid = computeStoryCinemaFilterState({
    trackId: 'custom',
    songTimeSec: 165,
    act: 4,
    bass: 0.65,
    deadProgress: 0,
    glitchIntensity: 0.25,
    isClimaxCut: true,
  });
  const customExtratone = computeStoryCinemaFilterState({
    trackId: 'custom',
    songTimeSec: 210,
    act: 5,
    bass: 0.85,
    deadProgress: 0,
    glitchIntensity: 0.92,
    isClimaxCut: true,
  });
  assert.equal(customIntro.presetTag, 'lilac');
  assert.equal(customBridge.presetTag, 'frost');
  assert.equal(customBridge.rgbSplitPx, 0);
  assert.equal(customBridge.scanlineAlpha, 0);
  assert.equal(customAcid.presetTag, 'overdrive');
  assert.equal(customExtratone.presetTag, 'glitch');
  assert.ok(customExtratone.rgbSplitPx > 5 && customExtratone.vhsTrackBandAlpha > 0.35);

  const c2Ignition = computeStoryCinemaFilterState({
    trackId: 'custom2',
    songTimeSec: 30,
    act: 2,
    bass: 0.72,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: true,
  });
  const c2Stellar = computeStoryCinemaFilterState({
    trackId: 'custom2',
    songTimeSec: 60,
    act: 3,
    bass: 0.2,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });
  const c2Winter = computeStoryCinemaFilterState({
    trackId: 'custom2',
    songTimeSec: 175,
    act: 5,
    bass: 0.15,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });
  assert.equal(c2Ignition.scanlineAlpha, 0, 'Ep.Custom 2 must stay clean cinema without CRT scanlines');
  assert.equal(c2Ignition.vhsTrackBandAlpha, 0);
  assert.ok(c2Ignition.halationAlpha > 0.15 || c2Ignition.proMistAlpha > 0.15);
  assert.equal(c2Stellar.rgbSplitPx, 0);
  assert.equal(c2Winter.rgbSplitPx, 0);
});

test('computeStoryCinemaFilterState supports manual presets (lilac, frost, velvet, vhs, mono, porcelain) and optical intensity/glow/analog controls', () => {
  const base = {
    trackId: 'carousel' as const,
    songTimeSec: 16,
    act: 1 as const,
    bass: 0.45,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  };

  const lilac = computeStoryCinemaFilterState({ ...base, overrideMode: 'lilac' });
  const frost = computeStoryCinemaFilterState({ ...base, trackId: 'huntress', overrideMode: 'frost' });
  const velvet = computeStoryCinemaFilterState({ ...base, trackId: 'huntress', overrideMode: 'velvet' });
  const vhs = computeStoryCinemaFilterState({ ...base, overrideMode: 'vhs' });
  const porcelain = computeStoryCinemaFilterState({ ...base, overrideMode: 'porcelain' });
  const neutral = computeStoryCinemaFilterState({ ...base, overrideMode: 'velvet', intensity: 0 });
  const noGlow = computeStoryCinemaFilterState({ ...base, overrideMode: 'lilac', enableGlow: false });
  const noAnalog = computeStoryCinemaFilterState({ ...base, overrideMode: 'vhs', enableAnalog: false });

  assert.equal(lilac.presetTag, 'lilac');
  assert.ok(lilac.anamorphicFlareAlpha > 0.15 && lilac.bokehAlpha > 0.18);
  assert.equal(frost.presetTag, 'frost');
  assert.ok(frost.hueRotateDeg < 0 && frost.godRayAlpha > 0.2);
  assert.equal(velvet.presetTag, 'velvet');
  assert.ok(velvet.gateFrameAlpha > 0.2 && velvet.rgbSplitPx >= 1.6);
  assert.equal(vhs.presetTag, 'vhs');
  assert.ok(vhs.vhsTrackBandAlpha > 0.2 && vhs.scanlineAlpha > 0.1);
  assert.equal(porcelain.presetTag, 'porcelain');
  assert.equal(porcelain.anamorphicFlareAlpha, 0);

  assert.equal(neutral.cssFilter, 'none');
  assert.equal(neutral.halationAlpha, 0);
  assert.equal(neutral.vhsTrackBandAlpha, 0);
  assert.equal(neutral.rgbSplitPx, 0);

  assert.equal(noGlow.halationAlpha, 0);
  assert.equal(noGlow.godRayAlpha, 0);
  assert.equal(noGlow.anamorphicFlareAlpha, 0);
  assert.equal(noGlow.bokehAlpha, 0);

  assert.equal(noAnalog.scanlineAlpha, 0);
  assert.equal(noAnalog.filmScratchAlpha, 0);
  assert.equal(noAnalog.vhsTrackBandAlpha, 0);
  assert.equal(noAnalog.gateFrameAlpha, 0);
  assert.equal(noAnalog.filmGrainAlpha, 0);
});

test('computeStoryCinemaFilterState delivers 5 artisanal 35mm film stocks with SVG LUTs, Pro-Mist, 24fps grain, warmth/fade, and A/B bypass (zero AI slop)', () => {
  const base = {
    trackId: 'carousel' as const,
    songTimeSec: 18,
    act: 1 as const,
    bass: 0.35,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  };

  const stocks = [
    { mode: 'kodak2383' as const, lut: 'film-lut-kodak2383' },
    { mode: 'eterna' as const, lut: 'film-lut-eterna' },
    { mode: 'cinestill' as const, lut: 'film-lut-cinestill' },
    { mode: 'bleach' as const, lut: 'film-lut-bleach' },
    { mode: 'archival' as const, lut: 'film-lut-archival' },
  ];

  for (const s of stocks) {
    const out = computeStoryCinemaFilterState({ ...base, overrideMode: s.mode });
    assert.equal(out.presetTag, s.mode);
    assert.equal(out.svgFilterId, s.lut);
    assert.ok(out.cssFilter.includes(`url(#${s.lut})`), `${s.mode} should bind its SVG feColorMatrix LUT`);
    assert.ok(out.proMistAlpha > 0.15, `${s.mode} should have subtle Pro-Mist / halation`);
    assert.ok(out.filmGrainAlpha > 0.03, `${s.mode} should include organic 24fps 35mm grain`);
    assert.ok(out.splitShadowAlpha > 0.1 && out.splitHighlightAlpha > 0.08, `${s.mode} should split-tone shadows and highlights`);
    assert.equal(out.rgbSplitPx, 0, `${s.mode} must have zero digital RGB split`);
    assert.equal(out.scanlineAlpha, 0, `${s.mode} must have zero CRT scanlines`);
    assert.equal(out.vhsTrackBandAlpha, 0, `${s.mode} must have zero VHS tracking bars`);
  }

  // Sliders: warmth, fade, halation, grain
  const warmHighMist = computeStoryCinemaFilterState({
    ...base,
    overrideMode: 'cinestill',
    halation: 1.1,
    grain: 0.85,
    warmth: 0.8,
    fade: 0.45,
  });
  const coolLowMist = computeStoryCinemaFilterState({
    ...base,
    overrideMode: 'cinestill',
    halation: 0.1,
    grain: 0.1,
    warmth: -0.8,
    fade: 0,
  });
  assert.ok(warmHighMist.proMistAlpha > coolLowMist.proMistAlpha);
  assert.ok(warmHighMist.filmGrainAlpha > coolLowMist.filmGrainAlpha);
  assert.ok(warmHighMist.warmthShift > 0.5 && coolLowMist.warmthShift < -0.5);
  assert.ok(warmHighMist.blackLiftAlpha > coolLowMist.blackLiftAlpha);

  // Hold-to-Compare A/B bypass cleanly strips all grading
  const bypassed = computeStoryCinemaFilterState({
    ...base,
    overrideMode: 'kodak2383',
    halation: 1.0,
    grain: 0.9,
    warmth: 0.6,
    fade: 0.4,
    bypass: true,
  });
  assert.equal(bypassed.cssFilter, 'none');
  assert.equal(bypassed.svgFilterId, null);
  assert.equal(bypassed.proMistAlpha, 0);
  assert.equal(bypassed.filmGrainAlpha, 0);
  assert.equal(bypassed.splitShadowAlpha, 0);
  assert.equal(bypassed.blackLiftAlpha, 0);
});

test('computeStoryCinemaFilterState restores full reactive optical filters on Ep.Custom 3 while keeping Liquid Strings silky', () => {
  const drop1 = computeStoryCinemaFilterState({
    trackId: 'custom3',
    songTimeSec: 21.2,
    act: 2,
    bass: 0.82,
    deadProgress: 0,
    glitchIntensity: 0.72,
    isClimaxCut: true,
  });
  const strings = computeStoryCinemaFilterState({
    trackId: 'custom3',
    songTimeSec: 32.0,
    act: 2,
    bass: 0.35,
    deadProgress: 0,
    glitchIntensity: 0,
    isClimaxCut: false,
  });
  const glitchBreak = computeStoryCinemaFilterState({
    trackId: 'custom3',
    songTimeSec: 58.0,
    act: 3,
    bass: 0.85,
    deadProgress: 0,
    glitchIntensity: 0.88,
    isClimaxCut: true,
  });
  const maxClimax = computeStoryCinemaFilterState({
    trackId: 'custom3',
    songTimeSec: 115.0,
    act: 5,
    bass: 0.92,
    deadProgress: 0,
    glitchIntensity: 0.95,
    isClimaxCut: true,
  });

  assert.equal(drop1.presetTag, 'overdrive');
  assert.ok(drop1.rgbSplitPx >= 3.0 && drop1.scanlineAlpha >= 0.14 && drop1.vhsTrackBandAlpha >= 0.22);
  assert.equal(strings.presetTag, 'eterna');
  assert.equal(strings.rgbSplitPx, 0);
  assert.equal(strings.scanlineAlpha, 0);
  assert.equal(strings.vhsTrackBandAlpha, 0);
  assert.equal(glitchBreak.presetTag, 'glitch');
  assert.ok(glitchBreak.rgbSplitPx >= 4.0 && glitchBreak.vhsTrackBandAlpha >= 0.30);
  assert.equal(maxClimax.presetTag, 'glitch');
  assert.ok(maxClimax.rgbSplitPx >= 4.2 && maxClimax.scanlineAlpha >= 0.20 && maxClimax.vhsTrackBandAlpha >= 0.32);
});




