import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('carts')
@Index('UQ_carts_active_user', ['userId'], {
  unique: true,
  where: `"status" = 'ACTIVE'`,
})
@Index('UQ_carts_active_guest', ['guestSessionId'], {
  unique: true,
  where: `"status" = 'ACTIVE'`,
})
@Check('CHK_carts_status', `"status" IN ('ACTIVE', 'CHECKOUT', 'REPLACED')`)
@Check(
  'CHK_carts_single_owner',
  `("user_id" IS NOT NULL) <> ("guest_session_id" IS NOT NULL)`,
)
export class CartEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ name: 'guest_session_id', type: 'uuid', nullable: true })
  guestSessionId!: string | null;

  @Column({ type: 'text' })
  status!: 'ACTIVE' | 'CHECKOUT' | 'REPLACED';
}
