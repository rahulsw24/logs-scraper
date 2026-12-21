import { PROJECT_ENV_CONFIG } from '../config/projects';

// Literal grid-cols-N classes so Tailwind can always resolve them statically.
export function gridColsClass(count) {
  switch (count) {
    case 1: return 'grid-cols-1';
    case 2: return 'grid-cols-2';
    case 3: return 'grid-cols-3';
    case 4: return 'grid-cols-4';
    case 5: return 'grid-cols-5';
    default: return 'grid-cols-6';
  }
}

export function clampChannel(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function normalizeHex(hex) {
  const clean = (hex || '#18181b').replace('#', '').trim();
  if (clean.length === 3) {
    return `#${clean.split('').map((char) => char + char).join('')}`;
  }
  return `#${clean.padEnd(6, '0').slice(0, 6)}`;
}

export function hexToRgb(hex) {
  const normalized = normalizeHex(hex);
  const raw = normalized.slice(1);
  return {
    r: Number.parseInt(raw.slice(0, 2), 16),
    g: Number.parseInt(raw.slice(2, 4), 16),
    b: Number.parseInt(raw.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }) {
  const toHex = (value) => clampChannel(value).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function shadeHex(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex({
    r: r + amount,
    g: g + amount,
    b: b + amount,
  });
}

export function rgbaFromHex(hex, alpha = 1) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Computes relative luminance per WCAG 2.1 to pick crisp foreground text
// for any project/environment accent color.
function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastText(hex) {
  const lum = relativeLuminance(hex);
  return lum > 0.45 ? '#09090b' : '#ffffff';
}

export function buildAccentPalette(project, environment, darkMode = true) {
  const baseColor = PROJECT_ENV_CONFIG[project]?.[environment]?.ascentColor || '#6366f1';
  const base = normalizeHex(baseColor);
  const lum = relativeLuminance(base);

  // Ensure readable accent text on dark or light surfaces even for very dark
  // brand colors (like #0E1C59 or #320071) in dark mode.
  let mutedText;
  if (darkMode) {
    mutedText = lum < 0.08 ? shadeHex(base, 118) : lum < 0.22 ? shadeHex(base, 72) : shadeHex(base, 36);
  } else {
    mutedText = lum > 0.5 ? shadeHex(base, -95) : lum > 0.28 ? shadeHex(base, -48) : base;
  }

  return {
    topbar: base,
    btn: base,
    btnHover: darkMode ? shadeHex(base, 16) : shadeHex(base, -14),
    btnText: getContrastText(base),
    bar: base,
    text: mutedText,
    softBg: rgbaFromHex(base, darkMode ? 0.14 : 0.09),
    softBorder: rgbaFromHex(base, darkMode ? 0.34 : 0.28),
    ring: rgbaFromHex(base, 0.35),
    shadow: `0 8px 24px ${rgbaFromHex(base, darkMode ? 0.25 : 0.16)}`,
  };
}
