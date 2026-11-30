import { Inject, Injectable } from '@nestjs/common';
import { unauthorized, AppError } from '../../../../shared/errors/app-error';
import { err, Result } from '../../../../shared/result/result';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../ports/order-repository.port';
import {
  GetOrderStatusUseCase,
  OrderStatusOutput,
} from '../use-cases/get-order-status.use-case';
import { GuestOrderTokenService } from './guest-order-token.service';

@Injectable()
export class GetGuestOrderByTokenUseCase {
  constructor(
    private readonly tokenService: GuestOrderTokenService,
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    private readonly getOrderStatus: GetOrderStatusUseCase,
  ) {}

  async execute(token: string): Promise<Result<OrderStatusOutput, AppError>> {
    const payload = this.tokenService.verify(token);
    if (!payload) {
      return err(
        unauthorized(
          'INVALID_GUEST_ORDER_TOKEN',
          'El enlace de compra no es válido o expiró.',
        ),
      );
    }

    const order = await this.orderRepository.findById(payload.orderId);
    if (!order || !order.guestAccessExpiresAt) {
      return err(
        unauthorized(
          'INVALID_GUEST_ORDER_TOKEN',
          'El enlace de compra no es válido.',
        ),
      );
    }

    if (order.guestAccessExpiresAt.getTime() !== payload.expiresAt.getTime()) {
      return err(
        unauthorized(
          'INVALID_GUEST_ORDER_TOKEN',
          'El enlace de compra no coincide.',
        ),
      );
    }

    return this.getOrderStatus.execute({
      orderId: order.id!,
      ownerId: order.ownerId,
      ownerType: 'GUEST',
    });
  }
}
