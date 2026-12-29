'use strict';

// Realtime Database security rules tests. Run against the emulator with `npm run test:rules`.

const { test, before, after, beforeEach, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require('@firebase/rules-unit-testing');
const { setLogLevel } = require('firebase/app');

// Denied writes are expected here; keep the SDK from logging a warning for each one
setLogLevel('error');

const PROJECT_ID = 'demo-timerapp';
const RULES = fs.readFileSync(path.join(__dirname, '..', 'infrastructure', 'database-rules.json'), 'utf8');

const OWNER = 'owner';
const MEMBER = 'member';
const STRANGER = 'stranger';

let env;

const now = () => Date.now();

function room(overrides = {}) {
  return {
    id: 'r1',
    name: 'Focus',
    createdBy: OWNER,
    creatorName: 'Owner',
    createdAt: now() - 60000,
    maxParticipants: 10,
    duration: 1500,
    status: 'active',
    completed: false,
    isPublic: true,
    timerType: 'single',
    currentStep: 0,
    participants: {
      [OWNER]: { joinedAt: now() - 60000, displayName: 'Owner' },
      [MEMBER]: { joinedAt: now() - 30000, displayName: 'Member' },
    },
    ...overrides,
  };
}

function message(id, userId, overrides = {}) {
  return { id, userId, text: 'hello', timestamp: now(), ...overrides };
}

const db = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).database();
const ref = (uid, p) => db(uid).ref(p);
const serverValue = async (p) => {
  let value;
  await env.withSecurityRulesDisabled(async (ctx) => {
    value = (await ctx.database().ref(p).get()).val();
  });
  return value;
};

before(async () => {
  const [host, port] = (process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9000').split(':');
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    database: { rules: RULES, host, port: Number(port) },
  });
});

after(async () => {
  if (env) await env.cleanup();
});

beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.database().ref('/').set({
      focusRooms: { r1: room() },
      roomMessages: { r1: { m1: message('m1', MEMBER) } },
      userRooms: { [OWNER]: 'r1', [MEMBER]: 'r1' },
      presence: { [OWNER]: { lastSeen: now() }, [MEMBER]: { lastSeen: now() } },
      users: { [OWNER]: { displayName: 'Owner', createdAt: now() } },
      stats: { activeUsers: 2 },
    });
  });
});

describe('focusRooms: reading', () => {
  test('any signed-in user can read rooms', async () => {
    await assertSucceeds(ref(STRANGER, 'focusRooms').get());
    await assertSucceeds(ref(MEMBER, 'focusRooms/r1').get());
  });

  test('logged-out users cannot read rooms', async () => {
    await assertFails(ref(null, 'focusRooms').get());
    await assertFails(ref(null, 'focusRooms/r1').get());
  });
});

