'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isDeadRoom,
  isRealRoom,
  countRealRooms,
  planRoom,
  planCleanup,
  planActivation,
  runRoomCleanup,
} = require('../lib/roomCleanup');

const NOW = 1_800_000_000_000;
const MIN = 60 * 1000;
const config = { staleThresholdMs: 5 * MIN, presenceInactiveThresholdMs: 2 * MIN, emptyRoomRemovalDelaySec: 120 };

function room(overrides = {}) {
  return {
    id: 'r1',
    name: 'Focus',
    createdBy: 'owner',
    createdAt: NOW - 60 * MIN,
    status: 'active',
    completed: false,
    ...overrides,
  };
}

// Minimal in-memory stand-in for the firebase-admin Realtime Database API used by runRoomCleanup.
function fakeDb(initial) {
  const data = JSON.parse(JSON.stringify(initial));
  const updates = [];
  const getAt = (path) => path.split('/').filter(Boolean).reduce((node, key) => (node == null ? undefined : node[key]), data);
  const setAt = (path, value) => {
    const keys = path.split('/').filter(Boolean);
    let node = data;
    for (const key of keys.slice(0, -1)) {
      if (node[key] == null || typeof node[key] !== 'object') {
        if (value === null) return;
        node[key] = {};
      }
      node = node[key];
    }
    const last = keys[keys.length - 1];
    if (value === null) delete node[last];
    else node[last] = value;
  };
  return {
    data,
    updates,
    ref(path) {
      return {
        async get() {
          const v = getAt(path);
          return { exists: () => v !== undefined && v !== null, val: () => (v === undefined ? null : v) };
        },
        async update(u) {
          assert.equal(path, '/');
          const paths = Object.keys(u);
          for (const a of paths) {
            for (const b of paths) {
              assert.ok(a === b || !b.startsWith(`${a}/`), `overlapping update paths ${a} and ${b}`);
            }
          }
          updates.push(u);
          for (const [p, v] of Object.entries(u)) setAt(p, v);
        },
      };
    },
  };
}

const silent = { log() {}, error() {} };

test('isDeadRoom flags stubs and rooms missing createdAt, name or creator', () => {
  assert.equal(isDeadRoom({ completed: true }), true);
  assert.equal(isDeadRoom(room({ createdAt: undefined })), true);
  assert.equal(isDeadRoom(room({ createdAt: 'not a date' })), true);
  assert.equal(isDeadRoom(room({ name: undefined })), true);
  assert.equal(isDeadRoom(room({ createdBy: undefined })), true);
  assert.equal(isDeadRoom('junk'), true);
  assert.equal(isDeadRoom(room()), false);
  assert.equal(isDeadRoom(room({ createdAt: new Date(NOW).toISOString() })), false);
});

test('dead rooms are deleted even when they have members or a scheduled status', () => {
  const presence = { a: { lastSeen: NOW } };
  const stub = planRoom('dead1', { completed: true }, { presence, now: NOW, config });
  assert.equal(stub.action, 'delete');
  assert.deepEqual(stub.updates, { 'focusRooms/dead1': null, 'roomMessages/dead1': null });

  const noCreatedAt = planRoom('dead2', room({ createdAt: undefined, status: 'scheduled', participants: { a: {} } }), {
    presence, userRooms: { a: 'dead2' }, now: NOW, config,
  });
  assert.equal(noCreatedAt.action, 'delete');
  assert.deepEqual(noCreatedAt.updates, { 'focusRooms/dead2': null, 'roomMessages/dead2': null, 'userRooms/a': null });
});

test('countRealRooms ignores completed and incomplete rooms', () => {
  const rooms = {
    real: room(),
    done: room({ completed: true }),
    doneStatus: room({ status: 'completed' }),
    stub: { completed: true },
    scheduled: room({ status: 'scheduled' }),
  };
  assert.equal(countRealRooms(rooms), 2);
  assert.equal(isRealRoom(rooms.stub), false);
});

