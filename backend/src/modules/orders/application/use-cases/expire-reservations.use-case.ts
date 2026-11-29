import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../../shared/errors/app-error';
import { ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../ports/order-repository.port';
import { Order } from '../../domain/order';
import { ReleaseInventoryReservationUseCase } from '../../../inventory/application/use-cases/release-inventory-reservation.use-case';

export interface ExpireReservationsOutput {
  expiredCount: number;
  orders: Order[];
}

@Injectable()
export class ExpireReservationsUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    private readonly releaseInventoryUseCase: ReleaseInventoryReservationUseCase,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<Result<ExpireReservationsOutput, AppError>> {
    const now = this.clock.now();
    const pending =
      await this.orderRepository.findPendingWithExpiredReservation(now);

    const expired: Order[] = [];

    for (const order of pending) {
      if (!order.canBeReopened()) {
        continue;
      }

      const releaseResult = await this.releaseInventoryUseCase.execute({
        orderId: order.id!,
      });
      if (!releaseResult.ok) {
        continue; // Se reintentará en el siguiente ciclo
      }

      order.abandon(now);
      await this.orderRepository.save(order);
      expired.push(order);
    }

    return ok({ expiredCount: expired.length, orders: expired });
  }
}
