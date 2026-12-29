import React, { useState, useEffect } from 'react';
import { X, Plus, Maximize, Minimize, Clock, Hash, Globe, Search } from 'lucide-react';
import WeatherEffect from './WeatherEffect';
import useDialogFocus from '../hooks/useDialogFocus';
import { IconButton, Modal } from './ui';
import '../styles/ff-media.css';

const COMMON_TIMEZONES = [
  { city: 'New York', tz: 'America/New_York' },
  { city: 'London', tz: 'Europe/London' },
  { city: 'Tokyo', tz: 'Asia/Tokyo' },
  { city: 'Sydney', tz: 'Australia/Sydney' },
  { city: 'Los Angeles', tz: 'America/Los_Angeles' },
  { city: 'Berlin', tz: 'Europe/Berlin' },
  { city: 'Mumbai', tz: 'Asia/Kolkata' },
  { city: 'Singapore', tz: 'Asia/Singapore' },
  { city: 'UTC', tz: 'UTC' },
  // North America
  { city: 'Chicago', tz: 'America/Chicago' },
  { city: 'Denver', tz: 'America/Denver' },
  { city: 'Vancouver', tz: 'America/Vancouver' },
  { city: 'Toronto', tz: 'America/Toronto' },
  { city: 'Mexico City', tz: 'America/Mexico_City' },
  // South America
  { city: 'São Paulo', tz: 'America/Sao_Paulo' },
  { city: 'Buenos Aires', tz: 'America/Argentina/Buenos_Aires' },
  { city: 'Lima', tz: 'America/Lima' },
  // Europe
  { city: 'Paris', tz: 'Europe/Paris' },
  { city: 'Rome', tz: 'Europe/Rome' },
  { city: 'Madrid', tz: 'Europe/Madrid' },
  { city: 'Amsterdam', tz: 'Europe/Amsterdam' },
  { city: 'Moscow', tz: 'Europe/Moscow' },
  { city: 'Stockholm', tz: 'Europe/Stockholm' },
  // Asia
  { city: 'Beijing', tz: 'Asia/Shanghai' },
  { city: 'Seoul', tz: 'Asia/Seoul' },
  { city: 'Bangkok', tz: 'Asia/Bangkok' },
  { city: 'Dubai', tz: 'Asia/Dubai' },
  { city: 'Istanbul', tz: 'Europe/Istanbul' },
  { city: 'Jakarta', tz: 'Asia/Jakarta' },
  { city: 'Hong Kong', tz: 'Asia/Hong_Kong' },
  // Oceania
  { city: 'Auckland', tz: 'Pacific/Auckland' },
  { city: 'Melbourne', tz: 'Australia/Melbourne' },
  // Africa
  { city: 'Cairo', tz: 'Africa/Cairo' },
  { city: 'Johannesburg', tz: 'Africa/Johannesburg' },
  { city: 'Lagos', tz: 'Africa/Lagos' },
  { city: 'Nairobi', tz: 'Africa/Nairobi' }
];

const AnalogClock = ({ time, label }) => {
  const seconds = time.getSeconds();
  const minutes = time.getMinutes();
  const hours = time.getHours() % 12;

  const secondAngle = (seconds * 6);
  const minuteAngle = (minutes * 6) + (seconds * 0.1);
  const hourAngle = (hours * 30) + (minutes * 0.5);

  return (
    <svg className="ff-world-clock__analog" width="88" height="88" viewBox="0 0 100 100" role="img" aria-label={label}>
      <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2"/>
      {[...Array(12)].map((_, i) => (
        <line
          key={i}
          x1="50"
          y1="10"
          x2="50"
          y2={i % 3 === 0 ? 17 : 14}
          stroke="currentColor"
          strokeOpacity={i % 3 === 0 ? 0.8 : 0.45}
          strokeWidth="2"
          strokeLinecap="round"
          transform={`rotate(${i * 30} 50 50)`}
        />
      ))}
      <line x1="50" y1="50" x2="50" y2="30" stroke="currentColor" strokeWidth="4" strokeLinecap="round" transform={`rotate(${hourAngle} 50 50)`}/>
      <line x1="50" y1="50" x2="50" y2="22" stroke="currentColor" strokeWidth="3" strokeLinecap="round" transform={`rotate(${minuteAngle} 50 50)`}/>
      <line className="ff-world-clock__second" x1="50" y1="56" x2="50" y2="18" strokeWidth="1.5" strokeLinecap="round" transform={`rotate(${secondAngle} 50 50)`}/>
      <circle className="ff-world-clock__pin" cx="50" cy="50" r="3"/>
    </svg>
  );
};

