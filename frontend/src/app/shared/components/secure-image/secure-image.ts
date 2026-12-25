import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';

import { AssetsApiService } from '../../../core/api/assets-api.service';

/**
 * <img> for a stored asset. Asset content requires the bearer token, so the
 * image is fetched through HttpClient and shown from an object URL.
 * Falls back to `fallbackSrc` when there is no asset or it fails to load.
 */
@Component({
  selector: 'cbt-secure-image',
  template: `
    @if (src(); as url) {
      <img [src]="url" [alt]="alt()" [class]="imageClass()" loading="lazy" decoding="async" />
    }
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecureImage {
  private readonly assets = inject(AssetsApiService);

  readonly assetId = input<number | null>(null);
  readonly alt = input('');
  readonly fallbackSrc = input<string | null>(null);
  readonly imageClass = input('');

  private readonly objectUrl = toSignal(
    toObservable(this.assetId).pipe(
      switchMap((id) => (id ? this.assets.objectUrl(id).pipe(catchError(() => of(null))) : of(null))),
    ),
    { initialValue: null },
  );

  protected readonly src = computed(() => this.objectUrl() ?? this.fallbackSrc());
}
