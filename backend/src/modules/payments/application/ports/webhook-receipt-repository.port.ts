import { WebhookReceipt } from '../../domain/webhook-receipt';

export const WEBHOOK_RECEIPT_REPOSITORY_PORT = Symbol(
  'WEBHOOK_RECEIPT_REPOSITORY_PORT',
);

export interface WebhookReceiptRepositoryPort {
  existsByDedupKey(dedupKey: string): Promise<boolean>;
  save(receipt: WebhookReceipt): Promise<WebhookReceipt>;
}
