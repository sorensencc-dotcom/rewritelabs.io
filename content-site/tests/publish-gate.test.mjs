import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterPublished, isReleased, showFuturePosts, todayInNewYork } from '../src/lib/publish-gate.mjs';

const post = (id, date, draft = false) => ({ id, data: { date: new Date(`${date}T00:00:00Z`), draft } });
const ids = (xs) => xs.map((p) => p.id);

// 2026-12-24 12:00 ET (EST, UTC-5)
const noon = new Date('2026-12-24T17:00:00Z');

test('today is visible, tomorrow is hidden', () => {
  const posts = [post('today', '2026-12-24'), post('tomorrow', '2026-12-25'), post('past', '2026-12-01')];
  assert.deepEqual(ids(filterPublished(posts, { now: noon })), ['today', 'past']);
});

test('ET boundary: 23:59 ET on the 24th still hides the 25th, 00:00 ET releases it', () => {
  const p = post('dec25', '2026-12-25');
  assert.equal(isReleased(p.data.date, new Date('2026-12-25T04:59:59Z')), false); // 23:59:59 ET Dec 24
  assert.equal(isReleased(p.data.date, new Date('2026-12-25T05:00:00Z')), true); // 00:00:00 ET Dec 25
});

test('ET boundary uses ET, not UTC: 20:00 ET is already tomorrow in UTC but not in ET', () => {
  const now = new Date('2026-12-25T01:00:00Z'); // 20:00 ET Dec 24
  assert.equal(todayInNewYork(now), '2026-12-24');
  assert.equal(isReleased(new Date('2026-12-25T00:00:00Z'), now), false);
});

test('ET boundary holds across daylight saving (EDT, UTC-4)', () => {
  const d = new Date('2027-07-01T00:00:00Z');
  assert.equal(isReleased(d, new Date('2027-07-01T03:59:59Z')), false); // 23:59:59 ET Jun 30
  assert.equal(isReleased(d, new Date('2027-07-01T04:00:00Z')), true); // 00:00:00 ET Jul 1
});

test('drafts stay hidden even when dated in the past', () => {
  const posts = [post('draft', '2026-12-01', true), post('live', '2026-12-01')];
  assert.deepEqual(ids(filterPublished(posts, { now: noon })), ['live']);
});

test('includeFuture shows future posts but still hides drafts', () => {
  const posts = [post('future', '2027-01-22'), post('draft', '2027-01-22', true)];
  assert.deepEqual(ids(filterPublished(posts, { now: noon, includeFuture: true })), ['future']);
});

test('SHOW_FUTURE_POSTS only enables on exactly "1"', () => {
  assert.equal(showFuturePosts({ SHOW_FUTURE_POSTS: '1' }), true);
  assert.equal(showFuturePosts({ SHOW_FUTURE_POSTS: '0' }), false);
  assert.equal(showFuturePosts({}), false);
});
