import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, LessThanOrEqual, Repository } from 'typeorm';
import { InventoryReservationRepositoryPort } from '../../application/ports/inventory-reservation-repository.port';
import {
  InventoryReservation,
  InventoryReservationItem,
} from '../../domain/inventory-reservation';
import { InventoryReservationItemEntity } from '../persistence/inventory-reservation-item.entity';
import { InventoryReservationEntity } from '../persistence/inventory-reservation.entity';

@Injectable()
export class TypeOrmInventoryReservationRepository implements InventoryReservationRepositoryPort {
  constructor(
    @InjectRepository(InventoryReservationEntity)
    private readonly reservationRepo: Repository<InventoryReservationEntity>,
    @InjectRepository(InventoryReservationItemEntity)
    private readonly itemRepo: Repository<InventoryReservationItemEntity>,
  ) {}

  async findById(
    id: string,
    manager?: EntityManager,
  ): Promise<InventoryReservation | null> {
    const repo = manager
      ? manager.getRepository(InventoryReservationEntity)
      : this.reservationRepo;
    const entity = await repo.findOne({ where: { id } });
    if (!entity) return null;

    const itemRepo = manager
      ? manager.getRepository(InventoryReservationItemEntity)
      : this.itemRepo;
    const items = await itemRepo.find({ where: { reservationId: id } });

    return this.toDomain(entity, items);
  }

  async findByOrderId(
    orderId: string,
    manager?: EntityManager,
  ): Promise<InventoryReservation | null> {
    const repo = manager
      ? manager.getRepository(InventoryReservationEntity)
      : this.reservationRepo;
    const entity = await repo.findOne({ where: { orderId } });
    if (!entity) return null;

    const itemRepo = manager
      ? manager.getRepository(InventoryReservationItemEntity)
      : this.itemRepo;
    const items = await itemRepo.find({ where: { reservationId: entity.id } });

    return this.toDomain(entity, items);
  }

  async findActiveExpired(
    now: Date,
    manager?: EntityManager,
  ): Promise<InventoryReservation[]> {
    const repo = manager
      ? manager.getRepository(InventoryReservationEntity)
      : this.reservationRepo;
    const entities = await repo.find({
      where: { status: 'ACTIVE', expiresAt: LessThanOrEqual(now) },
    });

    const itemRepo = manager
      ? manager.getRepository(InventoryReservationItemEntity)
      : this.itemRepo;

    return Promise.all(
      entities.map(async (entity) => {
        const items = await itemRepo.find({
          where: { reservationId: entity.id },
        });
        return this.toDomain(entity, items);
      }),
    );
  }

  async save(
    reservation: InventoryReservation,
    manager?: EntityManager,
  ): Promise<InventoryReservation> {
    const repo = manager
      ? manager.getRepository(InventoryReservationEntity)
      : this.reservationRepo;

    const entity = new InventoryReservationEntity();
    entity.id = reservation.id;
    entity.orderId = reservation.orderId;
    entity.status = reservation.status;
    entity.expiresAt = reservation.expiresAt;

    const saved = await repo.save(entity);
    return this.toDomain(saved, []);
  }

  async saveItems(
    items: InventoryReservationItem[],
    manager?: EntityManager,
  ): Promise<void> {
    if (items.length === 0) return;

    const repo = manager
      ? manager.getRepository(InventoryReservationItemEntity)
      : this.itemRepo;

    const entities = items.map((item) => {
      const entity = new InventoryReservationItemEntity();
      entity.reservationId = item.reservationId;
      entity.productId = item.productId;
      entity.quantity = item.quantity;
      return entity;
    });

    await repo.save(entities);
  }

  private toDomain(
    entity: InventoryReservationEntity,
    items: InventoryReservationItemEntity[],
  ): InventoryReservation {
    return new InventoryReservation({
      id: entity.id,
      orderId: entity.orderId,
      status: entity.status,
      expiresAt: entity.expiresAt,
      items: items.map(
        (i) =>
          new InventoryReservationItem({
            reservationId: i.reservationId,
            productId: i.productId,
            quantity: i.quantity,
          }),
      ),
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }
}
