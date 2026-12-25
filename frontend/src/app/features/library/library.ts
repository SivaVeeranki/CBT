import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import { TrainingsApiService } from '../../core/api/trainings-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationService } from '../../core/i18n/translation.service';
import { TrainingDetail, TrainingMode, TrainingSummary } from '../../core/models/training.models';
import { AppTitle } from '../../shared/components/app-title/app-title';
import { DropdownOption, DropdownSelect } from '../../shared/components/dropdown-select/dropdown-select';
import { Icon } from '../../shared/components/icon/icon';
import { TrainingDialog } from '../manage/training-dialog/training-dialog';
import { TrainingCard } from './training-card/training-card';

type Layout = 'grid' | 'list';
const LAYOUT_KEY = 'ihi-cbt.library-layout';

/** Training library: every training the user may open, as cards or a list. */
@Component({
  selector: 'cbt-library',
  imports: [AppTitle, DropdownSelect, Icon, TranslatePipe, TrainingCard, TrainingDialog],
  templateUrl: './library.html',
  styleUrl: './library.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Library {
  private readonly api = inject(TrainingsApiService);
  private readonly router = inject(Router);
  private readonly i18n = inject(TranslationService);
  protected readonly auth = inject(AuthService);

  protected readonly trainings = rxResource({ stream: () => this.api.list() });

  /** Selected module (training title); empty shows all modules. */
  protected readonly moduleFilter = signal<string | null>('');
  protected readonly query = signal('');
  protected readonly layout = signal<Layout>(localStorage.getItem(LAYOUT_KEY) === 'list' ? 'list' : 'grid');
  protected readonly creating = signal(false);

  /** "All Modules" followed by each module (training title) once, sorted. */
  protected readonly moduleOptions = computed<DropdownOption<string>[]>(() => [
    { value: '', label: this.i18n.t('All Modules') },
    ...[...new Set((this.trainings.value() ?? []).map((t) => t.title))]
      .sort((a, b) => a.localeCompare(b))
      .map((title) => ({ value: title, label: title })),
  ]);

  /** Every search word must appear in the title or description (case-insensitive). */
  protected readonly visible = computed<TrainingSummary[]>(() => {
    const module = this.moduleFilter();
    const words = this.query().toLowerCase().split(/\s+/).filter(Boolean);
    return (this.trainings.value() ?? []).filter((training) => {
      const text = `${training.title} ${training.description ?? ''}`.toLowerCase();
      return (!module || training.title === module) && words.every((word) => text.includes(word));
    });
  });

  constructor() {
    effect(() => localStorage.setItem(LAYOUT_KEY, this.layout()));
  }

  protected open(training: TrainingSummary, mode: TrainingMode): void {
    void this.router.navigate(['/trainings', training.id], { queryParams: { mode, step: 1 } });
  }

  protected edit(training: TrainingSummary): void {
    void this.router.navigate(['/trainings', training.id, 'manage']);
  }

  protected created(training: TrainingDetail): void {
    this.creating.set(false);
    void this.router.navigate(['/trainings', training.id, 'manage']);
  }
}
