import {
  BackSide,
  Box3,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PMREMGenerator,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Sphere,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { TrainingMode } from '../core/models/training.models';
import { buildEngineContext, setEngineContextFade } from './engine-context-model';
import { ModelOptions, ScenePart, SceneState } from './viewer.types';

/** Highlight of the selected part (same as the prototype). */
const HIGHLIGHT_COLOR = new Color(0x2376bc);
const HIGHLIGHT_INTENSITY = 0.65;
/** Opacity of the other parts in Part Identification. */
const GHOST_OPACITY = 0.13;
/** Duration of the fit / remove animation. */
const ANIMATION_MS = 1100;
/** Default camera direction, matching the prototype's viewing angle. */
const VIEW_DIRECTION = new Vector3(5.8, 4.0, 6.3).normalize();
/** A pointer that moves less than this between down and up is a click, not a drag. */
const CLICK_TOLERANCE_PX = 4;
/** Duration of the "Assemble To Engine" animation, at BASE_SPEED. */
const ENGINE_ANIMATION_MS = 2000;
/** Share of that animation used to fade the engine in before the module moves. */
const ENGINE_FADE_SHARE = 0.3;
/** Time each piece (e.g. one fan blade) takes to fit, one after another, at BASE_SPEED. */
const PART_FIT_MS = 450;
/** Travel time for a lone moving piece (at 1x speed). */
const SINGLE_PART_FIT_MS = 2000;
/** The speed the timings above were tuned for. At speed s an animation takes BASE_SPEED / s of that time. */
const BASE_SPEED = 3;
/** Pause after "Assemble To Engine" before the animation starts, so the user can rotate and zoom first. */
const ENGINE_START_DELAY_MS = 1000;
/** Colour of the cut faces in the section view. */
const SECTION_CAP_COLOR = 0xd2553f;

/** Original material state, restored before each appearance update. */
interface MaterialBase {
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  emissive: Color | null;
  emissiveIntensity: number;
}

/** Placement data kept for every part node. */
interface NodeInfo {
  node: Object3D;
  home: Vector3;
  /** One model unit along the explode axis, expressed in the node's parent space. */
  axis: Vector3;
  /** Position in the assembly order, or undefined for parts that are always shown. */
  rank: number | undefined;
}

interface Animation {
  info: NodeInfo;
  mode: TrainingMode;
  startedAt: number;
}

/** The finished module mounted onto a simplified core engine. */
interface EngineView {
  context: Group;
  /** Where the module starts before it slides onto the engine (world space). */
  from: Vector3;
  /** Bounds of module and engine together, for framing the camera. */
  bounds: Sphere;
  /** Camera direction that shows the module against the side of the engine. */
  direction: Vector3;
  startedAt: number | null;
  /** How long the mounting slide takes at the current speed. */
  durationMs: number;
}

/** Repeated parts fitted one after another in "Assemble To Engine", each from the explode-axis side. */
interface PartFit {
  startedAt: number;
  /** How far (in model units) each part starts from its home, on the explode-axis side. */
  distance: number;
  /** How long one part takes at the current speed. */
  partMs: number;
  items: { node: Object3D; home: Vector3; axis: Vector3 }[];
}

/**
 * Framework-independent Three.js viewer for training models.
 *
 * Responsibilities: renderer / camera / orbit controls, framing the model,
 * finding part nodes by name, showing the state of a step (visible parts,
 * highlight, ghosting, exploded view), the fit / remove animation, an
 * annotation label, click-to-select, a section (cross-section) view and the
 * "Assemble To Engine" view. It renders on demand, so an idle viewer costs
 * no GPU time.
 *
 * Angular wraps it in ModelStage; nothing here depends on Angular.
 */
export class ModelViewerEngine {
  /** Called with the part key when the user clicks a part in the scene. */
  onPartPicked: ((key: string) => void) | null = null;

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(38, 1, 0.01, 1000);
  private readonly controls: OrbitControls;
  private readonly modelRoot = new Group();
  private readonly label: HTMLDivElement;
  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new Raycaster();
  private readonly environment: Texture;

  private model: Object3D | null = null;
  /** The model's own position, restored after the engine view moved it. */
  private modelHome = new Vector3();
  /** Model bounds in its own space (parts at home), used to size the engine context. */
  private localBox = new Box3();
  private options: Required<Omit<ModelOptions, 'assemblyOrder'>> = { explodeAxis: [1, 0, 0], travel: 1, spacing: 0.5 };
  private nodes = new Map<string, Object3D>();
  private infos = new Map<Object3D, NodeInfo>();
  private rankedCount = 0;
  private bounds = new Sphere();
  private state: SceneState | null = null;
  private animation: Animation | null = null;
  private engineView: EngineView | null = null;
  /** Pieces the selected step fits onto the engine, one after another (see partsToFit). */
  private movers: Object3D[] = [];
  private partFit: PartFit | null = null;
  /** Playback speed of "Assemble To Engine" (1, 2 or 3; see BASE_SPEED). */
  private engineSpeed = 1;
  private sectionEnabled = false;
  /** World-space cutting plane while the section view is on (and a model is shown). */
  private sectionPlane: Plane | null = null;
  private frameRequest = 0;
  private pointerDown: { x: number; y: number } | null = null;
  private disposed = false;

  constructor(private readonly container: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    // Cap the pixel ratio: 4K / 8K screens report 2–3, and rendering above 2 costs a lot for little gain.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    const canvas = this.renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    this.label = document.createElement('div');
    this.label.className = 'cbt-hotspot';
    this.label.hidden = true;
    container.appendChild(this.label);

    // Lighting from the prototype plus a neutral environment for PBR materials in GLB files.
    const pmrem = new PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = 0.45;
    this.scene.add(new HemisphereLight(0xffffff, 0x526780, 2.2));
    const key = new DirectionalLight(0xffffff, 3);
    key.position.set(5, 8, 6);
    const fill = new DirectionalLight(0x99bfff, 2);
    fill.position.set(-5, 2, -4);
    this.scene.add(key, fill, this.modelRoot);

    // Left-drag rotates, wheel zooms, right-drag or Shift+left-drag pans.
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.addEventListener('change', () => this.requestRender());

    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  /** Replaces the displayed model. The engine takes ownership and disposes it later. */
  setModel(model: Object3D, options: ModelOptions): void {
    this.clearModel();
    this.model = model;
    this.modelRoot.add(model);
    this.modelHome.copy(model.position);
    this.localBox = localBounds(model);
    model.updateMatrixWorld(true);

    prepareMaterials(model);
    addSectionCaps(model);
    this.indexNodes(model);

    const box = new Box3().setFromObject(model);
    box.getBoundingSphere(this.bounds);
    const size = box.getSize(new Vector3());
    const maxSize = Math.max(size.x, size.y, size.z, 1e-3);
    const count = Math.max(options.assemblyOrder.length, 1);

    this.options = {
      explodeAxis: options.explodeAxis ?? [1, 0, 0],
      travel: options.travel ?? maxSize * 0.6,
      spacing: options.spacing ?? (maxSize * 1.6) / count,
    };
    this.buildNodeInfo(options.assemblyOrder);
    this.frameCamera(this.state?.exploded ?? false, true);

    if (this.state) {
      this.applyState(false);
    }
    if (this.sectionEnabled) {
      this.setSectionView(true);
    }
    this.requestRender();
  }

  /**
   * Turns the section (cross-section) view on or off. The model is cut along
   * its centre line by a plane facing the camera, so the half nearest the
   * viewer is removed and the inside of the assembly shows; cut faces of solid
   * parts are filled with a section colour.
   */
  setSectionView(enabled: boolean): void {
    this.sectionEnabled = enabled;
    this.sectionPlane = enabled && this.model ? this.buildSectionPlane() : null;
    this.renderer.localClippingEnabled = this.sectionPlane !== null;
    this.applyClipping(this.model);
    this.applyClipping(this.engineView?.context ?? null);
    this.updateCaps();
    this.requestRender();
  }

  /** Sets the playback speed of "Assemble To Engine" (1 or 2). Applies from the next start or replay. */
  setEngineSpeed(speed: number): void {
    this.engineSpeed = speed;
  }

  /**
   * Shows the finished module mounted onto the core engine. With `animate`
   * the engine fades in and the module slides onto it from the front.
   */
  setEngineView(enabled: boolean, animate: boolean): void {
    if (!this.model) {
      return;
    }
    this.cancelPartFit(); // A replay starts the fit again from the assembled positions.
    if (!enabled) {
      if (this.engineView) {
        this.modelRoot.remove(this.engineView.context);
        disposeObject(this.engineView.context);
        this.engineView = null;
        this.model.position.copy(this.modelHome);
        this.frameCamera(this.state?.exploded ?? false, false);
        this.applyState(false); // Brings back the step's label.
      }
      return;
    }

    if (enabled) {
      this.movers = this.partsToFit();
    }
    if (!this.engineView) {
      this.engineView = this.createEngineView();
      this.applyClipping(this.engineView.context); // The section view cuts the engine as well.
    }
    this.label.hidden = true;
    this.frameCamera(false, true);
    if (animate) {
      const now = performance.now();
      const scale = BASE_SPEED / this.engineSpeed;
      // Wait a moment first so the user can rotate and zoom; then the selected step's pieces fit
      // (everything else stays put) and the module mounts onto the engine.
      const start = now + ENGINE_START_DELAY_MS;
      this.engineView.durationMs = ENGINE_ANIMATION_MS * scale;
      this.engineView.startedAt = start + this.startPartFit(start, scale);
      this.stepPartFit(now);
      this.stepEngineAnimation(now);
    } else {
      this.engineView.startedAt = null;
      this.model.position.copy(this.modelHome);
      setEngineContextFade(this.engineView.context, 1);
    }
    this.requestRender();
  }

  /** Shows a step. Animates the selected part in or out when `animate` is set. */
  setState(state: SceneState, animate: boolean): void {
    const explodedChanged = this.state !== null && this.state.exploded !== state.exploded;
    this.state = state;
    if (explodedChanged) {
      this.frameCamera(state.exploded, false);
    }
    this.applyState(animate);
  }

  /** Plays the current step's animation (or the engine mounting) again. */
  replay(): void {
    if (this.engineView) {
      this.setEngineView(true, true);
    } else {
      this.applyState(true);
    }
  }

  /** Returns the camera to the default view of the whole model. */
  resetView(): void {
    this.frameCamera(this.state?.exploded ?? false, true);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameRequest);
    this.resizeObserver.disconnect();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();
    this.clearModel();
    this.environment.dispose();
    this.renderer.dispose();
    canvas.remove();
    this.label.remove();
  }

  // ------------------------------------------------------------------ state

  private applyState(animate: boolean): void {
    const state = this.state;
    if (!state || !this.model) {
      return;
    }
    this.animation = null;

    const selectedPart = state.parts.find((part) => part.key === state.selectedKey) ?? null;
    const selectedNode = selectedPart ? this.findNode(selectedPart.nodeName) : undefined;
    const selectedInfo = selectedNode ? this.infos.get(selectedNode) : undefined;
    const identify = state.mode === 'PartIdentification';

    for (const info of this.infos.values()) {
      info.node.position.copy(info.home).addScaledVector(info.axis, this.explodeOffset(info, state.exploded));
      // Parts fitted after the selected one are not shown yet (assembly) or already removed (disassembly).
      info.node.visible =
        identify || selectedInfo?.rank === undefined || info.rank === undefined || info.rank <= selectedInfo.rank;
    }

    this.updateAppearance(selectedNode ?? null, identify);
    this.updateCaps();

    if (selectedInfo && !identify) {
      if (animate) {
        this.animation = { info: selectedInfo, mode: state.mode, startedAt: performance.now() };
        this.stepAnimation(this.animation.startedAt);
      } else if (state.mode === 'Disassembly') {
        // Without animation a removed part is simply gone, as at the end of the animation.
        selectedInfo.node.visible = false;
      }
    }

    this.updateLabel(selectedPart, selectedNode ?? null);
    this.requestRender();
  }

  private updateAppearance(selected: Object3D | null, identify: boolean): void {
    const selectedMeshes = new Set<Object3D>();
    selected?.traverse((child) => selectedMeshes.add(child));

    this.model?.traverse((child) => {
      if (!(child instanceof Mesh)) {
        return;
      }
      const isSelected = selectedMeshes.has(child);
      if (child.userData['cbtCap']) {
        // Ghosted parts show no solid section face.
        child.userData['cbtCapGhost'] = identify && !isSelected;
        return;
      }
      for (const material of materialsOf(child)) {
        const base = material.userData['cbtBase'] as MaterialBase | undefined;
        if (!base) {
          continue;
        }
        material.transparent = base.transparent;
        material.opacity = base.opacity;
        material.depthWrite = base.depthWrite;

        if (isSelected && base.transparent) {
          // A see-through shell (e.g. the fan case) becomes nearly solid when it is the selected part.
          material.opacity = Math.max(base.opacity, 0.9);
        } else if (identify && !isSelected) {
          material.transparent = true;
          material.opacity = Math.min(base.opacity, GHOST_OPACITY);
          material.depthWrite = false;
        }

        if (material instanceof MeshStandardMaterial && base.emissive) {
          material.emissive.copy(isSelected ? HIGHLIGHT_COLOR : base.emissive);
          material.emissiveIntensity = isSelected ? HIGHLIGHT_INTENSITY : base.emissiveIntensity;
        }
        material.needsUpdate = true;
      }
    });
  }

  private explodeOffset(info: NodeInfo, exploded: boolean): number {
    if (!exploded || info.rank === undefined) {
      return 0;
    }
    return (info.rank - (this.rankedCount - 1) / 2) * this.options.spacing;
  }

  /** Advances the fit / remove animation (smoothstep easing). Returns true while it is running. */
  private stepAnimation(now: number): boolean {
    const animation = this.animation;
    if (!animation || !this.state) {
      return false;
    }
    const progress = Math.min(1, Math.max(0, (now - animation.startedAt) / ANIMATION_MS));
    const eased = progress * progress * (3 - 2 * progress);
    const { info, mode } = animation;
    const travel = mode === 'Assembly' ? (1 - eased) * this.options.travel : eased * this.options.travel;

    info.node.position
      .copy(info.home)
      .addScaledVector(info.axis, this.explodeOffset(info, this.state.exploded) + travel);

    if (progress >= 1) {
      this.animation = null;
      if (mode === 'Disassembly') {
        info.node.visible = false;
        this.label.hidden = true;
      }
      return false;
    }
    return true;
  }

  /** Advances the engine mounting animation. Returns true while it is running. */
  private stepEngineAnimation(now: number): boolean {
    const view = this.engineView;
    if (!view || view.startedAt === null || !this.model) {
      return false;
    }
    if (now < view.startedAt) {
      // Still waiting (start delay or pieces fitting): the module sits at its start
      // position and the engine stays hidden.
      this.model.position.copy(view.from);
      setEngineContextFade(view.context, 0);
      return true;
    }
    const progress = Math.min(1, Math.max(0, (now - view.startedAt) / view.durationMs));
    const fade = Math.min(1, progress / ENGINE_FADE_SHARE);
    const move = Math.max(0, (progress - ENGINE_FADE_SHARE * 0.6) / (1 - ENGINE_FADE_SHARE * 0.6));
    const eased = move * move * (3 - 2 * move);

    setEngineContextFade(view.context, fade);
    this.model.position.lerpVectors(view.from, this.modelHome, eased);

    if (progress >= 1) {
      view.startedAt = null;
      return false;
    }
    return true;
  }

  private createEngineView(): EngineView {
    const model = this.model!;
    const axis = new Vector3(...this.options.explodeAxis).normalize();
    const inner = buildEngineContext(this.localBox, axis);

    // The context is built in the model's own space; give it the model's resting transform.
    const context = new Group();
    context.name = 'Engine Context Root';
    context.position.copy(this.modelHome);
    context.quaternion.copy(model.quaternion);
    context.scale.copy(model.scale);
    context.add(inner);
    this.modelRoot.add(context);
    context.updateMatrixWorld(true);

    const box = new Box3().setFromObject(context).union(new Box3().setFromObject(model));
    const bounds = box.getBoundingSphere(new Sphere());

    // Start in front of the engine, one module length away along the assembly axis.
    // With pieces to fit, the rest of the module is already assembled in place: it does not slide.
    const worldAxis = axis.clone().transformDirection(model.matrixWorld);
    const length = new Box3().setFromObject(model).getSize(new Vector3()).dot(abs(worldAxis));
    const from =
      this.movers.length > 0
        ? this.modelHome.clone()
        : this.modelHome.clone().addScaledVector(worldAxis, Math.max(length, 1e-3) * 1.1);

    // Three-quarter side view: across the engine, slightly from the front.
    const across = VIEW_DIRECTION.clone().addScaledVector(worldAxis, -VIEW_DIRECTION.dot(worldAxis)).normalize();
    const direction = across.addScaledVector(worldAxis, 0.55).normalize();

    setEngineContextFade(context, 0);
    return { context, from, bounds, direction, startedAt: null, durationMs: ENGINE_ANIMATION_MS };
  }

  // ------------------------------------------------------------------ engine assembly pieces

  /** The pieces the selected (last) step fits onto the engine: nodes named after its part, or its node. */
  private partsToFit(): Object3D[] {
    const state = this.state;
    const part = state?.parts.find((p) => p.key === state.selectedKey);
    const model = this.model;
    if (!part || !model) {
      return [];
    }
    const wanted = normalizeName(part.partName);
    const named: Object3D[] = [];
    model.traverse((child) => {
      // The loader numbers repeated names ("4FAN_BLADE_1"); normalizeName ignores the separators.
      const key = normalizeName(child.name.replace(/_\d+$/, ''));
      if (child !== model && !(child instanceof Mesh) && wanted && key.includes(wanted)) {
        named.push(child);
      }
    });
    if (named.length > 0) {
      return named;
    }
    const node = this.findNode(part.nodeName);
    return node && node !== model ? [node] : [];
  }

  /**
   * Prepares fitting the pieces, one after another, starting at `start`.
   * Returns how long that takes (0 if there are none).
   */
  private startPartFit(start: number, scale: number): number {
    if (this.movers.length === 0 || !this.model) {
      return 0;
    }
    // Start beyond the module's full extent along the axis, so the parts come in from the extreme side.
    const axis = new Vector3(...this.options.explodeAxis).normalize();
    const extent = this.localBox.getSize(new Vector3()).dot(abs(axis));
    // A single piece (e.g. the Inlet Cone) gets a longer travel so it is clearly seen, and comes in from the
    // left; a row of blades is quicker per piece and comes in from the right.
    const single = this.movers.length === 1;
    const side = single ? -1 : 1;
    const partMs = (single ? SINGLE_PART_FIT_MS : PART_FIT_MS) * scale;
    this.partFit = {
      startedAt: start,
      distance: Math.max(extent, 1e-3) * 3.0, // Thrice the previous start distance (1.1 module lengths).
      partMs,
      items: this.movers.map((node) => ({
        node,
        home: node.position.clone(),
        axis: this.localAxis(node).multiplyScalar(side),
      })),
    };
    return this.movers.length * partMs;
  }

  /**
   * Moves the pieces one at a time from the explode-axis side onto their
   * home position. A part is hidden until its turn. Returns true while it runs.
   */
  private stepPartFit(now: number): boolean {
    const fit = this.partFit;
    if (!fit) {
      return false;
    }
    const elapsed = now - fit.startedAt;
    if (elapsed >= fit.items.length * fit.partMs) {
      this.cancelPartFit(); // Every part is back at home and visible.
      return false;
    }
    fit.items.forEach(({ node, home, axis }, index) => {
      const turn = index * fit.partMs;
      const progress = Math.min(1, Math.max(0, (elapsed - turn) / fit.partMs));
      const eased = progress * progress * (3 - 2 * progress);
      node.visible = elapsed >= turn;
      node.position.copy(home).addScaledVector(axis, fit.distance * (1 - eased));
    });
    return true;
  }

  /** Puts the pieces back at their home position and makes them visible. */
  private cancelPartFit(): void {
    if (!this.partFit) {
      return;
    }
    for (const { node, home } of this.partFit.items) {
      node.position.copy(home);
      node.visible = true;
    }
    this.partFit = null;
  }

  /** One model unit along the explode axis, in the node's parent space (as in buildNodeInfo). */
  private localAxis(node: Object3D): Vector3 {
    const model = this.model!;
    const [ax, ay, az] = this.options.explodeAxis;
    const parent = node.parent ?? model;
    const origin = parent.worldToLocal(model.localToWorld(new Vector3(0, 0, 0)));
    const tip = parent.worldToLocal(model.localToWorld(new Vector3(ax, ay, az).normalize()));
    return tip.sub(origin);
  }

  // ------------------------------------------------------------------ section view

  /**
   * A plane through the model centre that contains the assembly axis and faces
   * the camera. Three.js discards what lies on the negative side, so the normal
   * points away from the viewer and the near half is cut away.
   */
  private buildSectionPlane(): Plane {
    const model = this.model!;
    const axis = new Vector3(...this.options.explodeAxis).transformDirection(model.matrixWorld);
    const toCamera = this.camera.position.clone().sub(this.controls.target).normalize();
    const normal = toCamera.addScaledVector(axis, -toCamera.dot(axis));
    if (normal.lengthSq() < 1e-6) {
      // Looking straight down the axis: cut vertically instead.
      normal.set(0, 0, 1).addScaledVector(axis, -axis.z);
    }
    normal.normalize().negate();
    return new Plane().setFromNormalAndCoplanarPoint(normal, this.bounds.center);
  }

  /** Sets (or clears) the cutting plane on every material below `root`. */
  private applyClipping(root: Object3D | null): void {
    const planes = this.sectionPlane ? [this.sectionPlane] : null;
    root?.traverse((child) => {
      if (child instanceof Mesh || child instanceof LineSegments) {
        for (const material of materialsOf(child as Mesh)) {
          material.clippingPlanes = planes;
          material.needsUpdate = true;
        }
      }
    });
  }

  /** Section caps show only while the section view is on and their part is not ghosted. */
  private updateCaps(): void {
    const on = this.sectionPlane !== null;
    this.model?.traverse((child) => {
      if (child.userData['cbtCap']) {
        child.visible = on && !child.userData['cbtCapGhost'];
      }
    });
  }

  // ------------------------------------------------------------------ nodes

  private indexNodes(model: Object3D): void {
    this.nodes.clear();
    // Pre-order traversal: parents are seen before children, so a named group wins over its meshes.
    model.traverse((child) => {
      const key = normalizeName(child.name);
      if (key && !this.nodes.has(key)) {
        this.nodes.set(key, child);
      }
    });
  }

  private findNode(name: string): Object3D | undefined {
    return this.nodes.get(normalizeName(name));
  }

  private buildNodeInfo(assemblyOrder: string[]): void {
    this.infos.clear();
    const model = this.model!;
    const [ax, ay, az] = this.options.explodeAxis;
    let rank = 0;

    for (const name of assemblyOrder) {
      const node = this.findNode(name);
      if (!node || node === model || this.infos.has(node)) {
        continue;
      }
      // Express one model unit along the explode axis in the node's parent space,
      // so parts inside nested or scaled groups still move along the same line.
      const parent = node.parent ?? model;
      const origin = parent.worldToLocal(model.localToWorld(new Vector3(0, 0, 0)));
      const tip = parent.worldToLocal(model.localToWorld(new Vector3(ax, ay, az).normalize()));
      this.infos.set(node, { node, home: node.position.clone(), axis: tip.sub(origin), rank: rank++ });
    }
    this.rankedCount = rank;
  }

  private clearModel(): void {
    this.animation = null;
    this.cancelPartFit();
    this.movers = [];
    if (this.engineView) {
      this.modelRoot.remove(this.engineView.context);
      disposeObject(this.engineView.context);
      this.engineView = null;
    }
    if (this.model) {
      // Put parts back where they were before disposing (in case the caller keeps the model).
      for (const info of this.infos.values()) {
        info.node.position.copy(info.home);
        info.node.visible = true;
      }
      this.model.position.copy(this.modelHome);
      this.modelRoot.remove(this.model);
      disposeObject(this.model);
    }
    this.model = null;
    this.nodes.clear();
    this.infos.clear();
    this.rankedCount = 0;
    this.label.hidden = true;
  }

  // ------------------------------------------------------------------ camera, label, picking

  /**
   * Frames the whole model. The exploded view needs more room, so the camera
   * backs off. With `resetDirection` the default viewing angle is restored;
   * otherwise the user's current angle is kept.
   */
  private frameCamera(exploded: boolean, resetDirection: boolean): void {
    // In the engine view the camera frames module and engine together.
    const bounds = this.engineView?.bounds ?? this.bounds;
    const radius = Math.max(bounds.radius, 1e-3);
    const fov = (this.camera.fov * Math.PI) / 180;
    const distance = (radius / Math.sin(fov / 2)) * (exploded ? 1.55 : this.engineView ? 0.9 : 1.05);
    const current = this.camera.position.clone().sub(this.controls.target);
    const home = this.engineView?.direction ?? VIEW_DIRECTION;
    const direction = resetDirection || current.lengthSq() === 0 ? home.clone() : current.normalize();

    this.controls.target.copy(bounds.center);
    this.camera.position.copy(bounds.center).addScaledVector(direction, distance);
    this.camera.near = Math.max(distance / 100, 0.001);
    this.camera.far = distance * 20;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = radius * 0.4;
    this.controls.maxDistance = distance * 4;
    this.controls.update();
    this.requestRender();
  }

  private updateLabel(part: ScenePart | null, node: Object3D | null): void {
    const text = part?.annotation?.trim();
    this.label.textContent = text ?? '';
    this.label.dataset['node'] = node?.uuid ?? '';
    this.label.hidden = !text || !node;
  }

  /** Pins the annotation label above the selected part. */
  private positionLabel(): void {
    if (this.label.hidden) {
      return;
    }
    const node = this.model?.getObjectByProperty('uuid', this.label.dataset['node'] ?? '');
    if (!node || !node.visible) {
      this.label.style.visibility = 'hidden';
      return;
    }
    const box = new Box3().setFromObject(node);
    const anchor = box.getCenter(new Vector3());
    anchor.y = box.max.y;
    anchor.project(this.camera);
    const behindCamera = anchor.z > 1;
    this.label.style.visibility = behindCamera ? 'hidden' : 'visible';
    this.label.style.left = `${((anchor.x + 1) / 2) * this.container.clientWidth}px`;
    this.label.style.top = `${((1 - anchor.y) / 2) * this.container.clientHeight}px`;
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    this.pointerDown = { x: event.clientX, y: event.clientY };
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    const start = this.pointerDown;
    this.pointerDown = null;
    if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_TOLERANCE_PX) {
      return;
    }
    const key = this.pick(event);
    if (key) {
      this.onPartPicked?.(key);
    }
  };

  /** Returns the key of the clicked part of the current mode, if any. */
  private pick(event: PointerEvent): string | null {
    if (!this.model || !this.state) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pointer = new Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.camera);

    const partByNode = new Map<Object3D, string>();
    for (const part of this.state.parts) {
      const node = this.findNode(part.nodeName);
      if (node) {
        partByNode.set(node, part.key);
      }
    }

    for (const hit of this.raycaster.intersectObject(this.model, true)) {
      // Hidden parts and the half cut away by the section view cannot be clicked.
      if (!isShown(hit.object) || (this.sectionPlane && this.sectionPlane.distanceToPoint(hit.point) < 0)) {
        continue;
      }
      // Walk up from the mesh to the first ancestor that is a part of this mode.
      for (let current: Object3D | null = hit.object; current; current = current.parent) {
        const key = partByNode.get(current);
        if (key) {
          return key;
        }
      }
    }
    return null;
  }

  // ------------------------------------------------------------------ rendering

  private resize(): void {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) {
      return;
    }
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  private requestRender(): void {
    if (!this.frameRequest && !this.disposed) {
      this.frameRequest = requestAnimationFrame(this.renderFrame);
    }
  }

  private readonly renderFrame = (now: number): void => {
    this.frameRequest = 0;
    // Every animation runs each frame (no short-circuit), so none of them stalls behind another.
    const single = this.stepAnimation(now);
    const engine = this.stepEngineAnimation(now);
    const parts = this.stepPartFit(now);
    const animating = single || engine || parts;
    // update() returns true while damping is still moving the camera.
    const moving = this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.positionLabel();
    if (animating || moving) {
      this.requestRender();
    }
  };
}

