'use strict';

/**
 * Pure planning logic for the scheduled Cloud Functions.
 * Nothing here talks to Firebase directly; callers pass in plain data (or an injectable db).
 */

const DEFAULT_CONFIG = Object.freeze({
  // A member whose presence.lastSeen is older than this is removed from the room.
  staleThresholdMs: 300000,
  // A room is deleted when none of its remaining members was seen within this window.
  presenceInactiveThresholdMs: 120000,
  // Grace period before an empty room is deleted (rooms can override via emptyRoomRemovalDelaySec).
  emptyRoomRemovalDelaySec: 120,
  // Grace period after a room's timer has ended before the room is deleted. Normally the owner's
  // browser deletes it sooner; this covers owners who closed the tab.
  endedRoomRemovalDelaySec: 60,
});

function toMillis(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value === 'string' && value.length > 0) {
    const asNumber = Number(value);
    if (Number.isFinite(asNumber)) return asNumber;
    return new Date(value).getTime();
  }
  return NaN;
}

/**
 * A room is "dead" when it is not a fully created room: it is not an object, or it lacks a valid
 * createdAt, a name or a creator. Such stubs (e.g. `{ completed: true }` written to an already
 * deleted room) are never usable and must be removed.
 */
function isDeadRoom(room) {
  if (!room || typeof room !== 'object' || Array.isArray(room)) return true;
  if (!Number.isFinite(toMillis(room.createdAt))) return true;
  if (typeof room.name !== 'string' || room.name.length === 0) return true;
  if (typeof room.createdBy !== 'string' || room.createdBy.length === 0) return true;
  return false;
}

function isCompletedRoom(room) {
  return !!room && (room.completed === true || room.status === 'completed');
}

/** Rooms that count toward the global room limit: fully created and not completed. */
function isRealRoom(room) {
  return !isDeadRoom(room) && !isCompletedRoom(room);
}

function countRealRooms(rooms) {
  return Object.values(rooms || {}).filter(isRealRoom).length;
}

function emptyRoomDelayMs(room, config) {
  const own = room && room.emptyRoomRemovalDelaySec;
  const sec = (typeof own === 'number' && own > 0) ? own : config.emptyRoomRemovalDelaySec;
  return sec * 1000;
}

function lastSeenOf(presence, uid) {
  const entry = presence && presence[uid];
  const lastSeen = entry && entry.lastSeen;
  return typeof lastSeen === 'number' ? lastSeen : 0;
}

/**
 * Adds `userRooms/<uid> = null` for each uid whose mapping points at roomId, so a member who no
 * longer belongs to the room can join another one. Mappings to other rooms are left alone.
 */
function releaseUserRooms(updates, uids, roomId, userRooms) {
  for (const uid of uids) {
    if (userRooms && userRooms[uid] === roomId) {
      updates[`userRooms/${uid}`] = null;
    }
  }
}

/**
 * Decides what to do with a single room.
 * Returns { action: 'delete' | 'update' | 'none', reason, updates, removedMembers }.
 * `updates` is a multi-path update relative to the database root, without overlapping paths.
 */
function planRoom(roomId, room, { presence = {}, userRooms = {}, now, config = DEFAULT_CONFIG }) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const isObject = !!room && typeof room === 'object';
  const participantIds = (isObject && room.participants && typeof room.participants === 'object')
    ? Object.keys(room.participants)
    : [];

  const deleteRoom = (reason) => {
    const updates = { [`focusRooms/${roomId}`]: null, [`roomMessages/${roomId}`]: null };
    releaseUserRooms(updates, participantIds, roomId, userRooms);
    if (isObject && typeof room.createdBy === 'string') {
      releaseUserRooms(updates, [room.createdBy], roomId, userRooms);
    }
    return { action: 'delete', reason, updates, removedMembers: participantIds };
  };

  if (isDeadRoom(room)) return deleteRoom('dead');

  // Scheduled rooms are left untouched until activateScheduledRooms makes them active.
  if (room.status === 'scheduled') {
    return { action: 'none', reason: 'scheduled', updates: {}, removedMembers: [] };
  }

  // Members can no longer end a room themselves (only the owner may write to it), so the server
  // removes finished rooms.
  if (isCompletedRoom(room)) return deleteRoom('completed');
  const endsAt = room.timer && typeof room.timer === 'object' ? room.timer.endsAt : undefined;
  if (typeof endsAt === 'number' && now - endsAt > cfg.endedRoomRemovalDelaySec * 1000) {
    return deleteRoom('timer-ended');
  }

  const stale = participantIds.filter((uid) => (now - lastSeenOf(presence, uid)) > cfg.staleThresholdMs);
  const remaining = participantIds.filter((uid) => !stale.includes(uid));

  if (remaining.length === 0) {
    const ageMs = now - toMillis(room.createdAt);
    if (ageMs > emptyRoomDelayMs(room, cfg)) return deleteRoom('empty');
  } else {
    const anyActive = remaining.some((uid) => (now - lastSeenOf(presence, uid)) < cfg.presenceInactiveThresholdMs);
    if (!anyActive) return deleteRoom('all-inactive');
  }

  if (stale.length === 0) {
    return { action: 'none', reason: 'active', updates: {}, removedMembers: [] };
  }

  const updates = {};
  for (const uid of stale) {
    updates[`focusRooms/${roomId}/participants/${uid}`] = null;
  }
  releaseUserRooms(updates, stale, roomId, userRooms);
  if (stale.includes(room.createdBy)) {
    updates[`focusRooms/${roomId}/ownerDisconnected`] = true;
  }
  return { action: 'update', reason: 'stale-members', updates, removedMembers: stale };
}

