import { EntityManager } from 'typeorm';
import { Customer } from '../../domain/customer';

export const CUSTOMER_REPOSITORY_PORT = Symbol('CUSTOMER_REPOSITORY_PORT');

export interface CustomerRepositoryPort {
  findById(id: string): Promise<Customer | null>;
  save(customer: Customer, manager?: EntityManager): Promise<Customer>;
}
