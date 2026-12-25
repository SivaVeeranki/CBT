import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, shareReplay, throwError } from 'rxjs';

import { AppConfigService } from '../config/app-config.service';

/**
 * Reads stored files (images, documents, GLB models) from /api/assets.
 *
 * Asset content needs the bearer token, so it cannot be referenced directly
 * from <img src>. Files are fetched as blobs and exposed as object URLs.
 * Assets never change once stored (a replacement gets a new id), which makes
 * caching the object URL for the lifetime of the page safe.
 */
@Injectable({ providedIn: 'root' })
export class AssetsApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);
  private readonly objectUrls = new Map<number, Observable<string>>();

  /** Direct content URL, for loaders that send their own Authorization header (GLTFLoader). */
  contentUrl(assetId: number): string {
    return this.config.api(`assets/${assetId}/content`);
  }

  /** Object URL for showing an image asset. */
  objectUrl(assetId: number): Observable<string> {
    let cached = this.objectUrls.get(assetId);
    if (!cached) {
      cached = this.http.get(this.contentUrl(assetId), { responseType: 'blob' }).pipe(
        map((blob) => URL.createObjectURL(blob)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.objectUrls.set(assetId, cached);
    }
    return cached;
  }

  /**
   * Opens a document in a new tab (view) or saves it (download).
   * Call it directly from the click handler: the tab is opened while the click
   * still counts as a user gesture, so pop-up blockers allow it.
   */
  open(assetId: number, fileName: string, download: boolean): Observable<void> {
    const params = new HttpParams().set('download', download);
    const tab = download ? null : window.open('', '_blank');
    if (tab) {
      tab.opener = null;
    }

    return this.http.get(this.contentUrl(assetId), { params, responseType: 'blob' }).pipe(
      map((blob) => {
        const url = URL.createObjectURL(blob);
        if (tab) {
          tab.location.href = url;
        } else {
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          link.click();
        }
        // Give the browser time to start reading the blob before releasing it.
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }),
      catchError((error: unknown) => {
        tab?.close();
        return throwError(() => error);
      }),
    );
  }
}
