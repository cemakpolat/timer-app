import FirebaseService from '../services/firebase/FirebaseService';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/auth', () => ({
  getAuth: () => ({}),
  signInAnonymously: async () => ({ user: { uid: 'me' } }),
}));

// Minimal in-memory Realtime Database. `off` is deliberately a no-op so that only the
// unsubscribe function returned by onValue can detach a listener (as in the modular SDK).
vi.mock('firebase/database', () => {
  const state = { data: {}, listeners: [], writes: [], onDisconnectOps: [] };
  const split = (path) => String(path || '').split('/').filter(Boolean);
  const join = (...parts) => parts.flatMap(split).join('/');
  const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const getAt = (path) => {
    let node = state.data;
    for (const key of split(path)) {
      if (node === null || typeof node !== 'object' || !(key in node)) return null;
      node = node[key];
    }
    return clone(node);
  };
  const setAt = (path, value) => {
    const keys = split(path);
    if (keys.length === 0) { state.data = value === null ? {} : clone(value); return; }
    let node = state.data;
    const parents = [];
    for (const key of keys.slice(0, -1)) {
      if (node[key] === null || typeof node[key] !== 'object') node[key] = {};
      parents.push([node, key]);
      node = node[key];
    }
    const last = keys[keys.length - 1];
    if (value === null || value === undefined) delete node[last];
    else node[last] = clone(value);
    for (let i = parents.length - 1; i >= 0; i--) {
      const [parent, key] = parents[i];
      if (Object.keys(parent[key]).length === 0) delete parent[key];
    }
  };
  const snapshot = (path, val) => ({
    key: split(path).pop() || null,
    exists: () => val !== null && val !== undefined,
    val: () => clone(val),
    child: (k) => snapshot(join(path, k), val && typeof val === 'object' ? val[k] : null),
    forEach: (fn) => Object.keys(val || {}).forEach((k) => fn(snapshot(join(path, k), val[k]))),
  });
  const related = (a, b) => a === b || a === '' || b === '' || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
  const notify = (paths) => {
    state.listeners
      .filter((l) => paths.some((p) => related(l.path, p)))
      .forEach((l) => l.cb(snapshot(l.path, getAt(l.path))));
  };
  const write = (path, value) => {
    state.writes.push({ path, value: clone(value) });
    setAt(path, value);
  };
  const api = {
    getDatabase: () => ({}),
    ref: (db, path) => ({ path: join(path) }),
    get: async (r) => snapshot(r.path, getAt(r.path)),
    set: async (r, v) => { write(r.path, v); notify([r.path]); },
    remove: async (r) => { write(r.path, null); notify([r.path]); },
    update: async (r, obj) => {
      const paths = Object.keys(obj).map((k) => join(r.path, k));
      Object.keys(obj).forEach((k) => write(join(r.path, k), obj[k]));
      notify(paths);
    },
    runTransaction: async (r, fn) => {
      const next = fn(getAt(r.path));
      if (next === undefined) return { committed: false, snapshot: snapshot(r.path, getAt(r.path)) };
      write(r.path, next);
      notify([r.path]);
      return { committed: true, snapshot: snapshot(r.path, next) };
    },
    onValue: (r, cb, onCancel) => {
      const listener = { path: r.path, cb, onCancel };
      state.listeners.push(listener);
      cb(snapshot(r.path, getAt(r.path)));
      return () => { state.listeners = state.listeners.filter((l) => l !== listener); };
    },
    off: () => {},
    onDisconnect: (r) => ({
      remove: async () => { state.onDisconnectOps.push({ op: 'remove', path: r.path }); },
      cancel: async () => { state.onDisconnectOps.push({ op: 'cancel', path: r.path }); },
    }),
    serverTimestamp: () => Date.now(),
    __state: state,
    __reset: () => {
      state.data = {};
      state.listeners = [];
      state.writes = [];
      state.onDisconnectOps = [];
    },
    __setServer: (path, value) => { setAt(path, value); notify([join(path)]); },
    // Simulates the server revoking read access: the listener is cancelled and removed.
    __cancelListeners: (path) => {
      const cancelled = state.listeners.filter((l) => l.path === path);
      state.listeners = state.listeners.filter((l) => l.path !== path);
      cancelled.forEach((l) => l.onCancel && l.onCancel(new Error('permission_denied')));
    },
    __getServer: getAt,
  };
  return api;
});

