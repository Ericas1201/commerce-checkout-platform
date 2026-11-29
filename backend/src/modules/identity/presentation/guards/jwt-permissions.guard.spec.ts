import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../../../../shared/errors/app-error';
import { err, ok } from '../../../../shared/result/result';
import { ClockPort } from '../../../../shared/time/clock.port';
import { GuestSessionRepositoryPort } from '../../application/ports/guest-session-repository.port';
import { PermissionRepositoryPort } from '../../application/ports/permission-repository.port';
import { TokenServicePort } from '../../application/ports/token-service.port';
import { UserRepositoryPort } from '../../application/ports/user-repository.port';
import { GuestSession } from '../../domain/guest-session';
import { UserAccount } from '../../domain/user-account';
import { JwtPermissionsGuard } from './jwt-permissions.guard';

describe('JwtPermissionsGuard', () => {
  let reflector: jest.Mocked<Reflector>;
  let mockTokenService: jest.Mocked<TokenServicePort>;
  let mockUserRepo: jest.Mocked<UserRepositoryPort>;
  let mockGuestRepo: jest.Mocked<GuestSessionRepositoryPort>;
  let mockPermRepo: jest.Mocked<PermissionRepositoryPort>;
  let mockClock: ClockPort;
  let guard: JwtPermissionsGuard;
  const fixedNow = new Date('2026-11-29T10:00:00.000Z');

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as jest.Mocked<Reflector>;

    mockTokenService = {
      generateToken: jest.fn(),
      verifyToken: jest.fn(),
    };

    mockUserRepo = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      save: jest.fn(),
    };

    mockGuestRepo = {
      findById: jest.fn(),
      save: jest.fn(),
    };

    mockPermRepo = {
      findPermissionsByType: jest.fn(),
      hasPermission: jest.fn(),
    };

    mockClock = { now: () => fixedNow };

    guard = new JwtPermissionsGuard(
      reflector,
      mockTokenService,
      mockUserRepo,
      mockGuestRepo,
      mockPermRepo,
      mockClock,
    );
  });

  function createContext(authHeader?: string): {
    context: ExecutionContext;
    request: Record<string, unknown>;
  } {
    const request: Record<string, unknown> = {
      headers: authHeader ? { authorization: authHeader } : {},
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;

    return { context, request };
  }

  it('lanza 401 si no hay cabecera Authorization Bearer', async () => {
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      statusCode: 401,
      code: 'MISSING_TOKEN',
    } as Partial<AppError>);
  });

  it('lanza 401 si el token es inválido o expirado', async () => {
    mockTokenService.verifyToken.mockResolvedValue(err('EXPIRED_TOKEN'));
    const { context } = createContext('Bearer expired.jwt');

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
    } as Partial<AppError>);
  });

  it('permite acceso a GUEST cuando tiene permiso en identity_permissions (ej. ORDER_READ_OWN)', async () => {
    mockTokenService.verifyToken.mockResolvedValue(
      ok({
        sub: 'guest-1',
        aud: 'aud',
        tokenType: 'GUEST',
        tokenVersion: 0,
      }),
    );

    mockGuestRepo.findById.mockResolvedValue(
      new GuestSession({
        id: 'guest-1',
        tokenVersion: 0,
        expiresAt: new Date('2026-12-05T10:00:00.000Z'),
      }),
    );

    reflector.getAllAndOverride.mockReturnValue(['ORDER_READ_OWN']);
    mockPermRepo.hasPermission.mockResolvedValue(true);

    const { context, request } = createContext('Bearer valid.guest.jwt');
    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(mockPermRepo.hasPermission).toHaveBeenCalledWith(
      'GUEST',
      'ORDER_READ_OWN',
    );
    expect(request.actor).toEqual({
      id: 'guest-1',
      identityType: 'GUEST',
      tokenVersion: 0,
    });
  });

  it('rechaza con 403 FORBIDDEN cuando GUEST intenta acceder a PROFILE_READ u ORDER_LIST_OWN', async () => {
    mockTokenService.verifyToken.mockResolvedValue(
      ok({
        sub: 'guest-1',
        aud: 'aud',
        tokenType: 'GUEST',
        tokenVersion: 0,
      }),
    );

    mockGuestRepo.findById.mockResolvedValue(
      new GuestSession({
        id: 'guest-1',
        tokenVersion: 0,
        expiresAt: new Date('2026-12-05T10:00:00.000Z'),
      }),
    );

    reflector.getAllAndOverride.mockReturnValue(['PROFILE_READ']);
    mockPermRepo.hasPermission.mockResolvedValue(false);

    const { context } = createContext('Bearer valid.guest.jwt');

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      statusCode: 403,
      code: 'INSUFFICIENT_PERMISSIONS',
    } as Partial<AppError>);
  });

  it('rechaza con 401 si el tokenVersion del USER es obsoleto respecto a BD (tras logout)', async () => {
    mockTokenService.verifyToken.mockResolvedValue(
      ok({
        sub: 'user-1',
        aud: 'aud',
        tokenType: 'USER',
        tokenVersion: 1,
      }),
    );

    mockUserRepo.findById.mockResolvedValue(
      new UserAccount({
        id: 'user-1',
        email: 'juan@example.com',
        passwordHash: 'hash',
        fullName: 'Juan',
        phone: '123',
        tokenVersion: 2, // Incrementado tras logout
      }),
    );

    const { context } = createContext('Bearer old.user.jwt');

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      statusCode: 401,
      code: 'TOKEN_REVOKED',
    } as Partial<AppError>);
  });

  it('permite acceso a USER con tokenVersion vigente y permiso PROFILE_READ', async () => {
    mockTokenService.verifyToken.mockResolvedValue(
      ok({
        sub: 'user-1',
        aud: 'aud',
        tokenType: 'USER',
        tokenVersion: 2,
      }),
    );

    mockUserRepo.findById.mockResolvedValue(
      new UserAccount({
        id: 'user-1',
        email: 'juan@example.com',
        passwordHash: 'hash',
        fullName: 'Juan',
        phone: '123',
        tokenVersion: 2,
      }),
    );

    reflector.getAllAndOverride.mockReturnValue(['PROFILE_READ']);
    mockPermRepo.hasPermission.mockResolvedValue(true);

    const { context, request } = createContext('Bearer valid.user.jwt');
    const allowed = await guard.canActivate(context);

    expect(allowed).toBe(true);
    expect(request.actor).toEqual({
      id: 'user-1',
      identityType: 'USER',
      tokenVersion: 2,
    });
  });
});
