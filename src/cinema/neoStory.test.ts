import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNeoDeadCollapse,
  computeNeoStageState,
  createInitialPixelCompanion,
  CUSTOM_ACTS,
  CUSTOM_DURATION_SEC,
  CUSTOM_RAW_CUES,
  CUSTOM2_ACTS,
  CUSTOM2_DURATION_SEC,
  CUSTOM2_RAW_CUES,
  FINALE_ACTS,
  FINALE_DURATION_SEC,
  FINALE_RAW_CUES,
  NEO_ARCHIVE_SCENES,
  NEO_ARCHIVE_STANDEES,
  NEO_ARCHIVE_STICKERS,
  NEO_CANON_CHARACTERS,
  NEO_CANON_RELATIONS,
  NEO_COLLAB_ENTRIES,
  NEO_COSMIC_LAYERS_TIMELINE,
  NEO_LORE_CHAPTERS,
  NEO_MEMORY_PLATES,
  NEO_SHARD_GLITCH_URLS,
  resolveSubliminalCard,
  resolveVnExpression,
  stepPixelCompanion,
} from './neoStory';
import {
  CUSTOM_VI_TRANSLATIONS,
  CUSTOM2_VI_TRANSLATIONS,
  getCodaSubtitleText,
  getSubtitleTranslation,
} from './subtitleTranslations';

test('computeNeoStageState escalates Act I->IV, keeps Act V shatter in crashout, and warms only after 212s crash debris settles', () => {
  const act1 = computeNeoStageState({ act: 1, timeSec: 10, songTimeSec: 10, bass: 0.2, deadProgress: 0, windUpFactor: 1 });
  const act3 = computeNeoStageState({ act: 3, timeSec: 90, songTimeSec: 90, bass: 0.5, deadProgress: 0, windUpFactor: 1 });
  const act4 = computeNeoStageState({ act: 4, timeSec: 130, songTimeSec: 130, bass: 0.85, deadProgress: 0, windUpFactor: 1 });
  const act5Farewell = computeNeoStageState({ act: 5, timeSec: 162, songTimeSec: 162, bass: 0.15, deadProgress: 0, windUpFactor: 1 });
  const act5Horror = computeNeoStageState({ act: 5, timeSec: 190, songTimeSec: 190, bass: 0.6, deadProgress: 0.5, windUpFactor: 1 });
  const act5CrashDebris = computeNeoStageState({ act: 5, timeSec: 210, songTimeSec: 210, bass: 0.4, deadProgress: 0.35, windUpFactor: 1 });
  const act5Epilogue = computeNeoStageState({ act: 5, timeSec: 12, songTimeSec: 218, bass: 0.08, deadProgress: 0, windUpFactor: 1 });

  assert.equal(act1.memoryTier, 'warm');
  assert.equal(act3.memoryTier, 'vertigo');
  assert.equal(act4.memoryTier, 'crashout');
  assert.equal(act5Farewell.memoryTier, 'epilogue');
  assert.equal(act5Horror.memoryTier, 'crashout', 'Broken-loop shatter must keep crashout memory plates');
  assert.equal(act5CrashDebris.memoryTier, 'crashout', 'Crash impacts (208.15..211.95s) must stay tense before calm hum');
  assert.equal(act5Epilogue.memoryTier, 'epilogue');

  assert.ok(act4.astrolabeSpeedRad > act3.astrolabeSpeedRad);
  assert.ok(act3.astrolabeSpeedRad > act1.astrolabeSpeedRad);
  assert.ok(act4.supernovaIntensity > 0.85);
  assert.equal(act5Horror.okaanWarmthBlend, 0, 'Broken-loop horror climax must NOT turn warm amber');
  assert.equal(act5CrashDebris.okaanWarmthBlend, 0, 'Crash debris impacts (210s) must NOT turn warm amber prematurely');
  assert.ok(act5Epilogue.okaanWarmthBlend > 0.8, 'Post-crash ambient hum (>=212s) warms toward ELOXSPHERE dawn');
});

test('computeNeoDeadCollapse stays intact at rest and collapses astrolabe, plates, and floor during dead shatter', () => {
  const intact = computeNeoDeadCollapse(0, 12);
  assert.equal(intact.collapse, 0);
  assert.equal(intact.innerRingDropY, 0);
  assert.equal(intact.plateBurstRadius, 0);

  const mid = computeNeoDeadCollapse(0.55, 180);
  const late = computeNeoDeadCollapse(0.95, 200);
  assert.ok(mid.collapse > 0.3 && late.collapse > mid.collapse);
  assert.ok(mid.innerRingDropY < -0.4 && late.outerRingDropY < mid.outerRingDropY);
  assert.ok(mid.plateBurstRadius > 0.8 && mid.plateTumbleRad > 0.4);
  assert.ok(late.floorDropY < -1.5 && late.frameSplitGap > 0.15);
});

