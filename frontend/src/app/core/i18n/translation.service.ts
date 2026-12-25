import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';

import { AppConfigService } from '../config/app-config.service';
import { JA } from './ja';

export type Language = 'en' | 'ja';

const STORAGE_KEY = 'ihi-cbt.language';

/**
 * English / Japanese UI translation.
 *
 * English text is the translation key, so `t('Save')` returns "Save" or
 * "保存". Content entered by users (titles, procedures) is not translated.
 */
@Injectable({ providedIn: 'root' })
export class TranslationService {
  private readonly document = inject(DOCUMENT);
  private readonly config = inject(AppConfigService);

  readonly language = signal<Language>(this.initialLanguage());
  readonly isJapanese = computed(() => this.language() === 'ja');

  constructor() {
    effect(() => {
      const language = this.language();
      this.document.documentElement.lang = language;
      localStorage.setItem(STORAGE_KEY, language);
    });
  }

  /** Translates a UI string; unknown keys are returned unchanged. */
  t(key: string): string {
    return this.language() === 'ja' ? (JA[key] ?? key) : key;
  }

  setLanguage(language: Language): void {
    this.language.set(language);
  }

  toggle(): void {
    this.language.update((current) => (current === 'en' ? 'ja' : 'en'));
  }

  private initialLanguage(): Language {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'en' || saved === 'ja' ? saved : this.config.value.defaultLanguage;
  }
}
