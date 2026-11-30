import {
  Check,
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('payment_transactions')
@Unique('UQ_payment_transactions_order_attempt', ['orderId', 'attemptNumber'])
@Unique('UQ_payment_transactions_reference', ['reference'])
@Index(
  'UQ_payment_transactions_payment_provider',
  ['paymentProviderTransactionId'],
  {
    unique: true,
    where: `"payment_provider_transaction_id" IS NOT NULL`,
  },
)
@Check('CHK_payment_transactions_attempt', `"attempt_number" IN (1, 2, 3)`)
@Check(
  'CHK_payment_transactions_status',
  `"status" IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')`,
)
@Check('CHK_payment_transactions_currency', `"currency" = 'COP'`)
@Check('CHK_payment_transactions_amount', `"amount_cents" > 0`)
export class PaymentTransactionEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @Column({ name: 'attempt_number', type: 'integer' })
  attemptNumber!: number;

  @Column({ type: 'text' })
  reference!: string;

  @Column({ name: 'amount_cents', type: 'integer' })
  amountCents!: number;

  @Column({ type: 'text', default: 'COP' })
  currency!: string;

  @Column({ type: 'text' })
  status!: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

  @Column({
    name: 'payment_provider_transaction_id',
    type: 'text',
    nullable: true,
  })
  paymentProviderTransactionId!: string | null;

  @Column({ name: 'integrity_signature', type: 'text', nullable: true })
  integritySignature!: string | null;

  @Column({ name: 'closed_by_customer', type: 'boolean', default: false })
  closedByCustomer!: boolean;

  @Column({ name: 'last_verified_at', type: 'timestamptz', nullable: true })
  lastVerifiedAt!: Date | null;
}
