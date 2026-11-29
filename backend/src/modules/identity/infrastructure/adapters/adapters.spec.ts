import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Argon2PasswordHasher } from './argon2-password-hasher';
import { JwtTokenService } from './jwt-token-service';
import { TypeOrmCustomerRepository } from './typeorm-customer.repository';
import { TypeOrmGuestSessionRepository } from './typeorm-guest-session.repository';
import { TypeOrmPermissionRepository } from './typeorm-permission.repository';
import { TypeOrmUserRepository } from './typeorm-user.repository';
import { UserAccount } from '../../domain/user-account';
import { GuestSession } from '../../domain/guest-session';
import { Customer } from '../../domain/customer';
import { UserEntity } from '../persistence/user.entity';
import { GuestSessionEntity } from '../persistence/guest-session.entity';
import { CustomerEntity } from '../persistence/customer.entity';
import { IdentityPermissionEntity } from '../persistence/identity-permission.entity';

describe('Identity Infrastructure Adapters', () => {
  describe('Argon2PasswordHasher', () => {
    const hasher = new Argon2PasswordHasher();

    it('genera un hash con formato PHC $argon2id$ y lo verifica', async () => {
      const password = 'CorrectHorseBatteryStaple123!';
      const hash = await hasher.hash(password);

      expect(hash.startsWith('$argon2id$')).toBe(true);
      expect(await hasher.verify(password, hash)).toBe(true);
      expect(await hasher.verify('wrongPassword', hash)).toBe(false);
    });

    it('devuelve false ante un hash corrupto o inválido', async () => {
      expect(await hasher.verify('pass', 'invalid-hash')).toBe(false);
    });
  });

  describe('JwtTokenService', () => {
    const configMock = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const values: Record<string, string> = {
          JWT_SECRET: 'super-secret-test-key-32-bytes-long!',
          JWT_ISSUER: 'commerce-checkout-test',
          JWT_AUDIENCE: 'commerce-checkout-web-test',
          JWT_ALGORITHM: 'HS256',
        };
        return values[key] ?? defaultValue;
      }),
    } as unknown as ConfigService;

    const tokenService = new JwtTokenService(configMock);

    it('emite y valida un token JWT con payload { sub, aud, tokenType, tokenVersion }', async () => {
      const token = await tokenService.generateToken({
        sub: 'user-uuid-1',
        tokenType: 'USER',
        tokenVersion: 2,
      });

      const result = await tokenService.verifyToken(token);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.sub).toBe('user-uuid-1');
        expect(result.value.aud).toBe('commerce-checkout-web-test');
        expect(result.value.tokenType).toBe('USER');
        expect(result.value.tokenVersion).toBe(2);
      }
    });

    it('retorna EXPIRED_TOKEN si el token ha vencido', async () => {
      // Expiración inmediata (-10 segundos)
      const token = await tokenService.generateToken(
        {
          sub: 'guest-1',
          tokenType: 'GUEST',
          tokenVersion: 0,
        },
        -10,
      );

      const result = await tokenService.verifyToken(token);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe('EXPIRED_TOKEN');
      }
    });

    it('retorna INVALID_TOKEN si el token está firmado con otra clave o tiene formato erróneo', async () => {
      const otherConfig = {
        get: jest.fn((key: string, defaultValue?: string) => {
          if (key === 'JWT_SECRET')
            return 'different-secret-for-signing-test-32-bytes!';
          if (key === 'JWT_ALGORITHM') return 'HS256';
          return defaultValue;
        }),
      } as unknown as ConfigService;
      const otherService = new JwtTokenService(otherConfig);
      const token = await otherService.generateToken({
        sub: 'intruder',
        tokenType: 'USER',
        tokenVersion: 1,
      });

      const result = await tokenService.verifyToken(token);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe('INVALID_TOKEN');
      }
    });
  });

  describe('TypeOrmUserRepository', () => {
    let mockRepo: jest.Mocked<Partial<Repository<UserEntity>>>;
    let repo: TypeOrmUserRepository;

    beforeEach(() => {
      mockRepo = {
        findOne: jest.fn(),
        save: jest.fn(),
      };
      repo = new TypeOrmUserRepository(mockRepo as Repository<UserEntity>);
    });

    it('encuentra usuario por email normalizado a minúsculas', async () => {
      const entity = new UserEntity();
      entity.id = 'u-1';
      entity.email = 'juan@example.com';
      entity.passwordHash = '$argon2id$...';
      entity.fullName = 'Juan';
      entity.phone = '123';
      entity.tokenVersion = 0;
      entity.failedLoginAttempts = 0;
      entity.lockedUntil = null;
      entity.createdAt = new Date();
      entity.updatedAt = new Date();

      (mockRepo.findOne as jest.Mock).mockResolvedValue(entity);

      const found = await repo.findByEmail('  JUAN@EXAMPLE.COM ');
      expect(mockRepo.findOne).toHaveBeenCalledWith({
        where: { email: 'juan@example.com' },
      });
      expect(found).not.toBeNull();
      expect(found?.email).toBe('juan@example.com');
    });

    it('guarda usuario mapeando a entidad y dominio', async () => {
      const user = new UserAccount({
        id: 'u-1',
        email: 'juan@example.com',
        passwordHash: '$argon2id$...',
        fullName: 'Juan',
        phone: '123',
      });

      (mockRepo.save as jest.Mock).mockImplementation(async (e) => ({
        ...e,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const saved = await repo.save(user);
      expect(saved.id).toBe('u-1');
      expect(mockRepo.save).toHaveBeenCalled();
    });
  });

  describe('TypeOrmGuestSessionRepository', () => {
    let mockRepo: jest.Mocked<Partial<Repository<GuestSessionEntity>>>;
    let repo: TypeOrmGuestSessionRepository;

    beforeEach(() => {
      mockRepo = {
        findOne: jest.fn(),
        save: jest.fn(),
      };
      repo = new TypeOrmGuestSessionRepository(
        mockRepo as Repository<GuestSessionEntity>,
      );
    });

    it('encuentra sesión por id y guarda mapeando a entidad', async () => {
      const entity = new GuestSessionEntity();
      entity.id = 'g-1';
      entity.tokenVersion = 0;
      entity.expiresAt = new Date('2026-12-05');
      entity.closedAt = null;
      entity.createdAt = new Date();
      entity.updatedAt = new Date();

      (mockRepo.findOne as jest.Mock).mockResolvedValue(entity);

      const found = await repo.findById('g-1');
      expect(found?.id).toBe('g-1');

      (mockRepo.save as jest.Mock).mockResolvedValue(entity);
      const session = new GuestSession({
        id: 'g-1',
        expiresAt: new Date('2026-12-05'),
      });
      const saved = await repo.save(session);
      expect(saved.id).toBe('g-1');
    });
  });

  describe('TypeOrmCustomerRepository', () => {
    let mockRepo: jest.Mocked<Partial<Repository<CustomerEntity>>>;
    let repo: TypeOrmCustomerRepository;

    beforeEach(() => {
      mockRepo = {
        findOne: jest.fn(),
        save: jest.fn(),
      };
      repo = new TypeOrmCustomerRepository(
        mockRepo as Repository<CustomerEntity>,
      );
    });

    it('guarda cliente mapeando entidad y dominio', async () => {
      const entity = new CustomerEntity();
      entity.id = 'c-1';
      entity.userId = 'u-1';
      entity.guestSessionId = null;
      entity.fullName = 'Juan';
      entity.email = 'juan@example.com';
      entity.phone = '123';
      entity.addressLine = 'Dir';
      entity.city = 'City';
      entity.region = 'Reg';
      entity.notes = null;
      entity.createdAt = new Date();
      entity.updatedAt = new Date();

      (mockRepo.save as jest.Mock).mockResolvedValue(entity);

      const customer = new Customer({
        id: 'c-1',
        userId: 'u-1',
        fullName: 'Juan',
        email: 'juan@example.com',
        phone: '123',
        addressLine: 'Dir',
        city: 'City',
        region: 'Reg',
      });

      const saved = await repo.save(customer);
      expect(saved.id).toBe('c-1');
    });
  });

  describe('TypeOrmPermissionRepository', () => {
    let mockRepo: jest.Mocked<Partial<Repository<IdentityPermissionEntity>>>;
    let repo: TypeOrmPermissionRepository;

    beforeEach(() => {
      mockRepo = {
        find: jest.fn(),
        count: jest.fn(),
      };
      repo = new TypeOrmPermissionRepository(
        mockRepo as Repository<IdentityPermissionEntity>,
      );
    });

    it('obtiene lista de permisos por tipo de identidad', async () => {
      (mockRepo.find as jest.Mock).mockResolvedValue([
        { permissionCode: 'CART_READ' },
        { permissionCode: 'CART_WRITE' },
      ]);

      const permissions = await repo.findPermissionsByType('GUEST');
      expect(permissions).toEqual(['CART_READ', 'CART_WRITE']);
    });

    it('verifica si un tipo de identidad tiene permiso', async () => {
      (mockRepo.count as jest.Mock)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0);

      expect(await repo.hasPermission('USER', 'PROFILE_READ')).toBe(true);
      expect(await repo.hasPermission('GUEST', 'PROFILE_READ')).toBe(false);
    });
  });
});
