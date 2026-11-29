import { Inject, Injectable } from '@nestjs/common';
import {
  notFound,
  unprocessable,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../../../orders/application/ports/order-repository.port';
import {
  DELIVERY_REPOSITORY_PORT,
  type DeliveryRepositoryPort,
} from '../ports/delivery-repository.port';
import { Delivery } from '../../domain/delivery';

export interface CreateDeliveryInput {
  orderId: string;
}

@Injectable()
export class CreateDeliveryUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(DELIVERY_REPOSITORY_PORT)
    private readonly deliveryRepository: DeliveryRepositoryPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: CreateDeliveryInput,
  ): Promise<Result<Delivery, AppError>> {
    const existing = await this.deliveryRepository.findByOrderId(input.orderId);
    if (existing) {
      return ok(existing); // Idempotente: una entrega por orden
    }

    const order = await this.orderRepository.findById(input.orderId);
    if (!order) {
      return err(notFound('ORDER_NOT_FOUND', 'La orden no existe.'));
    }

    if (order.status !== 'ACCEPTED' || !order.inventoryDeductedAt) {
      return err(
        unprocessable(
          'DELIVERY_NOT_ELIGIBLE',
          'La orden debe estar ACCEPTED con inventario descontado para crear la entrega.',
        ),
      );
    }

    if (order.unavailableSkus.length > 0) {
      return err(
        unprocessable(
          'DELIVERY_NO_STOCK',
          'No se crea entrega automática cuando faltan SKU por stock.',
        ),
      );
    }

    const now = this.clock.now();
    const delivery = new Delivery({
      orderId: order.id!,
      status: 'PREPARING',
      recipientName: order.customerFullName,
      phone: order.customerPhone,
      addressLine: order.shippingAddressLine,
      city: order.shippingCity,
      region: order.shippingRegion,
      nextTransitionAt: new Date(now.getTime() + 30 * 60 * 1000),
      createdAt: now,
      updatedAt: now,
    });

    return ok(await this.deliveryRepository.save(delivery));
  }
}
