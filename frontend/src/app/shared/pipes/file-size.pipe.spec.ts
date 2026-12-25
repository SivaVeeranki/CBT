import { FileSizePipe } from './file-size.pipe';

describe('FileSizePipe', () => {
  const pipe = new FileSizePipe();

  it('formats sizes with a sensible unit', () => {
    expect(pipe.transform(512)).toBe('512 B');
    expect(pipe.transform(1536)).toBe('1.5 KB');
    expect(pipe.transform(25 * 1024 * 1024)).toBe('25 MB');
  });

  it('returns an empty string for missing values', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});
