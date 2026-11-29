import {
  Check,
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('deliveries')
@Unique('UQ_deliveries_order', ['orderId'])
@Index('IDX_deliveries_status_transition', ['status', 'nextTransitionAt'])
@Check(
  'CHK_deliveries_status',
  `"status" IN ('PREPARING', 'SHIPPED', 'DELIVERED')`,
)
export class DeliveryEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @Column({ type: 'text' })
  status!: 'PREPARING' | 'SHIPPED' | 'DELIVERED';

  @Column({ name: 'recipient_name', type: 'text' })
  recipientName!: string;

  @Column({ type: 'text' })
  phone!: string;

  @Column({ name: 'address_line', type: 'text' })
  addressLine!: string;

  @Column({ type: 'text' })
  city!: string;

  @Column({ type: 'text' })
  region!: string;

  @Column({ name: 'next_transition_at', type: 'timestamptz', nullable: true })
  nextTransitionAt!: Date | null;
}