test('resolveSubliminalCard flashes HUMAN #1 Souta at Act IV trauma & 172.2s Calamity drop, HUMAN #2 Lucia at vmsg farewell, with no stuck 10s overlap', () => {
  const quiet = resolveSubliminalCard({ lyricTime: 40, act: 2, deadProgress: 0, gateOpen: false });
  assert.equal(quiet.active, false);
  assert.equal(quiet.cardId, 'none');

  const gated = resolveSubliminalCard({ lyricTime: 129.6, act: 4, deadProgress: 0, gateOpen: true });
  assert.equal(gated.active, false);

  const sinnerAct4 = resolveSubliminalCard({ lyricTime: 129.6, act: 4, deadProgress: 0, gateOpen: false });
  assert.equal(sinnerAct4.active, true);
  assert.equal(sinnerAct4.cardId, 'sinner');
  assert.match(sinnerAct4.title, /SOUTA ASAHINA/);
  assert.ok(sinnerAct4.opacity > 0.4);

  const saviorFarewell = resolveSubliminalCard({ lyricTime: 157.8, act: 5, deadProgress: 0, gateOpen: false });
  assert.equal(saviorFarewell.active, true);
  assert.equal(saviorFarewell.cardId, 'savior');
  assert.match(saviorFarewell.title, /LUCIA ASAHINA/);
  assert.ok(saviorFarewell.opacity > 0.4);

  const silenceGap = resolveSubliminalCard({ lyricTime: 169.5, act: 5, deadProgress: 0, gateOpen: false });
  assert.equal(silenceGap.active, false, '4-second pre-drop silence stays clean and suspenseful');

  const calamityDrop = resolveSubliminalCard({ lyricTime: 173.4, act: 5, deadProgress: 0.04, gateOpen: false });
  assert.equal(calamityDrop.active, true);
  assert.equal(calamityDrop.cardId, 'sinner');
  assert.match(calamityDrop.title, /SOUTA ASAHINA/);

  const midShatter = resolveSubliminalCard({ lyricTime: 178.0, act: 5, deadProgress: 0.16, gateOpen: false });
  assert.equal(midShatter.active, false, 'Subliminal card must NOT stay stuck on screen mid-shatter');
});

test('resolveVnExpression aligns Shiro, Lucia lullaby/vmsg farewell, shatter/crash Shiro, and >=212s ELOXSPHERE Okaan', () => {
  const e1 = resolveVnExpression({ act: 1, lyricTime: 5, deadProgress: 0 });
  const e2Mother = resolveVnExpression({ act: 2, lyricTime: 28.5, deadProgress: 0 });
  const e2Shiro = resolveVnExpression({ act: 2, lyricTime: 45, deadProgress: 0 });
  const e4 = resolveVnExpression({ act: 4, lyricTime: 126, deadProgress: 0 });
  const e5Lucia = resolveVnExpression({ act: 5, lyricTime: 162, deadProgress: 0 });
  const e5BrokenLoop = resolveVnExpression({ act: 5, lyricTime: 192, deadProgress: 0.55 });
  const e5CrashDebris = resolveVnExpression({ act: 5, lyricTime: 210.5, deadProgress: 0.4 });
  const e5PostCrashOkaan = resolveVnExpression({ act: 5, lyricTime: 213.5, deadProgress: 0 });

  assert.equal(e1.character, 'Shiro');
  assert.equal(e2Mother.character, 'Lucia');
  assert.equal(e2Shiro.character, 'Shiro');
  assert.equal(e4.character, 'Shiro');
  assert.equal(e4.accentTone, 'crimson');
  assert.equal(e5Lucia.character, 'Lucia');
  assert.equal(e5BrokenLoop.character, 'Shiro', 'Shiro stays trapped during the broken-loop horror shatter');
  assert.equal(e5CrashDebris.character, 'Shiro', 'Shiro remains during 208.15..211.95s crash debris impacts');
  assert.equal(e5PostCrashOkaan.character, '???', 'Closing story narration coda uses ??? once the ELOXSPHERE epilogue starts at 212s');
  assert.equal(e5PostCrashOkaan.imageUrl, '', 'Closing story narration coda has no avatar');
  assert.equal(e5PostCrashOkaan.accentTone, 'amber');
});

