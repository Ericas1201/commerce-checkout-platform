import { EntityManager } from 'typeorm';
import { PaymentTransaction } from '../../domain/payment-transaction';

export const PAYMENT_TRANSACTION_REPOSITORY_PORT = Symbol(
  'PAYMENT_TRANSACTION_REPOSITORY_PORT',
);

export interface PaymentTransactionRepositoryPort {
  findById(id: string): Promise<PaymentTransaction | null>;
  findByOrderAndAttempt(
    orderId: string,
    attemptNumber: number,
  ): Promise<PaymentTransaction | null>;
  findByOrderId(orderId: string): Promise<PaymentTransaction[]>;
  findPendingByOrder(orderId: string): Promise<PaymentTransaction | null>;
  findByReference(reference: string): Promise<PaymentTransaction | null>;
  findByPaymentProviderTransactionId(
    paymentProviderTransactionId: string,
  ): Promise<PaymentTransaction | null>;
  countByOrder(orderId: string): Promise<number>;
  save(
    transaction: PaymentTransaction,
    manager?: EntityManager,
  ): Promise<PaymentTransaction>;
}
