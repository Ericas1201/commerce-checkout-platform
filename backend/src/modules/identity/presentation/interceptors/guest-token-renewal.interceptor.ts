import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Response } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  GUEST_SESSION_REPOSITORY_PORT,
  type GuestSessionRepositoryPort,
} from '../../application/ports/guest-session-repository.port';
import {
  TOKEN_SERVICE_PORT,
  type TokenServicePort,
} from '../../application/ports/token-service.port';

@Injectable()
export class GuestTokenRenewalInterceptor implements NestInterceptor {
  constructor(
    @Inject(GUEST_SESSION_REPOSITORY_PORT)
    private readonly guestSessionRepository: GuestSessionRepositoryPort,
    @Inject(TOKEN_SERVICE_PORT)
    private readonly tokenService: TokenServicePort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const http = context.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse<Response>();

    // Actor autenticado en la petición (inyectado por el Guard o middleware)
    const actor = request.actor ?? request.user;

    if (actor && actor.identityType === 'GUEST' && actor.id) {
      const session = await this.guestSessionRepository.findById(actor.id);
      const now = this.clock.now();

      if (
        session &&
        session.isValid(now) &&
        session.tokenVersion === actor.tokenVersion
      ) {
        session.renew(now, 7);
        await this.guestSessionRepository.save(session);

        const renewedToken = await this.tokenService.generateToken({
          sub: session.id,
          tokenType: 'GUEST',
          tokenVersion: session.tokenVersion,
        });

        if (response && typeof response.setHeader === 'function') {
          response.setHeader('X-Renewed-Access-Token', renewedToken);
        }
      }
    }

    return next.handle().pipe(
      tap(() => {
        // Asegura que las cabeceras personalizadas se expongan a los clientes HTTP en el navegador
        if (
          response &&
          typeof response.setHeader === 'function' &&
          response.getHeader('X-Renewed-Access-Token')
        ) {
          const currentExpose = response.getHeader(
            'Access-Control-Expose-Headers',
          );
          const exposeList = currentExpose
            ? `${currentExpose}, X-Renewed-Access-Token`
            : 'X-Renewed-Access-Token';
          response.setHeader('Access-Control-Expose-Headers', exposeList);
        }
      }),
    );
  }
}
