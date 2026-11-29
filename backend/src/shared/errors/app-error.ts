export class AppError {
  constructor(
    readonly code: string,
    readonly message: string,
    readonly statusCode: number,
    readonly details: Record<string, unknown> = {},
  ) {}
}

export function unauthorized(
  code = 'UNAUTHORIZED',
  message = 'No autorizado',
  details: Record<string, unknown> = {},
): AppError {
  return new AppError(code, message, 401, details);
}

export function forbidden(
  code = 'FORBIDDEN',
  message = 'Prohibido',
  details: Record<string, unknown> = {},
): AppError {
  return new AppError(code, message, 403, details);
}

export function notFound(
  code = 'NOT_FOUND',
  message = 'No encontrado',
  details: Record<string, unknown> = {},
): AppError {
  return new AppError(code, message, 404, details);
}

export function conflict(
  code = 'CONFLICT',
  message = 'Conflicto',
  details: Record<string, unknown> = {},
): AppError {
  return new AppError(code, message, 409, details);
}

export function unprocessable(
  code = 'UNPROCESSABLE',
  message = 'No procesable',
  details: Record<string, unknown> = {},
): AppError {
  return new AppError(code, message, 422, details);
}
