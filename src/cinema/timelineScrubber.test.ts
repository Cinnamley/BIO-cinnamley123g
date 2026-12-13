import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getTimelineSceneTicks,
  pickPreviewLayerForBeat,
  resolveTimelineHoverPreview,
} from './timelineScrubber';
import { getStoryBeatsForTrack } from './storyDiorama';
import type { CinemaTrackId } from './neoStory';

const ALL_TRACKS: readonly CinemaTrackId[] = [
  'carousel',
  'huntress',
  'custom',
  'custom2',
  'custom3',
  'custom4',
  'custom5',
  'custom6',
];

describe('timelineScrubber — Visual Hover Preview & Scene Ticks', () => {
  it('resolves valid hover preview thumbnails, timecodes, and chapter tags across all 8 episodes', () => {
    for (const trackId of ALL_TRACKS) {
      for (const ratio of [0, 0.25, 0.5, 0.85, 1]) {
        const preview = resolveTimelineHoverPreview(trackId, ratio);
        assert.equal(preview.trackId, trackId);
        assert.ok(preview.pct >= 0 && preview.pct <= 100);
        assert.match(preview.timeLabel, /^\d{2}:\d{2}$/);
        assert.ok(preview.locationLabel.length > 0);
        assert.ok(preview.chapterTag.length > 0);
        assert.ok(
          preview.previewImageUrl.startsWith('./media/') || preview.previewImageUrl.startsWith('./assets/'),
          `Invalid preview URL for ${trackId}: ${preview.previewImageUrl}`,
        );
      }
    }
  });

  it('clamps out-of-range ratios cleanly and maps Ep.Custom 3 edited memory cuts by time', () => {
    const low = resolveTimelineHoverPreview('custom3', -0.4);
    const mid = resolveTimelineHoverPreview('custom3', 0.45);
    const high = resolveTimelineHoverPreview('custom3', 1.6);

    assert.equal(low.pct, 0);
    assert.equal(low.timeLabel, '00:00');
    assert.equal(high.pct, 100);
    assert.equal(mid.isPixelArt, false);
    assert.match(mid.chapterTag, /^Act [IV]+ · Cut \d{3}$/);
  });

  it('prefers opaque artwork over additive screen glow overlays when picking beat preview layers', () => {
    const beats = getStoryBeatsForTrack('carousel');
    const bedroom = beats[0];
    const picked = pickPreviewLayerForBeat(bedroom);
    assert.ok(picked);
    assert.notEqual(picked.blend, 'screen');
    assert.notEqual(picked.blend, 'lighter');
  });

  it('produces sorted in-bounds scene ticks for every episode', () => {
    for (const trackId of ALL_TRACKS) {
      const ticks = getTimelineSceneTicks(trackId);
      assert.ok(ticks.length > 0, `Expected scene ticks for ${trackId}`);
      for (let i = 0; i < ticks.length; i++) {
        assert.ok(ticks[i].pct > 0 && ticks[i].pct < 100);
        if (i > 0) {
          assert.ok(ticks[i].startSec >= ticks[i - 1].startSec);
        }
      }
    }
  });
});
