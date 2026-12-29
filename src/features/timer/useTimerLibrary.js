import { useState } from 'react';
import useTimerLibraryManagement from '../../hooks/useTimerLibraryManagement';
import { COLOR_OPTIONS } from '../../utils/constants';

/**
 * Saved timers library: create/edit/delete timers and sequences plus the UI
 * state of the "Your Timers" list (collapsed groups, delete confirmation,
 * scene creation modal).
 */
export default function useTimerLibrary({ timer, saved, setSaved }) {
  const library = useTimerLibraryManagement({
    seqName: timer.seqName,
    sequence: timer.sequence,
    setSaved,
    setSequence: timer.setSequence,
    setSeqName: timer.setSeqName,
    setShowBuilder: timer.setShowBuilder,
  });

  // Accordion state for timer groups
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [timerToDelete, setTimerToDelete] = useState(null);
  const [showCreateSceneModal, setShowCreateSceneModal] = useState(false);

  const groups = [...new Set(saved.map(t => t.group).filter(Boolean))];
  // When creating new timers, exclude "Sequences" from the dropdown since sequences are special
  const filteredGroups = groups
    .filter(g => g !== 'Sequences')
    .filter(g => g.toLowerCase().includes(library.newTimerGroup.toLowerCase()));

  const confirmDelete = (timerItem) => { setTimerToDelete(timerItem); setShowDeleteModal(true); };
  const executeDelete = () => { if (timerToDelete) { setSaved(prev => prev.filter(t => t !== timerToDelete)); setTimerToDelete(null); setShowDeleteModal(false); } };

  return {
    ...library,
    colorOptions: COLOR_OPTIONS,
    groups,
    filteredGroups,
    collapsedGroups,
    setCollapsedGroups,
    showDeleteModal,
    setShowDeleteModal,
    timerToDelete,
    confirmDelete,
    executeDelete,
    showCreateSceneModal,
    setShowCreateSceneModal,
  };
}
