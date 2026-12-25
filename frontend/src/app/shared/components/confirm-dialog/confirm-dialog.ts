import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { Modal } from '../modal/modal';

/** Renders the confirmation requested through ConfirmService. Placed once in the app root. */
@Component({
  selector: 'cbt-confirm-dialog',
  imports: [Modal, TranslatePipe],
  template: `
    @if (confirm.pending(); as request) {
      <cbt-modal [title]="request.title | t" size="sm" (closeRequested)="confirm.close(false)">
        <p class="m-0">{{ request.message | t }}</p>
        <div cbtModalFooter>
          <button type="button" class="btn btn-outline-secondary" (click)="confirm.close(false)">
            {{ request.cancelLabel ?? 'Cancel' | t }}
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-primary]="!request.danger"
            [class.btn-danger]="request.danger"
            autofocus
            (click)="confirm.close(true)"
          >
            {{ request.confirmLabel ?? 'Confirm' | t }}
          </button>
        </div>
      </cbt-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);
}
