import { Injectable } from '@nestjs/common';
import { DeliveryCreationPort } from '../../../payments/application/ports/delivery-creation.port';
import { CreateDeliveryUseCase } from '../../application/use-cases/create-delivery.use-case';
import { Order } from '../../../orders/domain/order';

@Injectable()
export class DeliveryCreationAdapter implements DeliveryCreationPort {
  constructor(private readonly createDelivery: CreateDeliveryUseCase) {}

  async createForAcceptedOrder(order: Order): Promise<void> {
    if (
      order.status !== 'ACCEPTED' ||
      !order.inventoryDeductedAt ||
      order.unavailableSkus.length > 0
    ) {
      return;
    }

    // La creación es idempotente y no bloquea el resultado del pago
    await this.createDelivery.execute({ orderId: order.id! });
  }
}
