import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import { DeliveryRepositoryPort } from '../../application/ports/delivery-repository.port';
import { Delivery } from '../../domain/delivery';
import { DeliveryEntity } from '../persistence/delivery.entity';

@Injectable()
export class TypeOrmDeliveryRepository implements DeliveryRepositoryPort {
  constructor(
    @InjectRepository(DeliveryEntity)
    private readonly repository: Repository<DeliveryEntity>,
  ) {}

  async findById(id: string): Promise<Delivery | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByOrderId(orderId: string): Promise<Delivery | null> {
    const entity = await this.repository.findOne({ where: { orderId } });
    return entity ? this.toDomain(entity) : null;
  }

  async findDue(now: Date): Promise<Delivery[]> {
    const entities = await this.repository.find({
      where: { nextTransitionAt: LessThanOrEqual(now) },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async save(delivery: Delivery): Promise<Delivery> {
    const entity = new DeliveryEntity();
    entity.id = delivery.id ?? undefined!;
    entity.orderId = delivery.orderId;
    entity.status = delivery.status;
    entity.recipientName = delivery.recipientName;
    entity.phone = delivery.phone;
    entity.addressLine = delivery.addressLine;
    entity.city = delivery.city;
    entity.region = delivery.region;
    entity.nextTransitionAt = delivery.nextTransitionAt;

    const saved = await this.repository.save(entity);
    return this.toDomain(saved);
  }

  private toDomain(entity: DeliveryEntity): Delivery {
    return new Delivery({
      id: entity.id,
      orderId: entity.orderId,
      status: entity.status,
      recipientName: entity.recipientName,
      phone: entity.phone,
      addressLine: entity.addressLine,
      city: entity.city,
      region: entity.region,
      nextTransitionAt: entity.nextTransitionAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }
}
