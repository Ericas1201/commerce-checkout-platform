import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TransferGuestCartToUserUseCase } from '../../../cart/application/use-cases/transfer-guest-cart.use-case';
import { CreateOrRecoverGuestSessionUseCase } from '../../application/use-cases/create-or-recover-guest-session.use-case';
import { LoginUserUseCase } from '../../application/use-cases/login-user.use-case';
import { LogoutUserUseCase } from '../../application/use-cases/logout-user.use-case';
import { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case';
import {
  GuestAuthRequestDto,
  LoginUserDto,
  RegisterUserDto,
} from '../dtos/auth.dto';
import {
  CurrentActor,
  type CurrentActorInfo,
} from '../guards/current-actor.decorator';
import { JwtPermissionsGuard } from '../guards/jwt-permissions.guard';
import { RequirePermissions } from '../guards/require-permissions.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly guestSessionUseCase: CreateOrRecoverGuestSessionUseCase,
    private readonly registerUserUseCase: RegisterUserUseCase,
    private readonly loginUserUseCase: LoginUserUseCase,
    private readonly logoutUserUseCase: LogoutUserUseCase,
    private readonly transferGuestCartUseCase: TransferGuestCartToUserUseCase,
  ) {}

  private extractBearerToken(authHeader?: string): string | undefined {
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7).trim() || undefined;
    }
    return undefined;
  }

  @Post('guest')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Crear o recuperar una sesión de invitado (7 días de vigencia)',
  })
  async createOrRecoverGuest(
    @Body() body?: GuestAuthRequestDto,
    @Headers('authorization') authHeader?: string,
  ) {
    const guestToken = body?.guestToken ?? this.extractBearerToken(authHeader);

    const result = await this.guestSessionUseCase.execute({ guestToken });
    if (!result.ok) {
      throw result.error;
    }

    return result.value;
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Registrar un nuevo usuario y emitir token JWT USER',
  })
  async register(
    @Body() dto: RegisterUserDto,
    @Headers('authorization') authHeader?: string,
  ) {
    const result = await this.registerUserUseCase.execute(dto);
    if (!result.ok) {
      throw result.error;
    }

    const guestToken = this.extractBearerToken(authHeader);
    let transferInfo: Record<string, unknown> = {};
    if (guestToken) {
      const transfer = await this.transferGuestCartUseCase.execute({
        userId: result.value.user.id,
        guestToken,
      });
      if (transfer.ok) {
        transferInfo = {
          transferredItems: transfer.value.transferredItems,
          omittedItems: transfer.value.omittedItems,
        };
      }
    }

    return { ...result.value, ...transferInfo };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Iniciar sesión con correo y contraseña y emitir token JWT USER',
  })
  async login(
    @Body() dto: LoginUserDto,
    @Headers('authorization') authHeader?: string,
  ) {
    const result = await this.loginUserUseCase.execute(dto);
    if (!result.ok) {
      throw result.error;
    }

    const guestToken = this.extractBearerToken(authHeader);
    let transferInfo: Record<string, unknown> = {};
    if (guestToken) {
      const transfer = await this.transferGuestCartUseCase.execute({
        userId: result.value.user.id,
        guestToken,
      });
      if (transfer.ok) {
        transferInfo = {
          transferredItems: transfer.value.transferredItems,
          omittedItems: transfer.value.omittedItems,
        };
      }
    }

    return { ...result.value, ...transferInfo };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtPermissionsGuard)
  @RequirePermissions('SESSION_LOGOUT')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cerrar sesión del usuario autenticado e invalidar tokens previos',
  })
  async logout(@CurrentActor() actor: CurrentActorInfo) {
    const result = await this.logoutUserUseCase.execute({ userId: actor.id });
    if (!result.ok) {
      throw result.error;
    }

    return result.value;
  }
}
