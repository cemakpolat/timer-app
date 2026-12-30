import React, { useEffect, useRef, useState } from 'react';
import { Ellipsis } from 'lucide-react';
import { IconButton } from '../ui';

const HeaderIconButton = ({ action }) => (
  <IconButton
    ref={action.triggerRef}
    label={action.label}
    pressed={action.pressed}
    tone={action.tone}
    aria-haspopup={action.hasPopup}
    aria-expanded={action.expanded}
    onClick={action.onClick}
  >
    {action.icon}
  </IconButton>
);

// Inline header icon buttons plus an overflow "More" menu. `actions` maps id -> { label, icon, onClick, ... }.
export default function HeaderActions({ actions, featured = [], inline, overflow, moreLabel, trailingAction }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const items = () => [...(menuRef.current?.querySelectorAll('[role="menuitem"]') || [])];
    items()[0]?.focus();

    const onPointerDown = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const list = items();
        const index = list.indexOf(document.activeElement);
        const next = event.key === 'ArrowDown' ? (index + 1) % list.length : (index - 1 + list.length) % list.length;
        list[next]?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    const menu = menuRef.current;
    menu?.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      menu?.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="ff-header__actions">
      {featured.map((id) => {
        const action = actions[id];
        return (
          <button key={id} type="button" className="ff-featured-action" aria-label={action.label} title={action.label} onClick={action.onClick}>
            {action.icon}
            <span className="ff-featured-action__text" aria-hidden="true">{action.shortLabel || action.label}</span>
          </button>
        );
      })}
      {inline.map((id) => <HeaderIconButton key={id} action={actions[id]} />)}

      {overflow.length > 0 && (
        <div ref={wrapRef} style={{ position: 'relative' }}>
          <IconButton
            ref={buttonRef}
            label={moreLabel}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <Ellipsis size={19} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
          {open && (
            <div ref={menuRef} className="ff-menu ff-glass" role="menu" aria-label={moreLabel}>
              {overflow.map((id) => {
                const action = actions[id];
                return (
                  <button
                    key={id}
                    type="button"
                    role="menuitem"
                    className="ff-menu__item"
                    onClick={() => {
                      setOpen(false);
                      action.onClick();
                    }}
                  >
                    {action.icon}
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
      {trailingAction && <HeaderIconButton action={trailingAction} />}
    </div>
  );
}
