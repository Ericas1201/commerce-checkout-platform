import { Repository } from 'typeorm';
import { Inventory } from '../../domain/inventory';
import { TypeOrmInventoryRepository } from './typeorm-inventory.repository';
import { InventoryEntity } from '../persistence/inventory.entity';

describe('Inventory Domain & TypeOrmInventoryRepository', () => {
  describe('Inventory Domain', () => {
    it('calcula available = on_hand - reserved y permite reservar, liberar y descontar', () => {
      const inv = new Inventory({
        productId: 'prod-1',
        onHand: 10,
        reserved: 2,
      });

      expect(inv.available).toBe(8);
      expect(inv.isAvailable).toBe(true);
      expect(inv.canReserve(8)).toBe(true);
      expect(inv.canReserve(9)).toBe(false);

      inv.reserve(3);
      expect(inv.reserved).toBe(5);
      expect(inv.available).toBe(5);

      inv.release(2);
      expect(inv.reserved).toBe(3);
      expect(inv.available).toBe(7);

      inv.deductFromReserved(3);
      expect(inv.reserved).toBe(0);
      expect(inv.onHand).toBe(7);
      expect(inv.available).toBe(7);
    });

    it('rechaza invariantes inválidas (onHand < reserved o números negativos)', () => {
      expect(() => new Inventory({ productId: 'p1', onHand: -1 })).toThrow();
      expect(
        () => new Inventory({ productId: 'p1', onHand: 5, reserved: 6 }),
      ).toThrow();

      const inv = new Inventory({ productId: 'p1', onHand: 3, reserved: 2 });
      expect(() => inv.reserve(2)).toThrow();
      expect(() => inv.release(3)).toThrow();
    });
  });

  describe('TypeOrmInventoryRepository', () => {
    let mockRepo: jest.Mocked<Partial<Repository<InventoryEntity>>>;
    let repo: TypeOrmInventoryRepository;

    beforeEach(() => {
      mockRepo = {
        findOne: jest.fn(),
        find: jest.fn(),
        save: jest.fn(),
      };
      repo = new TypeOrmInventoryRepository(
        mockRepo as Repository<InventoryEntity>,
      );
    });

    it('consulta inventario por productId y lista de productIds', async () => {
      const entity = new InventoryEntity();
      entity.productId = 'p-1';
      entity.onHand = 15;
      entity.reserved = 5;
      entity.createdAt = new Date();
      entity.updatedAt = new Date();

      (mockRepo.findOne as jest.Mock).mockResolvedValue(entity);
      (mockRepo.find as jest.Mock).mockResolvedValue([entity]);

      const single = await repo.findByProductId('p-1');
      expect(single?.available).toBe(10);

      const list = await repo.findByProductIds(['p-1']);
      expect(list).toHaveLength(1);
      expect(list[0].available).toBe(10);

      const empty = await repo.findByProductIds([]);
      expect(empty).toEqual([]);
    });

    it('guarda cambios de inventario', async () => {
      const inv = new Inventory({ productId: 'p-1', onHand: 8, reserved: 1 });
      (mockRepo.save as jest.Mock).mockImplementation(async (e) => ({
        ...e,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const saved = await repo.save(inv);
      expect(saved.available).toBe(7);
    });
  });
});
