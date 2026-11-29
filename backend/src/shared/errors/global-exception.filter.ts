import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import { Response } from 'express';
import { AppError } from './app-error';
import {
  genericInternalError,
  HttpErrorBody,
  statusToCode,
  toHttpError,
} from './http-error.mapper';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof AppError) {
      response.status(exception.statusCode).json(toHttpError(exception));
      return;
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      response.status(statusCode).json(mapHttpException(exception, statusCode));
      return;
    }

    response.status(500).json(genericInternalError());
  }
}

function mapHttpException(
  exception: HttpException,
  statusCode: number,
): HttpErrorBody {
  const raw = exception.getResponse();
  const details = extractDetails(raw);

  return {
    code: statusToCode(statusCode),
    message: extractMessage(raw, statusCode),
    details,
  };
}

function extractMessage(raw: unknown, statusCode: number): string {
  if (typeof raw === 'string') {
    return sanitize(raw);
  }

  if (isRecord(raw) && typeof raw.message === 'string') {
    return sanitize(raw.message);
  }

  if (isRecord(raw) && Array.isArray(raw.message)) {
    return 'Solicitud inválida';
  }

  return statusToCode(statusCode);
}

function extractDetails(raw: unknown): Record<string, unknown> {
  if (!isRecord(raw)) {
    return {};
  }

  if (Array.isArray(raw.message)) {
    return {
      fields: raw.message.map((item) => sanitize(String(item))),
    };
  }

  return {};
}

function sanitize(value: string): string {
  return value
    .replace(/bearer\s+[a-z0-9._~+/-]+=*/gi, '[redacted]')
    .replace(/\$argon2id\$\S+/gi, '[redacted]')
    .replace(
      /(secret|token|password|authorization)\s*[:=]\s*\S+/gi,
      '$1=[redacted]',
    );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
