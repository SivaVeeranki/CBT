import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three';

import { ENGINE_CONTEXT_OPACITY, buildEngineContext, setEngineContextFade } from './engine-context-model';

describe('buildEngineContext', () => {
  const moduleBox = new Box3(new Vector3(-1, -2, -2), new Vector3(1, 2, 2));

  it('starts at the rear face of the module and extends behind it', () => {
    const engine = buildEngineContext(moduleBox, new Vector3(1, 0, 0));
    engine.updateMatrixWorld(true);
    const box = new Box3().setFromObject(engine);

    expect(engine.position.x).toBeCloseTo(-1);
    expect(box.max.x).toBeLessThan(-1 + 0.05); // The front flange overlaps the module face slightly.
    expect(box.min.x).toBeLessThan(-3);
  });

  it('follows another assembly axis', () => {
    const engine = buildEngineContext(moduleBox, new Vector3(0, 0, 1));
    engine.updateMatrixWorld(true);
    const box = new Box3().setFromObject(engine);

    expect(engine.position.z).toBeCloseTo(-2);
    expect(box.max.z).toBeLessThan(-2 + 0.05);
  });

  it('fades in and out', () => {
    const engine = buildEngineContext(moduleBox, new Vector3(1, 0, 0));
    const material = (engine.children.find((child) => child instanceof Mesh) as Mesh).material as MeshStandardMaterial;

    setEngineContextFade(engine, 0);
    expect(engine.visible).toBe(false);

    setEngineContextFade(engine, 1);
    expect(engine.visible).toBe(true);
    expect(material.opacity).toBeCloseTo(ENGINE_CONTEXT_OPACITY);
  });
});
