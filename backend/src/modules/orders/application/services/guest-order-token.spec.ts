import { ConfigService } from '@nestjs/config';
import { ClockPort } from '../../../../shared/time/clock.port';
import { ok } from '../../../../shared/result/result';
import { Order } from '../../domain/order';
import { OrderRepositoryPort } from '../ports/order-repository.port';
import { GuestOrderTokenService } from './guest-order-token.service';
import { GetGuestOrderByTokenUseCase } from './get-guest-order-by-token.use-case';
import { GetOrderStatusUseCase } from '../use-cases/get-order-status.use-case';

describe('Guest Order Token (T054)', () => {
  let clock: ClockPort;
  let tokenService: GuestOrderTokenService;
  const now = new Date('2026-11-29T12:00:00.000Z');

  beforeEach(() => {
    clock = { now: () => now };
    tokenService = new GuestOrderTokenService(
      {
        get: jest.fn(() => 'guest-order-secret-test'),
      } as unknown as ConfigService,
      clock,
    );
  });

  it('genera y verifica token HMAC válido', () => {
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const token = tokenService.generate({ orderId: 'order-1', expiresAt });

    const payload = tokenService.verify(token);

    expect(payload).not.toBeNull();
    expect(payload?.orderId).toBe('order-1');
    expect(payload?.expiresAt).toEqual(expiresAt);
  });

  it('rechaza token expirado, alterado o malformado', () => {
    const expired = tokenService.generate({
      orderId: 'order-1',
      expiresAt: new Date(now.getTime() - 1000),
    });
    expect(tokenService.verify(expired)).toBeNull();

    const valid = tokenService.generate({
      orderId: 'order-1',
      expiresAt: new Date(now.getTime() + 86400000),
    });
    expect(tokenService.verify(`${valid.slice(0, -2)}xx`)).toBeNull();
    expect(tokenService.verify('malformed')).toBeNull();
  });

  it('consulta orden de invitado solo con token válido y no vencido', async () => {
    const guestAccessExpiresAt = new Date(now.getTime() + 86400000);
    const order = new Order({
      id: 'order-1',
      code: 'ORD-GUEST-1',
      guestSessionId: 'guest-1',
      customerId: 'customer-1',
      customerFullName: 'Invitado',
      customerEmail: 'invitado@example.com',
      customerPhone: '3001234567',
      shippingAddressLine: 'Calle 100 # 15-20',
      shippingCity: 'Bogotá',
      shippingRegion: 'Cundinamarca',
      status: 'PENDING_PAYMENT',
      subtotalCents: 100000,
      guestAccessExpiresAt,
    });

    const orderRepo = {
      findById: jest.fn().mockResolvedValue(order),
      findByCode: jest.fn(),
      findByOwner: jest.fn(),
      findPendingWithExpiredReservation: jest.fn(),
      save: jest.fn(),
      saveItems: jest.fn(),
    } as unknown as OrderRepositoryPort;

    const getOrderStatus = {
      execute: jest
        .fn()
        .mockResolvedValue(ok({ id: 'order-1', status: 'PENDING_PAYMENT' })),
    } as unknown as GetOrderStatusUseCase;

    const useCase = new GetGuestOrderByTokenUseCase(
      tokenService,
      orderRepo,
      getOrderStatus,
    );

    const token = tokenService.generate({
      orderId: 'order-1',
      expiresAt: guestAccessExpiresAt,
    });

    const result = await useCase.execute(token);
    expect(result.ok).toBe(true);

    const invalid = await useCase.execute('token-invalido');
    expect(invalid.ok).toBe(false);
  });
});
