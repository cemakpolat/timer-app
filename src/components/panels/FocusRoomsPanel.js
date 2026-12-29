import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Users, Plus, Clock, Calendar, Play, Send, Search, X, LogOut, Settings, Share2, Trash2 } from 'lucide-react';
import { CompactTimerVisualization, MinimalTimerVisualization, CardStackTimerVisualization, TimelineTimerVisualization } from '../TimerVisualizations';
import { useToast } from '../../context/ToastContext';
import RoomSettingsModal from '../FocusRooms/RoomSettingsModal';
import RoomExpirationModal from '../FocusRooms/RoomExpirationModal';
import RealtimeServiceFactory from '../../services/RealtimeServiceFactory';
import { getContrastColor, getTextOpacity } from '../../utils/colorContrast';
import useDialogFocus from '../../hooks/useDialogFocus';
import { announce } from '../LiveRegion';

/**
 * FocusRoomsPanel Component
 * Displays list of focus rooms or active room details with participants, timer, and chat
 * 
 * Props:
 * - theme: Current theme object
 * - currentRoom: Currently joined room or null
 * - rooms: Array of available rooms
 * - roomsLoading: Boolean indicating if rooms are loading
 * - messages: Array of chat messages
 * - showRoomSettings: Boolean to show/hide settings modal
 * - showRoomExpirationModal: Boolean to show room expiration warning
 * - calendarExportRoom: Room to export to calendar or null
 * - chatInputRef: Ref for chat input element
 * - handleJoinRoom: Function to join a room
 * - leaveRoom: Function to leave current room
 * - deleteRoom: Function to delete a room (owner only)
 * - setShowRoomSettings: Function to toggle room settings
 * - setCalendarExportRoom: Function to set room for calendar export
 * - handleSaveRoomSettings: Function to save room settings
 * - sendMessage: Function to send chat message
 * - startRoomTimer: Function to start timer in room
 * - handleExtendTimer: Function to extend room timer
 * - handleCloseRoom: Function to close room
 * - handleExportToICS: Function to export to .ics file
 * - handleExportToGoogleCalendar: Function to export to Google Calendar
 * - handleShareRoomLink: Function to share room link
 * - formatTime: Function to format seconds as HH:MM:SS
 * - getParticipantCount: Function to get number of participants
 * - isRoomFull: Function to check if room is full
 */

const ROOM_TAGS = [
  { id: 'work', label: 'Work', color: '#ef4444', emoji: '💼' },
  { id: 'study', label: 'Study', color: '#3b82f6', emoji: '📚' },
  { id: 'creative', label: 'Creative', color: '#f59e0b', emoji: '🎨' },
  { id: 'fitness', label: 'Fitness', color: '#10b981', emoji: '💪' },
  { id: 'wellness', label: 'Wellness', color: '#8b5cf6', emoji: '🧘' },
  { id: 'other', label: 'Other', color: '#6b7280', emoji: '⭐' }
];

