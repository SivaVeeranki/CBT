import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Language, TranslationService } from '../../../core/i18n/translation.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ThemeService } from '../../../core/theme/theme.service';

/**
 * Frame of the signed-out pages (sign in, forgot password, reset password):
 * the photo hero on the left and a panel on the right with the language
 * dropdown and the light / dark toggle. The frame stays put while moving
 * between these pages; only the form inside the panel fades in.
 */
@Component({
  selector: 'cbt-auth-layout',
  imports: [RouterOutlet, TranslatePipe],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Bootstrap's dark variables apply to this subtree only.
  host: { '[attr.data-bs-theme]': 'theme.theme()' },
})
export class AuthLayout {
  protected readonly i18n = inject(TranslationService);
  protected readonly theme = inject(ThemeService);

  private readonly languageMenu = viewChild<ElementRef<HTMLDetailsElement>>('languageMenu');

  protected chooseLanguage(language: Language): void {
    this.i18n.setLanguage(language);
    this.closeLanguageMenu();
  }

  /** Closes the language dropdown when a click lands outside it. */
  @HostListener('document:click', ['$event.target'])
  protected onDocumentClick(target: EventTarget | null): void {
    const menu = this.languageMenu()?.nativeElement;
    if (menu?.open && target instanceof Node && !menu.contains(target)) {
      menu.open = false;
    }
  }

  private closeLanguageMenu(): void {
    const menu = this.languageMenu()?.nativeElement;
    if (menu) {
      menu.open = false;
    }
  }
}
