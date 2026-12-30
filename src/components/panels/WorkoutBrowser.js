import React, { useState } from 'react';
import { Play, Users, Clock, TrendingUp, Filter, Search, X, Trash2, Plus, Edit3, Copy } from 'lucide-react';
import {
  WORKOUT_CATEGORIES,
  WORKOUT_DIFFICULTIES,
  WORKOUT_TEMPLATES,
  getExerciseStats
} from '../../services/workoutTemplates';
import { useTimers } from '../../hooks/useTimers';
import { deleteCustomTimer } from '../../services/timerService';
import { formatDuration } from '../../utils/formatters';
import { useModal } from '../../context/ModalContext';
import { Button, Chip, IconButton } from '../ui';
import { DifficultyMeter, getCategoryIcon } from '../ui/icons';
import { useDesign } from '../../design/DesignContext';

const capitalize = (value) => (value ? String(value).charAt(0).toUpperCase() + String(value).slice(1) : '');

/**
 * RoutineBrowser Component
 * Displays routine templates in a browsable grid with filters
 * Uses unified timerService via useTimers hook
 */
const RoutineBrowser = ({ savedSequences, savedTimers = [], onStartRoutine, onCreateRoom, onCreateRoomWithTemplate, onDeleteRoutine, onCloneTemplate, onEditRoutine, onCreateNewRoutine }) => {
  // Use unified timer hook to get templates + custom timers
  const { routineTemplates, customTimers, createTimer } = useTimers('routine');
  const modal = useModal();
  const { label } = useDesign();
  const templates = [...(routineTemplates || []), ...WORKOUT_TEMPLATES].filter((t, index, self) => 
    index === self.findIndex(r => r.id === t.id)
  );

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showSource, setShowSource] = useState('my-routines'); // templates, my-routines - default to my-routines
  const [selectedTags, setSelectedTags] = useState([]);

  // Convert custom timers to routine format (from timerService)
  const customRoutinesFromService = customTimers.map(timer => {
    const hasSteps = timer.steps && timer.steps.length > 0;
    const hasExercises = timer.exercises && timer.exercises.length > 0;
    const isSequence = timer.isSequence || hasSteps || (!hasExercises && hasSteps);
    const itemCount = isSequence ? (timer.steps?.length || 0) : (timer.exercises?.length || 0);
    const itemType = isSequence ? 'steps' : 'exercises';
    
    // Ensure duration is in seconds
    let duration = timer.duration || (timer.exercises?.reduce((sum, ex) => sum + ex.duration, 0) || 0);
    // If timer has unit specified as 'min', convert to seconds
    if (timer.unit === 'min' && duration > 0) {
      duration = duration * 60;
    }
    
    return {
      id: timer.id,
      name: timer.name,
      description: timer.description || `Custom routine with ${itemCount} ${itemType}`,
      category: timer.category || 'mixed',
      difficulty: timer.difficulty || 'intermediate',
      duration: duration,
      exercises: timer.exercises || timer.steps || [],
      emoji: timer.emoji || '⭐',
      tags: timer.tags || ['custom'],
      metadata: {
        source: timer.metadata?.source || 'custom',
        isCustom: timer.metadata?.isCustom !== undefined ? timer.metadata.isCustom : true,
        isSequence: isSequence
      }
    };
  });

  // Combine all custom routines from timerService
  const allCustomRoutines = [...customRoutinesFromService];
  
  // Map legacy/simple saved timers (from App.js `saved`) into routine-like entries so they appear in the browser
  const savedTimerRoutines = (Array.isArray(savedTimers) ? savedTimers : []).map(t => ({
    id: t.id || `saved-${(t.name || '').replace(/\s+/g, '-').toLowerCase()}`,
    name: t.name || 'Timer',
    description: t.description || `${t.duration || t.min || 0} ${t.unit || (t.min ? 'min' : 'sec')}`,
    category: t.group || 'mixed',
    difficulty: t.difficulty || 'beginner',
    duration: (t.unit === 'min' ? (t.duration || t.min || 0) * 60 : (t.duration || t.min || 0)),
    exercises: [],
    emoji: t.emoji || (t.group === 'Fitness' ? '💪' : '⏱️'),
    tags: t.tags || ['saved-timer'],
    templateType: t.templateType || 'timer',
    metadata: {
      source: t.metadata?.source || 'legacy',
      isCustom: true,
      isTimer: true,
      templateType: t.templateType || 'timer'
    }
  }));
  
  // Helper to filter routines by category, difficulty, and search term
  const filterRoutinesList = (routines) => {
    return routines.filter(w => {
      if (selectedCategory !== 'all' && w.category !== selectedCategory) return false;
      if (selectedDifficulty !== 'all' && w.difficulty !== selectedDifficulty) return false;
      if (searchTerm) {
        const search = searchTerm.toLowerCase();
        return w.name.toLowerCase().includes(search) ||
               w.description.toLowerCase().includes(search) ||
               w.tags.some(t => t.toLowerCase().includes(search));
      }
      return true;
    });
  };

  // Map saved sequences (from App) into routine-like entries
  const savedSequenceRoutines = (Array.isArray(savedSequences) ? savedSequences : [])
    .filter(s => {
      // Exclude routines with exact names (case-insensitive, trimmed)
      const name = (s.name || '').toLowerCase().trim();
      const excludeNames = [
        'morning yoga flow 2',
        'morning yoga flow 3',
        'morning yoga flow 4',
        'morning yoga flow 33'
      ];
      return !excludeNames.some(exclude => name === exclude);
    })
    .map(s => ({
      id: s.id || `seq-${(s.name || '').replace(/\s+/g, '-').toLowerCase()}`,
      name: s.name,
      description: s.description || `Sequence with ${s.steps?.length || 0} steps`,
      category: s.category || 'mixed',
      difficulty: s.difficulty || 'intermediate',
      duration: s.totalSeconds || (s.duration ? (s.duration * 60) : 0),
      exercises: s.steps || s.exercises || [],
      emoji: s.emoji || '⭐',
      tags: s.tags || ['sequence'],
      templateType: 'routine',
      metadata: {
        source: s.metadata?.source === 'custom' ? 'custom' : 'template',
        isCustom: s.metadata?.source === 'custom',
        isSequence: true,
        isRoomCompatible: !!s.isRoomCompatible
      }
    }))
    // Remove duplicates by name, but keep only one 'morning yoga flow'
    .filter((routine, index, self) => {
      const name = routine.name ? routine.name.toLowerCase() : '';
      if (name.includes('morning yoga flow')) {
        // Only keep the first occurrence
        return index === self.findIndex(r => (r.name ? r.name.toLowerCase() : '') === name);
      }
      // For all others, keep only the first occurrence by name
      return index === self.findIndex(r => r.name === routine.name);
    });

  // Merge templates, saved sequences, custom routines and saved timers with filters
  const allRoutines = [
    ...filterRoutinesList(templates).map(w => ({
      ...w,
      // Preserve existing metadata source if it's custom, otherwise mark as template
      metadata: { ...w.metadata, source: w.metadata?.source === 'custom' ? 'custom' : 'template', isCustom: w.metadata?.source === 'custom' }
    })),
    ...filterRoutinesList(savedSequenceRoutines),
    ...filterRoutinesList(allCustomRoutines).map(r => ({
      ...r,
      metadata: { ...r.metadata, source: r.metadata?.source === 'custom' ? 'custom' : 'template', isCustom: r.metadata?.source === 'custom' }
    })),
    ...filterRoutinesList(savedTimerRoutines).map(r => ({
      ...r,
      metadata: { ...r.metadata, source: 'template', isCustom: false }
    }))
  ];

  // Remove duplicates by name (keep first occurrence)
  const deduplicatedRoutines = allRoutines.filter((routine, index, self) => 
    index === self.findIndex(r => r.name === routine.name)
  );

  // Filter to only include multi-step routines (exclude single timers)
  const multiStepRoutines = deduplicatedRoutines.filter(routine => 
    routine.exercises && Array.isArray(routine.exercises) && routine.exercises.length > 0
  );

  // Collect all unique tags for filtering
  const allTags = [...new Set(multiStepRoutines.flatMap(r => r.tags || []))].sort();

  // Apply source filter: Show only templates in Template Routines, only custom in My Routines
  const filteredRoutines = multiStepRoutines.filter(routine => {
    if (showSource === 'templates' && routine.metadata?.source !== 'template') return false;
    if (showSource === 'my-routines' && routine.metadata?.source !== 'custom') return false;
    if (selectedTags.length > 0 && !selectedTags.some(tag => routine.tags?.includes(tag))) return false;
    return true;
  });

  const handleClearFilters = () => {
    setSelectedCategory('all');
    setSelectedDifficulty('all');
    setSearchTerm('');
    setSelectedTags([]);
  };

  const toggleTag = (tag) => {
    setSelectedTags(prev => (prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]));
  };

  const cloneTemplate = async (routine) => {
    try {
      const cloneData = {
        ...routine,
        id: `custom-${Date.now()}`,
        name: `${routine.name} (Copy)`,
        metadata: {
          source: 'custom',
          isCustom: true,
          isTemplate: false
        },
        templateType: routine.templateType || 'routine'
      };
      if (typeof onCloneTemplate === 'function') {
        await onCloneTemplate(cloneData);
      } else {
        // Fallback to local create if parent didn't provide handler
        await createTimer(cloneData);
      }
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Template copied to My Routines', type: 'success', ttl: 3000 } }));
    } catch (err) {
      window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Failed to copy template', type: 'error', ttl: 3000 } }));
    }
  };

  const removeRoutine = (routine) => {
    deleteCustomTimer(routine.id);
    if (onDeleteRoutine) {
      onDeleteRoutine(routine.name);
    }
    window.dispatchEvent(new CustomEvent('timers-updated'));
    window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Routine deleted', type: 'success', ttl: 2000 } }));
  };

  const deleteRoutine = async (routine) => {
    try {
      const confirmed = modal ? await modal.confirm(`Delete "${routine.name}"?`, 'Delete Routine') : window.confirm(`Delete "${routine.name}"?`);
      if (confirmed) removeRoutine(routine);
    } catch (error) {
      console.error('Error deleting routine:', error);
      if (window.confirm(`Delete "${routine.name}"?`)) removeRoutine(routine);
    }
  };

  const hasActiveFilters = selectedCategory !== 'all' || selectedDifficulty !== 'all' || searchTerm !== '' || selectedTags.length > 0;

  return (
    <div className="ff-routines">
      <div role="group" aria-label="Routine source" className="ff-seg ff-glass">
        {[
          { label: label('routines.templates'), value: 'templates' },
          { label: label('routines.mine'), value: 'my-routines' }
        ].map(tab => (
          <button
            key={tab.value}
            type="button"
            className="ff-seg__item"
            aria-pressed={showSource === tab.value}
            onClick={() => setShowSource(tab.value)}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="ff-toolbar">
        <div className="ff-input-icon ff-toolbar__search">
          <input
            type="search"
            aria-label="Search routines"
            placeholder={label('routines.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="ff-input"
          />
          <Search size={18} aria-hidden="true" />
        </div>
        <IconButton
          label="Filters"
          pressed={showFilters}
          aria-expanded={showFilters}
          className="ff-icon-btn--boxed"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter size={18} aria-hidden="true" />
        </IconButton>
        <Button
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => onCreateNewRoutine && onCreateNewRoutine()}
          className="ff-toolbar__new"
        >
          {label('routines.new')}
        </Button>
      </div>

      {showFilters && (
        <div className="ff-card ff-card--inset ff-filters">
          <div className="ff-filters__group">
            <div className="ff-label" id="routine-filter-category">Category</div>
            <div className="ff-chip-row ff-chip-row--wrap" role="group" aria-labelledby="routine-filter-category">
              <Chip pressed={selectedCategory === 'all'} onClick={() => setSelectedCategory('all')}>All</Chip>
              {Object.entries(WORKOUT_CATEGORIES).map(([key, cat]) => (
                <Chip key={key} pressed={selectedCategory === key} onClick={() => setSelectedCategory(key)}>
                  {React.createElement(getCategoryIcon(key), { size: 14, 'aria-hidden': true })} {cat.name}
                </Chip>
              ))}
            </div>
          </div>

          <div className="ff-filters__group">
            <div className="ff-label" id="routine-filter-difficulty">Difficulty</div>
            <div className="ff-chip-row ff-chip-row--wrap" role="group" aria-labelledby="routine-filter-difficulty">
              <Chip pressed={selectedDifficulty === 'all'} onClick={() => setSelectedDifficulty('all')}>All</Chip>
              {Object.entries(WORKOUT_DIFFICULTIES).map(([key, diff]) => (
                <Chip key={key} pressed={selectedDifficulty === key} onClick={() => setSelectedDifficulty(key)}>
                  <DifficultyMeter difficulty={key} /> {diff.name}
                </Chip>
              ))}
            </div>
          </div>

          {allTags.length > 0 && (
            <div className="ff-filters__group">
              <div className="ff-label" id="routine-filter-tags">Tags</div>
              <div className="ff-chip-row ff-chip-row--wrap" role="group" aria-labelledby="routine-filter-tags">
                {allTags.map(tag => (
                  <Chip key={tag} pressed={selectedTags.includes(tag)} onClick={() => toggleTag(tag)}>{tag}</Chip>
                ))}
              </div>
            </div>
          )}

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" icon={<X size={14} aria-hidden="true" />} onClick={handleClearFilters}>
              Clear Filters
            </Button>
          )}
        </div>
      )}

      <div className="ff-hint ff-results-count" role="status">
        {filteredRoutines.length} routine{filteredRoutines.length !== 1 ? 's' : ''} found
      </div>

      {filteredRoutines.length === 0 ? (
        <div className="ff-card ff-empty">
          <p className="ff-muted">No routines found</p>
          {hasActiveFilters && <Button onClick={handleClearFilters}>Clear Filters</Button>}
        </div>
      ) : (
        <ul className="ff-routine-grid">
          {filteredRoutines.map((routine) => {
            const stats = getExerciseStats(routine.exercises);
            const category = WORKOUT_CATEGORIES[routine.category] || { name: capitalize(routine.category) || 'Other', color: '#94a3b8' };
            const difficulty = WORKOUT_DIFFICULTIES[routine.difficulty] || { name: capitalize(routine.difficulty) || 'Any level' };
            const CategoryIcon = getCategoryIcon(routine.category);

            return (
              <li key={routine.id} className="ff-card ff-routine-card">
                <div className="ff-routine-card__top">
                  <span className="ff-routine-card__icon" aria-hidden="true" style={{ '--ff-tint': category.color }}>
                    <CategoryIcon size={22} strokeWidth={1.75} />
                  </span>
                  <div className="ff-routine-card__tags">
                    <span>{category.name}</span>
                    <span className="ff-routine-card__level">
                      <DifficultyMeter difficulty={routine.difficulty} /> {difficulty.name}
                    </span>
                  </div>
                </div>

                <h3 className="ff-routine-card__title">{routine.name}</h3>
                <p className="ff-routine-card__desc">{routine.description}</p>

                <div className="ff-meta ff-routine-card__stats">
                  <span><Clock size={14} aria-hidden="true" /> {formatDuration(routine.duration)}</span>
                  <span><TrendingUp size={14} aria-hidden="true" /> {stats.work} {routine.metadata?.isSequence ? 'steps' : 'exercises'}</span>
                </div>

                <div className="ff-routine-card__actions">
                  <Button
                    className="ff-routine-card__start"
                    icon={<Play size={16} aria-hidden="true" />}
                    title={label('routines.startSolo')}
                    onClick={() => onStartRoutine(routine)}
                  >
                    <span className="ff-routine-card__start-label">{label('routines.startSolo')}</span>
                  </Button>
                  <IconButton
                    label={`Start ${routine.name} in a focus room`}
                    className="ff-icon-btn--boxed"
                    onClick={() => {
                      if (onCreateRoomWithTemplate) {
                        onCreateRoomWithTemplate(routine);
                      } else if (onCreateRoom) {
                        onCreateRoom(routine);
                      }
                    }}
                  >
                    <Users size={16} aria-hidden="true" />
                  </IconButton>
                  {routine.metadata?.source === 'template' && (
                    <IconButton label="Copy template to My Routines" className="ff-icon-btn--boxed" onClick={() => cloneTemplate(routine)}>
                      <Copy size={16} aria-hidden="true" />
                    </IconButton>
                  )}
                  {routine.metadata?.isCustom && (
                    <IconButton label="Edit routine" className="ff-icon-btn--boxed" onClick={() => onEditRoutine && onEditRoutine(routine)}>
                      <Edit3 size={16} aria-hidden="true" />
                    </IconButton>
                  )}
                  {routine.metadata?.source === 'custom' && (
                    <IconButton
                      label="Delete routine"
                      tone="danger"
                      className="ff-icon-btn--boxed"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        deleteRoutine(routine);
                      }}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </IconButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default RoutineBrowser;
