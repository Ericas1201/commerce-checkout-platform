import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsString, Max, Min } from 'class-validator';

export class CreateCardPaymentDto {
  @ApiProperty()
  @IsString()
  orderId!: string;

  @ApiProperty({ description: 'Payload JWE cifrado por el frontend con la llave pública de tokenización de Wompi' })
  @IsString()
  encryptedCardPayload!: string;

  @ApiProperty()
  @IsString()
  acceptanceToken!: string;

  @ApiProperty()
  @IsString()
  acceptPersonalAuth!: string;

  @ApiProperty({ minimum: 1, maximum: 48 })
  @IsInt()
  @Min(1)
  @Max(48)
  installments!: number;
}
