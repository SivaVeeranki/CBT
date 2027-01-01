import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ModelLoaderService } from '../../../three/model-loader.service';
import { ModelViewerEngine } from '../../../three/model-viewer-engine';
import {
  PLACEHOLDER_PARTS,
  PLACEHOLDER_SPACING,
  PLACEHOLDER_TRAVEL,
  buildPlaceholderFanModel,
} from '../../../three/placeholder-fan-model';
import { SceneState } from '../../../three/viewer.types';

/**
 * Angular host for ModelViewerEngine.
 *
 * Loads the model of `modelAssetId` (or the placeholder fan when it is null),
 * passes the step state to the engine and reports clicked parts. The engine
 * runs outside Angular's zone so its render loop and pointer handling do not
 * trigger change detection on every frame.
 */
@Component({
  selector: 'cbt-model-stage',
  imports: [TranslatePipe],
  templateUrl: './model-stage.html',
  styleUrl: './model-stage.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModelStage {
  private readonly zone = inject(NgZone);
  private readonly loader = inject(ModelLoaderService);

  /** GLB asset to show; null shows the placeholder fan model. */
  readonly modelAssetId = input<number | null>(null);
  /** Node names in assembly order (see ModelOptions.assemblyOrder). */
  readonly assemblyOrder = input<string[]>([]);
  readonly state = input.required<SceneState>();
  /** Cross-section through the model's centre line. */
  readonly sectionView = input(false);
  /** The finished module mounted onto the core engine ("Assemble To Engine"). */
  readonly engineView = input(false);
  /** Playback speed of "Assemble To Engine" (1 or 2). */
  readonly engineSpeed = input(1);

  readonly partPicked = output<string>();

  protected readonly loading = signal(false);
  protected readonly progress = signal<number | null>(null);
  protected readonly failed = signal(false);
  protected readonly usingPlaceholder = signal(false);

  private readonly canvasHost = viewChild.required<ElementRef<HTMLElement>>('canvasHost');
  private readonly engine = signal<ModelViewerEngine | null>(null);
  private loadGeneration = 0;
  private previousState: SceneState | null = null;

  constructor() {
    afterNextRender(() => {
      const engine = this.zone.runOutsideAngular(() => new ModelViewerEngine(this.canvasHost().nativeElement));
      engine.onPartPicked = (key) => this.zone.run(() => this.partPicked.emit(key));
      this.engine.set(engine);
    });

    inject(DestroyRef).onDestroy(() => {
      this.loadGeneration++;
      this.engine()?.dispose();
    });

    // Load a new model whenever the asset (or the assembly order it is mapped with) changes.
    effect(() => {
      const engine = this.engine();
      const assetId = this.modelAssetId();
      const order = this.assemblyOrder();
      if (engine) {
        untracked(() => void this.loadModel(engine, assetId, order));
      }
    });

    // Show the current step; animate only when the step or mode changed.
    effect(() => {
      const engine = this.engine();
      const state = this.state();
      if (!engine) {
        return;
      }
      const previous = this.previousState;
      const animate =
        previous !== null && (previous.selectedKey !== state.selectedKey || previous.mode !== state.mode);
      this.previousState = state;
      this.zone.runOutsideAngular(() => engine.setState(state, animate));
    });

    effect(() => {
      const engine = this.engine();
      const enabled = this.sectionView();
      if (engine) {
        this.zone.runOutsideAngular(() => engine.setSectionView(enabled));
      }
    });

    // The speed applies to the next mounting (set before the effect below can start it).
    effect(() => {
      const engine = this.engine();
      const speed = this.engineSpeed();
      if (engine) {
        this.zone.runOutsideAngular(() => engine.setEngineSpeed(speed));
      }
    });

    // Mounting onto the engine is animated whenever the user asks for it.
    effect(() => {
      const engine = this.engine();
      const enabled = this.engineView();
      if (engine) {
        this.zone.runOutsideAngular(() => engine.setEngineView(enabled, true));
      }
    });
  }

  replay(): void {
    this.zone.runOutsideAngular(() => this.engine()?.replay());
  }

  resetView(): void {
    this.zone.runOutsideAngular(() => this.engine()?.resetView());
  }

  private async loadModel(engine: ModelViewerEngine, assetId: number | null, assemblyOrder: string[]): Promise<void> {
    const generation = ++this.loadGeneration;
    this.failed.set(false);

    if (assetId === null) {
      this.showPlaceholder(engine, assemblyOrder);
      return;
    }

    this.loading.set(true);
    this.progress.set(null);
    try {
      const model = await this.zone.runOutsideAngular(() =>
        this.loader.loadAsset(assetId, (percent) => this.zone.run(() => this.progress.set(percent))),
      );
      if (generation !== this.loadGeneration) {
        return; // A newer request replaced this one while it was downloading.
      }
      this.usingPlaceholder.set(false);
      this.zone.runOutsideAngular(() => engine.setModel(model, { assemblyOrder }));
    } catch (error) {
      if (generation !== this.loadGeneration) {
        return;
      }
      console.error('Failed to load 3D model', error);
      this.failed.set(true);
      this.showPlaceholder(engine, assemblyOrder);
    } finally {
      if (generation === this.loadGeneration) {
        this.loading.set(false);
      }
    }
  }

  private showPlaceholder(engine: ModelViewerEngine, assemblyOrder: string[]): void {
    this.usingPlaceholder.set(true);
    this.zone.runOutsideAngular(() =>
      engine.setModel(buildPlaceholderFanModel(), {
        // Trainings without their own assembly steps still get a sensible order.
        assemblyOrder: assemblyOrder.length ? assemblyOrder : PLACEHOLDER_PARTS.map((part) => part.name),
        travel: PLACEHOLDER_TRAVEL,
        spacing: PLACEHOLDER_SPACING,
      }),
    );
  }
}
