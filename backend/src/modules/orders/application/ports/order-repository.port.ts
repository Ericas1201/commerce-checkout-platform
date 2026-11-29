import { EntityManager } from 'typeorm';
import { Order } from '../../domain/order';
import { OrderItem } from '../../domain/order-item';

export const ORDER_REPOSITORY_PORT = Symbol('ORDER_REPOSITORY_PORT');

export interface OrderRepositoryPort {
  findById(id: string, manager?: EntityManager): Promise<Order | null>;
  findByCode(code: string): Promise<Order | null>;
  findByOwner(ownerId: string, ownerType: 'USER' | 'GUEST'): Promise<Order[]>;
  findPendingWithExpiredReservation(now: Date): Promise<Order[]>;
  save(order: Order, manager?: EntityManager): Promise<Order>;
  saveItems(items: OrderItem[], manager?: EntityManager): Promise<void>;
}
