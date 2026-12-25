/** RFC 9457 problem details as returned by the API's exception handler. */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errors?: Record<string, string[]>;
}

/** Best human-readable message from an API error body. */
export function problemMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') {
    return fallback;
  }
  const problem = body as ProblemDetails;
  const firstError = problem.errors ? Object.values(problem.errors).flat()[0] : undefined;
  return firstError ?? problem.detail ?? problem.title ?? fallback;
}
