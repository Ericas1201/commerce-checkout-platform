import { Inject, Injectable } from '@nestjs/common';
import { ok, Result } from '../../../../shared/result/result';
import { AppError } from '../../../../shared/errors/app-error';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  DELIVERY_REPOSITORY_PORT,
  type DeliveryRepositoryPort,
} from '../ports/delivery-repository.port';
import { Delivery } from '../../domain/delivery';

export interface AdvanceDeliveriesOutput {
  advanced: number;
  deliveries: Delivery[];
}

@Injectable()
export class AdvanceDeliveriesUseCase {
  constructor(
    @Inject(DELIVERY_REPOSITORY_PORT)
    private readonly deliveryRepository: DeliveryRepositoryPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<Result<AdvanceDeliveriesOutput, AppError>> {
    const now = this.clock.now();
    const due = await this.deliveryRepository.findDue(now);
    const advanced: Delivery[] = [];

    for (const delivery of due) {
      if (!delivery.isDue(now)) {
        continue;
      }

      if (delivery.status === 'PREPARING') {
        delivery.ship(now);
      } else if (delivery.status === 'SHIPPED') {
        delivery.deliver(now);
      } else {
        continue;
      }

      await this.deliveryRepository.save(delivery);
      advanced.push(delivery);
    }

    return ok({ advanced: advanced.length, deliveries: advanced });
  }
}
