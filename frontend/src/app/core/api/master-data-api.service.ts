import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { AppConfigService } from '../config/app-config.service';
import { Engine, Part, PartFamily } from '../models/master-data.models';

/** Client for /api/master-data (engines, part families, parts). */
@Injectable({ providedIn: 'root' })
export class MasterDataApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  engines(): Observable<Engine[]> {
    return this.http.get<Engine[]>(this.url('engines'));
  }

  createEngine(name: string): Observable<Engine> {
    return this.http.post<Engine>(this.url('engines'), { name });
  }

  updateEngine(id: number, name: string): Observable<Engine> {
    return this.http.put<Engine>(this.url(`engines/${id}`), { name });
  }

  families(engineId?: number): Observable<PartFamily[]> {
    return this.http.get<PartFamily[]>(this.url('part-families'), { params: this.engineFilter(engineId) });
  }

  createFamily(engineId: number, name: string): Observable<PartFamily> {
    return this.http.post<PartFamily>(this.url('part-families'), { engineId, name });
  }

  updateFamily(id: number, engineId: number, name: string): Observable<PartFamily> {
    return this.http.put<PartFamily>(this.url(`part-families/${id}`), { engineId, name });
  }

  parts(engineId?: number): Observable<Part[]> {
    return this.http.get<Part[]>(this.url('parts'), { params: this.engineFilter(engineId) });
  }

  createPart(familyId: number, name: string): Observable<Part> {
    return this.http.post<Part>(this.url('parts'), { familyId, name });
  }

  updatePart(id: number, familyId: number, name: string): Observable<Part> {
    return this.http.put<Part>(this.url(`parts/${id}`), { familyId, name });
  }

  /** Enables or disables an engine, family or part. */
  setAvailability(kind: 'engines' | 'part-families' | 'parts', id: number, isEnabled: boolean): Observable<void> {
    return this.http.put<void>(this.url(`${kind}/${id}/availability`), { isEnabled });
  }

  private url(path: string): string {
    return this.config.api(`master-data/${path}`);
  }

  private engineFilter(engineId?: number): HttpParams | undefined {
    return engineId ? new HttpParams().set('engineId', engineId) : undefined;
  }
}
