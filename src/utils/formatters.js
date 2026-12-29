/**
 * Format seconds into HH:MM:SS or MM:SS format
 * @param {number} seconds - Total seconds to format
 * @returns {string} Formatted time string
 */
export const formatTime = (seconds) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

/**
 * Format ISO date string to readable format
 * @param {string} isoString - ISO date string
 * @returns {string} Formatted date string
 */
export const formatDate = (isoString) => {
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Format a duration in seconds as a compact label, e.g. "45s", "5m", "2m 30s".
 * @param {number} seconds
 * @returns {string}
 */
export const formatDuration = (seconds) => {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
};

/**
 * Format a media position/length as M:SS (audio players, track lengths).
 * Invalid or negative values render as "0:00", or "--:--" with { allowUnknown: true }.
 * @param {number} value - Seconds
 * @param {{ allowUnknown?: boolean }} [options]
 * @returns {string}
 */
export const formatMusicTime = (value, options = {}) => {
  const allowUnknown = options.allowUnknown || false;
  if (!Number.isFinite(value) || value < 0) {
    return allowUnknown ? '--:--' : '0:00';
  }

  const mins = Math.floor(value / 60);
  const secs = String(Math.floor(value % 60)).padStart(2, '0');
  return `${mins}:${secs}`;
};

/**
 * Parse time input to seconds
 * @param {number} hours
 * @param {number} minutes
 * @param {number} seconds
 * @returns {number} Total seconds
 */
export const parseTimeToSeconds = (hours = 0, minutes = 0, seconds = 0) => {
  return (parseInt(hours) || 0) * 3600 + (parseInt(minutes) || 0) * 60 + (parseInt(seconds) || 0);
};

/**
 * Sanitize user input to prevent XSS
 * @param {string} input - User input string
 * @returns {string} Sanitized string
 */
export const sanitizeInput = (input) => {
  const div = document.createElement('div');
  div.textContent = input;
  return div.innerHTML;
};

/**
 * Get relative time string (e.g., "2 hours ago")
 * @param {string} isoString - ISO date string
 * @returns {string} Relative time string
 */
export const getRelativeTime = (isoString) => {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;

  return formatDate(isoString);
};
