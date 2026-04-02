/**
 * Error class for SDK consumers. Wraps API error responses.
 */
export class VexisApiError extends Error {
  readonly code: string;
  readonly httpStatus: number;
  readonly details?: unknown;

  constructor(code: string, message: string, httpStatus: number, details?: unknown) {
    super(message);
    this.name = 'VexisApiError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}
