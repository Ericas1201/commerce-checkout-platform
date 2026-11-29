import { Repository } from 'typeorm';
import { Order } from '../../domain/order';
import { TypeOrmOrderRepository } from './typeorm-order.repository';
import { OrderItemEntity } from '../persistence/order-item.entity';
import { OrderEntity } from '../persistence/order.entity';

describe('TypeOrmOrderRepository', () => {
  let mockOrderRepo: jest.Mocked<Partial<Repository<OrderEntity>>>;
  let mockItemRepo: jest.Mocked<Partial<Repository<OrderItemEntity>>>;
  let repo: TypeOrmOrderRepository;

  beforeEach(() => {
    mockOrderRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn(),
    };
    mockItemRepo = {
      find: jest.fn(),
      save: jest.fn(),
    };
    repo = new TypeOrmOrderRepository(
      mockOrderRepo as Repository<OrderEntity>,
      mockItemRepo as Repository<OrderItemEntity>,
    );
  });

  function makeEntity(): OrderEntity {
    const entity = new OrderEntity();
    entity.id = 'order-1';
    entity.code = 'ORD-20261129-0001-1';
    entity.userId = 'user-1';
    entity.guestSessionId = null;
    entity.customerId = 'customer-1';
    entity.customerFullName = 'Juan Pérez';
    entity.customerEmail = 'juan@example.com';
    entity.customerPhone = '3001234567';
    entity.shippingAddressLine = 'Calle 100 # 15-20';
    entity.shippingCity = 'Bogotá';
    entity.shippingRegion = 'Cundinamarca';
    entity.shippingNotes = null;
    entity.status = 'PENDING_PAYMENT';
    entity.subtotalCents = 5000000;
    entity.currency = 'COP';
    entity.reservationExpiresAt = new Date('2026-11-29T12:30:00.000Z');
    entity.inventoryDeductedAt = null;
    entity.unavailableSkus = [];
    entity.guestAccessExpiresAt = null;
    entity.createdAt = new Date();
    entity.updatedAt = new Date();
    return entity;
  }

  it('guarda orden con snapshot completo sin depender de cambios posteriores', async () => {
    const order = new Order({
      code: 'ORD-20261129-0001-1',
      userId: 'user-1',
      customerId: 'customer-1',
      customerFullName: 'Juan Pérez',
      customerEmail: 'juan@example.com',
      customerPhone: '3001234567',
      shippingAddressLine: 'Calle 100 # 15-20',
      shippingCity: 'Bogotá',
      shippingRegion: 'Cundinamarca',
      subtotalCents: 5000000,
    });

    (mockOrderRepo.save as jest.Mock).mockResolvedValue(makeEntity());

    const saved = await repo.save(order);
    expect(saved.code).toBe('ORD-20261129-0001-1');
    expect(saved.customerFullName).toBe('Juan Pérez');
    expect(saved.shippingAddressLine).toBe('Calle 100 # 15-20');
    expect(mockOrderRepo.save).toHaveBeenCalled();
  });

  it('recupera orden por ID con sus ítems snapshot', async () => {
    const entity = makeEntity();
    const item = new OrderItemEntity();
    item.id = 'item-1';
    item.orderId = 'order-1';
    item.productId = 'prod-1';
    item.sku = 'SKU-001';
    item.productName = 'Mouse';
    item.productDescription = 'Mouse ergonómico';
    item.productMainImageUrl = 'https://cdn.example.com/mouse.jpg';
    item.quantity = 1;
    item.unitPriceCents = 5000000;

    (mockOrderRepo.findOne as jest.Mock).mockResolvedValue(entity);
    (mockItemRepo.find as jest.Mock).mockResolvedValue([item]);

    const found = await repo.findById('order-1');

    expect(found).not.toBeNull();
    expect(found?.items).toHaveLength(1);
    expect(found?.items[0].sku).toBe('SKU-001');
    expect(found?.items[0].productName).toBe('Mouse');
  });

  it('localiza órdenes PENDING_PAYMENT con reserva vencida', async () => {
    (mockOrderRepo.find as jest.Mock).mockResolvedValue([makeEntity()]);
    (mockItemRepo.find as jest.Mock).mockResolvedValue([]);

    const result = await repo.findPendingWithExpiredReservation(
      new Date('2026-11-29T12:31:00.000Z'),
    );

    expect(result).toHaveLength(1);
    expect(result[0].status).toBe('PENDING_PAYMENT');
  });
});
