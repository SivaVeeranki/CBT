import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  booleanAttribute,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { MODE_LABELS, TRAINING_MODES, TrainingMode, pad2 } from '../../core/models/training.models';
import { LayoutService } from '../../core/ui/layout.service';
import { AppTitle } from '../../shared/components/app-title/app-title';
import { Icon } from '../../shared/components/icon/icon';
import { IconName } from '../../shared/components/icon/icons';
import { StatusChip } from '../../shared/components/status-chip/status-chip';
import { EditorSessionService } from '../manage/editor-session.service';
import { ModelStage } from './model-stage/model-stage';
import { PartsList } from './parts-list/parts-list';
import { StepInfoPanel } from './step-info-panel/step-info-panel';
import { ViewerStore } from './viewer.store';

const MODE_ICONS: Record<TrainingMode, IconName> = {
  PartIdentification: 'info-circle',
  Assembly: 'assembly',
  Disassembly: 'disassembly',
};

/**
 * Training viewer: parts list, mode tabs, 3D stage and step information.
 *
 * Routes: /trainings/:id (learning) and /trainings/:id/preview (managers and
 * admins). Query parameters `mode` and `step` keep the position, so a link
 * or a refresh opens the same step.
 */
@Component({
  selector: 'cbt-viewer',
  imports: [AppTitle, Icon, StatusChip, TranslatePipe, PartsList, ModelStage, StepInfoPanel],
  templateUrl: './viewer.html',
  styleUrl: './viewer.scss',
  providers: [ViewerStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class Viewer {
  protected readonly store = inject(ViewerStore);
  protected readonly auth = inject(AuthService);
  protected readonly layout = inject(LayoutService);
  private readonly router = inject(Router);
  private readonly editorSession = inject(EditorSessionService);

  // Route parameters (bound through withComponentInputBinding).
  readonly id = input.required({ transform: numberAttribute });
  readonly mode = input<string>();
  readonly step = input(1, { transform: (value: unknown) => numberAttribute(value, 1) });
  readonly preview = input(false, { transform: booleanAttribute });
  readonly fromEditor = input(false, { transform: booleanAttribute });

  protected readonly modes = TRAINING_MODES;
  protected readonly modeLabels = MODE_LABELS;
  protected readonly modeIcons = MODE_ICONS;
  protected readonly pad2 = pad2;

  protected readonly stage = viewChild(ModelStage);

  protected readonly backLabel = computed(() =>
    this.store.preview() ? (this.fromEditor() ? 'Back To Editing' : 'Exit Preview') : 'Back To Trainings',
  );

  constructor() {
    // (Re)load when the training or the preview flag changes. Mode and step are
    // only read here as the starting position; afterwards the store owns them.
    effect(() => {
      const id = this.id();
      const preview = this.preview();
      untracked(() => {
        const mode = this.parseMode(this.mode());
        this.store.preview.set(preview);
        this.store.draft.set(preview && this.fromEditor() ? this.editorSession.draftFor(id, mode) : null);
        this.store.mode.set(mode);
        void this.store.load(id).then(() => this.store.select(this.step() - 1));
      });
    });

    // Mirror the position in the URL without adding history entries.
    effect(() => {
      const mode = this.store.mode();
      const step = this.store.index() + 1;
      if (!this.store.loading()) {
        void this.router.navigate([], { queryParams: { mode, step }, queryParamsHandling: 'merge', replaceUrl: true });
      }
    });

    inject(DestroyRef).onDestroy(() => this.layout.immersive.set(false));
  }

  protected back(): void {
    const training = this.store.training();
    if (!this.store.preview() || !training) {
      void this.router.navigate(['/']);
      return;
    }
    const draft = this.store.draft();
    const queryParams = this.fromEditor() && draft
      ? { mode: draft.mode, edit: draft.stepId ?? 'new' }
      : { mode: this.store.mode() };
    void this.router.navigate(['/trainings', training.id, 'manage'], { queryParams });
  }

  protected editContent(): void {
    const training = this.store.training();
    const step = this.store.step();
    if (training && step && step.id > 0) {
      this.editorSession.clear();
      void this.router.navigate(['/trainings', training.id, 'manage'], {
        queryParams: { mode: this.store.mode(), edit: step.id },
      });
    }
  }

  protected toggleImmersive(): void {
    this.layout.immersive.update((value) => !value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"], cbt-modal')) {
      return;
    }
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault();
        this.store.next();
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault();
        this.store.previous();
        break;
      case 'Escape':
        if (this.layout.immersive()) {
          this.layout.immersive.set(false);
        }
        break;
    }
  }

  private parseMode(value: string | undefined): TrainingMode {
    return TRAINING_MODES.find((mode) => mode === value) ?? 'PartIdentification';
  }
}
