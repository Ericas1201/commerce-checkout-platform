import { Inject, Injectable } from '@nestjs/common';
import { notFound, AppError } from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import {
  USER_REPOSITORY_PORT,
  type UserRepositoryPort,
} from '../ports/user-repository.port';

export interface GetUserProfileInput {
  userId: string;
}

export interface UserProfileOutput {
  id: string;
  email: string;
  fullName: string;
  phone: string;
}

@Injectable()
export class GetUserProfileUseCase {
  constructor(
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(
    input: GetUserProfileInput,
  ): Promise<Result<UserProfileOutput, AppError>> {
    const user = await this.userRepository.findById(input.userId);

    if (!user) {
      return err(notFound('USER_NOT_FOUND', 'Usuario no encontrado.'));
    }

    return ok({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
    });
  }
}
