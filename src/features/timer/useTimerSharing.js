import { useState } from 'react';

const toast = (message, type) => {
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { message, type, ttl: 3000 } }));
};

/**
 * Share links for the current quick/interval timer and for saved timer groups.
 */
export default function useTimerSharing({ timer, saved }) {
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const { mode, inputHours, inputMinutes, inputSeconds, work, rest, rounds } = timer;

  const shareCurrentTimer = () => {
    let timerData = {};
    if (mode === 'timer' && (inputHours || inputMinutes || inputSeconds)) {
      timerData = {
        type: 'quick',
        h: parseInt(inputHours) || 0,
        m: parseInt(inputMinutes) || 0,
        s: parseInt(inputSeconds) || 0
      };
    } else if (mode === 'interval') {
      timerData = {
        type: 'interval',
        work: work,
        rest: rest,
        rounds: rounds
      };
    } else {
      toast('Set up a timer first to share it!', 'info');
      return;
    }

    const encoded = btoa(JSON.stringify(timerData));
    const url = `${window.location.origin}${window.location.pathname}?timer=${encoded}`;
    navigator.clipboard.writeText(url);
    setShareLink(url);
    setShowShareModal(true);
    toast('Timer link copied to clipboard!', 'success');
  };

  const shareTimerGroup = (groupName) => {
    const groupTimers = saved.filter(t => t.group === groupName && !t.isSequence);
    const encoded = btoa(JSON.stringify({ group: groupName, timers: groupTimers }));
    const url = `${window.location.origin}${window.location.pathname}?import=${encoded}`;
    setShareLink(url); setShowShareModal(true); navigator.clipboard.writeText(url);
    toast('Share link copied to clipboard!', 'success');
  };

  return { showShareModal, setShowShareModal, shareLink, shareCurrentTimer, shareTimerGroup };
}
