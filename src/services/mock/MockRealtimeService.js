import { IRealtimeService } from '../interfaces/IRealtimeService';
import { logger } from '../../utils/logger';
import { getCompositeTotalSec } from '../../utils/roomTimerSteps';
import { countActivePresence } from '../../utils/presenceCount';

/**
 * Mock implementation for testing without Firebase
 * Uses localStorage and simulates real-time with intervals
 */
class MockRealtimeService extends IRealtimeService {
  constructor() {
    super();
    this.currentUserId = `user_${Math.random().toString(36).substr(2, 9)}`;
    this.listeners = new Map();

    // Initialize with mock data
    this.initMockData();
  }

  initMockData() {
    // Mock rooms
    const mockRooms = [
      {
        id: 'room1',
        name: 'Deep Work Session',
        tag: 'work',
        createdBy: 'user_alice',
        createdAt: Date.now() - 300000,
        maxParticipants: 10,
        duration: 1500,
        participants: {
          user_alice: { displayName: 'Alice', joinedAt: Date.now() - 300000 },
          user_bob: { displayName: 'Bob', joinedAt: Date.now() - 200000 },
          user_charlie: { displayName: 'Charlie', joinedAt: Date.now() - 100000 }
        },
        timer: {
          startedAt: Date.now() - 180000,
          endsAt: Date.now() + 1320000,
          duration: 1500
        },
        completed: false,
        isPublic: true
      },
      {
        id: 'room2',
        name: 'Coffee Break',
        tag: 'other',
        createdBy: 'user_david',
        createdAt: Date.now() - 600000,
        maxParticipants: 5,
        duration: 300,
        participants: {
          user_david: { displayName: 'David', joinedAt: Date.now() - 600000 },
          user_eve: { displayName: 'Eve', joinedAt: Date.now() - 500000 }
        },
        timer: {
          startedAt: Date.now() - 30000,
          endsAt: Date.now() + 270000,
          duration: 300
        },
        completed: false,
        isPublic: true
      },
      {
        id: 'room3',
        name: 'Evening Workout',
        tag: 'fitness',
        createdBy: 'user_frank',
        createdAt: Date.now() - 120000,
        maxParticipants: 10,
        duration: 1800,
        participants: {
          user_frank: { displayName: 'Frank', joinedAt: Date.now() - 120000 }
        },
        timer: null,
        completed: false,
        isPublic: true
      }
    ];

    localStorage.setItem('mockRooms', JSON.stringify(mockRooms));
    // Chat lives outside the room record, like roomMessages/{roomId} in Firebase
    localStorage.setItem('mockRoomMessages', JSON.stringify({
      room1: [
        { id: 'msg1', userId: 'user_alice', text: 'Let\'s stay focused everyone!', timestamp: Date.now() - 180000 },
        { id: 'msg2', userId: 'user_bob', text: '👍 Ready to work', timestamp: Date.now() - 170000 },
        { id: 'msg3', userId: 'user_charlie', text: 'Same here! 💪', timestamp: Date.now() - 160000 }
      ],
      room2: [
        { id: 'msg4', userId: 'user_david', text: 'Quick break before the next session', timestamp: Date.now() - 30000 },
        { id: 'msg5', userId: 'user_eve', text: 'Perfect timing!', timestamp: Date.now() - 25000 }
      ]
    }));
    localStorage.setItem('mockPresence', JSON.stringify({
      [this.currentUserId]: { lastSeen: Date.now() }
    }));
    // userRooms mapping for mock atomic checks
    const mockUserRooms = {
      user_alice: 'room1',
      user_bob: 'room1',
      user_charlie: 'room1',
      user_david: 'room2',
      user_eve: 'room2',
      user_frank: 'room3'
    };
    localStorage.setItem('mockUserRooms', JSON.stringify(mockUserRooms));
  }

  async initialize(config) {
    logger.info('Mock service initialized (no Firebase needed)');
    return true;
  }

  /**
   * Mirrors the server-maintained stats/activeUsers count: active mock presence entries plus a
   * fixed number of simulated users.
   */
  async getActiveUsersCount() {
    return this.computeActiveUsers();
  }

  computeActiveUsers() {
    if (this.simulatedActiveUsers === undefined) {
      this.simulatedActiveUsers = Math.floor(Math.random() * 50) + 10;
    }
    const presence = JSON.parse(localStorage.getItem('mockPresence') || '{}');
    return countActivePresence(presence) + this.simulatedActiveUsers;
  }

