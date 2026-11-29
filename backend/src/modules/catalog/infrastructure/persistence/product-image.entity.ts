import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('product_images')
@Index('UQ_product_images_primary', ['productId'], {
  unique: true,
  where: `"is_primary" = true`,
})
@Check('CHK_product_images_sort_order', `"sort_order" >= 0`)
export class ProductImageEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Column({ type: 'text' })
  url!: string;

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder!: number;

  @Column({ name: 'is_primary', type: 'boolean' })
  isPrimary!: boolean;
}
