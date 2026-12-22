export const themes = [
  ['default', 'Default'],
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'Follow system'],
] as const;

export const fonts = ['Inter', 'DM Sans', 'Manrope', 'System'] as const;
export const accents = [
  ['default', 'Theme default', '#c5f135'],
  ['blue', 'Blue', '#3974e8'],
  ['ocean', 'Ocean', '#16899d'],
  ['forest', 'Forest', '#15865f'],
  ['violet', 'Violet', '#8655db'],
  ['rose', 'Rose', '#c64166'],
  ['custom', 'Custom', '#c5f135'],
] as const;

export const sizes = [14, 15, 16, 17, 18, 19, 20] as const;
export const defaults = {
  theme: 'default' as typeof themes[number][0],
  font: 'Inter' as typeof fonts[number],
  size: 14 as typeof sizes[number],
  accent: 'default' as typeof accents[number][0],
  customAccent: '#c5f135',
  density: 'comfortable' as 'comfortable' | 'compact',
};
export type Appearance = typeof defaults;
export const appearanceKey = 'pitlane.appearance';
const hex = /^#[\da-f]{6}$/i;

export function readAppearance(): Appearance {
  try {
    const saved: Partial<Appearance> = JSON.parse(localStorage.getItem(appearanceKey) ?? '{}');
    return {
      theme: themes.some(([id]) => id === saved?.theme) ? saved.theme! : defaults.theme,
      font: saved?.font && fonts.includes(saved.font) ? saved.font : defaults.font,
      size: saved?.size && sizes.includes(saved.size) ? saved.size : defaults.size,
      accent: accents.some(([id]) => id === saved?.accent) ? saved.accent! : defaults.accent,
      customAccent: saved?.customAccent && hex.test(saved.customAccent) ? saved.customAccent : defaults.customAccent,
      density: saved?.density === 'compact' ? 'compact' : defaults.density,
    };
  } catch {
    return defaults;
  }
}

const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
let activeAppearance = defaults;
export const getActiveAppearance = () => activeAppearance;

export function initializeAppearance() {
  applyAppearance(readAppearance());
  systemTheme.addEventListener('change', () => {
    if (activeAppearance.theme === 'system') applyAppearance(activeAppearance);
  });
  window.addEventListener('storage', event => {
    if (event.key === appearanceKey || event.key === null) applyAppearance(readAppearance());
  });
}

export function applyAppearance(settings: Appearance) {
  activeAppearance = settings;
  const root = document.documentElement;
  const theme = settings.theme === 'system' ? (systemTheme.matches ? 'dark' : 'light') : settings.theme;
  root.dataset.theme = theme;
  root.dataset.density = settings.density;
  root.style.setProperty('--appearance-size', `${settings.size}px`);
  root.style.setProperty('--appearance-font', settings.font === 'System' ? 'system-ui' : `"${settings.font}"`);

  const preset = accents.find(([id]) => id === settings.accent);
  if (settings.accent === 'default' || !preset) {
    root.style.removeProperty('--action-accent');
    root.style.removeProperty('--accent-ink');
    return;
  }

  const color = settings.accent === 'custom' ? settings.customAccent : preset[2];
  const [r, g, b] = [1, 3, 5].map(offset => {
    const channel = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  root.style.setProperty('--action-accent', color);
  root.style.setProperty('--accent-ink', 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff');
}
