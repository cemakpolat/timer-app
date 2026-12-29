import React from 'react';
import EditTimerModal from '../EditTimerModal';
import WeatherEffect from '../WeatherEffect';
import RoomTemplateSelectorModal from '../../features/rooms/RoomTemplateSelectorModal';
import WeatherCustomizationModal from '../../features/settings/WeatherCustomizationModal';

// Weather canvas and modals rendered after the main content.
export default function AppBottomLayers({ theme, settings, library, rooms }) {
  const { weatherEffect, weatherConfig, showWorldClocks } = settings;
  const { showEditTimerModal, editingTimer, closeEditTimer, saveEditedTimer } = library;

  return (
    <>
      {/* Weather Effect Canvas */}
      {weatherEffect !== 'none' && !showWorldClocks && (
        <WeatherEffect type={weatherEffect} config={weatherConfig[weatherEffect]} />
      )}

      {/* Edit cloned timer modal */}
      {showEditTimerModal && editingTimer && (
        <EditTimerModal
          theme={theme}
          timer={editingTimer}
          onClose={closeEditTimer}
          onSave={saveEditedTimer}
        />
      )}

      {/* Room Template Selector Modal */}
      {rooms.showTemplateSelector && <RoomTemplateSelectorModal theme={theme} rooms={rooms} />}

      {/* Weather Customization Modal */}
      {settings.editingWeather && <WeatherCustomizationModal theme={theme} settings={settings} />}
    </>
  );
}
