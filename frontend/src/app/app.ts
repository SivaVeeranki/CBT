import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ConfirmDialog } from './shared/components/confirm-dialog/confirm-dialog';
import { ToastHost } from './shared/components/toast-host/toast-host';

/** Root component: the routed page plus app-wide toasts and confirmations. */
@Component({
  selector: 'cbt-root',
  imports: [RouterOutlet, ToastHost, ConfirmDialog],
  template: `
    <router-outlet />
    <cbt-toast-host />
    <cbt-confirm-dialog />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
