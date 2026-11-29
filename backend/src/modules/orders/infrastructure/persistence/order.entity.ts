import {
  Check,
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('orders')
@Unique('UQ_orders_code', ['code'])
@Index('IDX_orders_status_reservation', ['status', 'reservationExpiresAt'])
@Check(
  'CHK_orders_status',
  `"status" IN ('PENDING_PAYMENT', 'ACCEPTED', 'ABANDONED', 'CANCELLED')`,
)
@Check(
  'CHK_orders_single_owner',
  `("user_id" IS NOT NULL) <> ("guest_session_id" IS NOT NULL)`,
)
@Check('CHK_orders_subtotal', `"subtotal_cents" > 0`)
@Check('CHK_orders_currency', `"currency" = 'COP'`)
@Check(
  'CHK_orders_reservation_while_pending',
  `"status" <> 'PENDING_PAYMENT' OR "reservation_expires_at" IS NOT NULL`,
)
export class OrderEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  code!: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ name: 'guest_session_id', type: 'uuid', nullable: true })
  guestSessionId!: string | null;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId!: string;

  @Column({ name: 'customer_full_name', type: 'text' })
  customerFullName!: string;

  @Column({ name: 'customer_email', type: 'text' })
  customerEmail!: string;

  @Column({ name: 'customer_phone', type: 'text' })
  customerPhone!: string;

  @Column({ name: 'shipping_address_line', type: 'text' })
  shippingAddressLine!: string;

  @Column({ name: 'shipping_city', type: 'text' })
  shippingCity!: string;

  @Column({ name: 'shipping_region', type: 'text' })
  shippingRegion!: string;

  @Column({ name: 'shipping_notes', type: 'text', nullable: true })
  shippingNotes!: string | null;

  @Column({ type: 'text' })
  status!: 'PENDING_PAYMENT' | 'ACCEPTED' | 'ABANDONED' | 'CANCELLED';

  @Column({ name: 'subtotal_cents', type: 'integer' })
  subtotalCents!: number;

  @Column({ type: 'text', default: 'COP' })
  currency!: string;

  @Column({
    name: 'reservation_expires_at',
    type: 'timestamptz',
    nullable: true,
  })
  reservationExpiresAt!: Date | null;

  @Column({
    name: 'inventory_deducted_at',
    type: 'timestamptz',
    nullable: true,
  })
  inventoryDeductedAt!: Date | null;

  @Column({
    name: 'unavailable_skus',
    type: 'text',
    array: true,
    default: '{}',
  })
  unavailableSkus!: string[];

  @Column({
    name: 'guest_access_expires_at',
    type: 'timestamptz',
    nullable: true,
  })
  guestAccessExpiresAt!: Date | null;
}