describe('focusRooms: create and delete', () => {
  const newRoom = (createdBy, overrides = {}) => ({
    id: 'r2', name: 'New', createdBy, createdAt: now(), maxParticipants: 5, duration: 600,
    status: 'active', completed: false, isPublic: true, timerType: 'single', currentStep: 0, ...overrides,
  });

  test('a signed-in user can create a room they own', async () => {
    await assertSucceeds(ref(STRANGER, 'focusRooms/r2').set(newRoom(STRANGER)));
  });

  test('nobody can create a room in someone else\'s name', async () => {
    await assertFails(ref(STRANGER, 'focusRooms/r2').set(newRoom(OWNER)));
  });

  test('logged-out users cannot create rooms', async () => {
    await assertFails(ref(null, 'focusRooms/r2').set(newRoom('anon')));
  });

  test('a new room cannot contain other participants or unknown fields', async () => {
    await assertFails(ref(STRANGER, 'focusRooms/r2').set(newRoom(STRANGER, {
      participants: { [MEMBER]: { joinedAt: now(), displayName: 'M' } },
    })));
    await assertFails(ref(STRANGER, 'focusRooms/r2').set(newRoom(STRANGER, { junk: 'x' })));
    await assertFails(ref(STRANGER, 'focusRooms/r2').set(newRoom(STRANGER, { id: 'other' })));
  });

  test('an existing room cannot be overwritten, even by its owner', async () => {
    await assertFails(ref(STRANGER, 'focusRooms/r1').set(newRoom(STRANGER, { id: 'r1' })));
    await assertFails(ref(OWNER, 'focusRooms/r1').set(newRoom(OWNER, { id: 'r1' })));
  });

  test('the owner can delete the room together with its chat and their userRooms entry', async () => {
    await assertSucceeds(ref(OWNER, '/').update({
      'focusRooms/r1': null,
      'roomMessages/r1': null,
      [`userRooms/${OWNER}`]: null,
    }));
    assert.equal(await serverValue('focusRooms/r1'), null);
    assert.equal(await serverValue('roomMessages/r1'), null);
  });

  test('members, strangers and logged-out users cannot delete the room', async () => {
    await assertFails(ref(MEMBER, 'focusRooms/r1').remove());
    await assertFails(ref(STRANGER, 'focusRooms/r1').remove());
    await assertFails(ref(null, 'focusRooms/r1').remove());
  });

  test('the owner cannot release another member\'s userRooms entry', async () => {
    await assertFails(ref(OWNER, '/').update({ 'focusRooms/r1': null, [`userRooms/${MEMBER}`]: null }));
  });
});

describe('focusRooms: settings', () => {
  test('the owner can change settings', async () => {
    await assertSucceeds(ref(OWNER, 'focusRooms/r1').update({ name: 'Renamed', emptyRoomRemovalDelaySec: 300 }));
    await assertSucceeds(ref(OWNER, 'focusRooms/r1').update({ emptyRoomRemovalDelaySec: null }));
  });

  test('members, strangers and logged-out users cannot change settings', async () => {
    for (const uid of [MEMBER, STRANGER, null]) {
      await assertFails(ref(uid, 'focusRooms/r1').update({ name: 'Hijacked' }));
      await assertFails(ref(uid, 'focusRooms/r1/maxParticipants').set(100));
      await assertFails(ref(uid, 'focusRooms/r1/isPublic').set(false));
    }
  });

  test('ownership and identity fields cannot be changed', async () => {
    await assertFails(ref(OWNER, 'focusRooms/r1/createdBy').set(MEMBER));
    await assertFails(ref(MEMBER, 'focusRooms/r1/createdBy').set(MEMBER));
    await assertFails(ref(OWNER, 'focusRooms/r1/createdAt').set(1));
    await assertFails(ref(OWNER, 'focusRooms/r1/id').set('other'));
  });

  test('invalid values and unknown fields are rejected', async () => {
    await assertFails(ref(OWNER, 'focusRooms/r1/name').set(''));
    await assertFails(ref(OWNER, 'focusRooms/r1/name').set('x'.repeat(101)));
    await assertFails(ref(OWNER, 'focusRooms/r1/duration').set(43201));
    await assertFails(ref(OWNER, 'focusRooms/r1/status').set('hacked'));
    await assertFails(ref(OWNER, 'focusRooms/r1/junk').set(true));
  });

  test('a deleted room cannot be recreated as a stub (1.7)', async () => {
    await env.withSecurityRulesDisabled((ctx) => ctx.database().ref('focusRooms/r1').remove());
    await assertFails(ref(OWNER, 'focusRooms/r1/completed').set(true));
    await assertFails(ref(MEMBER, 'focusRooms/r1/completed').set(true));
    await assertFails(ref(MEMBER, 'focusRooms/r1/participants/member').set({ joinedAt: now(), displayName: 'M' }));
    assert.equal(await serverValue('focusRooms/r1'), null);
  });
});

