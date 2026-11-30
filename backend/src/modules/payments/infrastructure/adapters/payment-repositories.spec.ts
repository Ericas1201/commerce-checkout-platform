import { Repository } from 'typeorm';
import { PaymentTransaction } from '../../domain/payment-transaction';
import { WebhookReceipt } from '../../domain/webhook-receipt';
import { TypeOrmPaymentTransactionRepository } from './typeorm-payment-transaction.repository';
import { TypeOrmWebhookReceiptRepository } from './typeorm-webhook-receipt.repository';
import { PaymentTransactionEntity } from '../persistence/payment-transaction.entity';
import { WebhookReceiptEntity } from '../persistence/webhook-receipt.entity';

describe('Payment Persistence Adapters', () => {
  describe('TypeOrmPaymentTransactionRepository', () => {
    let mockRepo: jest.Mocked<Partial<Repository<PaymentTransactionEntity>>>;
    let repo: TypeOrmPaymentTransactionRepository;

    beforeEach(() => {
      mockRepo = {
        findOne: jest.fn(),
        find: jest.fn(),
        count: jest.fn(),
        save: jest.fn(),
      };
      repo = new TypeOrmPaymentTransactionRepository(
        mockRepo as Repository<PaymentTransactionEntity>,
      );
    });

    it('busca intento por (order_id, attempt_number)', async () => {
      const entity = new PaymentTransactionEntity();
      entity.id = 'tx-1';
      entity.orderId = 'order-1';
      entity.attemptNumber = 1;
      entity.reference = 'ORD-20261129-0001-1-1';
      entity.amountCents = 100000;
      entity.currency = 'COP';
      entity.status = 'PENDING';
      entity.paymentProviderTransactionId = null;
      entity.integritySignature = 'hash';
      entity.closedByCustomer = false;
      entity.lastVerifiedAt = null;
      entity.createdAt = new Date();
      entity.updatedAt = new Date();

      (mockRepo.findOne as jest.Mock).mockResolvedValue(entity);

      const found = await repo.findByOrderAndAttempt('order-1', 1);

      expect(mockRepo.findOne).toHaveBeenCalledWith({
        where: { orderId: 'order-1', attemptNumber: 1 },
      });
      expect(found?.reference).toBe('ORD-20261129-0001-1-1');
      expect(found?.status).toBe('PENDING');
    });

    it('guarda intento y cuenta hasta 3 por orden', async () => {
      const tx = new PaymentTransaction({
        orderId: 'order-1',
        attemptNumber: 2,
        reference: 'ORD-20261129-0001-1-2',
        amountCents: 100000,
      });

      (mockRepo.save as jest.Mock).mockImplementation(async (e) => ({
        ...e,
        id: 'tx-2',
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      (mockRepo.count as jest.Mock).mockResolvedValue(2);

      const saved = await repo.save(tx);
      const count = await repo.countByOrder('order-1');

      expect(saved.reference).toBe('ORD-20261129-0001-1-2');
      expect(count).toBe(2);
    });
  });

  describe('TypeOrmWebhookReceiptRepository', () => {
    let mockRepo: jest.Mocked<Partial<Repository<WebhookReceiptEntity>>>;
    let repo: TypeOrmWebhookReceiptRepository;

    beforeEach(() => {
      mockRepo = { count: jest.fn(), save: jest.fn() };
      repo = new TypeOrmWebhookReceiptRepository(
        mockRepo as Repository<WebhookReceiptEntity>,
      );
    });

    it('detecta dedup_key existente y guarda recibo seguro', async () => {
      const dedupKey = 'payment-provider-tx-1:APPROVED:1764420000';

      (mockRepo.count as jest.Mock)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0);
      expect(await repo.existsByDedupKey(dedupKey)).toBe(true);
      expect(await repo.existsByDedupKey('otro')).toBe(false);

      (mockRepo.save as jest.Mock).mockImplementation(async (e) => ({
        ...e,
        id: 'receipt-1',
      }));

      const receipt = await repo.save(
        new WebhookReceipt({
          dedupKey,
          payloadHash: 'sha256-hash',
        }),
      );

      expect(receipt.id).toBe('receipt-1');
      expect(receipt.dedupKey).toBe(dedupKey);
    });
  });
});
