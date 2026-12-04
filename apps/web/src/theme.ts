/**
 * Light / Dark / Auto theme.
 *
 * The stylesheet follows the operating system by default (`prefers-color-scheme`). This module lets a student
 * override that on the device, which matters in the places the OS cannot see: a shared school phone set to light,
 * a projector in a dark room whose system theme is light, a student who reads better on cream paper.
 *
 * Nothing here paints anything: it only sets `data-theme` on <html>, and `styles.css` carries matching rules.
 * The choice is stored next to the other device preferences and is never part of progress, so it never leaves the phone.
 */
export type ThemeMode = 'auto' | 'light' | 'dark';
export const THEME_KEY = 'au-theme';
export const THEME_MODES: readonly ThemeMode[] = ['auto', 'light', 'dark'];

const root = () => document.documentElement;

/** The stored choice, or `auto` when storage is blocked or holds something unrecognised. */
export function storedTheme(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

/** Point the document at the theme. `auto` removes the attribute, so the media query takes over again. */
export function applyTheme(mode: ThemeMode): ThemeMode {
  const el = root();
  if (mode === 'auto') el.removeAttribute('data-theme');
  else el.setAttribute('data-theme', mode);
  el.style.colorScheme = mode === 'auto' ? 'light dark' : mode;
  try {
    if (mode === 'auto') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, mode);
  } catch {
    /* storage blocked: the choice holds for this visit only */
  }
  return mode;
}

/** Auto → Light → Dark → Auto. */
export function nextTheme(mode: ThemeMode): ThemeMode {
  return mode === 'auto' ? 'light' : mode === 'light' ? 'dark' : 'auto';
}
