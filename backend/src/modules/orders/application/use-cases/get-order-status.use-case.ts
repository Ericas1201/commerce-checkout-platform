import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  forbidden,
  notFound,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { toWompiAmount } from '../../../../shared/payments/to-wompi-amount';
import { CartOwnerType } from '../../../cart/domain/cart';
import {
  DELIVERY_REPOSITORY_PORT,
  type DeliveryRepositoryPort,
} from '../../../deliveries/application/ports/delivery-repository.port';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../ports/order-repository.port';
import { Order } from '../../domain/order';

export interface GetOrderStatusInput {
  orderId: string;
  ownerId: string;
  ownerType: CartOwnerType;
}

export interface OrderStatusOutput {
  id: string;
  code: string;
  status: Order['status'];
  subtotalCents: number;
  baseFeeCents: number;
  shippingFeeCents: number;
  totalCents: number;
  currency: string;
  customerFullName: string;
  shippingAddressLine: string;
  shippingCity: string;
  shippingRegion: string;
  unavailableSkus: string[];
  reservationExpiresAt: Date | null;
  inventoryDeductedAt: Date | null;
  guestAccessExpiresAt: Date | null;
  items: Array<{
    sku: string;
    productName: string;
    productDescription: string;
    productMainImageUrl: string | null;
    quantity: number;
    unitPriceCents: number;
    subtotalCents: number;
  }>;
  attempts: unknown[];
  delivery: unknown | null;
}

@Injectable()
export class GetOrderStatusUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(DELIVERY_REPOSITORY_PORT)
    private readonly deliveryRepository: DeliveryRepositoryPort,
    private readonly configService: ConfigService,
  ) {}

  async execute(
    input: GetOrderStatusInput,
  ): Promise<Result<OrderStatusOutput, AppError>> {
    const order = await this.orderRepository.findById(input.orderId);

    if (!order) {
      return err(notFound('ORDER_NOT_FOUND', 'No se encontró la compra.'));
    }

    // Los tokens de enlace de invitado pueden usar el ID de orden como sub
    const isGuestOrderLink =
      input.ownerType === 'GUEST' && order.ownerId === input.ownerId;

    if (!isGuestOrderLink && !order.isOwnedBy(input.ownerId, input.ownerType)) {
      return err(
        forbidden('ORDER_FORBIDDEN', 'La compra pertenece a otro actor.'),
      );
    }
    const delivery = await this.deliveryRepository.findByOrderId(order.id!);

    const baseFeeCents = toWompiAmount(
      Number(this.configService.get('PAYMENT_BASE_FEE_COP', 0)),
    );
    const shippingFeeCents = toWompiAmount(
      Number(this.configService.get('PAYMENT_SHIPPING_FEE_COP', 0)),
    );

    return ok({
      id: order.id!,
      code: order.code,
      status: order.status,
      subtotalCents: order.subtotalCents,
      baseFeeCents,
      shippingFeeCents,
      totalCents: order.subtotalCents + baseFeeCents + shippingFeeCents,
      currency: order.currency,
      customerFullName: order.customerFullName,
      shippingAddressLine: order.shippingAddressLine,
      shippingCity: order.shippingCity,
      shippingRegion: order.shippingRegion,
      unavailableSkus: order.unavailableSkus,
      reservationExpiresAt: order.reservationExpiresAt,
      inventoryDeductedAt: order.inventoryDeductedAt,
      guestAccessExpiresAt: order.guestAccessExpiresAt,
      items: order.items.map((item) => ({
        sku: item.sku,
        productName: item.productName,
        productDescription: item.productDescription,
        productMainImageUrl: item.productMainImageUrl,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        subtotalCents: item.subtotalCents,
      })),
      attempts: [],
      delivery,
    });
  }
}
