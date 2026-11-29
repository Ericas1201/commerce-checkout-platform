import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InventoryModule } from '../inventory/inventory.module';
import { CATALOG_REPOSITORY_PORT } from './application/ports/catalog-repository.port';
import { GetProductDetailBySkuUseCase } from './application/use-cases/get-product-detail-by-sku.use-case';
import { ListCatalogProductsUseCase } from './application/use-cases/list-catalog-products.use-case';
import { TypeOrmCatalogRepository } from './infrastructure/adapters/typeorm-catalog.repository';
import { ProductImageEntity } from './infrastructure/persistence/product-image.entity';
import { ProductEntity } from './infrastructure/persistence/product.entity';
import { CatalogController } from './presentation/controllers/catalog.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([ProductEntity, ProductImageEntity]),
    InventoryModule,
  ],
  controllers: [CatalogController],
  providers: [
    {
      provide: CATALOG_REPOSITORY_PORT,
      useClass: TypeOrmCatalogRepository,
    },
    TypeOrmCatalogRepository,
    ListCatalogProductsUseCase,
    GetProductDetailBySkuUseCase,
  ],
  exports: [
    CATALOG_REPOSITORY_PORT,
    TypeOrmCatalogRepository,
    ListCatalogProductsUseCase,
    GetProductDetailBySkuUseCase,
  ],
})
export class CatalogModule {}
