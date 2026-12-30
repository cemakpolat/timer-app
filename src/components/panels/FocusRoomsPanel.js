import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Users, Plus, Clock, Calendar, CalendarClock, CalendarPlus, Download, Link2, FileText, Lightbulb, Timer, Hand, Play, Send, Search, X, LogOut, Settings, Share2, Trash2, Palette } from 'lucide-react';
import { CompactTimerVisualization, MinimalTimerVisualization, CardStackTimerVisualization, TimelineTimerVisualization } from '../TimerVisualizations';
import { useToast } from '../../context/ToastContext';
import RoomSettingsModal from '../FocusRooms/RoomSettingsModal';
import RoomExpirationModal from '../FocusRooms/RoomExpirationModal';
import RealtimeServiceFactory from '../../services/RealtimeServiceFactory';
import { announce } from '../LiveRegion';
import { Button, Card, Chip, IconButton, Identicon, Modal, SectionHeader } from '../ui';
import { getRoomDisplayName, getRoomIcon } from '../ui/icons';
import '../../styles/ff-rooms.css';
import { useDesign } from '../../design/DesignContext';
import { describeStepAmbience, hasStepAmbience } from '../../utils/stepAmbience';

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
  timerVisualization,
  sequence: externalSequence = [],
  mode,
  currentStep,
  customMusicFiles = [],
  AMBIENT_SOUNDS = [],
  followRoomAmbience = true,
  setFollowRoomAmbience,
}) {
  // Use sequence from props (from App.js state when routine is started)
  const sequence = React.useMemo(() => 
    externalSequence && externalSequence.length > 0 ? externalSequence : [],
    [externalSequence]
  );
  
  React.useEffect(() => {
    // (Log removed for production cleanliness)
  }, [sequence]);
  const { label } = useDesign();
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

  const handleStartRoomTimer = () => {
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
      startRoomTimer(firstDuration, 'composite', { steps: compositeSteps, currentStep: currentStep || 0 });
    } else {
      startRoomTimer(currentRoom.duration);
    }
  };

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
          return getRoomDisplayName(a).localeCompare(getRoomDisplayName(b));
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
          <Card style={{ marginBottom: 24 }}>
            <SectionHeader
              headingRef={listHeadingRef}
              icon={<Users size={18} aria-hidden="true" />}
              title={label('rooms.heading')}
              actions={(
                <Button size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setShowCreateRoomModal?.(true)}>
                  {label('rooms.create')}
                </Button>
              )}
            />

            <div style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
              <div className="ff-input-icon">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  className="ff-input"
                  aria-label="Search rooms"
                  placeholder={label('rooms.searchPlaceholder')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={searchTerm ? { paddingRight: 44 } : undefined}
                />
                {searchTerm && (
                  <IconButton
                    label="Clear search"
                    onClick={() => setSearchTerm('')}
                    style={{ position: 'absolute', right: 2, top: '50%', transform: 'translateY(-50%)' }}
                  >
                    <X size={16} aria-hidden="true" />
                  </IconButton>
                )}
              </div>

              <div role="group" aria-label="Filter rooms by category" className="ff-chip-row">
                {ROOM_TAGS.map(tag => {
                  const isSelected = selectedTags.includes(tag.id);
                  return (
                    <Chip
                      key={tag.id}
                      pressed={isSelected}
                      onClick={() => setSelectedTags(isSelected ? selectedTags.filter(t => t !== tag.id) : [...selectedTags, tag.id])}
                    >
                      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: tag.color, flexShrink: 0 }} />
                      {tag.label}
                    </Chip>
                  );
                })}
              </div>

              <span role="status" className="ff-muted" style={{ fontSize: 'var(--ff-text-sm)' }}>
                {filteredRooms.length} room{filteredRooms.length !== 1 ? 's' : ''} found
              </span>
            </div>

            {roomsLoading && rooms.length === 0 ? (
              <div className="ff-muted" style={{ textAlign: 'center', padding: 40 }}>
                Loading rooms...
              </div>
            ) : roomsLoading && rooms.length > 0 ? (
              <div className="ff-muted" style={{ textAlign: 'center', padding: 12 }}>
                Updating rooms...
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="ff-muted" style={{ textAlign: 'center', padding: 40 }}>
                {rooms.length === 0 ? 'No active rooms. Create one to get started!' : 'No rooms match your search criteria.'}
              </div>
            ) : (
              <ul aria-label="Available rooms" className="ff-list">
                {filteredRooms.map(room => {
                  const RoomIcon = getRoomIcon(room);
                  const roomName = getRoomDisplayName(room);
                  const notReady = Boolean(room.status === 'scheduled' && room.scheduledFor && Date.now() < room.scheduledFor);
                  const full = isRoomFull(room);
                  const joinText = full ? 'Full' : notReady ? 'Not Ready' : label('rooms.join');
                  return (
                    <li key={room.id} className="ff-list-item ff-room-item room-card">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h3 style={{ fontSize: 'var(--ff-text-lg)', fontWeight: 650, margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', overflowWrap: 'anywhere' }}>
                          <RoomIcon size={18} strokeWidth={1.75} aria-hidden="true" style={{ flexShrink: 0, opacity: 0.8 }} />
                          {roomName}
                          {room.status === 'scheduled' && (
                            <span style={{ fontSize: 11, background: 'rgba(255,193,7,0.18)', color: '#ffc107', padding: '2px 8px', borderRadius: 999, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <CalendarClock size={12} strokeWidth={1.75} aria-hidden="true" /> Scheduled
                            </span>
                          )}
                        </h3>
                        <div className="ff-meta">
                          <span aria-label={`${getParticipantCount(room)} of ${room.maxParticipants} participants`} role="img">
                            <Users size={14} aria-hidden="true" />
                            {getParticipantCount(room)}/{room.maxParticipants}
                          </span>
                          {room.status === 'scheduled' && room.scheduledFor ? (
                            <span>
                              <Clock size={14} aria-hidden="true" />
                              Available: {new Date(room.scheduledFor).toLocaleString()}
                            </span>
                          ) : room.timer ? (
                            <span>
                              <Clock size={14} aria-hidden="true" />
                              {formatTime(Math.max(0, Math.floor((room.timer.endsAt - Date.now()) / 1000)))} remaining
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="ff-room-item__actions">
                        {room.status === 'scheduled' && room.scheduledFor ? (
                          <IconButton tone="success" label={`Export ${roomName} to calendar`} onClick={() => setCalendarExportRoom(room)}>
                            <Calendar size={16} aria-hidden="true" />
                          </IconButton>
                        ) : (
                          <IconButton tone="accent" label={`Share link to ${roomName}`} onClick={() => handleShareRoomLink(room)}>
                            <Share2 size={16} aria-hidden="true" />
                          </IconButton>
                        )}
                        {RealtimeServiceFactory.getServiceSafe()?.currentUserId === room.createdBy && (
                          <IconButton
                            tone="danger"
                            label={`Delete ${roomName}`}
                            onClick={async () => {
                              try {
                                await deleteRoom(room.id);
                                showToast('Room deleted', 'success', 3000);
                              } catch (err) {
                                const msg = err?.message || 'Failed to delete room';
                                showToast(msg, 'error', 5000);
                              }
                            }}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </IconButton>
                        )}
                        <Button
                          size="sm"
                          variant={full || notReady ? 'secondary' : 'primary'}
                          onClick={() => handleJoinRoom(room.id)}
                          aria-label={`${full ? 'Full' : notReady ? 'Not ready' : 'Join'}: ${roomName}`}
                          disabled={full || notReady}
                        >
                          {joinText}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </>
      ) : (
        <>
          {/* Active Room View */}
          <Card className="ff-room-view">
            <div className="ff-room-view__header">
              <div style={{ minWidth: 0 }}>
                <h2 ref={roomHeadingRef} tabIndex={-1} className="ff-room-view__title ff-heading" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {React.createElement(getRoomIcon(currentRoom), { size: 22, strokeWidth: 1.75, 'aria-hidden': true, style: { flexShrink: 0, opacity: 0.8 } })}
                  {getRoomDisplayName(currentRoom)}
                </h2>
                <div className="ff-hint">
                  Host: {currentRoom.creatorName || currentRoom.createdBy}
                </div>
              </div>
              <div className="ff-room-view__actions">
                <IconButton label="Leave Room" className="ff-icon-btn--boxed" onClick={leaveRoom}>
                  <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                </IconButton>
                {isRoomOwner && (
                  <IconButton
                    label="Delete Room"
                    tone="danger"
                    className="ff-icon-btn--boxed"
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
                  >
                    <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                  </IconButton>
                )}
                {isRoomOwner && (
                  <IconButton label="Room Settings" className="ff-icon-btn--boxed" aria-haspopup="dialog" onClick={() => setShowRoomSettings(true)}>
                    <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
                  </IconButton>
                )}
                <IconButton label="Share Room Link" tone="accent" className="ff-icon-btn--boxed" onClick={() => handleShareRoomLink(currentRoom)}>
                  <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
                </IconButton>
                {currentRoom.scheduledFor && (
                  <IconButton label="Export to Calendar" tone="success" className="ff-icon-btn--boxed" aria-haspopup="dialog" onClick={() => setCalendarExportRoom(currentRoom)}>
                    <Calendar size={16} strokeWidth={1.75} aria-hidden="true" />
                  </IconButton>
                )}
                {!currentRoom.timer && !isRoomOwner && (
                  <span className="ff-hint">Waiting for the host to start</span>
                )}
                {!currentRoom.timer && isRoomOwner && (
                  <Button
                    size="sm"
                    onClick={handleStartRoomTimer}
                    title={`Start ${currentRoom.timerType === 'composite' ? 'Sequence' : 'Timer'}`}
                    aria-label={`Start ${currentRoom.timerType === 'composite' ? 'Sequence' : 'Timer'}`}
                    icon={<Play size={16} strokeWidth={1.75} aria-hidden="true" />}
                  >
                    Start
                  </Button>
                )}
              </div>
            </div>

            {/* Participants */}
            <section aria-labelledby="room-participants-heading" className="ff-room-view__section">
              <h3 id="room-participants-heading" className="ff-section__title ff-room-view__section-title">
                Participants ({getParticipantCount(currentRoom)}/{currentRoom.maxParticipants})
              </h3>
              <ul className="ff-room-people">
                {Object.entries(currentRoom.participants || {}).map(([userId, participant]) => (
                  <li key={userId} className="ff-room-person">
                    <Identicon seed={userId} className="ff-room-avatar" />
                    <span>{participant.displayName}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Room Timer */}
            {currentRoom.timer && (
              <div
                key={`timer-${currentRoom.currentStep}-${currentRoom.timerType}`}
                className="ff-room-timer"
              >
                {(() => {
                  // stepEndsAt/stepDurationSec are derived per client for composite rooms (useFocusRoom)
                  const remainingTime = Math.max(0, Math.floor(((currentRoom.timer.stepEndsAt || currentRoom.timer.endsAt) - Date.now()) / 1000));
                  const totalTime = currentRoom.timerType === 'composite' ?
                    (currentRoom.timer.stepDurationSec || currentRoom.compositeTimer?.steps?.[currentRoom.currentStep || 0]?.duration ||
                     currentRoom.compositeTimer?.exercises?.[currentRoom.currentStep || 0]?.duration || 0) :
                    currentRoom.timer.duration;
                  const compositeItems = currentRoom.compositeTimer?.steps || currentRoom.compositeTimer?.exercises || [];
                  const itemType = currentRoom.compositeTimer?.steps ? 'steps' : 'exercises';
                  const activeStep = currentRoom.currentStep || 0;
                  if (timerVisualization === 'default') {
                    return (
                      <div className="ff-room-timer__default">
                        {currentRoom.timerType === 'composite' && compositeItems.length > 0 && (
                          <div className="ff-room-timer__dots" aria-hidden="true">
                            {compositeItems.map((item, idx) => (
                              <React.Fragment key={idx}>
                                <span
                                  className={`ff-room-timer__dot${idx === activeStep ? ' is-active' : idx < activeStep ? ' is-done' : ''}`}
                                  style={idx === activeStep && item.color ? { background: item.color, boxShadow: `0 0 12px ${item.color}` } : undefined}
                                />
                                {idx < compositeItems.length - 1 && (
                                  <span className={`ff-room-timer__line${idx < activeStep ? ' is-done' : ''}`} />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        )}
                        {currentRoom.timerType === 'composite' && compositeItems.length > 0 && (
                          <ol className="ff-room-timer__steps" aria-label="Steps">
                            {compositeItems.map((item, idx) => (
                              <li
                                key={idx}
                                className={idx === activeStep ? 'is-active' : idx < activeStep ? 'is-done' : undefined}
                                aria-current={idx === activeStep ? 'step' : undefined}
                              >
                                {item.name}
                              </li>
                            ))}
                          </ol>
                        )}
                        <div className="ff-room-timer__time">
                          {formatTime(remainingTime)}
                        </div>
                        <div className="ff-room-timer__label">
                          {currentRoom.timerType === 'composite' ? `${itemType === 'steps' ? 'Step' : 'Exercise'} ${activeStep + 1} of ${compositeItems.length}` : 'Time Remaining'}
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
                        currentStep={currentRoom.timerType === 'composite' ? activeStep : null}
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

            {currentRoom.timerType === 'composite' && (() => {
              const steps = currentRoom.compositeTimer?.steps || currentRoom.compositeTimer?.exercises || [];
              if (!steps.some(hasStepAmbience)) return null;
              const phaseLabel = currentRoom.timer ? describeStepAmbience(steps[currentRoom.currentStep || 0]) : '';
              return (
                <div className="ff-room-view__phase-row">
                  {phaseLabel && (
                    <p className="ff-hint ff-room-view__phase">
                      <Palette size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Phase ambience: {phaseLabel}{followRoomAmbience ? '' : ' (off for you)'}</span>
                    </p>
                  )}
                  {setFollowRoomAmbience && (
                    <label className="ff-check ff-hint">
                      <input
                        type="checkbox"
                        checked={followRoomAmbience}
                        onChange={(e) => setFollowRoomAmbience(e.target.checked)}
                      />
                      Follow room ambience
                    </label>
                  )}
                </div>
              );
            })()}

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
              <p className="ff-hint ff-room-view__section" style={{ textAlign: 'center' }}>
                {currentRoom.compositeTimer.steps.length} steps • {Math.floor(currentRoom.duration / 60)} min total
              </p>
            )}

            {/* Chat */}
            <section aria-labelledby="room-chat-heading">
              <h3 id="room-chat-heading" className="ff-section__title ff-room-view__section-title">
                Chat
              </h3>
              <div
                role="log"
                aria-label="Chat messages"
                tabIndex={0}
                className="ff-room-chat-log"
              >
                {messages.length === 0 ? (
                  <div className="ff-muted" style={{ textAlign: 'center', padding: 20, fontSize: 'var(--ff-text-sm)' }}>
                    No messages yet. Say hi! <Hand size={14} strokeWidth={1.75} aria-hidden="true" />
                  </div>
                ) : (
                  messages.map((msg) => {
                    const participant = currentRoom.participants?.[msg.userId];
                    const isMe = msg.userId === RealtimeServiceFactory.getServiceSafe()?.currentUserId;
                    return (
                      <div key={msg.id} className={`ff-room-msg${isMe ? ' ff-room-msg--me' : ''}`}>
                        <div className="ff-room-msg__author">
                          <Identicon seed={msg.userId} className="ff-room-avatar ff-room-avatar--sm" />
                          {participant?.displayName || 'Unknown'}
                        </div>
                        <div className="ff-room-msg__bubble">
                          {msg.text}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="ff-room-chat-form">
                <input
                  ref={chatInputRef}
                  type="text"
                  className="ff-input"
                  maxLength={500}
                  placeholder="Type a message..."
                  aria-label="Chat message"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && e.target.value.trim()) {
                      sendMessage(e.target.value);
                      e.target.value = '';
                    }
                  }}
                />
                <IconButton
                  label="Send message"
                  className="ff-icon-btn--filled ff-icon-btn--lg"
                  onClick={() => {
                    if (chatInputRef.current && chatInputRef.current.value.trim()) {
                      sendMessage(chatInputRef.current.value);
                      chatInputRef.current.value = '';
                    }
                  }}
                >
                  <Send size={18} strokeWidth={1.75} aria-hidden="true" />
                </IconButton>
              </div>
            </section>
          </Card>
        </>
      )}

      {/* Calendar Export Modal - At Root Level for Access from Room List */}
      {calendarExportRoom && (
        <Modal
          onClose={closeCalendarExport}
          titleId="calendar-export-title"
          title={`Export "${calendarExportRoom.name}" to Calendar`}
          subtitle="Choose how to export this room to your calendar:"
          icon={<CalendarPlus size={22} strokeWidth={1.75} />}
          size="sm"
          footer={<Button variant="secondary" onClick={closeCalendarExport}>Cancel</Button>}
        >
          <div className="ff-rooms-summary">
            {calendarExportRoom.scheduledFor ? (
              <>
                <div className="ff-kv">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CalendarClock size={14} strokeWidth={1.75} aria-hidden="true" /> Scheduled for:</span>
                  <strong>{new Date(calendarExportRoom.scheduledFor).toLocaleString()}</strong>
                </div>
                <div className="ff-kv">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Timer size={14} strokeWidth={1.75} aria-hidden="true" /> Duration:</span>
                  <strong>{Math.floor(calendarExportRoom.duration / 60)} minutes</strong>
                </div>
              </>
            ) : (
              <>
                <div className="ff-kv">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><FileText size={14} strokeWidth={1.75} aria-hidden="true" /> Room:</span>
                  <strong>{calendarExportRoom.name}</strong>
                </div>
                <div className="ff-kv">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Timer size={14} strokeWidth={1.75} aria-hidden="true" /> Default Duration:</span>
                  <strong>{Math.floor(calendarExportRoom.duration / 60)} minutes</strong>
                </div>
              </>
            )}
          </div>
          {!calendarExportRoom.scheduledFor && (
            <div className="ff-callout ff-callout--plain">
              <Lightbulb size={18} strokeWidth={1.75} aria-hidden="true" style={{ color: 'var(--ff-accent)' }} />
              <p style={{ margin: 0 }}>This room is not scheduled. You can still export it with a custom time in your calendar.</p>
            </div>
          )}
          <div className="ff-stack" style={{ gap: 10 }}>
            <button type="button" className="ff-option" onClick={() => handleExportToICS(calendarExportRoom)}>
              <span className="ff-option__icon" aria-hidden="true"><Download size={18} strokeWidth={1.75} /></span>
              <span className="ff-option__text">
                <span className="ff-option__title">Download .ics File</span>
                <span className="ff-option__desc">Apple Calendar, Outlook and most calendar apps</span>
              </span>
            </button>
            <button type="button" className="ff-option" onClick={() => handleExportToGoogleCalendar(calendarExportRoom)}>
              <span className="ff-option__icon" aria-hidden="true"><CalendarPlus size={18} strokeWidth={1.75} /></span>
              <span className="ff-option__text">
                <span className="ff-option__title">Add to Google Calendar</span>
                <span className="ff-option__desc">Opens Google Calendar in a new tab</span>
              </span>
            </button>
            <button type="button" className="ff-option" onClick={() => handleShareRoomLink(calendarExportRoom)}>
              <span className="ff-option__icon" aria-hidden="true"><Link2 size={18} strokeWidth={1.75} /></span>
              <span className="ff-option__text">
                <span className="ff-option__title">Share Link</span>
                <span className="ff-option__desc">Copy an invite link for this room</span>
              </span>
            </button>
          </div>
        </Modal>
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
