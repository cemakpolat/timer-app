import { useEffect, useRef, useState } from 'react';
import useRoomFlow from '../../hooks/useRoomFlow';
import { downloadICSFile, generateGoogleCalendarURL } from '../../services/calendar/calendarService';
import shareService from '../../services/shareService';
import { getRoomPhaseAmbience } from '../../utils/stepAmbience';

// Crossfade between phase sounds, matching the visual scene fade
const PHASE_SOUND_FADE_MS = 1500;

const dispatchToast = (message, type, ttl) => {
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { message, type, ttl } }));
};

/**
 * Room state, handlers and room-related effects (ambient auto-start, room timer
 * expiry). `focusRoom` is the result of useFocusRoom(), called by the parent
 * because the timer controller also needs the current room.
 */
export default function useRoomsController({
  focusRoom,
  mode,
  isRunning,
  sequence,
  currentStep,
  getSoundFile,
  startAmbient,
  stopAmbient,
  followRoomAmbience = true,
  setFollowRoomAmbience,
}) {
  const {
    rooms,
    currentRoom,
    fetchRooms,
    createRoom,
    joinRoom,
    leaveRoom,
    updateRoomSettings,
    startTimer: startRoomTimer,
    extendTimer: extendRoomTimer,
  } = focusRoom;

  // Force re-render for room timer countdown
  const [, forceUpdate] = useState(0);
  const [showTemplateSelector, setShowTemplateSelector] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [calendarExportRoom, setCalendarExportRoom] = useState(null);
  const chatInputRef = useRef(null);

  const handleExportToICS = (room) => {
    console.log('handleExportToICS called with room:', room?.name);
    try {
      downloadICSFile(room);
      console.log('downloadICSFile completed successfully');
      dispatchToast('Calendar file downloaded', 'success', 3000);
      setCalendarExportRoom(null);
    } catch (err) {
      console.error('Error exporting to ICS:', err);
      dispatchToast('Failed to export calendar file: ' + err.message, 'error', 5000);
    }
  };

  const handleExportToGoogleCalendar = (room) => {
    try {
      const url = generateGoogleCalendarURL(room);
      window.open(url, '_blank');
      dispatchToast('Opening Google Calendar', 'info', 3000);
      setCalendarExportRoom(null);
    } catch (err) {
      console.error('Error exporting to Google Calendar:', err);
      dispatchToast('Failed to open Google Calendar', 'error', 3000);
    }
  };

  const handleShareRoomLink = (room) => {
    try {
      const link = shareService.generateRoomShareLink(room.id);
      navigator.clipboard.writeText(link);
      dispatchToast('Room link copied to clipboard', 'success', 3000);
      setCalendarExportRoom(null);
    } catch (err) {
      console.error('Error sharing room link:', err);
      dispatchToast('Failed to copy link', 'error', 3000);
    }
  };

  const roomFlow = useRoomFlow({
    currentRoom,
    updateRoomSettings,
    fetchRooms,
    extendRoomTimer,
    leaveRoom,
    joinRoom,
    createRoom,
    rooms,
    mode,
    isRunning,
    sequence,
    currentStep,
    startRoomTimer,
    selectedTemplate,
    setSelectedTemplate,
    setShowTemplateSelector,
  });
  const { timerExpired, setTimerExpired, setShowRoomExpirationModal, setPrefillTemplateId, setShowCreateRoomModal } = roomFlow;

  // Track which rooms have had their ambient music started to avoid re-triggering
  const ambientStartedRoomsRef = useRef(new Set());

  // Auto-start ambient music when joining a room with ambient configured (separate from timer logic)
  useEffect(() => {
    if (currentRoom?.id && currentRoom.ambientAutoStart && currentRoom.ambientSound) {
      // Only start once per room to avoid repeated calls
      if (!ambientStartedRoomsRef.current.has(currentRoom.id)) {
        try {
          const sf = getSoundFile(currentRoom.ambientSound);
          if (sf) {
            console.log(`Starting ambient for room ${currentRoom.id}:`, currentRoom.ambientSound);
            startAmbient(sf);
            ambientStartedRoomsRef.current.add(currentRoom.id);
          }
        } catch (e) {
          console.warn('Failed to auto-start room ambient:', e);
        }
      }
    } else if (currentRoom === null) {
      // When leaving a room, stop ambient and clear the tracking set
      try {
        stopAmbient();
      } catch (e) {}
      ambientStartedRoomsRef.current.clear();
    }
  }, [currentRoom, getSoundFile, startAmbient, stopAmbient]);

  // Phase ambience: a composite step can switch the room's sound (or silence it).
  // Every member derives the same step, so everyone hears the same thing. Sound only
  // changes on phase transitions, so a member who stops it keeps it off for that phase.
  const phaseAmbience = followRoomAmbience ? getRoomPhaseAmbience(currentRoom) : null;
  const phaseKey = phaseAmbience ? phaseAmbience.key : null;
  const phaseSound = phaseAmbience ? phaseAmbience.sound : undefined;
  const phaseSoundFile = phaseSound ? phaseSound.file : phaseSound;
  const lastPhaseKeyRef = useRef(null);
  const phaseSoundActiveRef = useRef(false);
  const roomAmbientRef = useRef(null);
  roomAmbientRef.current = currentRoom?.ambientAutoStart && currentRoom.ambientSound ? currentRoom.ambientSound : null;

  useEffect(() => {
    if (phaseKey === lastPhaseKeyRef.current) return;
    lastPhaseKeyRef.current = phaseKey;

    try {
      if (phaseKey && phaseSoundFile !== undefined) {
        if (phaseSoundFile) startAmbient(phaseSoundFile, { fadeMs: PHASE_SOUND_FADE_MS });
        else stopAmbient({ fadeMs: PHASE_SOUND_FADE_MS });
        phaseSoundActiveRef.current = true;
      } else if (phaseSoundActiveRef.current) {
        // Previous phase overrode the sound: return to the room's music (if any).
        phaseSoundActiveRef.current = false;
        const roomFile = roomAmbientRef.current ? getSoundFile(roomAmbientRef.current) : null;
        if (roomFile && currentRoom) startAmbient(roomFile, { fadeMs: PHASE_SOUND_FADE_MS });
        else stopAmbient({ fadeMs: PHASE_SOUND_FADE_MS });
      }
    } catch (e) {
      console.warn('Failed to apply phase ambience sound:', e);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseKey, phaseSoundFile]);

  useEffect(() => {
    if (currentRoom?.timer) {
      const interval = setInterval(() => {
        // Check if timer has expired
        const timeRemainingSec = Math.max(0, Math.floor((currentRoom.timer.endsAt - Date.now()) / 1000));
        // Multi-step room timers carry the whole sequence in timer.endsAt, so every
        // client derives the current step locally and nobody writes the next step.
        if (timeRemainingSec === 0 && !timerExpired) {
          setTimerExpired(true);
          setShowRoomExpirationModal(true);
        }
        forceUpdate(n => n + 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setTimerExpired(false);
      setShowRoomExpirationModal(false);
    }
  }, [
    currentRoom?.timer,
    timerExpired,
    setTimerExpired,
    setShowRoomExpirationModal
  ]);

  const openRoutineRoomTemplateSelector = () => {
    // Set up room creation with workout template
    setShowTemplateSelector(true);
    dispatchToast('Create a Focus Room and select "Fitness Class" template!', 'info', 5000);
  };

  const openCreateRoomWithTemplate = (workout) => {
    // Open the Create Room Modal with the workout template prefilled
    setPrefillTemplateId(workout.id);
    setShowCreateRoomModal(true);
  };

  return {
    ...focusRoom,
    startRoomTimer,
    extendRoomTimer,
    ...roomFlow,
    showTemplateSelector,
    setShowTemplateSelector,
    selectedTemplate,
    calendarExportRoom,
    setCalendarExportRoom,
    chatInputRef,
    handleExportToICS,
    handleExportToGoogleCalendar,
    handleShareRoomLink,
    openRoutineRoomTemplateSelector,
    openCreateRoomWithTemplate,
    followRoomAmbience,
    setFollowRoomAmbience,
  };
}
