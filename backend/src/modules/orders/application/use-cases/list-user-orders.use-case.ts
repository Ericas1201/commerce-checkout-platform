import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../../shared/errors/app-error';
import { ok, Result } from '../../../../shared/result/result';
import { CartOwnerType } from '../../../cart/domain/cart';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../ports/order-repository.port';
import { Order } from '../../domain/order';

export interface UserOrderSummary {
  id: string;
  code: string;
  status: Order['status'];
  subtotalCents: number;
  currency: string;
  unavailableSkus: string[];
  reservationExpiresAt: Date | null;
  inventoryDeductedAt: Date | null;
  itemCount: number;
  createdAt: Date;
}

@Injectable()
export class ListUserOrdersUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
  ) {}

  async execute(input: {
    ownerId: string;
    ownerType: CartOwnerType;
  }): Promise<Result<{ orders: UserOrderSummary[] }, AppError>> {
    const orders = await this.orderRepository.findByOwner(
      input.ownerId,
      input.ownerType,
    );

    return ok({
      orders: orders.map((order) => ({
        id: order.id!,
        code: order.code,
        status: order.status,
        subtotalCents: order.subtotalCents,
        currency: order.currency,
        unavailableSkus: order.unavailableSkus,
        reservationExpiresAt: order.reservationExpiresAt,
        inventoryDeductedAt: order.inventoryDeductedAt,
        itemCount: order.items.length,
        createdAt: order.createdAt,
      })),
    });
  }
}
