import React, { useEffect, useRef, useState } from 'react';

const ANNOUNCE_EVENT = 'app-announce';

// Sends a short message to screen readers through the app's polite live region.
export function announce(message) {
  if (!message || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(ANNOUNCE_EVENT, { detail: { message } }));
}

// Visually hidden polite live region; mounted once by the app shell.
export default function LiveRegion() {
  const [message, setMessage] = useState('');
  const clearTimerRef = useRef(null);

  useEffect(() => {
    const handler = (event) => {
      const next = event.detail?.message;
      if (!next) return;
      // Clear first so repeating the same text is announced again
      setMessage('');
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = window.setTimeout(() => {
        setMessage(next);
      }, 50);
    };
    window.addEventListener(ANNOUNCE_EVENT, handler);
    return () => {
      window.removeEventListener(ANNOUNCE_EVENT, handler);
      window.clearTimeout(clearTimerRef.current);
    };
  }, []);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="live-region">
      {message}
    </div>
  );
}
