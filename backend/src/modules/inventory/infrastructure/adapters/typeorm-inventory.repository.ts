import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { InventoryLockPort } from '../../application/ports/inventory-lock.port';
import { InventoryRepositoryPort } from '../../application/ports/inventory-repository.port';
import { Inventory } from '../../domain/inventory';
import { InventoryEntity } from '../persistence/inventory.entity';

@Injectable()
export class TypeOrmInventoryRepository
  implements InventoryRepositoryPort, InventoryLockPort
{
  constructor(
    @InjectRepository(InventoryEntity)
    private readonly repository: Repository<InventoryEntity>,
  ) {}

  async findByProductId(productId: string): Promise<Inventory | null> {
    const entity = await this.repository.findOne({ where: { productId } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByProductIds(productIds: string[]): Promise<Inventory[]> {
    if (productIds.length === 0) {
      return [];
    }

    const entities = await this.repository.find({
      where: { productId: In(productIds) },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async save(inventory: Inventory): Promise<Inventory> {
    const entity = this.toEntity(inventory);
    const saved = await this.repository.save(entity);
    return this.toDomain(saved);
  }

  async lockByProductIds(
    productIds: string[],
    manager?: EntityManager,
  ): Promise<Inventory[]> {
    if (productIds.length === 0) {
      return [];
    }

    const repo = manager
      ? manager.getRepository(InventoryEntity)
      : this.repository;

    const entities = await repo
      .createQueryBuilder('inventory')
      .where('inventory.product_id IN (:...productIds)', { productIds })
      .orderBy('inventory.product_id', 'ASC')
      .setLock('pessimistic_write')
      .getMany();

    return entities.map((e) => this.toDomain(e));
  }

  async saveWithManager(
    inventory: Inventory,
    manager?: EntityManager,
  ): Promise<Inventory> {
    const repo = manager
      ? manager.getRepository(InventoryEntity)
      : this.repository;
    const saved = await repo.save(this.toEntity(inventory));
    return this.toDomain(saved);
  }

  private toDomain(entity: InventoryEntity): Inventory {
    return new Inventory({
      productId: entity.productId,
      onHand: entity.onHand,
      reserved: entity.reserved,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(domain: Inventory): InventoryEntity {
    const entity = new InventoryEntity();
    entity.productId = domain.productId;
    entity.onHand = domain.onHand;
    entity.reserved = domain.reserved;
    return entity;
  }
}