describe('focusRooms: timer', () => {
  const start = () => {
    const t = now();
    return {
      timer: { startedAt: t, endsAt: t + 60000, duration: 60 },
      timerType: 'single',
      compositeTimer: null,
      currentStep: 0,
    };
  };

  test('the owner can start, extend and clear the timer', async () => {
    await assertSucceeds(ref(OWNER, 'focusRooms/r1').update(start()));
    const timer = await serverValue('focusRooms/r1/timer');
    await assertSucceeds(ref(OWNER, 'focusRooms/r1/timer').update({
      endsAt: timer.endsAt + 60000, duration: 120, extendedAt: now(),
    }));
    await assertSucceeds(ref(OWNER, 'focusRooms/r1').update({
      timer: { startedAt: now(), endsAt: now() + 100000, duration: 100, composite: true, startStep: 0 },
      timerType: 'composite',
      compositeTimer: { steps: [{ name: 'A', duration: 100, unit: 'sec' }] },
      currentStep: 0,
    }));
    await assertSucceeds(ref(OWNER, 'focusRooms/r1').update({ completed: true, timer: null }));
  });

  test('members, strangers and logged-out users cannot start or change the timer', async () => {
    for (const uid of [MEMBER, STRANGER, null]) {
      await assertFails(ref(uid, 'focusRooms/r1').update(start()));
      await assertFails(ref(uid, 'focusRooms/r1/timer').set(start().timer));
      await assertFails(ref(uid, 'focusRooms/r1/currentStep').set(1));
    }
  });

  test('members cannot end the room or clear its timer', async () => {
    await env.withSecurityRulesDisabled((ctx) => ctx.database().ref('focusRooms/r1').update(start()));
    await assertFails(ref(MEMBER, 'focusRooms/r1').update({ completed: true, timer: null }));
    await assertFails(ref(MEMBER, 'focusRooms/r1/timer').remove());
    await assertFails(ref(MEMBER, 'focusRooms/r1/timer/endsAt').set(now() + 3600000));
  });

  test('malformed timers are rejected', async () => {
    await assertFails(ref(OWNER, 'focusRooms/r1/timer').set({ startedAt: now() }));
    await assertFails(ref(OWNER, 'focusRooms/r1/timer').set({ startedAt: now(), endsAt: now() - 1000, duration: 60 }));
    await assertFails(ref(OWNER, 'focusRooms/r1/timer').set({ startedAt: now(), endsAt: now() + 1000, duration: 50000 }));
    await assertFails(ref(OWNER, 'focusRooms/r1/timer').set({ ...start().timer, junk: 1 }));
  });
});

describe('focusRooms: participants', () => {
  const me = (name = 'Me') => ({ joinedAt: now(), displayName: name });

  test('a signed-in user can add and remove themselves', async () => {
    await assertSucceeds(ref(STRANGER, `focusRooms/r1/participants/${STRANGER}`).set({ ...me(), avatarUrl: 'https://x/y.svg' }));
    await assertSucceeds(ref(STRANGER, `focusRooms/r1/participants/${STRANGER}`).remove());
    await assertSucceeds(ref(MEMBER, '/').update({
      [`focusRooms/r1/participants/${MEMBER}`]: null,
      [`userRooms/${MEMBER}`]: null,
    }));
  });

  test('nobody can add or remove someone else, including the owner', async () => {
    await assertFails(ref(STRANGER, `focusRooms/r1/participants/someone`).set(me()));
    await assertFails(ref(MEMBER, `focusRooms/r1/participants/${OWNER}`).remove());
    await assertFails(ref(OWNER, `focusRooms/r1/participants/${MEMBER}`).remove());
    await assertFails(ref(OWNER, 'focusRooms/r1/participants').set({ [OWNER]: me() }));
    await assertFails(ref(OWNER, 'focusRooms/r1').update({ participants: null }));
  });

  test('logged-out users cannot join', async () => {
    await assertFails(ref(null, 'focusRooms/r1/participants/anon').set(me()));
  });

  test('participant entries must have a valid shape', async () => {
    const p = `focusRooms/r1/participants/${STRANGER}`;
    await assertFails(ref(STRANGER, p).set({ joinedAt: now() }));
    await assertFails(ref(STRANGER, p).set({ joinedAt: 'yesterday', displayName: 'S' }));
    await assertFails(ref(STRANGER, p).set({ joinedAt: now(), displayName: '' }));
    await assertFails(ref(STRANGER, p).set({ joinedAt: now(), displayName: 'x'.repeat(101) }));
    await assertFails(ref(STRANGER, p).set({ ...me(), isAdmin: true }));
  });
});

