import { createHmac, timingSafeEqual } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';

export interface GuestOrderTokenPayload {
  orderId: string;
  expiresAt: Date;
}

@Injectable()
export class GuestOrderTokenService {
  private readonly secret: string;

  constructor(
    configService: ConfigService,
    @Inject(CLOCK_PORT) private readonly clock: ClockPort,
  ) {
    this.secret = configService.get<string>(
      'JWT_SECRET',
      'guest-order-link-secret',
    );
  }

  generate(payload: GuestOrderTokenPayload): string {
    const body = Buffer.from(
      JSON.stringify({
        oid: payload.orderId,
        exp: payload.expiresAt.getTime(),
      }),
    ).toString('base64url');

    return `${body}.${this.sign(body)}`;
  }

  verify(token: string): GuestOrderTokenPayload | null {
    const [body, signature] = token.split('.');
    if (!body || !signature) {
      return null;
    }

    const expected = this.sign(body);
    const providedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);

    if (
      providedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
      return null;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(body, 'base64url').toString('utf8'),
      ) as { oid?: string; exp?: number };

      if (!parsed.oid || typeof parsed.exp !== 'number') {
        return null;
      }

      const expiresAt = new Date(parsed.exp);
      if (expiresAt.getTime() <= this.clock.now().getTime()) {
        return null;
      }

      return { orderId: parsed.oid, expiresAt };
    } catch {
      return null;
    }
  }

  private sign(body: string): string {
    return createHmac('sha256', this.secret).update(body).digest('base64url');
  }
}
