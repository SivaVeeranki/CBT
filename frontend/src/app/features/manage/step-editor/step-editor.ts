import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { MasterDataApiService } from '../../../core/api/master-data-api.service';
import { StepsApiService } from '../../../core/api/steps-api.service';
import { TrainingsApiService } from '../../../core/api/trainings-api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { AppConfigService } from '../../../core/config/app-config.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import {
  Asset,
  MODE_LABELS,
  SaveStepRequest,
  SaveStepResult,
  TrainingDetail,
  TrainingMode,
  TrainingStep,
} from '../../../core/models/training.models';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { DropdownOption, DropdownSelect } from '../../../shared/components/dropdown-select/dropdown-select';
import { FileDrop } from '../../../shared/components/file-drop/file-drop';
import { Icon } from '../../../shared/components/icon/icon';
import { Modal } from '../../../shared/components/modal/modal';
import { RichTextEditor } from '../../../shared/components/rich-text-editor/rich-text-editor';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import { findFileProblem } from '../../../shared/utils/file-validation';

/** Limits shared with the API (SaveStepRequest / StepService). */
const DESCRIPTION_MAX_LENGTH = 900;
const DESCRIPTION_MAX_LINES = 10;
/** Documents may also be scanned pages or drawings (the API's Document allow-list). */
const DOCUMENT_TYPES = '.pdf,.doc,.docx,.png,.jpg,.jpeg,.gif,.webp';

/** One attachment row in the editor. */
type AttachmentForm = FormGroup<{
  attachmentId: FormControl<number | null>;
  assetId: FormControl<number>;
  title: FormControl<string>;
  fileName: FormControl<string>;
  sizeBytes: FormControl<number>;
}>;

/** Result of a save, with the user's choice to continue with a new step. */
export interface StepSaved extends SaveStepResult {
  addNext: boolean;
}

function maxLines(limit: number) {
  return (control: AbstractControl<string | null>): ValidationErrors | null =>
    (control.value ?? '').split(/\r?\n/).length > limit ? { maxLines: limit } : null;
}

/**
 * The content of a step as the editor saves it, normalised so that a draft
 * from the preview and the saved step compare equal when nothing changed.
 * `null` is an empty new step.
 */
function contentKey(step: TrainingStep | null): string {
  const text = (value: string | null | undefined) => value?.trim() ?? '';
  const partName = text(step?.partName);
  return JSON.stringify({
    partId: step?.partId ?? null,
    // The preview shows an empty name as a dash; it is not a real name.
    partName: partName === '—' ? '' : partName,
    description: text(step?.description),
    partLocation: text(step?.partLocation),
    procedureHtml: text(step?.procedureHtml),
    annotation: text(step?.annotation),
    modelNodeName: text(step?.modelNodeName),
    modelAssetId: step?.modelAsset?.id ?? null,
    // Unsaved attachments have ids <= 0 in the draft; saved ones are positive.
    attachments: (step?.attachments ?? []).map((a) => [a.id > 0 ? a.id : null, a.assetId, text(a.title)]),
  });
}

/**
 * "Edit Content" side drawer for one step, laid out as in the prototype:
 * mode badge, part name, then either the part description and location
 * (Part Identification) or one step-by-step procedure document (Assembly /
 * Disassembly), then the attachments with editable document titles.
 *
 * Managers edit the content. Administrators also choose the part, annotation,
 * 3D node and an optional step model, and can add steps. Files upload as soon
 * as they are chosen or dropped and are linked to the step when it is saved.
 */
