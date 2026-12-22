import { WorkspaceSelect } from './WorkspaceSelect';
import { AnimatedSurface, Button } from './animated-ui';
import { useEffect, useState } from 'react';
import { accents, appearanceKey, applyAppearance, defaults, fonts, getActiveAppearance, readAppearance, sizes, themes, type Appearance } from './appearance';

const themeDescriptions: Record<Appearance['theme'], string> = {
  default: 'Pitlane’s original look',
  light: 'Bright surfaces',
  dark: 'Charcoal surfaces',
  system: 'Match your device',
};

export function AppearanceSettings() {
  const [settings, setSettings] = useState(getActiveAppearance);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === appearanceKey || event.key === null) setSettings(readAppearance());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function update(next: Appearance) {
    setSettings(next);
    applyAppearance(next);
    try {
      localStorage.setItem(appearanceKey, JSON.stringify(next));
    } catch {
      // Browser storage may be disabled; keep the live preferences for this tab.
    }
  }

  return (
    <div className="appearanceLayout">
      <AnimatedSurface className="appearancePanel">
        <header className="appearancePanelHead">
          <div>
            <h2>Appearance</h2>
            <p>Changes apply immediately in this browser.</p>
          </div>
          <Button type="button" className="btn-ghost btn-sm" onClick={() => update(defaults)}>Reset to defaults</Button>
        </header>
        <fieldset>
          <legend>Display mode</legend>
          <div className="appearanceChoices appearanceThemeChoices">
            {themes.map(([id, label]) => (
              <label key={id} className="appearanceThemeChoice">
                <input type="radio" name="theme" aria-label={label} checked={settings.theme === id} onChange={() => update({ ...settings, theme: id })} />
                <span className="themeSwatch" data-preview={id} aria-hidden="true">
                  <span className="themeSwatchRail"><i /></span>
                  <span className="themeSwatchBody"><i /><i /><i /></span>
                </span>
                <span className="appearanceChoiceText"><strong>{label}</strong><small>{themeDescriptions[id]}</small></span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Accent color</legend>
          <div className="appearanceChoices">
            {accents.map(([id, label, swatch]) => (
              <label key={id} className="appearanceAccentChoice">
                <input type="radio" name="accent" checked={settings.accent === id} onChange={() => update({ ...settings, accent: id })} />
                <span className="accentSwatch" style={{ backgroundColor: id === 'default' ? 'var(--theme-accent)' : id === 'custom' ? settings.customAccent : swatch }} aria-hidden="true" />
                {label}
              </label>
            ))}
          </div>
          {settings.accent === 'custom' && (
            <label className="appearanceColor">Custom color
              <input type="color" value={settings.customAccent} onChange={event => update({ ...settings, customAccent: event.currentTarget.value })} />
            </label>
          )}
        </fieldset>
        <fieldset>
          <legend>Typography and layout</legend>
          <div className="appearanceFields">
            <label>Font family
              <WorkspaceSelect value={settings.font} onValueChange={value => {
              const font = fonts.find(option => option === value);
              if (font) update({ ...settings, font });
              }}>{fonts.map(font => <option key={font}>{font}</option>)}</WorkspaceSelect>
            </label>
            <label>Font size
              <WorkspaceSelect value={settings.size} onValueChange={value => {
              const size = sizes.find(option => option === Number(value));
              if (size) update({ ...settings, size });
              }}>{sizes.map(size => <option key={size} value={size}>{size} px</option>)}</WorkspaceSelect>
            </label>
            <label>Interface density
              <WorkspaceSelect value={settings.density} onValueChange={value => update({ ...settings, density: value === 'compact' ? 'compact' : 'comfortable' })}>
                <option value="comfortable">Comfortable</option>
                <option value="compact">Compact</option>
              </WorkspaceSelect>
            </label>
          </div>
        </fieldset>
      </AnimatedSurface>
      <aside className="appearancePreview" aria-labelledby="appearance-preview-title">
        <h2 id="appearance-preview-title">Live preview</h2>
        <div className="appearancePreviewSample">
          <div className="appearancePreviewHeader">
            <span className="logoMark" aria-hidden="true">PL</span>
            <div><strong>Workshop overview</strong><small>Sample dashboard</small></div>
          </div>
          <div className="appearancePreviewStats">
            <div><strong>8</strong><small>Open jobs</small></div>
            <div><strong>3</strong><small>Bookings</small></div>
          </div>
          <div className="appearancePreviewFooter">
            <span className="badge badge-active">Active</span>
            <span className="btn-primary appearancePreviewAction">New booking</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