test('stepPixelCompanion stays on ONE consistent character across idle, walk, read, and click-poke', () => {
  const ALLOWED_SINGLE_CHAR = /^\.?\/media\/neo\/mini\/(bunny_idle|walking[1-4]|look[LR]|read)\.png$/;
  let companion = createInitialPixelCompanion();
  assert.match(companion.spriteUrl, ALLOWED_SINGLE_CHAR);
  const startX = companion.xPct;

  companion = stepPixelCompanion(companion, 0.1, { playing: true, act: 2, drawerOpen: false });
  assert.ok(companion.xPct > startX);
  assert.match(companion.spriteUrl, /walking[1-4]\.png$/);

  const reading = stepPixelCompanion(companion, 0.05, { playing: true, act: 2, drawerOpen: true });
  assert.match(reading.spriteUrl, /read\.png$/);

  const clicked = stepPixelCompanion(companion, 0.05, { playing: true, act: 4, drawerOpen: false, clicked: true });
  assert.match(clicked.spriteUrl, ALLOWED_SINGLE_CHAR, 'Click reaction must never morph into another character');
  assert.ok(clicked.ouchTimer > 0.5);

  const bedroomWhisper = stepPixelCompanion(createInitialPixelCompanion(), 0.1, {
    playing: true,
    act: 1,
    drawerOpen: false,
    beatId: 'ch0_bedroom',
    trackId: 'carousel',
    bass: 0.25,
  });
  assert.ok(bedroomWhisper.moodText.length > 0);

  const huntressWhisper = stepPixelCompanion(createInitialPixelCompanion(), 0.1, {
    playing: true,
    act: 4,
    drawerOpen: false,
    beatId: 'ep1_ember_stars',
    trackId: 'huntress',
    bass: 0.65,
  });
  assert.notEqual(huntressWhisper.moodText, bedroomWhisper.moodText);
});

