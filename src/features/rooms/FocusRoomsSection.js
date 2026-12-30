import React, { lazy } from 'react';
import { AMBIENT_SOUNDS } from '../../utils/constants';
import { formatTime } from '../../utils/formatters';

const FocusRoomsPanel = lazy(() => import('../../components/panels/FocusRoomsPanel'));

// Renders the lazy FocusRoomsPanel; must be inside a Suspense boundary.
export default function FocusRoomsSection({ theme, rooms, timer, activeBackground, timerVisualization, customMusicFiles }) {
  return (
    <FocusRoomsPanel
      theme={theme}
      currentRoom={rooms.currentRoom}
      rooms={rooms.rooms}
      roomsLoading={rooms.loading}
      messages={rooms.messages}
      showRoomSettings={rooms.showRoomSettings}
      showRoomExpirationModal={rooms.showRoomExpirationModal}
      calendarExportRoom={rooms.calendarExportRoom}
      chatInputRef={rooms.chatInputRef}
      handleJoinRoom={rooms.handleJoinRoom}
      leaveRoom={rooms.leaveRoom}
      deleteRoom={rooms.deleteRoom}
      setShowRoomSettings={rooms.setShowRoomSettings}
      setCalendarExportRoom={rooms.setCalendarExportRoom}
      handleSaveRoomSettings={rooms.handleSaveRoomSettings}
      sendMessage={rooms.sendMessage}
      startRoomTimer={rooms.startRoomTimer}
      handleExtendTimer={rooms.handleExtendTimer}
      handleCloseRoom={rooms.handleCloseRoom}
      handleExportToICS={rooms.handleExportToICS}
      handleExportToGoogleCalendar={rooms.handleExportToGoogleCalendar}
      handleShareRoomLink={rooms.handleShareRoomLink}
      formatTime={formatTime}
      getParticipantCount={rooms.getParticipantCount}
      isRoomFull={rooms.isRoomFull}
      setShowCreateRoomModal={rooms.setShowCreateRoomModal}
      activeBackground={activeBackground}
      timerVisualization={timerVisualization}
      sequence={timer.sequence}
      mode={timer.mode}
      currentStep={timer.currentStep}
      customMusicFiles={customMusicFiles}
      AMBIENT_SOUNDS={AMBIENT_SOUNDS}
      followRoomAmbience={rooms.followRoomAmbience}
      setFollowRoomAmbience={rooms.setFollowRoomAmbience}
    />
  );
}
