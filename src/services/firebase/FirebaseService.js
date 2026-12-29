import { IRealtimeService } from '../interfaces/IRealtimeService';
import { logger } from '../../utils/logger';
import { getCompositeTotalSec } from '../../utils/roomTimerSteps';
import { getTotalDurationSec } from '../../utils/duration';
import { STORAGE_KEYS } from '../../utils/constants';
import { countActiveRooms } from '../../utils/roomUtils';
import { initAppCheck } from './appCheck';
import { ACTIVE_USERS_PATH, normalizeActiveUsersCount } from '../../utils/presenceCount';

/**
 * Firebase implementation of IRealtimeService
 * Reads the server-maintained active-user count, real-time for rooms/chat
 *
 * Following SOLID principles:
 * - Single Responsibility: Only handles Firebase operations
 * - Open/Closed: Extends IRealtimeService interface
 * - Liskov Substitution: Can replace any IRealtimeService
 * - Dependency Inversion: Depends on abstraction (IRealtimeService)
 */
export const MAX_MESSAGE_LENGTH = 500;

class FirebaseService extends IRealtimeService {
  constructor() {
    super();
    this.db = null;
    this.auth = null;
    this.currentUserId = null;
    this.presenceInterval = null;
    // key -> Set of unsubscribe functions returned by onValue
    this.subscriptions = new Map();
    this.cleanupTimers = new Map(); // timers for scheduled room removals
    this.connectedUnsubscribe = null; // .info/connected listener
    this.activeRoomId = null; // room this client is a participant of (for onDisconnect)
    this.activeParticipantInfo = null;
    this.messageListeners = new Map(); // roomId -> chat listener state, so it can be re-attached
    this.config = {};
  }

