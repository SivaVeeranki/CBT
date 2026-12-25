import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { AppConfigService } from '../config/app-config.service';
import { SaveStepRequest, SaveStepResult } from '../models/training.models';

/** Client for /api/steps. New steps are created through TrainingsApiService.createStep. */
@Injectable({ providedIn: 'root' })
export class StepsApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  update(stepId: number, request: SaveStepRequest): Observable<SaveStepResult> {
    return this.http.put<SaveStepResult>(this.config.api(`steps/${stepId}`), request);
  }

  setAvailability(stepId: number, isEnabled: boolean): Observable<void> {
    return this.http.put<void>(this.config.api(`steps/${stepId}/availability`), { isEnabled });
  }
}
