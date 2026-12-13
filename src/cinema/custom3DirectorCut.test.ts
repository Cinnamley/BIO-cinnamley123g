import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOM3_TITLE_INTERCUTS,
  resolveCustom3TitleIntercut,
  resolveCustom3OpticalCraft,
  selectCustom3ContactSheetFrames,
  resolveCustom3FilmGateSlip,
} from './custom3DirectorCut';
import { computeProjectorBeamEnvelope } from './custom3ProjectorBeam3d';

describe('Ep.Custom 3 Director Cut — Title Intercuts, Optical Craft, Film-Gate Slip & Contact Sheet', () => {
  it('fires all 4 hard-cut 35mm title intercuts cleanly on real silence/downbeat pockets without stomping over drum fills', () => {
    assert.equal(CUSTOM3_TITLE_INTERCUTS.length, 4);

    const drop1Cut = resolveCustom3TitleIntercut(18.14);
    assert.equal(drop1Cut.active, true);
    assert.equal(drop1Cut.actCode, 'ACT II');
    assert.equal(drop1Cut.stock, 'ivory');

    const stutterCut = resolveCustom3TitleIntercut(54.98);
    assert.equal(stutterCut.active, true);
    assert.equal(stutterCut.actCode, 'ACT III');
    assert.equal(stutterCut.stock, 'obsidian');

    const repriseCut = resolveCustom3TitleIntercut(73.26);
    assert.equal(repriseCut.active, true);
    assert.equal(repriseCut.actCode, 'ACT IV');

    const overdriveCut = resolveCustom3TitleIntercut(91.29);
    assert.equal(overdriveCut.active, true);
    assert.equal(overdriveCut.actCode, 'ACT V');

    // Active drum fills (54.70s, 72.95s) and non-transition beats must stay cleanly unobstructed
    for (const quietT of [0, 10.0, 18.35, 30.0, 54.70, 60.0, 72.95, 80.0, 91.05, 110.0, 128.0]) {
      assert.equal(resolveCustom3TitleIntercut(quietT).active, false, `Must stay dormant at t=${quietT}`);
    }
  });

  it('activates celluloid splice burn strictly on the 2 real tape/filter brakes and anamorphic focus only on Liquid Strings & Reprise', () => {
    for (const brakeT of [18.02, 91.29]) {
      const opt = resolveCustom3OpticalCraft(brakeT, 'storm');
      assert.ok(opt.spliceBurn > 0.5, `Expected celluloid splice burn at brake t=${brakeT}`);
    }
    assert.equal(resolveCustom3OpticalCraft(72.85, 'groove').spliceBurn, 0, 'Snare fill at 72.85s must NOT trigger fake splice burn');
    assert.equal(resolveCustom3OpticalCraft(91.05, 'reprise').spliceBurn, 0, 'Riser at 91.05s must NOT trigger early splice burn');
    assert.equal(resolveCustom3OpticalCraft(22.0, 'storm').spliceBurn, 0);

    const stringsOpt = resolveCustom3OpticalCraft(31.5, 'strings');
    assert.ok(stringsOpt.anamorphicFocus > 0.75, 'Liquid Strings must engage peripheral anamorphic focus');

    const repriseOpt = resolveCustom3OpticalCraft(79.0, 'reprise');
    assert.ok(repriseOpt.anamorphicFocus > 0.8, 'Lucid Reprise must engage peripheral anamorphic focus');

    const dropOpt = resolveCustom3OpticalCraft(21.0, 'storm');
    assert.equal(dropOpt.anamorphicFocus, 0, 'Breakcore Drops must remain razor sharp with zero edge softening');
  });

  it('curates 12 unique frames spanning all 5 Acts with 3 red wax grease-pencil selects for the 35mm Contact Sheet', () => {
    const frames = selectCustom3ContactSheetFrames();
    assert.equal(frames.length, 12);
    const uniqueIds = new Set(frames.map((f) => f.id));
    assert.equal(uniqueIds.size, 12);
    const actsCovered = new Set(frames.map((f) => f.actId));
    assert.deepEqual(Array.from(actsCovered).sort(), [1, 2, 3, 4, 5]);
    const selects = frames.filter((f) => f.greasePencilSelect);
    assert.equal(selects.length, 3);
  });

  it('modulates the 3D volumetric projector beam cleanly with stutter chops and shuts off at 02:08.00 blackout', () => {
    const lit = computeProjectorBeamEnvelope({
      active: true,
      songTimeSec: 112.0,
      timeSec: 112.0,
      bass: 0.7,
      impact: 0.8,
      overdrive: 1.0,
      gateDim: 0,
    });
    assert.equal(lit.active, true);
    assert.ok(lit.beamOpacity > 0.18);
    assert.ok(lit.floorBounceOpacity > 0.25);

    const chopped = computeProjectorBeamEnvelope({
      active: true,
      songTimeSec: 56.1,
      timeSec: 56.1,
      bass: 0.5,
      impact: 0.5,
      overdrive: 0,
      gateDim: 0.96,
    });
    assert.ok(chopped.beamOpacity < lit.beamOpacity * 0.2, 'Stutter chop must dim the 3D projector beam');

    const deadStop = computeProjectorBeamEnvelope({
      active: true,
      songTimeSec: 129.0,
      timeSec: 129.0,
      bass: 0,
      impact: 0,
      overdrive: 0,
      gateDim: 0,
    });
    assert.equal(deadStop.active, false);
    assert.equal(deadStop.beamOpacity, 0);
  });

  it('drives 35mm film-gate vertical slip & optical split-prism refraction on heavy drops', () => {
    assert.equal(resolveCustom3FilmGateSlip(20.0, 0.2, 0.1).active, false);
    const slip = resolveCustom3FilmGateSlip(18.35, 0.92, 0.8);
    assert.equal(slip.active, true);
    assert.ok(Math.abs(slip.slipFrac) > 0.02 && slip.prismOffsetPx > 6);
  });
});