describe('roomMessages', () => {
  const longText = (n) => 'x'.repeat(n);

  test('members can read the chat', async () => {
    await assertSucceeds(ref(MEMBER, 'roomMessages/r1').get());
    await assertSucceeds(ref(OWNER, 'roomMessages/r1').get());
  });

  test('strangers and logged-out users cannot read the chat', async () => {
    await assertFails(ref(STRANGER, 'roomMessages/r1').get());
    await assertFails(ref(STRANGER, 'roomMessages/r1/m1').get());
    await assertFails(ref(null, 'roomMessages/r1').get());
    await assertFails(ref(STRANGER, 'roomMessages').get());
  });

  test('a member loses access after leaving', async () => {
    await assertSucceeds(ref(MEMBER, `focusRooms/r1/participants/${MEMBER}`).remove());
    await assertFails(ref(MEMBER, 'roomMessages/r1').get());
    await assertFails(ref(MEMBER, 'roomMessages/r1/m9').set(message('m9', MEMBER)));
  });

  test('members can post messages under their own ID', async () => {
    await assertSucceeds(ref(MEMBER, 'roomMessages/r1/m2').set(message('m2', MEMBER)));
    await assertSucceeds(ref(OWNER, 'roomMessages/r1/m3').set(message('m3', OWNER, { text: longText(500) })));
  });

  test('strangers and logged-out users cannot post', async () => {
    await assertFails(ref(STRANGER, 'roomMessages/r1/m2').set(message('m2', STRANGER)));
    await assertFails(ref(null, 'roomMessages/r1/m2').set(message('m2', 'anon')));
  });

  test('members cannot post as someone else', async () => {
    await assertFails(ref(MEMBER, 'roomMessages/r1/m2').set(message('m2', OWNER)));
  });

  test('message text and timestamp are validated', async () => {
    await assertFails(ref(MEMBER, 'roomMessages/r1/m2').set(message('m2', MEMBER, { text: '' })));
    await assertFails(ref(MEMBER, 'roomMessages/r1/m2').set(message('m2', MEMBER, { text: longText(501) })));
    await assertFails(ref(MEMBER, 'roomMessages/r1/m2').set(message('m2', MEMBER, { text: 42 })));
    await assertFails(ref(MEMBER, 'roomMessages/r1/m2').set(message('m2', MEMBER, { timestamp: now() + 3600000 })));
    await assertFails(ref(MEMBER, 'roomMessages/r1/m2').set(message('m2', MEMBER, { timestamp: 'now' })));
    await assertFails(ref(MEMBER, 'roomMessages/r1/m2').set(message('other', MEMBER)));
    await assertFails(ref(MEMBER, 'roomMessages/r1/m2').set({ ...message('m2', MEMBER), extra: true }));
  });

  test('messages cannot be edited or deleted by members', async () => {
    await assertFails(ref(OWNER, 'roomMessages/r1/m1/text').set('edited'));
    await assertFails(ref(OWNER, 'roomMessages/r1/m1').set(message('m1', OWNER)));
    await assertFails(ref(MEMBER, 'roomMessages/r1/m1').set(message('m1', MEMBER, { text: 'edited' })));
    await assertFails(ref(MEMBER, 'roomMessages/r1/m1').remove());
    await assertFails(ref(MEMBER, 'roomMessages/r1').remove());
  });

  test('chat cannot be created for a room that does not exist', async () => {
    await assertFails(ref(MEMBER, 'roomMessages/nope/m1').set(message('m1', MEMBER)));
  });

  test('the old in-room messages path is no longer writable', async () => {
    await assertFails(ref(MEMBER, 'focusRooms/r1/messages/m2').set(message('m2', MEMBER)));
  });
});

