import { HttpClient, HttpEvent, HttpEventType } from '@angular/common/http';
import { Observable, filter, map } from 'rxjs';

/** Progress of a file upload; `result` is set once the server has answered. */
export interface UploadProgress<T> {
  percent: number;
  result?: T;
}

/** Sends one file as multipart/form-data and reports upload progress. */
export function uploadFile<T>(http: HttpClient, method: 'POST' | 'PUT', url: string, file: File): Observable<UploadProgress<T>> {
  const body = new FormData();
  body.append('file', file, file.name);

  return http.request<T>(method, url, { body, reportProgress: true, observe: 'events' }).pipe(
    filter((event: HttpEvent<T>) => event.type === HttpEventType.UploadProgress || event.type === HttpEventType.Response),
    map((event) => {
      if (event.type === HttpEventType.Response) {
        return { percent: 100, result: event.body as T };
      }
      const total = event.type === HttpEventType.UploadProgress ? (event.total ?? file.size) : file.size;
      const loaded = event.type === HttpEventType.UploadProgress ? event.loaded : 0;
      // Hold at 99% until the server confirms the file was stored.
      return { percent: Math.min(99, Math.round((loaded / Math.max(total, 1)) * 100)) };
    }),
  );
}