test('inactive members are removed and their userRooms entry released only if it points to the room', () => {
  const r = room({ participants: { owner: {}, gone: {}, elsewhere: {} } });
  const presence = { owner: { lastSeen: NOW - 10 * 1000 }, gone: { lastSeen: NOW - 10 * MIN } };
  const userRooms = { owner: 'r1', gone: 'r1', elsewhere: 'other' };
  const plan = planRoom('r1', r, { presence, userRooms, now: NOW, config });
  assert.equal(plan.action, 'update');
  assert.deepEqual(plan.removedMembers.sort(), ['elsewhere', 'gone']);
  assert.deepEqual(plan.updates, {
    'focusRooms/r1/participants/gone': null,
    'focusRooms/r1/participants/elsewhere': null,
    'userRooms/gone': null,
  });
});

test('removing an inactive owner sets ownerDisconnected', () => {
  const r = room({ participants: { owner: {}, b: {} } });
  const presence = { b: { lastSeen: NOW } };
  const plan = planRoom('r1', r, { presence, userRooms: { owner: 'r1' }, now: NOW, config });
  assert.deepEqual(plan.updates, {
    'focusRooms/r1/participants/owner': null,
    'userRooms/owner': null,
    'focusRooms/r1/ownerDisconnected': true,
  });
});

test('empty rooms are deleted only after their grace period', () => {
  assert.equal(planRoom('r1', room({ createdAt: NOW - 60 * 1000 }), { now: NOW, config }).action, 'none');
  assert.equal(planRoom('r1', room({ createdAt: NOW - 3 * MIN }), { now: NOW, config }).action, 'delete');
  assert.equal(planRoom('r1', room({ createdAt: NOW - 3 * MIN, emptyRoomRemovalDelaySec: 600 }), { now: NOW, config }).action, 'none');
});

test('room whose remaining members are all inactive is deleted with their mappings', () => {
  const r = room({ participants: { owner: {}, b: {} } });
  const presence = { owner: { lastSeen: NOW - 3 * MIN }, b: { lastSeen: NOW - 4 * MIN } };
  const plan = planRoom('r1', r, { presence, userRooms: { owner: 'r1', b: 'r1' }, now: NOW, config });
  assert.equal(plan.action, 'delete');
  assert.equal(plan.reason, 'all-inactive');
  assert.deepEqual(plan.updates, {
    'focusRooms/r1': null, 'roomMessages/r1': null, 'userRooms/owner': null, 'userRooms/b': null,
  });
});

test('completed rooms are deleted even while members are active', () => {
  const presence = { owner: { lastSeen: NOW } };
  for (const r of [room({ completed: true }), room({ status: 'completed' })]) {
    const plan = planRoom('r1', { ...r, participants: { owner: {} } }, { presence, userRooms: { owner: 'r1' }, now: NOW, config });
    assert.equal(plan.action, 'delete');
    assert.equal(plan.reason, 'completed');
    assert.deepEqual(plan.updates, { 'focusRooms/r1': null, 'roomMessages/r1': null, 'userRooms/owner': null });
  }
});

test('rooms whose timer ended are deleted after the grace period', () => {
  const presence = { owner: { lastSeen: NOW }, b: { lastSeen: NOW } };
  const opts = { presence, userRooms: { owner: 'r1', b: 'r1' }, now: NOW, config: { ...config, endedRoomRemovalDelaySec: 60 } };
  const withTimer = (endsAt) => room({ participants: { owner: {}, b: {} }, timer: { startedAt: endsAt - 600000, endsAt, duration: 600 } });

  assert.equal(planRoom('r1', withTimer(NOW + MIN), opts).action, 'none');
  assert.equal(planRoom('r1', withTimer(NOW - 30 * 1000), opts).action, 'none');
  const ended = planRoom('r1', withTimer(NOW - 2 * MIN), opts);
  assert.equal(ended.action, 'delete');
  assert.equal(ended.reason, 'timer-ended');
  assert.deepEqual(ended.updates, {
    'focusRooms/r1': null, 'roomMessages/r1': null, 'userRooms/owner': null, 'userRooms/b': null,
  });
});

