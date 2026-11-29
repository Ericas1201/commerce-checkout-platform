import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../app.setup';
import { conflict, unprocessable } from '../../../shared/errors/app-error';
import { CLOCK_PORT } from '../../../shared/time/clock.port';
import { ok } from '../../../shared/result/result';
import { GUEST_SESSION_REPOSITORY_PORT } from '../../identity/application/ports/guest-session-repository.port';
import { PERMISSION_REPOSITORY_PORT } from '../../identity/application/ports/permission-repository.port';
import { TOKEN_SERVICE_PORT } from '../../identity/application/ports/token-service.port';
import { USER_REPOSITORY_PORT } from '../../identity/application/ports/user-repository.port';
import { GuestSession } from '../../identity/domain/guest-session';
import { IdentityType } from '../../identity/domain/identity-permission';
import { UserAccount } from '../../identity/domain/user-account';
import { IDENTITY_PERMISSIONS } from '../../identity/infrastructure/persistence/identity-permission.catalog';
import { JwtPermissionsGuard } from '../../identity/presentation/guards/jwt-permissions.guard';
import { CreateCheckoutQuoteUseCase } from '../application/use-cases/create-checkout-quote.use-case';
import { CreateOrderFromCartUseCase } from '../application/use-cases/create-order-from-cart.use-case';
import { GetOrderStatusUseCase } from '../application/use-cases/get-order-status.use-case';
import { ListUserOrdersUseCase } from '../application/use-cases/list-user-orders.use-case';
import { CheckoutController } from './controllers/checkout.controller';
import { OrdersController } from './controllers/orders.controller';

