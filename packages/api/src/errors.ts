/** Errors surfaced to apps. Raw database messages are kept out of the UI. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string | undefined,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface PostgrestLikeError {
  message: string;
  code?: string;
}

/**
 * A short code that is safe to show in the UI. Raw messages can contain table
 * names or other database details, so they are never shown.
 */
export function errorCode(e: unknown): string {
  if (e instanceof ApiError) return e.code ?? 'unknown';
  if (e instanceof TypeError) return 'network'; // fetch failed (offline, DNS, CORS)
  return 'unknown';
}

/** UI line: "<what> (오류 코드: <code>)". */
export function errorText(what: string, e: unknown): string {
  return `${what} (오류 코드: ${errorCode(e)})`;
}

export function unwrap<T>(result: { data: T | null; error: PostgrestLikeError | null }): T {
  if (result.error) {
    throw new ApiError(result.error.message, result.error.code, result.error);
  }
  return result.data as T;
}
