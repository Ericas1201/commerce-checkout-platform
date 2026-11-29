import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class GuestAuthRequestDto {
  @ApiPropertyOptional({
    description: 'Token JWT de invitado existente a recuperar/renovar',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsOptional()
  @IsString()
  guestToken?: string;
}

export class RegisterUserDto {
  @ApiProperty({
    description: 'Correo electrónico del usuario',
    example: 'cliente@ejemplo.com',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description:
      'Contraseña segura (mínimo 12 caracteres, mayúscula, minúscula, número y símbolo)',
    example: 'SeguraP@ssw0rd123!',
  })
  @IsString()
  @MinLength(12)
  password!: string;

  @ApiProperty({
    description: 'Nombre completo del usuario',
    example: 'Juan Pérez',
  })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({
    description: 'Teléfono de contacto',
    example: '+573001234567',
  })
  @IsString()
  @MinLength(7)
  phone!: string;
}

export class LoginUserDto {
  @ApiProperty({
    description: 'Correo electrónico registrado',
    example: 'cliente@ejemplo.com',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'Contraseña del usuario',
    example: 'SeguraP@ssw0rd123!',
  })
  @IsString()
  password!: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({
    description: 'Nuevo nombre completo',
    example: 'Juan Carlos Pérez',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Nuevo teléfono de contacto',
    example: '+573109876543',
  })
  @IsOptional()
  @IsString()
  @MinLength(7)
  phone?: string;
}
