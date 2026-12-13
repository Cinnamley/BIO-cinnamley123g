import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BINARY_DATA_ACTS,
  BINARY_DATA_BPM,
  BINARY_DATA_DRUM_SPAM_WINDOWS,
  BINARY_DATA_DURATION_SEC,
  BINARY_DATA_PIANO_ONSETS,
  BINARY_DATA_PIANO_PITCHES,
  BINARY_DATA_PIANO_STRENGTHS,
  BINARY_DATA_SECTION_DROPS,
  BINARY_DATA_STUTTER_GAPS,
  PIANO_FLASHBACK_MEMORIES,
  getBinaryDataArchiveFrames,
  resolveBinaryDataDrumSpam,
  resolveBinaryDataSectionImpact,
  resolveBinaryDataStutterGateDim,
  resolveCustom3VisualTelemetry,
  resolvePianoFlashbackFrame,
  resolvePianoFlashbackPhase,
  resolvePitchRegister,
} from './pianoFlashbackReel';

test('Ep.Custom 3 (Binary Data) has exact 210 BPM grid, 448 aligned onset/energy cues, 5 acts, real MP3, and 45 valid memory stills on disk', () => {
  assert.equal(BINARY_DATA_BPM, 210);
  assert.equal(BINARY_DATA_ACTS.length, 5);
  assert.equal(BINARY_DATA_ACTS[1].time, 18.29);
  assert.equal(BINARY_DATA_ACTS[2].time, 54.86);
  assert.equal(BINARY_DATA_ACTS[3].time, 73.14);
  assert.equal(BINARY_DATA_ACTS[4].time, 91.43);
  assert.ok(BINARY_DATA_DURATION_SEC > 128 && BINARY_DATA_DURATION_SEC < 131);
  assert.equal(BINARY_DATA_PIANO_ONSETS.length, 448);
  assert.equal(BINARY_DATA_PIANO_PITCHES.length, BINARY_DATA_PIANO_ONSETS.length);
  assert.equal(BINARY_DATA_PIANO_STRENGTHS.length, BINARY_DATA_PIANO_ONSETS.length);

  for (let i = 1; i < BINARY_DATA_ACTS.length; i++) {
    assert.ok(BINARY_DATA_ACTS[i].time > BINARY_DATA_ACTS[i - 1].time);
  }
  for (let i = 1; i < BINARY_DATA_PIANO_ONSETS.length; i++) {
    assert.ok(
      BINARY_DATA_PIANO_ONSETS[i] > BINARY_DATA_PIANO_ONSETS[i - 1],
      `Onset ${i} must strictly increase`,
    );
  }

  let lowCount = 0;
  let midCount = 0;
  let highCount = 0;
  for (let i = 0; i < BINARY_DATA_PIANO_PITCHES.length; i++) {
    const p = BINARY_DATA_PIANO_PITCHES[i];
    const s = BINARY_DATA_PIANO_STRENGTHS[i];
    assert.ok(p >= 0 && p <= 1, `Pitch ${i} out of bounds: ${p}`);
    assert.ok(s >= 0.2 && s <= 1, `Strength ${i} out of bounds: ${s}`);
    const reg = resolvePitchRegister(p);
    if (reg === 'low') lowCount++;
    else if (reg === 'high') highCount++;
    else midCount++;
  }
  assert.ok(lowCount >= 100 && midCount >= 100 && highCount >= 100, 'Energy registers should span low/mid/high organically');

  const audioPath = path.join(process.cwd(), 'public', 'media', 'binary_data.mp3');
  assert.ok(fs.existsSync(audioPath), 'public/media/binary_data.mp3 must exist');
  assert.ok(fs.statSync(audioPath).size > 1_000_000, 'binary_data.mp3 must be the real MP3 (>1 MB)');

  assert.equal(PIANO_FLASHBACK_MEMORIES.length, 45);
  for (const url of PIANO_FLASHBACK_MEMORIES) {
    const diskPath = path.join(process.cwd(), 'public', url.replace(/^\.?\//, ''));
    assert.ok(fs.existsSync(diskPath), `Memory flashback image must exist on disk: ${url}`);
  }
});

test('resolvePianoFlashbackFrame uses exact 210 BPM edited cadence, all 3 audio-measured vinyl brakes, stutter-gate silence blinks, quad-contact layout, and 128.00s blackout', () => {
  assert.equal(resolvePianoFlashbackPhase(5), 'arpeggio');
  assert.equal(resolvePianoFlashbackPhase(18.30), 'storm');
  assert.equal(resolvePianoFlashbackPhase(27.50), 'strings');
  assert.equal(resolvePianoFlashbackPhase(36.60), 'storm');
  assert.equal(resolvePianoFlashbackPhase(55.0), 'glitch-stutter');
  assert.equal(resolvePianoFlashbackPhase(64.1), 'groove');
  assert.equal(resolvePianoFlashbackPhase(73.2), 'reprise');
  assert.equal(resolvePianoFlashbackPhase(91.45), 'overdrive');
  assert.equal(resolvePianoFlashbackPhase(128.05), 'blackout');

  // Opening intro breathes at 2-onset hold cadence with ZERO piano-key ribbon or HUD stamp
  const n0 = resolvePianoFlashbackFrame(BINARY_DATA_PIANO_ONSETS[0] + 0.01);
  const n2 = resolvePianoFlashbackFrame(BINARY_DATA_PIANO_ONSETS[2] + 0.01);
  assert.equal(n0.noteIndex, 0);
  assert.equal(n2.noteIndex, 2);
  assert.equal(n0.layoutMode, 'deck', 'Opening intro begins with clean framed deck presentation');
  assert.notEqual(n0.memoryUrl, n2.memoryUrl, 'Subsequent edited cut must transition to a distinct memory still');
  assert.ok(n2.shutterFlash > 0.15, 'Fresh edited cut emits a crisp photographic shutter accent');
  assert.ok(n2.ghostAlpha > 0.15, 'Fresh cut retains fading double-exposure crossfade');
  assert.ok(n2.upcomingUrls.length >= 4, 'Upcoming memory URLs must be provided for smooth preloading');
  assert.equal(n0.pianoRibbonHistory.length, 0, 'Piano-key ribbon effect must stay completely removed');
  assert.equal(n2.pianoRibbonHistory.length, 0, 'Piano-key ribbon history must stay empty');
  assert.equal(n2.filmCodeLabel, '', 'Canvas HUD stamp (MEM // ... 35MM) must stay removed');

  // Both exact spectral-verified tape/filter brakes trigger rewind-strip right before the drop;
  // 72.85s is a loud kick+snare fill and must stay in drum-spam montage (NOT rewind-strip!)
  for (const brakeSec of [18.02, 91.29]) {
    const rewindFrame = resolvePianoFlashbackFrame(brakeSec);
    assert.ok(rewindFrame.rewindPull > 0.7, `Tape/filter brake at ${brakeSec}s must register strong rewindPull`);
    assert.equal(rewindFrame.layoutMode, 'rewind-strip', `Tape/filter brake at ${brakeSec}s must trigger rewind-strip`);
  }
  const snareFill72 = resolvePianoFlashbackFrame(72.85);
  assert.equal(snareFill72.rewindPull, 0, 'Loud snare/kick roll at 72.85s must NOT trigger fake rewindPull');
  assert.notEqual(snareFill72.layoutMode, 'rewind-strip', 'Loud snare/kick roll at 72.85s must NOT trigger rewind-strip');
  assert.equal(resolvePianoFlashbackFrame(91.05).rewindPull, 0, 'Riser at 91.05s must NOT trigger early brake');

  // Exact 210 BPM section drops emit strong sectionImpact shockwaves and snap letterbox wide open
  assert.equal(BINARY_DATA_SECTION_DROPS.length, 6);
  for (const drop of BINARY_DATA_SECTION_DROPS) {
    const impact = resolveBinaryDataSectionImpact(drop.timeSec + 0.015);
    assert.ok(impact >= 0.7, `Section drop at ${drop.timeSec}s must fire strong sectionImpact, got ${impact}`);
    const frame = resolvePianoFlashbackFrame(drop.timeSec + 0.015);
    assert.equal(frame.letterboxFrac, 0, `Section drop at ${drop.timeSec}s must snap cinema letterbox wide open`);
  }

  // Soaring Liquid DnB Strings (27.43..36.57s) uses unobstructed widescreen fullscreen holds with low chroma & subtle letterbox
  const stringsFrame = resolvePianoFlashbackFrame(32.0);
  assert.equal(stringsFrame.layoutMode, 'fullscreen');
  assert.ok(stringsFrame.camera.chromaPx < 1.0, 'Liquid Strings lift must stay silky without chromatic glitch');
  assert.ok(stringsFrame.letterboxFrac >= 0.05, 'Liquid Strings lift frames with subtle panoramic letterbox');

  // Glitch Stutter Breakdown (54.86..64.00s) locks to 12 exact measured silence chops & snaps back on stabs
  assert.equal(BINARY_DATA_STUTTER_GAPS.length, 12);
  const gapMid = resolveBinaryDataStutterGateDim(56.14);
  const gapReentry = resolveBinaryDataSectionImpact(56.30);
  assert.ok(gapMid >= 0.75, '280ms stutter silence pocket at 56.00..56.29s must dim projector gate');
  assert.ok(gapReentry >= 0.55, 'Staccato synth chord re-entry right after 56.29s must snap back with impact');
  assert.equal(resolveBinaryDataStutterGateDim(58.5), 0, 'Non-gap stutter chord must stay fully lit');

  const glitchFrame = resolvePianoFlashbackFrame(57.2);
  assert.equal(glitchFrame.stutterLock, true);
  assert.equal(glitchFrame.layoutMode, 'stutter');
  assert.ok(glitchFrame.tearIntensity > 0.4);

  const glitchIdx = BINARY_DATA_PIANO_ONSETS.findIndex(
    (t, idx) => t >= 55.3 && t < 63.8 && idx % 3 === 0 && resolveBinaryDataStutterGateDim(t + 0.01) === 0,
  );
  assert.ok(glitchIdx >= 0);
  const negImpact = resolvePianoFlashbackFrame(BINARY_DATA_PIANO_ONSETS[glitchIdx] + 0.01);
  assert.ok(negImpact.negativeFlash > 0.4, 'Heavy stutter accent should emit a 1-2 frame negative impact flash');

  // Final Overdrive Part 2 (109.71..126s) cycles through diptych, triptych & new quad-contact split-frames
  const seenOverdriveLayouts = new Set<string>();
  for (let i = 0; i < BINARY_DATA_PIANO_ONSETS.length; i++) {
    const t = BINARY_DATA_PIANO_ONSETS[i];
    if (t >= 109.71 && t < 126.0) {
      seenOverdriveLayouts.add(resolvePianoFlashbackFrame(t + 0.01).layoutMode);
    }
  }
  assert.ok(seenOverdriveLayouts.has('diptych'), 'Final overdrive must include 2-pane diptych split-frames');
  assert.ok(seenOverdriveLayouts.has('triptych'), 'Final overdrive must include 3-pane triptych rush frames');
  assert.ok(seenOverdriveLayouts.has('quad-contact'), 'Final overdrive must include 2x2 quad-contact montage frames');

  const blackoutFrame = resolvePianoFlashbackFrame(128.4);
  assert.equal(blackoutFrame.active, false);
  assert.equal(blackoutFrame.phase, 'blackout');
  assert.equal(blackoutFrame.blackoutAlpha, 1);
  assert.equal(blackoutFrame.pianoRibbonHistory.length, 0);
});

test('3D theater stage no longer mounts removed piano corridor or piano note spark effects', () => {
  const theaterSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'cinema', 'spatialCanvasTheater3d.ts'),
    'utf8',
  );
  assert.ok(!theaterSrc.includes('pianoMemoryCorridor3d'), 'spatialCanvasTheater3d must not import removed piano corridor');
  assert.ok(!theaterSrc.includes('PianoNoteSparks'), 'spatialCanvasTheater3d must not render PianoNoteSparks');

  // Verify 3D Stage Spatial Theater no longer strips Look & reactive filters via ambientOnly: true
  const sceneSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'cinema', 'neoObservatoryScene.ts'),
    'utf8',
  );
  assert.ok(
    !sceneSrc.includes('ambientOnly: true'),
    'neoObservatoryScene must not strip 35mm Look/optical filters via ambientOnly: true',
  );
});

