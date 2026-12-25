import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, forkJoin } from 'rxjs';

import { MasterDataApiService } from '../../core/api/master-data-api.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationService } from '../../core/i18n/translation.service';
import { Engine, MasterDataKind, Part, PartFamily } from '../../core/models/master-data.models';
import { ToastService } from '../../core/ui/toast.service';
import { AppTitle } from '../../shared/components/app-title/app-title';
import { Icon } from '../../shared/components/icon/icon';
import { IconName } from '../../shared/components/icon/icons';
import { StatusChip } from '../../shared/components/status-chip/status-chip';
import { MasterItemDialog } from './master-item-dialog/master-item-dialog';

interface Row {
  id: number;
  name: string;
  /** Parent shown under the name: the engine of a family, the family and engine of a part. */
  parent: string | null;
  isEnabled: boolean;
  source: Engine | PartFamily | Part;
}

interface Tab {
  kind: MasterDataKind;
  label: string;
  add: string;
  icon: IconName;
}

const TABS: readonly Tab[] = [
  { kind: 'engines', label: 'Engine Models', add: 'Add Engine Model', icon: 'engine' },
  { kind: 'part-families', label: 'Part Families', add: 'Add Part Family', icon: 'family' },
  { kind: 'parts', label: 'Parts', add: 'Add Part', icon: 'part' },
];

/** Administration of engine models, part families and parts (admins only). */
@Component({
  selector: 'cbt-master-data',
  imports: [AppTitle, Icon, StatusChip, TranslatePipe, MasterItemDialog],
  templateUrl: './master-data.html',
  styleUrl: './master-data.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MasterData {
  private readonly api = inject(MasterDataApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(TranslationService);

  protected readonly tabs = TABS;
  protected readonly data = rxResource({
    stream: () => forkJoin({ engines: this.api.engines(), families: this.api.families(), parts: this.api.parts() }),
  });

  protected readonly activeKind = signal<MasterDataKind>('engines');
  protected readonly filter = signal('');
  protected readonly dialog = signal<{ item: Engine | PartFamily | Part | null } | null>(null);
  protected readonly busy = signal(false);

  protected readonly activeTab = computed(() => TABS.find((tab) => tab.kind === this.activeKind())!);

  protected readonly rows = computed<Row[]>(() => {
    const data = this.data.value();
    if (!data) {
      return [];
    }
    switch (this.activeKind()) {
      case 'engines':
        return data.engines.map((e) => ({ id: e.id, name: e.name, parent: null, isEnabled: e.isEnabled, source: e }));
      case 'part-families':
        return data.families.map((f) => ({ id: f.id, name: f.name, parent: f.engineName, isEnabled: f.isEnabled, source: f }));
      case 'parts':
        return data.parts.map((p) => ({ id: p.id, name: p.name, parent: `${p.engineName} · ${p.familyName}`, isEnabled: p.isEnabled, source: p }));
    }
  });

  protected readonly visibleRows = computed(() => {
    const words = this.filter().toLowerCase().split(/\s+/).filter(Boolean);
    return this.rows().filter((row) => {
      const text = `${row.name} ${row.parent ?? ''}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  });

  protected count(kind: MasterDataKind): { total: number; enabled: number } {
    const data = this.data.value();
    const list: { isEnabled: boolean }[] = !data ? [] : kind === 'engines' ? data.engines : kind === 'part-families' ? data.families : data.parts;
    return { total: list.length, enabled: list.filter((item) => item.isEnabled).length };
  }

  protected selectTab(kind: MasterDataKind): void {
    this.activeKind.set(kind);
    this.filter.set('');
  }

  protected saved(): void {
    this.dialog.set(null);
    this.data.reload();
  }

  protected async toggle(row: Row): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.setAvailability(this.activeKind(), row.id, !row.isEnabled), { defaultValue: undefined });
      this.toast.success(this.i18n.t('Saved.'));
      this.data.reload();
    } catch {
      // Shown by the error interceptor.
    } finally {
      this.busy.set(false);
    }
  }
}
