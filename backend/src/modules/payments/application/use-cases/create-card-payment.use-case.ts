import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import { CartOwnerType } from '../../../cart/domain/cart';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../../../orders/application/ports/order-repository.port';
import {
  PAYMENT_ATTEMPT_PORT,
  type PaymentAttemptPort,
} from '../../../orders/application/ports/payment-attempt.port';
import {
  PAYMENT_GATEWAY_PORT,
  type PaymentGatewayPort,
} from '../ports/payment-gateway.port';
import {
  PAYMENT_TRANSACTION_REPOSITORY_PORT,
  type PaymentTransactionRepositoryPort,
} from '../ports/payment-transaction-repository.port';

export interface CreateCardPaymentInput {
  orderId: string;
  ownerId: string;
  ownerType: CartOwnerType;
  encryptedCardPayload: string;
  acceptanceToken: string;
  acceptPersonalAuth: string;
  installments: number;
}

export interface CreateCardPaymentOutput {
  transactionId: string;
  attemptNumber: number;
  reference: string;
  status: string;
  providerTransactionId?: string;
}

@Injectable()
export class CreateCardPaymentUseCase {
  private readonly logger = new Logger(CreateCardPaymentUseCase.name);

  constructor(
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(PAYMENT_TRANSACTION_REPOSITORY_PORT)
    private readonly transactionRepository: PaymentTransactionRepositoryPort,
    @Inject(PAYMENT_ATTEMPT_PORT)
    private readonly paymentAttemptPort: PaymentAttemptPort,
    @Inject(PAYMENT_GATEWAY_PORT)
    private readonly gateway: PaymentGatewayPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
  ) {}

  async execute(
    input: CreateCardPaymentInput,
  ): Promise<Result<CreateCardPaymentOutput, AppError>> {
    const order = await this.orderRepository.findById(input.orderId);
    if (!order) {
      return err(notFound('ORDER_NOT_FOUND', 'La compra no existe.'));
    }
    if (!order.isOwnedBy(input.ownerId, input.ownerType)) {
      return err(forbidden('ORDER_FORBIDDEN', 'La compra pertenece a otro actor.'));
    }
    if (!order.canBeReopened()) {
      return err(
        conflict(
          'ORDER_NOT_REOPENABLE',
          'La compra no está disponible para pago.',
        ),
      );
    }

    const now = this.clock.now();
    if (
      order.reservationExpiresAt &&
      order.reservationExpiresAt.getTime() <= now.getTime()
    ) {
      return err(
        conflict('RESERVATION_EXPIRED', 'La reserva de inventario venció.'),
      );
    }

    const attempts = await this.transactionRepository.findByOrderId(order.id!);
    if (attempts.length >= 3) {
      return err(
        conflict('ATTEMPT_LIMIT_REACHED', 'Ya se agotaron los 3 intentos de pago.'),
      );
    }

    const pendingAttempt = attempts.find((a) => a.isPending());
    if (pendingAttempt) {
      return err(
        conflict(
          'ATTEMPT_STILL_PENDING',
          'Existe un intento de pago pendiente; verifique el estado antes de reintentar.',
        ),
      );
    }

    const attemptNumber = (attempts.length + 1) as 1 | 2 | 3;
    const attempt = await this.paymentAttemptPort.createAttempt({
      orderId: order.id!,
      orderCode: order.code,
      amountInCents: order.subtotalCents,
      currency: 'COP',
      attemptNumber,
    });

    let cardToken: string;
    try {
      const tokenized = await this.gateway.tokenizeCard({
        encryptedPayload: input.encryptedCardPayload,
      });
      cardToken = tokenized.cardToken;
    } catch (error) {
      await this.rejectAttempt(attempt.id);
      this.logger.warn(`Tokenización fallida para orden ${order.id}: ${String(error)}`);
      return err(
        unprocessable(
          'CARD_TOKENIZATION_FAILED',
          'No se pudo procesar la tarjeta. Verifica los datos e intenta nuevamente.',
        ),
      );
    }

    try {
      const providerTx = await this.gateway.createCardTransaction({
        reference: attempt.reference,
        amountInCents: order.subtotalCents,
        currency: 'COP',
        customerEmail: order.customerEmail,
        cardToken,
        acceptanceToken: input.acceptanceToken,
        acceptPersonalAuth: input.acceptPersonalAuth,
        installments: input.installments,
      });

      const tx = await this.transactionRepository.findById(attempt.id);
      if (tx) {
        tx.setPaymentProviderTransactionId(providerTx.transactionId);
        if (providerTx.status === 'APPROVED') tx.approve(this.clock.now());
        if (providerTx.status === 'DECLINED' || providerTx.status === 'ERROR')
          tx.reject(this.clock.now());
        if (providerTx.status === 'VOIDED') tx.cancel(this.clock.now());
        tx.markVerified(this.clock.now());
        await this.transactionRepository.save(tx);
      }

      return ok({
        transactionId: attempt.id,
        attemptNumber,
        reference: attempt.reference,
        status: providerTx.status,
        providerTransactionId: providerTx.transactionId,
      });
    } catch (error) {
      await this.rejectAttempt(attempt.id);
      this.logger.warn(`Creación de transacción fallida para orden ${order.id}: ${String(error)}`);
      return err(
        unprocessable(
          'PAYMENT_PROVIDER_ERROR',
          'No se pudo iniciar el pago con la pasarela. Intenta nuevamente.',
        ),
      );
    }
  }

  private async rejectAttempt(attemptId: string): Promise<void> {
    const tx = await this.transactionRepository.findById(attemptId);
    if (tx && tx.isPending()) {
      tx.reject(this.clock.now());
      await this.transactionRepository.save(tx);
    }
  }
}
