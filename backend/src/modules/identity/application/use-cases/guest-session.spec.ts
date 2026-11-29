import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of } from 'rxjs';
import { ClockPort } from '../../../../shared/time/clock.port';
import { GuestSession } from '../../domain/guest-session';
import { GuestSessionRepositoryPort } from '../ports/guest-session-repository.port';
import { TokenServicePort } from '../ports/token-service.port';
import { CreateOrRecoverGuestSessionUseCase } from './create-or-recover-guest-session.use-case';
import { GuestTokenRenewalInterceptor } from '../../presentation/interceptors/guest-token-renewal.interceptor';
import { ok, err } from '../../../../shared/result/result';

describe('Guest Session Use Cases & Interceptor', () => {
  let mockGuestRepo: jest.Mocked<GuestSessionRepositoryPort>;
  let mockTokenService: jest.Mocked<TokenServicePort>;
  let mockClock: ClockPort;
  let fixedNow: Date;

  beforeEach(() => {
    fixedNow = new Date('2026-11-29T10:00:00.000Z');
    mockClock = { now: () => fixedNow };

    mockGuestRepo = {
      findById: jest.fn(),
      save: jest.fn().mockImplementation(async (s) => s),
    };

    mockTokenService = {
      generateToken: jest.fn().mockResolvedValue('jwt.guest.token'),
      verifyToken: jest.fn(),
    };
  });

  describe('CreateOrRecoverGuestSessionUseCase', () => {
    it('crea una nueva sesión de invitado de 7 días cuando no se provee token', async () => {
      const useCase = new CreateOrRecoverGuestSessionUseCase(
        mockGuestRepo,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({});

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.isNew).toBe(true);
        expect(result.value.token).toBe('jwt.guest.token');
        expect(result.value.session.expiresAt).toEqual(
          new Date('2026-12-06T10:00:00.000Z'),
        );
      }
      expect(mockGuestRepo.save).toHaveBeenCalled();
    });

    it('recupera y renueva una sesión de invitado válida por 7 días', async () => {
      const existingSession = new GuestSession({
        id: 'guest-1',
        tokenVersion: 0,
        expiresAt: new Date('2026-12-01T10:00:00.000Z'),
      });

      mockTokenService.verifyToken.mockResolvedValue(
        ok({
          sub: 'guest-1',
          aud: 'test-aud',
          tokenType: 'GUEST',
          tokenVersion: 0,
        }),
      );
      mockGuestRepo.findById.mockResolvedValue(existingSession);

      const useCase = new CreateOrRecoverGuestSessionUseCase(
        mockGuestRepo,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({ guestToken: 'valid.token' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.isNew).toBe(false);
        expect(result.value.session.id).toBe('guest-1');
        expect(result.value.session.expiresAt).toEqual(
          new Date('2026-12-06T10:00:00.000Z'),
        );
      }
      expect(mockGuestRepo.save).toHaveBeenCalledWith(existingSession);
    });

    it('crea una nueva sesión si el token de invitado está vencido', async () => {
      mockTokenService.verifyToken.mockResolvedValue(err('EXPIRED_TOKEN'));

      const useCase = new CreateOrRecoverGuestSessionUseCase(
        mockGuestRepo,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({ guestToken: 'expired.token' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.isNew).toBe(true);
        expect(result.value.session.expiresAt).toEqual(
          new Date('2026-12-06T10:00:00.000Z'),
        );
      }
    });

    it('crea una nueva sesión si la sesión en BD está cerrada', async () => {
      const closedSession = new GuestSession({
        id: 'guest-closed',
        tokenVersion: 1,
        expiresAt: new Date('2026-12-05T10:00:00.000Z'),
        closedAt: new Date('2026-11-28T10:00:00.000Z'),
      });

      mockTokenService.verifyToken.mockResolvedValue(
        ok({
          sub: 'guest-closed',
          aud: 'test-aud',
          tokenType: 'GUEST',
          tokenVersion: 1,
        }),
      );
      mockGuestRepo.findById.mockResolvedValue(closedSession);

      const useCase = new CreateOrRecoverGuestSessionUseCase(
        mockGuestRepo,
        mockTokenService,
        mockClock,
      );

      const result = await useCase.execute({ guestToken: 'closed.token' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.isNew).toBe(true);
      }
    });
  });

  describe('GuestTokenRenewalInterceptor', () => {
    it('renueva y emite X-Renewed-Access-Token para actor invitado activo', async () => {
      const session = new GuestSession({
        id: 'guest-active',
        tokenVersion: 0,
        expiresAt: new Date('2026-12-01T10:00:00.000Z'),
      });
      mockGuestRepo.findById.mockResolvedValue(session);
      mockTokenService.generateToken.mockResolvedValue('jwt.renewed.token');

      const headers: Record<string, string> = {};
      const mockResponse = {
        setHeader: jest.fn((key: string, val: string) => {
          headers[key] = val;
        }),
        getHeader: jest.fn((key: string) => headers[key]),
      };

      const mockRequest = {
        actor: {
          id: 'guest-active',
          identityType: 'GUEST',
          tokenVersion: 0,
        },
      };

      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => mockRequest,
          getResponse: () => mockResponse,
        }),
      } as unknown as ExecutionContext;

      const mockNext: CallHandler = {
        handle: () => of('ok-result'),
      };

      const interceptor = new GuestTokenRenewalInterceptor(
        mockGuestRepo,
        mockTokenService,
        mockClock,
      );

      const observable = await interceptor.intercept(mockContext, mockNext);
      await new Promise((resolve) => observable.subscribe(resolve));

      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        'X-Renewed-Access-Token',
        'jwt.renewed.token',
      );
      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        'Access-Control-Expose-Headers',
        expect.stringContaining('X-Renewed-Access-Token'),
      );
    });

    it('no añade cabecera para actores de tipo USER', async () => {
      const mockResponse = {
        setHeader: jest.fn(),
        getHeader: jest.fn(),
      };

      const mockRequest = {
        actor: {
          id: 'user-1',
          identityType: 'USER',
          tokenVersion: 0,
        },
      };

      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => mockRequest,
          getResponse: () => mockResponse,
        }),
      } as unknown as ExecutionContext;

      const mockNext: CallHandler = {
        handle: () => of('ok-result'),
      };

      const interceptor = new GuestTokenRenewalInterceptor(
        mockGuestRepo,
        mockTokenService,
        mockClock,
      );

      const observable = await interceptor.intercept(mockContext, mockNext);
      await new Promise((resolve) => observable.subscribe(resolve));

      expect(mockResponse.setHeader).not.toHaveBeenCalled();
    });
  });
});
