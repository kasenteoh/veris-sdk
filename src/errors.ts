/**
 * Error class for SDK consumers. Wraps API error responses.
 */
export class VerisApiError extends Error {
  readonly code: string;
  readonly httpStatus: number;
  readonly details?: unknown;

  constructor(code: string, message: string, httpStatus: number, details?: unknown) {
    super(message);
    this.name = 'VerisApiError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}
