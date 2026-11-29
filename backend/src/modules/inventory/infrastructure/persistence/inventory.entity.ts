import { Check, Column, Entity, PrimaryColumn } from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('inventory')
@Check('CHK_inventory_on_hand', `"on_hand" >= 0`)
@Check('CHK_inventory_reserved', `"reserved" >= 0`)
@Check('CHK_inventory_available', `"on_hand" >= "reserved"`)
export class InventoryEntity extends TimestampedEntity {
  @PrimaryColumn({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Column({ name: 'on_hand', type: 'integer' })
  onHand!: number;

  @Column({ type: 'integer' })
  reserved!: number;
}
