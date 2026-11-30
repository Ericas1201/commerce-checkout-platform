import { Inject, Injectable } from '@nestjs/common';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import { CartOwnerType } from '../../../cart/domain/cart';
import {
  CATALOG_REPOSITORY_PORT,
  type CatalogRepositoryPort,
} from '../../../catalog/application/ports/catalog-repository.port';
import {
  INVENTORY_REPOSITORY_PORT,
  type InventoryRepositoryPort,
} from '../../../inventory/application/ports/inventory-repository.port';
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

export interface RetryPaymentAttemptInput {
  orderId: string;
  ownerId: string;
  ownerType: CartOwnerType;
}

export interface UnavailableStockItem {
  sku: string;
  required: number;
  availableUnits: number;
}

@Injectable()
export class RetryPaymentAttemptUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
    @Inject(CATALOG_REPOSITORY_PORT)
    private readonly catalogRepository: CatalogRepositoryPort,
    @Inject(INVENTORY_REPOSITORY_PORT)
    private readonly inventoryRepository: InventoryRepositoryPort,
    @Inject(PAYMENT_ATTEMPT_PORT)
    private readonly paymentAttemptPort: PaymentAttemptPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: RetryPaymentAttemptInput,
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
          'La compra está abandonada, cancelada o aceptada y no puede reabrirse.',
        ),
      );
    }

    const now = this.clock.now();
    if (
      order.reservationExpiresAt &&
      order.reservationExpiresAt.getTime() <= now.getTime()
    ) {
      return err(
        conflict('RESERVATION_EXPIRED', 'La reserva de inventario venció.'),
      );
    }

    const attempts = await this.transactionRepository.findByOrderId(order.id!);
    if (attempts.length >= 3) {
      return err(
        conflict(
          'ATTEMPT_LIMIT_REACHED',
          'Ya se agotaron los 3 intentos de pago.',
        ),
      );
    }

    const pendingAttempt = attempts.find((attempt) => attempt.isPending());
    if (pendingAttempt) {
      return err(
        conflict(
          'ATTEMPT_STILL_PENDING',
          'Existe un intento de pago pendiente; verifique el estado antes de reintentar.',
        ),
      );
    }

    const productIds = order.items.map((item) => item.productId);
    const products = await this.catalogRepository.findByIds(productIds);
    const inventories =
      await this.inventoryRepository.findByProductIds(productIds);
    const productMap = new Map(products.map((p) => [p.id, p]));
    const inventoryMap = new Map(
      inventories.map((inv) => [inv.productId, inv]),
    );

    const unavailable: UnavailableStockItem[] = [];
    for (const item of order.items) {
      const product = productMap.get(item.productId);
      const inv = inventoryMap.get(item.productId);
      const availableUnits = inv ? inv.available : 0;

      if (!product || !product.isAvailable || availableUnits < item.quantity) {
        unavailable.push({
          sku: product?.sku.value ?? item.sku,
          required: item.quantity,
          availableUnits,
        });
      }
    }

    if (unavailable.length > 0) {
      return err(
        unprocessable(
          'PRODUCT_UNAVAILABLE',
          'Algunos productos no tienen stock suficiente para reintentar el pago.',
          { items: unavailable },
        ),
      );
    }

    const nextAttemptNumber = (attempts.length + 1) as 1 | 2 | 3;
    const attempt = await this.paymentAttemptPort.createAttempt({
      orderId: order.id!,
      orderCode: order.code,
      amountInCents: order.subtotalCents,
      currency: 'COP',
      attemptNumber: nextAttemptNumber,
    });

    return ok(attempt);
  }
}
