import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import {
  PaymentAttemptInput,
  PaymentAttemptOutput,
  PaymentAttemptPort,
} from '../../application/ports/payment-attempt.port';

/**
 * Implementación temporal del puerto de intentos de pago.
 * Será sustituida por el adaptador PaymentProvider Sandbox en la Fase 7.
 */
@Injectable()
export class NoopPaymentAttemptAdapter implements PaymentAttemptPort {
  async createAttempt(
    input: PaymentAttemptInput,
  ): Promise<PaymentAttemptOutput> {
    const reference = `${input.orderCode}-${input.attemptNumber}`;

    return {
      id: randomUUID(),
      orderId: input.orderId,
      attemptNumber: input.attemptNumber,
      reference,
      status: 'PENDING',
      widgetParameters: {
        reference,
        amountInCents: input.amountInCents,
        currency: input.currency,
      },
    };
  }
}
