import { TrainingStep, countForMode, pad2, stepsForMode } from './training.models';

function step(id: number, mode: TrainingStep['mode'], sequenceNo: number, isEnabled = true): TrainingStep {
  return {
    id,
    mode,
    sequenceNo,
    isEnabled,
    partId: null,
    partName: `Part ${id}`,
    description: null,
    partLocation: null,
    procedureHtml: null,
    annotation: null,
    modelNodeName: null,
    modelAsset: null,
    attachments: [],
  };
}

describe('training models', () => {
  const steps = [step(1, 'Assembly', 2), step(2, 'Assembly', 1), step(3, 'Assembly', 3, false), step(4, 'Disassembly', 1)];

  it('returns the steps of one mode in sequence order', () => {
    expect(stepsForMode(steps, 'Assembly', false).map((s) => s.id)).toEqual([2, 1, 3]);
  });

  it('can leave out disabled steps', () => {
    expect(stepsForMode(steps, 'Assembly', true).map((s) => s.id)).toEqual([2, 1]);
  });

  it('reads the counter of a mode', () => {
    expect(countForMode({ partIdentification: 4, assembly: 5, disassembly: 6 }, 'Disassembly')).toBe(6);
  });

  it('pads step numbers to two digits', () => {
    expect(pad2(3)).toBe('03');
    expect(pad2(14)).toBe('14');
  });
});
