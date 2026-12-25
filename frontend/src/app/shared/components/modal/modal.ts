import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

import { NgTemplateOutlet } from '@angular/common';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';

let nextModalId = 1;

/**
 * Dialog shell used by every modal in the app, rendering Bootstrap markup
 * (Bootstrap's JavaScript is not used; Angular owns the open state).
 *
 * - variant "dialog": Bootstrap modal, centred (forms, confirmations)
 * - variant "drawer": Bootstrap offcanvas from the right (content editor)
 *
 * Projected content: the body by default, the footer with `cbtModalFooter`.
 * The parent owns the open state: it shows the modal with @if, and
 * `closeRequested` fires on Escape, the close button or a backdrop click.
 */
@Component({
  selector: 'cbt-modal',
  imports: [NgTemplateOutlet, TranslatePipe],
  templateUrl: './modal.html',
  styleUrl: './modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape($event)',
  },
})
export class Modal {
  readonly title = input.required<string>();
  /** Small label shown above the title, e.g. the mode name. */
  readonly eyebrow = input<string>();
  readonly variant = input<'dialog' | 'drawer'>('dialog');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  /** Prevents closing while a save is in progress. */
  readonly busy = input(false);

  readonly closeRequested = output<void>();

  protected readonly titleId = `cbt-modal-title-${nextModalId++}`;
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly previouslyFocused = document.activeElement as HTMLElement | null;

  constructor() {
    // Move focus into the dialog once it is rendered, and give it back on close.
    afterNextRender(() => {
      const panel = this.panel().nativeElement;
      const first = panel.querySelector<HTMLElement>('[autofocus], input, select, textarea, [contenteditable]');
      (first ?? panel).focus({ preventScroll: true });
    });
    inject(DestroyRef).onDestroy(() => this.previouslyFocused?.focus());
  }

  protected requestClose(): void {
    if (!this.busy()) {
      this.closeRequested.emit();
    }
  }

  protected onEscape(event: Event): void {
    // Only the top-most modal reacts to Escape.
    const modals = document.querySelectorAll('cbt-modal');
    if (modals[modals.length - 1] === this.panel().nativeElement.closest('cbt-modal')) {
      event.preventDefault();
      this.requestClose();
    }
  }

  /** Keeps Tab / Shift+Tab inside the dialog. */
  protected trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = Array.from(
      this.panel().nativeElement.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null);
    if (focusable.length === 0) {
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
