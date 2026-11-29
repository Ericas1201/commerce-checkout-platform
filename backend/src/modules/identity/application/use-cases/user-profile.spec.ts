import { ClockPort } from '../../../../shared/time/clock.port';
import { UserAccount } from '../../domain/user-account';
import { UserRepositoryPort } from '../ports/user-repository.port';
import { GetUserProfileUseCase } from './get-user-profile.use-case';
import { UpdateUserProfileUseCase } from './update-user-profile.use-case';

describe('User Profile Use Cases', () => {
  let mockUserRepo: jest.Mocked<UserRepositoryPort>;
  let mockClock: ClockPort;
  const fixedNow = new Date('2026-11-29T12:00:00.000Z');

  beforeEach(() => {
    mockClock = { now: () => fixedNow };
    mockUserRepo = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      save: jest.fn().mockImplementation(async (u) => u),
    };
  });

  describe('GetUserProfileUseCase', () => {
    it('retorna el perfil del usuario autenticado', async () => {
      mockUserRepo.findById.mockResolvedValue(
        new UserAccount({
          id: 'u-1',
          email: 'juan@example.com',
          passwordHash: 'hash',
          fullName: 'Juan Pérez',
          phone: '3001234567',
        }),
      );

      const useCase = new GetUserProfileUseCase(mockUserRepo);
      const result = await useCase.execute({ userId: 'u-1' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual({
          id: 'u-1',
          email: 'juan@example.com',
          fullName: 'Juan Pérez',
          phone: '3001234567',
        });
      }
    });

    it('retorna 404 si el usuario no existe', async () => {
      mockUserRepo.findById.mockResolvedValue(null);

      const useCase = new GetUserProfileUseCase(mockUserRepo);
      const result = await useCase.execute({ userId: 'u-404' });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('USER_NOT_FOUND');
        expect(result.error.statusCode).toBe(404);
      }
    });
  });

  describe('UpdateUserProfileUseCase', () => {
    it('actualiza nombre y teléfono del usuario', async () => {
      const user = new UserAccount({
        id: 'u-1',
        email: 'juan@example.com',
        passwordHash: 'hash',
        fullName: 'Juan Pérez',
        phone: '3001234567',
      });
      mockUserRepo.findById.mockResolvedValue(user);

      const useCase = new UpdateUserProfileUseCase(mockUserRepo, mockClock);
      const result = await useCase.execute({
        userId: 'u-1',
        fullName: 'Juan Carlos Pérez',
        phone: '3119998877',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.fullName).toBe('Juan Carlos Pérez');
        expect(result.value.phone).toBe('3119998877');
      }
      expect(mockUserRepo.save).toHaveBeenCalledWith(user);
    });

    it('rechaza si el nombre actualizado tiene menos de 2 caracteres', async () => {
      mockUserRepo.findById.mockResolvedValue(
        new UserAccount({
          id: 'u-1',
          email: 'juan@example.com',
          passwordHash: 'hash',
          fullName: 'Juan',
          phone: '3001234567',
        }),
      );

      const useCase = new UpdateUserProfileUseCase(mockUserRepo, mockClock);
      const result = await useCase.execute({
        userId: 'u-1',
        fullName: 'J',
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('INVALID_FULL_NAME');
      }
    });

    it('retorna 404 si el usuario a actualizar no existe', async () => {
      mockUserRepo.findById.mockResolvedValue(null);

      const useCase = new UpdateUserProfileUseCase(mockUserRepo, mockClock);
      const result = await useCase.execute({
        userId: 'u-404',
        fullName: 'Nuevo Nombre',
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('USER_NOT_FOUND');
      }
    });
  });
});
