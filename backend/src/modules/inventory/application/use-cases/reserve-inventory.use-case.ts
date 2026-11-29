import { Inject, Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { unprocessable, AppError } from '../../../../shared/errors/app-error';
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
import {
  InventoryReservation,
  InventoryReservationItem,
} from '../../domain/inventory-reservation';

export class ReservationTransactionError extends Error {
  constructor(readonly appError: AppError) {
    super(appError.message);
  }
}

export interface ReserveInventoryInput {
  orderId: string;
  items: Array<{ productId: string; quantity: number }>;
  reservationMinutes?: number;
}

@Injectable()
export class ReserveInventoryUseCase {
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
    input: ReserveInventoryInput,
  ): Promise<Result<InventoryReservation, AppError>> {
    try {
      const reservation = await this.dataSource.transaction((manager) =>
        this.reserveInManager(input, manager),
      );
      return ok(reservation);
    } catch (error) {
      if (error instanceof ReservationTransactionError) {
        return err(error.appError);
      }
      throw error;
    }
  }

  async executeInManager(
    input: ReserveInventoryInput,
    manager: EntityManager,
  ): Promise<InventoryReservation> {
    return this.reserveInManager(input, manager);
  }

  private async reserveInManager(
    input: ReserveInventoryInput,
    manager: EntityManager,
  ): Promise<InventoryReservation> {
    const minutes = input.reservationMinutes ?? 30;
    const now = this.clock.now();

    // Orden estable por product_id antes de bloquear para evitar deadlocks
    const sortedItems = [...input.items].sort((a, b) =>
      a.productId.localeCompare(b.productId),
    );

    const productIds = sortedItems.map((item) => item.productId);
    const inventories = await this.inventoryLock.lockByProductIds(
      productIds,
      manager,
    );
    const inventoryMap = new Map(
      inventories.map((inv) => [inv.productId, inv]),
    );

    for (const item of sortedItems) {
      const inv = inventoryMap.get(item.productId);
      if (!inv || !inv.canReserve(item.quantity)) {
        const available = inv ? inv.available : 0;
        throw new ReservationTransactionError(
          unprocessable(
            'PRODUCT_UNAVAILABLE',
            `No hay inventario suficiente para el producto ${item.productId}. Disponibles: ${available}.`,
            {
              productId: item.productId,
              available,
              requested: item.quantity,
            },
          ),
        );
      }
    }

    for (const item of sortedItems) {
      const inv = inventoryMap.get(item.productId)!;
      inv.reserve(item.quantity, now);
      await this.inventoryLock.saveWithManager(inv, manager);
    }

    const reservation = new InventoryReservation({
      orderId: input.orderId,
      status: 'ACTIVE',
      expiresAt: new Date(now.getTime() + minutes * 60 * 1000),
      items: sortedItems.map(
        (item) =>
          new InventoryReservationItem({
            reservationId: '', // Se asigna al crear la reserva
            productId: item.productId,
            quantity: item.quantity,
          }),
      ),
      createdAt: now,
      updatedAt: now,
    });

    const saved = await this.reservationRepository.save(reservation, manager);

    const itemsWithId = saved.items.map(
      (item) =>
        new InventoryReservationItem({
          reservationId: saved.id,
          productId: item.productId,
          quantity: item.quantity,
        }),
    );

    await this.reservationRepository.saveItems(itemsWithId, manager);

    return new InventoryReservation({
      id: saved.id,
      orderId: saved.orderId,
      status: saved.status,
      expiresAt: saved.expiresAt,
      items: itemsWithId,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    });
  }
}
