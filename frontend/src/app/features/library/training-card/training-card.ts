import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import {
  MODE_LABELS,
  TRAINING_MODES,
  TrainingMode,
  TrainingSummary,
  countForMode,
  pad2,
} from '../../../core/models/training.models';
import { Icon } from '../../../shared/components/icon/icon';
import { IconName } from '../../../shared/components/icon/icons';
import { SecureImage } from '../../../shared/components/secure-image/secure-image';

const MODE_ICONS: Record<TrainingMode, IconName> = {
  PartIdentification: 'info-circle',
  Assembly: 'assembly',
  Disassembly: 'disassembly',
};

/**
 * Training card for the library.
 *
 * Grid: photo, title, description, a primary Part Identification button and
 * the two procedure buttons beneath it. List: one compact row with a
 * thumbnail and small inline buttons. Engine, version and availability are
 * shown to administrators only; managers get just the Edit Content button.
 */
@Component({
  selector: 'cbt-training-card',
  imports: [NgTemplateOutlet, Icon, SecureImage, TranslatePipe],
  templateUrl: './training-card.html',
  styleUrl: './training-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrainingCard {
  readonly training = input.required<TrainingSummary>();
  readonly layout = input<'grid' | 'list'>('grid');
  /** Shows the edit button (managers and admins). */
  readonly canEdit = input(false);
  /** Label of the edit button: "Edit Content" for managers, "Edit Training" for administrators (wireframe). */
  readonly editLabel = input('Edit Content');
  /** Shows the engine, version and availability chips (administrators). */
  readonly showStatus = input(false);

  readonly openMode = output<TrainingMode>();
  readonly edit = output<void>();

  /** The procedures shown as the outlined buttons under the primary one. */
  protected readonly procedureModes: readonly TrainingMode[] = TRAINING_MODES.filter((mode) => mode !== 'PartIdentification');
  protected readonly allModes = TRAINING_MODES;
  protected readonly modeLabels = MODE_LABELS;
  protected readonly modeIcons = MODE_ICONS;
  protected readonly pad2 = pad2;

  protected stepCount(mode: TrainingMode): number {
    return countForMode(this.training().stepCounts, mode);
  }
}
