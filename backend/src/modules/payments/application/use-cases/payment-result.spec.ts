import { ClockPort } from '../../../../shared/time/clock.port';
import { Product } from '../../../catalog/domain/product';
import { Inventory } from '../../../inventory/domain/inventory';
import { InventoryReservation } from '../../../inventory/domain/inventory-reservation';
import { Order, OrderItem } from '../../../orders/domain';
import { OrderRepositoryPort } from '../../../orders/application/ports/order-repository.port';
import { CatalogRepositoryPort } from '../../../catalog/application/ports/catalog-repository.port';
import { InventoryRepositoryPort } from '../../../inventory/application/ports/inventory-repository.port';
import { InventoryReservationRepositoryPort } from '../../../inventory/application/ports/inventory-reservation-repository.port';
import { ConfirmOrDeductInventoryUseCase } from '../../../inventory/application/use-cases/confirm-or-deduct-inventory.use-case';
import { ReleaseInventoryReservationUseCase } from '../../../inventory/application/use-cases/release-inventory-reservation.use-case';
import { PaymentTransactionRepositoryPort } from '../ports/payment-transaction-repository.port';
import { DeliveryCreationPort } from '../ports/delivery-creation.port';
import { PaymentGatewayPort } from '../ports/payment-gateway.port';
import { PaymentTransaction } from '../../domain/payment-transaction';
import { ProcessPaymentResultUseCase } from './process-payment-result.use-case';
import { ClosePaymentAttemptUseCase } from './close-payment-attempt.use-case';
import { VerifyPaymentStatusUseCase } from './verify-payment-status.use-case';

