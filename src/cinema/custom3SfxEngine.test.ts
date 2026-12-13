import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOM3_POWER_OFF_TIME_SEC,
  CUSTOM3_SHUTTER_GRID_TIMES,
  CUSTOM3_VINYL_BRAKE_CUES,
  CUSTOM3_VINYL_BRAKE_TIMES,
  createCustom3SfxSchedulerState,
  evaluateCustom3SfxFrame,
} from './custom3SfxEngine';

describe('Ep.Custom 3 Mechanical 35mm & Tape-Gate SFX Scheduler', () => {
  it('fires 35mm shutter micro-clicks strictly on quantized 210 BPM Intro & Reprise phrase downbeats with exact delaySec', () => {
    const sched = createCustom3SfxSchedulerState();
    // Initial frame syncs cleanly without burst
    assert.deepEqual(
      evaluateCustom3SfxFrame(sched, {
        songTimeSec: 0.50,
        playing: true,
        noteIndex: 1,
        phase: 'arpeggio',
        playbackSpeed: 1.0,
      }),
      [],
    );

    // Approach first half-bar downbeat at 0.571s within lookahead -> schedules exact delaySec
    const evs = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 0.562,
      playing: true,
      noteIndex: 2,
      phase: 'arpeggio',
      playbackSpeed: 1.0,
    });
    assert.equal(evs.length, 1);
    assert.equal(evs[0].type, 'shutter-click');
    assert.ok(evs[0].delaySec >= 0.006 && evs[0].delaySec <= 0.014, `Expected exact ~9ms delaySec, got ${evs[0].delaySec}`);

    // Crossing the downbeat immediately after must NOT double-click
    const suppressed = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 0.58,
      playing: true,
      noteIndex: 3,
      phase: 'arpeggio',
      playbackSpeed: 1.0,
    });
    assert.equal(suppressed.length, 0);
    assert.ok(CUSTOM3_SHUTTER_GRID_TIMES.length >= 25);
  });

  it('fires ONLY the 2 real tape/filter brakes (17.76s & 91.16s), ONLY the 4 explosive drops, never misfires at 72.54s or 54.86s, and scales cleanly with playbackSpeed', () => {
    assert.equal(CUSTOM3_VINYL_BRAKE_TIMES.length, 2);
    assert.deepEqual(Array.from(CUSTOM3_VINYL_BRAKE_TIMES), [17.76, 91.16]);

    const sched = createCustom3SfxSchedulerState();
    // Sync right before Brake I (17.76s)
    evaluateCustom3SfxFrame(sched, { songTimeSec: 17.70, playing: true, noteIndex: 40, phase: 'arpeggio', playbackSpeed: 1.0 });
    const brake1Evs = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 17.77,
      playing: true,
      noteIndex: 41,
      phase: 'arpeggio',
      playbackSpeed: 1.0,
    });
    const b1 = brake1Evs.find((e) => e.type === 'vinyl-brake');
    assert.ok(b1, 'Must fire vinyl-brake at 17.76s');
    assert.ok(b1.durationSec && b1.durationSec <= 0.5, 'Brake I duration must finish cleanly before Drop I at 18.286s');

    // Advance continuously into Drop I (18.286s)
    evaluateCustom3SfxFrame(sched, {
      songTimeSec: 18.20,
      playing: true,
      noteIndex: 41,
      phase: 'arpeggio',
      playbackSpeed: 1.0,
    });
    const drop1Evs = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 18.29,
      playing: true,
      noteIndex: 42,
      phase: 'storm',
      playbackSpeed: 1.0,
    });
    assert.ok(drop1Evs.some((e) => e.type === 'drop-shutter-slam'), 'Must fire drop-shutter-slam at 18.286s');

    // Seek right before soft Stutter entry (54.857s) -> must NOT fire heavy drop-shutter-slam!
    evaluateCustom3SfxFrame(sched, { songTimeSec: 54.80, playing: true, noteIndex: 118, phase: 'storm', playbackSpeed: 1.0 });
    const stutterEntryEvs = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 54.87,
      playing: true,
      noteIndex: 119,
      phase: 'glitch-stutter',
      playbackSpeed: 1.0,
    });
    assert.equal(
      stutterEntryEvs.some((e) => e.type === 'drop-shutter-slam'),
      false,
      'Soft drum-cutout at 54.857s must NOT fire a heavy bass drop-shutter-slam',
    );

    // Seek cleanly to Stutter zone (55.95s) without firing stale past events, then cross 56.000s chop
    const seekClean = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 55.95,
      playing: true,
      noteIndex: 120,
      phase: 'glitch-stutter',
      playbackSpeed: 1.0,
    });
    assert.equal(seekClean.length, 0, 'Seeking forward must not replay stale past cues');
    const stutterEvs = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 56.01,
      playing: true,
      noteIndex: 121,
      phase: 'glitch-stutter',
      playbackSpeed: 1.0,
    });
    assert.ok(stutterEvs.some((e) => e.type === 'stutter-gate-click'), 'Must fire stutter-gate-click on 56.000s chop');

    // Seek across 72.52..73.14s loud kick/snare fill -> MUST NOT fire fake vinyl-brake!
    evaluateCustom3SfxFrame(sched, { songTimeSec: 72.48, playing: true, noteIndex: 160, phase: 'groove', playbackSpeed: 1.0 });
    const fillEvs = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 72.62,
      playing: true,
      noteIndex: 161,
      phase: 'groove',
      playbackSpeed: 1.0,
    });
    assert.equal(fillEvs.some((e) => e.type === 'vinyl-brake'), false, 'Loud snare fill at 72.54s must NOT trigger vinyl-brake');

    // Seek before Brake II (91.16s) at 1.5x custom speed -> must NOT fire early at 91.04s, MUST fire at 91.16s with 1.5x scaled duration!
    evaluateCustom3SfxFrame(sched, { songTimeSec: 90.98, playing: true, noteIndex: 200, phase: 'reprise', playbackSpeed: 1.5 });
    const earlyCheck = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 91.05,
      playing: true,
      noteIndex: 201,
      phase: 'reprise',
      playbackSpeed: 1.5,
    });
    assert.equal(earlyCheck.some((e) => e.type === 'vinyl-brake'), false, 'Must NOT fire Brake II early at 91.05s');
    const brake2Evs = evaluateCustom3SfxFrame(sched, {
      songTimeSec: 91.17,
      playing: true,
      noteIndex: 202,
      phase: 'reprise',
      playbackSpeed: 1.5,
    });
    const b2 = brake2Evs.find((e) => e.type === 'vinyl-brake');
    assert.ok(b2, 'Must fire Brake II at 91.16s');
    const expectedScaledDur = CUSTOM3_VINYL_BRAKE_CUES[1].durationSec / 1.5;
    assert.ok(
      b2.durationSec !== undefined && Math.abs(b2.durationSec - expectedScaledDur) < 0.01,
      `Expected 1.5x scaled Brake II duration ~${expectedScaledDur.toFixed(3)}s, got ${b2.durationSec}`,
    );

    // Seek near blackout and cross 128.00s
    evaluateCustom3SfxFrame(sched, {
      songTimeSec: 127.94,
      playing: true,
      noteIndex: 300,
      phase: 'overdrive',
      playbackSpeed: 1.0,
    });
    const offEvs = evaluateCustom3SfxFrame(sched, {
      songTimeSec: CUSTOM3_POWER_OFF_TIME_SEC + 0.01,
      playing: true,
      noteIndex: 301,
      phase: 'blackout',
      playbackSpeed: 1.0,
    });
    assert.ok(offEvs.some((e) => e.type === 'crt-power-off'), 'Must fire crt-power-off at 128.00s');
  });
});
