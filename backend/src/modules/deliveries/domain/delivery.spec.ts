import { ClockPort } from '../../../shared/time/clock.port';
import { Order } from '../../orders/domain';
import { OrderRepositoryPort } from '../../orders/application/ports/order-repository.port';
import { Delivery } from '../domain/delivery';
import { DeliveryRepositoryPort } from '../application/ports/delivery-repository.port';
import { CreateDeliveryUseCase } from '../application/use-cases/create-delivery.use-case';
import { AdvanceDeliveriesUseCase } from '../application/use-cases/advance-deliveries.use-case';

describe('Deliveries (T051-T052)', () => {
  let orderRepo: jest.Mocked<OrderRepositoryPort>;
  let deliveryRepo: jest.Mocked<DeliveryRepositoryPort>;
  let clock: ClockPort;
  const now = new Date('2026-11-29T12:00:00.000Z');

  function acceptedOrder(unavailableSkus: string[] = []) {
    return new Order({
      id: 'order-1',
      code: 'ORD-20261129-0001-1',
      userId: 'user-1',
      customerId: 'customer-1',
      customerFullName: 'Juan Pérez',
      customerEmail: 'juan@example.com',
      customerPhone: '3001234567',
      shippingAddressLine: 'Calle 100 # 15-20',
      shippingCity: 'Bogotá',
      shippingRegion: 'Cundinamarca',
      status: 'ACCEPTED',
      subtotalCents: 100000,
      inventoryDeductedAt: now,
      unavailableSkus,
    });
  }

  beforeEach(() => {
    clock = { now: () => now };
    orderRepo = {
      findById: jest.fn().mockResolvedValue(acceptedOrder()),
      findByCode: jest.fn(),
      findByOwner: jest.fn(),
      findPendingWithExpiredReservation: jest.fn(),
      save: jest.fn(),
      saveItems: jest.fn(),
    };
    deliveryRepo = {
      findById: jest.fn(),
      findByOrderId: jest.fn().mockResolvedValue(null),
      findDue: jest.fn(),
      save: jest.fn().mockImplementation(async (d: Delivery) => d),
    };
  });

  it('crea entrega PREPARING con next_transition_at a +30 min', async () => {
    const useCase = new CreateDeliveryUseCase(orderRepo, deliveryRepo, clock);

    const result = await useCase.execute({ orderId: 'order-1' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe('PREPARING');
      expect(result.value.recipientName).toBe('Juan Pérez');
      expect(result.value.addressLine).toBe('Calle 100 # 15-20');
      expect(result.value.nextTransitionAt).toEqual(
        new Date('2026-11-29T12:30:00.000Z'),
      );
    }
  });

  it('es idempotente y omite órdenes con unavailable_skus', async () => {
    const existing = new Delivery({
      id: 'del-1',
      orderId: 'order-1',
      status: 'PREPARING',
      recipientName: 'Juan Pérez',
      phone: '3001234567',
      addressLine: 'Calle 100 # 15-20',
      city: 'Bogotá',
      region: 'Cundinamarca',
    });
    deliveryRepo.findByOrderId.mockResolvedValue(existing);

    const useCase = new CreateDeliveryUseCase(orderRepo, deliveryRepo, clock);
    const first = await useCase.execute({ orderId: 'order-1' });
    expect(first.ok).toBe(true);
    expect(deliveryRepo.save).not.toHaveBeenCalled();

    deliveryRepo.findByOrderId.mockResolvedValue(null);
    orderRepo.findById.mockResolvedValue(acceptedOrder(['SKU-999']));
    const second = await useCase.execute({ orderId: 'order-1' });
    expect(second.ok).toBe(false);
    expect(deliveryRepo.save).not.toHaveBeenCalled();
  });

  it('avanza PREPARING -> SHIPPED -> DELIVERED en intervalos de 30 min', async () => {
    const delivery = new Delivery({
      id: 'del-1',
      orderId: 'order-1',
      status: 'PREPARING',
      recipientName: 'Juan Pérez',
      phone: '3001234567',
      addressLine: 'Calle 100 # 15-20',
      city: 'Bogotá',
      region: 'Cundinamarca',
      nextTransitionAt: now,
    });

    deliveryRepo.findDue.mockResolvedValue([delivery]);

    const useCase = new AdvanceDeliveriesUseCase(deliveryRepo, clock);
    const first = await useCase.execute();

    expect(first.ok).toBe(true);
    expect(delivery.status).toBe('SHIPPED');
    expect(delivery.nextTransitionAt).toEqual(
      new Date('2026-11-29T12:30:00.000Z'),
    );

    const laterClock: ClockPort = {
      now: () => new Date('2026-11-29T12:31:00.000Z'),
    };
    deliveryRepo.findDue.mockResolvedValue([delivery]);
    const second = await new AdvanceDeliveriesUseCase(
      deliveryRepo,
      laterClock,
    ).execute();

    expect(second.ok).toBe(true);
    expect(delivery.status).toBe('DELIVERED');
    expect(delivery.nextTransitionAt).toBeNull();
  });
});