  async updatePresence(userId = this.currentUserId, metadata = {}) {
    const presence = JSON.parse(localStorage.getItem('mockPresence') || '{}');
    presence[userId] = { lastSeen: Date.now(), ...metadata };
    localStorage.setItem('mockPresence', JSON.stringify(presence));
    this.notifyListeners('activeUsers', this.computeActiveUsers());
  }

  async removePresence(userId = this.currentUserId) {
    const presence = JSON.parse(localStorage.getItem('mockPresence') || '{}');
    delete presence[userId];
    localStorage.setItem('mockPresence', JSON.stringify(presence));
    this.notifyListeners('activeUsers', this.computeActiveUsers());
  }

  /**
   * Return presence entries for the provided user IDs
   * @param {Array<string>} userIds
   */
  async getPresenceForUserIds(userIds = []) {
    const presence = JSON.parse(localStorage.getItem('mockPresence') || '{}');
    const result = {};
    userIds.forEach((id) => {
      if (presence[id]) result[id] = presence[id];
      else result[id] = null;
    });
    return result;
  }

  subscribeToActiveUsers(callback) {
    // Like onValue on stats/activeUsers: current value now, then on every change
    callback(this.computeActiveUsers());
    if (!this.listeners.has('activeUsers')) {
      this.listeners.set('activeUsers', []);
    }
    this.listeners.get('activeUsers').push(callback);

    return () => {
      const listeners = this.listeners.get('activeUsers') || [];
      const index = listeners.indexOf(callback);
      if (index > -1) listeners.splice(index, 1);
    };
  }

  startPresenceHeartbeat(intervalMs = 60000) {
    this.stopPresenceHeartbeat();
    this.updatePresence();
    this.heartbeatInterval = setInterval(() => {
      this.updatePresence();
    }, intervalMs);
  }

  stopPresenceHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  // === FOCUS ROOMS ===

  async getFocusRooms() {
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
    return rooms.filter(r => !r.completed);
  }

  async createFocusRoom(roomData) {
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');

    const room = {
      id: `room_${Date.now()}`,
      name: roomData.name || 'Focus Room',
      createdBy: this.currentUserId,
      createdAt: Date.now(),
      maxParticipants: roomData.maxParticipants || 10,
      duration: roomData.duration || 1500,
      participants: {},
      timer: null,
      completed: false,
      isPublic: roomData.isPublic !== false,
      // ambient sound configuration persisted from client
      ambientSound: roomData.ambientSound || null,
      ambientAutoStart: !!roomData.ambientAutoStart,
      timerType: roomData.timerType || 'single',
      compositeTimer: roomData.compositeTimer || null,
      currentStep: 0
    };

    rooms.push(room);
    localStorage.setItem('mockRooms', JSON.stringify(rooms));

    this.notifyListeners('rooms', rooms);
    return room;
  }

  async joinFocusRoom(roomId, userId = this.currentUserId, userInfo = {}) {
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
    const room = rooms.find(r => r.id === roomId);

    if (!room) throw new Error('Room not found');

    // Check if room is scheduled and time hasn't arrived yet
    if (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor) {
      throw new Error('This room is scheduled for ' + new Date(room.scheduledFor).toLocaleString() + '. You cannot join until the scheduled time.');
    }

    const mockUserRooms = JSON.parse(localStorage.getItem('mockUserRooms') || '{}');

    // Server-side-ish check: ensure user not in another room
    if (mockUserRooms[userId] && mockUserRooms[userId] !== roomId) {
      throw new Error('User already in another room');
    }

    const participantCount = Object.keys(room.participants).length;
    if (participantCount >= room.maxParticipants) {
      throw new Error('Room is full');
    }

    // Claim userRooms
    mockUserRooms[userId] = roomId;
    localStorage.setItem('mockUserRooms', JSON.stringify(mockUserRooms));

    room.participants[userId] = {
      joinedAt: Date.now(),
      displayName: userInfo.displayName || `User ${userId.substr(0, 6)}`,
      ...userInfo
    };

    localStorage.setItem('mockRooms', JSON.stringify(rooms));
    this.notifyListeners(`room_${roomId}`, room);

    return room;
  }

