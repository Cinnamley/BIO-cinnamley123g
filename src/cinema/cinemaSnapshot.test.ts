import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SNAPSHOT_FORMAT_OPTIONS,
  buildSnapshotFilename,
  computeCoverCrop,
  getSnapshotFormatSpec,
} from './cinemaSnapshot';

describe('cinemaSnapshot — Cover Crop Geometry & Poster Export Specs', () => {
  it('exposes 16:9, 9:16, and Polaroid high-res export specs', () => {
    assert.deepEqual(
      SNAPSHOT_FORMAT_OPTIONS.map((o) => o.id),
      ['16:9', '9:16', 'polaroid'],
    );
    assert.equal(getSnapshotFormatSpec('16:9').width, 1920);
    assert.equal(getSnapshotFormatSpec('16:9').height, 1080);
    assert.equal(getSnapshotFormatSpec('9:16').width, 1080);
    assert.equal(getSnapshotFormatSpec('9:16').height, 1920);
    assert.equal(getSnapshotFormatSpec('polaroid').width, 1200);
    assert.equal(getSnapshotFormatSpec('polaroid').height, 1480);
  });

  it('computes centered cover crops without distortion for wide-to-tall and tall-to-wide targets', () => {
    // 16:9 source -> 9:16 vertical poster: crops horizontally, preserves full height
    const tallCrop = computeCoverCrop(1920, 1080, 1080, 1920);
    assert.equal(tallCrop.sy, 0);
    assert.equal(tallCrop.sh, 1080);
    assert.ok(Math.abs(tallCrop.sw / tallCrop.sh - 1080 / 1920) < 0.0001);
    assert.ok(Math.abs(tallCrop.sx - (1920 - tallCrop.sw) * 0.5) < 0.0001);

    // Square source -> 16:9 cinema still: crops vertically, preserves full width
    const wideCrop = computeCoverCrop(1000, 1000, 1920, 1080);
    assert.equal(wideCrop.sx, 0);
    assert.equal(wideCrop.sw, 1000);
    assert.ok(Math.abs(wideCrop.sw / wideCrop.sh - 16 / 9) < 0.0001);
    assert.ok(Math.abs(wideCrop.sy - (1000 - wideCrop.sh) * 0.5) < 0.0001);
  });

  it('generates clean, filesystem-safe snapshot PNG filenames', () => {
    assert.equal(buildSnapshotFilename('custom3', 75.8, 'polaroid'), 'neoditronix-custom3-01m15s-polaroid.png');
    assert.equal(buildSnapshotFilename('carousel', 0, '16:9'), 'neoditronix-carousel-00m00s-16x9.png');
    assert.equal(buildSnapshotFilename('custom2', 142.3, '9:16'), 'neoditronix-custom2-02m22s-9x16.png');
  });
});
