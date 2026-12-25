import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, output, signal, viewChild } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TrainingMode, TrainingStep, pad2 } from '../../../core/models/training.models';
import { Icon } from '../../../shared/components/icon/icon';

/** Left-hand list of the parts / steps of the current mode, with a search filter. */
@Component({
  selector: 'cbt-parts-list',
  imports: [Icon, TranslatePipe],
  templateUrl: './parts-list.html',
  styleUrl: './parts-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartsList {
  readonly steps = input.required<TrainingStep[]>();
  readonly selectedIndex = input.required<number>();
  readonly mode = input.required<TrainingMode>();

  readonly selected = output<number>();

  protected readonly pad2 = pad2;
  protected readonly searchOpen = signal(false);
  protected readonly query = signal('');

  /** Steps that match the search, keeping their position in the full list. */
  protected readonly visible = computed(() => {
    const words = this.query().toLowerCase().split(/\s+/).filter(Boolean);
    return this.steps()
      .map((step, index) => ({ step, index }))
      .filter(({ step }) => words.every((word) => step.partName.toLowerCase().includes(word)));
  });

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');

  constructor() {
    // Keep the selected step in view when it changes through the dock or the keyboard.
    effect(() => {
      const index = this.selectedIndex();
      queueMicrotask(() =>
        this.list()
          .nativeElement.querySelector<HTMLElement>(`[data-index="${index}"]`)
          ?.scrollIntoView({ block: 'nearest' }),
      );
    });
  }

  protected toggleSearch(): void {
    const open = !this.searchOpen();
    this.searchOpen.set(open);
    if (open) {
      queueMicrotask(() => this.searchInput()?.nativeElement.focus());
    } else {
      this.query.set('');
    }
  }
}
