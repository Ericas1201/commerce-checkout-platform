import { ClockPort } from '../../../../shared/time/clock.port';
import { PasswordHasherPort } from '../ports/password-hasher.port';
import { TokenServicePort } from '../ports/token-service.port';
import { UserRepositoryPort } from '../ports/user-repository.port';
import { UserAccount } from '../../domain/user-account';
import { LoginUserUseCase } from './login-user.use-case';
import { LogoutUserUseCase } from './logout-user.use-case';
import { RegisterUserUseCase } from './register-user.use-case';

describe('Auth Use Cases', () => {
  let mockUserRepo: jest.Mocked<UserRepositoryPort>;
  let mockHasher: jest.Mocked<PasswordHasherPort>;
  let mockTokenService: jest.Mocked<TokenServicePort>;
  let mockClock: ClockPort;
  let fixedNow: Date;

  beforeEach(() => {
    fixedNow = new Date('2026-11-29T12:00:00.000Z');
    mockClock = { now: () => fixedNow };

    mockUserRepo = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      save: jest.fn().mockImplementation(async (u) => u),
    };

    mockHasher = {
      hash: jest
        .fn()
        .mockResolvedValue('$argon2id$v=19$m=65536,t=3,p=1$hashed_pass'),
      verify: jest.fn(),
    };

    mockTokenService = {
      generateToken: jest.fn().mockResolvedValue('jwt.user.token'),
      verifyToken: jest.fn(),
    };
  });

  describe('RegisterUserUseCase', () => {
    it('registra un usuario exitosamente con contraseña segura', async () => {
      mockUserRepo.findByEmail.mockResolvedValue(null);

      const useCase = new RegisterUserUseCase(
        mockUserRepo,
        mockHasher,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({
        email: '  Nuevo@Example.Com ',
        password: 'StrongP@ssw0rd123!',
        fullName: ' Juan Pérez ',
        phone: ' 3001234567 ',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.token).toBe('jwt.user.token');
        expect(result.value.user.email).toBe('nuevo@example.com');
        expect(result.value.user.fullName).toBe('Juan Pérez');
        expect(result.value.user.phone).toBe('3001234567');
      }

      expect(mockHasher.hash).toHaveBeenCalledWith('StrongP@ssw0rd123!');
      expect(mockUserRepo.save).toHaveBeenCalled();
    });

    it('falla si la contraseña es débil (<12 caracteres o sin símbolos)', async () => {
      const useCase = new RegisterUserUseCase(
        mockUserRepo,
        mockHasher,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({
        email: 'nuevo@example.com',
        password: 'short',
        fullName: 'Juan',
        phone: '3001234567',
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('WEAK_PASSWORD');
      }
    });

    it('falla si el correo ya existe en base de datos', async () => {
      const existing = new UserAccount({
        id: 'u-exists',
        email: 'existente@example.com',
        passwordHash: 'hash',
        fullName: 'Existente',
        phone: '1234567',
      });
      mockUserRepo.findByEmail.mockResolvedValue(existing);

      const useCase = new RegisterUserUseCase(
        mockUserRepo,
        mockHasher,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({
        email: 'existente@example.com',
        password: 'StrongP@ssw0rd123!',
        fullName: 'Juan',
        phone: '3001234567',
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('EMAIL_ALREADY_REGISTERED');
      }
    });
  });

  describe('LoginUserUseCase', () => {
    it('inicia sesión con credenciales válidas y resetea intentos fallidos', async () => {
      const user = new UserAccount({
        id: 'u-1',
        email: 'juan@example.com',
        passwordHash: 'valid-hash',
        fullName: 'Juan',
        phone: '123',
        failedLoginAttempts: 2,
      });
      mockUserRepo.findByEmail.mockResolvedValue(user);
      mockHasher.verify.mockResolvedValue(true);

      const useCase = new LoginUserUseCase(
        mockUserRepo,
        mockHasher,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({
        email: 'juan@example.com',
        password: 'ValidPass123!',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.token).toBe('jwt.user.token');
        expect(result.value.user.email).toBe('juan@example.com');
      }
      expect(user.failedLoginAttempts).toBe(0);
      expect(mockUserRepo.save).toHaveBeenCalledWith(user);
    });

    it('falla con credenciales inválidas y registra intento fallido', async () => {
      const user = new UserAccount({
        id: 'u-1',
        email: 'juan@example.com',
        passwordHash: 'valid-hash',
        fullName: 'Juan',
        phone: '123',
        failedLoginAttempts: 0,
      });
      mockUserRepo.findByEmail.mockResolvedValue(user);
      mockHasher.verify.mockResolvedValue(false);

      const useCase = new LoginUserUseCase(
        mockUserRepo,
        mockHasher,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({
        email: 'juan@example.com',
        password: 'WrongPassword!',
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('INVALID_CREDENTIALS');
      }
      expect(user.failedLoginAttempts).toBe(1);
    });

    it('bloquea la cuenta tras 5 intentos fallidos', async () => {
      const user = new UserAccount({
        id: 'u-1',
        email: 'juan@example.com',
        passwordHash: 'valid-hash',
        fullName: 'Juan',
        phone: '123',
        failedLoginAttempts: 4,
      });
      mockUserRepo.findByEmail.mockResolvedValue(user);
      mockHasher.verify.mockResolvedValue(false);

      const useCase = new LoginUserUseCase(
        mockUserRepo,
        mockHasher,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({
        email: 'juan@example.com',
        password: 'WrongPassword!',
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('ACCOUNT_LOCKED');
      }
      expect(user.isLocked(fixedNow)).toBe(true);
    });

    it('rechaza login de una cuenta bloqueada antes de verificar contraseña', async () => {
      const user = new UserAccount({
        id: 'u-1',
        email: 'juan@example.com',
        passwordHash: 'valid-hash',
        fullName: 'Juan',
        phone: '123',
        failedLoginAttempts: 5,
        lockedUntil: new Date('2026-11-29T12:15:00.000Z'),
      });
      mockUserRepo.findByEmail.mockResolvedValue(user);

      const useCase = new LoginUserUseCase(
        mockUserRepo,
        mockHasher,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({
        email: 'juan@example.com',
        password: 'ValidPass123!',
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('ACCOUNT_LOCKED');
      }
      expect(mockHasher.verify).not.toHaveBeenCalled();
    });
  });

  describe('LogoutUserUseCase', () => {
    it('incrementa tokenVersion del usuario', async () => {
      const user = new UserAccount({
        id: 'u-1',
        email: 'juan@example.com',
        passwordHash: 'valid-hash',
        fullName: 'Juan',
        phone: '123',
        tokenVersion: 1,
      });
      mockUserRepo.findById.mockResolvedValue(user);

      const useCase = new LogoutUserUseCase(mockUserRepo, mockClock);

      const result = await useCase.execute({ userId: 'u-1' });
      expect(result.ok).toBe(true);
      expect(user.tokenVersion).toBe(2);
      expect(mockUserRepo.save).toHaveBeenCalledWith(user);
    });

    it('retorna error si el usuario no existe', async () => {
      mockUserRepo.findById.mockResolvedValue(null);

      const useCase = new LogoutUserUseCase(mockUserRepo, mockClock);

      const result = await useCase.execute({ userId: 'non-existing' });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('USER_NOT_FOUND');
      }
    });
  });
});
