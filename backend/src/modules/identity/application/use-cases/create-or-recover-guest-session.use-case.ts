import { randomUUID } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../../shared/errors/app-error';
import { ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import { GuestSession } from '../../domain/guest-session';
import {
  GUEST_SESSION_REPOSITORY_PORT,
  type GuestSessionRepositoryPort,
} from '../ports/guest-session-repository.port';
import {
  TOKEN_SERVICE_PORT,
  type TokenServicePort,
} from '../ports/token-service.port';

export interface CreateOrRecoverGuestSessionInput {
  guestToken?: string;
}

export interface GuestSessionOutput {
  session: {
    id: string;
    expiresAt: Date;
  };
  token: string;
  isNew: boolean;
}

@Injectable()
export class CreateOrRecoverGuestSessionUseCase {
  constructor(
    @Inject(GUEST_SESSION_REPOSITORY_PORT)
    private readonly guestSessionRepository: GuestSessionRepositoryPort,
    @Inject(TOKEN_SERVICE_PORT)
    private readonly tokenService: TokenServicePort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: CreateOrRecoverGuestSessionInput = {},
  ): Promise<Result<GuestSessionOutput, AppError>> {
    const now = this.clock.now();

    if (input.guestToken) {
      const verification = await this.tokenService.verifyToken(
        input.guestToken,
      );

      if (verification.ok && verification.value.tokenType === 'GUEST') {
        const session = await this.guestSessionRepository.findById(
          verification.value.sub,
        );

        if (
          session &&
          session.isValid(now) &&
          session.tokenVersion === verification.value.tokenVersion
        ) {
          session.renew(now, 7);
          await this.guestSessionRepository.save(session);

          const token = await this.tokenService.generateToken({
            sub: session.id,
            tokenType: 'GUEST',
            tokenVersion: session.tokenVersion,
          });

          return ok({
            session: {
              id: session.id,
              expiresAt: session.expiresAt,
            },
            token,
            isNew: false,
          });
        }
      }
    }

    // Si no había token o estaba expirado/cerrado/inválido, se crea una sesión nueva de 7 días
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const newSession = new GuestSession({
      id: randomUUID(),
      tokenVersion: 0,
      expiresAt,
      closedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const savedSession = await this.guestSessionRepository.save(newSession);

    const token = await this.tokenService.generateToken({
      sub: savedSession.id,
      tokenType: 'GUEST',
      tokenVersion: savedSession.tokenVersion,
    });

    return ok({
      session: {
        id: savedSession.id,
        expiresAt: savedSession.expiresAt,
      },
      token,
      isNew: true,
    });
  }
}
