import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../app.setup';
import { CLOCK_PORT } from '../../../shared/time/clock.port';
import { CATALOG_REPOSITORY_PORT } from '../../catalog/application/ports/catalog-repository.port';
import { Product } from '../../catalog/domain/product';
import { GUEST_SESSION_REPOSITORY_PORT } from '../../identity/application/ports/guest-session-repository.port';
import { PERMISSION_REPOSITORY_PORT } from '../../identity/application/ports/permission-repository.port';
import { TOKEN_SERVICE_PORT } from '../../identity/application/ports/token-service.port';
import { USER_REPOSITORY_PORT } from '../../identity/application/ports/user-repository.port';
import { GuestSession } from '../../identity/domain/guest-session';
import { IdentityType } from '../../identity/domain/identity-permission';
import { UserAccount } from '../../identity/domain/user-account';
import { JwtPermissionsGuard } from '../../identity/presentation/guards/jwt-permissions.guard';
import { IDENTITY_PERMISSIONS } from '../../identity/infrastructure/persistence/identity-permission.catalog';
import { INVENTORY_REPOSITORY_PORT } from '../../inventory/application/ports/inventory-repository.port';
import { Inventory } from '../../inventory/domain/inventory';
import { CART_REPOSITORY_PORT } from '../application/ports/cart-repository.port';
import { AddCartItemUseCase } from '../application/use-cases/add-cart-item.use-case';
import { GetCartUseCase } from '../application/use-cases/get-cart.use-case';
import { RemoveCartItemUseCase } from '../application/use-cases/remove-cart-item.use-case';
import { UpdateCartItemQuantityUseCase } from '../application/use-cases/update-cart-item-quantity.use-case';
import { Cart } from '../domain/cart';
import { CartController } from './controllers/cart.controller';

describe('CartController HTTP (Integration)', () => {
  let app: INestApplication;
  let carts: Map<string, Cart>;
  let inventory: Inventory;

  const product = new Product({
    id: 'prod-1',
    sku: 'PROD-001',
    name: 'Mouse',
    description: 'Mouse ergonómico',
    priceCents: 50000,
    isAvailable: true,
  });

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
    [
      'user-2',
      new UserAccount({
        id: 'user-2',
        email: 'user2@test.com',
        passwordHash: 'hash',
        fullName: 'User Two',
        phone: '7654321',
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
    carts = new Map();
    inventory = new Inventory({ productId: 'prod-1', onHand: 10, reserved: 0 });

    const tokenMapping: Record<
      string,
      { sub: string; tokenType: IdentityType }
    > = {
      'user-token': { sub: 'user-1', tokenType: 'USER' },
      'user2-token': { sub: 'user-2', tokenType: 'USER' },
      'guest-token': { sub: 'guest-1', tokenType: 'GUEST' },
    };

    const inMemoryCartRepo = {
      findById: async (id: string) => {
        for (const c of carts.values()) {
          if (c.id === id) return c;
        }
        return null;
      },
      findActiveByOwner: async (ownerId: string, ownerType: 'USER' | 'GUEST') =>
        carts.get(`${ownerType}:${ownerId}`) ?? null,
      findActiveByUser: async (userId: string) =>
        carts.get(`USER:${userId}`) ?? null,
      findActiveByGuest: async (guestSessionId: string) =>
        carts.get(`GUEST:${guestSessionId}`) ?? null,
      save: async (cart: Cart) => {
        carts.set(`${cart.ownerType}:${cart.ownerId}`, cart);
        return cart;
      },
      deleteItem: async () => undefined,
    };

    const catalogRepo = {
      findAll: jest.fn().mockResolvedValue([product]),
      findBySku: jest.fn().mockResolvedValue(product),
      findById: jest.fn().mockResolvedValue(product),
      findByIds: jest.fn().mockResolvedValue([product]),
      save: jest.fn(),
    };

    const inventoryRepo = {
      findByProductId: jest.fn().mockResolvedValue(inventory),
      findByProductIds: jest.fn().mockResolvedValue([inventory]),
      save: jest.fn(),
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
      controllers: [CartController],
      providers: [
        { provide: CART_REPOSITORY_PORT, useValue: inMemoryCartRepo },
        { provide: CATALOG_REPOSITORY_PORT, useValue: catalogRepo },
        { provide: INVENTORY_REPOSITORY_PORT, useValue: inventoryRepo },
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
        { provide: TOKEN_SERVICE_PORT, useValue: tokenService },
        {
          provide: CLOCK_PORT,
          useValue: { now: () => new Date('2026-11-29T12:00:00.000Z') },
        },
        {
          provide: require('@nestjs/config').ConfigService,
          useValue: { get: jest.fn((_k: string, d?: unknown) => d) },
        },
        JwtPermissionsGuard,
        GetCartUseCase,
        AddCartItemUseCase,
        UpdateCartItemQuantityUseCase,
        RemoveCartItemUseCase,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/cart crea y devuelve carrito vacío con CART_READ', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/cart')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    expect(res.body.totalItems).toBe(0);
    expect(res.body.subtotalCents).toBe(0);
    expect(res.body.hasShippingCost).toBe(false);
  });

  it('CRUD de carrito: agregar por SKU, actualizar cantidad y quitar línea', async () => {
    const added = await request(app.getHttpServer())
      .post('/api/cart/items')
      .set('Authorization', 'Bearer user-token')
      .send({ sku: 'PROD-001', quantity: 2 })
      .expect(200);

    expect(added.body.totalItems).toBe(2);
    expect(added.body.subtotalCents).toBe(100000);
    expect(inventory.reserved).toBe(0); // No reserva inventario al agregar

    const updated = await request(app.getHttpServer())
      .patch('/api/cart/items/prod-1')
      .set('Authorization', 'Bearer user-token')
      .send({ quantity: 3 })
      .expect(200);

    expect(updated.body.totalItems).toBe(3);
    expect(updated.body.subtotalCents).toBe(150000);

    const removed = await request(app.getHttpServer())
      .delete('/api/cart/items/prod-1')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    expect(removed.body.totalItems).toBe(0);
  });

  it('aísla el carrito entre actores distintos (USER y GUEST)', async () => {
    await request(app.getHttpServer())
      .post('/api/cart/items')
      .set('Authorization', 'Bearer user-token')
      .send({ sku: 'PROD-001', quantity: 1 })
      .expect(200);

    const otherUser = await request(app.getHttpServer())
      .get('/api/cart')
      .set('Authorization', 'Bearer user2-token')
      .expect(200);

    expect(otherUser.body.totalItems).toBe(0);

    const guest = await request(app.getHttpServer())
      .get('/api/cart')
      .set('Authorization', 'Bearer guest-token')
      .expect(200);

    expect(guest.body.totalItems).toBe(0);
  });
});
