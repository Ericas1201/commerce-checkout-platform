import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../../app.setup';
import { TransferGuestCartToUserUseCase } from '../../../cart/application/use-cases/transfer-guest-cart.use-case';
import { CLOCK_PORT } from '../../../../shared/time/clock.port';
import { GUEST_SESSION_REPOSITORY_PORT } from '../../application/ports/guest-session-repository.port';
import { PASSWORD_HASHER_PORT } from '../../application/ports/password-hasher.port';
import { PERMISSION_REPOSITORY_PORT } from '../../application/ports/permission-repository.port';
import { TOKEN_SERVICE_PORT } from '../../application/ports/token-service.port';
import { USER_REPOSITORY_PORT } from '../../application/ports/user-repository.port';
import { CreateOrRecoverGuestSessionUseCase } from '../../application/use-cases/create-or-recover-guest-session.use-case';
import { GetUserProfileUseCase } from '../../application/use-cases/get-user-profile.use-case';
import { LoginUserUseCase } from '../../application/use-cases/login-user.use-case';
import { LogoutUserUseCase } from '../../application/use-cases/logout-user.use-case';
import { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case';
import { UpdateUserProfileUseCase } from '../../application/use-cases/update-user-profile.use-case';
import { GuestSession } from '../../domain/guest-session';
import { IdentityType } from '../../domain/identity-permission';
import { UserAccount } from '../../domain/user-account';
import { Argon2PasswordHasher } from '../../infrastructure/adapters/argon2-password-hasher';
import { JwtTokenService } from '../../infrastructure/adapters/jwt-token-service';
import { IDENTITY_PERMISSIONS } from '../../infrastructure/persistence/identity-permission.catalog';
import { JwtPermissionsGuard } from '../guards/jwt-permissions.guard';
import { GuestTokenRenewalInterceptor } from '../interceptors/guest-token-renewal.interceptor';
import { AuthController } from './auth.controller';
import { ProfileController } from './profile.controller';

describe('Identity HTTP Controllers & Authorization (Integration)', () => {
  let app: INestApplication;
  let usersMap: Map<string, UserAccount>;
  let guestSessionsMap: Map<string, GuestSession>;
  const fixedNow = new Date('2026-11-29T12:00:00.000Z');

  beforeEach(async () => {
    usersMap = new Map();
    guestSessionsMap = new Map();

    const inMemoryUserRepo = {
      findById: async (id: string) => usersMap.get(id) ?? null,
      findByEmail: async (email: string) => {
        for (const u of usersMap.values()) {
          if (u.email === email.toLowerCase().trim()) return u;
        }
        return null;
      },
      save: async (user: UserAccount) => {
        usersMap.set(user.id, user);
        return user;
      },
    };

    const inMemoryGuestRepo = {
      findById: async (id: string) => guestSessionsMap.get(id) ?? null,
      save: async (session: GuestSession) => {
        guestSessionsMap.set(session.id, session);
        return session;
      },
    };

    const inMemoryPermissionRepo = {
      findPermissionsByType: async (type: IdentityType) =>
        IDENTITY_PERMISSIONS.filter((p) => p.identityType === type).map(
          (p) => p.permissionCode,
        ),
      hasPermission: async (type: IdentityType, code: string) =>
        IDENTITY_PERMISSIONS.some(
          (p) => p.identityType === type && p.permissionCode === code,
        ),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: 'test-integration-secret-with-32-characters!',
              JWT_ISSUER: 'commerce-checkout',
              JWT_AUDIENCE: 'commerce-checkout-web',
              JWT_ALGORITHM: 'HS256',
            }),
          ],
        }),
      ],
      controllers: [AuthController, ProfileController],
      providers: [
        { provide: CLOCK_PORT, useValue: { now: () => fixedNow } },
        { provide: USER_REPOSITORY_PORT, useValue: inMemoryUserRepo },
        { provide: GUEST_SESSION_REPOSITORY_PORT, useValue: inMemoryGuestRepo },
        {
          provide: PERMISSION_REPOSITORY_PORT,
          useValue: inMemoryPermissionRepo,
        },
        { provide: PASSWORD_HASHER_PORT, useClass: Argon2PasswordHasher },
        { provide: TOKEN_SERVICE_PORT, useClass: JwtTokenService },
        CreateOrRecoverGuestSessionUseCase,
        RegisterUserUseCase,
        LoginUserUseCase,
        LogoutUserUseCase,
        GetUserProfileUseCase,
        UpdateUserProfileUseCase,
        JwtPermissionsGuard,
        GuestTokenRenewalInterceptor,
        {
          provide: TransferGuestCartToUserUseCase,
          useValue: {
            execute: jest.fn().mockResolvedValue({
              ok: true,
              value: { transferredItems: [], omittedItems: [], cart: {} },
            }),
          },
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /api/auth/guest crea y recupera sesión de invitado', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/auth/guest')
      .send({})
      .expect(200);

    expect(createRes.body.isNew).toBe(true);
    expect(createRes.body.token).toBeDefined();
    expect(createRes.body.session.id).toBeDefined();

    const recoverRes = await request(app.getHttpServer())
      .post('/api/auth/guest')
      .send({ guestToken: createRes.body.token })
      .expect(200);

    expect(recoverRes.body.isNew).toBe(false);
    expect(recoverRes.body.session.id).toBe(createRes.body.session.id);
  });

  it('POST /api/auth/register, login, GET /api/me, PATCH /api/me y logout', async () => {
    // 1. Registro
    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'usuario@ejemplo.com',
        password: 'SuperSafePassword123!',
        fullName: 'Usuario Prueba',
        phone: '+573001112233',
      })
      .expect(201);

    expect(registerRes.body.token).toBeDefined();
    expect(registerRes.body.user.email).toBe('usuario@ejemplo.com');
    expect(registerRes.body.user.passwordHash).toBeUndefined();

    const token = registerRes.body.token;

    // 2. GET /api/me
    const profileRes = await request(app.getHttpServer())
      .get('/api/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(profileRes.body.fullName).toBe('Usuario Prueba');

    // 3. PATCH /api/me
    const patchRes = await request(app.getHttpServer())
      .patch('/api/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Usuario Actualizado' })
      .expect(200);

    expect(patchRes.body.fullName).toBe('Usuario Actualizado');

    // 4. Logout invalida el token
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    // 5. Intentar usar el token tras logout da 401
    const afterLogoutRes = await request(app.getHttpServer())
      .get('/api/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    expect(afterLogoutRes.body.code).toBe('TOKEN_REVOKED');

    // 6. Login emite nuevo token válido
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'usuario@ejemplo.com',
        password: 'SuperSafePassword123!',
      })
      .expect(200);

    expect(loginRes.body.token).toBeDefined();

    await request(app.getHttpServer())
      .get('/api/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`)
      .expect(200);
  });

  it('deniega acceso con 403 FORBIDDEN cuando un GUEST intenta acceder a /api/me', async () => {
    const guestRes = await request(app.getHttpServer())
      .post('/api/auth/guest')
      .send({})
      .expect(200);

    const meRes = await request(app.getHttpServer())
      .get('/api/me')
      .set('Authorization', `Bearer ${guestRes.body.token}`)
      .expect(403);

    expect(meRes.body.code).toBe('INSUFFICIENT_PERMISSIONS');
  });
});
