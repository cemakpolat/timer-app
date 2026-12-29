/**
 * A "real" room has the fields every created room gets and is not completed.
 * Stub entries (e.g. a lone `completed` flag written after deletion) are ignored.
 */
export function isRealRoom(room) {
  if (!room || typeof room !== 'object') return false;
  if (room.createdAt === undefined || room.createdAt === null) return false;
  if (!room.name || !room.createdBy) return false;
  return room.completed !== true && room.status !== 'completed';
}

export function countActiveRooms(rooms) {
  if (!rooms || typeof rooms !== 'object') return 0;
  return Object.values(rooms).filter(isRealRoom).length;
}
