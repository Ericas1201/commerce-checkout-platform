import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GetUserProfileUseCase } from '../../application/use-cases/get-user-profile.use-case';
import { UpdateUserProfileUseCase } from '../../application/use-cases/update-user-profile.use-case';
import { UpdateProfileDto } from '../dtos/auth.dto';
import {
  CurrentActor,
  type CurrentActorInfo,
} from '../guards/current-actor.decorator';
import { JwtPermissionsGuard } from '../guards/jwt-permissions.guard';
import { RequirePermissions } from '../guards/require-permissions.decorator';

@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(JwtPermissionsGuard)
@Controller('me')
export class ProfileController {
  constructor(
    private readonly getUserProfileUseCase: GetUserProfileUseCase,
    private readonly updateUserProfileUseCase: UpdateUserProfileUseCase,
  ) {}

  @Get()
  @RequirePermissions('PROFILE_READ')
  @ApiOperation({
    summary: 'Consultar el perfil propio del usuario autenticado (USER)',
  })
  async getProfile(@CurrentActor() actor: CurrentActorInfo) {
    const result = await this.getUserProfileUseCase.execute({
      userId: actor.id,
    });
    if (!result.ok) {
      throw result.error;
    }

    return result.value;
  }

  @Patch()
  @RequirePermissions('PROFILE_WRITE')
  @ApiOperation({
    summary: 'Actualizar nombre y/o teléfono del usuario autenticado (USER)',
  })
  async updateProfile(
    @CurrentActor() actor: CurrentActorInfo,
    @Body() dto: UpdateProfileDto,
  ) {
    const result = await this.updateUserProfileUseCase.execute({
      userId: actor.id,
      fullName: dto.fullName,
      phone: dto.phone,
    });
    if (!result.ok) {
      throw result.error;
    }

    return result.value;
  }
}
