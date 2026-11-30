import { ConfigService } from '@nestjs/config';
import { Product } from '../../../catalog/domain/product';
import { Inventory } from '../../../inventory/domain/inventory';
import { Cart, CartItem } from '../../domain';
import { CartRepositoryPort } from '../ports/cart-repository.port';
import { GetCartUseCase } from './get-cart.use-case';
import { MarkCartAsCheckoutUseCase } from './mark-cart-as-checkout.use-case';

describe('Cart Domain & Use Cases', () => {
  describe('Cart Entity', () => {
    it('valida dueño exclusivo, transiciones y consolidación de duplicados', () => {
      const cart = new Cart({
        id: 'cart-1',
        userId: 'user-1',
        status: 'ACTIVE',
        items: [],
      });

      expect(cart.isEmpty).toBe(true);
      expect(cart.ownerType).toBe('USER');
      expect(cart.ownerId).toBe('user-1');
      expect(cart.isOwnedBy('user-1', 'USER')).toBe(true);
      expect(cart.isOwnedBy('user-1', 'GUEST')).toBe(false);
      expect(cart.isOwnedBy('other-user')).toBe(false);

      let idCounter = 0;
      const nextId = () => `item-${++idCounter}`;

      // Primera adición
      cart.addOrIncrementItem('prod-1', 2, 10000, nextId);
      expect(cart.items).toHaveLength(1);
      expect(cart.items[0].quantity).toBe(2);

      // Adición duplicada consolida sumando cantidades
      cart.addOrIncrementItem('prod-1', 3, 10000, nextId);
      expect(cart.items).toHaveLength(1);
      expect(cart.items[0].quantity).toBe(5);

      // Actualización de cantidad
      cart.updateItemQuantity('prod-1', 4);
      expect(cart.items[0].quantity).toBe(4);

      // Eliminación
      cart.removeItem('prod-1');
      expect(cart.isEmpty).toBe(true);

      // Transición a CHECKOUT
      cart.markAsCheckout();
      expect(cart.status).toBe('CHECKOUT');

      // Transición a REPLACED
      cart.markAsReplaced();
      expect(cart.status).toBe('REPLACED');
    });

    it('rechaza crear carrito con ambos dueños o sin dueño', () => {
      expect(
        () =>
          new Cart({
            id: 'c1',
            userId: 'u1',
            guestSessionId: 'g1',
          }),
      ).toThrow();

      expect(() => new Cart({ id: 'c2' })).toThrow();
    });
  });

  describe('GetCartUseCase', () => {
    let mockCartRepo: jest.Mocked<CartRepositoryPort>;
    let mockCatalogRepo: {
      findAll: jest.Mock;
      findBySku: jest.Mock;
      findById: jest.Mock;
      findByIds: jest.Mock;
      save: jest.Mock;
    };
    let mockInventoryRepo: {
      findByProductId: jest.Mock;
      findByProductIds: jest.Mock;
      save: jest.Mock;
    };
    let mockConfig: ConfigService;

    beforeEach(() => {
      mockCartRepo = {
        findById: jest.fn(),
        findActiveByOwner: jest.fn(),
        findActiveByUser: jest.fn(),
        findActiveByGuest: jest.fn(),
        save: jest.fn().mockImplementation(async (c: Cart) => c),
        deleteItem: jest.fn(),
      };

      mockCatalogRepo = {
        findAll: jest.fn(),
        findBySku: jest.fn(),
        findById: jest.fn(),
        findByIds: jest.fn(),
        save: jest.fn(),
      };

      mockInventoryRepo = {
        findByProductId: jest.fn(),
        findByProductIds: jest.fn(),
        save: jest.fn(),
      };
      mockConfig = {
        get: jest.fn((_k: string, d?: unknown) => d),
      } as unknown as ConfigService;
    });

    it('recupera o crea carrito ACTIVE, recalcula precios vigentes y subtotal sin envío', async () => {
      const product = new Product({
        id: 'prod-1',
        sku: 'PROD-001',
        name: 'Teclado',
        description: 'Mecánico',
        priceCents: 15000000, // Nuevo precio actualizado
        isAvailable: true,
      });

      const item = new CartItem({
        id: 'item-1',
        cartId: 'cart-1',
        productId: 'prod-1',
        quantity: 2,
        referencePriceCents: 10000000, // Precio de referencia antiguo
      });

      const cart = new Cart({
        id: 'cart-1',
        userId: 'user-1',
        status: 'ACTIVE',
        items: [item],
      });

      mockCartRepo.findActiveByOwner.mockResolvedValue(cart);
      mockCatalogRepo.findByIds.mockResolvedValue([product]);
      mockInventoryRepo.findByProductIds.mockResolvedValue([
        new Inventory({ productId: 'prod-1', onHand: 10, reserved: 1 }),
      ]);

      const useCase = new GetCartUseCase(
        mockCartRepo,
        mockCatalogRepo,
        mockInventoryRepo,
        mockConfig,
      );

      const result = await useCase.execute({
        ownerId: 'user-1',
        ownerType: 'USER',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.subtotalCents).toBe(30000000); // 2 * 15.000.000
        expect(result.value.totalCents).toBe(30000000);
        expect(result.value.hasShippingCost).toBe(false);
        expect(result.value.hasBaseCharges).toBe(false);
        expect(result.value.items[0].priceChanged).toBe(true);
        expect(result.value.items[0].currentUnitPriceCents).toBe(15000000);
        expect(result.value.items[0].referencePriceCents).toBe(10000000);
        expect(result.value.items[0].availableUnits).toBe(9);
        expect(result.value.items[0].isAvailable).toBe(true);
      }
    });

    it('crea un nuevo carrito ACTIVE si no existe uno', async () => {
      mockCartRepo.findActiveByOwner.mockResolvedValue(null);

      const useCase = new GetCartUseCase(
        mockCartRepo,
        mockCatalogRepo,
        mockInventoryRepo,
        mockConfig,
      );

      const result = await useCase.execute({
        ownerId: 'guest-123',
        ownerType: 'GUEST',
      });

      expect(result.ok).toBe(true);
      expect(mockCartRepo.save).toHaveBeenCalled();
      if (result.ok) {
        expect(result.value.totalItems).toBe(0);
        expect(result.value.subtotalCents).toBe(0);
      }
    });
  });

  describe('MarkCartAsCheckoutUseCase', () => {
    it('cambia el estado del carrito de ACTIVE a CHECKOUT', async () => {
      const cart = new Cart({
        id: 'cart-1',
        userId: 'user-1',
        status: 'ACTIVE',
      });

      const mockCartRepo = {
        findById: jest.fn().mockResolvedValue(cart),
        findActiveByOwner: jest.fn().mockResolvedValue(cart),
        save: jest.fn().mockImplementation(async (c: Cart) => c),
      } as unknown as CartRepositoryPort;

      const useCase = new MarkCartAsCheckoutUseCase(mockCartRepo);
      const result = await useCase.execute({ cartId: 'cart-1' });

      expect(result.ok).toBe(true);
      expect(cart.status).toBe('CHECKOUT');
      expect(mockCartRepo.save).toHaveBeenCalledWith(cart);
    });
  });
});