describe('userRooms', () => {
  test('users can read and write only their own entry', async () => {
    await assertSucceeds(ref(STRANGER, `userRooms/${STRANGER}`).set('r1'));
    await assertSucceeds(ref(STRANGER, `userRooms/${STRANGER}`).get());
    await assertSucceeds(ref(STRANGER, `userRooms/${STRANGER}`).remove());
    await assertFails(ref(STRANGER, `userRooms/${MEMBER}`).get());
    await assertFails(ref(STRANGER, `userRooms/${MEMBER}`).set('r2'));
    await assertFails(ref(OWNER, `userRooms/${MEMBER}`).remove());
    await assertFails(ref(STRANGER, `userRooms/${STRANGER}`).set(123));
  });

  test('logged-out users have no access', async () => {
    await assertFails(ref(null, `userRooms/${MEMBER}`).get());
    await assertFails(ref(null, 'userRooms/anon').set('r1'));
  });
});

describe('presence', () => {
  test('signed-in users can read individual entries and write only their own', async () => {
    await assertSucceeds(ref(STRANGER, `presence/${MEMBER}`).get());
    await assertSucceeds(ref(STRANGER, `presence/${STRANGER}`).set({ lastSeen: now() }));
    await assertSucceeds(ref(STRANGER, `presence/${STRANGER}`).remove());
    await assertFails(ref(STRANGER, `presence/${MEMBER}`).set({ lastSeen: now() }));
    await assertFails(ref(STRANGER, `presence/${MEMBER}`).remove());
    await assertFails(ref(STRANGER, `presence/${STRANGER}`).set({ lastSeen: 'now' }));
    await assertFails(ref(STRANGER, `presence/${STRANGER}`).set({ online: true }));
  });

  test('the whole presence list cannot be read (3.6)', async () => {
    await assertFails(ref(STRANGER, 'presence').get());
    await assertFails(ref(MEMBER, 'presence').get());
  });

  test('logged-out users have no access', async () => {
    await assertFails(ref(null, 'presence').get());
    await assertFails(ref(null, `presence/${MEMBER}`).get());
    await assertFails(ref(null, 'presence/anon').set({ lastSeen: now() }));
  });
});

describe('stats', () => {
  test('signed-in users can read the active-user count (3.6)', async () => {
    const snap = await assertSucceeds(ref(STRANGER, 'stats/activeUsers').get());
    assert.equal(snap.val(), 2);
    await assertSucceeds(ref(STRANGER, 'stats').get());
  });

  test('nobody but the server can write stats', async () => {
    await assertFails(ref(STRANGER, 'stats/activeUsers').set(1000));
    await assertFails(ref(OWNER, 'stats/activeUsers').remove());
    await assertFails(ref(STRANGER, 'stats').set({ activeUsers: 0 }));
    await assertFails(ref(null, 'stats/activeUsers').set(1));
  });

  test('logged-out users cannot read stats', async () => {
    await assertFails(ref(null, 'stats/activeUsers').get());
  });
});

describe('users', () => {
  test('signed-in users can read profiles and write only their own', async () => {
    await assertSucceeds(ref(STRANGER, `users/${OWNER}`).get());
    await assertSucceeds(ref(STRANGER, `users/${STRANGER}`).set({ displayName: 'S', createdAt: now() }));
    await assertSucceeds(ref(STRANGER, `users/${STRANGER}`).update({ avatarUrl: 'https://x/y.svg', avatarSession: true }));
    await assertFails(ref(STRANGER, `users/${OWNER}`).set({ displayName: 'Hijacked' }));
    await assertFails(ref(STRANGER, `users/${OWNER}/displayName`).set('Hijacked'));
    await assertFails(ref(STRANGER, `users/${STRANGER}/displayName`).set(42));
  });

  test('logged-out users have no access', async () => {
    await assertFails(ref(null, `users/${OWNER}`).get());
    await assertFails(ref(null, 'users/anon').set({ displayName: 'A' }));
  });
});
