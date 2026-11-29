import { Inventory } from '../../domain/inventory';

export const INVENTORY_REPOSITORY_PORT = Symbol('INVENTORY_REPOSITORY_PORT');

export interface InventoryRepositoryPort {
  findByProductId(productId: string): Promise<Inventory | null>;
  findByProductIds(productIds: string[]): Promise<Inventory[]>;
  save(inventory: Inventory): Promise<Inventory>;
}
