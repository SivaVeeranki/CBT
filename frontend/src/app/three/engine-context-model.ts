import {
  Box3,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three';

/** Opacity of the engine shell once it has faded in. */
export const ENGINE_CONTEXT_OPACITY = 0.32;
/** Opacity of its outline edges. */
const EDGE_OPACITY = 0.5;

/**
 * Sections of the core engine behind a front module, from front to rear.
 * Radii and lengths are fractions of the module radius, roughly following the
 * proportions of a two-spool turbofan (booster, HP compressor, combustor,
 * HP / LP turbine, exhaust).
 */
const CORE_SECTIONS: readonly { name: string; front: number; rear: number; length: number }[] = [
  { name: 'Booster', front: 0.56, rear: 0.5, length: 0.45 },
  { name: 'High Pressure Compressor', front: 0.48, rear: 0.34, length: 0.9 },
  { name: 'Combustor', front: 0.38, rear: 0.38, length: 0.4 },
  { name: 'High Pressure Turbine', front: 0.36, rear: 0.4, length: 0.3 },
  { name: 'Low Pressure Turbine', front: 0.42, rear: 0.48, length: 0.6 },
  { name: 'Exhaust Nozzle', front: 0.46, rear: 0.36, length: 0.45 },
];

/**
 * Builds a simplified, see-through core engine that a front module (such as
 * the fan module) is mounted onto by "Assemble To Engine".
 *
 * The engine is generated from the module's own size and assembly axis, so it
 * fits any uploaded module GLB without a separate engine model. The result
 * lives in the module's local space: give it the module's transform.
 *
 * @param moduleBox  Bounding box of the module in its own (local) space.
 * @param axis       Assembly axis in local space; parts are fitted from +axis,
 *                   so the module front faces +axis and the core lies behind.
 */
export function buildEngineContext(moduleBox: Box3, axis: Vector3): Group {
  const direction = axis.clone().normalize();
  const size = moduleBox.getSize(new Vector3());
  const center = moduleBox.getCenter(new Vector3());

  // Module radius across the axis, and half its length along the axis.
  const radius =
    Math.max(
      size.x * (1 - Math.abs(direction.x)),
      size.y * (1 - Math.abs(direction.y)),
      size.z * (1 - Math.abs(direction.z)),
      1e-3,
    ) / 2;
  const halfLength =
    (Math.abs(size.x * direction.x) + Math.abs(size.y * direction.y) + Math.abs(size.z * direction.z)) / 2;

  const root = new Group();
  root.name = 'Engine Context';
  // Built along -X from the module's rear face, then turned onto the real axis.
  root.position.copy(center).addScaledVector(direction, -halfLength);
  root.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), direction));

  const shell = new MeshStandardMaterial({
    color: 0xaebdd2,
    metalness: 0.35,
    roughness: 0.5,
    transparent: true,
    opacity: ENGINE_CONTEXT_OPACITY,
    depthWrite: false,
    side: DoubleSide,
  });
  const edges = new LineBasicMaterial({ color: 0x1e52a6, transparent: true, opacity: EDGE_OPACITY });
  shell.userData['cbtOpacity'] = ENGINE_CONTEXT_OPACITY;
  edges.userData['cbtOpacity'] = EDGE_OPACITY;

  /** A tapered section from `start` (distance behind the module) with the given front / rear radius. */
  const section = (name: string, front: number, rear: number, length: number, start: number, open = false): void => {
    // CylinderGeometry runs along +Y with radiusTop at +Y; rotating by +90° about Z
    // puts +Y on -X, so the top radius is the rear one.
    const geometry = new CylinderGeometry(rear * radius, front * radius, length * radius, 64, 1, open);
    const mesh = new Mesh(geometry, shell);
    mesh.name = name;
    mesh.rotation.z = Math.PI / 2;
    mesh.position.x = -(start + length / 2) * radius;
    mesh.renderOrder = 1;

    const outline = new LineSegments(new EdgesGeometry(geometry, 20), edges);
    outline.raycast = () => undefined;
    mesh.add(outline);
    root.add(mesh);
  };

  const flange = (ringRadius: number, at: number): void => {
    const mesh = new Mesh(new TorusGeometry(ringRadius * radius, radius * 0.018, 8, 64), shell);
    mesh.rotation.y = Math.PI / 2;
    mesh.position.x = -at * radius;
    root.add(mesh);
  };

  let start = 0;
  for (const part of CORE_SECTIONS) {
    section(part.name, part.front, part.rear, part.length, start);
    flange(Math.max(part.front, part.rear) + 0.02, start);
    start += part.length;
  }
  // Exhaust plug inside the nozzle, and the bypass duct around the front of the core.
  section('Exhaust Plug', 0.22, 0.02, 0.6, start - 0.25);
  section('Bypass Duct', 1.0, 0.82, 1.5, 0, true);

  root.traverse((child) => {
    child.raycast = () => undefined; // Context only: never picked as a part.
  });
  return root;
}

/** Sets the fade of the engine context (0 = hidden, 1 = fully faded in). */
export function setEngineContextFade(root: Group, fade: number): void {
  root.visible = fade > 0;
  root.traverse((child) => {
    if (child instanceof Mesh || child instanceof LineSegments) {
      const material = child.material as MeshStandardMaterial | LineBasicMaterial;
      material.opacity = (material.userData['cbtOpacity'] as number) * fade;
    }
  });
}
