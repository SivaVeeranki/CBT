import { ChangeDetectionStrategy, Component, OnInit, WritableSignal, computed, inject, input, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';

import { MasterDataApiService } from '../../../core/api/master-data-api.service';
import { TrainingsApiService } from '../../../core/api/trainings-api.service';
import { UploadProgress } from '../../../core/api/upload';
import { AuthService } from '../../../core/auth/auth.service';
import { AppConfigService } from '../../../core/config/app-config.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import { TrainingDetail } from '../../../core/models/training.models';
import { ToastService } from '../../../core/ui/toast.service';
import { DropdownOption, DropdownSelect } from '../../../shared/components/dropdown-select/dropdown-select';
import { FileDrop } from '../../../shared/components/file-drop/file-drop';
import { Modal } from '../../../shared/components/modal/modal';
import { SecureImage } from '../../../shared/components/secure-image/secure-image';

/**
 * Creates a training (admin) or edits its title, description and engine.
 * When editing, admins can also replace the GLB model and the card image;
 * those upload immediately and are reported through `assetsChanged`.
 */
@Component({
  selector: 'cbt-training-dialog',
  imports: [ReactiveFormsModule, Modal, DropdownSelect, FileDrop, SecureImage, TranslatePipe],
  templateUrl: './training-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrainingDialog implements OnInit {
  private readonly trainingsApi = inject(TrainingsApiService);
  private readonly masterData = inject(MasterDataApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(TranslationService);
  protected readonly auth = inject(AuthService);
  protected readonly limits = inject(AppConfigService).value.maxUploadSizeMb;

  /** The training to edit; omit to create a new one. */
  readonly training = input<TrainingDetail | null>(null);

  readonly closed = output<void>();
  readonly created = output<TrainingDetail>();
  readonly saved = output<number>();
  readonly assetsChanged = output<void>();

  protected readonly engines = rxResource({ stream: () => this.masterData.engines() });
  /** Enabled engines, plus the training's current engine even if it was disabled later. */
  protected readonly engineOptions = computed<DropdownOption<number | null>[]>(() =>
    (this.engines.value() ?? [])
      .filter((engine) => engine.isEnabled || engine.id === this.training()?.engineId)
      .map((engine) => ({ value: engine.id, label: engine.name })),
  );

  protected readonly form = inject(FormBuilder).group({
    engineId: [null as number | null, Validators.required],
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', Validators.maxLength(2000)],
  });
  protected readonly saving = signal(false);
  protected readonly modelProgress = signal<number | null>(null);
  protected readonly imageProgress = signal<number | null>(null);
  protected readonly modelFileName = signal<string | null>(null);
  protected readonly thumbnailId = signal<number | null>(null);

  protected readonly isEdit = computed(() => this.training() !== null);

  ngOnInit(): void {
    const training = this.training();
    if (training) {
      this.form.setValue({ engineId: training.engineId, title: training.title, description: training.description ?? '' });
      this.modelFileName.set(training.modelAsset?.fileName ?? null);
      this.thumbnailId.set(training.thumbnailAssetId);
    }
    // Only administrators move a training to another engine.
    if (!this.auth.isAdmin()) {
      this.form.controls.engineId.disable();
    }
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request = { engineId: value.engineId!, title: value.title!.trim(), description: value.description?.trim() || null };
    const training = this.training();
    this.saving.set(true);

    if (training) {
      this.trainingsApi.update(training.id, request).subscribe({
        next: (result) => {
          this.toast.success(`${this.i18n.t('Saved. Version')} ${result.version}`);
          this.saved.emit(result.version);
        },
        error: () => this.saving.set(false),
      });
    } else {
      this.trainingsApi.create(request).subscribe({
        next: (created) => {
          this.toast.success(this.i18n.t('Training created.'));
          this.created.emit(created);
        },
        error: () => this.saving.set(false),
      });
    }
  }

  protected uploadModel(files: File[]): void {
    const training = this.training();
    if (training) {
      this.track(this.trainingsApi.uploadModel(training.id, files[0]), this.modelProgress, () => {
        this.modelFileName.set(files[0].name);
        this.toast.success(this.i18n.t('3D model uploaded.'));
      });
    }
  }

  protected uploadImage(files: File[]): void {
    const training = this.training();
    if (training) {
      this.track(this.trainingsApi.uploadThumbnail(training.id, files[0]), this.imageProgress, (asset) => {
        this.thumbnailId.set(asset.id);
        this.toast.success(this.i18n.t('Saved.'));
      });
    }
  }

  /** Follows an upload, updating its progress signal and notifying the parent at the end. */
  private track<T>(upload: Observable<UploadProgress<T>>, progress: WritableSignal<number | null>, done: (result: T) => void): void {
    progress.set(0);
    upload.subscribe({
      next: (event) => {
        progress.set(event.percent);
        if (event.result !== undefined) {
          progress.set(null);
          done(event.result);
          this.assetsChanged.emit();
        }
      },
      error: () => progress.set(null),
    });
  }
}
