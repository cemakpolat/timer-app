// Utility function to calculate relative luminance of a color
export const getLuminance = (hexColor) => {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16) / 255;
  const g = parseInt(hex.substr(2, 2), 16) / 255;
  const b = parseInt(hex.substr(4, 2), 16) / 255;

  const [rs, gs, bs] = [r, g, b].map((color) => (
    color <= 0.03928 ? color / 12.92 : Math.pow((color + 0.055) / 1.055, 2.4)
  ));

  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
};

export const isLightColor = (hexColor) => getLuminance(hexColor) > 0.5;

export const getContrastColor = (bgColor) => {
  return isLightColor(bgColor) ? '#000000' : '#ffffff';
};

export const getTextOpacity = (theme, opacity = 0.7) => {
  const baseColor = theme.text || (isLightColor(theme.bg) ? '#000000' : '#ffffff');
  const hex = baseColor.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

// Centralized styles for inputs for consistency and easier modification
export const inputStyle = (accentColor, textColor = '#ffffff', borderColor = 'rgba(255,255,255,0.1)', borderRadius = 0) => ({
  width: '100%',
  background: 'rgba(255,255,255,0.05)',
  border: `1px solid ${borderColor}`,
  borderRadius: borderRadius,
  padding: 12,
  color: textColor,
  fontSize: 14,
  boxSizing: 'border-box',
});
