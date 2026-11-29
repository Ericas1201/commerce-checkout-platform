import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class AddCartItemDto {
  @ApiPropertyOptional({
    description: 'ID interno del producto (alternativa al SKU)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiPropertyOptional({
    description: 'SKU del producto (alternativa al ID)',
    example: 'DJ-0001-ESSENCE-MASCARA',
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  sku?: string;

  @ApiProperty({
    description: 'Cantidad a agregar (entero >= 1)',
    example: 2,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class UpdateCartItemQuantityDto {
  @ApiProperty({
    description: 'Nueva cantidad del producto (entero >= 1)',
    example: 3,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}
