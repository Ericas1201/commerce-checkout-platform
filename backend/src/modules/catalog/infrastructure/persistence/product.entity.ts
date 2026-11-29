import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('products')
@Unique('UQ_products_sku', ['sku'])
@Check('CHK_products_sku', `"sku" ~ '^[A-Z0-9][A-Z0-9-]{2,31}$'`)
@Check('CHK_products_price', `"price_cents" > 0`)
export class ProductEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 32 })
  sku!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ name: 'price_cents', type: 'integer' })
  priceCents!: number;

  @Column({ name: 'is_available', type: 'boolean' })
  isAvailable!: boolean;
}
