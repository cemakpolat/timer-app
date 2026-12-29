const { setGlobalOptions } = require('firebase-functions/v2');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onValueCreated, onValueDeleted } = require('firebase-functions/v2/database');
const admin = require('firebase-admin');
const { planActivation, runRoomCleanup } = require('./lib/roomCleanup');
const { applyPresenceChange, recountActiveUsers } = require('./lib/activeUsers');

// Run as the dedicated least-privilege service account when it is configured (CI writes it to
// functions/.env from the FUNCTIONS_RUNTIME_SERVICE_ACCOUNT repository variable). Without it
// the functions keep running as the default compute service account.
if (process.env.RUNTIME_SERVICE_ACCOUNT) {
  setGlobalOptions({ serviceAccount: process.env.RUNTIME_SERVICE_ACCOUNT });
}

// Initialize app using default credentials when deployed to Firebase.
// For local testing set GOOGLE_APPLICATION_CREDENTIALS env pointing to a service account JSON file.
try {
  admin.initializeApp();
} catch (e) {
  // already initialized
}

// Get database lazily to avoid errors during initialization
// The database URL is determined at runtime from the Firebase project
function getDatabase() {
  return admin.database();
}

// Cleanup configuration - can be overridden with environment variables
// Parse environment variables with fallbacks
const CLEANUP_SCHEDULE = process.env.CLEANUP_SCHEDULE || 'every 15 minutes';
const STALE_THRESHOLD_MS = parseInt(process.env.STALE_THRESHOLD_MS || '300000', 10); // 5 minutes
const PRESENCE_INACTIVE_THRESHOLD_MS = parseInt(process.env.PRESENCE_INACTIVE_THRESHOLD_MS || '120000', 10); // 2 minutes
const EMPTY_ROOM_REMOVAL_DELAY_SEC = parseInt(process.env.EMPTY_ROOM_REMOVAL_DELAY_SEC || '120', 10); // 2 minutes, rooms may override
const ENDED_ROOM_REMOVAL_DELAY_SEC = parseInt(process.env.ENDED_ROOM_REMOVAL_DELAY_SEC || '60', 10); // after the room timer ended

// Presence entries seen within this window count toward stats/activeUsers
const ACTIVE_USERS_WINDOW_MS = parseInt(process.env.ACTIVE_USERS_WINDOW_MS || '300000', 10); // 5 minutes

const ROOM_CLEANUP_CONFIG = {
  staleThresholdMs: STALE_THRESHOLD_MS,
  presenceInactiveThresholdMs: PRESENCE_INACTIVE_THRESHOLD_MS,
  emptyRoomRemovalDelaySec: EMPTY_ROOM_REMOVAL_DELAY_SEC,
  endedRoomRemovalDelaySec: ENDED_ROOM_REMOVAL_DELAY_SEC,
};

// User and session management
const MAX_SESSION_DURATION_SEC = parseInt(process.env.MAX_SESSION_DURATION_SEC || '43200', 10); // 12 hours max
const USER_CLEANUP_AGE_MS = parseInt(process.env.USER_CLEANUP_AGE_MS || '86400000', 10); // 24 hours
const USER_CLEANUP_SCHEDULE = process.env.USER_CLEANUP_SCHEDULE || 'every 6 hours';

// Log configuration on function load (useful for debugging)
console.log('Cloud Function Configuration:');
console.log(`  CLEANUP_SCHEDULE: ${CLEANUP_SCHEDULE}`);
console.log(`  STALE_THRESHOLD_MS: ${STALE_THRESHOLD_MS}ms (${(STALE_THRESHOLD_MS / 60000).toFixed(1)} min)`);
console.log(`  PRESENCE_INACTIVE_THRESHOLD_MS: ${PRESENCE_INACTIVE_THRESHOLD_MS}ms (${(PRESENCE_INACTIVE_THRESHOLD_MS / 60000).toFixed(1)} min)`);
console.log(`  ACTIVE_USERS_WINDOW_MS: ${ACTIVE_USERS_WINDOW_MS}ms (${(ACTIVE_USERS_WINDOW_MS / 60000).toFixed(1)} min)`);
console.log(`  EMPTY_ROOM_REMOVAL_DELAY_SEC: ${EMPTY_ROOM_REMOVAL_DELAY_SEC}s`);
console.log(`  ENDED_ROOM_REMOVAL_DELAY_SEC: ${ENDED_ROOM_REMOVAL_DELAY_SEC}s`);
console.log(`  MAX_SESSION_DURATION_SEC: ${MAX_SESSION_DURATION_SEC}s (${(MAX_SESSION_DURATION_SEC / 3600).toFixed(1)} hours)`);
console.log(`  USER_CLEANUP_AGE_MS: ${USER_CLEANUP_AGE_MS}ms (${(USER_CLEANUP_AGE_MS / 3600000).toFixed(1)} hours)`);
console.log(`  USER_CLEANUP_SCHEDULE: ${USER_CLEANUP_SCHEDULE}`);

