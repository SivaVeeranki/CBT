import { ChangeDetectionStrategy, Component, computed, effect, inject, input, numberAttribute, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';

import { StepsApiService } from '../../core/api/steps-api.service';
import { TrainingsApiService } from '../../core/api/trainings-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationService } from '../../core/i18n/translation.service';
import { MODE_LABELS, TRAINING_MODES, TrainingMode, TrainingStep, pad2, stepsForMode } from '../../core/models/training.models';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { AppTitle } from '../../shared/components/app-title/app-title';
import { Icon } from '../../shared/components/icon/icon';
import { IconName } from '../../shared/components/icon/icons';
import { StatusChip } from '../../shared/components/status-chip/status-chip';
import { EditorSessionService } from './editor-session.service';
import { StepEditor, StepSaved } from './step-editor/step-editor';
import { TrainingDialog } from './training-dialog/training-dialog';

const MODE_ICONS: Record<TrainingMode, IconName> = {
  PartIdentification: 'info-circle',
  Assembly: 'assembly',
  Disassembly: 'disassembly',
};

/** An open step editor. `key` changes for every opening so the editor starts fresh. */
interface EditorState {
  key: number;
  step: TrainingStep | null;
  draft: TrainingStep | null;
}

/**
 * Training management for managers and administrators: the steps of each
 * mode, step editing, preview and (admins) availability and publishing.
 *
 * Route: /trainings/:id/manage?mode=Assembly&edit=12 (edit=new for a new step).
 */
@Component({
  selector: 'cbt-manage',
  imports: [RouterLink, AppTitle, Icon, StatusChip, TranslatePipe, StepEditor, TrainingDialog],
  templateUrl: './manage.html',
  styleUrl: './manage.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Manage {
  private readonly trainingsApi = inject(TrainingsApiService);
  private readonly stepsApi = inject(StepsApiService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(TranslationService);
  private readonly editorSession = inject(EditorSessionService);
  protected readonly auth = inject(AuthService);

  readonly id = input.required({ transform: numberAttribute });
  readonly mode = input<string>();
  readonly edit = input<string>();

  protected readonly modes = TRAINING_MODES;
  protected readonly modeLabels = MODE_LABELS;
  protected readonly modeIcons = MODE_ICONS;
  protected readonly pad2 = pad2;

  protected readonly training = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.trainingsApi.get(params),
  });
  protected readonly selectedMode = signal<TrainingMode>('PartIdentification');
  protected readonly filter = signal('');
  protected readonly editor = signal<EditorState | null>(null);
  protected readonly editingDetails = signal(false);
  protected readonly busy = signal(false);
  private editorKey = 0;
  private editRequestHandled = false;

  /** Rendered with @for so a new key recreates the editor component. */
  protected readonly editors = computed(() => {
    const editor = this.editor();
    return editor ? [editor] : [];
  });

  protected readonly steps = computed(() => {
    const training = this.training.value();
    return training ? stepsForMode(training.steps, this.selectedMode(), false) : [];
  });

  protected readonly visibleSteps = computed(() => {
    const words = this.filter().toLowerCase().split(/\s+/).filter(Boolean);
    return this.steps().filter((step) => words.every((word) => step.partName.toLowerCase().includes(word)));
  });

  /** Publishing needs at least one enabled step in both procedures (checked again by the API). */
  protected readonly canPublish = computed(() => {
    const steps = this.training.value()?.steps ?? [];
    const has = (mode: TrainingMode) => steps.some((step) => step.mode === mode && step.isEnabled);
    return has('Assembly') && has('Disassembly');
  });

  constructor() {
    // Starting mode from the URL (read once).
    effect(() => {
      const mode = TRAINING_MODES.find((m) => m === this.mode());
      if (mode) {
        untracked(() => this.selectedMode.set(mode));
      }
    });

    // Reopen the editor requested in the URL (e.g. "Back To Editing" from the preview).
    effect(() => {
      const training = this.training.value();
      const edit = this.edit();
      if (!training || !edit || this.editRequestHandled) {
        return;
      }
      this.editRequestHandled = true;
      untracked(() => {
        const mode = this.selectedMode();
        const draft = this.editorSession.draftFor(training.id, mode);
        const step = edit === 'new' ? null : (training.steps.find((s) => s.id === Number(edit)) ?? null);
        if (edit === 'new' ? this.auth.isAdmin() : step) {
          this.openEditor(step, draft && draft.stepId === (step?.id ?? null) ? draft.step : null);
        }
        this.syncUrl();
      });
    });
  }

  protected selectMode(mode: TrainingMode): void {
    this.selectedMode.set(mode);
    this.filter.set('');
    this.syncUrl();
  }

  protected stepCount(mode: TrainingMode): number {
    const steps = this.training.value()?.steps ?? [];
    return steps.filter((step) => step.mode === mode && (this.auth.isAdmin() || step.isEnabled)).length;
  }

  // ------------------------------------------------------------ editor

  protected openEditor(step: TrainingStep | null, draft: TrainingStep | null = null): void {
    this.editor.set({ key: ++this.editorKey, step, draft });
  }

  protected closeEditor(): void {
    this.editor.set(null);
    this.editorSession.clear();
  }

  protected onSaved(result: StepSaved): void {
    this.editorSession.clear();
    this.training.reload();
    if (result.addNext) {
      this.openEditor(null);
    } else {
      this.editor.set(null);
    }
  }

  protected previewDraft(step: TrainingStep): void {
    const training = this.training.value();
    if (!training) {
      return;
    }
    const editing = this.editor()?.step ?? null;
    this.editorSession.keep({ trainingId: training.id, mode: this.selectedMode(), stepId: editing?.id ?? null, step });
    const sequence = this.steps().filter((s) => s.isEnabled).findIndex((s) => s.id === editing?.id);
    void this.router.navigate(['/trainings', training.id, 'preview'], {
      queryParams: { mode: this.selectedMode(), step: sequence >= 0 ? sequence + 1 : this.steps().length + 1, fromEditor: true },
    });
  }

  // ------------------------------------------------------------ header actions

  protected openPreview(): void {
    this.editorSession.clear();
    void this.router.navigate(['/trainings', this.id(), 'preview'], { queryParams: { mode: this.selectedMode(), step: 1 } });
  }

  protected detailsSaved(): void {
    this.editingDetails.set(false);
    this.training.reload();
  }

  protected async toggleTraining(): Promise<void> {
    const training = this.training.value();
    if (!training) {
      return;
    }
    const enable = !training.isEnabled;
    if (!enable && !(await this.confirm.ask({ title: 'Disable Training', message: 'Engineers will no longer see this training until it is enabled again.', confirmLabel: 'Disable', danger: true }))) {
      return;
    }
    await this.run(this.trainingsApi.setAvailability(training.id, enable), enable ? 'Training enabled.' : 'Training disabled.');
  }

  protected async publish(): Promise<void> {
    const training = this.training.value();
    if (!training || !(await this.confirm.ask({ title: 'Publish Training', message: 'Publish this training so engineers can use it? Engineers will see the new version immediately.', confirmLabel: 'Publish' }))) {
      return;
    }
    this.busy.set(true);
    try {
      const result = await firstValueFrom(this.trainingsApi.publish(training.id));
      this.toast.success(`${this.i18n.t('Published. Version')} ${result.version}`);
      this.training.reload();
    } catch {
      // Shown by the error interceptor (e.g. steps missing in a procedure).
    } finally {
      this.busy.set(false);
    }
  }

  protected async toggleStep(step: TrainingStep): Promise<void> {
    const enable = !step.isEnabled;
    if (!enable && !(await this.confirm.ask({ title: 'Disable Step', message: 'This step will be hidden from engineers.', confirmLabel: 'Disable', danger: true }))) {
      return;
    }
    await this.run(this.stepsApi.setAvailability(step.id, enable), enable ? 'Step enabled.' : 'Step disabled.');
  }

  /** Runs a command, then reloads the training and confirms with a toast. */
  private async run(command: Observable<unknown>, successMessage: string): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(command, { defaultValue: undefined });
      this.toast.success(this.i18n.t(successMessage));
      this.training.reload();
    } catch {
      // Shown by the error interceptor.
    } finally {
      this.busy.set(false);
    }
  }

  private syncUrl(): void {
    void this.router.navigate([], { queryParams: { mode: this.selectedMode(), edit: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
