import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { forbidden, unauthorized } from '../../../../shared/errors/app-error';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  GUEST_SESSION_REPOSITORY_PORT,
  type GuestSessionRepositoryPort,
} from '../../application/ports/guest-session-repository.port';
import {
  PERMISSION_REPOSITORY_PORT,
  type PermissionRepositoryPort,
} from '../../application/ports/permission-repository.port';
import {
  TOKEN_SERVICE_PORT,
  type TokenServicePort,
} from '../../application/ports/token-service.port';
import {
  USER_REPOSITORY_PORT,
  type UserRepositoryPort,
} from '../../application/ports/user-repository.port';
import { CurrentActorInfo } from './current-actor.decorator';
import { PERMISSIONS_METADATA_KEY } from './require-permissions.decorator';

@Injectable()
export class JwtPermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_SERVICE_PORT)
    private readonly tokenService: TokenServicePort,
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: UserRepositoryPort,
    @Inject(GUEST_SESSION_REPOSITORY_PORT)
    private readonly guestSessionRepository: GuestSessionRepositoryPort,
    @Inject(PERMISSION_REPOSITORY_PORT)
    private readonly permissionRepository: PermissionRepositoryPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined =
      request.headers?.authorization ?? request.headers?.Authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw unauthorized(
        'MISSING_TOKEN',
        'Se requiere un token de autenticación Bearer.',
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw unauthorized('MISSING_TOKEN', 'El token Bearer está vacío.');
    }

    const verification = await this.tokenService.verifyToken(token);
    if (!verification.ok) {
      const code =
        verification.error === 'EXPIRED_TOKEN'
          ? 'TOKEN_EXPIRED'
          : 'INVALID_TOKEN';
      throw unauthorized(code, 'El token de acceso es inválido o ha expirado.');
    }

    const payload = verification.value;
    const now = this.clock.now();

    if (payload.tokenType === 'USER') {
      const user = await this.userRepository.findById(payload.sub);
      if (!user) {
        throw unauthorized(
          'USER_NOT_FOUND',
          'El usuario asociado al token no existe.',
        );
      }
      if (user.tokenVersion !== payload.tokenVersion) {
        throw unauthorized(
          'TOKEN_REVOKED',
          'La sesión ha sido revocada. Inicie sesión nuevamente.',
        );
      }
    } else if (payload.tokenType === 'GUEST') {
      const session = await this.guestSessionRepository.findById(payload.sub);
      if (!session || !session.isValid(now)) {
        throw unauthorized(
          'GUEST_SESSION_EXPIRED',
          'La sesión de invitado ha expirado o fue cerrada.',
        );
      }
      if (session.tokenVersion !== payload.tokenVersion) {
        throw unauthorized(
          'TOKEN_REVOKED',
          'La sesión de invitado fue revocada.',
        );
      }
    } else {
      throw unauthorized('INVALID_TOKEN_TYPE', 'Tipo de identidad inválido.');
    }

    const requiredPermissions =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_METADATA_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    for (const permission of requiredPermissions) {
      const allowed = await this.permissionRepository.hasPermission(
        payload.tokenType,
        permission,
      );
      if (!allowed) {
        throw forbidden(
          'INSUFFICIENT_PERMISSIONS',
          `La identidad de tipo ${payload.tokenType} no posee el permiso requerido (${permission}).`,
        );
      }
    }

    const actor: CurrentActorInfo = {
      id: payload.sub,
      identityType: payload.tokenType,
      tokenVersion: payload.tokenVersion,
    };

    request.actor = actor;
    request.user = actor;

    return true;
  }
}
