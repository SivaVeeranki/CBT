import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';

import { TrainingsApiService } from '../../core/api/trainings-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { TranslationService } from '../../core/i18n/translation.service';
import { TrainingDetail, TrainingMode, TrainingStep } from '../../core/models/training.models';
import { ToastService } from '../../core/ui/toast.service';
import { ViewerStore } from './viewer.store';

function step(id: number, mode: TrainingMode, sequenceNo: number, partName: string, isEnabled = true): TrainingStep {
  return {
    id,
    mode,
    sequenceNo,
    isEnabled,
    partId: null,
    partName,
    description: null,
    partLocation: null,
    procedureHtml: null,
    annotation: null,
    modelNodeName: null,
    modelAsset: null,
    attachments: [],
  };
}

const TRAINING: TrainingDetail = {
  id: 1,
  engineId: 1,
  engineName: '1100G',
  title: 'Fan Module',
  description: null,
  version: 3,
  isEnabled: true,
  isPublished: true,
  thumbnailAssetId: null,
  modelAsset: null,
  steps: [
    step(1, 'Assembly', 1, 'Fan Hub'),
    step(2, 'Assembly', 2, 'Fan Blade'),
    step(3, 'Assembly', 3, 'Inlet Cone', false),
    step(4, 'Disassembly', 1, 'Inlet Cone'),
    step(5, 'Disassembly', 2, 'Fan Blade'),
    step(6, 'Disassembly', 3, 'Fan Hub'),
  ],
};

describe('ViewerStore', () => {
  let store: ViewerStore;
  const role = signal<'Engineer' | 'Manager'>('Engineer');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ViewerStore,
        { provide: TrainingsApiService, useValue: { get: () => of(TRAINING), myCompletions: () => of([]), complete: () => of(undefined) } },
        { provide: AuthService, useValue: { isEngineer: () => role() === 'Engineer' } },
        { provide: ToastService, useValue: { success: () => undefined } },
        { provide: TranslationService, useValue: { t: (key: string) => key } },
      ],
    });
    store = TestBed.inject(ViewerStore);
    store.training.set(TRAINING);
    store.loading.set(false);
    store.mode.set('Assembly');
  });

  it('shows only enabled steps, in sequence order', () => {
    expect(store.steps().map((s) => s.partName)).toEqual(['Fan Hub', 'Fan Blade']);
  });

  it('keeps the selected part when the mode changes', () => {
    store.select(1); // Fan Blade
    store.changeMode('Disassembly');
    expect(store.step()?.partName).toBe('Fan Blade');
    expect(store.index()).toBe(1);
  });

  it('uses the enabled assembly steps as the 3D assembly order', () => {
    expect(store.assemblyOrder()).toEqual(['Fan Hub', 'Fan Blade']);
  });

  it('lets engineers complete a mode only on its last step', () => {
    store.select(0);
    expect(store.canComplete()).toBe(false);
    store.select(1);
    expect(store.canComplete()).toBe(true);
    store.preview.set(true);
    expect(store.canComplete()).toBe(false);
  });

  it('shows unsaved editor content in place of the saved step during preview', () => {
    const edited = { ...TRAINING.steps[1], description: 'Draft text' };
    store.draft.set({ trainingId: 1, mode: 'Assembly', stepId: 2, step: edited });
    expect(store.steps()[1].description).toBe('Draft text');
  });

  it('appends a new, unsaved step at the end during preview', () => {
    const added = step(-1, 'Assembly', Number.MAX_SAFE_INTEGER, 'Spacer For Fan Blade');
    store.draft.set({ trainingId: 1, mode: 'Assembly', stepId: null, step: added });
    expect(store.steps().map((s) => s.partName)).toEqual(['Fan Hub', 'Fan Blade', 'Spacer For Fan Blade']);
  });

  it('marks a mode completed only for the current training version', () => {
    store.completions.set([
      { mode: 'Assembly', trainingVersion: 3, completedAt: '' },
      { mode: 'Disassembly', trainingVersion: 2, completedAt: '' },
    ]);
    expect(store.completedModes().has('Assembly')).toBe(true);
    expect(store.completedModes().has('Disassembly')).toBe(false);
  });
});
