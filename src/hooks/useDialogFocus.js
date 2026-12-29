import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// Open dialogs, innermost last; only the top one traps focus and handles Escape.
const dialogStack = [];

export function getFocusableElements(container) {
  if (!container) return [];
  // Without layout information (e.g. jsdom) every element reports no boxes; don't filter then
  const hasLayout = container.getClientRects().length > 0;
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.closest('[aria-hidden="true"], [inert]')) return false;
    // Skip elements that are not rendered (display: none ancestors, collapsed sections)
    return !hasLayout || el.getClientRects().length > 0;
  });
}

/**
 * Modal dialog keyboard behaviour: moves focus into the dialog when it opens
 * (to `[data-autofocus]`, else the first focusable element, else the dialog),
 * keeps Tab/Shift+Tab inside it, closes it on Escape (when `onClose` is given)
 * and returns focus to the element that opened it when it closes.
 *
 * Attach the returned ref to the element with role="dialog" (it is made
 * focusable with tabIndex=-1 if needed).
 */
export default function useDialogFocus({ isOpen = true, onClose, closeOnEscape = true } = {}) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return undefined;

    const opener = document.activeElement;
    dialogStack.push(dialog);

    if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');
    if (!dialog.contains(document.activeElement)) {
      const preferred = dialog.querySelector('[data-autofocus]');
      const target = preferred || getFocusableElements(dialog)[0] || dialog;
      target.focus({ preventScroll: false });
    }

    const handleKeyDown = (event) => {
      if (dialogStack[dialogStack.length - 1] !== dialog) return;

      if (event.key === 'Escape') {
        if (closeOnEscape && onCloseRef.current) {
          event.preventDefault();
          event.stopPropagation();
          onCloseRef.current();
        }
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = getFocusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const index = dialogStack.lastIndexOf(dialog);
      if (index !== -1) dialogStack.splice(index, 1);
      // Only restore focus when it would otherwise be lost (it was inside the dialog or on <body>)
      const active = document.activeElement;
      const focusWasInDialog = !active || active === document.body || dialog.contains(active) || !active.isConnected;
      if (focusWasInDialog && opener && opener !== document.body && opener.isConnected && typeof opener.focus === 'function') {
        opener.focus();
      }
    };
  }, [isOpen, closeOnEscape]);

  return dialogRef;
}
