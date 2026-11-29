import { Inject, Injectable } from '@nestjs/common';
import {
  notFound,
  unprocessable,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  USER_REPOSITORY_PORT,
  type UserRepositoryPort,
} from '../ports/user-repository.port';
import { UserProfileOutput } from './get-user-profile.use-case';

export interface UpdateUserProfileInput {
  userId: string;
  fullName?: string;
  phone?: string;
}

@Injectable()
export class UpdateUserProfileUseCase {
  constructor(
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: UserRepositoryPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: UpdateUserProfileInput,
  ): Promise<Result<UserProfileOutput, AppError>> {
    const user = await this.userRepository.findById(input.userId);

    if (!user) {
      return err(notFound('USER_NOT_FOUND', 'Usuario no encontrado.'));
    }

    const newFullName =
      input.fullName !== undefined ? input.fullName.trim() : user.fullName;
    const newPhone =
      input.phone !== undefined ? input.phone.trim() : user.phone;

    if (!newFullName || newFullName.length < 2) {
      return err(
        unprocessable(
          'INVALID_FULL_NAME',
          'El nombre completo debe tener al menos 2 caracteres.',
        ),
      );
    }

    if (!newPhone || newPhone.length < 7) {
      return err(
        unprocessable(
          'INVALID_PHONE',
          'El teléfono debe tener al menos 7 caracteres.',
        ),
      );
    }

    user.updateProfile(newFullName, newPhone, this.clock.now());
    const saved = await this.userRepository.save(user);

    return ok({
      id: saved.id,
      email: saved.email,
      fullName: saved.fullName,
      phone: saved.phone,
    });
  }
}
