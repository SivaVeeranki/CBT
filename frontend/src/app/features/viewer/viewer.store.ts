import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { TrainingsApiService } from '../../core/api/trainings-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { TranslationService } from '../../core/i18n/translation.service';
import {
  Completion,
  TrainingDetail,
  TrainingMode,
  TrainingStep,
  stepsForMode,
} from '../../core/models/training.models';
import { ToastService } from '../../core/ui/toast.service';
import { ScenePart, SceneState } from '../../three/viewer.types';
import { StepDraft } from '../manage/editor-session.service';

export type InfoTab = 'info' | 'attachments';

/** Name used to find a step's part in the 3D model. */
export function nodeNameOf(step: TrainingStep): string {
  return step.modelNodeName?.trim() || step.partName;
}

/**
 * State of one training viewer: the loaded training, the selected mode and
 * step, and the view toggles. Provided by the Viewer page, so every opened
 * training gets a fresh store.
 */
@Injectable()
export class ViewerStore {
  private readonly api = inject(TrainingsApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(TranslationService);

  readonly training = signal<TrainingDetail | null>(null);
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly mode = signal<TrainingMode>('PartIdentification');
  readonly index = signal(0);
  readonly exploded = signal(false);
  /** Cross-section view of the model. */
  readonly sectionView = signal(false);
  /** Finished module shown mounted onto the core engine. */
  readonly engineView = signal(false);
  /** Playback speed of "Assemble To Engine": 1 (default), 2 or 3. */
  readonly engineSpeed = signal(1);
  readonly infoHidden = signal(false);
  readonly infoTab = signal<InfoTab>('info');
  readonly completions = signal<Completion[]>([]);
  readonly completing = signal(false);
  /** Preview mode (managers / admins checking the learner view). */
  readonly preview = signal(false);
  /** Unsaved editor content shown in a preview started from the step editor. */
  readonly draft = signal<StepDraft | null>(null);

  /** Steps of the current mode as learners see them (enabled only), with any draft applied. */
  readonly steps = computed<TrainingStep[]>(() => {
    const training = this.training();
    if (!training) {
      return [];
    }
    const steps = stepsForMode(training.steps, this.mode(), true);
    const draft = this.draft();
    if (!draft || draft.mode !== this.mode()) {
      return steps;
    }
    if (draft.stepId === null) {
      return [...steps, draft.step];
    }
    const position = steps.findIndex((step) => step.id === draft.stepId);
    if (position < 0) {
      // Previewing a step that is currently disabled: show it where it belongs.
      return [...steps, draft.step].sort((a, b) => a.sequenceNo - b.sequenceNo);
    }
    return steps.map((step) => (step.id === draft.stepId ? draft.step : step));
  });

  readonly step = computed<TrainingStep | null>(() => this.steps()[this.index()] ?? null);
  readonly isFirst = computed(() => this.index() <= 0);
  readonly isLast = computed(() => this.index() >= this.steps().length - 1);

  /** Model for the current step: its own GLB, else the training's GLB, else null (placeholder). */
  readonly modelAssetId = computed(() => this.step()?.modelAsset?.id ?? this.training()?.modelAsset?.id ?? null);

  /** Assembly order of the training's parts, shared by all three modes. */
  readonly assemblyOrder = computed(
    () => {
      const training = this.training();
      return training ? stepsForMode(training.steps, 'Assembly', true).map(nodeNameOf) : [];
    },
    { equal: (a, b) => a.length === b.length && a.every((name, i) => name === b[i]) },
  );

  readonly sceneState = computed<SceneState>(() => ({
    mode: this.mode(),
    parts: this.steps().map<ScenePart>((step) => ({
      key: String(step.id),
      nodeName: nodeNameOf(step),
      partName: step.partName,
      annotation: step.annotation,
    })),
    selectedKey: this.step() ? String(this.step()!.id) : null,
    exploded: this.exploded() && this.mode() !== 'PartIdentification',
  }));

  readonly completedModes = computed(() => {
    const version = this.training()?.version;
    return new Set(this.completions().filter((c) => c.trainingVersion === version).map((c) => c.mode));
  });

  /** "Assemble To Engine" (and its speed dropdown) is offered on assembly steps after the first; each plays its own step's model. */
  readonly canAssembleToEngine = computed(
    () => this.mode() === 'Assembly' && this.step() !== null && this.index() > 0,
  );

  /** Engineers finish a mode from its last step (not while previewing). */
  readonly canComplete = computed(
    () => this.auth.isEngineer() && !this.preview() && this.steps().length > 0 && this.isLast(),
  );

  async load(trainingId: number): Promise<void> {
    this.loading.set(true);
    this.notFound.set(false);
    try {
      const training = await firstValueFrom(this.api.get(trainingId));
      this.training.set(training);
      if (this.auth.isEngineer()) {
        this.completions.set(await firstValueFrom(this.api.myCompletions(trainingId)));
      }
    } catch {
      this.notFound.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  /** Switches mode, staying on the same part when the new mode has it. */
  changeMode(mode: TrainingMode): void {
    if (mode === this.mode()) {
      return;
    }
    const partName = this.step()?.partName;
    this.engineView.set(false);
    this.mode.set(mode);
    const sameName = this.steps().findIndex((step) => step.partName === partName);
    this.index.set(Math.max(0, sameName));
  }

  select(index: number): void {
    const count = this.steps().length;
    if (count > 0) {
      const next = Math.min(Math.max(index, 0), count - 1);
      if (next !== this.index()) {
        this.engineView.set(false); // Moving to another step leaves the engine view.
      }
      this.index.set(next);
    }
  }

  toggleExploded(): void {
    this.engineView.set(false);
    this.exploded.update((value) => !value);
  }

  toggleSectionView(): void {
    this.sectionView.update((value) => !value);
  }

  /** Sets the playback speed of "Assemble To Engine" from the dropdown. */
  setEngineSpeed(value: number | string): void {
    this.engineSpeed.set(Number(value));
  }

  /** Mounts the finished module onto the engine, or returns to the module alone. */
  toggleEngineView(): void {
    if (!this.engineView() && !this.canAssembleToEngine()) {
      return;
    }
    if (!this.engineView()) {
      this.exploded.set(false);
    }
    this.engineView.update((value) => !value);
  }

  selectByKey(key: string): void {
    const index = this.steps().findIndex((step) => String(step.id) === key);
    if (index >= 0) {
      this.select(index);
    }
  }

  next(): void {
    this.select(this.index() + 1);
  }

  previous(): void {
    this.select(this.index() - 1);
  }

  async complete(): Promise<void> {
    const training = this.training();
    if (!training || this.completing()) {
      return;
    }
    this.completing.set(true);
    try {
      await firstValueFrom(this.api.complete(training.id, this.mode()));
      this.completions.update((list) => [
        ...list.filter((c) => c.mode !== this.mode()),
        { mode: this.mode(), trainingVersion: training.version, completedAt: new Date().toISOString() },
      ]);
      this.toast.success(this.i18n.t('Training marked as completed.'));
    } catch {
      // The error interceptor has already shown the reason.
    } finally {
      this.completing.set(false);
    }
  }
}
