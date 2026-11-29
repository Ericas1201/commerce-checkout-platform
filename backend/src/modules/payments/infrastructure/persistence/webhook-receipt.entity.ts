import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('webhook_receipts')
@Unique('UQ_webhook_receipts_dedup_key', ['dedupKey'])
export class WebhookReceiptEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'dedup_key', type: 'text' })
  dedupKey!: string;

  @Column({ name: 'payload_hash', type: 'text' })
  payloadHash!: string;

  @Column({ name: 'processed_at', type: 'timestamptz' })
  processedAt!: Date;
}
