import { Inject, Injectable } from '@nestjs/common';
import {
  forbidden,
  notFound,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import { CartOwnerType } from '../../../cart/domain/cart';
import { ReleaseInventoryReservationUseCase } from '../../../inventory/application/use-cases/release-inventory-reservation.use-case';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../../../orders/application/ports/order-repository.port';
import {
  PAYMENT_TRANSACTION_REPOSITORY_PORT,
  type PaymentTransactionRepositoryPort,
} from '../ports/payment-transaction-repository.port';

export interface ClosePaymentAttemptInput {
  orderId: string;
  attemptNumber: 1 | 2 | 3;
  ownerId: string;
  ownerType: CartOwnerType;
}

export interface ClosePaymentAttemptOutput {
  cancelledOrder: boolean;
  releasedReservation: boolean;
}

@Injectable()
export class ClosePaymentAttemptUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
    private readonly releaseInventory: ReleaseInventoryReservationUseCase,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: ClosePaymentAttemptInput,
  ): Promise<Result<ClosePaymentAttemptOutput, AppError>> {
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

    if (!transaction.isPending()) {
      return ok({ cancelledOrder: false, releasedReservation: false });
    }

    const now = this.clock.now();
    transaction.reject(now, true);
    await this.transactionRepository.save(transaction);

    if (input.attemptNumber === 3) {
      order.cancel(now);
      await this.orderRepository.save(order);
      await this.releaseInventory.execute({ orderId: order.id! });
      return ok({ cancelledOrder: true, releasedReservation: true });
    }

    return ok({ cancelledOrder: false, releasedReservation: false });
  }
}
