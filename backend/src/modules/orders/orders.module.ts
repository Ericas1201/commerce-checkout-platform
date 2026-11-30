import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK_PORT } from '../../shared/time/clock.port';
import { SystemClock } from '../../shared/time/system-clock';
import { CartModule } from '../cart/cart.module';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { IdentityModule } from '../identity/identity.module';
import { InventoryModule } from '../inventory/inventory.module';
import { PaymentsModule } from '../payments/payments.module';
import { ORDER_REPOSITORY_PORT } from './application/ports/order-repository.port';
import { PAYMENT_ATTEMPT_PORT } from './application/ports/payment-attempt.port';
import {
  CreateCheckoutQuoteUseCase,
  CreateOrderFromCartUseCase,
  ExpireReservationsScheduler,
  ExpireReservationsUseCase,
  GetOrderStatusUseCase,
  ListUserOrdersUseCase,
} from './application/use-cases';
import {
  GetGuestOrderByTokenUseCase,
  GuestOrderTokenService,
} from './application/services';
import { PaymentProviderAttemptAdapter } from '../payments/infrastructure/adapters/payment-provider-attempt.adapter';
import { NoopPaymentAttemptAdapter } from './infrastructure/adapters/noop-payment-attempt.adapter';
import { TypeOrmOrderRepository } from './infrastructure/adapters/typeorm-order.repository';
import { OrderItemEntity } from './infrastructure/persistence/order-item.entity';
import { OrderEntity } from './infrastructure/persistence/order.entity';
import { CheckoutController } from './presentation/controllers/checkout.controller';
import { GuestOrdersController } from './presentation/controllers/guest-orders.controller';
import { OrdersController } from './presentation/controllers/orders.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrderEntity, OrderItemEntity]),
    CartModule,
    IdentityModule,
    InventoryModule,
    forwardRef(() => PaymentsModule),
    forwardRef(() => DeliveriesModule),
  ],
  controllers: [CheckoutController, OrdersController, GuestOrdersController],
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
      useClass: PaymentProviderAttemptAdapter,
    },
    TypeOrmOrderRepository,
    NoopPaymentAttemptAdapter,
    PaymentProviderAttemptAdapter,
    CreateCheckoutQuoteUseCase,
    CreateOrderFromCartUseCase,
    ExpireReservationsUseCase,
    ExpireReservationsScheduler,
    GetOrderStatusUseCase,
    ListUserOrdersUseCase,
    GuestOrderTokenService,
    GetGuestOrderByTokenUseCase,
  ],
  exports: [
    ORDER_REPOSITORY_PORT,
    PAYMENT_ATTEMPT_PORT,
    TypeOrmOrderRepository,
    CreateCheckoutQuoteUseCase,
    CreateOrderFromCartUseCase,
    ExpireReservationsUseCase,
    GetOrderStatusUseCase,
    ListUserOrdersUseCase,
    GuestOrderTokenService,
    GetGuestOrderByTokenUseCase,
  ],
})
export class OrdersModule {}
