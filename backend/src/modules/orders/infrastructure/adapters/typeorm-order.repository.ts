import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, LessThanOrEqual, Repository } from 'typeorm';
import { OrderRepositoryPort } from '../../application/ports/order-repository.port';
import { Order } from '../../domain/order';
import { OrderItem } from '../../domain/order-item';
import { OrderItemEntity } from '../persistence/order-item.entity';
import { OrderEntity } from '../persistence/order.entity';

@Injectable()
export class TypeOrmOrderRepository implements OrderRepositoryPort {
  constructor(
    @InjectRepository(OrderEntity)
    private readonly orderRepo: Repository<OrderEntity>,
    @InjectRepository(OrderItemEntity)
    private readonly itemRepo: Repository<OrderItemEntity>,
  ) {}

  async findById(id: string, manager?: EntityManager): Promise<Order | null> {
    const orderRepo = manager
      ? manager.getRepository(OrderEntity)
      : this.orderRepo;
    const entity = await orderRepo.findOne({ where: { id } });
    if (!entity) return null;

    const itemRepo = manager
      ? manager.getRepository(OrderItemEntity)
      : this.itemRepo;
    const items = await itemRepo.find({ where: { orderId: id } });

    return this.toDomain(entity, items);
  }

  async findByCode(code: string): Promise<Order | null> {
    const entity = await this.orderRepo.findOne({ where: { code } });
    if (!entity) return null;
    const items = await this.itemRepo.find({ where: { orderId: entity.id } });
    return this.toDomain(entity, items);
  }

  async findByOwner(
    ownerId: string,
    ownerType: 'USER' | 'GUEST',
  ): Promise<Order[]> {
    const entities = await this.orderRepo.find({
      where:
        ownerType === 'USER'
          ? { userId: ownerId }
          : { guestSessionId: ownerId },
      order: { createdAt: 'DESC' },
    });
    return Promise.all(
      entities.map(async (e) =>
        this.toDomain(
          e,
          await this.itemRepo.find({ where: { orderId: e.id } }),
        ),
      ),
    );
  }

  async findPendingWithExpiredReservation(now: Date): Promise<Order[]> {
    const entities = await this.orderRepo.find({
      where: {
        status: 'PENDING_PAYMENT',
        reservationExpiresAt: LessThanOrEqual(now),
      },
    });
    return Promise.all(
      entities.map(async (e) =>
        this.toDomain(
          e,
          await this.itemRepo.find({ where: { orderId: e.id } }),
        ),
      ),
    );
  }

  async save(order: Order, manager?: EntityManager): Promise<Order> {
    const repo = manager ? manager.getRepository(OrderEntity) : this.orderRepo;

    const entity = new OrderEntity();
    entity.id = order.id ?? undefined!;
    entity.code = order.code;
    entity.userId = order.userId;
    entity.guestSessionId = order.guestSessionId;
    entity.customerId = order.customerId;
    entity.customerFullName = order.customerFullName;
    entity.customerEmail = order.customerEmail;
    entity.customerPhone = order.customerPhone;
    entity.shippingAddressLine = order.shippingAddressLine;
    entity.shippingCity = order.shippingCity;
    entity.shippingRegion = order.shippingRegion;
    entity.shippingNotes = order.shippingNotes;
    entity.status = order.status;
    entity.subtotalCents = order.subtotalCents;
    entity.currency = order.currency;
    entity.reservationExpiresAt = order.reservationExpiresAt;
    entity.inventoryDeductedAt = order.inventoryDeductedAt;
    entity.unavailableSkus = order.unavailableSkus;
    entity.guestAccessExpiresAt = order.guestAccessExpiresAt;

    const saved = await repo.save(entity);
    return this.toDomain(saved, []);
  }

  async saveItems(items: OrderItem[], manager?: EntityManager): Promise<void> {
    if (items.length === 0) return;
    const repo = manager
      ? manager.getRepository(OrderItemEntity)
      : this.itemRepo;

    const entities = items.map((item) => {
      const entity = new OrderItemEntity();
      entity.id = item.id ?? undefined!;
      entity.orderId = item.orderId;
      entity.productId = item.productId;
      entity.sku = item.sku;
      entity.productName = item.productName;
      entity.productDescription = item.productDescription;
      entity.productMainImageUrl = item.productMainImageUrl;
      entity.quantity = item.quantity;
      entity.unitPriceCents = item.unitPriceCents;
      return entity;
    });

    await repo.save(entities);
  }

  private toDomain(entity: OrderEntity, items: OrderItemEntity[]): Order {
    return new Order({
      id: entity.id,
      code: entity.code,
      userId: entity.userId,
      guestSessionId: entity.guestSessionId,
      customerId: entity.customerId,
      customerFullName: entity.customerFullName,
      customerEmail: entity.customerEmail,
      customerPhone: entity.customerPhone,
      shippingAddressLine: entity.shippingAddressLine,
      shippingCity: entity.shippingCity,
      shippingRegion: entity.shippingRegion,
      shippingNotes: entity.shippingNotes,
      status: entity.status,
      subtotalCents: entity.subtotalCents,
      currency: entity.currency,
      reservationExpiresAt: entity.reservationExpiresAt,
      inventoryDeductedAt: entity.inventoryDeductedAt,
      unavailableSkus: entity.unavailableSkus,
      guestAccessExpiresAt: entity.guestAccessExpiresAt,
      items: items.map(
        (i) =>
          new OrderItem({
            id: i.id,
            orderId: i.orderId,
            productId: i.productId,
            sku: i.sku,
            productName: i.productName,
            productDescription: i.productDescription,
            productMainImageUrl: i.productMainImageUrl,
            quantity: i.quantity,
            unitPriceCents: i.unitPriceCents,
            createdAt: i.createdAt,
            updatedAt: i.updatedAt,
          }),
      ),
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }
}
