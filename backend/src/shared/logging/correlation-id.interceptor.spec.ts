import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';
import {
  CorrelationIdInterceptor,
  resolveCorrelationId,
} from './correlation-id.interceptor';

describe('CorrelationIdInterceptor', () => {
  it('reutiliza un identificador seguro y no registra el cuerpo', () => {
    const headers: Record<string, string> = {};
    const request = {
      header: (name: string) =>
        name === 'x-correlation-id' ? 'corr-safe-1' : undefined,
      headers: { authorization: 'Bearer secret-token' },
      body: { password: 'not-logged' },
    };
    const response = {
      setHeader: (name: string, value: string) => {
        headers[name] = value;
      },
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ExecutionContext;
    const next: CallHandler = { handle: () => of({ ok: true }) };

    new CorrelationIdInterceptor().intercept(context, next).subscribe();

    expect(headers['x-correlation-id']).toBe('corr-safe-1');
    expect(JSON.stringify(headers)).not.toContain('secret-token');
    expect(JSON.stringify(headers)).not.toContain('not-logged');
  });

  it('rechaza identificadores con secretos o tokens', () => {
    expect(resolveCorrelationId('Bearer secret-token')).not.toContain('secret');
    expect(resolveCorrelationId('short')).toHaveLength(36);
    expect(resolveCorrelationId(undefined)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });
});
