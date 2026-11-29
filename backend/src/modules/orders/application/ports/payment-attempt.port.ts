import { EntityManager } from 'typeorm';

export const PAYMENT_ATTEMPT_PORT = Symbol('PAYMENT_ATTEMPT_PORT');

export interface PaymentAttemptInput {
  orderId: string;
  orderCode: string;
  amountInCents: number;
  currency: 'COP';
  attemptNumber: 1 | 2 | 3;
}

export interface PaymentAttemptOutput {
  id: string;
  orderId: string;
  attemptNumber: number;
  reference: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  widgetParameters?: Record<string, unknown>;
}

export interface PaymentAttemptPort {
  createAttempt(
    input: PaymentAttemptInput,
    manager?: EntityManager,
  ): Promise<PaymentAttemptOutput>;
}
