import { Inject, Injectable } from '@nestjs/common';
import {
  conflict,
  forbidden,
  notFound,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CartOwnerType } from '../../../cart/domain/cart';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../../../orders/application/ports/order-repository.port';
import {
  PAYMENT_ATTEMPT_PORT,
  type PaymentAttemptOutput,
  type PaymentAttemptPort,
} from '../../../orders/application/ports/payment-attempt.port';
import {
  PAYMENT_TRANSACTION_REPOSITORY_PORT,
  type PaymentTransactionRepositoryPort,
} from '../ports/payment-transaction-repository.port';

export interface CreateInitialPaymentAttemptInput {
  orderId: string;
  ownerId: string;
  ownerType: CartOwnerType;
}

@Injectable()
export class CreateInitialPaymentAttemptUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
    @Inject(PAYMENT_ATTEMPT_PORT)
    private readonly paymentAttemptPort: PaymentAttemptPort,
  ) {}

  async execute(
    input: CreateInitialPaymentAttemptInput,
  ): Promise<Result<PaymentAttemptOutput, AppError>> {
    const order = await this.orderRepository.findById(input.orderId);
    if (!order) {
      return err(notFound('ORDER_NOT_FOUND', 'La compra no existe.'));
    }
    if (!order.isOwnedBy(input.ownerId, input.ownerType)) {
      return err(
        forbidden('ORDER_FORBIDDEN', 'La compra pertenece a otro actor.'),
      );
    }
    if (!order.canBeReopened()) {
      return err(
        conflict(
          'ORDER_NOT_REOPENABLE',
          'La compra no admite nuevos intentos.',
        ),
      );
    }

    const existing = await this.transactionRepository.findByOrderAndAttempt(
      order.id!,
      1,
    );
    if (existing) {
      return ok({
        id: existing.id!,
        orderId: existing.orderId,
        attemptNumber: existing.attemptNumber,
        reference: existing.reference,
        status: existing.status,
      });
    }

    const attempt = await this.paymentAttemptPort.createAttempt({
      orderId: order.id!,
      orderCode: order.code,
      amountInCents: order.subtotalCents,
      currency: 'COP',
      attemptNumber: 1,
    });

    return ok(attempt);
  }
}
