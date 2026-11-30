import { createHash } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { unauthorized, AppError } from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  PAYMENT_GATEWAY_PORT,
  type PaymentGatewayPort,
} from '../ports/payment-gateway.port';
import {
  WEBHOOK_RECEIPT_REPOSITORY_PORT,
  type WebhookReceiptRepositoryPort,
} from '../ports/webhook-receipt-repository.port';
import {
  PAYMENT_TRANSACTION_REPOSITORY_PORT,
  type PaymentTransactionRepositoryPort,
} from '../ports/payment-transaction-repository.port';
import { WebhookReceipt } from '../../domain/webhook-receipt';
import {
  ProcessPaymentResultOutput,
  ProcessPaymentResultUseCase,
} from './process-payment-result.use-case';

export interface ProcessPaymentProviderWebhookInput {
  rawBody: string;
  checksum?: string;
  timestamp?: string;
  payload: Record<string, unknown>;
}

export interface WebhookOutcome {
  processed: boolean;
  reason?:
    | 'TRANSACTION_NOT_FOUND'
    | 'NO_EFFECT'
    | 'PROCESSED'
    | 'INVALID_PAYLOAD'
    | 'DUPLICATE'
    | 'UNKNOWN_REFERENCE';
  order?: ProcessPaymentResultOutput['order'];
  transaction?: ProcessPaymentResultOutput['transaction'];
}

@Injectable()
export class ProcessPaymentProviderWebhookUseCase {
  constructor(
    @Inject(PAYMENT_GATEWAY_PORT)
    private readonly gateway: PaymentGatewayPort,
    @Inject(WEBHOOK_RECEIPT_REPOSITORY_PORT)
    private readonly receiptRepository: WebhookReceiptRepositoryPort,
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
    private readonly processor: ProcessPaymentResultUseCase,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: ProcessPaymentProviderWebhookInput,
  ): Promise<Result<WebhookOutcome, AppError>> {
    const isValid = this.gateway.verifyWebhookSignature(
      input.rawBody,
      input.checksum,
      input.timestamp,
    );

    if (!isValid) {
      return err(
        unauthorized(
          'INVALID_WEBHOOK',
          'La firma del webhook de PaymentProvider no es válida.',
        ),
      );
    }

    const event = this.gateway.parseWebhookEvent(input.payload);
    if (!event) {
      return ok({ processed: false, reason: 'INVALID_PAYLOAD' });
    }

    const dedupKey = `${event.transactionId ?? event.reference}:${event.status}:${event.timestamp}`;

    if (await this.receiptRepository.existsByDedupKey(dedupKey)) {
      return ok({ processed: false, reason: 'DUPLICATE' });
    }

    const transaction = await this.transactionRepository.findByReference(
      event.reference,
    );

    const payloadHash = createHash('sha256')
      .update(input.rawBody)
      .digest('hex');
    const receipt = new WebhookReceipt({
      dedupKey,
      payloadHash,
      processedAt: this.clock.now(),
    });

    if (!transaction) {
      await this.receiptRepository.save(receipt);
      return ok({ processed: false, reason: 'UNKNOWN_REFERENCE' });
    }

    const result = await this.processor.execute({
      reference: event.reference,
      status: event.status,
      paymentProviderTransactionId: event.transactionId,
      amountInCents: event.amountInCents,
    });

    await this.receiptRepository.save(receipt);

    if (!result.ok) {
      return err(result.error);
    }

    return ok(result.value);
  }
}