// ------------------------------------------------------------------ helpers

/** "Fan_Blade.001" and "Fan Blade" match: lower case, letters and digits only, Blender suffix dropped. */
export function normalizeName(name: string): string {
  return name
    .replace(/\.\d{3}$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function abs(vector: Vector3): Vector3 {
  return new Vector3(Math.abs(vector.x), Math.abs(vector.y), Math.abs(vector.z));
}

/** Bounding box of a model in its own space, ignoring its position / rotation / scale. */
function localBounds(model: Object3D): Box3 {
  const position = model.position.clone();
  const quaternion = model.quaternion.clone();
  const scale = model.scale.clone();
  model.position.set(0, 0, 0);
  model.quaternion.identity();
  model.scale.set(1, 1, 1);
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model);
  model.position.copy(position);
  model.quaternion.copy(quaternion);
  model.scale.copy(scale);
  model.updateMatrixWorld(true);
  return box;
}

/**
 * Adds a hidden "cap" to every solid mesh: the same geometry drawn back faces
 * only, in the section colour. When the clipping plane opens a closed mesh,
 * its inside back faces are what the viewer sees through the cut, so the cap
 * makes the cut face look solid. See-through and double-sided materials
 * (thin shells such as the fan case) get no cap.
 */
function addSectionCaps(model: Object3D): void {
  const solids: Mesh[] = [];
  model.traverse((child) => {
    if (child instanceof Mesh && materialsOf(child).every((m) => !m.transparent && m.side !== DoubleSide)) {
      solids.push(child);
    }
  });
  const material = new MeshBasicMaterial({ color: SECTION_CAP_COLOR, side: BackSide });
  for (const mesh of solids) {
    const cap = new Mesh(mesh.geometry, material.clone());
    cap.name = '';
    cap.visible = false;
    cap.userData['cbtCap'] = true;
    cap.raycast = () => undefined;
    mesh.add(cap);
  }
  material.dispose();
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function isShown(object: Object3D): boolean {
  for (let current: Object3D | null = object; current; current = current.parent) {
    if (!current.visible) {
      return false;
    }
  }
  return true;
}

/**
 * Gives every mesh its own material copies (GLB files share materials between
 * parts, which would highlight them all at once) and records the original
 * values so highlight and ghosting can be undone.
 */
function prepareMaterials(model: Object3D): void {
  model.traverse((child) => {
    if (!(child instanceof Mesh)) {
      return;
    }
    const copies = materialsOf(child).map((material) => {
      const copy = material.clone();
      copy.userData['cbtBase'] = {
        opacity: copy.opacity,
        transparent: copy.transparent,
        depthWrite: copy.depthWrite,
        emissive: copy instanceof MeshStandardMaterial ? copy.emissive.clone() : null,
        emissiveIntensity: copy instanceof MeshStandardMaterial ? copy.emissiveIntensity : 0,
      } satisfies MaterialBase;
      return copy;
    });
    child.material = Array.isArray(child.material) ? copies : copies[0];
  });
}

/** Releases GPU memory held by a model: geometries, materials and their textures. */
function disposeObject(root: Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof Mesh)) {
      return;
    }
    child.geometry.dispose();
    for (const material of materialsOf(child)) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) {
          value.dispose();
        }
      }
      material.dispose();
    }
  });
}