test('scheduled rooms are not touched', () => {
  const r = room({ status: 'scheduled', participants: { owner: {} } });
  assert.equal(planRoom('r1', r, { presence: {}, now: NOW, config }).action, 'none');
});

test('planCleanup releases userRooms entries that point at missing rooms', () => {
  const { orphanUpdates } = planCleanup({
    rooms: { r1: room({ participants: { a: {} } }) },
    presence: { a: { lastSeen: NOW } },
    userRooms: { a: 'r1', b: 'deletedRoom' },
    now: NOW,
    config,
  });
  assert.deepEqual(orphanUpdates, { 'userRooms/b': null });
});

test('planCleanup deletes chats of rooms that no longer exist', () => {
  const { orphanUpdates } = planCleanup({
    rooms: { r1: room({ participants: { a: {} } }) },
    presence: { a: { lastSeen: NOW } },
    roomMessages: { r1: { m1: {} }, gone: { m1: {} } },
    now: NOW,
    config,
  });
  assert.deepEqual(orphanUpdates, { 'roomMessages/gone': null });
});

test('planActivation activates due scheduled rooms and skips dead ones', () => {
  const { activated, updates } = planActivation({
    rooms: {
      due: room({ status: 'scheduled', scheduledFor: NOW - 1000, duration: 60 }),
      later: room({ status: 'scheduled', scheduledFor: NOW + MIN }),
      stub: { status: 'scheduled', scheduledFor: NOW - 1000 },
    },
    now: NOW,
  });
  assert.deepEqual(activated, ['due']);
  assert.deepEqual(updates['focusRooms/due/timer'], { startedAt: NOW - 1000, endsAt: NOW - 1000 + 60000, duration: 60 });
});

test('runRoomCleanup removes dead rooms and frees removed members so they can join another room', async () => {
  const db = fakeDb({
    focusRooms: {
      stub: { completed: true },
      legacy: { name: 'Old', createdBy: 'x', participants: { x: { joinedAt: 1, displayName: 'X' } } },
      live: room({
        id: 'live',
        participants: {
          owner: { joinedAt: 1, displayName: 'O' },
          idle: { joinedAt: 1, displayName: 'I' },
        },
      }),
    },
    presence: { owner: { lastSeen: NOW }, idle: { lastSeen: NOW - 30 * MIN }, x: { lastSeen: NOW } },
    userRooms: { owner: 'live', idle: 'live', x: 'legacy', ghost: 'vanished' },
    roomMessages: {
      live: { m1: { id: 'm1', userId: 'owner', text: 'hi', timestamp: NOW } },
      legacy: { m1: { id: 'm1', userId: 'x', text: 'old', timestamp: NOW } },
      vanished: { m1: { id: 'm1', userId: 'ghost', text: 'orphan', timestamp: NOW } },
    },
  });

  const result = await runRoomCleanup(db, { now: NOW, config, log: silent });

  assert.deepEqual(Object.keys(db.data.focusRooms), ['live']);
  assert.deepEqual(Object.keys(db.data.focusRooms.live.participants), ['owner']);
  assert.deepEqual(db.data.userRooms, { owner: 'live' });
  assert.deepEqual(Object.keys(db.data.roomMessages), ['live']);
  assert.equal(result.deletedChats, 1);
  assert.deepEqual(result.deleted.sort(), ['legacy', 'stub']);
  assert.deepEqual(result.updated, ['live']);
  assert.equal(result.failed.length, 0);
});

test('runRoomCleanup keeps going when one room update fails', async () => {
  const db = fakeDb({ focusRooms: { a: { completed: true }, b: { completed: true } } });
  const realRef = db.ref.bind(db);
  let calls = 0;
  db.ref = (path) => {
    const r = realRef(path);
    if (path !== '/') return r;
    return { ...r, update: async (u) => { if (calls++ === 0) throw new Error('boom'); return r.update(u); } };
  };
  const result = await runRoomCleanup(db, { now: NOW, config, log: silent });
  assert.equal(result.failed.length, 1);
  assert.equal(result.deleted.length, 1);
});
