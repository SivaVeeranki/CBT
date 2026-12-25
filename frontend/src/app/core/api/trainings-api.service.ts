import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { AppConfigService } from '../config/app-config.service';
import {
  Asset,
  AssetKind,
  Completion,
  SaveStepRequest,
  SaveStepResult,
  SaveTrainingRequest,
  TrainingDetail,
  TrainingMode,
  TrainingSummary,
  VersionResult,
} from '../models/training.models';
import { UploadProgress, uploadFile } from './upload';

/** Client for /api/trainings. */
@Injectable({ providedIn: 'root' })
export class TrainingsApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  list(search?: string): Observable<TrainingSummary[]> {
    const params = search?.trim() ? new HttpParams().set('search', search.trim()) : undefined;
    return this.http.get<TrainingSummary[]>(this.url(), { params });
  }

  get(trainingId: number): Observable<TrainingDetail> {
    return this.http.get<TrainingDetail>(this.url(trainingId));
  }

  create(request: SaveTrainingRequest): Observable<TrainingDetail> {
    return this.http.post<TrainingDetail>(this.url(), request);
  }

  update(trainingId: number, request: SaveTrainingRequest): Observable<VersionResult> {
    return this.http.put<VersionResult>(this.url(trainingId), request);
  }

  setAvailability(trainingId: number, isEnabled: boolean): Observable<void> {
    return this.http.put<void>(this.url(trainingId, 'availability'), { isEnabled });
  }

  publish(trainingId: number): Observable<VersionResult> {
    return this.http.post<VersionResult>(this.url(trainingId, 'publish'), {});
  }

  uploadModel(trainingId: number, file: File): Observable<UploadProgress<VersionResult>> {
    return uploadFile<VersionResult>(this.http, 'PUT', this.url(trainingId, 'model'), file);
  }

  uploadThumbnail(trainingId: number, file: File): Observable<UploadProgress<Asset>> {
    return uploadFile<Asset>(this.http, 'PUT', this.url(trainingId, 'thumbnail'), file);
  }

  /** Stages a document or step model; the returned asset id is then saved with the step. */
  uploadAsset(trainingId: number, kind: AssetKind, file: File): Observable<UploadProgress<Asset>> {
    return uploadFile<Asset>(this.http, 'POST', `${this.url(trainingId, 'assets')}?kind=${kind}`, file);
  }

  createStep(trainingId: number, mode: TrainingMode, request: SaveStepRequest): Observable<SaveStepResult> {
    return this.http.post<SaveStepResult>(this.url(trainingId, `steps/${mode}`), request);
  }

  myCompletions(trainingId: number): Observable<Completion[]> {
    return this.http.get<Completion[]>(this.url(trainingId, 'completions/me'));
  }

  complete(trainingId: number, mode: TrainingMode): Observable<void> {
    return this.http.post<void>(this.url(trainingId, `completions/${mode}`), {});
  }

  private url(trainingId?: number, action?: string): string {
    const parts = ['trainings', trainingId, action].filter((part) => part !== undefined);
    return this.config.api(parts.join('/'));
  }
}
