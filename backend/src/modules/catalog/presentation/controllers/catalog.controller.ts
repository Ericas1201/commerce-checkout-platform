import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { GetProductDetailBySkuUseCase } from '../../application/use-cases/get-product-detail-by-sku.use-case';
import { ListCatalogProductsUseCase } from '../../application/use-cases/list-catalog-products.use-case';

@ApiTags('catalog')
@Controller('catalog/products')
export class CatalogController {
  constructor(
    private readonly listCatalogProductsUseCase: ListCatalogProductsUseCase,
    private readonly getProductDetailBySkuUseCase: GetProductDetailBySkuUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Listar productos del catálogo con precio en centavos, disponibilidad real, SKU e imagen principal',
  })
  async listProducts() {
    const result = await this.listCatalogProductsUseCase.execute();
    if (!result.ok) {
      throw result.error;
    }

    return result.value;
  }

  @Get(':sku')
  @ApiParam({
    name: 'sku',
    description: 'SKU único del producto',
    example: 'DJ-0001-ESSENCE-MASCARA',
  })
  @ApiOperation({
    summary:
      'Consultar el detalle de un producto por su SKU, incluyendo su galería de imágenes',
  })
  async getProductBySku(@Param('sku') sku: string) {
    const result = await this.getProductDetailBySkuUseCase.execute({ sku });
    if (!result.ok) {
      throw result.error;
    }

    return result.value;
  }
}
