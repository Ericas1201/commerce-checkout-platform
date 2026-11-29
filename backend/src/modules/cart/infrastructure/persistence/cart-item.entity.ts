import {
  Check,
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('cart_items')
@Unique('UQ_cart_items_cart_product', ['cartId', 'productId'])
@Index('IDX_cart_items_cart_id', ['cartId'])
@Check('CHK_cart_items_quantity', `"quantity" >= 1`)
@Check('CHK_cart_items_reference_price', `"reference_price_cents" > 0`)
export class CartItemEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'cart_id', type: 'uuid' })
  cartId!: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Column({ type: 'integer' })
  quantity!: number;

  @Column({ name: 'reference_price_cents', type: 'integer' })
  referencePriceCents!: number;
}
