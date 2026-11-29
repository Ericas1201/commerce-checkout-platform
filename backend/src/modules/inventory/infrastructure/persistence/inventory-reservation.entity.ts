import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('inventory_reservations')
@Unique('UQ_inventory_reservations_order', ['orderId'])
@Check(
  'CHK_inventory_reservations_status',
  `"status" IN ('ACTIVE', 'RELEASED', 'CONFIRMED')`,
)
export class InventoryReservationEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @Column({ type: 'text' })
  status!: 'ACTIVE' | 'RELEASED' | 'CONFIRMED';

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;
}