test('Ep.Custom 3 triggers glitch image-spam ONLY on verified >575 BPM machine-gun drum rolls and stays 0 on normal beats & synth risers', () => {
  assert.equal(BINARY_DATA_DRUM_SPAM_WINDOWS.length, 15);

  // Exact audio-verified machine-gun snare/Amen roll bursts
  for (const t of [22.10, 24.85, 35.80, 43.15, 47.70, 54.12, 72.80, 95.25, 98.00, 108.95, 116.30, 120.85, 127.25]) {
    const spam = resolveBinaryDataDrumSpam(t);
    assert.ok(spam.intensity >= 0.72, `Expected strong drum-spam intensity at ${t}s, got ${spam.intensity}`);
    assert.ok(spam.rateHz >= 18, `Expected rapid >=18 Hz glitch spam rate at ${t}s, got ${spam.rateHz}`);

    const fA = resolvePianoFlashbackFrame(t);
    const fB = resolvePianoFlashbackFrame(t + 0.065);
    assert.ok(fA.drumSpamIntensity >= 0.72, `Frame at ${t}s must expose drumSpamIntensity`);
    assert.ok(fA.tearIntensity >= 0.55, `Frame at ${t}s must drive high glitch tearIntensity`);
    assert.ok(fA.camera.chromaPx >= 6.0, `Frame at ${t}s must drive strong chromatic glitch split`);
    assert.notEqual(
      fA.memoryUrl,
      fB.memoryUrl,
      `Machine-gun drum spam at ${t}s must rapidly spam-switch images within 65ms`,
    );
    assert.notEqual(
      fA.memoryUrl,
      fA.glitchAltMemoryUrl,
      `Dual-frame glitch datamosh at ${t}s must provide a distinct competing glitchAltMemoryUrl`,
    );
  }

  // Normal beats & pure melodic synth risers (17.55s, 90.65s) MUST NOT misfire drum-spam image cycling!
  for (const normalT of [5.0, 17.55, 20.5, 32.0, 38.5, 58.0, 68.0, 80.0, 90.65, 94.5, 108.0, 112.0, 123.5]) {
    const normalSpam = resolveBinaryDataDrumSpam(normalT);
    assert.equal(normalSpam.intensity, 0, `Normal beat / riser at ${normalT}s must have zero drum-spam intensity`);
  }
});

