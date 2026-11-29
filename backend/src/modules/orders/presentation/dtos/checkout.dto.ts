import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class CreateCheckoutQuoteDto {
  @ApiPropertyOptional({ description: 'ID interno del producto' })
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiPropertyOptional({ description: 'SKU del producto' })
  @IsOptional()
  @IsString()
  sku?: string;

  @ApiProperty({ description: 'Cantidad', minimum: 1 })
  @IsOptional()
  quantity?: number;
}

export class CreateOrderDto {
  @ApiProperty({
    description: 'Nombre completo de contacto y entrega',
    example: 'Juan Pérez',
  })
  @IsString()
  @MinLength(2)
  customerFullName!: string;

  @ApiProperty({
    description: 'Correo electrónico',
    example: 'juan@example.com',
  })
  @IsEmail()
  customerEmail!: string;

  @ApiProperty({
    description: 'Teléfono de contacto',
    example: '+573001234567',
  })
  @IsString()
  @MinLength(7)
  customerPhone!: string;

  @ApiProperty({
    description: 'Dirección de despacho',
    example: 'Calle 100 # 15-20',
  })
  @IsString()
  @MinLength(5)
  shippingAddressLine!: string;

  @ApiProperty({ description: 'Ciudad de despacho', example: 'Bogotá' })
  @IsString()
  @MinLength(2)
  shippingCity!: string;

  @ApiProperty({ description: 'Región/departamento', example: 'Cundinamarca' })
  @IsString()
  @MinLength(2)
  shippingRegion!: string;

  @ApiPropertyOptional({ description: 'Notas de entrega' })
  @IsOptional()
  @IsString()
  shippingNotes?: string;

  @ApiPropertyOptional({
    description: 'Confirmación explícita del nuevo precio cuando cambió',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  confirmPrice?: boolean;
}
