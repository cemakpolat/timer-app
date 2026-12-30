import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';

const cx = (...classes) => classes.filter(Boolean).join(' ');
const MENU_MAX_HEIGHT = 300;
const MENU_GAP = 6;

const textOf = (node) => {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement(node)) return textOf(node.props.children);
  return '';
};

// Flattens native-style <option>/<optgroup> children into a flat item list.
const collectItems = (children, group = null, items = []) => {
  React.Children.toArray(children).forEach((child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === 'optgroup') {
      items.push({ kind: 'group', label: child.props.label, key: `group-${items.length}` });
      collectItems(child.props.children, child.props.label, items);
    } else if (child.type === 'option') {
      const label = textOf(child.props.children);
      const value = child.props.value === undefined ? label : String(child.props.value);
      items.push({ kind: 'option', value, label, disabled: Boolean(child.props.disabled), group });
    } else if (child.type === React.Fragment) {
      collectItems(child.props.children, group, items);
    }
  });
  return items;
};

/**
 * Themed drop-in replacement for a native <select>. Accepts <option>/<optgroup> children and calls
 * `onChange` with a select-like event (`event.target.value` is a string), so call sites stay unchanged.
 * Implements the WAI-ARIA select-only combobox pattern; the list renders in a portal so dialogs
 * with overflow never clip it.
 */