@Component({
  selector: 'cbt-step-editor',
  imports: [ReactiveFormsModule, Modal, DropdownSelect, FileDrop, Icon, RichTextEditor, TranslatePipe, FileSizePipe],
  templateUrl: './step-editor.html',
  styleUrl: './step-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepEditor implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly trainingsApi = inject(TrainingsApiService);
  private readonly stepsApi = inject(StepsApiService);
  private readonly masterData = inject(MasterDataApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);
  protected readonly limits = inject(AppConfigService).value.maxUploadSizeMb;

  readonly training = input.required<TrainingDetail>();
  readonly mode = input.required<TrainingMode>();
  /** Step to edit; null adds a new step at the end of the mode. */
  readonly step = input<TrainingStep | null>(null);
  /** Unsaved values to restore (coming back from the preview). */
  readonly draft = input<TrainingStep | null>(null);

  readonly closed = output<void>();
  readonly saved = output<StepSaved>();
  readonly previewRequested = output<TrainingStep>();

  protected readonly documentTypes = DOCUMENT_TYPES;
  protected readonly descriptionMax = DESCRIPTION_MAX_LENGTH;
  protected readonly modeLabel = computed(() => MODE_LABELS[this.mode()]);
  protected readonly isNew = computed(() => this.step() === null);
  protected readonly isPartMode = computed(() => this.mode() === 'PartIdentification');

  protected readonly parts = rxResource({
    params: () => (this.auth.isAdmin() ? this.training().engineId : undefined),
    stream: ({ params }) => this.masterData.parts(params),
  });
  protected readonly partOptions = computed(() => (this.parts.value() ?? []).filter((part) => part.isEnabled));
  protected readonly partChoices = computed<DropdownOption<number | null>[]>(() =>
    this.partOptions().map((part) => ({ value: part.id, label: part.name, hint: part.familyName })),
  );

  protected readonly form = this.fb.group({
    partId: [null as number | null],
    partName: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(DESCRIPTION_MAX_LENGTH), maxLines(DESCRIPTION_MAX_LINES)]],
    partLocation: ['', Validators.maxLength(2000)],
    procedureHtml: [''],
    annotation: ['', Validators.maxLength(500)],
    modelNodeName: ['', Validators.maxLength(200)],
    modelAsset: [null as Asset | null],
    attachments: this.fb.array<AttachmentForm>([]),
  });

  protected readonly saving = signal(false);
  protected readonly documentProgress = signal<number | null>(null);
  protected readonly documentError = signal<string | null>(null);
  /** A file is being dragged over the attachments section. */
  protected readonly dragging = signal(false);
  protected readonly modelProgress = signal<number | null>(null);

  private readonly documentInput = viewChild.required<ElementRef<HTMLInputElement>>('documentInput');

  protected get attachments(): FormArray<AttachmentForm> {
    return this.form.controls.attachments;
  }

  ngOnInit(): void {
    const source = this.draft() ?? this.step();
    if (source) {
      this.form.patchValue({
        partId: source.partId,
        partName: source.partName,
        description: source.description ?? '',
        partLocation: source.partLocation ?? '',
        procedureHtml: source.procedureHtml ?? '',
        annotation: source.annotation ?? '',
        modelNodeName: source.modelNodeName ?? '',
        modelAsset: source.modelAsset,
      });
      for (const attachment of source.attachments) {
        this.attachments.push(
          this.attachmentGroup(attachment.id > 0 ? attachment.id : null, attachment.assetId, attachment.title, attachment.fileName, attachment.sizeBytes),
        );
      }
    }
    // Choosing a part from the master data also sets the step's part name.
    this.form.controls.partId.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((partId) => {
      const part = this.partOptions().find((p) => p.id === partId);
      if (part) {
        this.form.controls.partName.setValue(part.name);
      }
    });
    // A draft from the preview is unsaved work only if its content differs from the saved step.
    const draft = this.draft();
    if (draft && contentKey(draft) !== contentKey(this.step())) {
      this.form.markAsDirty();
    }
    // Part, annotation and 3D settings are fixed by the administrator.
    if (!this.auth.isAdmin()) {
      for (const name of ['partId', 'partName', 'annotation', 'modelNodeName', 'modelAsset'] as const) {
        this.form.controls[name].disable();
      }
    }
  }


  protected async requestClose(): Promise<void> {
    if (
      !this.form.dirty ||
      (await this.confirm.ask({
        title: 'Discard Changes',
        message: 'You have unsaved changes. Close the editor and discard them?',
        confirmLabel: 'Discard',
        danger: true,
      }))
    ) {
      this.closed.emit();
    }
  }

  protected preview(): void {
    this.previewRequested.emit(this.toPreviewStep());
  }

  protected async save(addNext: boolean): Promise<void> {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const request = this.toRequest();
      const step = this.step();
      const result = await firstValueFrom(
        step
          ? this.stepsApi.update(step.id, request)
          : this.trainingsApi.createStep(this.training().id, this.mode(), request),
      );
      this.toast.success(`${this.i18n.t('Saved. Version')} ${result.version}`);
      this.form.markAsPristine();
      this.saved.emit({ ...result, addNext });
    } catch {
      // The error interceptor has shown the reason; keep the editor open.
    } finally {
      this.saving.set(false);
    }
  }

  // ------------------------------------------------------------ files

  protected browseDocuments(): void {
    this.documentInput().nativeElement.click();
  }

  protected onDocumentsChosen(input: HTMLInputElement): void {
    this.uploadDocuments(Array.from(input.files ?? []));
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (this.documentProgress() === null) {
      this.dragging.set(true);
    }
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    if (this.documentProgress() === null && event.dataTransfer) {
      this.uploadDocuments(Array.from(event.dataTransfer.files));
    }
  }

  private uploadDocuments(files: File[]): void {
    this.documentError.set(null);
    if (!files.length) {
      return;
    }
    const problem = findFileProblem(files, DOCUMENT_TYPES, this.limits.document);
    if (problem) {
      const message = this.i18n.t(problem);
      this.documentError.set(problem === 'File is too large. Maximum size is' ? `${message} ${this.limits.document} MB.` : message);
      return;
    }
    this.uploadSequentially(files, 0);
  }

  protected uploadStepModel(files: File[]): void {
    this.modelProgress.set(0);
    this.trainingsApi.uploadAsset(this.training().id, 'Model', files[0]).subscribe({
      next: (event) => {
        this.modelProgress.set(event.percent);
        if (event.result) {
          this.modelProgress.set(null);
          this.form.patchValue({ modelAsset: event.result });
          this.form.markAsDirty();
        }
      },
      error: () => this.modelProgress.set(null),
    });
  }

  protected removeStepModel(): void {
    this.form.patchValue({ modelAsset: null });
    this.form.markAsDirty();
  }

  protected removeAttachment(index: number): void {
    this.attachments.removeAt(index);
    this.form.markAsDirty();
  }

  private uploadSequentially(files: File[], index: number): void {
    const file = files[index];
    if (!file) {
      this.documentProgress.set(null);
      return;
    }
    this.documentProgress.set(0);
    this.trainingsApi.uploadAsset(this.training().id, 'Document', file).subscribe({
      next: (event) => {
        this.documentProgress.set(event.percent);
        if (event.result) {
          const asset = event.result;
          const title = asset.fileName.replace(/\.[^.]+$/, '');
          this.attachments.push(this.attachmentGroup(null, asset.id, title, asset.fileName, asset.sizeBytes));
          this.form.markAsDirty();
          this.uploadSequentially(files, index + 1);
        }
      },
      error: () => this.documentProgress.set(null),
    });
  }

  // ------------------------------------------------------------ mapping

  private attachmentGroup(attachmentId: number | null, assetId: number, title: string, fileName: string, sizeBytes: number): AttachmentForm {
    return this.fb.nonNullable.group({
      attachmentId: [attachmentId as number | null],
      assetId: [assetId],
      title: [title, [Validators.required, Validators.maxLength(200)]],
      fileName: [fileName],
      sizeBytes: [sizeBytes],
    });
  }

  private toRequest(): SaveStepRequest {
    const value = this.form.getRawValue();
    const text = (input: string | null | undefined) => input?.trim() || null;
    return {
      partId: value.partId,
      partName: value.partName!.trim(),
      description: this.isPartMode() ? text(value.description) : null,
      partLocation: this.isPartMode() ? text(value.partLocation) : null,
      procedureHtml: this.isPartMode() ? null : text(value.procedureHtml),
      annotation: text(value.annotation),
      modelNodeName: text(value.modelNodeName),
      modelAssetId: value.modelAsset?.id ?? null,
      attachments: value.attachments.map((a) => ({ attachmentId: a.attachmentId, assetId: a.assetId, title: a.title.trim() })),
    };
  }

  /** The form's values in the shape the viewer displays, for the preview. */
  private toPreviewStep(): TrainingStep {
    const request = this.toRequest();
    const value = this.form.getRawValue();
    const step = this.step();
    return {
      id: step?.id ?? -1,
      mode: this.mode(),
      sequenceNo: step?.sequenceNo ?? Number.MAX_SAFE_INTEGER,
      isEnabled: true,
      partId: request.partId,
      partName: request.partName || '—',
      description: request.description,
      partLocation: request.partLocation,
      procedureHtml: request.procedureHtml,
      annotation: request.annotation,
      modelNodeName: request.modelNodeName,
      modelAsset: value.modelAsset,
      attachments: value.attachments.map((a, index) => ({
        id: a.attachmentId ?? -(index + 1),
        assetId: a.assetId,
        title: a.title,
        fileName: a.fileName,
        contentType: '',
        sizeBytes: a.sizeBytes,
      })),
    };
  }
}
