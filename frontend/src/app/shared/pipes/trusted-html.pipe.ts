import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/**
 * Marks procedure HTML from the API as trusted so inline formatting (text
 * colour, table styles) survives Angular's built-in sanitiser.
 *
 * Security boundary: the API runs every procedure through HtmlContentSanitizer
 * (allow-listed tags, attributes and CSS) before it is stored, so only use
 * this pipe for content that came back from the CBT API.
 */
@Pipe({ name: 'trustedHtml' })
export class TrustedHtmlPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(html: string | null | undefined): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html ?? '');
  }
}
