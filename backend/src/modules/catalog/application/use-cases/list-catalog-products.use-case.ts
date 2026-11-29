import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../../shared/errors/app-error';
import { ok, Result } from '../../../../shared/result/result';
import {
  INVENTORY_REPOSITORY_PORT,
  type InventoryRepositoryPort,
} from '../../../inventory/application/ports/inventory-repository.port';
import {
  CATALOG_REPOSITORY_PORT,
  type CatalogRepositoryPort,
} from '../ports/catalog-repository.port';

export interface CatalogProductItemOutput {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  availableUnits: number;
  isAvailable: boolean;
  mainImageUrl: string | null;
}

@Injectable()
export class ListCatalogProductsUseCase {
  constructor(
    @Inject(CATALOG_REPOSITORY_PORT)
    private readonly catalogRepository: CatalogRepositoryPort,
    @Inject(INVENTORY_REPOSITORY_PORT)
    private readonly inventoryRepository: InventoryRepositoryPort,
  ) {}

  async execute(): Promise<
    Result<{ items: CatalogProductItemOutput[] }, AppError>
  > {
    const products = await this.catalogRepository.findAll();

    if (products.length === 0) {
      return ok({ items: [] });
    }

    const productIds = products.map((p) => p.id);
    const inventories =
      await this.inventoryRepository.findByProductIds(productIds);

    const inventoryByProductId = new Map(
      inventories.map((inv) => [inv.productId, inv]),
    );

    const items: CatalogProductItemOutput[] = products.map((product) => {
      const inv = inventoryByProductId.get(product.id);
      const availableUnits = inv ? inv.available : 0;
      const isAvailable = product.isAvailable && availableUnits > 0;

      return {
        id: product.id,
        sku: product.sku.value,
        name: product.name,
        description: product.description,
        priceCents: product.priceCents,
        availableUnits,
        isAvailable,
        mainImageUrl: product.mainImageUrl,
      };
    });

    return ok({ items });
  }
}
