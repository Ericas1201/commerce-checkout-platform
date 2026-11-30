import {
  PaymentAttemptInput,
  PaymentAttemptOutput,
  PaymentAttemptPort,
} from '../../../orders/application/ports/payment-attempt.port';
import {
  PAYMENT_GATEWAY_PORT,
  type PaymentGatewayPort,
} from '../../application/ports/payment-gateway.port';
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
    @Inject(PAYMENT_GATEWAY_PORT)
    private readonly gateway: PaymentGatewayPort,
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
  ) {}

  async createAttempt(
    input: PaymentAttemptInput,
    manager?: EntityManager,
  ): Promise<PaymentAttemptOutput> {
    const reference = `${input.orderCode}-${input.attemptNumber}`;
    const widgetParameters = this.gateway.createWidgetParameters({
      reference,
      amountInCents: input.amountInCents,
      currency: 'COP',
    });

    const transaction = new PaymentTransaction({
      orderId: input.orderId,
      attemptNumber: input.attemptNumber,
      reference,
      amountCents: input.amountInCents,
      currency: 'COP',
      status: 'PENDING',
      integritySignature: widgetParameters.signature.integrity,
    });

    const saved = await this.transactionRepository.save(transaction, manager);

    return {
      id: saved.id!,
      orderId: saved.orderId,
      attemptNumber: saved.attemptNumber,
      reference: saved.reference,
      status: saved.status,
      widgetParameters: {
        publicKey: widgetParameters.publicKey,
        currency: widgetParameters.currency,
        amountInCents: widgetParameters.amountInCents,
        reference: widgetParameters.reference,
        signature: widgetParameters.signature,
        redirectUrl: widgetParameters.redirectUrl,
      },
    };
  }
}
