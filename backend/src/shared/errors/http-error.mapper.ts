import { AppError } from './app-error';

export interface HttpErrorBody {
  code: string;
  message: string;
  details: Record<string, unknown>;
}

const STATUS_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  422: 'UNPROCESSABLE',
  429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_ERROR',
};

export function toHttpError(error: AppError): HttpErrorBody {
  return {
    code: error.code,
    message: error.message,
    details: error.details,
  };
}

export function statusToCode(statusCode: number): string {
  return STATUS_CODES[statusCode] ?? 'INTERNAL_ERROR';
}

export function genericInternalError(): HttpErrorBody {
  return {
    code: 'INTERNAL_ERROR',
    message: 'Error interno',
    details: {},
  };
}
