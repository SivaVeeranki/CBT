import { TrainingMode } from '../core/models/training.models';

/** A part the viewer can show: one step of the current mode. */
export interface ScenePart {
  /** Stable id used in pick events (the step id). */
  key: string;
  /** Mesh or group name in the model; matched case- and punctuation-insensitively. */
  nodeName: string;
  /** The step's part name; used to find its pieces when the node name is not in the model. */
  partName: string;
  /** Optional label pinned to the part (the step's annotation). */
  annotation: string | null;
}

/** What the viewer should display. */
export interface SceneState {
  mode: TrainingMode;
  /** Parts of the current mode in display order. */
  parts: ScenePart[];
  selectedKey: string | null;
  exploded: boolean;
}

/** Per-model settings passed with setModel(). */
export interface ModelOptions {
  /**
   * Node names in assembly order (first fitted first). Used to decide which
   * parts are already fitted / removed at a step and to space the exploded view.
   */
  assemblyOrder: string[];
  /** Axis (in the model's own coordinates) along which parts move in and out. Default +X. */
  explodeAxis?: [number, number, number];
  /** Distance a part travels when it is fitted or removed. Default: 60% of the model size. */
  travel?: number;
  /** Gap between neighbouring parts in the exploded view. Default: derived from the model size. */
  spacing?: number;
}
