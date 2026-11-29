import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CustomerRepositoryPort } from '../../application/ports/customer-repository.port';
import { Customer } from '../../domain/customer';
import { CustomerEntity } from '../persistence/customer.entity';

@Injectable()
export class TypeOrmCustomerRepository implements CustomerRepositoryPort {
  constructor(
    @InjectRepository(CustomerEntity)
    private readonly repository: Repository<CustomerEntity>,
  ) {}

  async findById(id: string): Promise<Customer | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async save(customer: Customer, manager?: EntityManager): Promise<Customer> {
    const repo = manager
      ? manager.getRepository(CustomerEntity)
      : this.repository;
    const entity = this.toEntity(customer);
    const saved = await repo.save(entity);
    return this.toDomain(saved);
  }

  private toDomain(entity: CustomerEntity): Customer {
    return new Customer({
      id: entity.id,
      userId: entity.userId,
      guestSessionId: entity.guestSessionId,
      fullName: entity.fullName,
      email: entity.email,
      phone: entity.phone,
      addressLine: entity.addressLine,
      city: entity.city,
      region: entity.region,
      notes: entity.notes,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(domain: Customer): CustomerEntity {
    const entity = new CustomerEntity();
    entity.id = domain.id;
    entity.userId = domain.userId;
    entity.guestSessionId = domain.guestSessionId;
    entity.fullName = domain.fullName;
    entity.email = domain.email;
    entity.phone = domain.phone;
    entity.addressLine = domain.addressLine;
    entity.city = domain.city;
    entity.region = domain.region;
    entity.notes = domain.notes;
    return entity;
  }
}
