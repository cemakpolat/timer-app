'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ACTIVE_USERS_PATH,
  isActivePresence,
  countActivePresence,
  presenceDelta,
  nextCount,
  applyPresenceChange,
  recountActiveUsers,
} = require('../lib/activeUsers');

const NOW = 1_800_000_000_000;
const MIN = 60 * 1000;
const WINDOW = 5 * MIN;

// In-memory stand-in for the firebase-admin API used here: get(), set() and transaction().
function fakeDb(initial = {}) {
  const data = JSON.parse(JSON.stringify(initial));
  const getAt = (path) => path.split('/').reduce((node, key) => (node == null ? undefined : node[key]), data);
  const setAt = (path, value) => {
    const keys = path.split('/');
    let node = data;
    for (const key of keys.slice(0, -1)) node = node[key] = node[key] || {};
    node[keys[keys.length - 1]] = value;
  };
  return {
    data,
    ref(path) {
      return {
        async get() {
          const value = getAt(path);
          return { exists: () => value != null, val: () => (value == null ? null : value) };
        },
        async set(value) { setAt(path, value); },
        async transaction(fn) {
          const current = getAt(path);
          setAt(path, fn(current == null ? null : current));
        },
      };
    },
  };
}

test('isActivePresence requires a numeric lastSeen within the window', () => {
  assert.equal(isActivePresence({ lastSeen: NOW - MIN }, NOW, WINDOW), true);
  assert.equal(isActivePresence({ lastSeen: NOW + 30000 }, NOW, WINDOW), true);
  assert.equal(isActivePresence({ lastSeen: NOW - WINDOW }, NOW, WINDOW), false);
  assert.equal(isActivePresence({ lastSeen: 'recent' }, NOW, WINDOW), false);
  assert.equal(isActivePresence({}, NOW, WINDOW), false);
  assert.equal(isActivePresence(null, NOW, WINDOW), false);
});

test('countActivePresence counts only active entries', () => {
  const presence = {
    a: { lastSeen: NOW - 10000 },
    b: { lastSeen: NOW - 4 * MIN },
    stale: { lastSeen: NOW - 30 * MIN },
    broken: { online: true },
  };
  assert.equal(countActivePresence(presence, NOW, WINDOW), 2);
  assert.equal(countActivePresence(null, NOW, WINDOW), 0);
});

test('presenceDelta: +1 on create, -1 on delete, 0 for stale deletions', () => {
  const fresh = { lastSeen: NOW - 1000 };
  const stale = { lastSeen: NOW - 25 * 60 * MIN };
  assert.equal(presenceDelta(null, fresh, NOW, WINDOW), 1);
  assert.equal(presenceDelta(fresh, null, NOW, WINDOW), -1);
  assert.equal(presenceDelta(stale, null, NOW, WINDOW), 0);
  assert.equal(presenceDelta(fresh, fresh, NOW, WINDOW), 0);
});

test('nextCount never goes below zero and treats missing values as zero', () => {
  assert.equal(nextCount(null, 1), 1);
  assert.equal(nextCount(3, -1), 2);
  assert.equal(nextCount(0, -1), 0);
  assert.equal(nextCount('x', 1), 1);
});

test('applyPresenceChange adjusts stats/activeUsers transactionally', async () => {
  const db = fakeDb();
  assert.equal(await applyPresenceChange(db, null, { lastSeen: NOW }, { now: NOW, windowMs: WINDOW }), 1);
  await applyPresenceChange(db, null, { lastSeen: NOW }, { now: NOW, windowMs: WINDOW });
  assert.equal(db.data.stats.activeUsers, 2);

  await applyPresenceChange(db, { lastSeen: NOW - MIN }, null, { now: NOW, windowMs: WINDOW });
  assert.equal(db.data.stats.activeUsers, 1);

  // A stale entry removed by the 24 h user cleanup does not change the count
  assert.equal(await applyPresenceChange(db, { lastSeen: 1 }, null, { now: NOW, windowMs: WINDOW }), 0);
  assert.equal(db.data.stats.activeUsers, 1);

  await applyPresenceChange(db, { lastSeen: NOW }, null, { now: NOW, windowMs: WINDOW });
  await applyPresenceChange(db, { lastSeen: NOW }, null, { now: NOW, windowMs: WINDOW });
  assert.equal(db.data.stats.activeUsers, 0);
});

test('recountActiveUsers overwrites a drifted counter with the active presence count', async () => {
  const db = fakeDb({
    presence: { a: { lastSeen: NOW - MIN }, b: { lastSeen: NOW - 2 * MIN }, old: { lastSeen: NOW - 60 * MIN } },
    stats: { activeUsers: 42 },
  });
  assert.equal(await recountActiveUsers(db, { now: NOW, windowMs: WINDOW }), 2);
  assert.equal(db.data.stats.activeUsers, 2);
  assert.equal(ACTIVE_USERS_PATH, 'stats/activeUsers');

  const empty = fakeDb({ stats: { activeUsers: 5 } });
  assert.equal(await recountActiveUsers(empty, { now: NOW, windowMs: WINDOW }), 0);
  assert.equal(empty.data.stats.activeUsers, 0);
});