/**
 * Retry helper with exponential backoff
 * Retries up to maxAttempts with exponential backoff (100ms, 200ms, 400ms, 800ms, etc.)
 */
async function retryWithBackoff(fn, maxAttempts = 5, initialDelayMs = 100) {
  let lastError;
  
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const delay = initialDelayMs * Math.pow(2, attempt);
      const jitter = Math.random() * delay * 0.1; // Add 10% jitter to prevent thundering herd
      const waitTime = delay + jitter;
      
      console.log(`Attempt ${attempt + 1}/${maxAttempts} failed: ${error.message}. Retrying in ${Math.round(waitTime)}ms...`);
      
      if (attempt < maxAttempts - 1) {
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }
  
  throw new Error(`Failed after ${maxAttempts} attempts: ${lastError.message}`);
}

/**
 * Phase 2a: Scheduled job to activate rooms when their scheduledFor time arrives.
 * Changes room status from 'scheduled' to 'active' when now >= scheduledFor.
 * Runs on the same schedule as room cleanup (default: every 15 minutes).
 */
exports.activateScheduledRooms = onSchedule(CLEANUP_SCHEDULE, async () => {
  console.log('Starting scheduled room activation (Phase 2a)');
  try {
    const db = getDatabase();
    const snapshot = await retryWithBackoff(() => db.ref('focusRooms').get(), 3, 200);
    if (!snapshot.exists()) {
      console.log('No focusRooms found for activation');
      return null;
    }

    const { updates, activated } = planActivation({ rooms: snapshot.val(), now: Date.now() });
    if (activated.length > 0) {
      await retryWithBackoff(() => db.ref('/').update(updates), 3, 200);
      console.log(`Activated ${activated.length} scheduled rooms: ${activated.join(', ')}`);
    } else {
      console.log('No scheduled rooms ready for activation');
    }
    return { activatedCount: activated.length };
  } catch (error) {
    console.error('Error in activateScheduledRooms:', error);
    throw error;
  }
});

/**
 * Scheduled room cleanup (the only place that removes other people from rooms).
 *
 * For every room:
 * - Dead rooms (no valid createdAt, name or createdBy, e.g. a lone `completed` flag) are deleted.
 * - Scheduled rooms are left alone until activateScheduledRooms activates them.
 * - Completed rooms, and rooms whose timer ended more than ENDED_ROOM_REMOVAL_DELAY_SEC ago, are
 *   deleted (members cannot write to a room, so they cannot end it themselves).
 * - Deleting a room also deletes its chat (roomMessages/<roomId>).
 * - Members whose presence is older than STALE_THRESHOLD_MS are removed, and their userRooms
 *   entry is cleared if it points to that room. If the owner is removed, ownerDisconnected is set.
 * - Rooms left empty for longer than their grace period, or whose remaining members were all
 *   inactive for PRESENCE_INACTIVE_THRESHOLD_MS, are deleted together with their members' userRooms.
 * - userRooms entries and roomMessages chats belonging to rooms that no longer exist are cleared.
 * - stats/activeUsers is recomputed from presence, correcting drift of the incremental counter
 *   maintained by onPresenceCreated/onPresenceDeleted.
 */
exports.scheduledRoomCleanup = onSchedule(CLEANUP_SCHEDULE, async () => {
  console.log(`Starting scheduled room cleanup on schedule: ${CLEANUP_SCHEDULE}`);
  try {
    const db = getDatabase();
    const retry = (fn) => retryWithBackoff(fn, 3, 200);
    const result = await runRoomCleanup(db, {
      now: Date.now(),
      config: ROOM_CLEANUP_CONFIG,
      retry,
    });
    try {
      result.activeUsers = await recountActiveUsers(db, { now: Date.now(), windowMs: ACTIVE_USERS_WINDOW_MS, retry });
      console.log(`Recounted active users: ${result.activeUsers}`);
    } catch (e) {
      console.error('Failed to recount active users:', e);
    }
    return result;
  } catch (error) {
    console.error('Fatal error in scheduledRoomCleanup:', error);
    throw error;
  }
});

