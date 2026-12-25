import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';

/**
 * Frame of the signed-out pages (sign in, forgot password, reset password):
 * the photo hero on the left and a white panel with the language switch on
 * the right. The frame stays put while moving between these pages; only the
 * form inside the panel fades in.
 */
@Component({
  selector: 'cbt-auth-layout',
  imports: [RouterOutlet, TranslatePipe],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthLayout {
  protected readonly i18n = inject(TranslationService);
}
