import React, { useCallback, useMemo } from 'react';
import { Check, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { SettingsBackButton } from './headerShared';
import { WEATHER_ART_DIRECTIONS, getWeatherArtDirectionLabel, getWeatherEffectsByCategory } from '../../utils/weatherEffects';
import { WeatherEffectIcon } from './weatherIcons';
import { Button, Chip, IconButton } from '../ui';
import '../../styles/ff-views.css';

const WeatherSettingsView = ({
  theme,
  setSettingsView,
  weatherEffect,
  setWeatherEffect,
  weatherEffectFavorites,
  setWeatherEffectFavorites,
  setEditingWeather,
  // Search and filter are owned by Header so they survive closing and reopening this view
  weatherSceneSearch,
  setWeatherSceneSearch,
  activeWeatherArtDirection,
  setActiveWeatherArtDirection,
}) => {
  const weatherEffectGroups = useMemo(() => getWeatherEffectsByCategory(), []);
  const weatherEffectArtDirectionCounts = useMemo(() => {
    const counts = {
      all: weatherEffectGroups.reduce((total, group) => total + group.effects.length, 0),
    };

    weatherEffectGroups.forEach((group) => {
      group.effects.forEach((effect) => {
        counts[effect.artDirection] = (counts[effect.artDirection] || 0) + 1;
      });
    });

    return counts;
  }, [weatherEffectGroups]);
  const favoriteWeatherEffectIds = useMemo(
    () => new Set(Array.isArray(weatherEffectFavorites) ? weatherEffectFavorites : []),
    [weatherEffectFavorites]
  );
  const filteredWeatherSceneData = useMemo(() => {
    const normalizedSearch = weatherSceneSearch.trim().toLowerCase();
    const favoriteEffects = [];
    const groupedEffects = [];

    weatherEffectGroups.forEach((group) => {
      const matchingEffects = group.effects.filter((effect) => {
        if (activeWeatherArtDirection !== 'all' && effect.artDirection !== activeWeatherArtDirection) {
          return false;
        }

        if (!normalizedSearch) {
          return true;
        }

        return [
          effect.id,
          effect.name,
          effect.description,
          group.label,
          effect.artDirection,
          getWeatherArtDirectionLabel(effect.artDirection),
        ]
          .some((value) => value.toLowerCase().includes(normalizedSearch));
      });

      if (matchingEffects.length === 0) {
        return;
      }

      const groupFavorites = [];
      const groupRemainder = [];

      matchingEffects.forEach((effect) => {
        if (effect.id !== 'none' && favoriteWeatherEffectIds.has(effect.id)) {
          groupFavorites.push(effect);
        } else {
          groupRemainder.push(effect);
        }
      });

      favoriteEffects.push(...groupFavorites);

      if (groupRemainder.length > 0) {
        groupedEffects.push({
          ...group,
          effects: groupRemainder,
        });
      }
    });

    const resultCount = favoriteEffects.length + groupedEffects.reduce((total, group) => total + group.effects.length, 0);

    return {
      favoriteEffects,
      groupedEffects,
      hasResults: resultCount > 0,
      resultCount,
    };
  }, [activeWeatherArtDirection, favoriteWeatherEffectIds, weatherEffectGroups, weatherSceneSearch]);

  const handleToggleWeatherEffectFavorite = useCallback((effectId) => {
    if (!setWeatherEffectFavorites || effectId === 'none') {
      return;
    }

    setWeatherEffectFavorites((currentFavorites) => {
      const safeFavorites = Array.isArray(currentFavorites) ? currentFavorites : [];
      if (safeFavorites.includes(effectId)) {
        return safeFavorites.filter((favoriteId) => favoriteId !== effectId);
      }

      return [...safeFavorites, effectId];
    });
  }, [setWeatherEffectFavorites]);

  const renderWeatherEffectCard = useCallback((effect) => {
    const isFavorite = favoriteWeatherEffectIds.has(effect.id);
    const isSelected = weatherEffect === effect.id;
    const artDirectionLabel = getWeatherArtDirectionLabel(effect.artDirection);

    return (
      <div key={effect.id} className="ff-view-card-wrap">
        <button
          type="button"
          className="ff-option ff-view-card"
          aria-pressed={isSelected}
          onClick={() => setWeatherEffect(effect.id)}
        >
          <span className="ff-option__icon" aria-hidden="true">
            <WeatherEffectIcon iconKey={effect.iconKey} size={20} />
          </span>
          <span className="ff-option__text">
            <span className="ff-option__title">{effect.name}</span>
            <span className="ff-badge">{artDirectionLabel}</span>
            <span className="ff-option__desc">{effect.description}</span>
          </span>
          {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" className="ff-view-card__check" />}
          {isSelected && <span className="sr-only"> ✓</span>}
        </button>
        {effect.id !== 'none' && (
          <button
            type="button"
            className="ff-icon-btn ff-icon-btn--sm ff-view-fav"
            aria-pressed={isFavorite}
            aria-label={`${isFavorite ? 'Remove' : 'Add'} ${effect.name} ${isFavorite ? 'from' : 'to'} favorite scenes`}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={(event) => {
              event.stopPropagation();
              handleToggleWeatherEffectFavorite(effect.id);
            }}
          >
            <Star size={14} strokeWidth={1.75} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }, [favoriteWeatherEffectIds, handleToggleWeatherEffectFavorite, setWeatherEffect, weatherEffect]);

  const editLabel = weatherEffect === 'none' ? 'Select an effect to edit' : 'Edit Current Effect';

  return (
    <div className="ff-view">
      <div className="ff-settings__header">
        <SettingsBackButton theme={theme} onBack={() => setSettingsView('main')} />
        <div className="ff-settings__title ff-settings__title--inline">Scenes</div>
        <IconButton
          className="ff-icon-btn--boxed"
          label={editLabel}
          disabled={weatherEffect === 'none'}
          onClick={() => {
            if (weatherEffect !== 'none') {
              setEditingWeather && setEditingWeather(weatherEffect);
            }
          }}
        >
          <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>
      </div>

      <div className="ff-view__group">
        <div className="ff-view-search">
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
          <input
            className="ff-input"
            aria-label="Search scenes"
            value={weatherSceneSearch}
            onChange={(event) => setWeatherSceneSearch(event.target.value)}
            placeholder="Search scenes"
          />
          {weatherSceneSearch && (
            <IconButton className="ff-icon-btn--sm" label="Clear scene search" onClick={() => setWeatherSceneSearch('')}>
              <X size={14} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
          )}
        </div>
        <div role="group" aria-label="Scene art directions" className="ff-chip-row ff-chip-row--wrap">
          {[{ id: 'all', label: 'All' }, ...WEATHER_ART_DIRECTIONS].map((artDirection) => {
            const count = weatherEffectArtDirectionCounts[artDirection.id] || 0;

            return (
              <Chip
                key={artDirection.id}
                className="ff-view-chip"
                pressed={activeWeatherArtDirection === artDirection.id}
                aria-label={`Filter scenes by ${artDirection.label}`}
                onClick={() => setActiveWeatherArtDirection(artDirection.id)}
              >
                <span>{artDirection.label}</span>
                <span className="ff-view-chip__count">{count}</span>
              </Chip>
            );
          })}
        </div>
        <div className="ff-view__meta">
          <span>{filteredWeatherSceneData.resultCount} scene{filteredWeatherSceneData.resultCount === 1 ? '' : 's'}</span>
          <span>{activeWeatherArtDirection === 'all' ? 'All directions' : getWeatherArtDirectionLabel(activeWeatherArtDirection)}</span>
        </div>
        <div className="ff-view__scroll">
          {filteredWeatherSceneData.favoriteEffects.length > 0 && (
            <div className="ff-view__group">
              <div className="ff-section__title">
                <Star size={12} strokeWidth={1.75} fill="currentColor" aria-hidden="true" />
                Favorites
              </div>
              <div className="ff-option-grid ff-view__grid-2">
                {filteredWeatherSceneData.favoriteEffects.map(renderWeatherEffectCard)}
              </div>
            </div>
          )}
          {filteredWeatherSceneData.groupedEffects.map((group) => (
            <div key={group.id} className="ff-view__group">
              <div className="ff-section__title">{group.label}</div>
              <div className="ff-option-grid ff-view__grid-2">
                {group.effects.map(renderWeatherEffectCard)}
              </div>
            </div>
          ))}
          {!filteredWeatherSceneData.hasResults && (
            <div className="ff-view-empty">
              <span>No scenes match this search.</span>
              <Button variant="secondary" size="sm" onClick={() => setWeatherSceneSearch('')}>
                Clear search
              </Button>
            </div>
          )}
        </div>
        <p className="ff-hint">
          Choose a motion language for your timer sessions
        </p>
      </div>
    </div>
  );
};

export default WeatherSettingsView;
