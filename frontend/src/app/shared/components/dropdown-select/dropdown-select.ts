import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  forwardRef,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/** One choice in a dropdown select. */
export interface DropdownOption<T> {
  value: T;
  label: string;
  /** Secondary text shown muted after the label, e.g. the part family. */
  hint?: string;
  disabled?: boolean;
}

let nextId = 1;

/**
 * Bootstrap dropdown used in place of a native <select>: a toggle button and
 * a scrolling `dropdown-menu` with the chosen item highlighted.
 *
 * Works with reactive forms (`formControlName`) and with two-way binding
 * (`[(value)]`). Bootstrap's JavaScript is not loaded, so this component owns
 * the open state, closes on an outside click or Escape and supports the arrow
 * keys, Home / End and Enter. With `searchable` a filter box is shown at the
 * top of the menu, for long lists such as parts.
 */
@Component({
  selector: 'cbt-dropdown-select',
  imports: [TranslatePipe],
  templateUrl: './dropdown-select.html',
  styleUrl: './dropdown-select.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DropdownSelect), multi: true }],
  host: {
    '[class.d-block]': 'block()',
    '[class.d-inline-block]': '!block()',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class DropdownSelect<T> implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly options = input.required<readonly DropdownOption<T>[]>();
  readonly value = model<T | null>(null);
  /** Text on the button when nothing is chosen. */
  readonly placeholder = input('');
  /** Accessible name when no <label for> points at the button. */
  readonly ariaLabel = input<string>();
  readonly inputId = input(`cbt-dropdown-${nextId++}`);
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly invalid = input(false);
  readonly searchable = input(false, { transform: booleanAttribute });
  /** Stretch the button to the container's width. */
  readonly block = input(false, { transform: booleanAttribute });

  protected readonly open = signal(false);
  protected readonly query = signal('');
  /** Index (in `visibleOptions`) of the keyboard-highlighted item. */
  protected readonly activeIndex = signal(-1);
  protected readonly disabled = signal(false);
  protected readonly menuId = computed(() => `${this.inputId()}-menu`);

  protected readonly selected = computed(() => this.options().find((option) => option.value === this.value()) ?? null);
  protected readonly visibleOptions = computed(() => {
    const query = this.query().trim().toLowerCase();
    const options = this.options();
    return query ? options.filter((option) => `${option.label} ${option.hint ?? ''}`.toLowerCase().includes(query)) : options;
  });

  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');
  private readonly toggleButton = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private onChange: (value: T | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  // ------------------------------------------------------------ forms

  writeValue(value: T | null): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: T | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  // ------------------------------------------------------------ interaction

  protected toggle(): void {
    if (this.open()) {
      this.close();
    } else {
      this.show();
    }
  }

  protected choose(option: DropdownOption<T>): void {
    if (option.disabled) {
      return;
    }
    this.value.set(option.value);
    this.onChange(option.value);
    this.close();
    this.toggleButton().nativeElement.focus();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const options = this.visibleOptions();
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.open()) {
          this.show();
          return;
        }
        this.moveActive(event.key === 'ArrowDown' ? 1 : -1);
        break;
      }
      case 'Home':
      case 'End':
        if (this.open()) {
          event.preventDefault();
          this.activeIndex.set(event.key === 'Home' ? 0 : options.length - 1);
          this.scrollActiveIntoView();
        }
        break;
      case 'Enter':
        if (this.open()) {
          event.preventDefault();
          const option = options[this.activeIndex()];
          if (option) {
            this.choose(option);
          }
        }
        break;
      case 'Escape':
        if (this.open()) {
          // Close only the menu, not a dialog that contains it.
          event.preventDefault();
          event.stopPropagation();
          this.close();
          this.toggleButton().nativeElement.focus();
        }
        break;
      case 'Tab':
        this.close();
        break;
    }
  }

  protected onQuery(value: string): void {
    this.query.set(value);
    this.activeIndex.set(this.visibleOptions().length ? 0 : -1);
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  private show(): void {
    if (this.disabled()) {
      return;
    }
    this.query.set('');
    this.open.set(true);
    this.activeIndex.set(Math.max(0, this.visibleOptions().findIndex((option) => option.value === this.value())));
    // Wait for the menu to render before scrolling to (or focusing) it.
    requestAnimationFrame(() => {
      this.scrollActiveIntoView();
      this.menu()?.nativeElement.querySelector<HTMLInputElement>('input')?.focus();
    });
  }

  private close(): void {
    if (this.open()) {
      this.open.set(false);
      this.onTouched();
    }
  }

  private moveActive(step: number): void {
    const options = this.visibleOptions();
    if (!options.length) {
      return;
    }
    let index = this.activeIndex();
    // Skip disabled options; give up after one full turn.
    for (let tries = 0; tries < options.length; tries++) {
      index = (index + step + options.length) % options.length;
      if (!options[index].disabled) {
        break;
      }
    }
    this.activeIndex.set(index);
    this.scrollActiveIntoView();
  }

  private scrollActiveIntoView(): void {
    this.menu()?.nativeElement.querySelector('.dropdown-item.focus')?.scrollIntoView({ block: 'nearest' });
  }
}
