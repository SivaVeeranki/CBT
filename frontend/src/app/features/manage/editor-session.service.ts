import { Injectable, signal } from '@angular/core';

import { TrainingMode, TrainingStep } from '../../core/models/training.models';

/** Unsaved step content carried from the step editor to the preview and back. */
export interface StepDraft {
  trainingId: number;
  mode: TrainingMode;
  /** Id of the step being edited, or null for a new step. */
  stepId: number | null;
  /** The editor's current values in the same shape the viewer displays. */
  step: TrainingStep;
}

/**
 * Lets "Preview" in the step editor show unsaved changes in the training
 * viewer, and "Back To Editing" reopen the editor with the same values.
 * Nothing here is persisted; closing the editor clears the draft.
 */
@Injectable({ providedIn: 'root' })
export class EditorSessionService {
  readonly draft = signal<StepDraft | null>(null);

  keep(draft: StepDraft): void {
    this.draft.set(draft);
  }

  /** The draft for a training and mode, if one is pending. */
  draftFor(trainingId: number, mode: TrainingMode): StepDraft | null {
    const draft = this.draft();
    return draft && draft.trainingId === trainingId && draft.mode === mode ? draft : null;
  }

  clear(): void {
    this.draft.set(null);
  }
}