describe('Checkout & Orders Controllers HTTP (Integration)', () => {
  let app: INestApplication;
  let quoteUseCase: { execute: jest.Mock };
  let createOrderUseCase: { execute: jest.Mock };
  let getOrderStatusUseCase: { execute: jest.Mock };
  let listUserOrdersUseCase: { execute: jest.Mock };

  const usersMap = new Map<string, UserAccount>([
    [
      'user-1',
      new UserAccount({
        id: 'user-1',
        email: 'user1@test.com',
        passwordHash: 'hash',
        fullName: 'User One',
        phone: '1234567',
      }),
    ],
  ]);

  const guestSessionsMap = new Map<string, GuestSession>([
    [
      'guest-1',
      new GuestSession({
        id: 'guest-1',
        expiresAt: new Date(Date.now() + 86400000),
      }),
    ],
  ]);

  beforeEach(async () => {
    quoteUseCase = {
      execute: jest.fn().mockResolvedValue(
        ok({
          items: [],
          subtotalCents: 100000,
          totalCents: 100000,
          priceChanged: false,
          blockedSkus: [],
          canCheckout: true,
        }),
      ),
    };
    createOrderUseCase = {
      execute: jest.fn().mockResolvedValue(
        ok({
          order: { id: 'order-1', status: 'PENDING_PAYMENT' },
          paymentAttempt: { attemptNumber: 1 },
          guestOrderToken: null,
          quote: { totalCents: 100000 },
        }),
      ),
    };
    getOrderStatusUseCase = {
      execute: jest.fn().mockResolvedValue(
        ok({
          id: 'order-1',
          code: 'ORD-20261129-0001-1',
          status: 'PENDING_PAYMENT',
          subtotalCents: 100000,
          totalCents: 100000,
          unavailableSkus: [],
          attempts: [],
          delivery: null,
        }),
      ),
    };
    listUserOrdersUseCase = {
      execute: jest.fn().mockResolvedValue(ok({ orders: [] })),
    };

    const tokenMapping: Record<
      string,
      { sub: string; tokenType: IdentityType }
    > = {
      'user-token': { sub: 'user-1', tokenType: 'USER' },
      'guest-token': { sub: 'guest-1', tokenType: 'GUEST' },
    };

    const tokenService = {
      generateToken: jest.fn(),
      verifyToken: jest.fn().mockImplementation(async (token: string) => {
        const entry = tokenMapping[token];
        if (!entry) return { ok: false, error: 'INVALID_TOKEN' };
        return {
          ok: true,
          value: {
            sub: entry.sub,
            aud: 'commerce-checkout-web',
            tokenType: entry.tokenType,
            tokenVersion: 0,
          },
        };
      }),
    };

    const permissionRepo = {
      findPermissionsByType: async (type: IdentityType) =>
        IDENTITY_PERMISSIONS.filter((p) => p.identityType === type).map(
          (p) => p.permissionCode,
        ),
      hasPermission: async (type: IdentityType, code: string) =>
        IDENTITY_PERMISSIONS.some(
          (p) => p.identityType === type && p.permissionCode === code,
        ),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [CheckoutController, OrdersController],
      providers: [
        { provide: CreateCheckoutQuoteUseCase, useValue: quoteUseCase },
        { provide: CreateOrderFromCartUseCase, useValue: createOrderUseCase },
        { provide: GetOrderStatusUseCase, useValue: getOrderStatusUseCase },
        { provide: ListUserOrdersUseCase, useValue: listUserOrdersUseCase },
        { provide: TOKEN_SERVICE_PORT, useValue: tokenService },
        {
          provide: USER_REPOSITORY_PORT,
          useValue: {
            findById: async (id: string) => usersMap.get(id) ?? null,
          },
        },
        {
          provide: GUEST_SESSION_REPOSITORY_PORT,
          useValue: {
            findById: async (id: string) => guestSessionsMap.get(id) ?? null,
          },
        },
        { provide: PERMISSION_REPOSITORY_PORT, useValue: permissionRepo },
        {
          provide: CLOCK_PORT,
          useValue: { now: () => new Date('2026-11-29T12:00:00.000Z') },
        },
        JwtPermissionsGuard,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const validOrderDto = {
    customerFullName: 'Juan Pérez',
    customerEmail: 'juan@example.com',
    customerPhone: '+573001234567',
    shippingAddressLine: 'Calle 100 # 15-20',
    shippingCity: 'Bogotá',
    shippingRegion: 'Cundinamarca',
  };

  it('POST /api/checkout/quotes está protegido por CHECKOUT_CREATE', async () => {
    await request(app.getHttpServer())
      .post('/api/checkout/quotes')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    expect(quoteUseCase.execute).toHaveBeenCalledWith({
      ownerId: 'user-1',
      ownerType: 'USER',
    });
  });

  it('POST /api/checkout/orders valida DTOs de contacto y entrega (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/checkout/orders')
      .set('Authorization', 'Bearer user-token')
      .send({ ...validOrderDto, customerEmail: 'no-es-un-email' })
      .expect(400);

    expect(createOrderUseCase.execute).not.toHaveBeenCalled();
  });

  it('POST /api/checkout/orders mapea 409 PRICE_CONFIRMATION_REQUIRED y 422 PRODUCT_UNAVAILABLE', async () => {
    createOrderUseCase.execute.mockResolvedValueOnce({
      ok: false,
      error: conflict('PRICE_CONFIRMATION_REQUIRED', 'Confirme el precio'),
    });

    const priceRes = await request(app.getHttpServer())
      .post('/api/checkout/orders')
      .set('Authorization', 'Bearer user-token')
      .send(validOrderDto)
      .expect(409);

    expect(priceRes.body.code).toBe('PRICE_CONFIRMATION_REQUIRED');

    createOrderUseCase.execute.mockResolvedValueOnce({
      ok: false,
      error: unprocessable('PRODUCT_UNAVAILABLE', 'Sin stock'),
    });

    const stockRes = await request(app.getHttpServer())
      .post('/api/checkout/orders')
      .set('Authorization', 'Bearer user-token')
      .send(validOrderDto)
      .expect(422);

    expect(stockRes.body.code).toBe('PRODUCT_UNAVAILABLE');
  });

  it('POST /api/checkout/orders retorna 201 con intento -1', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/checkout/orders')
      .set('Authorization', 'Bearer user-token')
      .send(validOrderDto)
      .expect(201);

    expect(res.body.paymentAttempt.attemptNumber).toBe(1);
    expect(res.body.order.status).toBe('PENDING_PAYMENT');
  });

  it('GET /api/orders lista historial vacío y bloquea GUEST', async () => {
    const userRes = await request(app.getHttpServer())
      .get('/api/orders')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    expect(userRes.body.orders).toEqual([]);
    expect(listUserOrdersUseCase.execute).toHaveBeenCalledWith({
      ownerId: 'user-1',
      ownerType: 'USER',
    });

    await request(app.getHttpServer())
      .get('/api/orders')
      .set('Authorization', 'Bearer guest-token')
      .expect(403);
  });

  it('GET /api/orders/{orderId} permite acceso a USER y GUEST dueños de su orden', async () => {
    await request(app.getHttpServer())
      .get('/api/orders/order-1')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/orders/order-1')
      .set('Authorization', 'Bearer guest-token')
      .expect(200);

    expect(getOrderStatusUseCase.execute).toHaveBeenCalledWith({
      orderId: 'order-1',
      ownerId: 'user-1',
      ownerType: 'USER',
    });
    expect(getOrderStatusUseCase.execute).toHaveBeenCalledWith({
      orderId: 'order-1',
      ownerId: 'guest-1',
      ownerType: 'GUEST',
    });
  });
});
