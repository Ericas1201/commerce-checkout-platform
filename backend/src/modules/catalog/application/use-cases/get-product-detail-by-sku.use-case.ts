import { Inject, Injectable } from '@nestjs/common';
import { notFound, AppError } from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import {
  INVENTORY_REPOSITORY_PORT,
  type InventoryRepositoryPort,
} from '../../../inventory/application/ports/inventory-repository.port';
import {
  CATALOG_REPOSITORY_PORT,
  type CatalogRepositoryPort,
} from '../ports/catalog-repository.port';

export interface ProductImageOutput {
  id: string;
  url: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductDetailOutput {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  availableUnits: number;
  isAvailable: boolean;
  mainImageUrl: string | null;
  images: ProductImageOutput[];
}

@Injectable()
export class GetProductDetailBySkuUseCase {
  constructor(
    @Inject(CATALOG_REPOSITORY_PORT)
    private readonly catalogRepository: CatalogRepositoryPort,
    @Inject(INVENTORY_REPOSITORY_PORT)
    private readonly inventoryRepository: InventoryRepositoryPort,
  ) {}

  async execute(input: {
    sku: string;
  }): Promise<Result<ProductDetailOutput, AppError>> {
    const product = await this.catalogRepository.findBySku(input.sku);

    if (!product) {
      return err(
        notFound(
          'PRODUCT_NOT_FOUND',
          `No se encontró el producto con SKU "${input.sku}".`,
        ),
      );
    }

    const inventory = await this.inventoryRepository.findByProductId(
      product.id,
    );
    const availableUnits = inventory ? inventory.available : 0;
    const isAvailable = product.isAvailable && availableUnits > 0;

    return ok({
      id: product.id,
      sku: product.sku.value,
      name: product.name,
      description: product.description,
      priceCents: product.priceCents,
      availableUnits,
      isAvailable,
      mainImageUrl: product.mainImageUrl,
      images: product.images.map((img) => ({
        id: img.id,
        url: img.url,
        sortOrder: img.sortOrder,
        isPrimary: img.isPrimary,
      })),
    });
  }
}
