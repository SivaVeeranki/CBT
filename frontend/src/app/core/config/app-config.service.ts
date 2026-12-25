import { HttpBackend, HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** Shape of public/config/app-config.json. */
export interface AppConfig {
  /** Base URL of the Web API, e.g. "/api" (same IIS site) or "https://cbt-api.example.com/api". */
  apiBaseUrl: string;
  defaultLanguage: 'en' | 'ja';
  maxUploadSizeMb: { model: number; document: number; image: number };
}

const DEFAULT_CONFIG: AppConfig = {
  apiBaseUrl: '/api',
  defaultLanguage: 'en',
  maxUploadSizeMb: { model: 500, document: 50, image: 10 },
};

/**
 * Runtime configuration, loaded once before the app starts.
 *
 * The file is fetched at runtime (not compiled in) so one build can be
 * deployed to every IIS environment by editing config/app-config.json.
 */
@Injectable({ providedIn: 'root' })
export class AppConfigService {
  // HttpBackend skips the interceptors, which themselves depend on this config.
  private readonly http = new HttpClient(inject(HttpBackend));
  private config: AppConfig = DEFAULT_CONFIG;

  get value(): AppConfig {
    return this.config;
  }

  /** Builds an absolute API URL from a path such as "trainings/1". */
  api(path: string): string {
    return `${this.config.apiBaseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
  }

  async load(): Promise<void> {
    try {
      const loaded = await firstValueFrom(this.http.get<Partial<AppConfig>>('config/app-config.json'));
      this.config = { ...DEFAULT_CONFIG, ...loaded };
    } catch {
      console.warn('config/app-config.json could not be loaded; using defaults.');
    }
  }
}
