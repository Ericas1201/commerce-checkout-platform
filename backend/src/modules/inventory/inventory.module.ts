import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK_PORT } from '../../shared/time/clock.port';
import { SystemClock } from '../../shared/time/system-clock';
import { INVENTORY_LOCK_PORT } from './application/ports/inventory-lock.port';
import { INVENTORY_RESERVATION_REPOSITORY_PORT } from './application/ports/inventory-reservation-repository.port';
import { INVENTORY_REPOSITORY_PORT } from './application/ports/inventory-repository.port';
import { ConfirmOrDeductInventoryUseCase } from './application/use-cases/confirm-or-deduct-inventory.use-case';
import { ReleaseInventoryReservationUseCase } from './application/use-cases/release-inventory-reservation.use-case';
import { ReserveInventoryUseCase } from './application/use-cases/reserve-inventory.use-case';
import { TypeOrmInventoryReservationRepository } from './infrastructure/adapters/typeorm-inventory-reservation.repository';
import { TypeOrmInventoryRepository } from './infrastructure/adapters/typeorm-inventory.repository';
import { InventoryReservationItemEntity } from './infrastructure/persistence/inventory-reservation-item.entity';
import { InventoryReservationEntity } from './infrastructure/persistence/inventory-reservation.entity';
import { InventoryEntity } from './infrastructure/persistence/inventory.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InventoryEntity,
      InventoryReservationEntity,
      InventoryReservationItemEntity,
    ]),
  ],
  providers: [
    {
      provide: CLOCK_PORT,
      useClass: SystemClock,
    },
    {
      provide: INVENTORY_REPOSITORY_PORT,
      useClass: TypeOrmInventoryRepository,
    },
    {
      provide: INVENTORY_LOCK_PORT,
      useExisting: TypeOrmInventoryRepository,
    },
    {
      provide: INVENTORY_RESERVATION_REPOSITORY_PORT,
      useClass: TypeOrmInventoryReservationRepository,
    },
    TypeOrmInventoryRepository,
    TypeOrmInventoryReservationRepository,
    ReserveInventoryUseCase,
    ReleaseInventoryReservationUseCase,
    ConfirmOrDeductInventoryUseCase,
  ],
  exports: [
    INVENTORY_REPOSITORY_PORT,
    INVENTORY_LOCK_PORT,
    INVENTORY_RESERVATION_REPOSITORY_PORT,
    TypeOrmInventoryRepository,
    TypeOrmInventoryReservationRepository,
    ReserveInventoryUseCase,
    ReleaseInventoryReservationUseCase,
    ConfirmOrDeductInventoryUseCase,
  ],
})
export class InventoryModule {}