export default function Select({
  value,
  defaultValue,
  onChange,
  children,
  id,
  name,
  disabled = false,
  className,
  style,
  placeholder = 'Select…',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  title,
}) {
  const reactId = useId().replace(/:/g, '');
  const listboxId = `ff-select-list-${reactId}`;
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const typeaheadRef = useRef({ text: '', timer: null });

  const items = useMemo(() => collectItems(children), [children]);
  const options = useMemo(() => items.filter((item) => item.kind === 'option'), [items]);

  const [innerValue, setInnerValue] = useState(defaultValue);
  const currentValue = value === undefined ? innerValue : value;
  const selectedIndex = useMemo(() => {
    const index = options.findIndex((option) => option.value === String(currentValue ?? ''));
    // Like a native select, an unmatched value shows the first option.
    return index === -1 && currentValue === undefined ? 0 : index;
  }, [options, currentValue]);
  const selected = options[selectedIndex] || options[0] || null;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState(null);

  const optionId = (index) => `${listboxId}-opt-${index}`;

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const below = viewportHeight - rect.bottom - MENU_GAP - 8;
    const above = rect.top - MENU_GAP - 8;
    const placeAbove = below < Math.min(MENU_MAX_HEIGHT, 180) && above > below;
    const maxHeight = Math.max(120, Math.min(MENU_MAX_HEIGHT, placeAbove ? above : below));
    const width = Math.max(rect.width, 180);
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    setPosition({
      left,
      width,
      maxHeight,
      ...(placeAbove
        ? { bottom: viewportHeight - rect.top + MENU_GAP }
        : { top: rect.bottom + MENU_GAP }),
    });
  }, []);

  const firstEnabled = useCallback((from, step) => {
    for (let i = from; i >= 0 && i < options.length; i += step) {
      if (!options[i].disabled) return i;
    }
    return -1;
  }, [options]);

  const openMenu = useCallback((targetIndex) => {
    if (disabled || options.length === 0) return;
    updatePosition();
    setActiveIndex(targetIndex ?? (selectedIndex >= 0 ? selectedIndex : firstEnabled(0, 1)));
    setOpen(true);
  }, [disabled, options.length, updatePosition, selectedIndex, firstEnabled]);

  const closeMenu = useCallback(() => {
    setOpen(false);
    setActiveIndex(-1);
  }, []);

  const commit = useCallback((index) => {
    const option = options[index];
    if (!option || option.disabled) return;
    closeMenu();
    triggerRef.current?.focus();
    if (option.value === String(currentValue ?? '') && selectedIndex === index) return;
    if (value === undefined) setInnerValue(option.value);
    if (typeof onChange === 'function') {
      const target = { value: option.value, name, id };
      onChange({ target, currentTarget: target, type: 'change', preventDefault() {}, stopPropagation() {} });
    }
  }, [options, closeMenu, currentValue, selectedIndex, value, onChange, name, id]);

  // Reposition while open; close on outside pointer down.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (triggerRef.current?.contains(event.target) || listRef.current?.contains(event.target)) return;
      closeMenu();
    };
    const onScroll = (event) => {
      if (listRef.current?.contains(event.target)) return;
      updatePosition();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, closeMenu, updatePosition]);

  useLayoutEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = document.getElementById(optionId(activeIndex));
    node?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- optionId is derived from a stable id
  }, [open, activeIndex]);

  useEffect(() => () => clearTimeout(typeaheadRef.current.timer), []);

  const typeahead = (char) => {
    const state = typeaheadRef.current;
    clearTimeout(state.timer);
    state.text += char.toLowerCase();
    state.timer = setTimeout(() => { state.text = ''; }, 600);
    const start = open ? activeIndex : selectedIndex;
    const ordered = options.map((_, i) => (Math.max(start, 0) + i + (state.text.length === 1 ? 1 : 0)) % options.length);
    const match = ordered.find((i) => !options[i].disabled && options[i].label.toLowerCase().startsWith(state.text));
    if (match === undefined) return;
    if (open) setActiveIndex(match);
    else openMenu(match);
  };

  const move = (delta) => {
    const step = delta > 0 ? 1 : -1;
    let next = activeIndex;
    for (let moved = 0; moved < Math.abs(delta);) {
      const candidate = firstEnabled(next + step, step);
      if (candidate === -1) break;
      next = candidate;
      moved += 1;
    }
    if (next >= 0) setActiveIndex(next);
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        openMenu();
      } else if (key === 'Home' || key === 'End') {
        event.preventDefault();
        openMenu(key === 'Home' ? firstEnabled(0, 1) : firstEnabled(options.length - 1, -1));
      } else if (key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
        typeahead(key);
      }
      return;
    }
    switch (key) {
      case 'ArrowDown': event.preventDefault(); if (event.altKey) commit(activeIndex); else move(1); break;
      case 'ArrowUp': event.preventDefault(); if (event.altKey) commit(activeIndex); else move(-1); break;
      case 'PageDown': event.preventDefault(); move(10); break;
      case 'PageUp': event.preventDefault(); move(-10); break;
      case 'Home': event.preventDefault(); setActiveIndex(firstEnabled(0, 1)); break;
      case 'End': event.preventDefault(); setActiveIndex(firstEnabled(options.length - 1, -1)); break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        commit(activeIndex);
        break;
      case 'Escape':
        // Keep the surrounding dialog open.
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent?.stopImmediatePropagation?.();
        closeMenu();
        break;
      case 'Tab':
        closeMenu();
        break;
      default:
        if (key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) typeahead(key);
    }
  };

  // Keep focus on the trigger and keep parent "click outside" handlers from closing menus/dialogs.
  const keepInside = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  let optionIndex = -1;
  const menu = open && position && typeof document !== 'undefined' ? createPortal(
    <ul
      ref={listRef}
      id={listboxId}
      role="listbox"
      tabIndex={-1}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabelledBy ? undefined : (ariaLabel || title)}
      className="ff-select-menu"
      style={{ ...position, maxHeight: position.maxHeight }}
      onMouseDown={keepInside}
      onTouchStart={(event) => event.stopPropagation()}
    >
      {items.map((item) => {
        if (item.kind === 'group') {
          return <li key={item.key} role="presentation" className="ff-select-menu__group">{item.label}</li>;
        }
        optionIndex += 1;
        const index = optionIndex;
        const isSelected = index === selectedIndex;
        return (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- keyboard handled on the combobox trigger
          <li
            key={`${item.value}-${index}`}
            id={optionId(index)}
            role="option"
            aria-selected={isSelected}
            aria-disabled={item.disabled || undefined}
            className={cx(
              'ff-select-menu__option',
              index === activeIndex && 'is-active',
              isSelected && 'is-selected',
              item.group && 'is-grouped',
            )}
            onMouseEnter={() => !item.disabled && setActiveIndex(index)}
            onClick={() => commit(index)}
          >
            <span className="ff-select-menu__label">{item.label}</span>
            {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" />}
          </li>
        );
      })}
    </ul>,
    document.body,
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        title={title}
        disabled={disabled}
        className={cx('ff-input', 'ff-select', 'ff-select-trigger', open && 'is-open', className)}
        style={style}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className={cx('ff-select-trigger__value', !selected && 'is-placeholder')}>
          {selected ? selected.label : placeholder}
        </span>
      </button>
      {name && <input type="hidden" name={name} value={selected ? selected.value : ''} />}
      {menu}
    </>
  );
}
