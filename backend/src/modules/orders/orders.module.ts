import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK_PORT } from '../../shared/time/clock.port';
import { SystemClock } from '../../shared/time/system-clock';
import { CartModule } from '../cart/cart.module';
import { IdentityModule } from '../identity/identity.module';
import { InventoryModule } from '../inventory/inventory.module';
import { ORDER_REPOSITORY_PORT } from './application/ports/order-repository.port';
import { PAYMENT_ATTEMPT_PORT } from './application/ports/payment-attempt.port';
import {
  CreateCheckoutQuoteUseCase,
  CreateOrderFromCartUseCase,
  ExpireReservationsScheduler,
  ExpireReservationsUseCase,
  GetOrderStatusUseCase,
} from './application/use-cases';
import { NoopPaymentAttemptAdapter } from './infrastructure/adapters/noop-payment-attempt.adapter';
import { TypeOrmOrderRepository } from './infrastructure/adapters/typeorm-order.repository';
import { OrderItemEntity } from './infrastructure/persistence/order-item.entity';
import { OrderEntity } from './infrastructure/persistence/order.entity';
import { CheckoutController } from './presentation/controllers/checkout.controller';
import { OrdersController } from './presentation/controllers/orders.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrderEntity, OrderItemEntity]),
    CartModule,
    IdentityModule,
    InventoryModule,
  ],
  controllers: [CheckoutController, OrdersController],
  providers: [
    {
      provide: CLOCK_PORT,
      useClass: SystemClock,
    },
    {
      provide: ORDER_REPOSITORY_PORT,
      useClass: TypeOrmOrderRepository,
    },
    {
      provide: PAYMENT_ATTEMPT_PORT,
      useClass: NoopPaymentAttemptAdapter,
    },
    TypeOrmOrderRepository,
    NoopPaymentAttemptAdapter,
    CreateCheckoutQuoteUseCase,
    CreateOrderFromCartUseCase,
    ExpireReservationsUseCase,
    ExpireReservationsScheduler,
    GetOrderStatusUseCase,
  ],
  exports: [
    ORDER_REPOSITORY_PORT,
    PAYMENT_ATTEMPT_PORT,
    TypeOrmOrderRepository,
    CreateCheckoutQuoteUseCase,
    CreateOrderFromCartUseCase,
    ExpireReservationsUseCase,
    GetOrderStatusUseCase,
  ],
})
export class OrdersModule {}
