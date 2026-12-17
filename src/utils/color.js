import { PROJECT_ENV_CONFIG } from '../config/projects';

// Literal grid-cols-N classes so Tailwind's non-JIT resolver can see them.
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
  return Math.max(0, Math.min(255, value));
}

export function normalizeHex(hex) {
  const clean = (hex || '#000000').replace('#', '').trim();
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

export function buildAccentPalette(project, environment, darkMode = true) {
  const baseColor = PROJECT_ENV_CONFIG[project]?.[environment]?.ascentColor || '#4f46e5';
  const base = normalizeHex(baseColor);
  const { r, g, b } = hexToRgb(base);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (255 - Math.abs(2 * lightness - 255));

  if (delta !== 0) {
    if (max === r) {
      hue = ((g - b) / delta) % 6;
    } else if (max === g) {
      hue = (b - r) / delta + 2;
    } else {
      hue = (r - g) / delta + 4;
    }
  }

  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;

  const mutedText = darkMode ? shadeHex(base, 44) : shadeHex(base, -32);
  const baseShadow = `hsla(${hue} ${Math.round(saturation * 100)}% ${Math.round(lightness)}% / 0.34)`;

  return {
    topbar: base,
    btn: base,
    btnHover: darkMode ? shadeHex(base, -12) : shadeHex(base, 12),
    bar: base,
    text: mutedText,
    shadow: `0 10px 30px ${baseShadow}`,
  };
}
