import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CLOCK_PORT } from '../../shared/time/clock.port';
import { SystemClock } from '../../shared/time/system-clock';
import { CatalogModule } from '../catalog/catalog.module';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { IdentityModule } from '../identity/identity.module';
import { InventoryModule } from '../inventory/inventory.module';
import { OrdersModule } from '../orders/orders.module';
import { DELIVERY_CREATION_PORT } from './application/ports/delivery-creation.port';
import { PAYMENT_GATEWAY_PORT } from './application/ports/payment-gateway.port';
import { PAYMENT_TRANSACTION_REPOSITORY_PORT } from './application/ports/payment-transaction-repository.port';
import { WEBHOOK_RECEIPT_REPOSITORY_PORT } from './application/ports/webhook-receipt-repository.port';
import {
  ClosePaymentAttemptUseCase,
  CreateCardPaymentUseCase,
  CreateInitialPaymentAttemptUseCase,
  ProcessPaymentResultUseCase,
  ProcessPaymentProviderWebhookUseCase,
  RetryPaymentAttemptUseCase,
  VerifyPaymentStatusUseCase,
} from './application/use-cases';
import { DeliveryCreationAdapter } from '../deliveries/infrastructure/adapters/delivery-creation.adapter';
import { NoopDeliveryCreationAdapter } from './infrastructure/adapters/noop-delivery-creation.adapter';
import { TypeOrmPaymentTransactionRepository } from './infrastructure/adapters/typeorm-payment-transaction.repository';
import { TypeOrmWebhookReceiptRepository } from './infrastructure/adapters/typeorm-webhook-receipt.repository';
import { PaymentProviderAttemptAdapter } from './infrastructure/adapters/payment-provider-attempt.adapter';
import { PaymentProviderSandboxAdapter } from './infrastructure/payment-provider-sandbox.adapter';
import { PaymentTransactionEntity } from './infrastructure/persistence/payment-transaction.entity';
import { WebhookReceiptEntity } from './infrastructure/persistence/webhook-receipt.entity';
import { PaymentsController } from './presentation/controllers/payments.controller';
import { PaymentProviderWebhookController } from './presentation/controllers/payment-provider-webhook.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentTransactionEntity, WebhookReceiptEntity]),
    forwardRef(() => OrdersModule),
    CatalogModule,
    IdentityModule,
    InventoryModule,
    forwardRef(() => DeliveriesModule),
  ],
  controllers: [PaymentsController, PaymentProviderWebhookController],
  providers: [
    {
      provide: CLOCK_PORT,
      useClass: SystemClock,
    },
    {
      provide: DELIVERY_CREATION_PORT,
      useExisting: DeliveryCreationAdapter,
    },
    {
      provide: PAYMENT_GATEWAY_PORT,
      useClass: PaymentProviderSandboxAdapter,
    },
    {
      provide: PAYMENT_TRANSACTION_REPOSITORY_PORT,
      useClass: TypeOrmPaymentTransactionRepository,
    },
    {
      provide: WEBHOOK_RECEIPT_REPOSITORY_PORT,
      useClass: TypeOrmWebhookReceiptRepository,
    },
    TypeOrmPaymentTransactionRepository,
    TypeOrmWebhookReceiptRepository,
    PaymentProviderSandboxAdapter,
    PaymentProviderAttemptAdapter,
    NoopDeliveryCreationAdapter,
    CreateCardPaymentUseCase,
    CreateInitialPaymentAttemptUseCase,
    RetryPaymentAttemptUseCase,
    ProcessPaymentResultUseCase,
    ProcessPaymentProviderWebhookUseCase,
    ClosePaymentAttemptUseCase,
    VerifyPaymentStatusUseCase,
  ],
  exports: [
    PAYMENT_GATEWAY_PORT,
    PAYMENT_TRANSACTION_REPOSITORY_PORT,
    WEBHOOK_RECEIPT_REPOSITORY_PORT,
    TypeOrmPaymentTransactionRepository,
    TypeOrmWebhookReceiptRepository,
    DELIVERY_CREATION_PORT,
    PaymentProviderAttemptAdapter,
    CreateCardPaymentUseCase,
    CreateInitialPaymentAttemptUseCase,
    RetryPaymentAttemptUseCase,
    ProcessPaymentResultUseCase,
    ProcessPaymentProviderWebhookUseCase,
    ClosePaymentAttemptUseCase,
    VerifyPaymentStatusUseCase,
  ],
})
export class PaymentsModule {}
