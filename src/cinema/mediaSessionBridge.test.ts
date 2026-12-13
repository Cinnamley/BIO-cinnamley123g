import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEpisodeMediaMetadata,
  buildSafePositionState,
  resolveAdjacentEpisodeId,
} from './mediaSessionBridge';

describe('mediaSessionBridge', () => {
  it('wraps adjacent episodes across all 8 episodes and within packs cleanly', () => {
    assert.equal(resolveAdjacentEpisodeId('carousel', 1, false), 'huntress');
    assert.equal(resolveAdjacentEpisodeId('carousel', -1, false), 'custom6');
    assert.equal(resolveAdjacentEpisodeId('custom6', 1, false), 'carousel');

    assert.equal(resolveAdjacentEpisodeId('carousel', 1, true), 'huntress');
    assert.equal(resolveAdjacentEpisodeId('huntress', 1, true), 'carousel');
    assert.equal(resolveAdjacentEpisodeId('custom', -1, true), 'custom6');
    assert.equal(resolveAdjacentEpisodeId('custom6', 1, true), 'custom');
  });

  it('builds rich MediaMetadata with resolved absolute PNG and cover artwork URLs', () => {
    const meta = buildEpisodeMediaMetadata(
      'carousel',
      'Lucia’s Lilium Garden',
      'https://observatory.example/index.html',
    );
    assert.equal(meta.title, 'Ch.0 · Merry Go Round');
    assert.ok(meta.artist.includes('Hatsune Miku'));
    assert.equal(meta.album, 'NEODITRONIX Observatory · Lucia’s Lilium Garden');
    assert.equal(meta.artwork.length, 3);
    assert.equal(meta.artwork[0].src, 'https://observatory.example/pwa-192x192.png');
    assert.equal(meta.artwork[1].src, 'https://observatory.example/pwa-512x512.png');
    assert.equal(meta.artwork[2].src, 'https://observatory.example/media/story/lucia-garden.webp');
  });

  it('clamps positionState safely and rejects invalid durations', () => {
    assert.equal(buildSafePositionState(0, 10, 1), null);
    assert.equal(buildSafePositionState(Number.NaN, 10, 1), null);
    assert.deepEqual(buildSafePositionState(219, 250, 1.25), {
      duration: 219,
      playbackRate: 1.25,
      position: 219,
    });
    assert.deepEqual(buildSafePositionState(180, -4, 0), {
      duration: 180,
      playbackRate: 1,
      position: 0,
    });
  });
});
