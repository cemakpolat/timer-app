import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import useDialogFocus from '../../hooks/useDialogFocus';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/**
 * Shared modal shell: frosted sheet with a header (icon tile, title, subtitle, close button),
 * a scrollable body and an optional sticky footer. Becomes a bottom sheet on phones.
 *
 * size: sm (420px) | md (560px) | lg (760px) | xl (980px)
 * tone: default | danger | success (tints the icon tile)
 * Pass `dialogRef` to reuse an existing useDialogFocus ref; otherwise one is created here.
 */
export default function Modal({
  title,
  subtitle,
  icon = null,
  tone,
  size = 'md',
  onClose,
  footer = null,
  children,
  titleId,
  describedBy,
  closeLabel = 'Close',
  hideClose = false,
  closeOnBackdrop = true,
  closeOnEscape = true,
  dialogRef: externalRef,
  className,
  bodyClassName,
  role = 'dialog',
  headerExtra = null,
  ...rest
}) {
  const generatedId = useId();
  const headingId = titleId || `ff-modal-title-${generatedId.replace(/:/g, '')}`;
  const internalRef = useDialogFocus({ onClose: externalRef ? undefined : onClose, closeOnEscape, isOpen: !externalRef });
  const ref = externalRef || internalRef;
  const bodyRef = useRef(null);

  // A scrolling body with no focusable content must itself be focusable for keyboard scrolling.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return undefined;
    const focusableSelector = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const update = () => {
      const scrolls = body.scrollHeight > body.clientHeight + 1;
      const hasFocusable = Array.from(body.querySelectorAll(focusableSelector)).some((el) => el !== body);
      if (scrolls && !hasFocusable) {
        body.setAttribute('tabindex', '0');
      } else if (body.getAttribute('tabindex') === '0') {
        body.removeAttribute('tabindex');
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(body);
    return () => observer.disconnect();
  });

  const handleBackdrop = (event) => {
    if (closeOnBackdrop && event.target === event.currentTarget && typeof onClose === 'function') onClose();
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- backdrop click is a mouse convenience; Escape closes via useDialogFocus
    <div className="ff-modal-backdrop" role="presentation" onMouseDown={handleBackdrop}>
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? headingId : undefined}
        aria-describedby={describedBy}
        className={cx('ff-modal', `ff-modal--${size}`, tone && `ff-modal--${tone}`, className)}
        {...rest}
      >
        {(title || !hideClose) && (
          <header className="ff-modal__header">
            {icon && <span className="ff-modal__icon" aria-hidden="true">{icon}</span>}
            <div className="ff-modal__titles">
              {title && <h2 id={headingId} className="ff-modal__title">{title}</h2>}
              {subtitle && <p className="ff-modal__subtitle">{subtitle}</p>}
            </div>
            {headerExtra}
            {!hideClose && typeof onClose === 'function' && (
              <button type="button" className="ff-icon-btn ff-modal__close" onClick={onClose} aria-label={closeLabel} title={closeLabel}>
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </header>
        )}
        <div ref={bodyRef} className={cx('ff-modal__body', bodyClassName)}>{children}</div>
        {footer && <footer className="ff-modal__footer">{footer}</footer>}
      </div>
    </div>
  );
}
