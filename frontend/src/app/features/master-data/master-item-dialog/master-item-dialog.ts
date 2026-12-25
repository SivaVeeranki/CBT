import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';

import { MasterDataApiService } from '../../../core/api/master-data-api.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import { Engine, MasterDataKind, Part, PartFamily } from '../../../core/models/master-data.models';
import { ToastService } from '../../../core/ui/toast.service';
import { DropdownOption, DropdownSelect } from '../../../shared/components/dropdown-select/dropdown-select';
import { Modal } from '../../../shared/components/modal/modal';

type MasterItem = Engine | PartFamily | Part;

const TITLES: Record<MasterDataKind, { add: string; edit: string }> = {
  engines: { add: 'Add Engine Model', edit: 'Edit Engine Model' },
  'part-families': { add: 'Add Part Family', edit: 'Edit Part Family' },
  parts: { add: 'Add Part', edit: 'Edit Part' },
};

/** Adds or renames an engine model, part family or part. */
@Component({
  selector: 'cbt-master-item-dialog',
  imports: [ReactiveFormsModule, Modal, DropdownSelect, TranslatePipe],
  template: `
    <cbt-modal [title]="title() | t" size="sm" [busy]="saving()" (closeRequested)="closed.emit()">
      <form id="master-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        @if (parentLabel(); as label) {
          <div class="mb-3">
            <label class="form-label" for="master-parent">{{ label | t }}</label>
            <cbt-dropdown-select inputId="master-parent" formControlName="parentId" placeholder="—" [options]="parentOptions()" [searchable]="kind() === 'parts'" block />
          </div>
        }
        <div class="mb-1">
          <label class="form-label" for="master-name">{{ 'Name' | t }}</label>
          <input
            id="master-name"
            class="form-control"
            [class.is-invalid]="form.controls.name.touched && form.controls.name.invalid"
            formControlName="name"
            [maxlength]="maxLength()"
            autofocus
          />
          <div class="invalid-feedback">{{ 'Required' | t }}</div>
        </div>
      </form>
      <div cbtModalFooter>
        <button type="button" class="btn btn-outline-secondary" [disabled]="saving()" (click)="closed.emit()">{{ 'Cancel' | t }}</button>
        <button type="submit" form="master-form" class="btn btn-primary" [disabled]="saving()">
          {{ (saving() ? 'Saving…' : 'Save') | t }}
        </button>
      </div>
    </cbt-modal>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MasterItemDialog implements OnInit {
  private readonly api = inject(MasterDataApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(TranslationService);

  readonly kind = input.required<MasterDataKind>();
  /** Item to edit; null to add. */
  readonly item = input<MasterItem | null>(null);
  readonly engines = input<Engine[]>([]);
  readonly families = input<PartFamily[]>([]);

  readonly closed = output<void>();
  readonly saved = output<void>();

  protected readonly form = inject(FormBuilder).group({
    parentId: [null as number | null],
    name: ['', [Validators.required]],
  });
  protected readonly saving = signal(false);
  protected readonly title = computed(() => TITLES[this.kind()][this.item() ? 'edit' : 'add']);
  /** Column sizes of CBT_ENGINE / CBT_PART_FAMILY / CBT_PART. */
  /** Parent picker: an engine for a part family, a part family for a part. */
  protected readonly parentLabel = computed(() => ({ engines: null, 'part-families': 'Engine Model', parts: 'Part Family' })[this.kind()]);
  protected readonly parentOptions = computed<DropdownOption<number | null>[]>(() =>
    this.kind() === 'parts'
      ? this.families().map((family) => ({ value: family.id, label: family.name, hint: family.engineName }))
      : this.engines().map((engine) => ({ value: engine.id, label: engine.name })),
  );
  protected readonly maxLength = computed(() => ({ engines: 100, 'part-families': 150, parts: 200 })[this.kind()]);

  ngOnInit(): void {
    const item = this.item();
    this.form.controls.name.addValidators(Validators.maxLength(this.maxLength()));
    if (this.kind() !== 'engines') {
      this.form.controls.parentId.addValidators(Validators.required);
    }
    if (item) {
      const parentId = 'familyId' in item ? item.familyId : 'engineId' in item ? item.engineId : null;
      this.form.setValue({ parentId, name: item.name });
    }
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const name = this.form.value.name!.trim();
    const parentId = this.form.value.parentId!;
    const id = this.item()?.id;
    const requests: Record<MasterDataKind, () => Observable<unknown>> = {
      engines: () => (id ? this.api.updateEngine(id, name) : this.api.createEngine(name)),
      'part-families': () => (id ? this.api.updateFamily(id, parentId, name) : this.api.createFamily(parentId, name)),
      parts: () => (id ? this.api.updatePart(id, parentId, name) : this.api.createPart(parentId, name)),
    };

    this.saving.set(true);
    requests[this.kind()]().subscribe({
      next: () => {
        this.toast.success(this.i18n.t('Saved.'));
        this.saved.emit();
      },
      error: () => this.saving.set(false),
    });
  }
}
