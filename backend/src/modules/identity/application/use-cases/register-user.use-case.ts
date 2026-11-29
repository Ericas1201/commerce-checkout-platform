import { randomUUID } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  conflict,
  unprocessable,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import { UserAccount } from '../../domain/user-account';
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
import { isPasswordStrong } from './password-validator';

export interface RegisterUserInput {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

export interface AuthOutput {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone: string;
  };
  token: string;
}

@Injectable()
export class RegisterUserUseCase {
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

  async execute(
    input: RegisterUserInput,
  ): Promise<Result<AuthOutput, AppError>> {
    const normalizedEmail = input.email.toLowerCase().trim();

    if (
      !normalizedEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      return err(
        unprocessable(
          'INVALID_EMAIL',
          'El formato del correo electrónico no es válido.',
        ),
      );
    }

    if (!input.fullName || input.fullName.trim().length < 2) {
      return err(
        unprocessable(
          'INVALID_FULL_NAME',
          'El nombre completo debe tener al menos 2 caracteres.',
        ),
      );
    }

    if (!input.phone || input.phone.trim().length < 7) {
      return err(
        unprocessable(
          'INVALID_PHONE',
          'El teléfono debe tener al menos 7 caracteres.',
        ),
      );
    }

    if (!isPasswordStrong(input.password)) {
      return err(
        unprocessable(
          'WEAK_PASSWORD',
          'La contraseña no cumple los requisitos de seguridad (mínimo 12 caracteres, mayúscula, minúscula, número y símbolo).',
        ),
      );
    }

    const existingUser = await this.userRepository.findByEmail(normalizedEmail);
    if (existingUser) {
      return err(
        conflict(
          'EMAIL_ALREADY_REGISTERED',
          'El correo ya se encuentra registrado.',
        ),
      );
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const now = this.clock.now();

    const newUser = new UserAccount({
      id: randomUUID(),
      email: normalizedEmail,
      passwordHash,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      tokenVersion: 0,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    });

    const savedUser = await this.userRepository.save(newUser);

    const token = await this.tokenService.generateToken({
      sub: savedUser.id,
      tokenType: 'USER',
      tokenVersion: savedUser.tokenVersion,
    });

    return ok({
      user: {
        id: savedUser.id,
        email: savedUser.email,
        fullName: savedUser.fullName,
        phone: savedUser.phone,
      },
      token,
    });
  }
}