  async leaveFocusRoom(roomId, userId = this.currentUserId) {
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
    const room = rooms.find(r => r.id === roomId);

    if (room && room.participants[userId]) {
      delete room.participants[userId];
      localStorage.setItem('mockRooms', JSON.stringify(rooms));
      this.notifyListeners(`room_${roomId}`, room);
    }

    // Remove userRooms mapping
    const mockUserRooms = JSON.parse(localStorage.getItem('mockUserRooms') || '{}');
    if (mockUserRooms[userId]) {
      delete mockUserRooms[userId];
      localStorage.setItem('mockUserRooms', JSON.stringify(mockUserRooms));
    }
    // If room becomes empty, remove it after mock delay
    try {
      const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
      const room = rooms.find(r => r.id === roomId);
      if (room) {
        const participantsCount = Object.keys(room.participants || {}).length;
        if (participantsCount === 0) {
          const delaySec = parseInt(localStorage.getItem('mockRoomRemovalDelaySec') || '30', 10);
          setTimeout(() => {
            const rooms2 = JSON.parse(localStorage.getItem('mockRooms') || '[]');
            const idx = rooms2.findIndex(r => r.id === roomId);
            if (idx > -1) {
              rooms2.splice(idx, 1);
              localStorage.setItem('mockRooms', JSON.stringify(rooms2));
              this.deleteRoomMessages(roomId);
              this.notifyListeners(`room_${roomId}`, null);
            }
          }, delaySec * 1000);
        }
      }
    } catch (e) {}
  }

  async deleteFocusRoom(roomId, requesterId = this.currentUserId) {
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
    const room = rooms.find(r => r.id === roomId);

    if (!room) throw new Error('Room not found');

    // Check if requester is the creator
    if (room.createdBy !== requesterId) {
      throw new Error('Only the room creator can delete this room');
    }

    // Remove the room
    const updatedRooms = rooms.filter(r => r.id !== roomId);
    localStorage.setItem('mockRooms', JSON.stringify(updatedRooms));
    this.deleteRoomMessages(roomId);

    // Remove userRooms mapping for all participants
    const mockUserRooms = JSON.parse(localStorage.getItem('mockUserRooms') || '{}');
    Object.keys(room.participants || {}).forEach(userId => {
      if (mockUserRooms[userId] === roomId) {
        delete mockUserRooms[userId];
      }
    });
    localStorage.setItem('mockUserRooms', JSON.stringify(mockUserRooms));

    // Notify listeners
    this.notifyListeners(`room_${roomId}`, null);
    this.notifyListeners('rooms', updatedRooms);

    return { success: true, message: 'Room deleted' };
  }

  subscribeToFocusRoom(roomId, callback) {
    const key = `room_${roomId}`;

    // Initial callback
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
    const room = rooms.find(r => r.id === roomId);
    if (room) callback(room);

    // Store listener
    if (!this.listeners.has(key)) {
      this.listeners.set(key, []);
    }
    this.listeners.get(key).push(callback);

    // Return unsubscribe
    return () => {
      const listeners = this.listeners.get(key) || [];
      const index = listeners.indexOf(callback);
      if (index > -1) listeners.splice(index, 1);
    };
  }

  getRoomMessages(roomId) {
    const all = JSON.parse(localStorage.getItem('mockRoomMessages') || '{}');
    return all[roomId] || [];
  }

  deleteRoomMessages(roomId) {
    const all = JSON.parse(localStorage.getItem('mockRoomMessages') || '{}');
    delete all[roomId];
    localStorage.setItem('mockRoomMessages', JSON.stringify(all));
  }

  isMember(roomId, userId = this.currentUserId) {
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
    const room = rooms.find(r => r.id === roomId);
    return !!(room && room.participants && room.participants[userId]);
  }

  async sendMessage(roomId, userId = this.currentUserId, text) {
    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (trimmed.length === 0) throw new Error('Message is empty');
    if (trimmed.length > 500) throw new Error('Message is too long (max 500 characters)');
    // Same restrictions as the database rules: only members post, only under their own ID
    if (userId !== this.currentUserId || !this.isMember(roomId, userId)) {
      throw new Error('Only members of the room can send messages');
    }

    const message = {
      id: `msg_${Date.now()}`,
      userId,
      text: trimmed,
      timestamp: Date.now()
    };

    const all = JSON.parse(localStorage.getItem('mockRoomMessages') || '{}');
    all[roomId] = [...(all[roomId] || []), message];
    localStorage.setItem('mockRoomMessages', JSON.stringify(all));

    this.notifyListeners(`messages_${roomId}`, all[roomId]);
  }

