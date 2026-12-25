import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, input, model, output } from '@angular/core';

import { AssetsApiService } from '../../../core/api/assets-api.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { Attachment, TrainingMode, TrainingStep } from '../../../core/models/training.models';
import { Icon } from '../../../shared/components/icon/icon';
import { StatusChip } from '../../../shared/components/status-chip/status-chip';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import { TrustedHtmlPipe } from '../../../shared/pipes/trusted-html.pipe';
import { groupProcedureSteps } from '../../../shared/utils/procedure-blocks';
import { InfoTab } from '../viewer.store';

/**
 * Information below the 3D view: part description and location (Part
 * Identification) or the procedure document (Assembly / Disassembly), and
 * the step's attachments.
 */
@Component({
  selector: 'cbt-step-info-panel',
  imports: [Icon, StatusChip, TranslatePipe, FileSizePipe, TrustedHtmlPipe],
  templateUrl: './step-info-panel.html',
  styleUrl: './step-info-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepInfoPanel {
  private readonly assets = inject(AssetsApiService);
  private readonly document = inject(DOCUMENT);

  readonly step = input.required<TrainingStep | null>();
  readonly mode = input.required<TrainingMode>();
  readonly tab = model<InfoTab>('info');
  readonly canEdit = input(false);
  readonly canComplete = input(false);
  readonly completed = input(false);
  readonly completing = input(false);

  readonly editRequested = output<void>();
  readonly completeRequested = output<void>();

  /** The procedure regrouped into one block per "Step n" heading. */
  protected readonly procedure = computed(() => {
    const html = this.step()?.procedureHtml;
    return html ? groupProcedureSteps(html, this.document) : null;
  });

  protected open(attachment: Attachment, download: boolean): void {
    this.assets.open(attachment.assetId, attachment.fileName, download).subscribe();
  }
}
