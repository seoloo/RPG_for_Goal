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

export function unwrap<T>(result: { data: T | null; error: PostgrestLikeError | null }): T {
  if (result.error) {
    throw new ApiError(result.error.message, result.error.code, result.error);
  }
  return result.data as T;
}
