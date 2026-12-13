import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CUSTOM6_RAW_CUES,
  CUSTOM6_VI_TRANSLATIONS,
  EDGE_OF_GROUND_ACTS,
  EDGE_OF_GROUND_DURATION_SEC,
  EDGE_OF_GROUND_LYRICS,
  resolveEdgeOfGroundPhase,
} from './edgeOfGroundTrack';
import { compileCuts } from './trackCatalog';
import { getSubtitleTranslation } from './subtitleTranslations';

describe('edgeOfGroundTrack (Camellia — Looking for Edge of Ground)', () => {
  it('provides 54 strictly monotonic non-overlapping LRCLIB cues matching 502.4s duration', () => {
    assert.equal(EDGE_OF_GROUND_DURATION_SEC, 502.4);
    assert.equal(EDGE_OF_GROUND_ACTS.length, 5);
    assert.equal(EDGE_OF_GROUND_LYRICS.length, 54);
    assert.equal(CUSTOM6_RAW_CUES.length, 54);
    assert.equal(CUSTOM6_VI_TRANSLATIONS.length, 54);

    for (let i = 0; i < CUSTOM6_RAW_CUES.length; i++) {
      const cue = CUSTOM6_RAW_CUES[i];
      assert.ok(cue.t >= 0 && cue.t < EDGE_OF_GROUND_DURATION_SEC);
      assert.ok(cue.end !== undefined && cue.end > cue.t);
      assert.ok(cue.c.length >= 1);
      assert.ok(cue.en.trim().length > 0);
      assert.ok(CUSTOM6_VI_TRANSLATIONS[i].trim().length > 0);
      if (i > 0) {
        const prev = CUSTOM6_RAW_CUES[i - 1];
        assert.ok(
          cue.t > prev.t,
          `Cue ${i} start (${cue.t}) must be strictly greater than cue ${i - 1} (${prev.t})`,
        );
        assert.ok(
          (prev.end ?? 0) <= cue.t,
          `Cue ${i - 1} end (${prev.end}) must not overlap cue ${i} start (${cue.t})`,
        );
      }
    }
  });

  it('compiles cleanly with compileCuts and supports both VI and EN subtitles', () => {
    const compiled = compileCuts(CUSTOM6_RAW_CUES as any);
    assert.equal(compiled.length, 54);
    assert.equal(compiled[0].t, 20.30);
    assert.equal(compiled[0].en, 'A waking dream that never breaks');
    assert.equal(compiled[compiled.length - 1].t, 450.14);

    assert.equal(
      getSubtitleTranslation('custom6', 0, compiled[0].en, 'en'),
      'A waking dream that never breaks',
    );
    assert.ok(
      getSubtitleTranslation('custom6', 0, compiled[0].en, 'vi').includes('giấc mơ'),
    );
  });

  it('maps musical sections across verses, neurofunk drops, plastic moon bridge, and coda', () => {
    assert.equal(resolveEdgeOfGroundPhase(8), 'prelude');
    assert.equal(resolveEdgeOfGroundPhase(32), 'verse1');
    assert.equal(resolveEdgeOfGroundPhase(70), 'chorus1');
    assert.equal(resolveEdgeOfGroundPhase(140), 'drop1-neuro');
    assert.equal(resolveEdgeOfGroundPhase(162), 'little-fox');
    assert.equal(resolveEdgeOfGroundPhase(195), 'drop2-neuro');
    assert.equal(resolveEdgeOfGroundPhase(222), 'plastic-moon');
    assert.equal(resolveEdgeOfGroundPhase(265), 'eternity-chorus');
    assert.equal(resolveEdgeOfGroundPhase(320), 'drop3-artcore');
    assert.equal(resolveEdgeOfGroundPhase(360), 'dawn-bridge');
    assert.equal(resolveEdgeOfGroundPhase(410), 'final-climax');
    assert.equal(resolveEdgeOfGroundPhase(475), 'coda');
  });
});