  /**
   * Initialize Firebase with config
   * @param {Object} config - Firebase config object
   */
  async initialize(config) {
    try {
      const { initializeApp } = await import('firebase/app');
      const { getDatabase, ref, set, get, onValue, remove, serverTimestamp, runTransaction, update, onDisconnect } = await import('firebase/database');
      const { getAuth, signInAnonymously } = await import('firebase/auth');

      // Initialize Firebase
      const app = initializeApp(config);
      // App Check must be initialized before any other Firebase service is used
      this.appCheck = await initAppCheck(app);
      this.db = getDatabase(app);
      this.auth = getAuth(app);

      if (config && config.emulators) {
        const { connectDatabaseEmulator } = await import('firebase/database');
        const { connectAuthEmulator } = await import('firebase/auth');
        const [dbHost, dbPort] = config.emulators.database.split(':');
        connectDatabaseEmulator(this.db, dbHost, parseInt(dbPort, 10));
        connectAuthEmulator(this.auth, `http://${config.emulators.auth}`, { disableWarnings: true });
        logger.info('Using Firebase emulators', config.emulators);
      }

  // Store Firebase methods for later use
  this.firebase = { ref, set, get, onValue, remove, serverTimestamp, runTransaction, update, onDisconnect };
  // store config (e.g., roomRemovalDelaySec)
  this.config = config || {};

      // Sign in anonymously
      const userCredential = await signInAnonymously(this.auth);
      this.currentUserId = userCredential.user.uid;

      // Helpful debug logs for dev: print authenticated UID and project info
      try {
        logger.info('Firebase initialized successfully');
        logger.info('Firebase signed-in UID:', this.currentUserId);
        // If config contains projectId, print it to help debug rules vs project mismatch
        if (config && config.projectId) {
          logger.info('Firebase projectId:', config.projectId);
        }
      } catch (e) {
        // Ignore logging errors
      }
      // Ensure a simple user profile exists for this uid so we can display a friendly name
      try {
        const { ref, get, set } = this.firebase;
        const userRef = ref(this.db, `users/${this.currentUserId}`);
        const snap = await get(userRef);
        if (snap.exists()) {
          this.currentUserProfile = snap.val();
        } else {
          // Prefer a client-saved display name if available
          const stored = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEYS.USER_DISPLAY_NAME) : null;
          const displayName = stored || `User ${this.currentUserId.substr(0, 6)}`;
          await set(userRef, { displayName, createdAt: Date.now() });
          if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEYS.USER_DISPLAY_NAME, displayName);
          this.currentUserProfile = { displayName, createdAt: Date.now() };
        }
      } catch (e) {
        // Non-fatal: profile write/read failed
        logger.warn('User profile check/write failed', e);
      }
      return true;
    } catch (error) {
      logger.error('Firebase initialization failed:', error);
      throw error;
    }
  }

  /**
   * Get the active users count maintained by the server at stats/activeUsers
   * (single read of one number; the presence list is not readable by clients).
   */
  async getActiveUsersCount() {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, get } = this.firebase;
    const snapshot = await get(ref(this.db, ACTIVE_USERS_PATH));
    return normalizeActiveUsersCount(snapshot.exists() ? snapshot.val() : null);
  }

  /**
   * Get presence entries for a list of user IDs. Returns a map userId -> presence object or null.
   * Reads each presence/{uid} individually; the whole presence list is not readable.
   * @param {Array<string>} userIds
   */
  async getPresenceForUserIds(userIds = []) {
    if (!this.db) throw new Error('Service not initialized');
    const { ref, get } = this.firebase;
    const entries = await Promise.all(userIds.map(async (id) => {
      const snap = await get(ref(this.db, `presence/${id}`));
      return [id, snap.exists() ? snap.val() : null];
    }));
    return Object.fromEntries(entries);
  }

  /**
   * Update user presence (called periodically via heartbeat)
   * Uses simple timestamp update - very efficient
   */
  async updatePresence(userId = this.currentUserId, metadata = {}) {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, set } = this.firebase;
    const userPresenceRef = ref(this.db, `presence/${userId}`);

    await set(userPresenceRef, {
      lastSeen: Date.now(),
      ...metadata
    });
  }

  /**
   * Start automatic presence heartbeat
   * Calls updatePresence every 60 seconds
   */
  startPresenceHeartbeat(intervalMs = 60000, metadata = {}) {
    // Avoid leaking a previous interval when called more than once
    this.stopPresenceHeartbeat();
    this.enablePresenceTracking();

    // Initial update
    this.updatePresence(this.currentUserId, metadata).catch((e) => logger.warn('Presence update failed', e));

    // Setup interval
    this.presenceInterval = setInterval(() => {
      this.updatePresence(this.currentUserId, metadata).catch((e) => logger.warn('Presence update failed', e));
    }, intervalMs);
  }

  /**
   * Stop presence heartbeat
   */
  stopPresenceHeartbeat() {
    if (this.presenceInterval) {
      clearInterval(this.presenceInterval);
      this.presenceInterval = null;
    }
  }

  /**
   * Remove user presence
   */
  async removePresence(userId = this.currentUserId) {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, remove } = this.firebase;
    const userPresenceRef = ref(this.db, `presence/${userId}`);
    await remove(userPresenceRef);
  }

  /**
   * Listen to .info/connected and (re-)register onDisconnect handlers every time the
   * connection is (re-)established. Firebase clears onDisconnect handlers once they fire,
   * so they must be registered again after each reconnect.
   * Real departures (tab closed, network lost) are handled by the server via onDisconnect;
   * hidden tabs keep their presence.
   */
  enablePresenceTracking() {
    if (!this.db || this.connectedUnsubscribe) return;
    const { ref, onValue } = this.firebase;
    let wasConnected = false;
    this.connectedUnsubscribe = onValue(ref(this.db, '.info/connected'), (snapshot) => {
      if (!snapshot || snapshot.val() !== true) return;
      const isReconnect = wasConnected;
      wasConnected = true;
      this.registerDisconnectHandlers(isReconnect).catch((e) => logger.warn('Failed to register onDisconnect handlers', e));
    });
  }

  async registerDisconnectHandlers(isReconnect = false) {
    if (!this.db || !this.currentUserId) return;
    const { ref, onDisconnect } = this.firebase;
    const uid = this.currentUserId;

    await onDisconnect(ref(this.db, `presence/${uid}`)).remove();

    const roomId = this.activeRoomId;
    if (roomId) {
      await this.registerRoomDisconnectHandlers(roomId);
      // After a reconnect the server may already have removed our membership; restore it
      if (isReconnect) await this.restoreRoomMembership(roomId);
    }

    await this.updatePresence(uid);
  }

  async registerRoomDisconnectHandlers(roomId, uid = this.currentUserId) {
    const { ref, onDisconnect } = this.firebase;
    await onDisconnect(ref(this.db, `focusRooms/${roomId}/participants/${uid}`)).remove();
    await onDisconnect(ref(this.db, `userRooms/${uid}`)).remove();
  }

  async cancelRoomDisconnectHandlers(roomId, uid = this.currentUserId) {
    const { ref, onDisconnect } = this.firebase;
    await onDisconnect(ref(this.db, `focusRooms/${roomId}/participants/${uid}`)).cancel();
    await onDisconnect(ref(this.db, `userRooms/${uid}`)).cancel();
  }

  async restoreRoomMembership(roomId, uid = this.currentUserId) {
    const { ref, get, update } = this.firebase;
    const roomSnap = await get(ref(this.db, `focusRooms/${roomId}`));
    if (!roomSnap.exists()) {
      // Room is gone; stop tracking it
      if (this.activeRoomId === roomId) {
        this.activeRoomId = null;
        this.activeParticipantInfo = null;
      }
      return;
    }
    const room = roomSnap.val();
    if (!(room.participants && room.participants[uid])) {
      const updates = {};
      updates[`focusRooms/${roomId}/participants/${uid}`] = this.activeParticipantInfo
        || { joinedAt: Date.now(), displayName: `User ${uid.substr(0, 6)}` };
      updates[`userRooms/${uid}`] = roomId;
      await update(ref(this.db, '/'), updates);
    }
    this.reattachMessages(roomId);
  }

  /**
   * Re-attach a chat listener that the server cancelled (read access is lost while we are
   * not a member, e.g. after the server removed us during a disconnect).
   */
  reattachMessages(roomId) {
    const entry = this.messageListeners.get(roomId);
    if (entry && !entry.closed && !entry.detach) entry.attach();
  }

  /**
   * Track an unsubscribe function under a key so leaveFocusRoom/disconnect can detach it.
   * Returns an idempotent unsubscribe function.
   */
  trackSubscription(key, unsubscribe) {
    if (!this.subscriptions.has(key)) this.subscriptions.set(key, new Set());
    const set = this.subscriptions.get(key);
    let active = true;
    const wrapped = () => {
      if (!active) return;
      active = false;
      try { unsubscribe(); } catch (e) { logger.warn('Unsubscribe failed for', key, e); }
      set.delete(wrapped);
      if (set.size === 0 && this.subscriptions.get(key) === set) this.subscriptions.delete(key);
    };
    set.add(wrapped);
    return wrapped;
  }

  unsubscribeKey(key) {
    const set = this.subscriptions.get(key);
    if (!set) return;
    Array.from(set).forEach((unsub) => unsub());
    this.subscriptions.delete(key);
  }

  /**
   * Returns true when focusRooms/{roomId} exists. Used to avoid writes that would
   * recreate a stub of a room that was already deleted.
   */
  async roomExists(roomId) {
    const { ref, get } = this.firebase;
    const snap = await get(ref(this.db, `focusRooms/${roomId}`));
    return snap.exists();
  }

  /**
   * Deletes a room this client owns, together with its private chat and the owner's own
   * userRooms entry. Other members' userRooms entries are released by the Cloud Function.
   */
  async removeOwnedRoom(roomId, ownerId = this.currentUserId) {
    const { ref, update } = this.firebase;
    const updates = {};
    updates[`focusRooms/${roomId}`] = null;
    updates[`roomMessages/${roomId}`] = null;
    updates[`userRooms/${ownerId}`] = null;
    await update(ref(this.db, '/'), updates);
  }

  /**
   * Subscribe to the server-maintained active users count (stats/activeUsers).
   * Downloads a single number on each change instead of the whole presence list.
   */
  subscribeToActiveUsers(callback) {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, onValue } = this.firebase;
    const unsubscribe = onValue(ref(this.db, ACTIVE_USERS_PATH), (snapshot) => {
      callback(normalizeActiveUsersCount(snapshot.exists() ? snapshot.val() : null));
    });

    return this.trackSubscription('activeUsers', unsubscribe);
  }

  // === FOCUS ROOMS ===

  /**
   * Get list of active focus rooms
   */
  async getFocusRooms() {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, get } = this.firebase;
    const roomsRef = ref(this.db, 'focusRooms');
    const snapshot = await get(roomsRef);

    if (!snapshot.exists()) return [];

    const rooms = [];
    const now = Date.now();

    snapshot.forEach((childSnapshot) => {
      const room = { id: childSnapshot.key, ...childSnapshot.val() };

      // Only return active rooms (not completed and not expired)
      if (!room.completed && (!room.endsAt || room.endsAt > now)) {
        rooms.push(room);
      }
    });

    return rooms.sort((a, b) => b.createdAt - a.createdAt);
  }

  /**
   * Create a new focus room
   */
  async createFocusRoom(roomData) {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, set, get } = this.firebase;

    // Task 4: Check per-user limit (max 1 active room per user)
    const userRoomsRef = ref(this.db, `userRooms/${this.currentUserId}`);
    const userRoomsSnapshot = await get(userRoomsRef);
    if (userRoomsSnapshot.exists()) {
      // Defensive: check if the referenced room actually exists and is active
      const staleRoomId = userRoomsSnapshot.val();
      if (staleRoomId) {
        const staleRoomRef = ref(this.db, `focusRooms/${staleRoomId}`);
        const staleRoomSnap = await get(staleRoomRef);
        if (!staleRoomSnap.exists()) {
          // Room doesn't exist: clean up userRooms
          await set(userRoomsRef, null);
        } else {
          const roomData = staleRoomSnap.val();
          const isCompleted = roomData.completed;
          const participants = roomData.participants || {};
          const hasNoParticipants = Object.keys(participants).length === 0;
          const userIsParticipant = participants[this.currentUserId] !== undefined;
          
          if (isCompleted || hasNoParticipants || !userIsParticipant) {
            // Stale entry: room is completed, empty, or user is not a participant - clean up userRooms
            await set(userRoomsRef, null);
          } else {
            throw new Error('You already have an active room. Leave your current room before creating a new one.');
          }
        }
      } else {
        // Defensive: clean up null/invalid userRooms entry
        await set(userRoomsRef, null);
      }
    }

    // Task 4: Check global limit (max 100 active rooms)
    const focusRoomsRef = ref(this.db, `focusRooms`);
    const focusRoomsSnapshot = await get(focusRoomsRef);
    let activeRoomCount = 0;
    if (focusRoomsSnapshot.exists()) {
      // Count only real, not completed rooms (stubs and completed rooms are ignored)
      activeRoomCount = countActiveRooms(focusRoomsSnapshot.val());
    }
    if (activeRoomCount >= 100) {
      throw new Error('Maximum number of active rooms (100) has been reached. Please try again later.');
    }

    const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const roomRef = ref(this.db, `focusRooms/${roomId}`);

    const creatorName = roomData.creatorName || (this.currentUserProfile && this.currentUserProfile.displayName) || `User ${this.currentUserId?.substr?.(0,6) || ''}`;

    // Validate maximum session duration (12 hours = 43200 seconds)
    const MAX_DURATION_SEC = 43200; // 12 hours
    const roomDuration = roomData.duration || 1500;
    if (roomDuration > MAX_DURATION_SEC) {
      throw new Error(`Room duration cannot exceed 12 hours (${MAX_DURATION_SEC} seconds). Requested: ${roomDuration} seconds.`);
    }

    const now = Date.now();
    // Determine if room is scheduled (scheduledFor is in the future)
    const scheduledFor = roomData.scheduledFor || null;
    const isScheduled = scheduledFor && scheduledFor > now;

    // Normalize compositeTimer shape if caller provided exercises
    let compositeTimerNormalized = null;
    if (roomData.compositeTimer) {
      if (roomData.compositeTimer.steps) {
        // Ensure all steps have defined values (no undefined)
        compositeTimerNormalized = {
          ...roomData.compositeTimer,
          steps: roomData.compositeTimer.steps.map(step => ({
            name: step.name || 'Unnamed Step',
            duration: step.duration || 60,
            unit: (step.unit === 'seconds' || step.unit === 'sec') ? 'sec' : (step.unit || 'min'),
            type: step.type || 'work',
            color: step.color || '#3b82f6',
            accent: step.accent || step.color || '#3b82f6'
          }))
        };
      } else if (roomData.compositeTimer.exercises) {
        compositeTimerNormalized = {
          ...roomData.compositeTimer,
          steps: roomData.compositeTimer.exercises.map(ex => ({
            name: ex.name || 'Unnamed Exercise',
            duration: ex.duration || 60,
            unit: (ex.unit === 'seconds' || ex.unit === 'sec') ? 'sec' : (ex.unit || 'min'),
            type: ex.type || 'work',
            color: ex.color || '#3b82f6',
            accent: ex.accent || ex.color || '#3b82f6'
          }))
        };
      }
    }

    const room = {
      id: roomId,
      name: roomData.name || 'Focus Room',
      tag: roomData.tag || 'other',
      createdBy: this.currentUserId,
      creatorName,
      createdAt: now, // Store as timestamp (number) for consistency with presence system
      maxParticipants: roomData.maxParticipants || 10,
      duration: roomData.duration || 1500, // 25 min default
      // Phase 2a: Room scheduling
      scheduledFor: scheduledFor || null,
      status: isScheduled ? 'scheduled' : 'active', // 'scheduled', 'active', 'completed'
      // Optional per-room empty-room removal delay (in seconds). If provided, this overrides service/env defaults.
      emptyRoomRemovalDelaySec: typeof roomData.emptyRoomRemovalDelaySec === 'number' ? roomData.emptyRoomRemovalDelaySec : undefined,
      // Ambient music configuration persisted from client
      ambientSound: roomData.ambientSound || null,
      ambientAutoStart: !!roomData.ambientAutoStart,
      participants: {},
      timerStartedAt: null,
      timerEndsAt: null,
      completed: false,
      isPublic: roomData.isPublic !== false,
      // Store composite timer data if provided
      compositeTimer: compositeTimerNormalized || null,
      timerType: roomData.timerType || (compositeTimerNormalized ? 'composite' : 'single'),
      currentStep: 0
    };

    await set(roomRef, room);
    return room;
  }

  /**
   * Join a focus room
   */
  async joinFocusRoom(roomId, userId = this.currentUserId, userInfo = {}) {
    if (!this.db) throw new Error('Service not initialized');
    const { ref, set, get, runTransaction } = this.firebase;

    const roomRef = ref(this.db, `focusRooms/${roomId}`);
    const snapshot = await get(roomRef);

    if (!snapshot.exists()) {
      throw new Error('Room not found');
    }

    const room = snapshot.val();
    const participantCount = Object.keys(room.participants || {}).length;

    // Check if room is scheduled and time hasn't arrived yet
    if (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor) {
      throw new Error('This room is scheduled for ' + new Date(room.scheduledFor).toLocaleString() + '. You cannot join until the scheduled time.');
    }

    if (participantCount >= room.maxParticipants) {
      throw new Error('Room is full');
    }

    // Use a transaction on userRooms/{userId} to claim this user atomically
    const userRoomsRef = ref(this.db, `userRooms/${userId}`);

    let txResult;
    try {
      txResult = await runTransaction(userRoomsRef, (current) => {
        // If user not in any room, claim this room
        if (current === null || current === undefined) return roomId;
        // If already in same room, keep it
        if (current === roomId) return roomId;
        // Otherwise abort (return undefined cancels the transaction)
        return;
      });
    } catch (err) {
      // Convert Firebase permission errors to a clearer message
      if (err && err.code && (err.code === 'PERMISSION_DENIED' || (err.message && err.message.toLowerCase().includes('permission_denied')))) {
        throw new Error('Permission denied: update your Realtime Database rules to allow authenticated writes to userRooms (see docs/FIREBASE.md). Also ensure Anonymous Auth is enabled.');
      }
      throw err;
    }

    if (!txResult.committed) {
      const existing = txResult.snapshot ? txResult.snapshot.val() : null;
      if (existing && existing !== roomId) {
        throw new Error('User already in another room');
      }
      throw new Error('Failed to claim userRooms entry');
    }

    // Now add the participant entry. If this fails, roll back the userRooms claim.
    const participantRef = ref(this.db, `focusRooms/${roomId}/participants/${userId}`);
    try {
      // Try to include any existing avatar from the user's profile
      const userRef = ref(this.db, `users/${userId}`);
      const userSnap = await get(userRef);
      let avatarUrl = null;
      if (userSnap.exists()) {
        const profile = userSnap.val();
        avatarUrl = profile.avatarUrl || null;
      }

      // If no avatar exists, generate a session avatar using DiceBear and mark it as a session avatar
      if (!avatarUrl) {
        try {
          avatarUrl = await this.setUserAvatarFromSeed(userId, true);
        } catch (e) {
          // non-fatal, continue without avatar
          logger.warn('Failed to generate session avatar:', e);
          avatarUrl = null;
        }
      }

      const participantInfo = {
        joinedAt: Date.now(),
        displayName: userInfo.displayName || `User ${userId.substr(0, 6)}`,
        avatarUrl,
        ...userInfo
      };
      await set(participantRef, participantInfo);
      if (userId === this.currentUserId) {
        this.activeRoomId = roomId;
        this.activeParticipantInfo = participantInfo;
        // Remove our membership server-side if this client really goes away
        this.registerRoomDisconnectHandlers(roomId, userId)
          .catch((e) => logger.warn('Failed to register room onDisconnect handlers', e));
        this.enablePresenceTracking();
      }
      // If a scheduled cleanup/removal exists for this room (eg. room was empty), cancel it because someone re-joined
      if (this.cleanupTimers.has(roomId)) {
        clearTimeout(this.cleanupTimers.get(roomId));
        this.cleanupTimers.delete(roomId);
        logger.info(`Cancelled scheduled removal for room ${roomId} because a participant re-joined`);
      }
    } catch (err) {
      // Rollback userRooms
      try { await set(userRoomsRef, null); } catch (e) { logger.error('Rollback failed', e); }
      if (err && err.code && (err.code === 'PERMISSION_DENIED' || (err.message && err.message.toLowerCase().includes('permission_denied')))) {
        throw new Error('Permission denied when adding participant: ensure Realtime DB rules allow authenticated users to write to focusRooms/{roomId}/participants/{userId} and that Anonymous Auth is enabled.');
      }
      throw err;
    }

    return { ...room, id: roomId };
  }

  /**
   * Leave a focus room
   */
  async leaveFocusRoom(roomId, userId = this.currentUserId) {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, update } = this.firebase;

    // Chat is readable only by members, so stop listening before the membership is removed
    if (userId === this.currentUserId) this.unsubscribeKey(`messages_${roomId}`);

    // Remove both participant entry and userRooms mapping atomically
    const rootRef = ref(this.db, '/');
    const updates = {};
    updates[`focusRooms/${roomId}/participants/${userId}`] = null;
    updates[`userRooms/${userId}`] = null;

    try {
      await update(rootRef, updates);
      if (userId === this.currentUserId) {
        if (this.activeRoomId === roomId) {
          this.activeRoomId = null;
          this.activeParticipantInfo = null;
        }
        this.cancelRoomDisconnectHandlers(roomId, userId)
          .catch((e) => logger.warn('Failed to cancel room onDisconnect handlers', e));
      }
    } catch (err) {
      if (err && err.code && (err.code === 'PERMISSION_DENIED' || (err.message && err.message.toLowerCase().includes('permission_denied')))) {
        throw new Error('Permission denied when leaving room: ensure Realtime DB rules allow the user to remove their participant and userRooms entries.');
      }
      throw err;
    }
    // If this user had a session avatar (generated for the room), remove it
    try {
      await this.removeSessionAvatar(userId);
    } catch (e) {
      // non-fatal
      logger.warn('Failed to remove session avatar:', e);
    }
    // After leaving, check if the room now has zero participants; if so and there's a timer, schedule removal after 2 minutes
    try {
      const { ref, get } = this.firebase;
      const roomRef = ref(this.db, `focusRooms/${roomId}`);
      const snap = await get(roomRef);
      if (snap.exists()) {
        const room = snap.val();
        const participants = room.participants || {};
        const participantsCount = Object.keys(participants).length;
        // Only the owner may delete a room; for everyone else the scheduled Cloud Function cleans up
        if (participantsCount === 0 && room.timer && room.createdBy === this.currentUserId) {
          // Determine delay. Priority: room.emptyRoomRemovalDelaySec -> config.emptyRoomRemovalDelaySec -> config.roomRemovalDelaySec -> REACT_APP_EMPTY_ROOM_REMOVAL_DELAY_SEC -> REACT_APP_ROOM_REMOVAL_DELAY_SEC -> default 120 sec
          const cfg = this.config || {};
          const envEmpty = parseInt(import.meta.env.REACT_APP_EMPTY_ROOM_REMOVAL_DELAY_SEC || '', 10);
          const envRoom = parseInt(import.meta.env.REACT_APP_ROOM_REMOVAL_DELAY_SEC || '', 10);
          // Prefer a per-room override if the room defines emptyRoomRemovalDelaySec
          const delaySec = (typeof room.emptyRoomRemovalDelaySec === 'number' && room.emptyRoomRemovalDelaySec)
            || (typeof cfg.emptyRoomRemovalDelaySec === 'number' && cfg.emptyRoomRemovalDelaySec)
            || cfg.roomRemovalDelaySec
            || envEmpty
            || envRoom
            || 120;
          const delayMs = delaySec * 1000;
          if (this.cleanupTimers.has(roomId)) {
            clearTimeout(this.cleanupTimers.get(roomId));
            this.cleanupTimers.delete(roomId);
          }
          logger.info(`Room ${roomId} has no participants but a timer; scheduling removal in ${delayMs}ms`);
          const timeoutId = setTimeout(async () => {
            try {
              logger.info(`Scheduled empty-room removal executing for ${roomId} by ${this.currentUserId}`);
              // Fetch latest room state
              const latestSnap = await get(roomRef);
              if (!latestSnap.exists()) return;
              const latestRoom = latestSnap.val();
              const latestParticipants = latestRoom.participants || {};
              if (Object.keys(latestParticipants).length === 0) {
                if (latestRoom.createdBy === this.currentUserId) {
                  await this.removeOwnedRoom(roomId);
                  logger.info(`Empty room ${roomId} removed by creator ${this.currentUserId}`);
                }
              } else {
                logger.info(`Empty-room removal aborted for ${roomId}: participants re-joined`);
              }
            } catch (err) {
              logger.error('Failed scheduled empty-room removal:', err);
            } finally {
              this.cleanupTimers.delete(roomId);
            }
          }, delayMs);
          this.cleanupTimers.set(roomId, timeoutId);
        }
      }
    } catch (e) {
      logger.warn('Post-leave room check failed:', e);
    }

    // Detach every listener for this room's messages and timer so the user who left gets no more updates.
    // Room-level listeners are detached too; callers that still want the room in a list re-subscribe.
    [`room_${roomId}`, `messages_${roomId}`, `timer_${roomId}`].forEach((key) => this.unsubscribeKey(key));
    logger.info(`User ${userId} left room ${roomId}. Subscriptions remaining:`, this.subscriptions.size);
  }

  /**
   * Subscribe to focus room updates
   * Removing inactive members is done server-side (Cloud Function); clients only remove themselves.
   */
  subscribeToFocusRoom(roomId, callback) {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, onValue } = this.firebase;
    const roomRef = ref(this.db, `focusRooms/${roomId}`);

    const unsubscribe = onValue(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        callback({ id: roomId, ...snapshot.val() });
      } else {
        callback(null);
      }
    });

    return this.trackSubscription(`room_${roomId}`, unsubscribe);
  }

  /**
   * Send a message to a focus room. Messages live in roomMessages/{roomId}, which only members
   * of the room can read or write (see infrastructure/database-rules.json).
   */
  async sendMessage(roomId, userId = this.currentUserId, message) {
    if (!this.db) throw new Error('Service not initialized');

    const text = typeof message === 'string' ? message.trim() : '';
    if (text.length === 0) throw new Error('Message is empty');
    if (text.length > MAX_MESSAGE_LENGTH) throw new Error(`Message is too long (max ${MAX_MESSAGE_LENGTH} characters)`);

    if (!(await this.roomExists(roomId))) throw new Error('Room not found');

    const { ref, set } = this.firebase;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const messageRef = ref(this.db, `roomMessages/${roomId}/${messageId}`);

    await set(messageRef, {
      id: messageId,
      userId,
      text,
      timestamp: Date.now()
    });
  }

  /**
   * Subscribe to room messages
   */
  subscribeToMessages(roomId, callback) {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, onValue } = this.firebase;
    const messagesRef = ref(this.db, `roomMessages/${roomId}`);
    const MAX_REATTACH_ATTEMPTS = 3;

    const entry = { closed: false, detach: null, attempts: 0 };
    entry.attach = () => {
      entry.detach = onValue(messagesRef, (snapshot) => {
        entry.attempts = 0;
        const messages = [];
        if (snapshot.exists()) {
          snapshot.forEach((childSnapshot) => {
            messages.push(childSnapshot.val());
          });
        }
        messages.sort((a, b) => a.timestamp - b.timestamp);
        callback(messages);
      }, (error) => {
        // Access is revoked when we are no longer a member (left, removed or room deleted)
        logger.warn(`Chat listener for room ${roomId} cancelled:`, error && error.message);
        entry.detach = null;
        if (entry.closed) return;
        if (this.activeRoomId === roomId && entry.attempts < MAX_REATTACH_ATTEMPTS) {
          // Still in the room from our side (e.g. removed by the server while offline):
          // restore membership, which re-attaches this listener.
          entry.attempts += 1;
          this.restoreRoomMembership(roomId).catch((e) => logger.warn('Failed to restore room membership for chat', e));
          return;
        }
        callback([]);
      });
    };
    entry.attach();
    this.messageListeners.set(roomId, entry);

    return this.trackSubscription(`messages_${roomId}`, () => {
      entry.closed = true;
      if (entry.detach) entry.detach();
      entry.detach = null;
      if (this.messageListeners.get(roomId) === entry) this.messageListeners.delete(roomId);
    });
  }

  /**
   * Start room timer
   */
  async startRoomTimer(roomId, duration, timerType = 'timer', timerData = null) {
    if (!this.db) throw new Error('Service not initialized');

    // Defensive normalization: accept `timerData` in either { steps: [...] } or { exercises: [...] } shape
    if (timerType === 'composite' && timerData && !timerData.steps && timerData.exercises) {
      try {
        timerData.steps = timerData.exercises.map(ex => ({
          name: ex.name || 'Unnamed Exercise',
          duration: ex.duration || 60,
          unit: (ex.unit === 'seconds' || ex.unit === 'sec') ? 'sec' : (ex.unit || 'min'),
          type: ex.type || 'work',
          color: ex.color || '#3b82f6',
          accent: ex.accent || ex.color || '#3b82f6'
        }));
      } catch (e) {
        // If normalization fails, leave timerData as-is and let later checks fail cleanly
        // Only log if in development
        if (import.meta.env.DEV) {
          console.warn('Failed to normalize composite timerData.exercises -> steps', e);
        }
      }
    }

    // Validate maximum session duration (12 hours = 43200 seconds)
    const MAX_DURATION_SEC = 43200; // 12 hours
    if (duration > MAX_DURATION_SEC) {
      throw new Error(`Timer duration cannot exceed 12 hours (${MAX_DURATION_SEC} seconds). Requested: ${duration} seconds.`);
    }

    // For composite timers, also validate total duration
    if (timerType === 'composite' && timerData?.steps) {
      const totalDurationSec = getTotalDurationSec(timerData.steps);
      
      if (totalDurationSec > MAX_DURATION_SEC) {
        throw new Error(`Composite timer total duration cannot exceed 12 hours (${MAX_DURATION_SEC} seconds). Total: ${totalDurationSec} seconds.`);
      }
    } else if (timerType === 'composite' && timerData?.exercises) {
      const totalDurationSec = getTotalDurationSec(timerData.exercises);
      
      if (totalDurationSec > MAX_DURATION_SEC) {
        throw new Error(`Composite timer total duration cannot exceed 12 hours (${MAX_DURATION_SEC} seconds). Total: ${totalDurationSec} seconds.`);
      }
    }

    const { ref, get, update } = this.firebase;

    // Check if room is scheduled and time hasn't arrived yet
    const roomRef = ref(this.db, `focusRooms/${roomId}`);
    const roomSnapshot = await get(roomRef);
    if (!roomSnapshot.exists()) {
      throw new Error('Room not found');
    }
    const room = roomSnapshot.val();
    if (room.createdBy !== this.currentUserId) {
      throw new Error('Only the room owner can start the timer');
    }
    if (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor) {
      throw new Error('This room is scheduled for ' + new Date(room.scheduledFor).toLocaleString() + '. You cannot start the timer until the scheduled time.');
    }

    // Composite timers are written once for the whole sequence; every client derives the
    // current step from startedAt + step durations (see utils/roomTimerSteps), so nobody
    // has to write to the room when a step ends.
    const now = Date.now();
    const compositeItems = timerType === 'composite' && timerData ? (timerData.steps || timerData.exercises || []) : [];
    const isComposite = compositeItems.length > 0;
    const startStep = isComposite ? Math.min(Math.max(0, timerData.currentStep || 0), compositeItems.length - 1) : 0;
    const timerDuration = isComposite ? getCompositeTotalSec(compositeItems, startStep) : duration;

    const timer = {
      startedAt: now,
      endsAt: now + (timerDuration * 1000),
      duration: timerDuration
    };
    if (isComposite) {
      timer.composite = true;
      timer.startStep = startStep;
    }

    const roomUpdate = { timer, timerType };
    if (timerType === 'composite' && timerData) {
      roomUpdate.compositeTimer = timerData;
      roomUpdate.currentStep = startStep;
    } else {
      roomUpdate.compositeTimer = null;
      roomUpdate.currentStep = 0;
    }
    await update(roomRef, roomUpdate);
    this.scheduleRoomRemoval(roomId, timer.endsAt);
  }

  /**
   * Remove the owner's room once its timer has ended plus the configured delay.
   * Replaces any removal already scheduled for the room.
   * @param {string} roomId
   * @param {number} endsAt - timer end time in ms
   */
  scheduleRoomRemoval(roomId, endsAt) {
    try {
      const delaySec = (this.config && this.config.roomRemovalDelaySec) || parseInt(import.meta.env.REACT_APP_ROOM_REMOVAL_DELAY_SEC || '30', 10);
      const totalMs = Math.max(0, endsAt - Date.now()) + delaySec * 1000;
      if (this.cleanupTimers.has(roomId)) {
        clearTimeout(this.cleanupTimers.get(roomId));
      }
      const timeoutId = setTimeout(async () => {
        try {
          // Double-check room still exists and timer ended
          const { get, ref } = this.firebase;
          const snap = await get(ref(this.db, `focusRooms/${roomId}`));
          if (!snap.exists()) return;
          const room = snap.val();
          // Only the owner removes the room; if the owner is gone the Cloud Function does it
          if (room.createdBy === this.currentUserId && room.timer && room.timer.endsAt && room.timer.endsAt <= Date.now()) {
            await this.removeOwnedRoom(roomId);
            logger.info(`Room ${roomId} removed after timeout by creator`);
          }
        } catch (err) {
          logger.error('Failed to auto-remove room:', err);
        } finally {
          if (this.cleanupTimers.get(roomId) === timeoutId) this.cleanupTimers.delete(roomId);
        }
      }, totalMs);
      this.cleanupTimers.set(roomId, timeoutId);
    } catch (e) {
      logger.error('Failed to schedule room removal:', e);
    }
  }

  /**
   * Extend room timer by the specified duration (in milliseconds)
   * Only the room owner can extend the timer
   * @param {string} roomId
   * @param {number} extensionMs - milliseconds to add to the timer (max 30 min)
   */
  async extendRoomTimer(roomId, extensionMs) {
    if (!this.db) throw new Error('Service not initialized');
    const { ref, get, update } = this.firebase;

    // Max extension: 30 minutes
    const MAX_EXTENSION_MS = 30 * 60 * 1000;
    if (extensionMs > MAX_EXTENSION_MS) {
      throw new Error(`Extension exceeds maximum of 30 minutes (got ${Math.floor(extensionMs / 1000 / 60)} min)`);
    }

    // Verify current user is the room owner
    const roomRef = ref(this.db, `focusRooms/${roomId}`);
    const snap = await get(roomRef);
    if (!snap.exists()) throw new Error('Room not found');

    const room = snap.val();
    if (room.createdBy !== this.currentUserId) {
      throw new Error('Only the room owner can extend the timer');
    }

    if (!room.timer || !room.timer.endsAt) {
      throw new Error('Timer not started');
    }

    // Check that total duration won't exceed 12 hours
    const MAX_TOTAL_DURATION_SEC = 43200; // 12 hours
    const currentDuration = room.timer.duration || 0;
    const newTotalDuration = currentDuration + extensionMs / 1000;
    
    if (newTotalDuration > MAX_TOTAL_DURATION_SEC) {
      throw new Error(`Total timer duration cannot exceed 12 hours (${MAX_TOTAL_DURATION_SEC} seconds). Current: ${Math.floor(currentDuration)}s, Extension would make: ${Math.floor(newTotalDuration)}s.`);
    }

    // Extend the timer
    const newEndsAt = room.timer.endsAt + extensionMs;
    const newDuration = room.timer.duration + extensionMs / 1000;

    const timerRef = ref(this.db, `focusRooms/${roomId}/timer`);
    await update(timerRef, {
      endsAt: newEndsAt,
      duration: newDuration,
      extendedAt: Date.now()
    });
    this.scheduleRoomRemoval(roomId, newEndsAt);

    logger.info(`Room ${roomId} timer extended by ${extensionMs}ms to ${new Date(newEndsAt).toISOString()}`);
  }

  /**
   * Delete a room manually. Only allowed for the creator when there are no other joiners.
   * @param {string} roomId
   * @param {string} requesterId
   */
  async deleteFocusRoom(roomId, requesterId = this.currentUserId) {
    if (!this.db) throw new Error('Service not initialized');
    const { ref, get } = this.firebase;
    const roomRef = ref(this.db, `focusRooms/${roomId}`);
    const snap = await get(roomRef);
    if (!snap.exists()) throw new Error('Room not found');
    const room = snap.val();
    const participants = room.participants || {};
    const participantCount = Object.keys(participants).length;

    // Allow deletion only if requester is creator and there are no other joiners
    if (room.createdBy !== requesterId) {
      throw new Error('Only the room creator can delete this room');
    }
    // If only creator is present or no participants, allow deletion
    if (participantCount <= 1 && (!participants || Object.keys(participants).every(id => id === requesterId))) {
      // Only our own userRooms entry is cleared; the Cloud Function releases anyone else's
      await this.removeOwnedRoom(roomId, requesterId);
      // clear any scheduled cleanup
      if (this.cleanupTimers.has(roomId)) {
        clearTimeout(this.cleanupTimers.get(roomId));
        this.cleanupTimers.delete(roomId);
      }
      return true;
    }

    throw new Error('Cannot delete room: there are other participants');
  }

  /**
   * Update room settings (partial update). Caller should be authorized (creator typically).
   * @param {string} roomId
   * @param {Object} updates - partial fields to update under focusRooms/{roomId}
   */
  async updateRoomSettings(roomId, updates = {}) {
    if (!this.db) throw new Error('Service not initialized');
    const { ref, get, update } = this.firebase;
    try {
      const roomRef = ref(this.db, `focusRooms/${roomId}`);
      const snap = await get(roomRef);
      if (!snap.exists()) throw new Error('Room not found');
      if (snap.val().createdBy !== this.currentUserId) throw new Error('Only the room owner can change room settings');
      // update at the room ref to apply partial updates
      await update(roomRef, updates);
      return true;
    } catch (err) {
      if (err && err.code && (err.code === 'PERMISSION_DENIED' || (err.message && err.message.toLowerCase().includes('permission_denied')))) {
        throw new Error('Permission denied when updating room settings: ensure your Realtime DB rules allow the room creator to update room metadata.');
      }
      throw err;
    }
  }

  /**
   * Fetch a user's profile (displayName etc.)
   * @param {string} uid
   */
  async getUserProfile(uid) {
    if (!this.db) throw new Error('Service not initialized');
    const { ref, get } = this.firebase;
    const userRef = ref(this.db, `users/${uid}`);
    const snap = await get(userRef);
    return snap.exists() ? snap.val() : null;
  }

  /**
   * Generate and set a DiceBear avatar URL for the user. If isSession is true,
   * mark avatarSession=true so it can be removed when the user leaves.
   * Returns the avatarUrl string.
   */
  async setUserAvatarFromSeed(seed, isSession = false) {
    if (!this.db) throw new Error('Service not initialized');
    const { ref, set, get } = this.firebase;
    const uid = this.currentUserId || seed;

    // Use the seed (prefer numeric uid, fallback to provided string)
    const avatarSeed = encodeURIComponent(String(seed || uid));
    // DiceBear identicon SVG URL (public service) - SVG is fine for <img>
    const avatarUrl = `https://api.dicebear.com/8.x/identicon/svg?seed=${avatarSeed}`;

    const userRef = ref(this.db, `users/${uid}`);
    // Write avatar url and optional session flag
    const payload = { avatarUrl };
    if (isSession) payload.avatarSession = true;

    await set(userRef, { ...((await get(userRef)).val() || {}), ...payload });
    return avatarUrl;
  }

  /**
   * If the user's profile has avatarSession === true, remove avatarUrl and avatarSession.
   */
  async removeSessionAvatar(uid = this.currentUserId) {
    if (!this.db) throw new Error('Service not initialized');
    const { ref, get, set } = this.firebase;
    const userRef = ref(this.db, `users/${uid}`);
    const snap = await get(userRef);
    if (!snap.exists()) return false;
    const profile = snap.val();
    if (profile.avatarSession) {
      const newProfile = { ...profile };
      delete newProfile.avatarUrl;
      delete newProfile.avatarSession;
      await set(userRef, newProfile);
      return true;
    }
    return false;
  }

  /**
   * Subscribe to room timer
   */
  subscribeToRoomTimer(roomId, callback) {
    if (!this.db) throw new Error('Service not initialized');

    const { ref, onValue } = this.firebase;
    const timerRef = ref(this.db, `focusRooms/${roomId}/timer`);

    const unsubscribe = onValue(timerRef, (snapshot) => {
      callback(snapshot.exists() ? snapshot.val() : null);
    });

    return this.trackSubscription(`timer_${roomId}`, unsubscribe);
  }

  /**
   * Cleanup and disconnect
   */
  async disconnect() {
    // Stop heartbeat
    this.stopPresenceHeartbeat();

    // Remove presence
    await this.removePresence();

    // Unsubscribe from all
    Array.from(this.subscriptions.keys()).forEach((key) => this.unsubscribeKey(key));
    this.subscriptions.clear();
    if (this.connectedUnsubscribe) {
      this.connectedUnsubscribe();
      this.connectedUnsubscribe = null;
    }

    logger.info('Firebase service disconnected');
  }
}

export default FirebaseService;
