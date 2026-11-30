import {
  PaymentAttemptInput,
  PaymentAttemptOutput,
  PaymentAttemptPort,
} from '../../../orders/application/ports/payment-attempt.port';
import {
  PAYMENT_TRANSACTION_REPOSITORY_PORT,
  type PaymentTransactionRepositoryPort,
} from '../../application/ports/payment-transaction-repository.port';
import { Inject, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { PaymentTransaction } from '../../domain/payment-transaction';

@Injectable()
export class PaymentProviderAttemptAdapter implements PaymentAttemptPort {
  constructor(
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
  ) {}

  async createAttempt(
    input: PaymentAttemptInput,
    manager?: EntityManager,
  ): Promise<PaymentAttemptOutput> {
    const reference = `${input.orderCode}-${input.attemptNumber}`;

    const transaction = new PaymentTransaction({
      orderId: input.orderId,
      attemptNumber: input.attemptNumber,
      reference,
      amountCents: input.amountInCents,
      currency: 'COP',
      status: 'PENDING',
    });

    const saved = await this.transactionRepository.save(transaction, manager);

    return {
      id: saved.id!,
      orderId: saved.orderId,
      attemptNumber: saved.attemptNumber,
      reference: saved.reference,
      status: saved.status,
    };
  }
}