function FocusRoomsPanel({
  theme,
  currentRoom,
  rooms,
  roomsLoading,
  messages,
  showRoomSettings,
  showRoomExpirationModal,
  calendarExportRoom,
  chatInputRef,
  handleJoinRoom,
  leaveRoom,
  deleteRoom,
  setShowRoomSettings,
  setCalendarExportRoom,
  setShowCreateRoomModal,
  handleSaveRoomSettings,
  sendMessage,
  startRoomTimer,
  handleExtendTimer,
  handleCloseRoom,
  handleExportToICS,
  handleExportToGoogleCalendar,
  handleShareRoomLink,
  formatTime,
  getParticipantCount,
  isRoomFull,
  activeBackground,
  timerVisualization,
  sequence: externalSequence = [],
  mode,
  currentStep,
  customMusicFiles = [],
  AMBIENT_SOUNDS = []
}) {
  // Use sequence from props (from App.js state when routine is started)
  const sequence = React.useMemo(() => 
    externalSequence && externalSequence.length > 0 ? externalSequence : [],
    [externalSequence]
  );
  
  React.useEffect(() => {
    // (Log removed for production cleanliness)
  }, [sequence]);
  const { showToast } = useToast();
  const isRoomOwner = !!currentRoom && RealtimeServiceFactory.getServiceSafe()?.currentUserId === currentRoom.createdBy;
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [timeTrigger, setTimeTrigger] = useState(0); // Used to trigger re-renders when scheduled times arrive
  
  // Use timeTrigger to satisfy ESLint - it forces re-renders when scheduled rooms become available
  if (timeTrigger > -1) {
    // This condition is always true but uses the timeTrigger variable
  }
  const sortBy = 'participants'; // Default sort by participants

  const closeCalendarExport = useCallback(() => setCalendarExportRoom(null), [setCalendarExportRoom]);
  const calendarDialogRef = useDialogFocus({ isOpen: !!calendarExportRoom, onClose: closeCalendarExport });

  // Move focus to the room/list heading when the view switches and the activating button disappeared
  const roomHeadingRef = useRef(null);
  const listHeadingRef = useRef(null);
  const currentRoomId = currentRoom?.id || null;
  const previousRoomIdRef = useRef(currentRoomId);
  useEffect(() => {
    if (previousRoomIdRef.current === currentRoomId) return;
    previousRoomIdRef.current = currentRoomId;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    const heading = currentRoomId ? roomHeadingRef.current : listHeadingRef.current;
    heading?.focus();
  }, [currentRoomId]);

  // Announce people joining/leaving the current room (not the initial count)
  const participantCount = currentRoom ? getParticipantCount(currentRoom) : null;
  const previousCountRef = useRef({ roomId: currentRoomId, count: participantCount });
  useEffect(() => {
    const previous = previousCountRef.current;
    previousCountRef.current = { roomId: currentRoomId, count: participantCount };
    if (!currentRoomId || previous.roomId !== currentRoomId || previous.count == null || participantCount == null) return;
    if (participantCount > previous.count) {
      announce(`Someone joined the room. ${participantCount} participants.`);
    } else if (participantCount < previous.count) {
      announce(`Someone left the room. ${participantCount} participant${participantCount === 1 ? '' : 's'}.`);
    }
  }, [currentRoomId, participantCount]);

  // Check for scheduled rooms becoming available every minute
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const hasScheduledRooms = rooms.some(room => 
        room.status === 'scheduled' && room.scheduledFor && now >= room.scheduledFor
      );
      
      if (hasScheduledRooms) {
        setTimeTrigger(prev => prev + 1); // Trigger re-render
      }
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, [rooms]);

  // Filter and sort rooms
  const filteredRooms = rooms
    .filter(room => {
      // Filter by search term
      const matchesSearch = !searchTerm ||
        room.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (room.description || '').toLowerCase().includes(searchTerm.toLowerCase());

      // Filter by selected tags
      const matchesTags = selectedTags.length === 0 || selectedTags.includes(room.tag || 'other');

      return matchesSearch && matchesTags;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'newest':
          return (b.createdAt || 0) - (a.createdAt || 0);
        case 'participants':
        default:
          return (getParticipantCount(b) || 0) - (getParticipantCount(a) || 0);
      }
    });

  return (
    <>
      {!currentRoom ? (
        <>
          {/* Room List */}
          <div style={{ background: theme.card, borderRadius: theme.borderRadius, padding: 15, marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 ref={listHeadingRef} tabIndex={-1} style={{ fontSize: 18, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} aria-hidden="true" /> Focus Rooms
              </h2>
              <button
                onClick={() => setShowCreateRoomModal?.(true)}
                style={{
                  background: theme.accent,
                  border: 'none',
                  borderRadius: theme.borderRadius,
                  padding: '8px 16px',
                  color: getContrastColor(theme.accent),
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 600,
                  display: 'flex',
                  gap: 6,
                  alignItems: 'center'
                }}
              >
                <Plus size={16} aria-hidden="true" /> Create Room
              </button>
            </div>

            {/* Search and Filter Bar */}
            <div style={{ marginBottom: 24 }}>
              {/* Search Input */}
              <div style={{ position: 'relative', marginBottom: 16 }}>
                <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: getTextOpacity(theme, 0.5) }} />
                <input
                  type="search"
                  aria-label="Search rooms"
                  placeholder="Search rooms by name or description..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: theme.borderRadius,
                    padding: '12px 12px 12px 40px',
                    color: theme.text,
                    fontSize: 14,
                    outline: 'none'
                  }}
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    aria-label="Clear search"
                    title="Clear search"
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: getTextOpacity(theme, 0.7),
                      cursor: 'pointer',
                      padding: 4
                    }}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Tag Filters */}
              <div style={{ marginBottom: 16 }}>
                <div role="group" aria-label="Filter rooms by category" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {ROOM_TAGS.map(tag => {
                    const isSelected = selectedTags.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        aria-pressed={isSelected}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedTags(selectedTags.filter(t => t !== tag.id));
                          } else {
                            setSelectedTags([...selectedTags, tag.id]);
                          }
                        }}
                        style={{
                          background: isSelected ? tag.color + '33' : 'transparent',
                          border: `1px solid ${isSelected ? tag.color : `rgba(${parseInt(theme.text.slice(1,3),16)},${parseInt(theme.text.slice(3,5),16)},${parseInt(theme.text.slice(5,7),16)},0.08)`}`,
                          borderRadius: 9999,
                          padding: '2px 8px',
                          color: theme.text,
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          transition: 'all 0.15s'
                        }}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Room Count */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span role="status" style={{ fontSize: 14, color: getTextOpacity(theme, 0.7) }}>
                  {filteredRooms.length} room{filteredRooms.length !== 1 ? 's' : ''} found
                </span>
              </div>
            </div>

            {roomsLoading && rooms.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: getTextOpacity(theme, 0.7) }}>
                Loading rooms...
              </div>
            ) : roomsLoading && rooms.length > 0 ? (
              <div style={{ textAlign: 'center', padding: 12, color: getTextOpacity(theme, 0.7) }}>
                Updating rooms...
              </div>
            ) : filteredRooms.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: getTextOpacity(theme, 0.7) }}>
                {rooms.length === 0 ? 'No active rooms. Create one to get started!' : 'No rooms match your search criteria.'}
              </div>
            ) : (
              <ul aria-label="Available rooms" style={{ 
                listStyle: 'none',
                margin: 0,
                paddingLeft: 0,
                display: 'grid', 
                gap: 12,
                maxHeight: '500px',
                overflowY: 'auto',
                paddingRight: 4
              }}>
                {filteredRooms.map(room => (
                  <li
                    key={room.id}
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      borderRadius: theme.borderRadius,
                      padding: 20,
                      border: `1px solid rgba(255,255,255,0.1)`,
                      transition: 'all 0.3s'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 12 }}>
                      <div style={{ flex: 1 }}>
                        <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 8 }}>
                          {room.name}
                          {room.status === 'scheduled' && (
                            <span style={{ fontSize: 12, background: 'rgba(255,193,7,0.2)', color: '#ffc107', padding: '2px 8px', borderRadius: theme.borderRadius, fontWeight: 500 }}>
                              📅 Scheduled
                            </span>
                          )}
                        </h3>
                        <div style={{ display: 'flex', gap: 16, fontSize: 13, color: getTextOpacity(theme, 0.7), flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} aria-label={`${getParticipantCount(room)} of ${room.maxParticipants} participants`} role="img">
                            <Users size={14} aria-hidden="true" />
                            {getParticipantCount(room)}/{room.maxParticipants}
                          </div>
                          {room.status === 'scheduled' && room.scheduledFor ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Clock size={14} aria-hidden="true" />
                              Available: {new Date(room.scheduledFor).toLocaleString()}
                            </div>
                          ) : room.timer ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Clock size={14} aria-hidden="true" />
                              {formatTime(Math.max(0, Math.floor((room.timer.endsAt - Date.now()) / 1000)))} remaining
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {room.status === 'scheduled' && room.scheduledFor ? (
                          <button
                            onClick={() => setCalendarExportRoom(room)}
                            style={{
                              background: 'rgba(34,197,94,0.2)',
                              border: '1px solid rgba(34,197,94,0.5)',
                              borderRadius: theme.borderRadius,
                              padding: '8px',
                              color: '#22c55e',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.background = 'rgba(34,197,94,0.3)';
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.background = 'rgba(34,197,94,0.2)';
                            }}
                            title="Export room to calendar"
                            aria-label={`Export ${room.name} to calendar`}
                          >
                            <Calendar size={16} aria-hidden="true" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleShareRoomLink(room)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              borderRadius: theme.borderRadius,
                              padding: 8,
                              color: theme.accent,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = `${theme.accent}20`;
                              e.currentTarget.style.transform = 'scale(1.05)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                              e.currentTarget.style.transform = 'scale(1)';
                            }}
                            title="Share room link"
                            aria-label={`Share link to ${room.name}`}
                          >
                            <Share2 size={16} aria-hidden="true" />
                          </button>
                        )}
                        {RealtimeServiceFactory.getServiceSafe()?.currentUserId === room.createdBy && (
                          <button
                            onClick={async () => {
                              try {
                                await deleteRoom(room.id);
                                showToast('Room deleted', 'success', 3000);
                              } catch (err) {
                                const msg = err?.message || 'Failed to delete room';
                                showToast(msg, 'error', 5000);
                              }
                            }}
                            style={{
                              background: 'rgba(239,68,68,0.2)',
                              border: '1px solid rgba(239,68,68,0.5)',
                              borderRadius: theme.borderRadius,
                              padding: '8px',
                              color: '#ef4444',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.background = 'rgba(239,68,68,0.3)';
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.background = 'rgba(239,68,68,0.2)';
                            }}
                            title="Delete room (owner only)"
                            aria-label={`Delete ${room.name}`}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        )}
                        <button
                          onClick={() => handleJoinRoom(room.id)}
                          aria-label={`${isRoomFull(room) ? 'Full' : (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor) ? 'Not ready' : 'Join'}: ${room.name}`}
                          disabled={isRoomFull(room) || (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor)}
                          style={{
                            background: (isRoomFull(room) || (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor)) ? `rgba(${parseInt(theme.text.slice(1,3),16)},${parseInt(theme.text.slice(3,5),16)},${parseInt(theme.text.slice(5,7),16)},0.1)` : theme.accent,
                            border: 'none',
                            borderRadius: theme.borderRadius,
                            padding: '10px 20px',
                            color: (isRoomFull(room) || (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor)) ? theme.text : getContrastColor(theme.accent),
                            cursor: (isRoomFull(room) || (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor)) ? 'not-allowed' : 'pointer',
                            fontSize: 14,
                            fontWeight: 600,
                            opacity: (isRoomFull(room) || (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor)) ? 0.5 : 1
                          }}
                        >
                          {isRoomFull(room) ? 'Full' : (room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor) ? 'Not Ready' : 'Join'}
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Active Room View */}
          <div style={{ background: activeBackground || theme.card, borderRadius: theme.borderRadius, padding: 15, marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h2 ref={roomHeadingRef} tabIndex={-1} style={{ fontSize: 18, margin: 0 }}>{currentRoom.name}</h2>
                <div style={{ fontSize: 12, color: getTextOpacity(theme, 0.7) }}>
                  Host: {currentRoom.creatorName || currentRoom.createdBy}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  onClick={leaveRoom}
                  style={{
                    background: `rgba(${parseInt(theme.text.slice(1,3),16)},${parseInt(theme.text.slice(3,5),16)},${parseInt(theme.text.slice(5,7),16)},0.1)`,
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    padding: '8px',
                    color: theme.text,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title="Leave Room"
                  aria-label="Leave Room"
                >
                  <LogOut size={16} aria-hidden="true" />
                </button>
                {currentRoom && RealtimeServiceFactory.getServiceSafe()?.currentUserId === currentRoom.createdBy && (
                  <button
                    onClick={async () => {
                      try {
                        await deleteRoom(currentRoom.id);
                        showToast('Room deleted', 'success', 3000);
                        await leaveRoom();
                      } catch (err) {
                        const msg = err?.message || 'Failed to delete room';
                        showToast(msg, 'error', 5000);
                      }
                    }}
                    style={{
                      background: '#dc2626',
                      border: 'none',
                      borderRadius: theme.borderRadius,
                      padding: '8px',
                      color: 'white',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title="Delete Room"
                    aria-label="Delete Room"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                )}
                {currentRoom && RealtimeServiceFactory.getServiceSafe()?.currentUserId === currentRoom.createdBy && (
                  <button
                    onClick={() => setShowRoomSettings(true)}
                    aria-haspopup="dialog"
                    style={{
                      background: 'rgba(255,255,255,0.06)',
                      border: 'none',
                      borderRadius: theme.borderRadius,
                      padding: '8px',
                      color: theme.text,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title="Room Settings"
                    aria-label="Room Settings"
                  >
                    <Settings size={16} aria-hidden="true" />
                  </button>
                )}
                <button
                  onClick={() => handleShareRoomLink(currentRoom)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    padding: 8,
                    color: theme.accent,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = `${theme.accent}20`;
                    e.currentTarget.style.transform = 'scale(1.05)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                  title="Share Room Link"
                  aria-label="Share Room Link"
                >
                  <Share2 size={16} aria-hidden="true" />
                </button>
                {currentRoom.scheduledFor && (
                  <button
                    onClick={() => setCalendarExportRoom(currentRoom)}
                    style={{
                      background: 'rgba(34,197,94,0.2)',
                      border: '1px solid rgba(34,197,94,0.5)',
                      borderRadius: theme.borderRadius,
                      padding: '8px',
                      color: '#22c55e',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = 'rgba(34,197,94,0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'rgba(34,197,94,0.2)';
                    }}
                    title="Export to Calendar"
                    aria-label="Export to Calendar"
                    aria-haspopup="dialog"
                  >
                    <Calendar size={16} aria-hidden="true" />
                  </button>
                )}
                {!currentRoom.timer && !isRoomOwner && (
                  <span style={{ fontSize: 12, color: getTextOpacity(theme, 0.7) }}>
                    Waiting for the host to start
                  </span>
                )}
                {!currentRoom.timer && isRoomOwner && (
                  <button
                    onClick={() => {
                      // (Logs removed for production cleanliness)
                      // Try all sources for composite steps
                      let compositeSteps = [];
                      if (sequence && sequence.length > 0) {
                        compositeSteps = sequence;
                      } else if (currentRoom.compositeTimer?.steps && currentRoom.compositeTimer.steps.length > 0) {
                        compositeSteps = currentRoom.compositeTimer.steps;
                      } else if (currentRoom.compositeTimer?.exercises && currentRoom.compositeTimer.exercises.length > 0) {
                        compositeSteps = currentRoom.compositeTimer.exercises;
                      }
                      if (compositeSteps.length > 0) {
                        const firstDuration = compositeSteps[0].unit === 'sec' || compositeSteps[0].unit === 'seconds'
                          ? compositeSteps[0].duration
                          : compositeSteps[0].duration * 60;
                        // (Log removed for production cleanliness)
                        startRoomTimer(firstDuration, 'composite', { steps: compositeSteps, currentStep: currentStep || 0 });
                      } else {
                        // (Log removed for production cleanliness)
                        startRoomTimer(currentRoom.duration);
                      }
                    }}
                    style={{
                      background: theme.accent,
                      border: 'none',
                      borderRadius: theme.borderRadius,
                      padding: '8px 16px',
                      color: getContrastColor(theme.accent),
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      fontSize: 14,
                      fontWeight: 600
                    }}
                    title={`Start ${currentRoom.timerType === 'composite' ? 'Sequence' : 'Timer'}`}
                    aria-label={`Start ${currentRoom.timerType === 'composite' ? 'Sequence' : 'Timer'}`}
                  >
                    <Play size={16} aria-hidden="true" />
                  </button>
                )}

              </div>
            </div>

            {/* Participants */}
            <section aria-labelledby="room-participants-heading" style={{ marginBottom: 24 }}>
              <h3 id="room-participants-heading" style={{ fontSize: 12, fontWeight: 400, margin: '0 0 12px', color: getTextOpacity(theme, 0.7), textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Participants ({getParticipantCount(currentRoom)}/{currentRoom.maxParticipants})
              </h3>
              <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
                {Object.entries(currentRoom.participants || {}).map(([userId, participant]) => (
                  <li
                    key={userId}
                    style={{
                      background: `rgba(${parseInt(theme.text.slice(1,3),16)},${parseInt(theme.text.slice(3,5),16)},${parseInt(theme.text.slice(5,7),16)},0.1)`,
                      borderRadius: theme.borderRadius,
                      padding: '6px 12px',
                      fontSize: 13,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8
                    }}
                  >
                    <div aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: theme.accent }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <img 
                        src={participant.avatarUrl || `https://api.dicebear.com/8.x/identicon/svg?seed=${encodeURIComponent(userId)}`}
                        alt=""
                        style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
                      />
                      <div>{participant.displayName}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* Room Timer */}
            {currentRoom.timer && (
              <div
                key={`timer-${currentRoom.currentStep}-${currentRoom.timerType}`}
                style={{ background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius, padding: 24, marginBottom: 24, textAlign: 'center', position: 'relative' }}
              >
                {(() => {
                  // (Log removed for production cleanliness)
                  // stepEndsAt/stepDurationSec are derived per client for composite rooms (useFocusRoom)
                  const remainingTime = Math.max(0, Math.floor(((currentRoom.timer.stepEndsAt || currentRoom.timer.endsAt) - Date.now()) / 1000));
                  const totalTime = currentRoom.timerType === 'composite' ? 
                    (currentRoom.timer.stepDurationSec || currentRoom.compositeTimer?.steps?.[currentRoom.currentStep || 0]?.duration || 
                     currentRoom.compositeTimer?.exercises?.[currentRoom.currentStep || 0]?.duration || 0) : 
                    currentRoom.timer.duration;
                  const compositeItems = currentRoom.compositeTimer?.steps || currentRoom.compositeTimer?.exercises || [];
                  const itemType = currentRoom.compositeTimer?.steps ? 'steps' : 'exercises';
                  if (timerVisualization === 'default') {
                    return (
                      <div style={{ display: 'flex', gap: 32, alignItems: 'stretch', flexDirection: 'row', minHeight: '200px' }}>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                          {currentRoom.timerType === 'composite' && compositeItems.length > 0 && (
                            <div style={{ position: 'absolute', left: 24, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', gap: 0 }}>
                              {compositeItems.map((item, idx) => (
                                <React.Fragment key={idx}>
                                  <div style={{ width: idx === (currentRoom.currentStep || 0) ? 12 : 8, height: idx === (currentRoom.currentStep || 0) ? 12 : 8, borderRadius: theme.borderRadius, background: idx === (currentRoom.currentStep || 0) ? item.color : idx < (currentRoom.currentStep || 0) ? 'rgba(255,255,255,0.3)' : `rgba(${parseInt(theme.text.slice(1,3),16)},${parseInt(theme.text.slice(3,5),16)},${parseInt(theme.text.slice(5,7),16)},0.1)`, border: idx === (currentRoom.currentStep || 0) ? `2px solid ${item.color}40` : 'none', transition: 'all 0.3s', boxShadow: idx === (currentRoom.currentStep || 0) ? `0 0 15px ${item.color}60` : 'none', margin: '0 auto' }} />
                                  {idx < compositeItems.length - 1 && <div style={{ width: 2, height: 12, background: idx < (currentRoom.currentStep || 0) ? 'rgba(255,255,255,0.3)' : `rgba(${parseInt(theme.text.slice(1,3),16)},${parseInt(theme.text.slice(3,5),16)},${parseInt(theme.text.slice(5,7),16)},0.1)`, margin: '0 auto' }} />}
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                          {currentRoom.timerType === 'composite' && compositeItems.length > 0 && (
                            <div style={{ position: 'absolute', right: 24, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 100 }}>
                              {compositeItems.map((item, idx) => (
                                <div key={idx} style={{ fontSize: 10, color: idx === (currentRoom.currentStep || 0) ? item.color : idx < (currentRoom.currentStep || 0) ? getTextOpacity(theme, 0.4) : getTextOpacity(theme, 0.2), fontWeight: idx === (currentRoom.currentStep || 0) ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                              ))}
                            </div>
                          )}
                          <div style={{ fontSize: 72, fontWeight: 300, color: theme.accent, marginBottom: 8 }}>
                            {formatTime(remainingTime)}
                          </div>
                          <div style={{ fontSize: 13, color: getTextOpacity(theme, 0.7) }}>
                            {currentRoom.timerType === 'composite' ? `${itemType === 'steps' ? 'Step' : 'Exercise'} ${(currentRoom.currentStep || 0) + 1} of ${compositeItems.length}` : 'Time Remaining'}
                          </div>
                        </div>
                      </div>
                    );
                  } else {
                    const VisualizationComponent = timerVisualization === 'compact' ? CompactTimerVisualization :
                      timerVisualization === 'minimal' ? MinimalTimerVisualization :
                      timerVisualization === 'cardStack' ? CardStackTimerVisualization :
                      timerVisualization === 'timeline' ? TimelineTimerVisualization :
                      CompactTimerVisualization;
                    return (
                      <VisualizationComponent
                        time={remainingTime}
                        totalTime={totalTime}
                        sequence={currentRoom.timerType === 'composite' ? compositeItems : null}
                        currentStep={currentRoom.timerType === 'composite' ? currentRoom.currentStep || 0 : null}
                        mode={currentRoom.timerType === 'composite' ? 'sequence' : 'timer'}
                        theme={theme}
                        isRunning={true}
                        isPaused={false}
                        currentRound={null}
                        isWork={null}
                        rounds={null}
                        style={{ marginBottom: 8 }}
                      />
                    );
                  }
                })()}
              </div>
            )}

            <RoomExpirationModal
              isOpen={showRoomExpirationModal}
              roomId={currentRoom?.id}
              isOwner={currentRoom?.createdBy === RealtimeServiceFactory.getServiceSafe()?.currentUserId}
              onExtend={handleExtendTimer}
              onClose={handleCloseRoom}
              gracePeriodSec={120}
              maxExtensionMinutes={30}
            />

            {/* Timer Info */}
            {!currentRoom.timer && currentRoom.timerType === 'composite' && currentRoom.compositeTimer && (
              <div style={{ marginBottom: 24, textAlign: 'center', fontSize: 13, color: getTextOpacity(theme, 0.6) }}>
                {currentRoom.compositeTimer.steps.length} steps • {Math.floor(currentRoom.duration / 60)} min total
              </div>
            )}

            {/* Chat */}
            <section aria-labelledby="room-chat-heading">
              <h3 id="room-chat-heading" style={{ fontSize: 12, fontWeight: 400, margin: '0 0 12px', color: getTextOpacity(theme, 0.7), textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Chat
              </h3>
              <div
                role="log"
                aria-label="Chat messages"
                tabIndex={0}
                style={{
                  background: 'rgba(255,255,255,0.03)',
                  borderRadius: theme.borderRadius,
                  padding: 16,
                  marginBottom: 12,
                  maxHeight: 300,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12
                }}
              >
                {messages.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 20, color: getTextOpacity(theme, 0.7), fontSize: 13 }}>
                    No messages yet. Say hi! 👋
                  </div>
                ) : (
                  messages.map((msg) => {
                    const participant = currentRoom.participants?.[msg.userId];
                    const isMe = msg.userId === RealtimeServiceFactory.getServiceSafe()?.currentUserId;
                    return (
                      <div
                        key={msg.id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isMe ? 'flex-end' : 'flex-start'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <img 
                            src={participant?.avatarUrl || `https://api.dicebear.com/8.x/identicon/svg?seed=${encodeURIComponent(msg.userId)}`}
                            alt=""
                            style={{ width: 26, height: 26, borderRadius: '50%', objectFit: 'cover' }}
                          />
                          <div style={{ fontSize: 11, color: getTextOpacity(theme, 0.7), marginBottom: 4 }}>
                            {participant?.displayName || 'Unknown'}
                          </div>
                        </div>
                        <div
                          style={{
                            background: isMe ? theme.accent : `rgba(${parseInt(theme.text.slice(1,3),16)},${parseInt(theme.text.slice(3,5),16)},${parseInt(theme.text.slice(5,7),16)},0.1)`,
                            color: isMe ? getContrastColor(theme.accent) : theme.text,
                            borderRadius: theme.borderRadius,
                            padding: '8px 12px',
                            maxWidth: '70%',
                            wordBreak: 'break-word'
                          }}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  ref={chatInputRef}
                  type="text"
                  maxLength={500}
                  placeholder="Type a message..."
                  aria-label="Chat message"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && e.target.value.trim()) {
                      sendMessage(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  style={{
                    flex: 1,
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: theme.borderRadius,
                    padding: 12,
                    color: theme.text,
                    fontSize: 14
                  }}
                />
                <button
                  onClick={() => {
                    if (chatInputRef.current && chatInputRef.current.value.trim()) {
                      sendMessage(chatInputRef.current.value);
                      chatInputRef.current.value = '';
                    }
                  }}
                  aria-label="Send message"
                  title="Send message"
                  style={{
                    background: theme.accent,
                    border: 'none',
                    borderRadius: theme.borderRadius,
                    padding: '12px 20px',
                    color: getContrastColor(theme.accent),
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <Send size={16} aria-hidden="true" />
                </button>
              </div>
            </section>
          </div>
        </>
      )}

      {/* Calendar Export Modal - At Root Level for Access from Room List */}
      {calendarExportRoom && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
            padding: 20
          }}
          onClick={() => setCalendarExportRoom(null)}
        >
          <div
            ref={calendarDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-export-title"
            style={{
              background: theme.card,
              borderRadius: theme.borderRadius,
              padding: 32,
              maxWidth: 500,
              width: '100%'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="calendar-export-title" style={{ margin: 0, marginBottom: 24, fontSize: 20, fontWeight: 700 }}>
              📅 Export "{calendarExportRoom.name}" to Calendar
            </h2>
            <div style={{ marginBottom: 24, padding: 16, background: 'rgba(255,255,255,0.05)', borderRadius: theme.borderRadius }}>
              {calendarExportRoom.scheduledFor ? (
                <>
                  <div style={{ fontSize: 13, color: getTextOpacity(theme, 0.7), marginBottom: 8 }}>
                    📆 Scheduled for: <strong>{new Date(calendarExportRoom.scheduledFor).toLocaleString()}</strong>
                  </div>
                  <div style={{ fontSize: 13, color: getTextOpacity(theme, 0.7) }}>
                    ⏱️ Duration: <strong>{Math.floor(calendarExportRoom.duration / 60)} minutes</strong>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 13, color: getTextOpacity(theme, 0.7), marginBottom: 8 }}>
                    📝 Room: <strong>{calendarExportRoom.name}</strong>
                  </div>
                  <div style={{ fontSize: 13, color: getTextOpacity(theme, 0.7) }}>
                    ⏱️ Default Duration: <strong>{Math.floor(calendarExportRoom.duration / 60)} minutes</strong>
                  </div>
                  <div style={{ fontSize: 12, color: getTextOpacity(theme, 0.5), marginTop: 8, fontStyle: 'italic' }}>
                    💡 This room is not scheduled. You can still export it with a custom time in your calendar.
                  </div>
                </>
              )}
            </div>
            <p style={{ color: getTextOpacity(theme, 0.7), fontSize: 14, marginBottom: 24 }}>
              Choose how to export this room to your calendar:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button
                onClick={() => handleExportToICS(calendarExportRoom)}
                style={{
                  background: 'rgba(34,197,94,0.2)',
                  border: '1px solid rgba(34,197,94,0.5)',
                  borderRadius: theme.borderRadius,
                  padding: 16,
                  color: '#22c55e',
                  cursor: 'pointer',
                  fontSize: 15,
                  fontWeight: 600,
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}
                onMouseEnter={(e) => e.target.style.background = 'rgba(34,197,94,0.3)'}
                onMouseLeave={(e) => e.target.style.background = 'rgba(34,197,94,0.2)'}
              >
                📥 Download .ics File
              </button>
              <button
                onClick={() => handleExportToGoogleCalendar(calendarExportRoom)}
                style={{
                  background: 'rgba(59,130,246,0.2)',
                  border: '1px solid rgba(59,130,246,0.5)',
                  borderRadius: theme.borderRadius,
                  padding: 16,
                  color: '#60a5fa',
                  cursor: 'pointer',
                  fontSize: 15,
                  fontWeight: 600,
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}
                onMouseEnter={(e) => e.target.style.background = 'rgba(59,130,246,0.3)'}
                onMouseLeave={(e) => e.target.style.background = 'rgba(59,130,246,0.2)'}
              >
                📅 Add to Google Calendar
              </button>
              <button
                onClick={() => handleShareRoomLink(calendarExportRoom)}
                style={{
                  background: 'rgba(168,85,247,0.2)',
                  border: '1px solid rgba(168,85,247,0.5)',
                  borderRadius: theme.borderRadius,
                  padding: 16,
                  color: '#c084fc',
                  cursor: 'pointer',
                  fontSize: 15,
                  fontWeight: 600,
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}
                onMouseEnter={(e) => e.target.style.background = 'rgba(168,85,247,0.3)'}
                onMouseLeave={(e) => e.target.style.background = 'rgba(168,85,247,0.2)'}
              >
                🔗 Share Link
              </button>
              <button
                onClick={() => setCalendarExportRoom(null)}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: theme.borderRadius,
                  padding: 16,
                  color: getTextOpacity(theme, 0.75),
                  cursor: 'pointer',
                  fontSize: 15,
                  fontWeight: 600,
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.background = `rgba(${parseInt(theme.text.slice(1,3),16)},${parseInt(theme.text.slice(3,5),16)},${parseInt(theme.text.slice(5,7),16)},0.1)`}
                onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.05)'}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Room Settings Modal */}
      {showRoomSettings && currentRoom && (
        <RoomSettingsModal
          theme={theme}
          room={currentRoom}
          onClose={() => setShowRoomSettings(false)}
          onSave={handleSaveRoomSettings}
          customMusicFiles={customMusicFiles}
          AMBIENT_SOUNDS={AMBIENT_SOUNDS}
        />
      )}
    </>
  );
}

export default FocusRoomsPanel;
