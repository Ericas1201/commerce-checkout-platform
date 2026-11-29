import { CartRepositoryPort } from '../ports/cart-repository.port';
import { GuestSessionRepositoryPort } from '../../../identity/application/ports/guest-session-repository.port';
import { TokenServicePort } from '../../../identity/application/ports/token-service.port';
import { CatalogRepositoryPort } from '../../../catalog/application/ports/catalog-repository.port';
import { InventoryRepositoryPort } from '../../../inventory/application/ports/inventory-repository.port';
import { Cart } from '../../domain/cart';
import { CartItem } from '../../domain/cart-item';
import { GuestSession } from '../../../identity/domain/guest-session';
import { Product } from '../../../catalog/domain/product';
import { Inventory } from '../../../inventory/domain/inventory';
import { ok } from '../../../../shared/result/result';
import { TransferGuestCartToUserUseCase } from './transfer-guest-cart.use-case';

describe('TransferGuestCartToUserUseCase', () => {
  let mockCartRepo: jest.Mocked<CartRepositoryPort>;
  let mockGuestRepo: jest.Mocked<GuestSessionRepositoryPort>;
  let mockTokenService: jest.Mocked<TokenServicePort>;
  let mockCatalogRepo: jest.Mocked<CatalogRepositoryPort>;
  let mockInventoryRepo: jest.Mocked<InventoryRepositoryPort>;

  const testProduct = new Product({
    id: 'prod-1',
    sku: 'PROD-001',
    name: 'Monitor 4K',
    description: 'Monitor UHD',
    priceCents: 80000000,
    isAvailable: true,
  });

  beforeEach(() => {
    mockCartRepo = {
      findById: jest.fn(),
      findActiveByOwner: jest.fn(),
      findActiveByUser: jest.fn(),
      findActiveByGuest: jest.fn(),
      save: jest.fn().mockImplementation(async (c: Cart) => c),
      deleteItem: jest.fn(),
    };

    mockGuestRepo = {
      findById: jest.fn(),
      save: jest.fn().mockImplementation(async (s: GuestSession) => s),
    };

    mockTokenService = {
      generateToken: jest.fn(),
      verifyToken: jest.fn(),
    };

    mockCatalogRepo = {
      findAll: jest.fn(),
      findBySku: jest.fn(),
      findById: jest.fn(),
      findByIds: jest.fn().mockResolvedValue([testProduct]),
      save: jest.fn(),
    };

    mockInventoryRepo = {
      findByProductId: jest.fn(),
      findByProductIds: jest
        .fn()
        .mockResolvedValue([
          new Inventory({ productId: 'prod-1', onHand: 5, reserved: 0 }),
        ]),
      save: jest.fn(),
    };
  });

  it('conserva el carrito actual si no se pasa token de invitado', async () => {
    const userCart = new Cart({
      id: 'u-cart',
      userId: 'user-1',
      status: 'ACTIVE',
    });
    mockCartRepo.findActiveByUser.mockResolvedValue(userCart);

    const useCase = new TransferGuestCartToUserUseCase(
      mockCartRepo,
      mockGuestRepo,
      mockTokenService,
      mockCatalogRepo,
      mockInventoryRepo,
    );

    const result = await useCase.execute({ userId: 'user-1' });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.transferredItems).toHaveLength(0);
      expect(result.value.cart.id).toBe('u-cart');
    }
  });

  it('conserva el carrito del usuario si el JWT de invitado está vencido o es inválido', async () => {
    const userCart = new Cart({
      id: 'u-cart',
      userId: 'user-1',
      status: 'ACTIVE',
    });
    mockCartRepo.findActiveByUser.mockResolvedValue(userCart);
    mockTokenService.verifyToken.mockResolvedValue({
      ok: false,
      error: 'EXPIRED_TOKEN',
    });

    const useCase = new TransferGuestCartToUserUseCase(
      mockCartRepo,
      mockGuestRepo,
      mockTokenService,
      mockCatalogRepo,
      mockInventoryRepo,
    );

    const result = await useCase.execute({
      userId: 'user-1',
      guestToken: 'expired.token',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.transferredItems).toHaveLength(0);
      expect(result.value.cart.id).toBe('u-cart');
    }
  });

  it('conserva el carrito del usuario si el carrito de invitado está vacío y cierra la sesión de invitado', async () => {
    const userCart = new Cart({
      id: 'u-cart',
      userId: 'user-1',
      status: 'ACTIVE',
    });
    const guestCart = new Cart({
      id: 'g-cart',
      guestSessionId: 'guest-1',
      status: 'ACTIVE',
      items: [],
    });
    const guestSession = new GuestSession({
      id: 'guest-1',
      expiresAt: new Date(Date.now() + 86400000),
    });

    mockCartRepo.findActiveByUser.mockResolvedValue(userCart);
    mockCartRepo.findActiveByGuest.mockResolvedValue(guestCart);
    mockGuestRepo.findById.mockResolvedValue(guestSession);
    mockTokenService.verifyToken.mockResolvedValue(
      ok({
        sub: 'guest-1',
        aud: 'aud',
        tokenType: 'GUEST',
        tokenVersion: 0,
      }),
    );

    const useCase = new TransferGuestCartToUserUseCase(
      mockCartRepo,
      mockGuestRepo,
      mockTokenService,
      mockCatalogRepo,
      mockInventoryRepo,
    );

    const result = await useCase.execute({
      userId: 'user-1',
      guestToken: 'valid.guest.jwt',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.transferredItems).toHaveLength(0);
      expect(result.value.cart.id).toBe('u-cart');
    }
    expect(guestSession.isClosed()).toBe(true);
  });

  it('transfiere productos, marca carrito previo como REPLACED, combina duplicados hasta disponible e informa no disponibles', async () => {
    const userCart = new Cart({
      id: 'u-cart',
      userId: 'user-1',
      status: 'ACTIVE',
      items: [
        new CartItem({
          id: 'old-item',
          cartId: 'u-cart',
          productId: 'prod-old',
          quantity: 1,
          referencePriceCents: 10000,
        }),
      ],
    });

    const guestItems = [
      new CartItem({
        id: 'g-item-1',
        cartId: 'g-cart',
        productId: 'prod-1',
        quantity: 2,
        referencePriceCents: 80000000,
      }),
      new CartItem({
        id: 'g-item-2',
        cartId: 'g-cart',
        productId: 'prod-1',
        quantity: 5, // duplicado que suma 7 pero disponible es 5
        referencePriceCents: 80000000,
      }),
      new CartItem({
        id: 'g-item-3',
        cartId: 'g-cart',
        productId: 'prod-unavailable',
        quantity: 1,
        referencePriceCents: 10000,
      }),
    ];

    const guestCart = new Cart({
      id: 'g-cart',
      guestSessionId: 'guest-1',
      status: 'ACTIVE',
      items: guestItems,
    });

    const guestSession = new GuestSession({
      id: 'guest-1',
      expiresAt: new Date(Date.now() + 86400000),
    });

    mockCartRepo.findActiveByUser.mockResolvedValue(userCart);
    mockCartRepo.findActiveByGuest.mockResolvedValue(guestCart);
    mockGuestRepo.findById.mockResolvedValue(guestSession);
    mockTokenService.verifyToken.mockResolvedValue(
      ok({
        sub: 'guest-1',
        aud: 'aud',
        tokenType: 'GUEST',
        tokenVersion: 0,
      }),
    );

    const useCase = new TransferGuestCartToUserUseCase(
      mockCartRepo,
      mockGuestRepo,
      mockTokenService,
      mockCatalogRepo,
      mockInventoryRepo,
    );

    const result = await useCase.execute({
      userId: 'user-1',
      guestToken: 'valid.guest.jwt',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      // Carrito anterior pasado a REPLACED
      expect(userCart.status).toBe('REPLACED');

      // 1 producto disponible transferido con cantidad capada a 5
      expect(result.value.transferredItems).toHaveLength(1);
      expect(result.value.transferredItems[0].productId).toBe('prod-1');
      expect(result.value.transferredItems[0].quantity).toBe(5); // 2 + 5 = 7 capeado a 5

      // Omisiones reportadas: 1 por exceso de stock + 1 por no encontrado
      expect(result.value.omittedItems.length).toBeGreaterThanOrEqual(1);

      // Sesión de invitado cerrada
      expect(guestSession.isClosed()).toBe(true);
    }
  });
});
