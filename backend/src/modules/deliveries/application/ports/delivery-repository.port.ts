import { Delivery } from '../../domain/delivery';

export const DELIVERY_REPOSITORY_PORT = Symbol('DELIVERY_REPOSITORY_PORT');

export interface DeliveryRepositoryPort {
  findById(id: string): Promise<Delivery | null>;
  findByOrderId(orderId: string): Promise<Delivery | null>;
  findDue(now: Date): Promise<Delivery[]>;
  save(delivery: Delivery): Promise<Delivery>;
}
