import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { ClockPort } from '../../../../shared/time/clock.port';
import { CartRepositoryPort } from '../../../cart/application/ports/cart-repository.port';
import { GetCartUseCase } from '../../../cart/application/use-cases/get-cart.use-case';
import { CartSummaryOutput } from '../../../cart/application/use-cases/get-cart.use-case';
import { CustomerRepositoryPort } from '../../../identity/application/ports/customer-repository.port';
import { GuestOrderTokenService } from '../services/guest-order-token.service';
import { Customer } from '../../../identity/domain/customer';
import { OrderRepositoryPort } from '../ports/order-repository.port';
import { PaymentAttemptPort } from '../ports/payment-attempt.port';
import { Order } from '../../domain/order';
import { ReserveInventoryUseCase } from '../../../inventory/application/use-cases/reserve-inventory.use-case';
import { DeliveryRepositoryPort } from '../../../deliveries/application/ports/delivery-repository.port';
import { CreateCheckoutQuoteUseCase } from './create-checkout-quote.use-case';
import { CreateOrderFromCartUseCase } from './create-order-from-cart.use-case';
import { ExpireReservationsUseCase } from './expire-reservations.use-case';
import { GetOrderStatusUseCase } from './get-order-status.use-case';
import { ReleaseInventoryReservationUseCase } from '../../../inventory/application/use-cases/release-inventory-reservation.use-case';

