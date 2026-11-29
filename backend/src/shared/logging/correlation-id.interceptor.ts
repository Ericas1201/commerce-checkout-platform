import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Observable } from 'rxjs';
import { Request, Response } from 'express';

const SAFE_CORRELATION_ID = /^[A-Za-z0-9_-]{8,64}$/;

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const correlationId = resolveCorrelationId(
      request.header('x-correlation-id'),
    );

    response.setHeader('x-correlation-id', correlationId);

    return next.handle();
  }
}

export function resolveCorrelationId(header: string | undefined): string {
  if (header && SAFE_CORRELATION_ID.test(header)) {
    return header;
  }

  return randomUUID();
}
