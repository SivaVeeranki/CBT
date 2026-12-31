import { Injectable, computed, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'ihi-cbt.theme';

/**
 * Light / dark choice for the signed-out pages.
 *
 * The theme is applied by AuthLayout as a data-bs-theme attribute on its own
 * host element, so it does not affect the rest of the application.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(this.initialTheme());
  readonly isDark = computed(() => this.theme() === 'dark');

  toggle(): void {
    this.theme.update((current) => (current === 'dark' ? 'light' : 'dark'));
    try {
      localStorage.setItem(STORAGE_KEY, this.theme());
    } catch {
      // Storage may be unavailable (private browsing); the choice then lasts for this page only.
    }
  }

  private initialTheme(): Theme {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }
}
