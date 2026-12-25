import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';

/** Text sizes offered in the accessibility menu. */
export type TextSize = 'small' | 'default' | 'large' | 'x-large';

export interface TextSizeOption {
  value: TextSize;
  label: string;
  /** Multiplier applied to the root font size. */
  scale: number;
}

export const TEXT_SIZES: readonly TextSizeOption[] = [
  { value: 'small', label: 'Small', scale: 0.9 },
  { value: 'default', label: 'Default', scale: 1 },
  { value: 'large', label: 'Large', scale: 1.15 },
  { value: 'x-large', label: 'Extra Large', scale: 1.3 },
];

const STORAGE_KEY = 'ihi-cbt.text-size';

/**
 * Accessibility text size. The choice sets `--cbt-text-scale` on <html>, which
 * multiplies the root font size (see _base.scss). Every size in the UI is in
 * rem, so text, controls and spacing grow together and layouts stay intact,
 * on top of the automatic steps for 4K / 8K screens. Remembered per browser.
 */
@Injectable({ providedIn: 'root' })
export class TextSizeService {
  private readonly document = inject(DOCUMENT);

  readonly size = signal<TextSize>(this.initialSize());
  readonly option = computed(() => TEXT_SIZES.find((option) => option.value === this.size()) ?? TEXT_SIZES[1]);
  readonly canDecrease = computed(() => this.index() > 0);
  readonly canIncrease = computed(() => this.index() < TEXT_SIZES.length - 1);

  private readonly index = computed(() => TEXT_SIZES.indexOf(this.option()));

  constructor() {
    effect(() => {
      const option = this.option();
      this.document.documentElement.style.setProperty('--cbt-text-scale', String(option.scale));
      localStorage.setItem(STORAGE_KEY, option.value);
    });
  }

  set(size: TextSize): void {
    this.size.set(size);
  }

  /** Moves one step smaller (-1) or larger (+1). */
  step(direction: -1 | 1): void {
    const next = TEXT_SIZES[this.index() + direction];
    if (next) {
      this.size.set(next.value);
    }
  }

  private initialSize(): TextSize {
    const stored = localStorage.getItem(STORAGE_KEY);
    return TEXT_SIZES.some((option) => option.value === stored) ? (stored as TextSize) : 'default';
  }
}
