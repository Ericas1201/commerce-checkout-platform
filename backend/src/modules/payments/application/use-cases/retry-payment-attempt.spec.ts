import { ClockPort } from '../../../../shared/time/clock.port';
import { CartOwnerType } from '../../../cart/domain/cart';
import { Product } from '../../../catalog/domain/product';
import { Inventory } from '../../../inventory/domain/inventory';
import { Order, OrderItem } from '../../../orders/domain';
import { OrderRepositoryPort } from '../../../orders/application/ports/order-repository.port';
import { PaymentAttemptPort } from '../../../orders/application/ports/payment-attempt.port';
import { PaymentTransactionRepositoryPort } from '../ports/payment-transaction-repository.port';
import { PaymentTransaction } from '../../domain/payment-transaction';
import { CreateInitialPaymentAttemptUseCase } from './create-initial-payment-attempt.use-case';
import { RetryPaymentAttemptUseCase } from './retry-payment-attempt.use-case';
import { CatalogRepositoryPort } from '../../../catalog/application/ports/catalog-repository.port';
import { InventoryRepositoryPort } from '../../../inventory/application/ports/inventory-repository.port';

describe('Payment Attempts (T046)', () => {
  let orderRepo: jest.Mocked<OrderRepositoryPort>;
  let txRepo: jest.Mocked<PaymentTransactionRepositoryPort>;
  let catalogRepo: jest.Mocked<CatalogRepositoryPort>;
  let inventoryRepo: jest.Mocked<InventoryRepositoryPort>;
  let attemptPort: jest.Mocked<PaymentAttemptPort>;
  let clock: ClockPort;
  const now = new Date('2026-11-29T12:00:00.000Z');

  function makeOrder(
    status: Order['status'] = 'PENDING_PAYMENT',
    expiresAt = new Date('2026-11-29T12:30:00.000Z'),
  ) {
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
      reservationExpiresAt: expiresAt,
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

  beforeEach(() => {
    clock = { now: () => now };

    orderRepo = {
      findById: jest.fn().mockResolvedValue(makeOrder()),
      findByCode: jest.fn(),
      findByOwner: jest.fn(),
      findPendingWithExpiredReservation: jest.fn(),
      save: jest.fn(),
      saveItems: jest.fn(),
    };

    txRepo = {
      findById: jest.fn(),
      findByOrderAndAttempt: jest.fn(),
      findByOrderId: jest.fn().mockResolvedValue([]),
      findPendingByOrder: jest.fn(),
      findByReference: jest.fn(),
      findByPaymentProviderTransactionId: jest.fn(),
      countByOrder: jest.fn(),
      save: jest.fn(),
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
          new Inventory({ productId: 'prod-1', onHand: 10, reserved: 0 }),
        ]),
      save: jest.fn(),
    };

    attemptPort = {
      createAttempt: jest.fn().mockResolvedValue({
        id: 'tx-2',
        orderId: 'order-1',
        attemptNumber: 2,
        reference: 'ORD-20261129-0001-1-2',
        status: 'PENDING',
      }),
      verifyToken: jest.fn() as never,
      generateToken: jest.fn() as never,
    } as unknown as jest.Mocked<PaymentAttemptPort>;
  });

  const input: {
    orderId: string;
    ownerId: string;
    ownerType: CartOwnerType;
  } = {
    orderId: 'order-1',
    ownerId: 'user-1',
    ownerType: 'USER',
  };

  it('rechaza reintento si la orden no puede reabrirse', async () => {
    orderRepo.findById.mockResolvedValue(makeOrder('CANCELLED'));

    const useCase = new RetryPaymentAttemptUseCase(
      orderRepo,
      txRepo,
      catalogRepo,
      inventoryRepo,
      attemptPort,
      clock,
    );

    const result = await useCase.execute(input);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('ORDER_NOT_REOPENABLE');
  });

  it('rechaza reintento si la reserva venció', async () => {
    orderRepo.findById.mockResolvedValue(
      makeOrder('PENDING_PAYMENT', new Date('2026-11-29T11:59:00.000Z')),
    );

    const useCase = new RetryPaymentAttemptUseCase(
      orderRepo,
      txRepo,
      catalogRepo,
      inventoryRepo,
      attemptPort,
      clock,
    );

    const result = await useCase.execute(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('RESERVATION_EXPIRED');
  });

  it('rechaza si existe intento PENDING o ya hay 3 intentos', async () => {
    txRepo.findByOrderId.mockResolvedValueOnce([
      new PaymentTransaction({
        id: 'tx-1',
        orderId: 'order-1',
        attemptNumber: 1,
        reference: 'ORD-20261129-0001-1-1',
        amountCents: 100000,
        status: 'PENDING',
      }),
    ]);

    let useCase = new RetryPaymentAttemptUseCase(
      orderRepo,
      txRepo,
      catalogRepo,
      inventoryRepo,
      attemptPort,
      clock,
    );

    let result = await useCase.execute(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('ATTEMPT_STILL_PENDING');

    txRepo.findByOrderId.mockResolvedValueOnce(
      [1, 2, 3].map(
        (n) =>
          new PaymentTransaction({
            id: `tx-${n}`,
            orderId: 'order-1',
            attemptNumber: n as 1 | 2 | 3,
            reference: `ORD-20261129-0001-1-${n}`,
            amountCents: 100000,
            status: 'REJECTED',
          }),
      ),
    );

    useCase = new RetryPaymentAttemptUseCase(
      orderRepo,
      txRepo,
      catalogRepo,
      inventoryRepo,
      attemptPort,
      clock,
    );
    result = await useCase.execute(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('ATTEMPT_LIMIT_REACHED');
  });

  it('no consume intento si falta stock al revalidar', async () => {
    inventoryRepo.findByProductIds.mockResolvedValue([
      new Inventory({ productId: 'prod-1', onHand: 0, reserved: 0 }),
    ]);

    const useCase = new RetryPaymentAttemptUseCase(
      orderRepo,
      txRepo,
      catalogRepo,
      inventoryRepo,
      attemptPort,
      clock,
    );

    const result = await useCase.execute(input);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('PRODUCT_UNAVAILABLE');
    expect(attemptPort.createAttempt).not.toHaveBeenCalled();
  });

  it('crea el intento 2 con stock suficiente', async () => {
    txRepo.findByOrderId.mockResolvedValue([
      new PaymentTransaction({
        id: 'tx-1',
        orderId: 'order-1',
        attemptNumber: 1,
        reference: 'ORD-20261129-0001-1-1',
        amountCents: 100000,
        status: 'REJECTED',
      }),
    ]);

    const useCase = new RetryPaymentAttemptUseCase(
      orderRepo,
      txRepo,
      catalogRepo,
      inventoryRepo,
      attemptPort,
      clock,
    );

    const result = await useCase.execute(input);

    expect(result.ok).toBe(true);
    expect(attemptPort.createAttempt).toHaveBeenCalledWith(
      expect.objectContaining({ attemptNumber: 2 }),
    );
  });

  it('devuelve el intento inicial existente en CreateInitialPaymentAttemptUseCase', async () => {
    const existing = new PaymentTransaction({
      id: 'tx-1',
      orderId: 'order-1',
      attemptNumber: 1,
      reference: 'ORD-20261129-0001-1-1',
      amountCents: 100000,
      status: 'PENDING',
    });
    txRepo.findByOrderAndAttempt.mockResolvedValue(existing);

    const useCase = new CreateInitialPaymentAttemptUseCase(
      orderRepo,
      txRepo,
      attemptPort,
    );

    const result = await useCase.execute(input);

    expect(result.ok).toBe(true);
    expect(attemptPort.createAttempt).not.toHaveBeenCalled();
  });
});
