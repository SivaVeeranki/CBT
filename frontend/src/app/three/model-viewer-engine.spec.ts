import { normalizeName } from './model-viewer-engine';
import { PLACEHOLDER_PARTS, buildPlaceholderFanModel } from './placeholder-fan-model';

describe('normalizeName', () => {
  it('matches part names to GLB node names regardless of case and punctuation', () => {
    // GLTFLoader turns spaces into underscores; Blender adds ".001" to duplicates.
    expect(normalizeName('Fan_Blade.001')).toBe(normalizeName('Fan Blade'));
    expect(normalizeName('BRG_1-1_5_Rollers')).toBe(normalizeName('BRG 1-1.5 Rollers'));
  });
});

describe('buildPlaceholderFanModel', () => {
  it('has one named group per seeded part, in assembly order', () => {
    const model = buildPlaceholderFanModel();
    expect(model.children.map((child) => child.name)).toEqual(PLACEHOLDER_PARTS.map((part) => part.name));
    expect(model.children.every((child) => child.children.length > 0)).toBe(true);
  });
});
