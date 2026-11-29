import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WebhookReceiptRepositoryPort } from '../../application/ports/webhook-receipt-repository.port';
import { WebhookReceipt } from '../../domain/webhook-receipt';
import { WebhookReceiptEntity } from '../persistence/webhook-receipt.entity';

@Injectable()
export class TypeOrmWebhookReceiptRepository implements WebhookReceiptRepositoryPort {
  constructor(
    @InjectRepository(WebhookReceiptEntity)
    private readonly repository: Repository<WebhookReceiptEntity>,
  ) {}

  async existsByDedupKey(dedupKey: string): Promise<boolean> {
    const count = await this.repository.count({ where: { dedupKey } });
    return count > 0;
  }

  async save(receipt: WebhookReceipt): Promise<WebhookReceipt> {
    const entity = new WebhookReceiptEntity();
    entity.id = receipt.id ?? undefined!;
    entity.dedupKey = receipt.dedupKey;
    entity.payloadHash = receipt.payloadHash;
    entity.processedAt = receipt.processedAt;

    const saved = await this.repository.save(entity);
    return new WebhookReceipt({
      id: saved.id,
      dedupKey: saved.dedupKey,
      payloadHash: saved.payloadHash,
      processedAt: saved.processedAt,
    });
  }
}
