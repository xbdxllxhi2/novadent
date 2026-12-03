import { Injectable, effect, signal } from '@angular/core';

const STORAGE_KEY = 'theme';

/**
 * Resolves the stored preference the same way index.html's pre-paint script does. Light is the
 * default; `prefers-color-scheme` is deliberately not consulted so the app looks like the scheme
 * it was designed in until someone opts into the other one.
 */
function storedPrefersDark(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

/** Owns the `.dark` class on <html>. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly isDark = signal(storedPrefersDark());

  constructor() {
    effect(() => {
      document.documentElement.classList.toggle('dark', this.isDark());
      this.syncThemeColor();
    });
  }

  toggle(): void {
    this.setDark(!this.isDark());
  }

  setDark(dark: boolean): void {
    this.isDark.set(dark);
    try {
      localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // Storage unavailable (private mode, quota): the choice still applies for this tab.
    }
  }

  /** Keeps `<meta name="theme-color">` on the live page color so browser chrome matches. */
  private syncThemeColor(): void {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const color = getComputedStyle(document.documentElement)
      .getPropertyValue('--p-surface-950')
      .trim();
    if (color) meta.content = color;
  }
}
