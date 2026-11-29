import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppError, notFound } from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  INVENTORY_LOCK_PORT,
  type InventoryLockPort,
} from '../ports/inventory-lock.port';
import {
  INVENTORY_RESERVATION_REPOSITORY_PORT,
  type InventoryReservationRepositoryPort,
} from '../ports/inventory-reservation-repository.port';
import { InventoryReservation } from '../../domain/inventory-reservation';
import { ReservationTransactionError } from './reserve-inventory.use-case';

export interface ConfirmOrDeductInput {
  reservationId?: string;
  orderId?: string;
}

@Injectable()
export class ConfirmOrDeductInventoryUseCase {
  constructor(
    @Inject(INVENTORY_LOCK_PORT)
    private readonly inventoryLock: InventoryLockPort,
    @Inject(INVENTORY_RESERVATION_REPOSITORY_PORT)
    private readonly reservationRepository: InventoryReservationRepositoryPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
    private readonly dataSource: DataSource,
  ) {}

  async execute(
    input: ConfirmOrDeductInput,
  ): Promise<Result<InventoryReservation, AppError>> {
    const now = this.clock.now();

    try {
      const result = await this.dataSource.transaction(async (manager) => {
        const reservation = input.reservationId
          ? await this.reservationRepository.findById(
              input.reservationId,
              manager,
            )
          : input.orderId
            ? await this.reservationRepository.findByOrderId(
                input.orderId,
                manager,
              )
            : null;

        if (!reservation) {
          throw new ReservationTransactionError(
            notFound(
              'RESERVATION_NOT_FOUND',
              'No se encontró la reserva de inventario.',
            ),
          );
        }

        // Idempotencia: un único descuento real
        if (reservation.status === 'CONFIRMED') {
          return reservation;
        }
        if (reservation.status !== 'ACTIVE') {
          throw new ReservationTransactionError(
            new AppError(
              'RESERVATION_NOT_ACTIVE',
              'La reserva ya fue liberada y no puede descontarse.',
              409,
            ),
          );
        }

        const productIds = reservation.items
          .map((item) => item.productId)
          .sort((a, b) => a.localeCompare(b));
        const inventories = await this.inventoryLock.lockByProductIds(
          productIds,
          manager,
        );
        const inventoryMap = new Map(
          inventories.map((inv) => [inv.productId, inv]),
        );

        for (const item of reservation.items) {
          const inv = inventoryMap.get(item.productId);
          if (!inv || inv.reserved < item.quantity) {
            throw new ReservationTransactionError(
              new AppError(
                'INCONSISTENT_RESERVATION',
                'La reserva es inconsistente con el inventario actual.',
                409,
              ),
            );
          }
        }

        for (const item of reservation.items) {
          const inv = inventoryMap.get(item.productId)!;
          inv.deductFromReserved(item.quantity, now);
          await this.inventoryLock.saveWithManager(inv, manager);
        }

        reservation.confirm(now);
        await this.reservationRepository.save(reservation, manager);
        return reservation;
      });

      return ok(result);
    } catch (error) {
      if (error instanceof ReservationTransactionError) {
        return err(error.appError);
      }
      throw error;
    }
  }
}
