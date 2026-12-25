/**
 * Training contracts. These mirror the DTOs of the ASP.NET Core API
 * (Ihi.Cbt.Application.Trainings / Steps / Assets). Enums travel as their
 * PascalCase names because the API uses JsonStringEnumConverter.
 */

export type TrainingMode = 'PartIdentification' | 'Assembly' | 'Disassembly';

/** Display order of the three modes everywhere in the UI. */
export const TRAINING_MODES: readonly TrainingMode[] = ['PartIdentification', 'Assembly', 'Disassembly'];

/** English label of a mode; also the translation key. */
export const MODE_LABELS: Record<TrainingMode, string> = {
  PartIdentification: 'Part Identification',
  Assembly: 'Assembly',
  Disassembly: 'Disassembly',
};

export type AssetKind = 'Model' | 'Document' | 'Image';

export interface Asset {
  id: number;
  kind: AssetKind;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface StepCounts {
  partIdentification: number;
  assembly: number;
  disassembly: number;
}

export interface TrainingSummary {
  id: number;
  engineId: number;
  engineName: string;
  title: string;
  description: string | null;
  version: number;
  isEnabled: boolean;
  isPublished: boolean;
  thumbnailAssetId: number | null;
  modelAssetId: number | null;
  stepCounts: StepCounts;
}

export interface Attachment {
  id: number;
  assetId: number;
  title: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface TrainingStep {
  id: number;
  mode: TrainingMode;
  sequenceNo: number;
  partId: number | null;
  partName: string;
  description: string | null;
  partLocation: string | null;
  procedureHtml: string | null;
  annotation: string | null;
  modelNodeName: string | null;
  modelAsset: Asset | null;
  isEnabled: boolean;
  attachments: Attachment[];
}

export interface TrainingDetail {
  id: number;
  engineId: number;
  engineName: string;
  title: string;
  description: string | null;
  version: number;
  isEnabled: boolean;
  isPublished: boolean;
  thumbnailAssetId: number | null;
  modelAsset: Asset | null;
  steps: TrainingStep[];
}

export interface SaveTrainingRequest {
  engineId: number;
  title: string;
  description: string | null;
}

export interface AttachmentInput {
  attachmentId: number | null;
  assetId: number;
  title: string;
}

export interface SaveStepRequest {
  partId: number | null;
  partName: string;
  description: string | null;
  partLocation: string | null;
  procedureHtml: string | null;
  annotation: string | null;
  modelNodeName: string | null;
  modelAssetId: number | null;
  attachments: AttachmentInput[];
}

export interface SaveStepResult {
  step: TrainingStep;
  version: number;
}

export interface VersionResult {
  version: number;
}

export interface Completion {
  mode: TrainingMode;
  trainingVersion: number;
  completedAt: string;
}

/** Steps of one mode in display order. */
export function stepsForMode(steps: readonly TrainingStep[], mode: TrainingMode, enabledOnly: boolean): TrainingStep[] {
  return steps
    .filter((s) => s.mode === mode && (!enabledOnly || s.isEnabled))
    .sort((a, b) => a.sequenceNo - b.sequenceNo);
}

/** Step count of a mode from a summary's counters. */
export function countForMode(counts: StepCounts, mode: TrainingMode): number {
  switch (mode) {
    case 'PartIdentification':
      return counts.partIdentification;
    case 'Assembly':
      return counts.assembly;
    case 'Disassembly':
      return counts.disassembly;
  }
}

/** Two-digit display number used in step lists ("01", "02", ...). */
export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}