const DigitalClock = ({ time }) => (
  <div className="ff-world-clock__digital">
    {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
  </div>
);

const WorldClocks = ({ onClose, weatherEffect, weatherConfig }) => {
  const [clocks, setClocks] = useState(() => {
    const saved = localStorage.getItem('worldClocks');
    return saved ? JSON.parse(saved) : COMMON_TIMEZONES.slice(0, 3);
  });
  const [clockType, setClockType] = useState(() => {
    const saved = localStorage.getItem('worldClockType');
    return saved || 'analog';
  });
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [currentTimes, setCurrentTimes] = useState({});
  const [query, setQuery] = useState('');
  const dialogRef = useDialogFocus({ onClose });

  // Save clocks to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('worldClocks', JSON.stringify(clocks));
  }, [clocks]);

  // Save clock type to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('worldClockType', clockType);
  }, [clockType]);

  useEffect(() => {
    const updateTimes = () => {
      const newTimes = {};
      clocks.forEach(clock => {
        newTimes[clock.city] = new Date(new Date().toLocaleString('en-US', { timeZone: clock.tz }));
      });
      setCurrentTimes(newTimes);
    };

    updateTimes();
    const interval = setInterval(updateTimes, 1000);
    return () => clearInterval(interval);
  }, [clocks]);

  const addClock = (timezone) => {
    if (!clocks.find(c => c.tz === timezone.tz)) {
      setClocks([...clocks, timezone]);
    }
  };

  const removeClock = (city) => {
    setClocks(clocks.filter(c => c.city !== city));
  };

  const availableTimezones = COMMON_TIMEZONES.filter(tz => !clocks.find(c => c.tz === tz.tz));
  const normalizedQuery = query.trim().toLowerCase();
  const filteredTimezones = normalizedQuery
    ? availableTimezones.filter(tz => tz.city.toLowerCase().includes(normalizedQuery) || tz.tz.toLowerCase().includes(normalizedQuery))
    : availableTimezones;

  const headerControls = (
    <div className="ff-world-clocks__controls">
      <div role="group" aria-label="Clock style" className="ff-seg ff-world-clocks__style">
        <button
          type="button"
          className="ff-seg__item"
          onClick={() => setClockType('analog')}
          title="Analog Clock"
          aria-label="Analog Clock"
          aria-pressed={clockType === 'analog'}
        >
          <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ff-seg__item"
          onClick={() => setClockType('digital')}
          title="Digital Clock"
          aria-label="Digital Clock"
          aria-pressed={clockType === 'digital'}
        >
          <Hash size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <IconButton
        label={isFullScreen ? 'Exit full screen' : 'Enter full screen'}
        onClick={() => setIsFullScreen(!isFullScreen)}
      >
        {isFullScreen ? <Minimize size={18} strokeWidth={1.75} aria-hidden="true" /> : <Maximize size={18} strokeWidth={1.75} aria-hidden="true" />}
      </IconButton>
    </div>
  );

  return (
    <Modal
      dialogRef={dialogRef}
      onClose={onClose}
      titleId="world-clocks-title"
      title="World Clocks"
      icon={<Globe size={22} strokeWidth={1.75} />}
      size="lg"
      headerExtra={headerControls}
      className={`ff-world-clocks${isFullScreen ? ' ff-world-clocks--full' : ''}`}
    >
      {weatherEffect && weatherEffect !== 'none' && (
        <div className="ff-world-clocks__fx" aria-hidden="true">
          <WeatherEffect
            type={weatherEffect}
            config={weatherConfig?.[weatherEffect]}
            width={window.innerWidth}
            height={window.innerHeight}
          />
        </div>
      )}

      <ul className="ff-world-clocks__grid">
        {clocks.map(clock => {
          const time = currentTimes[clock.city] || new Date();
          return (
            <li key={clock.city} className="ff-world-clock">
              <div className="ff-world-clock__head">
                <div className="ff-world-clock__titles">
                  <h3 className="ff-world-clock__city">{clock.city}</h3>
                  <span className="ff-world-clock__date">{currentTimes[clock.city]?.toLocaleDateString()}</span>
                </div>
                <IconButton
                  className="ff-icon-btn--sm"
                  tone="danger"
                  title="Remove clock"
                  label={`Remove ${clock.city} clock`}
                  onClick={() => removeClock(clock.city)}
                >
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                </IconButton>
              </div>
              <div className="ff-world-clock__face">
                {clockType === 'analog' ? (
                  <AnalogClock
                    time={time}
                    label={`${clock.city}: ${time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                  />
                ) : (
                  <DigitalClock time={time} />
                )}
              </div>
              <div className="ff-world-clock__tz">{clock.tz}</div>
            </li>
          );
        })}
      </ul>

      {availableTimezones.length > 0 && (
        <section className="ff-section ff-world-clocks__add" aria-labelledby="world-clocks-add-title">
          <h3 id="world-clocks-add-title" className="ff-section__title">Add Clock</h3>
          <div className="ff-input-icon">
            <Search size={16} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              className="ff-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search cities or time zones"
              aria-label="Search time zones"
            />
          </div>
          <div role="group" aria-label="Add clock" className="ff-chip-row ff-chip-row--wrap">
            {filteredTimezones.map(tz => (
              <button
                key={tz.tz}
                type="button"
                className="ff-chip"
                title={tz.tz}
                onClick={() => addClock(tz)}
              >
                <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                {tz.city}
              </button>
            ))}
          </div>
          {filteredTimezones.length === 0 && (
            <p className="ff-hint">No matching time zones.</p>
          )}
        </section>
      )}
    </Modal>
  );
};

export default WorldClocks;
