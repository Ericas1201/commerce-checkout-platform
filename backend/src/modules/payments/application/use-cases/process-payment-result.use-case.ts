import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../../shared/errors/app-error';
import { ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  CATALOG_REPOSITORY_PORT,
  type CatalogRepositoryPort,
} from '../../../catalog/application/ports/catalog-repository.port';
import {
  INVENTORY_REPOSITORY_PORT,
  type InventoryRepositoryPort,
} from '../../../inventory/application/ports/inventory-repository.port';
import {
  INVENTORY_RESERVATION_REPOSITORY_PORT,
  type InventoryReservationRepositoryPort,
} from '../../../inventory/application/ports/inventory-reservation-repository.port';
import { ConfirmOrDeductInventoryUseCase } from '../../../inventory/application/use-cases/confirm-or-deduct-inventory.use-case';
import { ReleaseInventoryReservationUseCase } from '../../../inventory/application/use-cases/release-inventory-reservation.use-case';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../../../orders/application/ports/order-repository.port';
import { Order } from '../../../orders/domain/order';
import {
  DELIVERY_CREATION_PORT,
  type DeliveryCreationPort,
} from '../ports/delivery-creation.port';
import {
  PAYMENT_TRANSACTION_REPOSITORY_PORT,
  type PaymentTransactionRepositoryPort,
} from '../ports/payment-transaction-repository.port';
import { PaymentTransaction } from '../../domain/payment-transaction';
import { PaymentProviderEventStatus } from '../ports/payment-gateway.port';

export interface ProcessPaymentResultInput {
  reference: string;
  status: PaymentProviderEventStatus;
  paymentProviderTransactionId?: string;
  amountInCents?: number;
}

export interface ProcessPaymentResultOutput {
  processed: boolean;
  reason?: 'TRANSACTION_NOT_FOUND' | 'NO_EFFECT' | 'PROCESSED';
  order?: Order;
  transaction?: PaymentTransaction;
}

