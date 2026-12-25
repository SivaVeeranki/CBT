import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LayoutService } from '../../core/ui/layout.service';
import { NavRail } from '../nav-rail/nav-rail';

/** Signed-in layout: navigation rail on the left, the routed page beside it. */
@Component({
  selector: 'cbt-shell',
  imports: [RouterOutlet, NavRail],
  template: `
    @if (!layout.immersive()) {
      <cbt-nav-rail />
    }
    <div class="cbt-shell-page" [class.is-immersive]="layout.immersive()">
      <router-outlet />
    </div>
  `,
  styles: `
    @use 'functions' as *;

    .cbt-shell-page {
      margin-left: var(--cbt-rail-width);
      min-height: 100dvh;

      &.is-immersive {
        margin-left: 0;
      }

      @include down(md) {
        margin-left: 0;
        padding-bottom: rem(64);

        &.is-immersive {
          padding-bottom: 0;
        }
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  protected readonly layout = inject(LayoutService);
}
