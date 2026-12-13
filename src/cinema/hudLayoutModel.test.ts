import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EPISODE_PACKS,
  buildEpisodeStoryTree,
  formatAudioTriggerLabel,
  formatCameraTriggerLabel,
  formatFilterTriggerLabel,
  getCameraModesForTrack,
  getEpisodeDirectory,
  getEpisodeDirectoryByPack,
  getEpisodeMeta,
  STAGE_MODE_OPTIONS,
  toggleHudPopover,
  type HudPopoverId,
} from './hudLayoutModel';
import { getStoryBeatsForTrack } from './storyDiorama';
import { DEFAULT_SPATIAL_AUDIO_SETTINGS } from './spatialAudioEngine';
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

describe('hudLayoutModel — Episode Directory & Story Tree', () => {
  it('lists all 8 episodes with clean titles, durations, and scene counts', () => {
    const dir = getEpisodeDirectory();
    assert.equal(dir.length, 8);
    assert.deepEqual(
      dir.map((d) => d.id),
      ALL_TRACKS,
    );
    for (const ep of dir) {
      assert.ok(ep.title.length > 0, `Missing title for ${ep.id}`);
      assert.ok(ep.durationSec > 30, `Invalid duration for ${ep.id}`);
      assert.ok(ep.sceneCount > 0, `Expected scenes for ${ep.id}`);
      assert.match(ep.durationLabel, /^\d{2}:\d{2}$/);
    }
    assert.equal(getEpisodeMeta('custom2').title, 'Ethereal Winter');
    assert.equal(getEpisodeMeta('custom3').title, 'Binary Data');
    assert.equal(getEpisodeMeta('custom4').title, 'Intro to Ruin');
    assert.equal(getEpisodeMeta('custom5').title, 'for.loop');
    assert.equal(getEpisodeMeta('custom6').title, 'Looking for Edge of Ground');
  });

  it('splits Story Pack and Custom Pack into two completely separate episode lists', () => {
    assert.deepEqual(
      EPISODE_PACKS.map((p) => p.id),
      ['story', 'custom'],
    );
    const storyEps = getEpisodeDirectoryByPack('story');
    const customEps = getEpisodeDirectoryByPack('custom');

    assert.deepEqual(
      storyEps.map((e) => e.id),
      ['carousel', 'huntress'],
    );
    assert.deepEqual(
      customEps.map((e) => e.id),
      ['custom', 'custom2', 'custom3', 'custom4', 'custom5', 'custom6'],
    );
    for (const ep of storyEps) assert.equal(ep.pack, 'story');
    for (const ep of customEps) assert.equal(ep.pack, 'custom');
  });

  it('builds a complete lossless Act -> Scene Story Tree for every episode', () => {
    for (const trackId of ALL_TRACKS) {
      const sourceBeats = getStoryBeatsForTrack(trackId);
      const tree = buildEpisodeStoryTree(trackId);

      assert.ok(tree.length > 0, `Expected non-empty story tree for ${trackId}`);
      const flattenedIds = tree.flatMap((branch) => branch.scenes.map((s) => s.id));
      assert.equal(
        flattenedIds.length,
        sourceBeats.length,
        `Story tree scene count mismatch for ${trackId}`,
      );
      assert.deepEqual(
        new Set(flattenedIds),
        new Set(sourceBeats.map((b) => b.id)),
        `Story tree scene IDs must match source beats exactly for ${trackId}`,
      );

      for (const branch of tree) {
        assert.ok(branch.roman.length > 0);
        assert.ok(branch.name.length > 0);
        assert.match(branch.timeLabel, /^\d{2}:\d{2}$/);
        for (const scene of branch.scenes) {
          assert.ok(scene.index >= 1 && scene.index <= sourceBeats.length);
          assert.ok(scene.locationLabel.length > 0);
          assert.match(scene.timeLabel, /^\d{2}:\d{2}$/);
        }
      }
    }
  });

  it('enforces strict mutual exclusion across all HUD popovers', () => {
    let active: HudPopoverId = 'none';
    active = toggleHudPopover(active, 'episodes');
    assert.equal(active, 'episodes');

    // Opening another popover immediately closes the previous one
    active = toggleHudPopover(active, 'filter');
    assert.equal(active, 'filter');

    active = toggleHudPopover(active, 'audio');
    assert.equal(active, 'audio');

    active = toggleHudPopover(active, 'snapshot');
    assert.equal(active, 'snapshot');

    active = toggleHudPopover(active, 'prefs');
    assert.equal(active, 'prefs');

    // Clicking the already-open popover closes it back to none
    active = toggleHudPopover(active, 'prefs');
    assert.equal(active, 'none');
  });

  it('exposes Cockpit POV only for Ep.Custom 2 and all 3 stage engine options', () => {
    assert.deepEqual(
      STAGE_MODE_OPTIONS.map((o) => o.id),
      ['story', 'neo3d', 'minimal'],
    );

    const custom2Cams = getCameraModesForTrack('custom2').map((c) => c.id);
    const defaultCams = getCameraModesForTrack('carousel').map((c) => c.id);
    assert.ok(custom2Cams.includes('cockpit'));
    assert.ok(!defaultCams.includes('cockpit'));
    assert.equal(formatCameraTriggerLabel('cockpit'), 'Cam · Cockpit');
    assert.equal(formatCameraTriggerLabel('auto'), 'Cam · Auto');
  });

  it('formats concise studio trigger labels cleanly', () => {
    assert.equal(formatFilterTriggerLabel('auto'), 'Look');
    assert.match(formatFilterTriggerLabel('cinestill'), /^Look · /);
    assert.equal(formatAudioTriggerLabel(DEFAULT_SPATIAL_AUDIO_SETTINGS), '3D Audio');
    assert.match(
      formatAudioTriggerLabel({ ...DEFAULT_SPATIAL_AUDIO_SETTINGS, preset: 'imax' }),
      /^Audio · /,
    );
    assert.equal(
      formatAudioTriggerLabel({ ...DEFAULT_SPATIAL_AUDIO_SETTINGS, bypass: true }),
      'Audio · Raw',
    );
  });
});
