import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { PaymentTransactionRepositoryPort } from '../../application/ports/payment-transaction-repository.port';
import { PaymentTransaction } from '../../domain/payment-transaction';
import { PaymentTransactionEntity } from '../persistence/payment-transaction.entity';

@Injectable()
export class TypeOrmPaymentTransactionRepository implements PaymentTransactionRepositoryPort {
  constructor(
    @InjectRepository(PaymentTransactionEntity)
    private readonly repository: Repository<PaymentTransactionEntity>,
  ) {}

  async findById(id: string): Promise<PaymentTransaction | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByOrderAndAttempt(
    orderId: string,
    attemptNumber: number,
  ): Promise<PaymentTransaction | null> {
    const entity = await this.repository.findOne({
      where: { orderId, attemptNumber },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByOrderId(orderId: string): Promise<PaymentTransaction[]> {
    const entities = await this.repository.find({
      where: { orderId },
      order: { attemptNumber: 'ASC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findPendingByOrder(
    orderId: string,
  ): Promise<PaymentTransaction | null> {
    const entity = await this.repository.findOne({
      where: { orderId, status: 'PENDING' },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByReference(reference: string): Promise<PaymentTransaction | null> {
    const entity = await this.repository.findOne({ where: { reference } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByPaymentProviderTransactionId(
    paymentProviderTransactionId: string,
  ): Promise<PaymentTransaction | null> {
    const entity = await this.repository.findOne({
      where: { paymentProviderTransactionId },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async countByOrder(orderId: string): Promise<number> {
    return this.repository.count({ where: { orderId } });
  }

  async save(
    transaction: PaymentTransaction,
    manager?: EntityManager,
  ): Promise<PaymentTransaction> {
    const entity = this.toEntity(transaction);

    if (manager) {
      const saved = await manager.save(PaymentTransactionEntity, entity);
      return this.toDomain(saved);
    }

    const saved = await this.repository.save(entity);
    return this.toDomain(saved);
  }

  private toDomain(entity: PaymentTransactionEntity): PaymentTransaction {
    return new PaymentTransaction({
      id: entity.id,
      orderId: entity.orderId,
      attemptNumber: entity.attemptNumber as 1 | 2 | 3,
      reference: entity.reference,
      amountCents: entity.amountCents,
      currency: entity.currency as 'COP',
      status: entity.status,
      paymentProviderTransactionId: entity.paymentProviderTransactionId,
      integritySignature: entity.integritySignature,
      closedByCustomer: entity.closedByCustomer,
      lastVerifiedAt: entity.lastVerifiedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(transaction: PaymentTransaction): PaymentTransactionEntity {
    const entity = new PaymentTransactionEntity();
    entity.id = transaction.id ?? undefined!;
    entity.orderId = transaction.orderId;
    entity.attemptNumber = transaction.attemptNumber;
    entity.reference = transaction.reference;
    entity.amountCents = transaction.amountCents;
    entity.currency = transaction.currency;
    entity.status = transaction.status;
    entity.paymentProviderTransactionId =
      transaction.paymentProviderTransactionId;
    entity.integritySignature = transaction.integritySignature;
    entity.closedByCustomer = transaction.closedByCustomer;
    entity.lastVerifiedAt = transaction.lastVerifiedAt;
    return entity;
  }
}
