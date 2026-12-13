import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEdgeOfGroundDirectorState } from './edgeOfGroundDirector';
import { EDGE_OF_GROUND_DURATION_SEC } from './edgeOfGroundTrack';

test('Ep.Custom 6 director spans all 12 musical phases with finite bounded values', () => {
  const sampleTimes = [
    0, 2, 10, 30, 55, 63.5, 95, 120, 140, 160, 195, 222, 232, 260, 285, 315, 346, 370, 405, 435, 470,
    EDGE_OF_GROUND_DURATION_SEC,
  ];
  const seenPhases = new Set<string>();

  for (const t of sampleTimes) {
    const state = resolveEdgeOfGroundDirectorState(t, 0.55, 0.4, true);
    seenPhases.add(state.phase);

    for (const [k, v] of Object.entries({
      astrolabeAlpha: state.astrolabeAlpha,
      rulerRoadAlpha: state.rulerRoadAlpha,
      horizonRimAlpha: state.horizonRimAlpha,
      plasticMoonAlpha: state.plasticMoonAlpha,
      shockwaveAlpha: state.shockwaveAlpha,
      shockwaveCycle: state.shockwaveCycle,
      dawnSunbeamAlpha: state.dawnSunbeamAlpha,
      echoRippleAlpha: state.echoRippleAlpha,
    })) {
      assert.ok(Number.isFinite(v), `Expected finite ${k} at t=${t}`);
      assert.ok(v >= 0 && v <= 1, `Expected ${k} in [0,1] at t=${t}, got ${v}`);
    }
    assert.match(state.primaryHex, /^#[0-9a-f]{6}$/i);
    assert.match(state.secondaryHex, /^#[0-9a-f]{6}$/i);
  }

  assert.equal(seenPhases.size, 12, 'All 12 Edge of Ground phases must be covered');
});

test('Ep.Custom 6 director activates signature motifs in their lyric eras', () => {
  const littleFox = resolveEdgeOfGroundDirectorState(160.0, 0.4, 0.2, true);
  assert.equal(littleFox.phase, 'little-fox');
  assert.ok(littleFox.rulerRoadAlpha > 0.6, 'Little Fox era must activate ruler-drawn road');

  const plasticMoon = resolveEdgeOfGroundDirectorState(222.0, 0.3, 0.1, true);
  assert.equal(plasticMoon.phase, 'plastic-moon');
  assert.ok(plasticMoon.plasticMoonAlpha > 0.65, 'Plastic Moon bridge must activate artificial moon halo');

  const artcore = resolveEdgeOfGroundDirectorState(318.0, 0.8, 0.7, true);
  assert.equal(artcore.phase, 'drop3-artcore');
  assert.ok(artcore.shockwaveAlpha > 0.75, 'Drop 3 Artcore must drive strong astrolabe shockwaves');
  assert.ok(artcore.astrolabeAlpha > 0.7, 'Drop 3 Artcore must drive strong astrolabe presence');

  const dawn = resolveEdgeOfGroundDirectorState(356.0, 0.3, 0.1, true);
  assert.equal(dawn.phase, 'dawn-bridge');
  assert.ok(dawn.dawnSunbeamAlpha > 0.55, 'Unmelting snow dawn bridge must activate morning sunbeams');

  const cliff = resolveEdgeOfGroundDirectorState(432.0, 0.7, 0.6, true);
  assert.equal(cliff.phase, 'final-climax');
  assert.ok(cliff.echoRippleAlpha > 0.7, 'Nameless cliff howl must drive unfading echo ripples');
});

test('Ep.Custom 6 chapter intercuts appear cleanly at all 5 act openings and vanish mid-act', () => {
  const actStarts = [1.5, 64.0, 156.0, 232.0, 345.5];
  const expectedRomans = ['I', 'II', 'III', 'IV', 'V'] as const;

  actStarts.forEach((t, idx) => {
    const st = resolveEdgeOfGroundDirectorState(t, 0.3, 0.1, true);
    assert.ok(st.chapterIntercut, `Expected chapter intercut at t=${t}`);
    assert.equal(st.chapterIntercut?.actRoman, expectedRomans[idx]);
    assert.ok((st.chapterIntercut?.alpha ?? 0) > 0.5);
  });

  const midAct = resolveEdgeOfGroundDirectorState(110.0, 0.4, 0.2, true);
  assert.equal(midAct.chapterIntercut, null);
});