/**
 * Plans the cleanup of all rooms plus userRooms entries and chats (roomMessages) that belong to
 * rooms which no longer exist.
 * Returns { rooms: [{ roomId, ...planRoom() }], orphanUpdates }.
 *
 * userRooms and roomMessages must be read BEFORE rooms: both are only written while their room
 * exists, so any entry in those earlier snapshots whose room is missing from the later rooms
 * snapshot is orphaned.
 */
function planCleanup({ rooms = {}, presence = {}, userRooms = {}, roomMessages = {}, now, config = DEFAULT_CONFIG }) {
  const safeRooms = rooms || {};
  const plans = [];
  for (const [roomId, room] of Object.entries(safeRooms)) {
    const plan = planRoom(roomId, room, { presence, userRooms, now, config });
    if (plan.action !== 'none') plans.push({ roomId, ...plan });
  }

  const orphanUpdates = {};
  for (const [uid, roomId] of Object.entries(userRooms || {})) {
    if (typeof roomId !== 'string' || !Object.prototype.hasOwnProperty.call(safeRooms, roomId)) {
      orphanUpdates[`userRooms/${uid}`] = null;
    }
  }
  for (const roomId of Object.keys(roomMessages || {})) {
    if (!Object.prototype.hasOwnProperty.call(safeRooms, roomId)) {
      orphanUpdates[`roomMessages/${roomId}`] = null;
    }
  }

  return { rooms: plans, orphanUpdates };
}

/**
 * Plans activation of scheduled rooms whose start time has arrived. Dead rooms are skipped so the
 * activation never writes into a stub.
 */
function planActivation({ rooms = {}, now }) {
  const updates = {};
  const activated = [];
  for (const [roomId, room] of Object.entries(rooms || {})) {
    if (isDeadRoom(room)) continue;
    if (room.status === 'scheduled' && room.scheduledFor && room.scheduledFor <= now) {
      const duration = room.duration || 1500;
      updates[`focusRooms/${roomId}/status`] = 'active';
      updates[`focusRooms/${roomId}/timer`] = {
        startedAt: room.scheduledFor,
        endsAt: room.scheduledFor + (duration * 1000),
        duration,
      };
      activated.push(roomId);
    }
  }
  return { updates, activated };
}

async function readValue(db, path) {
  const snap = await db.ref(path).get();
  return snap.exists() ? snap.val() : null;
}

/**
 * Runs the room cleanup against a database (anything exposing ref(path).get() and ref('/').update()).
 * Each room's updates are applied separately so one failure doesn't block the others.
 */
async function runRoomCleanup(db, { now = Date.now(), config = DEFAULT_CONFIG, retry = (fn) => fn(), log = console } = {}) {
  const userRooms = (await retry(() => readValue(db, 'userRooms'))) || {};
  const roomMessages = (await retry(() => readValue(db, 'roomMessages'))) || {};
  const rooms = (await retry(() => readValue(db, 'focusRooms'))) || {};
  const presence = (await retry(() => readValue(db, 'presence'))) || {};

  const plan = planCleanup({ rooms, presence, userRooms, roomMessages, now, config });
  const result = { deleted: [], updated: [], releasedUserRooms: 0, deletedChats: 0, failed: [] };

  for (const p of plan.rooms) {
    try {
      await retry(() => db.ref('/').update(p.updates));
      if (p.action === 'delete') result.deleted.push(p.roomId);
      else result.updated.push(p.roomId);
      result.releasedUserRooms += Object.keys(p.updates).filter((k) => k.startsWith('userRooms/')).length;
      log.log(`Room ${p.roomId}: ${p.action} (${p.reason}); removed members: [${p.removedMembers.join(', ')}]`);
    } catch (e) {
      result.failed.push(p.roomId);
      log.error(`Failed to clean up room ${p.roomId}:`, e);
    }
  }

  const orphanKeys = Object.keys(plan.orphanUpdates);
  if (orphanKeys.length > 0) {
    try {
      await retry(() => db.ref('/').update(plan.orphanUpdates));
      result.releasedUserRooms += orphanKeys.filter((k) => k.startsWith('userRooms/')).length;
      result.deletedChats += orphanKeys.filter((k) => k.startsWith('roomMessages/')).length;
    } catch (e) {
      log.error('Failed to remove orphaned userRooms/roomMessages entries:', e);
    }
  }

  log.log(`Room cleanup: ${Object.keys(rooms).length} rooms, deleted ${result.deleted.length}, updated ${result.updated.length}, released ${result.releasedUserRooms} userRooms entries, deleted ${result.deletedChats} orphaned chats, failed ${result.failed.length}`);
  return result;
}

module.exports = {
  DEFAULT_CONFIG,
  toMillis,
  isDeadRoom,
  isCompletedRoom,
  isRealRoom,
  countRealRooms,
  planRoom,
  planCleanup,
  planActivation,
  runRoomCleanup,
};
