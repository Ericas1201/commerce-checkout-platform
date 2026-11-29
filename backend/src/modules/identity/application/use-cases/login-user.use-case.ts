import { Inject, Injectable } from '@nestjs/common';
import {
  forbidden,
  unauthorized,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  PASSWORD_HASHER_PORT,
  type PasswordHasherPort,
} from '../ports/password-hasher.port';
import {
  TOKEN_SERVICE_PORT,
  type TokenServicePort,
} from '../ports/token-service.port';
import {
  USER_REPOSITORY_PORT,
  type UserRepositoryPort,
} from '../ports/user-repository.port';
import { AuthOutput } from './register-user.use-case';

export interface LoginUserInput {
  email: string;
  password: string;
}

@Injectable()
export class LoginUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: UserRepositoryPort,
    @Inject(PASSWORD_HASHER_PORT)
    private readonly passwordHasher: PasswordHasherPort,
    @Inject(TOKEN_SERVICE_PORT)
    private readonly tokenService: TokenServicePort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(input: LoginUserInput): Promise<Result<AuthOutput, AppError>> {
    const normalizedEmail = input.email.toLowerCase().trim();
    const user = await this.userRepository.findByEmail(normalizedEmail);
    const now = this.clock.now();

    if (!user) {
      return err(
        unauthorized('INVALID_CREDENTIALS', 'Credenciales inválidas.'),
      );
    }

    if (user.isLocked(now)) {
      return err(
        forbidden(
          'ACCOUNT_LOCKED',
          'Cuenta bloqueada temporalmente por exceso de intentos fallidos. Intente más tarde.',
        ),
      );
    }

    const isPasswordValid = await this.passwordHasher.verify(
      input.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      user.recordFailedLogin(now);
      await this.userRepository.save(user);

      if (user.isLocked(now)) {
        return err(
          forbidden(
            'ACCOUNT_LOCKED',
            'Cuenta bloqueada temporalmente tras 5 intentos fallidos. Intente de nuevo en 15 minutos.',
          ),
        );
      }

      return err(
        unauthorized('INVALID_CREDENTIALS', 'Credenciales inválidas.'),
      );
    }

    user.resetFailedLogins(now);
    await this.userRepository.save(user);

    const token = await this.tokenService.generateToken({
      sub: user.id,
      tokenType: 'USER',
      tokenVersion: user.tokenVersion,
    });

    return ok({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
      },
      token,
    });
  }
}