describe('Checkout & Orders Use Cases', () => {
  let mockGetCart: jest.Mocked<Pick<GetCartUseCase, 'execute'>>;
  let mockCartRepo: jest.Mocked<CartRepositoryPort>;
  let mockOrderRepo: jest.Mocked<OrderRepositoryPort>;
  let mockCustomerRepo: jest.Mocked<CustomerRepositoryPort>;
  let mockGuestOrderTokenService: GuestOrderTokenService;
  let mockPaymentPort: jest.Mocked<PaymentAttemptPort>;
  let mockReserve: jest.Mocked<
    Pick<ReserveInventoryUseCase, 'executeInManager'>
  >;
  let mockRelease: jest.Mocked<
    Pick<ReleaseInventoryReservationUseCase, 'execute'>
  >;
  let mockDataSource: DataSource;
  let mockConfig: ConfigService;
  let mockClock: ClockPort;
  const now = new Date('2026-11-29T12:00:00.000Z');

  const baseCart: CartSummaryOutput = {
    id: 'cart-1',
    status: 'ACTIVE',
    ownerType: 'USER',
    ownerId: 'user-1',
    items: [
      {
        productId: 'prod-1',
        sku: 'SKU-001',
        name: 'Mouse',
        productDescription: 'Mouse',
        productMainImageUrl: null,
        quantity: 2,
        currentUnitPriceCents: 50000,
        referencePriceCents: 50000,
        priceChanged: false,
        availableUnits: 10,
        isAvailable: true,
        subtotalCents: 100000,
      },
    ],
    totalItems: 2,
    subtotalCents: 100000,
    baseFeeCents: 0,
    shippingFeeCents: 0,
    totalCents: 100000,
    hasShippingCost: false,
    hasBaseCharges: false,
  };

  const validInput = {
    ownerId: 'user-1',
    ownerType: 'USER' as const,
    customerFullName: 'Juan Pérez',
    customerEmail: 'juan@example.com',
    customerPhone: '+573001234567',
    shippingAddressLine: 'Calle 100 # 15-20',
    shippingCity: 'Bogotá',
    shippingRegion: 'Cundinamarca',
  };

  beforeEach(() => {
    mockClock = { now: () => now };
    mockGetCart = {
      execute: jest.fn().mockResolvedValue({ ok: true, value: baseCart }),
    };
    mockCartRepo = {
      findById: jest.fn(),
      findActiveByOwner: jest.fn(),
      findActiveByUser: jest.fn(),
      findActiveByGuest: jest.fn(),
      save: jest.fn().mockImplementation(async (c) => c),
      deleteItem: jest.fn(),
    };
    mockOrderRepo = {
      findById: jest.fn(),
      findByCode: jest.fn(),
      findByOwner: jest.fn(),
      findPendingWithExpiredReservation: jest.fn(),
      save: jest.fn().mockImplementation(async (o: Order) => {
        const copy = new Order({
          ...o,
          id: o.id ?? 'order-1',
        });
        return copy;
      }),
      saveItems: jest.fn(),
    };
    mockCustomerRepo = {
      findById: jest.fn(),
      save: jest.fn().mockImplementation(async (c: Customer) => c),
    };
    mockGuestOrderTokenService = {
      generate: jest.fn().mockReturnValue('guest-order-token'),
    } as unknown as GuestOrderTokenService;
    mockPaymentPort = {
      createAttempt: jest.fn().mockResolvedValue({
        id: 'attempt-1',
        orderId: 'order-1',
        attemptNumber: 1,
        reference: 'ORD-20261129-0001-1-1',
        status: 'PENDING',
      }),
    };
    mockReserve = { executeInManager: jest.fn().mockResolvedValue({}) };
    mockRelease = {
      execute: jest.fn().mockResolvedValue({ ok: true, value: {} }),
    };

    mockDataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: unknown) => unknown) => cb({})),
    } as unknown as DataSource;

    mockConfig = {
      get: jest.fn().mockImplementation((_key: string, def?: unknown) => def),
    } as unknown as ConfigService;
  });

  function buildUseCase() {
    const quoteUseCase = new CreateCheckoutQuoteUseCase(
      mockGetCart as unknown as GetCartUseCase,
    );
    const createOrder = new CreateOrderFromCartUseCase(
      mockCartRepo,
      mockOrderRepo,
      mockCustomerRepo,
      mockGuestOrderTokenService,
      mockClock,
      quoteUseCase,
      mockReserve as unknown as ReserveInventoryUseCase,
      mockDataSource,
      mockConfig,
    );
    return { quoteUseCase, createOrder };
  }

  it('cotización rechaza carrito vacío con CART_EMPTY', async () => {
    mockGetCart.execute.mockResolvedValue({
      ok: true,
      value: { ...baseCart, items: [], totalItems: 0, subtotalCents: 0 },
    });

    const { quoteUseCase } = buildUseCase();
    const result = await quoteUseCase.execute({
      ownerId: 'user-1',
      ownerType: 'USER',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('CART_EMPTY');
  });

  it('cotización detecta cambio de precio y SKUs bloqueados', async () => {
    mockGetCart.execute.mockResolvedValue({
      ok: true,
      value: {
        ...baseCart,
        items: [
          {
            ...baseCart.items[0],
            priceChanged: true,
            isAvailable: false,
            sku: 'SKU-BLOCKED',
          },
        ],
      },
    });

    const { quoteUseCase } = buildUseCase();
    const result = await quoteUseCase.execute({
      ownerId: 'user-1',
      ownerType: 'USER',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.priceChanged).toBe(true);
      expect(result.value.blockedSkus).toEqual(['SKU-BLOCKED']);
      expect(result.value.canCheckout).toBe(false);
    }
  });

  it('rechaza con 409 PRICE_CONFIRMATION_REQUIRED si cambió el precio y no hay confirmación', async () => {
    mockGetCart.execute.mockResolvedValue({
      ok: true,
      value: {
        ...baseCart,
        items: [{ ...baseCart.items[0], priceChanged: true }],
      },
    });

    const { createOrder } = buildUseCase();
    const result = await createOrder.execute(validInput);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PRICE_CONFIRMATION_REQUIRED');
      expect(result.error.statusCode).toBe(409);
    }
    expect(mockOrderRepo.save).not.toHaveBeenCalled();
  });

  it('crea orden con snapshot, carrito CHECKOUT y reserva; sin intento de pago inicial', async () => {
    const cart = {
      markAsCheckout: jest.fn(),
    };
    mockCartRepo.findActiveByOwner.mockResolvedValue(cart as never);

    const { createOrder } = buildUseCase();
    const result = await createOrder.execute({
      ...validInput,
      confirmPrice: true,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.order.status).toBe('PENDING_PAYMENT');
      expect(result.value.order.subtotalCents).toBe(100000);
      expect(result.value.order.customerFullName).toBe('Juan Pérez');
      expect(result.value.order.shippingAddressLine).toBe('Calle 100 # 15-20');
      expect(result.value.guestOrderToken).toBeNull();
      expect(result.value).not.toHaveProperty('paymentAttempt');
    }
    expect(mockOrderRepo.saveItems).toHaveBeenCalled();
    expect(mockReserve.executeInManager).toHaveBeenCalled();
    expect(cart.markAsCheckout).toHaveBeenCalled();
    expect(mockPaymentPort.createAttempt).not.toHaveBeenCalled();
  });

  it('(expiración) libera reserva y marca orden ABANDONED', async () => {
    const expiredOrder = new Order({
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
      status: 'PENDING_PAYMENT',
      subtotalCents: 100000,
      reservationExpiresAt: new Date(now.getTime() - 60_000),
    });

    mockOrderRepo.findPendingWithExpiredReservation.mockResolvedValue([
      expiredOrder,
    ]);

    const useCase = new ExpireReservationsUseCase(
      mockOrderRepo,
      mockRelease as unknown as ReleaseInventoryReservationUseCase,
      mockClock,
    );

    const result = await useCase.execute();

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.expiredCount).toBe(1);
    expect(expiredOrder.status).toBe('ABANDONED');
    expect(mockRelease.execute).toHaveBeenCalled();
    expect(mockOrderRepo.save).toHaveBeenCalledWith(expiredOrder);
  });

  it('consulta de estado respeta propiedad del recurso', async () => {
    const order = new Order({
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
      status: 'PENDING_PAYMENT',
      subtotalCents: 100000,
    });

    mockOrderRepo.findById.mockResolvedValue(order);
    const useCase = new GetOrderStatusUseCase(
      mockOrderRepo,
      {
        findById: jest.fn(),
        findByOrderId: jest.fn().mockResolvedValue(null),
        findDue: jest.fn(),
        save: jest.fn(),
      } as unknown as DeliveryRepositoryPort,
      mockConfig,
    );

    const own = await useCase.execute({
      orderId: 'order-1',
      ownerId: 'user-1',
      ownerType: 'USER',
    });
    expect(own.ok).toBe(true);

    const other = await useCase.execute({
      orderId: 'order-1',
      ownerId: 'user-2',
      ownerType: 'USER',
    });
    expect(other.ok).toBe(false);
    if (!other.ok) expect(other.error.code).toBe('ORDER_FORBIDDEN');
  });
});
