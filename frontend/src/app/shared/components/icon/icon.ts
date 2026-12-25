import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { FILLED_ICONS, ICONS, IconName } from './icons';

/**
 * Inline SVG icon: <cbt-icon name="search" [size]="16" />.
 * Icons inherit the text colour (currentColor) and are hidden from assistive
 * technology; put the accessible name on the surrounding button. Most icons
 * are 24×24 strokes; the few in FILLED_ICONS are filled 512×512 shapes.
 */
@Component({
  selector: 'cbt-icon',
  template: `<span class="cbt-icon-svg" [innerHTML]="svg()"></span>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      line-height: 0;
    }
    .cbt-icon-svg {
      display: contents;
    }
  `,
  host: { 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  private readonly sanitizer = inject(DomSanitizer);

  readonly name = input.required<IconName>();
  /** Size in rem-relative pixels at the 14px base; scales with the root font size. */
  readonly size = input(18);
  readonly strokeWidth = input(1.8);

  /** The markup comes only from the static ICONS table, never from user input. */
  protected readonly svg = computed<SafeHtml>(() => {
    const em = this.size() / 14;
    const name = this.name();
    const size = `style="width:${em}rem;height:${em}rem"`;
    const markup =
      name in FILLED_ICONS
        ? `<svg viewBox="0 0 512 512" ${size} fill="currentColor">${FILLED_ICONS[name as keyof typeof FILLED_ICONS]}</svg>`
        : `<svg viewBox="0 0 24 24" ${size} fill="none" stroke="currentColor" stroke-width="${this.strokeWidth()}" ` +
          `stroke-linecap="round" stroke-linejoin="round">${ICONS[name as keyof typeof ICONS]}</svg>`;
    return this.sanitizer.bypassSecurityTrustHtml(markup);
  });
}
