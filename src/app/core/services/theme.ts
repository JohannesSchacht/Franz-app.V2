import { Injectable, signal, effect, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type ColorScheme = 'system' | 'light' | 'dark';
export type Palette = 'azure-blue' | 'cyan-orange' | 'magenta-violet' | 'rose-red';

const STORAGE_KEY_SCHEME = 'franz-app.color-scheme';
const STORAGE_KEY_PALETTE = 'franz-app.palette';

const VALID_SCHEMES: ColorScheme[] = ['system', 'light', 'dark'];
const VALID_PALETTES: Palette[] = ['azure-blue', 'cyan-orange', 'magenta-violet', 'rose-red'];

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly colorScheme = signal<ColorScheme>(this.loadScheme());
  readonly palette = signal<Palette>(this.loadPalette());

  constructor() {
    // Apply theme whenever colorScheme or palette changes
    effect(() => {
      this.applyTheme(this.colorScheme(), this.palette());
    });

    // Listen for system color scheme changes when in 'system' mode
    if (this.isBrowser) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      mediaQuery.addEventListener('change', () => {
        if (this.colorScheme() === 'system') {
          this.applyTheme('system', this.palette());
        }
      });
    }
  }

  setColorScheme(scheme: ColorScheme): void {
    this.colorScheme.set(scheme);
    this.saveToStorage(STORAGE_KEY_SCHEME, scheme);
  }

  setPalette(palette: Palette): void {
    this.palette.set(palette);
    this.saveToStorage(STORAGE_KEY_PALETTE, palette);
  }

  private applyTheme(scheme: ColorScheme, palette: Palette): void {
    if (!this.isBrowser) return;

    const root = document.documentElement;

    // Remove all palette classes
    for (const p of VALID_PALETTES) {
      root.classList.remove(`theme-${p}`);
    }
    // Add active palette class
    root.classList.add(`theme-${palette}`);

    // Determine effective scheme
    root.classList.remove('light-theme', 'dark-theme');

    if (scheme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.add(prefersDark ? 'dark-theme' : 'light-theme');
    } else {
      root.classList.add(scheme === 'dark' ? 'dark-theme' : 'light-theme');
    }
  }

  private loadScheme(): ColorScheme {
    if (!this.isBrowser) return 'system';
    try {
      const stored = localStorage.getItem(STORAGE_KEY_SCHEME);
      if (stored && VALID_SCHEMES.includes(stored as ColorScheme)) {
        return stored as ColorScheme;
      }
    } catch { /* ignore */ }
    return 'system';
  }

  private loadPalette(): Palette {
    if (!this.isBrowser) return 'azure-blue';
    try {
      const stored = localStorage.getItem(STORAGE_KEY_PALETTE);
      if (stored && VALID_PALETTES.includes(stored as Palette)) {
        return stored as Palette;
      }
    } catch { /* ignore */ }
    return 'azure-blue';
  }

  private saveToStorage(key: string, value: string): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(key, value);
    } catch { /* quota exceeded — fail silently */ }
  }
}
