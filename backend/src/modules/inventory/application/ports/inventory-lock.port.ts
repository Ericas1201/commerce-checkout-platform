import { EntityManager } from 'typeorm';
import { Inventory } from '../../domain/inventory';

export const INVENTORY_LOCK_PORT = Symbol('INVENTORY_LOCK_PORT');

export interface InventoryLockPort {
  lockByProductIds(
    productIds: string[],
    manager?: EntityManager,
  ): Promise<Inventory[]>;

  saveWithManager(
    inventory: Inventory,
    manager?: EntityManager,
  ): Promise<Inventory>;
}
