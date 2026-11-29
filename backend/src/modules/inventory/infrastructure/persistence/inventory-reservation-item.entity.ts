import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('inventory_reservation_items')
@Check('CHK_inventory_reservation_items_quantity', `"quantity" >= 1`)
export class InventoryReservationItemEntity {
  @PrimaryColumn({ name: 'reservation_id', type: 'uuid' })
  reservationId!: string;

  @PrimaryColumn({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Column({ type: 'integer' })
  quantity!: number;
}
