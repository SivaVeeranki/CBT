import { Pipe, PipeTransform, inject } from '@angular/core';

import { TranslationService } from './translation.service';

/**
 * Template translation: `{{ 'Save' | t }}`.
 *
 * Impure so the text updates as soon as the language changes; the lookup is a
 * single dictionary read, so re-running it on change detection is cheap.
 */
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(TranslationService);

  transform(key: string | null | undefined): string {
    return key ? this.i18n.t(key) : '';
  }
}
