export interface WebhookReceiptProps {
  id?: string;
  dedupKey: string;
  payloadHash: string;
  processedAt?: Date;
}

export class WebhookReceipt {
  readonly id?: string;
  readonly dedupKey: string;
  readonly payloadHash: string;
  readonly processedAt: Date;

  constructor(props: WebhookReceiptProps) {
    if (!props.dedupKey || !props.dedupKey.trim()) {
      throw new Error('El dedupKey del webhook es obligatorio.');
    }
    if (!props.payloadHash || !props.payloadHash.trim()) {
      throw new Error('El hash del payload del webhook es obligatorio.');
    }

    this.id = props.id;
    this.dedupKey = props.dedupKey.trim();
    this.payloadHash = props.payloadHash.trim();
    this.processedAt = props.processedAt ?? new Date();
  }
}
