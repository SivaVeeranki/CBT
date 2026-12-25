import { problemMessage } from './problem-details';

describe('problemMessage', () => {
  it('prefers the first validation error', () => {
    expect(problemMessage({ title: 'Invalid', errors: { Title: ['Title is required.'] } }, 'x')).toBe('Title is required.');
  });

  it('falls back to detail, then title', () => {
    expect(problemMessage({ title: 'Conflict', detail: 'Add steps to both procedures before publishing.' }, 'x')).toBe(
      'Add steps to both procedures before publishing.',
    );
    expect(problemMessage({ title: 'Not found' }, 'x')).toBe('Not found');
  });

  it('uses the fallback for bodies that are not problem details', () => {
    expect(problemMessage(new Blob(), 'fallback')).toBe('fallback');
    expect(problemMessage(null, 'fallback')).toBe('fallback');
  });
});
