import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
} from 'three';

/**
 * Procedural fan module used until a GLB has been uploaded for a training.
 *
 * Ported from the prototype's buildFanScene(). Each part is a group named
 * after the seeded part (CBT_PART), so steps find their part by name exactly
 * as they would in a real GLB. The order is the assembly order.
 */
export const PLACEHOLDER_PARTS: readonly { name: string; color: number }[] = [
  { name: 'Inlet Guide Vane', color: 0x29bcca },
  { name: 'Fan Shaft', color: 0x2864b1 },
  { name: 'BRG 1-1.5 Rollers', color: 0xe69aba },
  { name: 'BRG 1-1.5 Support', color: 0xe69aba },
  { name: 'Fan Hub', color: 0xc7cdd3 },
  { name: 'Lock Plate For Fan Shaft', color: 0x9aa0a8 },
  { name: 'Retaining Ring For Fan Shaft', color: 0x9aa0a8 },
  { name: 'Structural Guide Vane', color: 0x25282d },
  { name: 'Fan Case', color: 0x865536 },
  { name: 'Fan Blade', color: 0x865536 },
  { name: 'Spacer For Fan Blade', color: 0xe6c52c },
  { name: 'Lockring For Fan Blade', color: 0x9aa0a8 },
  { name: 'Inlet Cone', color: 0x222222 },
  { name: 'Inlet Cone Cover', color: 0x865536 },
];

/** Distances used by the prototype for this model. */
export const PLACEHOLDER_TRAVEL = 2.9;
export const PLACEHOLDER_SPACING = 0.55;

enum P {
  InletGuideVane,
  FanShaft,
  Rollers,
  Support,
  FanHub,
  LockPlate,
  RetainingRing,
  StructuralGuideVane,
  FanCase,
  FanBlade,
  Spacer,
  Lockring,
  InletCone,
  InletConeCover,
}

/** Builds the placeholder model. The caller owns (and disposes) the result. */
export function buildPlaceholderFanModel(): Group {
  const root = new Group();
  root.name = 'Placeholder Fan Module';
  // Slight tilt so the default camera shows the fan from the same angle as the prototype.
  root.rotation.set(0.1, -0.2, 0.08);

  const parts = PLACEHOLDER_PARTS.map((part) => {
    const group = new Group();
    group.name = part.name;
    root.add(group);
    return group;
  });

  // One material per part, shared by that part's meshes; the engine clones it per mesh.
  const materials = PLACEHOLDER_PARTS.map(
    (part) => new MeshStandardMaterial({ color: part.color, metalness: 0.25, roughness: 0.42 }),
  );

  const add = (part: P, geometry: BufferGeometry, x: number, y = 0, z = 0): Mesh => {
    const mesh = new Mesh(geometry, materials[part]);
    mesh.position.set(x, y, z);
    parts[part].add(mesh);
    return mesh;
  };
  // Rings and cylinders lie along the X axis (the engine centre line).
  const ring = (part: P, radius: number, tube: number, x: number): Mesh => {
    const mesh = add(part, new TorusGeometry(radius, tube, 12, 80), x);
    mesh.rotation.y = Math.PI / 2;
    return mesh;
  };
  const cylinder = (part: P, top: number, bottom: number, height: number, x: number, open = false): Mesh => {
    const mesh = add(part, new CylinderGeometry(top, bottom, height, 64, 1, open), x);
    mesh.rotation.z = Math.PI / 2;
    return mesh;
  };
  /** `count` boxes spread around the centre line at `radius`. */
  const radial = (part: P, count: number, size: [number, number, number], x: number, radius: number, twist = 0): void => {
    for (let i = 0; i < count; i++) {
      const angle = (i * Math.PI * 2) / count;
      const mesh = add(part, new BoxGeometry(...size), x, Math.cos(angle) * radius, Math.sin(angle) * radius);
      mesh.rotation.x = angle;
      mesh.rotation.y = twist;
    }
  };

  // Fan case: a see-through open shell with two flanges.
  const shell = new MeshStandardMaterial({
    color: PLACEHOLDER_PARTS[P.FanCase].color,
    metalness: 0.25,
    roughness: 0.42,
    side: DoubleSide,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  cylinder(P.FanCase, 2.38, 2.38, 1.7, 0, true).material = shell;
  ring(P.FanCase, 2.38, 0.07, 0.85);
  ring(P.FanCase, 2.38, 0.07, -0.85);

  radial(P.StructuralGuideVane, 18, [0.2, 1.48, 0.12], -0.68, 1.53);
  radial(P.InletGuideVane, 12, [0.17, 0.65, 0.09], -1.0, 0.88);

  ring(P.Support, 0.59, 0.11, -0.35);
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI * 2) / 10;
    add(P.Rollers, new BoxGeometry(0.23, 0.12, 0.12), -0.35, Math.cos(angle) * 0.59, Math.sin(angle) * 0.59);
  }

  cylinder(P.FanShaft, 0.31, 0.31, 2.2, -0.15);
  ring(P.LockPlate, 0.4, 0.06, 0.54);
  ring(P.RetainingRing, 0.43, 0.05, 0.65);
  cylinder(P.FanHub, 0.72, 0.72, 0.5, 0.35);
  radial(P.FanBlade, 20, [0.22, 1.45, 0.32], 0.55, 1.43, 0.45);
  ring(P.Spacer, 0.78, 0.07, 0.67);
  ring(P.Lockring, 0.78, 0.045, 0.78);
  cylinder(P.InletCone, 0.11, 0.65, 0.8, 1.1);
  cylinder(P.InletConeCover, 0.16, 0.16, 0.09, 1.53);

  return root;
}