/**
 * Incremental maintenance of stats/activeUsers (clients read only this number, not presence).
 * Only creation and deletion of a presence entry trigger these; heartbeats update an existing
 * entry and don't invoke a function. scheduledRoomCleanup recounts to correct drift.
 */
exports.onPresenceCreated = onValueCreated('/presence/{uid}', async (event) => {
  const delta = await applyPresenceChange(getDatabase(), null, event.data.val(), { windowMs: ACTIVE_USERS_WINDOW_MS });
  return { delta };
});

exports.onPresenceDeleted = onValueDeleted('/presence/{uid}', async (event) => {
  const delta = await applyPresenceChange(getDatabase(), event.data.val(), null, { windowMs: ACTIVE_USERS_WINDOW_MS });
  return { delta };
});

/**
 * Scheduled job to clean up old user profiles and presence data.
 * Removes users and their presence entries that are older than USER_CLEANUP_AGE_MS (default: 24 hours).
 * This prevents database bloat from accumulating user data that's only needed during active sessions.
 *
 * Runs on a configurable schedule (default: every 6 hours).
 */
exports.scheduledUserCleanup = onSchedule(USER_CLEANUP_SCHEDULE, async (context) => {
  console.log(`Starting scheduled user cleanup on schedule: ${USER_CLEANUP_SCHEDULE}`);
  
  try {
    const db = getDatabase();
    const now = Date.now();
    const cutoffTime = now - USER_CLEANUP_AGE_MS;
    
    console.log(`Cleaning up users and presence data older than ${new Date(cutoffTime).toISOString()} (${(USER_CLEANUP_AGE_MS / 3600000).toFixed(1)} hours ago)`);
    
    // Clean up user profiles
    const usersSnapshot = await retryWithBackoff(
      () => db.ref('users').get(),
      3,
      200
    );
    
    const userDeletions = {};
    let userCleanupCount = 0;
    
    if (usersSnapshot.exists()) {
      const users = usersSnapshot.val();
      
      for (const [userId, userData] of Object.entries(users)) {
        try {
          if (!userData) continue;
          
          const createdAt = userData.createdAt || 0;
          
          // Remove users older than the cutoff
          if (createdAt < cutoffTime) {
            userDeletions[`users/${userId}`] = null;
            userCleanupCount++;
            console.log(`Marked user ${userId} for deletion (created: ${new Date(createdAt).toISOString()})`);
          }
        } catch (e) {
          console.error(`Error processing user ${userId}:`, e);
        }
      }
    }
    
    // Clean up presence data for old users
    const presenceSnapshot = await retryWithBackoff(
      () => db.ref('presence').get(),
      3,
      200
    );
    
    let presenceCleanupCount = 0;
    
    if (presenceSnapshot.exists()) {
      const presence = presenceSnapshot.val();
      
      for (const [userId, presenceData] of Object.entries(presence)) {
        try {
          if (!presenceData) continue;
          
          const lastSeen = presenceData.lastSeen || 0;
          
          // Remove presence data older than the cutoff
          if (lastSeen < cutoffTime) {
            userDeletions[`presence/${userId}`] = null;
            presenceCleanupCount++;
            console.log(`Marked presence data for user ${userId} for deletion (lastSeen: ${new Date(lastSeen).toISOString()})`);
          }
        } catch (e) {
          console.error(`Error processing presence for user ${userId}:`, e);
        }
      }
    }
    
    // Apply all deletions at once
    if (Object.keys(userDeletions).length > 0) {
      await retryWithBackoff(
        () => db.ref('/').update(userDeletions),
        3,
        200
      );
      
      console.log(`Successfully cleaned up ${userCleanupCount} users and ${presenceCleanupCount} presence entries`);
    } else {
      console.log('No old users or presence data found for cleanup');
    }
    
    return { 
      usersCleaned: userCleanupCount, 
      presenceCleaned: presenceCleanupCount,
      totalCleaned: userCleanupCount + presenceCleanupCount
    };
  } catch (error) {
    console.error('Fatal error in scheduledUserCleanup:', error);
    throw error;
  }
});
