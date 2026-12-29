import { act, renderHook, waitFor } from '@testing-library/react';
import RealtimeServiceFactory from '../services/RealtimeServiceFactory';
import usePresence from '../hooks/usePresence';
import useFocusRoom from '../hooks/useFocusRoom';

function setDocumentHidden(hidden) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('usePresence', () => {
  let service;

  beforeEach(() => {
    service = {
      getActiveUsersCount: jest.fn(async () => 3),
      updatePresence: jest.fn(async () => {}),
      removePresence: jest.fn(async () => {}),
      startPresenceHeartbeat: jest.fn(),
      stopPresenceHeartbeat: jest.fn(),
    };
    RealtimeServiceFactory.currentService = service;
  });

  afterEach(() => {
    RealtimeServiceFactory.currentService = null;
    setDocumentHidden(false);
  });

  it('keeps presence when the tab is hidden and refreshes it when visible again (1.5)', async () => {
    const { unmount } = renderHook(() => usePresence());
    await waitFor(() => expect(service.getActiveUsersCount).toHaveBeenCalled());

    act(() => setDocumentHidden(true));
    expect(service.removePresence).not.toHaveBeenCalled();
    expect(service.stopPresenceHeartbeat).not.toHaveBeenCalled();

    await act(async () => setDocumentHidden(false));
    expect(service.updatePresence).toHaveBeenCalled();
    expect(service.removePresence).not.toHaveBeenCalled();

    unmount();
  });
});

describe('useFocusRoom composite steps (1.11)', () => {
  const START = 1_700_000_000_000;
  const steps = [
    { name: 'A', duration: 30, unit: 'sec' },
    { name: 'B', duration: 30, unit: 'sec' },
    { name: 'C', duration: 30, unit: 'sec' },
  ];
  const room = {
    id: 'r1',
    name: 'Room',
    createdBy: 'owner',
    createdAt: 1,
    participants: {},
    timerType: 'composite',
    compositeTimer: { steps },
    currentStep: 0,
    timer: { startedAt: START, endsAt: START + 90_000, duration: 90, composite: true, startStep: 0 },
  };
  let service;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(START + 1_000);
    service = {
      currentUserId: 'me',
      getFocusRooms: jest.fn(async () => []),
      joinFocusRoom: jest.fn(async () => ({ ...room })),
      leaveFocusRoom: jest.fn(async () => {}),
      subscribeToFocusRoom: jest.fn((id, cb) => { cb({ ...room }); return () => {}; }),
      subscribeToMessages: jest.fn(() => () => {}),
      subscribeToRoomTimer: jest.fn(() => () => {}),
      startPresenceHeartbeat: jest.fn(),
      updatePresence: jest.fn(async () => {}),
      startRoomTimer: jest.fn(async () => {}),
      updateRoomSettings: jest.fn(async () => {}),
    };
    RealtimeServiceFactory.currentService = service;
  });

  afterEach(() => {
    RealtimeServiceFactory.currentService = null;
    jest.useRealTimers();
  });

  it('several clients agree on the step without writing on step transitions', async () => {
    const clients = [renderHook(() => useFocusRoom()), renderHook(() => useFocusRoom()), renderHook(() => useFocusRoom())];
    for (const client of clients) {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { await client.result.current.joinRoom('r1', { displayName: 'x' }); });
    }
    const steps = () => clients.map((c) => c.result.current.currentRoom.currentStep);
    expect(steps()).toEqual([0, 0, 0]);

    await act(async () => { jest.advanceTimersByTime(30_000); });
    expect(steps()).toEqual([1, 1, 1]);

    await act(async () => { jest.advanceTimersByTime(30_000); });
    expect(steps()).toEqual([2, 2, 2]);

    // The session end used by expiry checks is unchanged; only step fields move
    clients.forEach((c) => {
      expect(c.result.current.currentRoom.timer.endsAt).toBe(START + 90_000);
      expect(c.result.current.currentRoom.timer.stepEndsAt).toBe(START + 90_000);
    });
    expect(service.startRoomTimer).not.toHaveBeenCalled();
    expect(service.updateRoomSettings).not.toHaveBeenCalled();
    clients.forEach((c) => c.unmount());
  });
  it('only lets the owner start the room timer (1.12)', async () => {
    const idle = { ...room, timer: null };
    service.joinFocusRoom.mockImplementation(async () => ({ ...idle }));
    service.subscribeToFocusRoom.mockImplementation((id, cb) => { cb({ ...idle }); return () => {}; });
    const { result: memberHook, unmount: unmountMember } = renderHook(() => useFocusRoom());
    await act(async () => { await memberHook.current.joinRoom('r1', { displayName: 'x' }); });
    await act(async () => { await memberHook.current.startTimer(60); });
    expect(service.startRoomTimer).not.toHaveBeenCalled();
    expect(memberHook.current.error).toMatch(/only the room owner/i);
    unmountMember();

    service.currentUserId = 'owner';
    const { result: ownerHook, unmount: unmountOwner } = renderHook(() => useFocusRoom());
    await act(async () => { await ownerHook.current.joinRoom('r1', { displayName: 'o' }); });
    await act(async () => { await ownerHook.current.startTimer(60); });
    expect(service.startRoomTimer).toHaveBeenCalledWith('r1', 60, 'timer', null);
    unmountOwner();
  });
});