describe('Payment result processing, close and verify (T047)', () => {
  let txRepo: jest.Mocked<PaymentTransactionRepositoryPort>;
  let orderRepo: jest.Mocked<OrderRepositoryPort>;
  let catalogRepo: jest.Mocked<CatalogRepositoryPort>;
  let inventoryRepo: jest.Mocked<InventoryRepositoryPort>;
  let reservationRepo: jest.Mocked<InventoryReservationRepositoryPort>;
  let deliveryCreation: jest.Mocked<DeliveryCreationPort>;
  let confirmInventory: jest.Mocked<
    Pick<ConfirmOrDeductInventoryUseCase, 'execute'>
  >;
  let releaseInventory: jest.Mocked<
    Pick<ReleaseInventoryReservationUseCase, 'execute'>
  >;
  let gateway: jest.Mocked<PaymentGatewayPort>;
  let clock: ClockPort;
  const now = new Date('2026-11-29T12:10:00.000Z');

  function makeOrder(status: Order['status'] = 'PENDING_PAYMENT') {
    return new Order({
      id: 'order-1',
      code: 'ORD-20261129-0001-1',
      userId: 'user-1',
      customerId: 'customer-1',
      customerFullName: 'Juan Pérez',
      customerEmail: 'juan@example.com',
      customerPhone: '3001234567',
      shippingAddressLine: 'Calle 100 # 15-20',
      shippingCity: 'Bogotá',
      shippingRegion: 'Cundinamarca',
      status,
      subtotalCents: 100000,
      reservationExpiresAt: new Date('2026-11-29T12:30:00.000Z'),
      items: [
        new OrderItem({
          orderId: 'order-1',
          productId: 'prod-1',
          sku: 'SKU-001',
          productName: 'Mouse',
          productDescription: 'Mouse ergonómico',
          productMainImageUrl: null,
          quantity: 1,
          unitPriceCents: 100000,
        }),
      ],
    });
  }

  function makeTransaction(attemptNumber: 1 | 2 | 3 = 1) {
    return new PaymentTransaction({
      id: `tx-${attemptNumber}`,
      orderId: 'order-1',
      attemptNumber,
      reference: `ORD-20261129-0001-1-${attemptNumber}`,
      amountCents: 100000,
      status: 'PENDING',
    });
  }

  beforeEach(() => {
    clock = { now: () => now };
    txRepo = {
      findById: jest.fn(),
      findByOrderAndAttempt: jest.fn(),
      findByOrderId: jest.fn(),
      findPendingByOrder: jest.fn(),
      findByReference: jest.fn(),
      findByPaymentProviderTransactionId: jest.fn(),
      countByOrder: jest.fn(),
      save: jest.fn().mockImplementation(async (tx) => tx),
    };
    orderRepo = {
      findById: jest.fn().mockResolvedValue(makeOrder()),
      findByCode: jest.fn(),
      findByOwner: jest.fn(),
      findPendingWithExpiredReservation: jest.fn(),
      save: jest.fn().mockImplementation(async (o) => o),
      saveItems: jest.fn(),
    };
    catalogRepo = {
      findAll: jest.fn(),
      findBySku: jest.fn(),
      findById: jest.fn(),
      findByIds: jest.fn().mockResolvedValue([
        new Product({
          id: 'prod-1',
          sku: 'SKU-001',
          name: 'Mouse',
          description: 'Mouse ergonómico',
          priceCents: 100000,
          isAvailable: true,
        }),
      ]),
      save: jest.fn(),
    };
    inventoryRepo = {
      findByProductId: jest.fn(),
      findByProductIds: jest
        .fn()
        .mockResolvedValue([
          new Inventory({ productId: 'prod-1', onHand: 5, reserved: 1 }),
        ]),
      save: jest.fn(),
    };
    reservationRepo = {
      findById: jest.fn(),
      findByOrderId: jest.fn().mockResolvedValue(
        new InventoryReservation({
          id: 'res-1',
          orderId: 'order-1',
          status: 'ACTIVE',
          expiresAt: new Date('2026-11-29T12:30:00.000Z'),
          items: [{ reservationId: 'res-1', productId: 'prod-1', quantity: 1 }],
        }),
      ),
      findActiveExpired: jest.fn(),
      save: jest.fn(),
      saveItems: jest.fn(),
    };
    deliveryCreation = { createForAcceptedOrder: jest.fn() };
    confirmInventory = {
      execute: jest.fn().mockResolvedValue({ ok: true, value: {} }),
    };
    releaseInventory = {
      execute: jest.fn().mockResolvedValue({ ok: true, value: {} }),
    };
    gateway = {
      getClientPaymentConfig: jest.fn(),
      tokenizeCard: jest.fn(),
      createCardTransaction: jest.fn(),
      verifyWebhookSignature: jest.fn(),
      parseWebhookEvent: jest.fn(),
      getTransactionStatus: jest.fn().mockResolvedValue({
        status: 'APPROVED',
        reference: 'ORD-20261129-0001-1-1',
        transactionId: 'payment-provider-tx-1',
      }),
    };
  });

  function buildProcessor() {
    return new ProcessPaymentResultUseCase(
      txRepo,
      orderRepo,
      catalogRepo,
      inventoryRepo,
      reservationRepo,
      deliveryCreation,
      confirmInventory as unknown as ConfirmOrDeductInventoryUseCase,
      releaseInventory as unknown as ReleaseInventoryReservationUseCase,
      clock,
    );
  }

  it('APPROVED descuenta inventario una sola vez, acepta orden y crea entrega', async () => {
    const tx = makeTransaction();
    txRepo.findByReference.mockResolvedValue(tx);

    const result = await buildProcessor().execute({
      reference: tx.reference,
      status: 'APPROVED',
      paymentProviderTransactionId: 'payment-provider-tx-1',
    });

    expect(result.ok).toBe(true);
    expect(tx.status).toBe('APPROVED');
    expect(confirmInventory.execute).toHaveBeenCalled();
    expect(deliveryCreation.createForAcceptedOrder).toHaveBeenCalled();
    expect(orderRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ACCEPTED' }),
    );

    // Segundo APPROVED es idempotente
    orderRepo.findById.mockResolvedValue(makeOrder('ACCEPTED'));
    txRepo.findByReference.mockResolvedValue(tx);
    const second = await buildProcessor().execute({
      reference: tx.reference,
      status: 'APPROVED',
    });
    expect(second.ok).toBe(true);
    expect(deliveryCreation.createForAcceptedOrder).toHaveBeenCalledTimes(1);
  });

  it('APPROVED sin stock guarda unavailable_skus y no descuenta ni crea entrega', async () => {
    const tx = makeTransaction();
    txRepo.findByReference.mockResolvedValue(tx);
    reservationRepo.findByOrderId.mockResolvedValue(null);
    inventoryRepo.findByProductIds.mockResolvedValue([
      new Inventory({ productId: 'prod-1', onHand: 0, reserved: 0 }),
    ]);

    const result = await buildProcessor().execute({
      reference: tx.reference,
      status: 'APPROVED',
    });

    expect(result.ok).toBe(true);
    expect(confirmInventory.execute).not.toHaveBeenCalled();
    expect(deliveryCreation.createForAcceptedOrder).not.toHaveBeenCalled();
    expect(orderRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ unavailableSkus: ['SKU-001'] }),
    );
  });

  it('DECLINED en el tercer intento cancela orden y libera reserva', async () => {
    const tx = makeTransaction(3);
    const firstRejected = makeTransaction(1);
    firstRejected.reject(now);
    const secondRejected = makeTransaction(2);
    secondRejected.reject(now);

    txRepo.findByReference.mockResolvedValue(tx);
    txRepo.findByOrderId.mockResolvedValue([firstRejected, secondRejected, tx]);

    await buildProcessor().execute({
      reference: tx.reference,
      status: 'DECLINED',
    });

    expect(tx.status).toBe('REJECTED');
    expect(releaseInventory.execute).toHaveBeenCalled();
    expect(orderRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'CANCELLED' }),
    );
  });

  it('VOIDED cancela orden e intento y libera reserva', async () => {
    const tx = makeTransaction();
    txRepo.findByReference.mockResolvedValue(tx);

    await buildProcessor().execute({
      reference: tx.reference,
      status: 'VOIDED',
    });

    expect(tx.status).toBe('CANCELLED');
    expect(releaseInventory.execute).toHaveBeenCalled();
  });

  it('ClosePaymentAttempt rechaza inmediatamente el intento 1 sin cancelar orden', async () => {
    const tx = makeTransaction(1);
    txRepo.findByOrderAndAttempt.mockResolvedValue(tx);

    const useCase = new ClosePaymentAttemptUseCase(
      orderRepo,
      txRepo,
      releaseInventory as unknown as ReleaseInventoryReservationUseCase,
      clock,
    );

    const result = await useCase.execute({
      orderId: 'order-1',
      attemptNumber: 1,
      ownerId: 'user-1',
      ownerType: 'USER',
    });

    expect(result.ok).toBe(true);
    expect(tx.closedByCustomer).toBe(true);
    expect(tx.status).toBe('REJECTED');
    expect(releaseInventory.execute).not.toHaveBeenCalled();
  });

  it('ClosePaymentAttempt en intento 3 cancela orden y libera reserva', async () => {
    const tx = makeTransaction(3);
    txRepo.findByOrderAndAttempt.mockResolvedValue(tx);

    const useCase = new ClosePaymentAttemptUseCase(
      orderRepo,
      txRepo,
      releaseInventory as unknown as ReleaseInventoryReservationUseCase,
      clock,
    );

    const result = await useCase.execute({
      orderId: 'order-1',
      attemptNumber: 3,
      ownerId: 'user-1',
      ownerType: 'USER',
    });

    expect(result.ok).toBe(true);
    expect(releaseInventory.execute).toHaveBeenCalled();
  });

  it('VerifyPaymentStatus consulta PaymentProvider, marca verificación y aplica el mismo procesador', async () => {
    const tx = makeTransaction();
    txRepo.findByOrderAndAttempt.mockResolvedValue(tx);
    txRepo.findByReference.mockResolvedValue(tx);

    const useCase = new VerifyPaymentStatusUseCase(
      orderRepo,
      txRepo,
      gateway,
      buildProcessor(),
      clock,
    );

    const result = await useCase.execute({
      orderId: 'order-1',
      attemptNumber: 1,
      ownerId: 'user-1',
      ownerType: 'USER',
    });

    expect(result.ok).toBe(true);
    expect(gateway.getTransactionStatus).toHaveBeenCalled();
    expect(tx.lastVerifiedAt).toEqual(now);
    expect(tx.paymentProviderTransactionId).toBe('payment-provider-tx-1');
  });
});
