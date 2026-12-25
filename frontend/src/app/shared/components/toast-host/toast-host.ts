import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../core/ui/toast.service';
import { Icon } from '../icon/icon';

/** Shows toasts from ToastService as Bootstrap toasts. Placed once in the app root. */
@Component({
  selector: 'cbt-toast-host',
  imports: [Icon, TranslatePipe],
  template: `
    <div class="toast-container position-fixed bottom-0 start-50 translate-middle-x p-3" role="status" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast show border-0" [class.text-bg-navy]="toast.kind !== 'error'" [class.text-bg-danger]="toast.kind === 'error'">
          <div class="d-flex align-items-center">
            <div class="toast-body d-flex align-items-center gap-2 fw-semibold">
              <cbt-icon [class.text-lime]="toast.kind !== 'error'" [name]="toast.kind === 'error' ? 'warning' : 'check-circle'" [size]="18" />
              {{ toast.message }}
            </div>
            <button type="button" class="btn-close btn-close-white me-2 ms-auto" [attr.aria-label]="'Close' | t" (click)="toasts.dismiss(toast.id)"></button>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .toast {
      animation: cbt-pop 0.25s var(--cbt-ease) both;
    }
    .text-lime {
      color: var(--cbt-lime);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
}