test('NEO_MEMORY_PLATES and canonical NEODITRONIX archive metadata have unique real assets and zero stale names', () => {
  assert.equal(NEO_MEMORY_PLATES.length, 8);
  assert.equal(NEO_ARCHIVE_STANDEES.length, 8);
  assert.equal(NEO_ARCHIVE_SCENES.length, 16);
  assert.equal(NEO_ARCHIVE_STICKERS.length, 6);
  assert.equal(NEO_LORE_CHAPTERS.length, 7);
  assert.equal(NEO_SHARD_GLITCH_URLS.length, 8);

  const warmUrls = new Set(NEO_MEMORY_PLATES.map((p) => p.warmUrl));
  const vertigoUrls = new Set(NEO_MEMORY_PLATES.map((p) => p.vertigoUrl));
  const crashoutUrls = new Set(NEO_MEMORY_PLATES.map((p) => p.crashoutUrl));
  const epilogueUrls = new Set(NEO_MEMORY_PLATES.map((p) => p.epilogueUrl));
  const sceneUrls = new Set(NEO_ARCHIVE_SCENES.map((s) => s.imageUrl));

  assert.equal(warmUrls.size, 8, 'All 8 warm memory plates must be unique');
  assert.equal(vertigoUrls.size, 8, 'All 8 vertigo memory plates must be unique');
  assert.equal(crashoutUrls.size, 8, 'All 8 crashout memory plates must be unique');
  assert.equal(epilogueUrls.size, 8, 'All 8 epilogue memory plates must be unique');
  assert.equal(sceneUrls.size, 16, 'All 16 curated archive scenes must be unique');

  for (const lore of NEO_LORE_CHAPTERS) {
    assert.ok(lore.tagVi.trim().length > 0, `Lore ${lore.id} must have Vietnamese tag`);
    assert.ok(lore.titleVi.trim().length > 0, `Lore ${lore.id} must have Vietnamese title`);
    assert.ok(lore.summaryVi.trim().length > 0, `Lore ${lore.id} must have Vietnamese summary`);
  }

  const allUrls = [
    ...warmUrls,
    ...vertigoUrls,
    ...crashoutUrls,
    ...epilogueUrls,
    ...NEO_SHARD_GLITCH_URLS,
    ...NEO_ARCHIVE_STANDEES.map((s) => s.imageUrl),
    ...NEO_ARCHIVE_SCENES.map((s) => s.imageUrl),
    ...NEO_ARCHIVE_STICKERS.map((s) => s.imageUrl),
    ...NEO_LORE_CHAPTERS.map((l) => l.imageUrl),
  ];

  for (const url of allUrls) {
    assert.doesNotMatch(url, /cg-crashout6\.webp/, 'Deleted shirocrashout6 asset must not be referenced');
    const diskPath = path.join(process.cwd(), 'public', url.replace(/^\.?\//, ''));
    assert.ok(fs.existsSync(diskPath), `Asset must exist on disk: ${url}`);
  }

  const allText = [
    ...NEO_ARCHIVE_STANDEES.map((s) => `${s.name} ${s.role} ${s.caption}`),
    ...NEO_ARCHIVE_SCENES.map((s) => `${s.chapter} ${s.title} ${s.caption}`),
    ...NEO_LORE_CHAPTERS.map(
      (l) =>
        `${l.tag} ${l.tagVi} ${l.title} ${l.titleVi} ${l.summary} ${l.summaryVi} ${(l.points ?? []).join(' ')} ${(l.pointsVi ?? []).join(' ')} ${l.quote ?? ''} ${l.quoteVi ?? ''}`,
    ),
  ].join(' ');
  assert.doesNotMatch(allText, /Xiria|The Central|Eri & Okaan/i, 'Stale non-canon lore terms must not remain');
  assert.match(allText, /Lucia Asahina/);
  assert.match(allText, /Lucia Kisaragi/);
  assert.match(allText, /The Twelfth Angel/);
  assert.match(allText, /Hakiria Alley/);
  assert.match(allText, /Mother Earth/);
  assert.match(allText, /Down the Rabbit Hole/i);
  assert.match(allText, /Keiai/);
  assert.match(allText, /Koroha/);
  assert.match(allText, /Constellation/);
  assert.match(allText, /Okaan/);
  assert.match(allText, /Rei/);

  const liliumScene = NEO_ARCHIVE_SCENES.find((s) => s.id === 'scene-ep0-lilium');
  assert.ok(liliumScene, 'Lilium scene must exist');
  assert.match(`${liliumScene.title} ${liliumScene.caption}`, /Lucia Asahina/);
  assert.doesNotMatch(
    `${liliumScene.title} ${liliumScene.caption}`,
    /Lucia Kisaragi/,
    'Shiro’s mother is Lucia Asahina, not Lucia Kisaragi',
  );
});

test('Episode 1 Finale (Huntress) has 5 waveform-locked acts, 42 monotonic LRC cues, and real audio/Rei portrait assets', () => {
  assert.equal(FINALE_ACTS.length, 5);
  assert.equal(FINALE_RAW_CUES.length, 42);
  assert.ok(FINALE_DURATION_SEC > 288 && FINALE_DURATION_SEC < 290);

  for (let i = 1; i < FINALE_ACTS.length; i++) {
    assert.ok(FINALE_ACTS[i].time > FINALE_ACTS[i - 1].time, 'Finale act markers must strictly increase');
  }
  for (let i = 1; i < FINALE_RAW_CUES.length; i++) {
    assert.ok(FINALE_RAW_CUES[i].t > FINALE_RAW_CUES[i - 1].t, 'Finale lyric timestamps must strictly increase');
  }

  const wolfCue = FINALE_RAW_CUES.find((c) => c.wolfHowl);
  assert.ok(wolfCue, 'Wolf howls climax cue must exist');
  assert.equal(wolfCue.t, 229.04);
  assert.equal(wolfCue.en, '(Wolf howls)');

  const huntressAudio = path.join(process.cwd(), 'public', 'media', 'huntress.m4a');
  const reiNightPortrait = path.join(process.cwd(), 'public', 'media', 'neo', 'expr-ep1-rei-night.webp');
  const reiSnowPortrait = path.join(process.cwd(), 'public', 'media', 'neo', 'expr-ep1-rei-snow.webp');
  const reiPortrait = path.join(process.cwd(), 'public', 'media', 'neo', 'expr-ep1-rei.webp');
  assert.ok(fs.existsSync(huntressAudio), 'public/media/huntress.m4a must exist');
  assert.ok(fs.existsSync(reiNightPortrait), 'public/media/neo/expr-ep1-rei-night.webp must exist');
  assert.ok(fs.existsSync(reiSnowPortrait), 'public/media/neo/expr-ep1-rei-snow.webp must exist');
  assert.ok(fs.existsSync(reiPortrait), 'public/media/neo/expr-ep1-rei.webp must exist');
});

test('Episode 1 Finale (Huntress) Observatory state, subliminal suppression, and full Rei vocal VN arc', () => {
  const act1 = computeNeoStageState({ act: 1, trackId: 'huntress', timeSec: 40, songTimeSec: 40, bass: 0.25, deadProgress: 0, windUpFactor: 1 });
  const act2 = computeNeoStageState({ act: 2, trackId: 'huntress', timeSec: 95, songTimeSec: 95, bass: 0.72, deadProgress: 0, windUpFactor: 1 });
  const act3 = computeNeoStageState({ act: 3, trackId: 'huntress', timeSec: 158, songTimeSec: 158, bass: 0.3, deadProgress: 0, windUpFactor: 1 });
  const act4 = computeNeoStageState({ act: 4, trackId: 'huntress', timeSec: 195, songTimeSec: 195, bass: 0.35, deadProgress: 0, windUpFactor: 1 });
  const act5Climax = computeNeoStageState({ act: 5, trackId: 'huntress', timeSec: 235, songTimeSec: 235, bass: 0.85, deadProgress: 0, windUpFactor: 1 });
  const act5Outro = computeNeoStageState({ act: 5, trackId: 'huntress', timeSec: 286, songTimeSec: 286, bass: 0.1, deadProgress: 0, windUpFactor: 1 });

  assert.equal(act1.memoryTier, 'warm');
  assert.equal(act2.memoryTier, 'vertigo');
  assert.equal(act3.memoryTier, 'epilogue');
  assert.equal(act4.memoryTier, 'epilogue');
  assert.ok(act4.okaanWarmthBlend >= 0.8, 'Ember bridge should radiate warm starlight');
  assert.ok(act5Climax.supernovaIntensity > act5Outro.supernovaIntensity, 'Final shoegaze supernova eases into starlight outro');

  // Subliminal Chapter 0 horror cards stay completely suppressed during Episode 1 Finale
  const sub = resolveSubliminalCard({ lyricTime: 129.6, act: 3, deadProgress: 0, gateOpen: false, trackId: 'huntress' });
  assert.equal(sub.active, false);

  // Episode 1 Finale is sung entirely by Rei across all 5 acts
  const vnNocturne = resolveVnExpression({ act: 1, lyricTime: 40, deadProgress: 0, trackId: 'huntress' });
  const vnNightmares = resolveVnExpression({ act: 2, lyricTime: 96, deadProgress: 0, trackId: 'huntress' });
  const vnSoftSnow = resolveVnExpression({ act: 3, lyricTime: 157, deadProgress: 0, trackId: 'huntress' });
  const vnEmber = resolveVnExpression({ act: 4, lyricTime: 191, deadProgress: 0, trackId: 'huntress' });
  const vnWolfRei = resolveVnExpression({ act: 5, lyricTime: 229.5, deadProgress: 0, trackId: 'huntress' });
  const vnStarOutroRei = resolveVnExpression({ act: 5, lyricTime: 270, deadProgress: 0, trackId: 'huntress' });

  for (const vn of [vnNocturne, vnNightmares, vnSoftSnow, vnEmber, vnWolfRei]) {
    assert.equal(vn.character, 'Rei', 'Episode 1 Finale vocals must be attributed to Rei across sung acts');
  }
  assert.equal(vnStarOutroRei.character, '???', 'Episode 1 closing story narration coda uses ???');
  assert.equal(vnStarOutroRei.imageUrl, '', 'Episode 1 closing story narration coda has no avatar');
  assert.equal(vnNocturne.imageUrl, './media/neo/expr-ep1-rei-night.webp');
  assert.equal(vnNightmares.imageUrl, './media/neo/expr-ep1-rei-night.webp');
  assert.equal(vnSoftSnow.imageUrl, './media/neo/expr-ep1-rei-snow.webp');
  assert.equal(vnEmber.imageUrl, './media/neo/expr-ep1-rei.webp');
  assert.equal(vnWolfRei.imageUrl, './media/neo/expr-ep1-rei.webp');
  assert.equal(vnStarOutroRei.accentTone, 'amber');
});

test('Ep.Custom (MORE THAN JUST HYPERTRANCE) has 5 acts, 19 monotonic cues, matched VI subtitles, real audio asset, and hypertrance stage states', () => {
  assert.equal(CUSTOM_ACTS.length, 5);
  assert.equal(CUSTOM_RAW_CUES.length, 19);
  assert.equal(CUSTOM_VI_TRANSLATIONS.length, CUSTOM_RAW_CUES.length);
  assert.equal(CUSTOM_DURATION_SEC, 306);

  for (let i = 1; i < CUSTOM_ACTS.length; i++) {
    assert.ok(CUSTOM_ACTS[i].time > CUSTOM_ACTS[i - 1].time, 'Custom act markers must strictly increase');
  }
  for (let i = 1; i < CUSTOM_RAW_CUES.length; i++) {
    assert.ok(CUSTOM_RAW_CUES[i].t > CUSTOM_RAW_CUES[i - 1].t, 'Custom lyric timestamps must strictly increase');
  }

  const switchCue = CUSTOM_RAW_CUES.find((c) => c.en === 'Switch!');
  assert.ok(switchCue, 'Switch! drop cue must exist');
  assert.equal(switchCue.t, 46.2);

  const bridgeCue = CUSTOM_RAW_CUES.find((c) => c.en.includes('cradle of time'));
  assert.ok(bridgeCue, 'Bridge cradle of time cue must exist');

  // Verify bilingual subtitles and coda
  assert.match(getSubtitleTranslation('custom', 4, 'Switch!', 'vi'), /SWITCH/i);
  assert.equal(getSubtitleTranslation('custom', 4, 'Switch!', 'en'), 'Switch!');
  assert.match(getCodaSubtitleText('custom', 'vi'), /thời gian/i);
  assert.match(getCodaSubtitleText('custom', 'en'), /hypertrance/i);

  // Verify real 4.8 MB audio asset exists on disk
  const customAudio = path.join(process.cwd(), 'public', 'media', 'MORETHANJUSTHYPERTRANCE.m4a');
  assert.ok(fs.existsSync(customAudio), 'public/media/MORETHANJUSTHYPERTRANCE.m4a must exist');
  assert.ok(fs.statSync(customAudio).size > 1_000_000, 'MORETHANJUSTHYPERTRANCE.m4a must be the real audio file (>1 MB)');

  // Verify Observatory state & subliminal suppression & VN portraits
  const introState = computeNeoStageState({ act: 1, trackId: 'custom', timeSec: 10, songTimeSec: 10, bass: 0.4, deadProgress: 0, windUpFactor: 1 });
  const bridgeState = computeNeoStageState({ act: 4, trackId: 'custom', timeSec: 154, songTimeSec: 154, bass: 0.25, deadProgress: 0, windUpFactor: 1 });
  const acidState = computeNeoStageState({ act: 4, trackId: 'custom', timeSec: 165, songTimeSec: 165, bass: 0.72, deadProgress: 0, windUpFactor: 1 });
  const extratoneState = computeNeoStageState({ act: 5, trackId: 'custom', timeSec: 210, songTimeSec: 210, bass: 0.9, deadProgress: 0, windUpFactor: 1 });
  assert.equal(bridgeState.plateGlitchJitter, 0, 'Cradle of Time stillness (152–155.8s) must have zero glitch jitter');
  assert.ok(acidState.plateGlitchJitter > 0.15, '303 Acid Acceleration (155.8–174.6s) must actively build optical energy');
  assert.ok(extratoneState.astrolabeSpeedRad > introState.astrolabeSpeedRad);
  assert.ok(extratoneState.plateGlitchJitter > 0.5);

  const sub = resolveSubliminalCard({ lyricTime: 129.6, act: 4, deadProgress: 0, gateOpen: false, trackId: 'custom' });
  assert.equal(sub.active, false, 'Chapter 0 horror cards must not leak into Ep.Custom');

  const cinAllowedPortraits = new Set(['./media/2.webp', './media/neo/standee-cinnamley.webp']);
  for (const sample of [
    { act: 1 as const, lyricTime: 10 },
    { act: 2 as const, lyricTime: 60 },
    { act: 3 as const, lyricTime: 110 },
    { act: 4 as const, lyricTime: 160 },
    { act: 4 as const, lyricTime: 185 },
    { act: 5 as const, lyricTime: 215 },
    { act: 5 as const, lyricTime: 250 },
    { act: 5 as const, lyricTime: 295 },
  ]) {
    const vn = resolveVnExpression({ ...sample, deadProgress: 0, trackId: 'custom' });
    if (sample.lyricTime >= 285) {
      assert.equal(vn.character, '???');
      assert.equal(vn.imageUrl, '', 'Ep.Custom closing story narration coda has no avatar');
    } else {
      assert.equal(vn.character, 'Cinnamley');
      assert.ok(
        cinAllowedPortraits.has(vn.imageUrl),
        `Cinnamley at t=${sample.lyricTime}s must use Cinnamley avatar, got ${vn.imageUrl}`,
      );
      const assetPath = path.join(process.cwd(), 'public', vn.imageUrl.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(assetPath), `Cinnamley portrait ${vn.imageUrl} must exist on disk`);
    }
  }

  const vnBridge = resolveVnExpression({ act: 4, lyricTime: 160, deadProgress: 0, trackId: 'custom' });
  const vnExtratone = resolveVnExpression({ act: 5, lyricTime: 215, deadProgress: 0, trackId: 'custom' });
  assert.equal(vnBridge.character, 'Cinnamley');
  assert.equal(vnBridge.accentTone, 'cool');
  assert.equal(vnExtratone.accentTone, 'crimson');

  const customWhisper = stepPixelCompanion(createInitialPixelCompanion(), 0.1, {
    playing: true,
    act: 5,
    drawerOpen: false,
    beatId: 'custom-extratone-cataclysm',
    trackId: 'custom',
    bass: 0.85,
  });
  assert.match(customWhisper.moodText, /singularity|600 bpm/i);
});

test('Ep.Custom 2 (Ethereal Winter) has 5 acts, 34 exact user lyric cues, 34 VI translations, real MP3 asset, and smooth orbital stage states', () => {
  assert.equal(CUSTOM2_ACTS.length, 5);
  assert.equal(CUSTOM2_RAW_CUES.length, 34);
  assert.equal(CUSTOM2_VI_TRANSLATIONS.length, CUSTOM2_RAW_CUES.length);
  assert.equal(CUSTOM2_DURATION_SEC, 193);

  for (let i = 1; i < CUSTOM2_ACTS.length; i++) {
    assert.ok(CUSTOM2_ACTS[i].time > CUSTOM2_ACTS[i - 1].time, 'Ep.Custom 2 act markers must strictly increase');
  }
  assert.deepEqual(
    CUSTOM2_ACTS.map((a) => a.time),
    [0, 27.46, 52.26, 73.72, 96.08],
    'Ep.Custom 2 acts must align to exact user LRC boundaries',
  );
  for (let i = 1; i < CUSTOM2_RAW_CUES.length; i++) {
    assert.ok(CUSTOM2_RAW_CUES[i].t > CUSTOM2_RAW_CUES[i - 1].t, 'Ep.Custom 2 lyric timestamps must strictly increase');
    const prevEnd = CUSTOM2_RAW_CUES[i - 1].end;
    assert.ok(
      prevEnd !== undefined && prevEnd <= CUSTOM2_RAW_CUES[i].t,
      `Cue ${i - 1} end (${prevEnd}) must not overlap cue ${i} start (${CUSTOM2_RAW_CUES[i].t})`,
    );
  }

  // Spot-check exact user-provided LRC timestamps & lyrics across all 4 stanzas
  assert.equal(CUSTOM2_RAW_CUES[0].t, 27.46);
  assert.equal(CUSTOM2_RAW_CUES[0].en, 'If I had died, would you still keep me inside?');
  assert.equal(CUSTOM2_RAW_CUES[4].t, 37.91);
  assert.equal(CUSTOM2_RAW_CUES[5].t, 38.30);
  assert.equal(CUSTOM2_RAW_CUES[9].t, 52.26);
  assert.equal(CUSTOM2_RAW_CUES[13].t, 68.12);
  assert.equal(CUSTOM2_RAW_CUES[13].en, 'As I watched the STELLAR SKY,');
  assert.equal(CUSTOM2_RAW_CUES[15].t, 73.72);
  assert.equal(CUSTOM2_RAW_CUES[23].t, 91.84);
  assert.equal(CUSTOM2_RAW_CUES[23].en, 'Slowly drift away...');
  assert.equal(CUSTOM2_RAW_CUES[25].t, 96.08);
  assert.equal(CUSTOM2_RAW_CUES[29].t, 106.78);
  assert.equal(CUSTOM2_RAW_CUES[30].t, 107.19);
  assert.equal(CUSTOM2_RAW_CUES[33].t, 114.96);
  assert.equal(
    CUSTOM2_RAW_CUES[CUSTOM2_RAW_CUES.length - 1].en,
    'that I had finally tried to become one again with you this way?',
  );

  // Verify bilingual subtitles and winter coda
  assert.ok(getSubtitleTranslation('custom2', 0, CUSTOM2_RAW_CUES[0].en, 'vi').length > 10);
  assert.equal(getSubtitleTranslation('custom2', 0, CUSTOM2_RAW_CUES[0].en, 'en'), CUSTOM2_RAW_CUES[0].en);
  assert.ok(getCodaSubtitleText('custom2', 'vi').length > 10);
  assert.ok(getCodaSubtitleText('custom2', 'en').length > 10);

  // Verify real 3.0 MB audio file exists in public/media/
  const custom2Audio = path.join(process.cwd(), 'public', 'media', 'Ethereal_Winter.mp3');
  assert.ok(fs.existsSync(custom2Audio), 'public/media/Ethereal_Winter.mp3 must exist');
  assert.ok(fs.statSync(custom2Audio).size > 1_000_000, 'Ethereal_Winter.mp3 must be the real audio file (>1 MB)');

  // Verify stage state, zero Ch.0 subliminal bleed, VN portraits, and companion whisper
  const blast1 = computeNeoStageState({ act: 2, trackId: 'custom2', timeSec: 29, songTimeSec: 29, bass: 0.78, deadProgress: 0, windUpFactor: 1 });
  const stellar = computeNeoStageState({ act: 3, trackId: 'custom2', timeSec: 60, songTimeSec: 60, bass: 0.2, deadProgress: 0, windUpFactor: 1 });
  const coda = computeNeoStageState({ act: 5, trackId: 'custom2', timeSec: 176, songTimeSec: 176, bass: 0.12, deadProgress: 0, windUpFactor: 1 });
  assert.equal(blast1.plateGlitchJitter, 0, 'Ep.Custom 2 must stay silky smooth with zero glitch jitter');
  assert.equal(stellar.plateGlitchJitter, 0);
  assert.ok(blast1.supernovaIntensity > stellar.supernovaIntensity);
  assert.ok(coda.okaanWarmthBlend >= 0.5);

  const sub = resolveSubliminalCard({ lyricTime: 129.6, act: 5, deadProgress: 0, gateOpen: false, trackId: 'custom2' });
  assert.equal(sub.active, false, 'Chapter 0 horror cards must not leak into Ep.Custom 2');

  const vnBlast = resolveVnExpression({ act: 2, lyricTime: 30, deadProgress: 0, trackId: 'custom2' });
  const vnStellar = resolveVnExpression({ act: 3, lyricTime: 60, deadProgress: 0, trackId: 'custom2' });
  const vnOutro = resolveVnExpression({ act: 5, lyricTime: 170, deadProgress: 0, trackId: 'custom2' });
  assert.ok(vnBlast.character.length > 0 && vnStellar.character.length > 0);
  assert.equal(vnStellar.accentTone, 'cool');
  for (const vn of [vnBlast, vnStellar]) {
    assert.equal(vn.character, 'Shiro');
    assert.ok(!vn.imageUrl.includes('rei'), `Shiro portrait must not reference Rei asset, got ${vn.imageUrl}`);
  }
  assert.equal(vnOutro.character, '???', 'Ep.Custom 2 closing story narration coda uses ???');
  assert.equal(vnOutro.imageUrl, '', 'Ep.Custom 2 closing story narration coda has no avatar');

  const orbitalWhisper = stepPixelCompanion(createInitialPixelCompanion(), 0.1, {
    playing: true,
    act: 2,
    drawerOpen: false,
    beatId: 'custom2-horizon-blast',
    trackId: 'custom2',
    bass: 0.7,
  });
  assert.ok(orbitalWhisper.moodText.length > 0);
});

test('Canon Relation Map, Multi-Layer Cosmic Timeline, and Cast standees strictly separate Canon from Collab', () => {
  const canonIds = new Set(NEO_CANON_CHARACTERS.map((node) => node.id));
  assert.equal(NEO_CANON_CHARACTERS.length, 7);
  for (const required of ['shiro', 'souta', 'lucia-asahina', 'rei', 'okaan', 'lucia-kisaragi', 'keiai-koroha']) {
    assert.ok(canonIds.has(required), `Missing official canon node: ${required}`);
  }

  const canonBlob = [
    ...NEO_CANON_CHARACTERS.map(
      (n) => `${n.name} ${n.alias} ${n.role} ${n.roleVi} ${n.summary} ${n.summaryVi}`,
    ),
    ...NEO_CANON_RELATIONS.map((r) => `${r.label} ${r.labelVi} ${r.detail} ${r.detailVi}`),
    ...NEO_COSMIC_LAYERS_TIMELINE.map(
      (l) => `${l.title} ${l.titleVi} ${l.summary} ${l.summaryVi} ${l.keyNodes.join(' ')}`,
    ),
  ].join(' ');
  assert.doesNotMatch(
    canonBlob,
    /Cinnamley|\bLia\b|Haryn|Sophia|Ep\.Custom|Intro to Ruin|Binary Data|Ethereal Winter|HYPERTRANCE/i,
    'Collab / non-canon names and custom episodes must never leak into official canon map or timeline',
  );

  for (const rel of NEO_CANON_RELATIONS) {
    assert.ok(canonIds.has(rel.from), `Relation ${rel.id} has unknown source node ${rel.from}`);
    assert.ok(canonIds.has(rel.to), `Relation ${rel.id} has unknown target node ${rel.to}`);
  }

  const collabStandeeIds = NEO_ARCHIVE_STANDEES.filter((s) => s.classification === 'collab').map(
    (s) => s.id,
  );
  const canonStandeeIds = NEO_ARCHIVE_STANDEES.filter((s) => s.classification === 'canon').map(
    (s) => s.id,
  );
  assert.deepEqual(collabStandeeIds.sort(), ['cinnamley', 'harynsophia', 'liaokaan']);
  assert.equal(canonStandeeIds.length, 5);

  assert.equal(NEO_COSMIC_LAYERS_TIMELINE.length, 4);
  assert.ok(NEO_COLLAB_ENTRIES.length >= 5);
  for (const entry of NEO_COLLAB_ENTRIES) {
    assert.ok(entry.note.trim().length > 0 && entry.noteVi.trim().length > 0);
  }
});




