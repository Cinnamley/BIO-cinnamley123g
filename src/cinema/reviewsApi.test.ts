import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReviewStats,
  getReviewEpisodeLabel,
  normalizeReviewEpisodeId,
  sanitizeReviewText,
  validateReviewDraft,
} from './reviewsApi.ts';

test('reviewsApi — validates author, rating, episode allowlist, and message lengths', () => {
  const ok = validateReviewDraft({
    author: '  Shiro Fan  ',
    rating: 5,
    episodeId: 'custom2',
    message: '  3D stage mượt và nhạc cực chill!\r\n\r\n\r\nRất thích hiệu ứng tuyết.  ',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized?.author, 'Shiro Fan');
  assert.equal(ok.sanitized?.rating, 5);
  assert.equal(ok.sanitized?.episodeId, 'custom2');
  assert.equal(ok.sanitized?.message, '3D stage mượt và nhạc cực chill!\n\nRất thích hiệu ứng tuyết.');

  assert.equal(
    validateReviewDraft({ author: 'A', rating: 5, episodeId: 'all', message: 'Nice!' }).valid,
    false
  );
  assert.equal(
    validateReviewDraft({ author: 'Minh', rating: 0, episodeId: 'all', message: 'Nice!' }).valid,
    false
  );
  assert.equal(
    validateReviewDraft({ author: 'Minh', rating: 6, episodeId: 'all', message: 'Nice!' }).valid,
    false
  );
  assert.equal(
    validateReviewDraft({ author: 'Minh', rating: 4, episodeId: 'all', message: 'x' }).valid,
    false
  );
});

test('reviewsApi — sanitizes control characters and falls back unknown episode IDs to all', () => {
  assert.equal(sanitizeReviewText('Hello\x00\x07\nWorld', false), 'Hello World');
  assert.equal(normalizeReviewEpisodeId('../../../etc/passwd'), 'all');
  assert.equal(normalizeReviewEpisodeId('huntress'), 'huntress');
  assert.equal(getReviewEpisodeLabel('all'), 'Toàn bộ Observatory');
  assert.ok(getReviewEpisodeLabel('carousel').includes('Merry Go Round'));
});

test('reviewsApi — computes accurate average score and 1..5 star breakdown', () => {
  const stats = computeReviewStats([
    { rating: 5 },
    { rating: 5 },
    { rating: 4 },
    { rating: 2 },
  ]);
  assert.equal(stats.total, 4);
  assert.equal(stats.average, 4);
  assert.deepEqual(stats.breakdown, { '5': 2, '4': 1, '3': 0, '2': 1, '1': 0 });

  const empty = computeReviewStats([]);
  assert.equal(empty.total, 0);
  assert.equal(empty.average, 0);
});
