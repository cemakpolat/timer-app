import { normalizeActiveUsersCount, countActivePresence } from '../utils/presenceCount';

describe('normalizeActiveUsersCount (3.6)', () => {
  it('keeps valid counts', () => {
    expect(normalizeActiveUsersCount(0)).toBe(0);
    expect(normalizeActiveUsersCount(12)).toBe(12);
    expect(normalizeActiveUsersCount('7')).toBe(7);
  });

  it('treats a missing or malformed count as zero', () => {
    expect(normalizeActiveUsersCount(null)).toBe(0);
    expect(normalizeActiveUsersCount(undefined)).toBe(0);
    expect(normalizeActiveUsersCount('')).toBe(0);
    expect(normalizeActiveUsersCount('many')).toBe(0);
    expect(normalizeActiveUsersCount(-3)).toBe(0);
    expect(normalizeActiveUsersCount({ activeUsers: 3 })).toBe(0);
  });
});

describe('countActivePresence (3.6)', () => {
  const NOW = 1_800_000_000_000;

  it('counts entries seen within the window', () => {
    const presence = {
      a: { lastSeen: NOW - 1000 },
      b: { lastSeen: NOW - 4 * 60 * 1000 },
      old: { lastSeen: NOW - 10 * 60 * 1000 },
      broken: { online: true },
    };
    expect(countActivePresence(presence, NOW)).toBe(2);
    expect(countActivePresence(presence, NOW, 2000)).toBe(1);
    expect(countActivePresence(null, NOW)).toBe(0);
  });
});