@Injectable()
export class ProcessPaymentResultUseCase {
  constructor(
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(CATALOG_REPOSITORY_PORT)
    private readonly catalogRepository: CatalogRepositoryPort,
    @Inject(INVENTORY_REPOSITORY_PORT)
    private readonly inventoryRepository: InventoryRepositoryPort,
    @Inject(INVENTORY_RESERVATION_REPOSITORY_PORT)
    private readonly reservationRepository: InventoryReservationRepositoryPort,
    @Inject(DELIVERY_CREATION_PORT)
    private readonly deliveryCreation: DeliveryCreationPort,
    private readonly confirmInventory: ConfirmOrDeductInventoryUseCase,
    private readonly releaseInventory: ReleaseInventoryReservationUseCase,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: ProcessPaymentResultInput,
  ): Promise<Result<ProcessPaymentResultOutput, AppError>> {
    const transaction = await this.transactionRepository.findByReference(
      input.reference,
    );

    if (!transaction) {
      return ok({ processed: false, reason: 'TRANSACTION_NOT_FOUND' });
    }

    if (
      input.amountInCents !== undefined &&
      input.amountInCents !== transaction.amountCents
    ) {
      return ok({ processed: false, reason: 'NO_EFFECT' });
    }

    if (
      input.paymentProviderTransactionId &&
      !transaction.paymentProviderTransactionId
    ) {
      transaction.setPaymentProviderTransactionId(
        input.paymentProviderTransactionId,
      );
    }

    const order = await this.orderRepository.findById(transaction.orderId);
    if (!order) {
      return ok({
        processed: false,
        reason: 'TRANSACTION_NOT_FOUND',
        transaction,
      });
    }

    const now = this.clock.now();

    if (input.status === 'PENDING') {
      transaction.markVerified(now);
      await this.transactionRepository.save(transaction);
      return ok({ processed: false, reason: 'NO_EFFECT', transaction, order });
    }

    if (input.status === 'DECLINED' || input.status === 'ERROR') {
      if (transaction.status !== 'PENDING') {
        return ok({
          processed: false,
          reason: 'NO_EFFECT',
          transaction,
          order,
        });
      }

      transaction.reject(now);
      await this.transactionRepository.save(transaction);

      const allTransactions = await this.transactionRepository.findByOrderId(
        order.id!,
      );
      const rejectedCount = allTransactions.filter(
        (tx) => tx.status === 'REJECTED',
      ).length;

      if (rejectedCount >= 3 && order.status !== 'CANCELLED') {
        order.cancel(now);
        await this.orderRepository.save(order);
        await this.releaseInventory.execute({ orderId: order.id! });
      }

      return ok({ processed: true, reason: 'PROCESSED', transaction, order });
    }

    if (input.status === 'VOIDED') {
      if (transaction.status === 'CANCELLED' && order.status === 'CANCELLED') {
        return ok({
          processed: false,
          reason: 'NO_EFFECT',
          transaction,
          order,
        });
      }

      if (transaction.status !== 'CANCELLED') {
        transaction.cancel(now);
        await this.transactionRepository.save(transaction);
      }
      if (order.status !== 'CANCELLED') {
        order.cancel(now);
        await this.orderRepository.save(order);
        await this.releaseInventory.execute({ orderId: order.id! });
      }

      return ok({ processed: true, reason: 'PROCESSED', transaction, order });
    }

    // APPROVED
    if (transaction.status === 'APPROVED' && order.status === 'ACCEPTED') {
      return ok({ processed: false, reason: 'NO_EFFECT', transaction, order });
    }

    if (order.status !== 'PENDING_PAYMENT' && order.status !== 'ABANDONED') {
      return ok({ processed: false, reason: 'NO_EFFECT', transaction, order });
    }

    if (order.inventoryDeductedAt) {
      transaction.approve(now);
      await this.transactionRepository.save(transaction);
      order.accept(now);
      await this.orderRepository.save(order);
      return ok({ processed: true, reason: 'PROCESSED', transaction, order });
    }

    const productIds = order.items.map((item) => item.productId);
    const products = await this.catalogRepository.findByIds(productIds);
    const inventories =
      await this.inventoryRepository.findByProductIds(productIds);
    const reservation = await this.reservationRepository.findByOrderId(
      order.id!,
    );

    const productMap = new Map(products.map((p) => [p.id, p]));
    const inventoryMap = new Map(
      inventories.map((inv) => [inv.productId, inv]),
    );

    const unavailableSkus: string[] = [];

    for (const item of order.items) {
      const product = productMap.get(item.productId);
      const inv = inventoryMap.get(item.productId);
      let availableUnits = inv ? inv.available : 0;

      // La reserva propia activa no debe contar como stock ajeno
      if (reservation?.isActive() && !reservation.isExpired(now)) {
        const ownItem = reservation.items.find(
          (r) => r.productId === item.productId,
        );
        if (ownItem) {
          availableUnits += ownItem.quantity;
        }
      }

      if (!product || !product.isAvailable || availableUnits < item.quantity) {
        unavailableSkus.push(product?.sku.value ?? item.sku);
      }
    }

    transaction.approve(now);
    await this.transactionRepository.save(transaction);

    order.accept(now);

    if (unavailableSkus.length > 0) {
      order.setUnavailableSkus(unavailableSkus);
      await this.orderRepository.save(order);
      return ok({ processed: true, reason: 'PROCESSED', transaction, order });
    }

    if (reservation?.isActive()) {
      const deductResult = await this.confirmInventory.execute({
        orderId: order.id!,
      });
      if (!deductResult.ok) {
        return ok({
          processed: false,
          reason: 'NO_EFFECT',
          transaction,
          order,
        });
      }
    }

    order.markInventoryDeducted(now);
    await this.orderRepository.save(order);
    await this.deliveryCreation.createForAcceptedOrder(order);

    return ok({ processed: true, reason: 'PROCESSED', transaction, order });
  }
}
