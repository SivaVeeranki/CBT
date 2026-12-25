import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { TranslationService } from '../../core/i18n/translation.service';
import { ROLE_LABELS } from '../../core/models/auth.models';
import { TEXT_SIZES, TextSizeService } from '../../core/ui/text-size.service';
import { Icon } from '../../shared/components/icon/icon';

/**
 * Left navigation rail: logo, page links, text size (accessibility),
 * language and the user menu.
 * On phones it becomes a bottom bar.
 */
@Component({
  selector: 'cbt-nav-rail',
  imports: [RouterLink, RouterLinkActive, Icon, TranslatePipe],
  templateUrl: './nav-rail.html',
  styleUrl: './nav-rail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'closeMenuOnOutsideClick($event)',
    '(document:keydown.escape)': 'openMenu.set(null)',
  },
})
export class NavRail {
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(TranslationService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly textSize = inject(TextSizeService);
  protected readonly textSizes = TEXT_SIZES;

  /** The rail's open pop-up menu, if any. */
  protected readonly openMenu = signal<'text' | 'profile' | null>(null);
  protected readonly appVersion = '1.0';

  protected readonly initials = computed(() => {
    const name = this.auth.user()?.displayName ?? '';
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]!.toUpperCase())
      .join('');
  });

  protected readonly roleLabel = computed(() => {
    const role = this.auth.role();
    return role ? ROLE_LABELS[role] : '';
  });

  protected percent(scale: number): number {
    return Math.round(scale * 100);
  }

  protected toggleMenu(menu: 'text' | 'profile'): void {
    this.openMenu.update((open) => (open === menu ? null : menu));
  }

  protected closeMenuOnOutsideClick(event: MouseEvent): void {
    if (this.openMenu() && !this.host.nativeElement.contains(event.target as Node)) {
      this.openMenu.set(null);
    }
  }

  protected logout(): void {
    this.openMenu.set(null);
    this.auth.logout();
  }
}
