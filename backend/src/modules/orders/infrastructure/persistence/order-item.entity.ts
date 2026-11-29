import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('order_items')
@Unique('UQ_order_items_order_product', ['orderId', 'productId'])
@Check('CHK_order_items_quantity', `"quantity" >= 1`)
@Check('CHK_order_items_unit_price', `"unit_price_cents" > 0`)
export class OrderItemEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Column({ type: 'text' })
  sku!: string;

  @Column({ name: 'product_name', type: 'text' })
  productName!: string;

  @Column({ name: 'product_description', type: 'text' })
  productDescription!: string;

  @Column({ name: 'product_main_image_url', type: 'text', nullable: true })
  productMainImageUrl!: string | null;

  @Column({ type: 'integer' })
  quantity!: number;

  @Column({ name: 'unit_price_cents', type: 'integer' })
  unitPriceCents!: number;
}
