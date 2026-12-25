import { ChangeDetectionStrategy, Component } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/**
 * Application name shown above page titles, as in the prototype:
 * "CBT" in bold blue followed by "(Computer Based Training)" in grey.
 * `&ngsp;` keeps the space, which Angular would otherwise drop between elements.
 */
@Component({
  selector: 'cbt-app-title',
  imports: [TranslatePipe],
  template: `<div class="cbt-app-title"><b>{{ 'CBT' | t }}</b>&ngsp;<span>{{ '(Computer Based Training)' | t }}</span></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppTitle {}
