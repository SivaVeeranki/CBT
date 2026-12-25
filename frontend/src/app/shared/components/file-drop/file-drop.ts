import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import { findFileProblem } from '../../utils/file-validation';
import { Icon } from '../icon/icon';

/**
 * Drag-and-drop / browse file picker with client-side size and type checks
 * (see findFileProblem). Used for single uploads such as a step's GLB model.
 */
@Component({
  selector: 'cbt-file-drop',
  imports: [Icon, TranslatePipe],
  templateUrl: './file-drop.html',
  styleUrl: './file-drop.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FileDrop {
  private readonly i18n = inject(TranslationService);

  /** Comma separated extensions, e.g. ".glb" or ".pdf,.docx". */
  readonly accept = input.required<string>();
  readonly maxSizeMb = input.required<number>();
  readonly hint = input<string>();
  readonly disabled = input(false);
  /** Upload progress 0–100 while the parent is uploading; null when idle. */
  readonly progress = input<number | null>(null);
  readonly multiple = input(false);

  readonly filesSelected = output<File[]>();

  protected readonly dragging = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = computed(() => this.progress() !== null);

  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  protected browse(): void {
    if (!this.disabled() && !this.busy()) {
      this.input().nativeElement.click();
    }
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.disabled() && !this.busy()) {
      this.dragging.set(true);
    }
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    if (!this.disabled() && !this.busy() && event.dataTransfer) {
      this.handleFiles(Array.from(event.dataTransfer.files));
    }
  }

  protected onInputChange(): void {
    const element = this.input().nativeElement;
    this.handleFiles(Array.from(element.files ?? []));
    element.value = '';
  }

  private handleFiles(files: File[]): void {
    this.error.set(null);
    const selected = this.multiple() ? files : files.slice(0, 1);
    if (selected.length === 0) {
      return;
    }
    const problem = findFileProblem(selected, this.accept(), this.maxSizeMb());
    if (problem) {
      this.error.set(
        problem === 'File is too large. Maximum size is' ? `${this.i18n.t(problem)} ${this.maxSizeMb()} MB.` : this.i18n.t(problem),
      );
      return;
    }
    this.filesSelected.emit(selected);
  }
}
