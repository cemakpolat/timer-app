import React from 'react';

const cx = (...classes) => classes.filter(Boolean).join(' ');

// variant: primary | secondary | ghost | danger. Primary follows the design's buttonStyle token.
export const Button = React.forwardRef(function Button(
  { variant = 'primary', size = 'md', block = false, icon = null, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('ff-btn', `ff-btn--${variant}`, `ff-btn--${size}`, block && 'ff-btn--block', className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});

export const IconButton = React.forwardRef(function IconButton(
  { label, pressed, tone, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={pressed === undefined ? undefined : Boolean(pressed)}
      className={cx('ff-icon-btn', tone && `ff-icon-btn--${tone}`, className)}
      {...rest}
    >
      {children}
    </button>
  );
});

export function Card({ as: Tag = 'section', className, children, ...rest }) {
  return <Tag className={cx('ff-card', className)} {...rest}>{children}</Tag>;
}

export function Chip({ pressed = false, className, children, type = 'button', ...rest }) {
  return (
    <button type={type} aria-pressed={pressed} className={cx('ff-chip', className)} {...rest}>
      {children}
    </button>
  );
}

export function SectionHeader({ title, icon = null, actions = null, headingRef, level = 2 }) {
  const Heading = `h${level}`;
  return (
    <div className="ff-section-header">
      <Heading ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="ff-heading">
        {icon}
        {title}
      </Heading>
      {actions && <div className="ff-section-header__actions">{actions}</div>}
    </div>
  );
}

export { default as Modal } from './Modal';
export { default as Identicon } from './Identicon';
export { default as Select } from './Select';
