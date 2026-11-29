import { ApiProperty } from '@nestjs/swagger';

export class ProductImageDto {
  @ApiProperty({ example: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })
  id!: string;

  @ApiProperty({ example: 'https://cdn.dummyjson.com/products/1/1.jpg' })
  url!: string;

  @ApiProperty({ example: 0 })
  sortOrder!: number;

  @ApiProperty({ example: true })
  isPrimary!: boolean;
}

export class CatalogProductItemDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'DJ-0001-ESSENCE-MASCARA' })
  sku!: string;

  @ApiProperty({ example: 'Essence Mascara Lash Princess' })
  name!: string;

  @ApiProperty({ example: 'Máscara de pestañas con efecto volumen.' })
  description!: string;

  @ApiProperty({
    description: 'Precio unitario en centavos COP',
    example: 3996000,
  })
  priceCents!: number;

  @ApiProperty({
    description: 'Unidades disponibles (on_hand - reserved)',
    example: 12,
  })
  availableUnits!: number;

  @ApiProperty({ example: true })
  isAvailable!: boolean;

  @ApiProperty({
    nullable: true,
    example: 'https://cdn.dummyjson.com/products/1/1.jpg',
  })
  mainImageUrl!: string | null;
}

export class ProductDetailDto extends CatalogProductItemDto {
  @ApiProperty({ type: [ProductImageDto] })
  images!: ProductImageDto[];
}
