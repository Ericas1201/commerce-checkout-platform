import { EntityManager } from 'typeorm';
import {
  InventoryReservation,
  InventoryReservationItem,
} from '../../domain/inventory-reservation';

export const INVENTORY_RESERVATION_REPOSITORY_PORT = Symbol(
  'INVENTORY_RESERVATION_REPOSITORY_PORT',
);

export interface InventoryReservationRepositoryPort {
  findById(
    id: string,
    manager?: EntityManager,
  ): Promise<InventoryReservation | null>;

  findByOrderId(
    orderId: string,
    manager?: EntityManager,
  ): Promise<InventoryReservation | null>;

  findActiveExpired(
    now: Date,
    manager?: EntityManager,
  ): Promise<InventoryReservation[]>;

  save(
    reservation: InventoryReservation,
    manager?: EntityManager,
  ): Promise<InventoryReservation>;

  saveItems(
    items: InventoryReservationItem[],
    manager?: EntityManager,
  ): Promise<void>;
}