  subscribeToMessages(roomId, callback) {
    const key = `messages_${roomId}`;

    // Only members can read a room's chat
    callback(this.isMember(roomId) ? this.getRoomMessages(roomId) : []);

    const listener = (messages) => {
      if (this.isMember(roomId)) callback(messages);
    };
    if (!this.listeners.has(key)) {
      this.listeners.set(key, []);
    }
    this.listeners.get(key).push(listener);

    return () => {
      const listeners = this.listeners.get(key) || [];
      const index = listeners.indexOf(listener);
      if (index > -1) listeners.splice(index, 1);
    };
  }

  async startRoomTimer(roomId, duration, timerType = 'timer', timerData = null) {
    logger.debug('startRoomTimer called with', roomId, duration, timerType, timerData);
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
    const room = rooms.find(r => r.id === roomId);

    if (!room) {
      logger.error('Room not found:', roomId);
      return;
    }

    if (room.createdBy !== this.currentUserId) {
      throw new Error('Only the room owner can start the timer');
    }

    // Check if room is scheduled and time hasn't arrived yet
    if (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor) {
      throw new Error('This room is scheduled for ' + new Date(room.scheduledFor).toLocaleString() + '. You cannot start the timer until the scheduled time.');
    }

    const now = Date.now();

    // Same model as FirebaseService: one timer write for the whole composite sequence;
    // the current step is derived by clients (utils/roomTimerSteps).
    room.timerType = timerType;
    const items = timerType === 'composite' && timerData ? (timerData.steps || timerData.exercises || []) : [];
    const isComposite = items.length > 0;
    const startStep = isComposite ? Math.min(Math.max(0, timerData.currentStep || 0), items.length - 1) : 0;
    if (timerType === 'composite') {
      room.compositeTimer = timerData;
      room.currentStep = startStep;
    }
    const stepDuration = isComposite ? getCompositeTotalSec(items, startStep) : duration;

    room.timer = {
      startedAt: now,
      endsAt: now + (stepDuration * 1000),
      duration: stepDuration
    };
    if (isComposite) {
      room.timer.composite = true;
      room.timer.startStep = startStep;
    }

    localStorage.setItem('mockRooms', JSON.stringify(rooms));

    // Notify both timer and room listeners
    this.notifyListeners(`timer_${roomId}`, room.timer);
    this.notifyListeners(`room_${roomId}`, room);

    // Schedule room removal after timer end + mock-configured delay
    try {
      const delaySec = parseInt(localStorage.getItem('mockRoomRemovalDelaySec') || '30', 10);
      if (this.cleanupTimers && this.cleanupTimers[roomId]) clearTimeout(this.cleanupTimers[roomId]);
      if (!this.cleanupTimers) this.cleanupTimers = {};
      this.cleanupTimers[roomId] = setTimeout(() => {
        const rooms2 = JSON.parse(localStorage.getItem('mockRooms') || '[]');
        const idx = rooms2.findIndex(r => r.id === roomId);
        if (idx > -1) {
          rooms2.splice(idx, 1);
          localStorage.setItem('mockRooms', JSON.stringify(rooms2));
          this.deleteRoomMessages(roomId);
          this.notifyListeners(`room_${roomId}`, null);
        }
        delete this.cleanupTimers[roomId];
      }, (stepDuration + delaySec) * 1000);
    } catch (e) {
      // ignore
    }
  }

  subscribeToRoomTimer(roomId, callback) {
    const key = `timer_${roomId}`;

    // Initial callback
    const rooms = JSON.parse(localStorage.getItem('mockRooms') || '[]');
    const room = rooms.find(r => r.id === roomId);
    if (room) callback(room.timer);

    // Store listener
    if (!this.listeners.has(key)) {
      this.listeners.set(key, []);
    }
    this.listeners.get(key).push(callback);

    return () => {
      const listeners = this.listeners.get(key) || [];
      const index = listeners.indexOf(callback);
      if (index > -1) listeners.splice(index, 1);
    };
  }

  notifyListeners(key, data) {
    const listeners = this.listeners.get(key) || [];
    listeners.forEach(callback => callback(data));
  }

  async disconnect() {
    await this.removePresence();
    this.stopPresenceHeartbeat();
    this.listeners.clear();
    logger.info('Mock service disconnected');
  }
}

export default MockRealtimeService;
