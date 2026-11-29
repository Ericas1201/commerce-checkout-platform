import { Inject, Injectable } from '@nestjs/common';
import { notFound, AppError } from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  USER_REPOSITORY_PORT,
  type UserRepositoryPort,
} from '../ports/user-repository.port';

export interface LogoutUserInput {
  userId: string;
}

@Injectable()
export class LogoutUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: UserRepositoryPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: LogoutUserInput,
  ): Promise<Result<{ success: boolean }, AppError>> {
    const user = await this.userRepository.findById(input.userId);

    if (!user) {
      return err(notFound('USER_NOT_FOUND', 'Usuario no encontrado.'));
    }

    user.incrementTokenVersion(this.clock.now());
    await this.userRepository.save(user);

    return ok({ success: true });
  }
}
