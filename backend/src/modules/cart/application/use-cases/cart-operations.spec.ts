import { ConfigService } from '@nestjs/config';
import { Product } from '../../../catalog/domain/product';
import { Inventory } from '../../../inventory/domain/inventory';
import { Cart } from '../../domain/cart';
import { CartRepositoryPort } from '../ports/cart-repository.port';
import { AddCartItemUseCase } from './add-cart-item.use-case';
import { GetCartUseCase } from './get-cart.use-case';
import { RemoveCartItemUseCase } from './remove-cart-item.use-case';
import { UpdateCartItemQuantityUseCase } from './update-cart-item-quantity.use-case';

describe('Cart Item Operations Use Cases', () => {
  let mockCartRepo: jest.Mocked<CartRepositoryPort>;
  let mockCatalogRepo: {
    findById: jest.Mock;
    findBySku: jest.Mock;
    findAll: jest.Mock;
    findByIds: jest.Mock;
    save: jest.Mock;
  };
  let mockInventoryRepo: {
    findByProductId: jest.Mock;
    findByProductIds: jest.Mock;
    save: jest.Mock;
  };
  let getCartUseCase: GetCartUseCase;

  const testProduct = new Product({
    id: 'prod-1',
    sku: 'PROD-001',
    name: 'Mouse',
    description: 'Mouse ergonómico',
    priceCents: 50000,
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

    mockCatalogRepo = {
      findById: jest.fn().mockResolvedValue(testProduct),
      findBySku: jest.fn().mockResolvedValue(testProduct),
      findAll: jest.fn().mockResolvedValue([testProduct]),
      findByIds: jest.fn().mockResolvedValue([testProduct]),
      save: jest.fn(),
    };

    mockInventoryRepo = {
      findByProductId: jest
        .fn()
        .mockResolvedValue(
          new Inventory({ productId: 'prod-1', onHand: 10, reserved: 2 }),
        ),
      findByProductIds: jest
        .fn()
        .mockResolvedValue([
          new Inventory({ productId: 'prod-1', onHand: 10, reserved: 2 }),
        ]),
      save: jest.fn(),
    };

    getCartUseCase = new GetCartUseCase(
      mockCartRepo,
      mockCatalogRepo,
      mockInventoryRepo,
      { get: jest.fn((_k: string, d?: unknown) => d) } as unknown as ConfigService,
    );
  });

  describe('AddCartItemUseCase', () => {
    it('agrega un nuevo ítem validando stock sin alterar inventario', async () => {
      mockCartRepo.findActiveByOwner.mockResolvedValue(null);

      const useCase = new AddCartItemUseCase(
        mockCartRepo,
        mockCatalogRepo,
        mockInventoryRepo,
        getCartUseCase,
      );

      const result = await useCase.execute({
        ownerId: 'user-1',
        ownerType: 'USER',
        productId: 'prod-1',
        quantity: 2,
      });

      expect(result.ok).toBe(true);
      expect(mockCartRepo.save).toHaveBeenCalled();
      expect(mockInventoryRepo.save).not.toHaveBeenCalled(); // No reserva ni descuenta inventario
    });

    it('suma duplicados al agregar un producto existente', async () => {
      const cart = new Cart({
        id: 'cart-1',
        userId: 'user-1',
        status: 'ACTIVE',
        items: [],
      });
      cart.addOrIncrementItem('prod-1', 2, 50000, () => 'item-1');
      mockCartRepo.findActiveByOwner.mockResolvedValue(cart);

      const useCase = new AddCartItemUseCase(
        mockCartRepo,
        mockCatalogRepo,
        mockInventoryRepo,
        getCartUseCase,
      );

      await useCase.execute({
        ownerId: 'user-1',
        ownerType: 'USER',
        productId: 'prod-1',
        quantity: 3,
      });

      expect(cart.items).toHaveLength(1);
      expect(cart.items[0].quantity).toBe(5);
    });

    it('rechaza cantidad <= 0 o exceso de stock', async () => {
      const useCase = new AddCartItemUseCase(
        mockCartRepo,
        mockCatalogRepo,
        mockInventoryRepo,
        getCartUseCase,
      );

      const zeroRes = await useCase.execute({
        ownerId: 'user-1',
        ownerType: 'USER',
        productId: 'prod-1',
        quantity: 0,
      });
      expect(zeroRes.ok).toBe(false);

      const excessRes = await useCase.execute({
        ownerId: 'user-1',
        ownerType: 'USER',
        productId: 'prod-1',
        quantity: 100, // Disponibles: 8
      });
      expect(excessRes.ok).toBe(false);
      if (!excessRes.ok) {
        expect(excessRes.error.code).toBe('INSUFFICIENT_STOCK');
      }
    });
  });

  describe('UpdateCartItemQuantityUseCase', () => {
    it('actualiza la cantidad de un ítem verificando stock', async () => {
      const cart = new Cart({
        id: 'cart-1',
        userId: 'user-1',
        status: 'ACTIVE',
        items: [],
      });
      cart.addOrIncrementItem('prod-1', 1, 50000, () => 'item-1');
      mockCartRepo.findActiveByOwner.mockResolvedValue(cart);

      const useCase = new UpdateCartItemQuantityUseCase(
        mockCartRepo,
        mockInventoryRepo,
        getCartUseCase,
      );

      const result = await useCase.execute({
        ownerId: 'user-1',
        ownerType: 'USER',
        productId: 'prod-1',
        quantity: 5,
      });

      expect(result.ok).toBe(true);
      expect(cart.items[0].quantity).toBe(5);
    });

    it('rechaza si el nuevo total excede el stock disponible', async () => {
      const cart = new Cart({
        id: 'cart-1',
        userId: 'user-1',
        status: 'ACTIVE',
        items: [],
      });
      cart.addOrIncrementItem('prod-1', 1, 50000, () => 'item-1');
      mockCartRepo.findActiveByOwner.mockResolvedValue(cart);

      const useCase = new UpdateCartItemQuantityUseCase(
        mockCartRepo,
        mockInventoryRepo,
        getCartUseCase,
      );

      const result = await useCase.execute({
        ownerId: 'user-1',
        ownerType: 'USER',
        productId: 'prod-1',
        quantity: 50,
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('INSUFFICIENT_STOCK');
      }
    });
  });

  describe('RemoveCartItemUseCase', () => {
    it('remueve un ítem del carrito', async () => {
      const cart = new Cart({
        id: 'cart-1',
        userId: 'user-1',
        status: 'ACTIVE',
        items: [],
      });
      cart.addOrIncrementItem('prod-1', 1, 50000, () => 'item-1');
      mockCartRepo.findActiveByOwner.mockResolvedValue(cart);

      const useCase = new RemoveCartItemUseCase(mockCartRepo, getCartUseCase);

      const result = await useCase.execute({
        ownerId: 'user-1',
        ownerType: 'USER',
        productId: 'prod-1',
      });

      expect(result.ok).toBe(true);
      expect(cart.isEmpty).toBe(true);
    });
  });
});
