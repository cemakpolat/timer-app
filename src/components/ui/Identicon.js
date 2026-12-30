import React from 'react';

// FNV-1a: small, stable string hash so the same user always gets the same avatar.
export function hashSeed(seed) {
  let hash = 0x811c9dc5;
  const text = String(seed ?? '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

// 5x5 grid mirrored around the middle column, like GitHub identicons.
export function getIdenticonCells(seed) {
  const hash = hashSeed(seed);
  const cells = [];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      if ((hash >>> (row * 3 + col)) & 1) {
        cells.push([col, row]);
        if (col < 2) cells.push([4 - col, row]);
      }
    }
  }
  return cells;
}

// Rendered locally instead of loading a third-party image: no network request, no broken
// image when the avatar service is blocked or offline, and the user ID isn't sent anywhere.
export default function Identicon({ seed, className, size }) {
  const hash = hashSeed(seed);
  const hue = hash % 360;
  return (
    <svg
      viewBox="-1 -1 7 7"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
      data-testid="identicon"
    >
      <rect x="-1" y="-1" width="7" height="7" fill={`hsl(${hue} 45% 92%)`} />
      {getIdenticonCells(seed).map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={`hsl(${hue} 60% 42%)`} />
      ))}
    </svg>
  );
}
