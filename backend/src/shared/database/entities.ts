import { AuditLogEntity } from '../audit/audit-log.entity';
import { CartItemEntity } from '../../modules/cart/infrastructure/persistence/cart-item.entity';
import { CartEntity } from '../../modules/cart/infrastructure/persistence/cart.entity';
import { ProductImageEntity } from '../../modules/catalog/infrastructure/persistence/product-image.entity';
import { ProductEntity } from '../../modules/catalog/infrastructure/persistence/product.entity';
import { DeliveryEntity } from '../../modules/deliveries/infrastructure/persistence/delivery.entity';
import { CustomerEntity } from '../../modules/identity/infrastructure/persistence/customer.entity';
import { GuestSessionEntity } from '../../modules/identity/infrastructure/persistence/guest-session.entity';
import { IdentityPermissionEntity } from '../../modules/identity/infrastructure/persistence/identity-permission.entity';
import { PasswordResetTokenEntity } from '../../modules/identity/infrastructure/persistence/password-reset-token.entity';
import { UserEntity } from '../../modules/identity/infrastructure/persistence/user.entity';
import { InventoryReservationItemEntity } from '../../modules/inventory/infrastructure/persistence/inventory-reservation-item.entity';
import { InventoryReservationEntity } from '../../modules/inventory/infrastructure/persistence/inventory-reservation.entity';
import { InventoryEntity } from '../../modules/inventory/infrastructure/persistence/inventory.entity';
import { OrderItemEntity } from '../../modules/orders/infrastructure/persistence/order-item.entity';
import { OrderEntity } from '../../modules/orders/infrastructure/persistence/order.entity';
import { PaymentTransactionEntity } from '../../modules/payments/infrastructure/persistence/payment-transaction.entity';
import { WebhookReceiptEntity } from '../../modules/payments/infrastructure/persistence/webhook-receipt.entity';

export const DATABASE_ENTITIES = [
  UserEntity,
  GuestSessionEntity,
  IdentityPermissionEntity,
  PasswordResetTokenEntity,
  CustomerEntity,
  ProductEntity,
  ProductImageEntity,
  InventoryEntity,
  CartEntity,
  CartItemEntity,
  OrderEntity,
  OrderItemEntity,
  PaymentTransactionEntity,
  WebhookReceiptEntity,
  InventoryReservationEntity,
  InventoryReservationItemEntity,
  DeliveryEntity,
  AuditLogEntity,
];
