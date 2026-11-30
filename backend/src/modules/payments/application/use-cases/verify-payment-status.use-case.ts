import { Inject, Injectable } from '@nestjs/common';
import {
  forbidden,
  notFound,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import { CartOwnerType } from '../../../cart/domain/cart';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../../../orders/application/ports/order-repository.port';
import {
  PAYMENT_GATEWAY_PORT,
  type PaymentGatewayPort,
} from '../ports/payment-gateway.port';
import {
  PAYMENT_TRANSACTION_REPOSITORY_PORT,
  type PaymentTransactionRepositoryPort,
} from '../ports/payment-transaction-repository.port';
import {
  ProcessPaymentResultOutput,
  ProcessPaymentResultUseCase,
} from './process-payment-result.use-case';

export interface VerifyPaymentStatusInput {
  orderId: string;
  attemptNumber: 1 | 2 | 3;
  ownerId: string;
  ownerType: CartOwnerType;
}

@Injectable()
export class VerifyPaymentStatusUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
    @Inject(PAYMENT_GATEWAY_PORT)
    private readonly gateway: PaymentGatewayPort,
    private readonly processor: ProcessPaymentResultUseCase,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: VerifyPaymentStatusInput,
  ): Promise<Result<ProcessPaymentResultOutput, AppError>> {
    const order = await this.orderRepository.findById(input.orderId);
    if (!order) {
      return err(notFound('ORDER_NOT_FOUND', 'La compra no existe.'));
    }
    if (!order.isOwnedBy(input.ownerId, input.ownerType)) {
      return err(
        forbidden('ORDER_FORBIDDEN', 'La compra pertenece a otro actor.'),
      );
    }

    const transaction = await this.transactionRepository.findByOrderAndAttempt(
      order.id!,
      input.attemptNumber,
    );
    if (!transaction) {
      return err(
        notFound('PAYMENT_ATTEMPT_NOT_FOUND', 'El intento de pago no existe.'),
      );
    }

    const query = await this.gateway.getTransactionStatus(
      transaction.paymentProviderTransactionId ?? transaction.reference,
    );

    if (query.status === 'NOT_FOUND') {
      return ok({ processed: false, reason: 'TRANSACTION_NOT_FOUND' });
    }

    transaction.markVerified(this.clock.now());
    if (query.transactionId && !transaction.paymentProviderTransactionId) {
      transaction.setPaymentProviderTransactionId(query.transactionId);
    }
    await this.transactionRepository.save(transaction);

    return this.processor.execute({
      reference: transaction.reference,
      status: query.status,
      paymentProviderTransactionId:
        query.transactionId ??
        transaction.paymentProviderTransactionId ??
        undefined,
      amountInCents: transaction.amountCents,
    });
  }
}
