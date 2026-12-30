import React, { useState, useRef, useEffect } from 'react';
import useDialogFocus from '../../hooks/useDialogFocus';
import { useModal } from '../../context/ModalContext';
import { Play, Pause, Square, Repeat1, Shuffle, ListEnd, Settings, Music, Save } from 'lucide-react';
import { formatMusicTime } from '../../utils/formatters';
import { Button, Modal, Select } from '../ui';
import '../../styles/ff-rooms.css';

const RoomSettingsModal = ({ room, onClose, onSave, customMusicFiles = [], AMBIENT_SOUNDS = [] }) => {
  const initialMinutes = room && typeof room.emptyRoomRemovalDelaySec === 'number' ? Math.round(room.emptyRoomRemovalDelaySec / 60) : 2;
  const [emptyRoomDelay, setEmptyRoomDelay] = useState(initialMinutes);
  const [roomName, setRoomName] = useState(room?.name || '');
  const dialogRef = useDialogFocus({ onClose });
  const { alert } = useModal();
  
  // Music playback state
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedMusicId, setSelectedMusicId] = useState(null);
  const [repeatMode, setRepeatMode] = useState('sequential'); // sequential, random, repeat-one
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const objectUrlRef = useRef(null);

  // Combine custom music files and built-in ambient sounds
  const allAvailableMusic = [
    ...customMusicFiles.map(file => ({ ...file, type: 'custom' })),
    ...AMBIENT_SOUNDS.filter(sound => sound.name !== 'None').map(sound => ({ 
      id: `builtin_${sound.name}`, 
      name: sound.name, 
      file: sound.file,
      type: 'builtin'
    }))
  ];

  const firstAvailableMusic = allAvailableMusic.length > 0 ? allAvailableMusic[0] : null;

  const selectedTrack = allAvailableMusic.find((track) => track.id === selectedMusicId) || null;

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const resolveTrackUrl = (track) => {
    if (!track) {
      return '';
    }

    if (track.url) {
      return track.url;
    }

    if (track.blob) {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      objectUrlRef.current = URL.createObjectURL(track.blob);
      return objectUrlRef.current;
    }

    return track.file || '';
  };

  const getResolvedDuration = (audioElement) => {
    if (!audioElement) {
      return 0;
    }

    if (Number.isFinite(audioElement.duration) && audioElement.duration > 0) {
      return audioElement.duration;
    }

    if (audioElement.seekable && audioElement.seekable.length > 0) {
      const seekableEnd = audioElement.seekable.end(audioElement.seekable.length - 1);
      if (Number.isFinite(seekableEnd) && seekableEnd > 0) {
        return seekableEnd;
      }
    }

    return 0;
  };

  const playTrack = async (track, startTime = 0) => {
    if (!audioRef.current || !track) {
      return false;
    }

    const nextSrc = resolveTrackUrl(track);
    if (!nextSrc) {
      return false;
    }

    try {
      if (audioRef.current.src !== nextSrc) {
        audioRef.current.src = nextSrc;
      }
      audioRef.current.currentTime = startTime;
      await audioRef.current.play();
      setSelectedMusicId(track.id);
      setIsPlaying(true);
      return true;
    } catch (_error) {
      setIsPlaying(false);
      return false;
    }
  };

  const getNextTrack = () => {
    if (allAvailableMusic.length === 0) {
      return null;
    }

    if (repeatMode === 'random') {
      if (allAvailableMusic.length === 1) {
        return allAvailableMusic[0];
      }

      const currentIndex = allAvailableMusic.findIndex((track) => track.id === selectedMusicId);
      let randomIndex = Math.floor(Math.random() * allAvailableMusic.length);
      if (randomIndex === currentIndex) {
        randomIndex = (randomIndex + 1) % allAvailableMusic.length;
      }
      return allAvailableMusic[randomIndex];
    }

    const currentIndex = allAvailableMusic.findIndex((track) => track.id === selectedMusicId);
    if (currentIndex === -1) {
      return allAvailableMusic[0];
    }

    return allAvailableMusic[(currentIndex + 1) % allAvailableMusic.length];
  };

  const handlePlayClick = () => {
    if (!audioRef.current) return;

    const music = selectedTrack || firstAvailableMusic;
    if (!music) {
      alert('No music files available');
      return;
    }

    if (isPlaying && selectedMusicId === music.id) {
      // Already playing this track, pause it
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      playTrack(music, selectedMusicId === music.id ? currentTime : 0);
    }
  };

  const handleStopClick = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(getResolvedDuration(audioRef.current));
    }
  };

  const handleRepeatClick = () => {
    const modes = ['sequential', 'random', 'repeat-one'];
    const currentIndex = modes.indexOf(repeatMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setRepeatMode(nextMode);
  };

  const handleTimeUpdate = (e) => {
    setCurrentTime(e.currentTarget.currentTime);
    const nextDuration = getResolvedDuration(e.currentTarget);
    if (nextDuration > 0 && nextDuration !== duration) {
      setDuration(nextDuration);
    }
  };

  const handleLoadedMetadata = (e) => {
    setDuration(getResolvedDuration(e.currentTarget));
  };

  const handleAudioEnd = async () => {
    if (repeatMode === 'repeat-one') {
      audioRef.current.currentTime = 0;
      await audioRef.current.play();
      return;
    }

    const nextTrack = getNextTrack();
    if (!nextTrack) {
      setIsPlaying(false);
      setCurrentTime(0);
      return;
    }

    const didPlay = await playTrack(nextTrack, 0);
    if (!didPlay) {
      setIsPlaying(false);
      setCurrentTime(0);
    }
  };

  const getRepeatLabel = () => {
    switch (repeatMode) {
      case 'repeat-one': return 'Repeat';
      case 'random': return 'Random';
      case 'sequential': return 'Next';
      default: return 'Repeat';
    }
  };

  const getRepeatIcon = () => {
    if (repeatMode === 'random') return <Shuffle size={16} strokeWidth={1.75} aria-hidden="true" />;
    if (repeatMode === 'repeat-one') return <Repeat1 size={16} strokeWidth={1.75} aria-hidden="true" />;
    return <ListEnd size={16} strokeWidth={1.75} aria-hidden="true" />;
  };

  const hasDuration = Number.isFinite(duration) && duration > 0;
  const progressPercent = hasDuration ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const handleSave = async (e) => {
    e.preventDefault();
    
    if (!roomName.trim()) {
      await alert('Room name cannot be empty');
      return;
    }
    
    // Convert minutes to seconds; use null to remove the field (disable)
    const payload = { name: roomName.trim() };
    if (emptyRoomDelay && !Number.isNaN(parseInt(emptyRoomDelay, 10)) && parseInt(emptyRoomDelay, 10) > 0) {
      payload.emptyRoomRemovalDelaySec = parseInt(emptyRoomDelay, 10) * 60;
    } else {
      // explicitly remove the field by setting null
      payload.emptyRoomRemovalDelaySec = null;
    }

    try {
      await onSave(payload);
      onClose();
    } catch (err) {
      const msg = err?.message || 'Failed to save settings';
      // fallback: use modal alert to inform user
      await alert(msg);
    }
  };

  return (
    <Modal
      dialogRef={dialogRef}
      onClose={onClose}
      titleId="room-settings-title"
      title="Room Settings"
      subtitle={room?.name ? `Manage “${room.name}”` : undefined}
      icon={<Settings size={22} strokeWidth={1.75} />}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="room-settings-form" icon={<Save size={17} strokeWidth={1.75} aria-hidden="true" />}>Save</Button>
        </>
      }
    >
      <form id="room-settings-form" onSubmit={handleSave} className="ff-form">
        <section className="ff-section" aria-labelledby="room-settings-general-title">
          <h3 id="room-settings-general-title" className="ff-section__title">General</h3>
          <div className="ff-field">
            <label htmlFor="room-settings-name" className="ff-field__label">Room Name</label>
            <input
              id="room-settings-name"
              data-autofocus
              type="text"
              className="ff-input"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Enter room name"
            />
          </div>
          <div className="ff-field">
            <label htmlFor="room-settings-empty-delay" className="ff-field__label">Empty-room removal delay (minutes)</label>
            <input
              id="room-settings-empty-delay"
              aria-describedby="room-settings-empty-delay-hint"
              type="number"
              min="0"
              max="1440"
              className="ff-input ff-input--number ff-input--short"
              value={emptyRoomDelay}
              onChange={(e) => setEmptyRoomDelay(Math.max(0, Math.min(1440, parseInt(e.target.value) || 0)))}
            />
            <p id="room-settings-empty-delay-hint" className="ff-hint">Set to 0 to disable automatic empty-room removal.</p>
          </div>
        </section>

        {/* Music Playback Controls */}
        <section className="ff-section" aria-labelledby="room-settings-music-title">
          <h3 id="room-settings-music-title" className="ff-section__title">
            <Music size={14} strokeWidth={1.75} aria-hidden="true" /> Session Music Control
          </h3>

          {allAvailableMusic.length === 0 ? (
            <div className="ff-callout ff-callout--plain">
              <Music size={18} strokeWidth={1.75} aria-hidden="true" />
              <p style={{ margin: 0 }}>
                No music available. Upload custom music files in Settings → Music or check if built-in sounds are configured.
              </p>
            </div>
          ) : (
            <>
              <div className="ff-field">
                <label htmlFor="room-settings-music" className="ff-field__label">Track</label>
                <Select
                  id="room-settings-music"
                  className="ff-input ff-select"
                  value={selectedMusicId || ''}
                  onChange={async (e) => {
                    const nextId = e.target.value || null;
                    setSelectedMusicId(nextId);

                    if (!nextId || !isPlaying) {
                      return;
                    }

                    const nextTrack = allAvailableMusic.find((track) => track.id === nextId);
                    if (nextTrack) {
                      await playTrack(nextTrack, 0);
                    }
                  }}
                >
                  <option value="">
                    {firstAvailableMusic ? `Default: ${firstAvailableMusic.name}` : 'Select music...'}
                  </option>
                  {customMusicFiles.length > 0 && (
                    <optgroup label="Your Music">
                      {customMusicFiles.map(music => (
                        <option key={music.id} value={music.id}>
                          {music.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {AMBIENT_SOUNDS.filter(sound => sound.name !== 'None').length > 0 && (
                    <optgroup label="Built-in Sounds">
                      {AMBIENT_SOUNDS.filter(sound => sound.name !== 'None').map(sound => (
                        <option key={`builtin_${sound.name}`} value={`builtin_${sound.name}`}>
                          {sound.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </Select>
              </div>

              {/* Progress Bar */}
              {hasDuration && (
                <div className="ff-rooms-progress">
                  <span style={{ minWidth: 34 }}>{formatMusicTime(currentTime)}</span>
                  <input
                    type="range"
                    className="ff-range"
                    aria-label="Playback position"
                    min="0"
                    max={duration}
                    value={currentTime}
                    onChange={(e) => {
                      const newTime = parseFloat(e.target.value);
                      if (audioRef.current) {
                        audioRef.current.currentTime = newTime;
                        setCurrentTime(newTime);
                      }
                    }}
                    style={{
                      flex: 1,
                      background: `linear-gradient(to right, var(--ff-accent) 0%, var(--ff-accent) ${progressPercent}%, var(--ff-surface-3) ${progressPercent}%, var(--ff-surface-3) 100%)`
                    }}
                  />
                  <span style={{ minWidth: 34, textAlign: 'right' }}>{formatMusicTime(duration)}</span>
                </div>
              )}

              {/* Playback Controls */}
              <div className="ff-button-row" style={{ flexWrap: 'wrap' }}>
                <Button
                  size="sm"
                  variant={isPlaying ? 'primary' : 'secondary'}
                  onClick={handlePlayClick}
                  disabled={allAvailableMusic.length === 0}
                  title={isPlaying ? 'Pause' : 'Play'}
                  icon={isPlaying ? <Pause size={16} strokeWidth={1.75} aria-hidden="true" /> : <Play size={16} strokeWidth={1.75} aria-hidden="true" />}
                >
                  {isPlaying ? 'Pause' : 'Play'}
                </Button>
                <Button
                  size="sm"
                  variant={isPlaying ? 'danger' : 'secondary'}
                  onClick={handleStopClick}
                  disabled={!isPlaying}
                  title="Stop music completely"
                  icon={<Square size={14} strokeWidth={1.75} aria-hidden="true" />}
                >
                  Stop
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleRepeatClick}
                  disabled={allAvailableMusic.length === 0}
                  title={`Repeat mode: ${repeatMode}`}
                  icon={getRepeatIcon()}
                >
                  {getRepeatLabel()}
                </Button>
              </div>

              <p className="ff-hint">
                {repeatMode === 'repeat-one' && 'Repeat: Play same song again'}
                {repeatMode === 'random' && 'Random: Play songs in random order'}
                {repeatMode === 'sequential' && 'Next: Move to the next song automatically'}
              </p>
            </>
          )}
        </section>

        {/* Hidden Audio Element */}
        <audio
          ref={audioRef}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleAudioEnd}
          style={{ display: 'none' }}
        />
      </form>
    </Modal>
  );
};

export default RoomSettingsModal;