test('Ep.Custom 3 visual telemetry suppresses kinetic codes on calm strings/reprise and exposes all 45 contact-sheet frames', () => {
  const stringsFb = resolvePianoFlashbackFrame(31.0);
  const stringsTel = resolveCustom3VisualTelemetry(stringsFb, 31.0);
  assert.equal(stringsTel.showKineticCode, false, 'Liquid Strings must suppress kinetic frame codes');
  assert.equal(stringsTel.oscilloscopeMode, 'lab-wave');

  const repriseFb = resolvePianoFlashbackFrame(78.0);
  const repriseTel = resolveCustom3VisualTelemetry(repriseFb, 78.0);
  assert.equal(repriseTel.showKineticCode, false, 'Lucid Reprise must suppress kinetic frame codes');
  assert.equal(repriseTel.oscilloscopeMode, 'lab-wave');

  const dropFb = resolvePianoFlashbackFrame(18.31);
  const dropTel = resolveCustom3VisualTelemetry(dropFb, 18.31);
  assert.equal(dropTel.showKineticCode, true, 'Drop I ignition must flash kinetic frame code');
  assert.equal(dropTel.oscilloscopeMode, 'breakcore-spike');
  assert.match(dropTel.frameCode, /^FRM \d{2}\/45$/);
  assert.match(dropTel.dataStamp, /^0x[0-9A-F]{4} \/\/ [01]{8}$/);

  const blackoutFb = resolvePianoFlashbackFrame(128.4);
  const blackoutTel = resolveCustom3VisualTelemetry(blackoutFb, 128.4);
  assert.equal(blackoutTel.showKineticCode, false);
  assert.equal(blackoutTel.oscilloscopeMode, 'off');

  const archiveFrames = getBinaryDataArchiveFrames();
  assert.equal(archiveFrames.length, 45);
  archiveFrames.forEach((f, idx) => {
    assert.equal(f.frameNumber, idx + 1);
    assert.ok(f.actId >= 1 && f.actId <= 5);
    assert.ok(f.seekSec >= 0 && f.seekSec < BINARY_DATA_DURATION_SEC);
    assert.equal(f.url, PIANO_FLASHBACK_MEMORIES[idx]);
  });
});


