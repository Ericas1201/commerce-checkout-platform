import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK_PORT } from '../../shared/time/clock.port';
import { SystemClock } from '../../shared/time/system-clock';
import { OrdersModule } from '../orders/orders.module';
import { DELIVERY_REPOSITORY_PORT } from './application/ports/delivery-repository.port';
import {
  AdvanceDeliveriesScheduler,
  AdvanceDeliveriesUseCase,
  CreateDeliveryUseCase,
} from './application/use-cases';
import { DeliveryCreationAdapter } from './infrastructure/adapters/delivery-creation.adapter';
import { TypeOrmDeliveryRepository } from './infrastructure/adapters/typeorm-delivery.repository';
import { DeliveryEntity } from './infrastructure/persistence/delivery.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([DeliveryEntity]),
    forwardRef(() => OrdersModule),
  ],
  providers: [
    {
      provide: CLOCK_PORT,
      useClass: SystemClock,
    },
    {
      provide: DELIVERY_REPOSITORY_PORT,
      useClass: TypeOrmDeliveryRepository,
    },
    TypeOrmDeliveryRepository,
    CreateDeliveryUseCase,
    AdvanceDeliveriesUseCase,
    AdvanceDeliveriesScheduler,
    DeliveryCreationAdapter,
  ],
  exports: [
    DELIVERY_REPOSITORY_PORT,
    TypeOrmDeliveryRepository,
    CreateDeliveryUseCase,
    AdvanceDeliveriesUseCase,
    DeliveryCreationAdapter,
  ],
})
export class DeliveriesModule {}
