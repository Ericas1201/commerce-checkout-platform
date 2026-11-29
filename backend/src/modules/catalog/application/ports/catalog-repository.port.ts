import { Product } from '../../domain/product';

export const CATALOG_REPOSITORY_PORT = Symbol('CATALOG_REPOSITORY_PORT');

export interface CatalogRepositoryPort {
  findAll(): Promise<Product[]>;
  findBySku(sku: string): Promise<Product | null>;
  findById(id: string): Promise<Product | null>;
  findByIds(ids: string[]): Promise<Product[]>;
  save(product: Product): Promise<Product>;
}
