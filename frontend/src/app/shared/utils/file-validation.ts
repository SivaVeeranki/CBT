/**
 * Client-side checks for files chosen for upload. The API validates again
 * (extension allow-list and file signature); these only give faster feedback.
 */

/** Translation keys of the possible problems, so callers can show them. */
export type FileProblem = 'This file type is not allowed.' | 'File is too large. Maximum size is';

/**
 * Returns the first problem with `files`, or null when all are acceptable.
 *
 * @param accept Comma separated extensions, e.g. ".pdf,.docx".
 * @param maxSizeMb Largest size allowed for one file.
 */
export function findFileProblem(files: readonly File[], accept: string, maxSizeMb: number): FileProblem | null {
  const allowed = accept.split(',').map((extension) => extension.trim().toLowerCase());
  for (const file of files) {
    const dot = file.name.lastIndexOf('.');
    const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
    if (!allowed.includes(extension)) {
      return 'This file type is not allowed.';
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      return 'File is too large. Maximum size is';
    }
  }
  return null;
}
