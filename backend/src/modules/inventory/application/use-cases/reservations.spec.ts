import { DataSource } from 'typeorm';
import { ClockPort } from '../../../../shared/time/clock.port';
import { Inventory } from '../../domain/inventory';
import { InventoryReservation } from '../../domain/inventory-reservation';
import { InventoryLockPort } from '../ports/inventory-lock.port';
import { InventoryReservationRepositoryPort } from '../ports/inventory-reservation-repository.port';
import { ConfirmOrDeductInventoryUseCase } from './confirm-or-deduct-inventory.use-case';
import { ReleaseInventoryReservationUseCase } from './release-inventory-reservation.use-case';
import { ReserveInventoryUseCase } from './reserve-inventory.use-case';

describe('Inventory Reservation Use Cases', () => {
  let mockLock: jest.Mocked<InventoryLockPort>;
  let mockReservationRepo: jest.Mocked<InventoryReservationRepositoryPort>;
  let mockDataSource: DataSource;
  let mockClock: ClockPort;
  const now = new Date('2026-11-29T12:00:00.000Z');

  beforeEach(() => {
    mockClock = { now: () => now };

    mockLock = {
      lockByProductIds: jest.fn(),
      saveWithManager: jest
        .fn()
        .mockImplementation(async (inv: Inventory) => inv),
    };

    mockReservationRepo = {
      findById: jest.fn(),
      findByOrderId: jest.fn(),
      findActiveExpired: jest.fn(),
      save: jest.fn().mockImplementation(async (r: InventoryReservation) => r),
      saveItems: jest.fn(),
    };

    mockDataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: unknown) => unknown) => cb({})),
    } as unknown as DataSource;
  });

  describe('ReserveInventoryUseCase', () => {
    it('reserva todos los productos de forma atómica y ordenada por product_id', async () => {
      const invA = new Inventory({ productId: 'p-a', onHand: 10, reserved: 0 });
      const invB = new Inventory({ productId: 'p-b', onHand: 5, reserved: 1 });

      mockLock.lockByProductIds.mockResolvedValue([invA, invB]);

      const useCase = new ReserveInventoryUseCase(
        mockLock,
        mockReservationRepo,
        mockClock,
        mockDataSource,
      );

      const result = await useCase.execute({
        orderId: 'order-1',
        items: [
          { productId: 'p-b', quantity: 2 },
          { productId: 'p-a', quantity: 3 },
        ],
        reservationMinutes: 30,
      });

      expect(mockLock.lockByProductIds).toHaveBeenCalledWith(
        ['p-a', 'p-b'],
        expect.anything(),
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.status).toBe('ACTIVE');
        expect(result.value.expiresAt).toEqual(
          new Date('2026-11-29T12:30:00.000Z'),
        );
        expect(result.value.items).toHaveLength(2);
      }
      expect(invA.reserved).toBe(3);
      expect(invB.reserved).toBe(3);
      expect(mockLock.saveWithManager).toHaveBeenCalledTimes(2);
      expect(mockReservationRepo.saveItems).toHaveBeenCalled();
    });

    it('falla todo-el-nada si un producto no tiene stock suficiente', async () => {
      const invA = new Inventory({ productId: 'p-a', onHand: 2, reserved: 0 });
      const invB = new Inventory({ productId: 'p-b', onHand: 10, reserved: 0 });

      mockLock.lockByProductIds.mockResolvedValue([invA, invB]);

      const useCase = new ReserveInventoryUseCase(
        mockLock,
        mockReservationRepo,
        mockClock,
        mockDataSource,
      );

      const result = await useCase.execute({
        orderId: 'order-2',
        items: [
          { productId: 'p-a', quantity: 5 },
          { productId: 'p-b', quantity: 1 },
        ],
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('PRODUCT_UNAVAILABLE');
      }
      expect(invA.reserved).toBe(0);
      expect(invB.reserved).toBe(0);
      expect(mockLock.saveWithManager).not.toHaveBeenCalled();
      expect(mockReservationRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('ReleaseInventoryReservationUseCase', () => {
    it('libera reserva ACTIVE y pasa a RELEASED', async () => {
      const reservation = new InventoryReservation({
        id: 'res-1',
        orderId: 'order-1',
        status: 'ACTIVE',
        expiresAt: new Date('2026-11-29T12:30:00.000Z'),
        items: [
          {
            reservationId: 'res-1',
            productId: 'p-a',
            quantity: 3,
          },
        ],
      });

      const inv = new Inventory({ productId: 'p-a', onHand: 10, reserved: 3 });
      mockReservationRepo.findByOrderId.mockResolvedValue(reservation);
      mockLock.lockByProductIds.mockResolvedValue([inv]);

      const useCase = new ReleaseInventoryReservationUseCase(
        mockLock,
        mockReservationRepo,
        mockClock,
        mockDataSource,
      );

      const result = await useCase.execute({ orderId: 'order-1' });

      expect(result.ok).toBe(true);
      expect(inv.reserved).toBe(0);
      expect(inv.onHand).toBe(10);
      expect(reservation.status).toBe('RELEASED');
    });

    it('es idempotente si la reserva ya está RELEASED', async () => {
      const reservation = new InventoryReservation({
        id: 'res-1',
        orderId: 'order-1',
        status: 'RELEASED',
        expiresAt: now,
        items: [],
      });
      mockReservationRepo.findById.mockResolvedValue(reservation);

      const useCase = new ReleaseInventoryReservationUseCase(
        mockLock,
        mockReservationRepo,
        mockClock,
        mockDataSource,
      );

      const result = await useCase.execute({ reservationId: 'res-1' });

      expect(result.ok).toBe(true);
      expect(mockLock.lockByProductIds).not.toHaveBeenCalled();
    });
  });

  describe('ConfirmOrDeductInventoryUseCase', () => {
    it('descuenta on_hand una sola vez y marca CONFIRMED', async () => {
      const reservation = new InventoryReservation({
        id: 'res-1',
        orderId: 'order-1',
        status: 'ACTIVE',
        expiresAt: new Date('2026-11-29T12:30:00.000Z'),
        items: [{ reservationId: 'res-1', productId: 'p-a', quantity: 2 }],
      });
      const inv = new Inventory({ productId: 'p-a', onHand: 10, reserved: 2 });

      mockReservationRepo.findByOrderId.mockResolvedValue(reservation);
      mockLock.lockByProductIds.mockResolvedValue([inv]);

      const useCase = new ConfirmOrDeductInventoryUseCase(
        mockLock,
        mockReservationRepo,
        mockClock,
        mockDataSource,
      );

      const result = await useCase.execute({ orderId: 'order-1' });

      expect(result.ok).toBe(true);
      expect(inv.reserved).toBe(0);
      expect(inv.onHand).toBe(8);
      expect(reservation.status).toBe('CONFIRMED');

      // Segunda ejecución: idempotente, no descuenta de nuevo
      mockReservationRepo.findByOrderId.mockResolvedValue(reservation);
      const second = await useCase.execute({ orderId: 'order-1' });
      expect(second.ok).toBe(true);
      expect(inv.onHand).toBe(8);
    });
  });
});