// eslint-disable-next-line import/first
import * as fakeDb from 'firebase/database';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const realRoom = (overrides = {}) => ({
  name: 'Room', createdBy: 'someone', createdAt: 1, completed: false, status: 'active', participants: {}, ...overrides,
});

async function createService() {
  const service = new FirebaseService();
  await service.initialize({ projectId: 'test' });
  return service;
}

describe('FirebaseService rooms', () => {
  beforeEach(() => {
    fakeDb.__reset();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stops all room, message and timer callbacks after leaving a room (1.3)', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ maxParticipants: 5 }));
    const service = await createService();
    await service.joinFocusRoom('r1', 'me', { displayName: 'Me' });

    const onRoom = vi.fn();
    const onMessages = vi.fn();
    const onTimer = vi.fn();
    service.subscribeToFocusRoom('r1', onRoom);
    service.subscribeToMessages('r1', onMessages);
    service.subscribeToRoomTimer('r1', onTimer);

    await service.leaveFocusRoom('r1', 'me');
    onRoom.mockClear();
    onMessages.mockClear();
    onTimer.mockClear();

    fakeDb.__setServer('focusRooms/r1/timer', { startedAt: 1, endsAt: 2, duration: 1 });
    fakeDb.__setServer('roomMessages/r1/m1', { id: 'm1', text: 'hi', timestamp: 1 });
    fakeDb.__setServer('focusRooms/r1/name', 'Renamed');

    expect(onRoom).not.toHaveBeenCalled();
    expect(onMessages).not.toHaveBeenCalled();
    expect(onTimer).not.toHaveBeenCalled();
    expect(fakeDb.__state.listeners.filter((l) => l.path.startsWith('focusRooms/r1'))).toHaveLength(0);
  });

  it('detaches listeners through the returned unsubscribe functions', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom());
    const service = await createService();
    const onRoom = vi.fn();
    const onCount = vi.fn();
    const unsubRoom = service.subscribeToFocusRoom('r1', onRoom);
    const unsubCount = service.subscribeToActiveUsers(onCount);
    unsubRoom();
    unsubCount();
    onRoom.mockClear();
    onCount.mockClear();

    fakeDb.__setServer('focusRooms/r1/name', 'Changed');
    fakeDb.__setServer('presence/x', { lastSeen: Date.now() });

    expect(onRoom).not.toHaveBeenCalled();
    expect(onCount).not.toHaveBeenCalled();
  });

  it('does not recreate a deleted room when writing to it (1.7)', async () => {
    const service = await createService();

    await expect(service.sendMessage('gone', 'me', 'hello')).rejects.toThrow('Room not found');
    await expect(service.updateRoomSettings('gone', { name: 'x' })).rejects.toThrow('Room not found');

    expect(fakeDb.__getServer('focusRooms/gone')).toBeNull();
    expect(fakeDb.__getServer('roomMessages/gone')).toBeNull();
  });

  it('only lets the owner start the timer or change settings (1.12)', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ createdBy: 'owner' }));
    const service = await createService();
    const before = fakeDb.__state.writes.length;
    await expect(service.startRoomTimer('r1', 60)).rejects.toThrow('Only the room owner');
    await expect(service.updateRoomSettings('r1', { name: 'x' })).rejects.toThrow('Only the room owner');
    expect(fakeDb.__state.writes.length).toBe(before);
  });

  it('members never end a room; the owner removes it with its chat and only its own userRooms entry (1.12)', async () => {
    const t = Date.now();
    const timer = { startedAt: t - 120000, endsAt: t - 60000, duration: 60 };
    fakeDb.__setServer('focusRooms/r1', realRoom({
      createdBy: 'owner', timer, participants: { me: { joinedAt: 1, displayName: 'Me' } },
    }));
    const member = await createService();
    vi.useFakeTimers();
    await member.leaveFocusRoom('r1', 'me');
    vi.advanceTimersByTime(10 * 60 * 1000);
    vi.useRealTimers();
    await flush();
    expect(fakeDb.__state.writes.filter((w) => w.path.startsWith('focusRooms/r1') && w.path !== 'focusRooms/r1/participants/me')).toEqual([]);
    expect(fakeDb.__getServer('focusRooms/r1')).toMatchObject({ name: 'Room', timer });

    fakeDb.__reset();
    fakeDb.__setServer('focusRooms/r1', realRoom({ createdBy: 'me', participants: { me: { joinedAt: 1, displayName: 'Me' } } }));
    fakeDb.__setServer('roomMessages/r1/m1', { id: 'm1', userId: 'me', text: 'hi', timestamp: 1 });
    fakeDb.__setServer('userRooms/me', 'r1');
    fakeDb.__setServer('userRooms/other', 'r1');
    const owner = await createService();
    await owner.deleteFocusRoom('r1', 'me');
    expect(fakeDb.__getServer('focusRooms/r1')).toBeNull();
    expect(fakeDb.__getServer('roomMessages/r1')).toBeNull();
    expect(fakeDb.__getServer('userRooms/me')).toBeNull();
    expect(fakeDb.__getServer('userRooms/other')).toBe('r1');
  });

  it('keeps chat in roomMessages and validates message length (1.13, 1.14)', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ maxParticipants: 5 }));
    const service = await createService();
    await service.joinFocusRoom('r1', 'me', { displayName: 'Me' });
    const onMessages = vi.fn();
    service.subscribeToMessages('r1', onMessages);

    await service.sendMessage('r1', 'me', '  hello  ');
    const stored = Object.values(fakeDb.__getServer('roomMessages/r1'));
    expect(stored).toEqual([expect.objectContaining({ userId: 'me', text: 'hello' })]);
    expect(fakeDb.__getServer('focusRooms/r1/messages')).toBeNull();
    expect(onMessages).toHaveBeenLastCalledWith([expect.objectContaining({ text: 'hello' })]);

    await expect(service.sendMessage('r1', 'me', 'x'.repeat(501))).rejects.toThrow('too long');
    await expect(service.sendMessage('r1', 'me', '   ')).rejects.toThrow('empty');
    expect(Object.keys(fakeDb.__getServer('roomMessages/r1'))).toHaveLength(1);

    // Chat is detached before membership (and read access) is removed
    const realUpdate = service.firebase.update;
    let chatListenersDuringLeave = null;
    service.firebase.update = async (r, obj) => {
      if (Object.keys(obj).some((k) => k.endsWith('participants/me'))) {
        chatListenersDuringLeave = fakeDb.__state.listeners.filter((l) => l.path === 'roomMessages/r1').length;
      }
      return realUpdate(r, obj);
    };
    try {
      await service.leaveFocusRoom('r1', 'me');
    } finally {
      service.firebase.update = realUpdate;
    }
    expect(chatListenersDuringLeave).toBe(0);
  });

  it('never removes other members from the creator client (1.10)', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({
      createdBy: 'me',
      participants: { me: { joinedAt: 1 }, other: { joinedAt: 1 } },
    }));
    fakeDb.__setServer('userRooms/other', 'r1');
    // Presence of `other` is stale (> 2 minutes old)
    fakeDb.__setServer('presence/other', { lastSeen: 1 });
    const service = await createService();
    vi.useFakeTimers();
    service.subscribeToFocusRoom('r1', vi.fn());
    const drainMicrotasks = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
    await drainMicrotasks();
    for (let minute = 0; minute < 5; minute++) {
      vi.advanceTimersByTime(60 * 1000);
      await drainMicrotasks();
    }
    vi.useRealTimers();

    expect(fakeDb.__getServer('focusRooms/r1/participants/other')).not.toBeNull();
    expect(fakeDb.__getServer('userRooms/other')).toBe('r1');
    expect(fakeDb.__state.writes.some((w) => w.path.includes('other'))).toBe(false);
  });

  it('registers onDisconnect handlers and re-registers them after a reconnect (1.5)', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ maxParticipants: 5 }));
    const service = await createService();
    await service.joinFocusRoom('r1', 'me', { displayName: 'Me' });
    fakeDb.__setServer('.info/connected', true);
    await flush();

    const removed = () => fakeDb.__state.onDisconnectOps.filter((o) => o.op === 'remove').map((o) => o.path);
    expect(removed()).toEqual(expect.arrayContaining(['presence/me', 'focusRooms/r1/participants/me', 'userRooms/me']));

    // Connection drops; the server runs the onDisconnect handlers
    fakeDb.__setServer('.info/connected', false);
    fakeDb.__setServer('focusRooms/r1/participants/me', null);
    fakeDb.__setServer('userRooms/me', null);
    fakeDb.__setServer('presence/me', null);
    fakeDb.__state.onDisconnectOps.length = 0;

    fakeDb.__setServer('.info/connected', true);
    await flush();
    await flush();

    expect(removed()).toEqual(expect.arrayContaining(['presence/me', 'focusRooms/r1/participants/me', 'userRooms/me']));
    expect(fakeDb.__getServer('focusRooms/r1/participants/me')).toMatchObject({ displayName: 'Me' });
    expect(fakeDb.__getServer('userRooms/me')).toBe('r1');
    expect(fakeDb.__getServer('presence/me')).toEqual(expect.objectContaining({ lastSeen: expect.any(Number) }));
  });

  it('re-attaches the chat listener after the server removed and we restored membership', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ maxParticipants: 5 }));
    const service = await createService();
    await service.joinFocusRoom('r1', 'me', { displayName: 'Me' });
    const onMessages = vi.fn();
    service.subscribeToMessages('r1', onMessages);

    // While offline the server removes us; when we come back the chat listener is rejected
    fakeDb.__setServer('focusRooms/r1/participants/me', null);
    fakeDb.__cancelListeners('roomMessages/r1');
    await flush();
    await flush();

    expect(fakeDb.__getServer('focusRooms/r1/participants/me')).toMatchObject({ displayName: 'Me' });
    onMessages.mockClear();
    fakeDb.__setServer('roomMessages/r1/m1', { id: 'm1', text: 'back', timestamp: 1 });
    expect(onMessages).toHaveBeenLastCalledWith([expect.objectContaining({ text: 'back' })]);
  });

  it('does not re-attach chat after leaving the room', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ maxParticipants: 5 }));
    const service = await createService();
    await service.joinFocusRoom('r1', 'me', { displayName: 'Me' });
    const onMessages = vi.fn();
    service.subscribeToMessages('r1', onMessages);
    await service.leaveFocusRoom('r1', 'me');
    fakeDb.__cancelListeners('roomMessages/r1');
    await flush();

    expect(fakeDb.__getServer('focusRooms/r1/participants/me')).toBeNull();
    expect(fakeDb.__state.listeners.filter((l) => l.path === 'roomMessages/r1')).toHaveLength(0);
  });

  it('reschedules room removal when the owner extends the timer', async () => {
    const t = Date.now();
    fakeDb.__setServer('focusRooms/r1', realRoom({
      createdBy: 'me', participants: { me: { joinedAt: 1, displayName: 'Me' } },
    }));
    const service = await createService();
    service.config = { roomRemovalDelaySec: 30 };
    vi.useFakeTimers({ now: t });
    await service.startRoomTimer('r1', 60);
    await service.extendRoomTimer('r1', 5 * 60 * 1000);

    // Past the original end + delay: the room must survive
    await vi.advanceTimersByTimeAsync(91 * 1000);
    expect(fakeDb.__getServer('focusRooms/r1')).not.toBeNull();

    // Past the extended end + delay: the owner removes it
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(fakeDb.__getServer('focusRooms/r1')).toBeNull();
  });

  it('cancels room onDisconnect handlers when leaving', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ maxParticipants: 5 }));
    const service = await createService();
    await service.joinFocusRoom('r1', 'me', { displayName: 'Me' });
    await service.leaveFocusRoom('r1', 'me');
    await flush();

    const cancelled = fakeDb.__state.onDisconnectOps.filter((o) => o.op === 'cancel').map((o) => o.path);
    expect(cancelled).toEqual(expect.arrayContaining(['focusRooms/r1/participants/me', 'userRooms/me']));
    expect(service.activeRoomId).toBeNull();
  });

  it('writes a composite timer once for the whole sequence (1.11)', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ createdBy: 'me' }));
    const service = await createService();
    const steps = [
      { name: 'A', duration: 30, unit: 'sec' },
      { name: 'B', duration: 1, unit: 'min' },
      { name: 'C', duration: 10, unit: 'sec' },
    ];
    const before = fakeDb.__state.writes.length;
    await service.startRoomTimer('r1', 30, 'composite', { steps, currentStep: 0 });

    const timer = fakeDb.__getServer('focusRooms/r1/timer');
    expect(timer).toMatchObject({ composite: true, startStep: 0, duration: 100 });
    expect(timer.endsAt - timer.startedAt).toBe(100 * 1000);
    expect(fakeDb.__getServer('focusRooms/r1/currentStep')).toBe(0);
    // a single multi-path update (timer, timerType, compositeTimer, currentStep)
    expect(fakeDb.__state.writes.slice(before).map((w) => w.path).sort()).toEqual([
      'focusRooms/r1/compositeTimer',
      'focusRooms/r1/currentStep',
      'focusRooms/r1/timer',
      'focusRooms/r1/timerType',
    ]);
    service.cleanupTimers.forEach((id) => clearTimeout(id));
  });

  it('keeps valid phase ambience on composite steps and drops unknown media', async () => {
    fakeDb.__setServer('focusRooms/r1', realRoom({ createdBy: 'me' }));
    const service = await createService();
    const steps = [
      { name: 'Focus', duration: 50, unit: 'min', scene: 'deepWork', ambience: { video: 'builtin_fire', sound: 'Lo-fi Jazz Focus' } },
      { name: 'Coffee', duration: 5, unit: 'min', ambience: { image: 'https://evil.example/x.jpg', sound: 'None' } },
    ];
    await service.startRoomTimer('r1', 3300, 'composite', { steps, currentStep: 0 });

    const stored = fakeDb.__getServer('focusRooms/r1/compositeTimer/steps');
    expect(stored[0]).toMatchObject({ scene: 'deepWork', ambience: { video: 'builtin_fire', sound: 'Lo-fi Jazz Focus' } });
    expect(stored[1].ambience).toEqual({ sound: 'None' });
    service.cleanupTimers.forEach((id) => clearTimeout(id));
  });

  it('counts only real, non-completed rooms toward the 100-room limit (1.8)', async () => {
    const stubs = {};
    for (let i = 0; i < 120; i++) stubs[`stub${i}`] = { completed: true };
    for (let i = 0; i < 50; i++) stubs[`done${i}`] = realRoom({ status: 'completed' });
    fakeDb.__setServer('focusRooms', stubs);
    const service = await createService();
    await expect(service.createFocusRoom({ name: 'New' })).resolves.toMatchObject({ name: 'New' });

    const real = {};
    for (let i = 0; i < 100; i++) real[`real${i}`] = realRoom();
    fakeDb.__setServer('focusRooms', real);
    await expect(service.createFocusRoom({ name: 'Too many' })).rejects.toThrow('Maximum number of active rooms');
  });
});
