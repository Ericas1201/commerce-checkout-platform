import { randomUUID } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import {
  conflict,
  unprocessable,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CLOCK_PORT, type ClockPort } from '../../../../shared/time/clock.port';
import {
  CART_REPOSITORY_PORT,
  type CartRepositoryPort,
} from '../../../cart/application/ports/cart-repository.port';
import { CartOwnerType } from '../../../cart/domain/cart';
import {
  CUSTOMER_REPOSITORY_PORT,
  type CustomerRepositoryPort,
} from '../../../identity/application/ports/customer-repository.port';
import { Customer } from '../../../identity/domain/customer';
import {
  ORDER_REPOSITORY_PORT,
  type OrderRepositoryPort,
} from '../ports/order-repository.port';
import {
  PAYMENT_ATTEMPT_PORT,
  type PaymentAttemptOutput,
  type PaymentAttemptPort,
} from '../ports/payment-attempt.port';
import { Order, OrderItem } from '../../domain';
import { generateOrderCode } from '../../domain/order-code';
import { ReserveInventoryUseCase } from '../../../inventory/application/use-cases/reserve-inventory.use-case';
import { GuestOrderTokenService } from '../services/guest-order-token.service';
import {
  CreateCheckoutQuoteUseCase,
  CheckoutQuoteOutput,
} from './create-checkout-quote.use-case';

export interface CreateOrderFromCartInput {
  ownerId: string;
  ownerType: CartOwnerType;
  customerFullName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddressLine: string;
  shippingCity: string;
  shippingRegion: string;
  shippingNotes?: string | null;
  confirmPrice?: boolean;
}

export interface CreateOrderOutput {
  order: Order;
  paymentAttempt: PaymentAttemptOutput;
  guestOrderToken: string | null;
  quote: CheckoutQuoteOutput;
}

export class OrderCreationError extends Error {
  constructor(readonly appError: AppError) {
    super(appError.message);
  }
}

@Injectable()
export class CreateOrderFromCartUseCase {
  constructor(
    @Inject(CART_REPOSITORY_PORT)
    private readonly cartRepository: CartRepositoryPort,
    @Inject(ORDER_REPOSITORY_PORT)
    private readonly orderRepository: OrderRepositoryPort,
    @Inject(CUSTOMER_REPOSITORY_PORT)
    private readonly customerRepository: CustomerRepositoryPort,
    private readonly guestOrderTokenService: GuestOrderTokenService,
    @Inject(PAYMENT_ATTEMPT_PORT)
    private readonly paymentAttemptPort: PaymentAttemptPort,
    @Inject(CLOCK_PORT)
    private readonly clock: ClockPort,
    private readonly quoteUseCase: CreateCheckoutQuoteUseCase,
    private readonly reserveInventoryUseCase: ReserveInventoryUseCase,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  async execute(
    input: CreateOrderFromCartInput,
  ): Promise<Result<CreateOrderOutput, AppError>> {
    const quoteResult = await this.quoteUseCase.execute({
      ownerId: input.ownerId,
      ownerType: input.ownerType,
    });
    if (!quoteResult.ok) {
      return err(quoteResult.error);
    }

    const quote = quoteResult.value;

    if (quote.blockedSkus.length > 0) {
      return err(
        unprocessable(
          'PRODUCT_UNAVAILABLE',
          `Los siguientes SKU no tienen stock suficiente: ${quote.blockedSkus.join(', ')}.`,
          { blockedSkus: quote.blockedSkus },
        ),
      );
    }

    if (quote.priceChanged && input.confirmPrice !== true) {
      return err(
        conflict(
          'PRICE_CONFIRMATION_REQUIRED',
          'Los precios del carrito cambiaron; confirme el nuevo total antes de continuar.',
          { subtotalCents: quote.subtotalCents, totalCents: quote.totalCents },
        ),
      );
    }

    const missingFields = [
      'customerFullName',
      'customerEmail',
      'customerPhone',
      'shippingAddressLine',
      'shippingCity',
      'shippingRegion',
    ].filter(
      (field) =>
        !String(
          (input as unknown as Record<string, unknown>)[field] ?? '',
        ).trim(),
    );

    if (missingFields.length > 0) {
      return err(
        unprocessable(
          'INVALID_CHECKOUT_DATA',
          'Faltan datos obligatorios de contacto o entrega.',
          { fields: missingFields },
        ),
      );
    }

    const now = this.clock.now();
    const reservationMinutes = Number(
      this.configService.get<number>('RESERVATION_MINUTES', 30),
    );
    const guestOrderLinkDays = Number(
      this.configService.get<number>('GUEST_ORDER_LINK_DAYS', 30),
    );
    const sequence = Math.floor(now.getTime() / 1000) % 10000;
    const code = generateOrderCode(now, sequence);

    try {
      const output = await this.dataSource.transaction(async (manager) => {
        const cart = await this.cartRepository.findActiveByOwner(
          input.ownerId,
          input.ownerType,
        );
        if (!cart) {
          throw new OrderCreationError(
            unprocessable('CART_EMPTY', 'El carrito no existe o está vacío.'),
          );
        }

        const customer = new Customer({
          id: randomUUID(),
          userId: input.ownerType === 'USER' ? input.ownerId : null,
          guestSessionId: input.ownerType === 'GUEST' ? input.ownerId : null,
          fullName: input.customerFullName,
          email: input.customerEmail,
          phone: input.customerPhone,
          addressLine: input.shippingAddressLine,
          city: input.shippingCity,
          region: input.shippingRegion,
          notes: input.shippingNotes ?? null,
          createdAt: now,
          updatedAt: now,
        });
        await this.customerRepository.save(customer, manager);

        const order = new Order({
          code,
          userId: input.ownerType === 'USER' ? input.ownerId : null,
          guestSessionId: input.ownerType === 'GUEST' ? input.ownerId : null,
          customerId: customer.id,
          customerFullName: input.customerFullName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          shippingAddressLine: input.shippingAddressLine,
          shippingCity: input.shippingCity,
          shippingRegion: input.shippingRegion,
          shippingNotes: input.shippingNotes ?? null,
          status: 'PENDING_PAYMENT',
          subtotalCents: quote.subtotalCents,
          currency: 'COP',
          reservationExpiresAt: new Date(
            now.getTime() + reservationMinutes * 60 * 1000,
          ),
          guestAccessExpiresAt:
            input.ownerType === 'GUEST'
              ? new Date(
                  now.getTime() + guestOrderLinkDays * 24 * 60 * 60 * 1000,
                )
              : null,
          createdAt: now,
          updatedAt: now,
        });

        const savedOrder = await this.orderRepository.save(order, manager);
        const orderItems = quote.items.map(
          (item) =>
            new OrderItem({
              orderId: savedOrder.id!,
              productId: item.productId,
              sku: item.sku,
              productName: item.name,
              productDescription: item.productDescription,
              productMainImageUrl: item.productMainImageUrl,
              quantity: item.quantity,
              unitPriceCents: item.unitPriceCents,
              createdAt: now,
              updatedAt: now,
            }),
        );
        await this.orderRepository.saveItems(orderItems, manager);

        const orderWithItems = new Order({
          ...savedOrder,
          items: orderItems,
        });

        await this.reserveInventoryUseCase.executeInManager(
          {
            orderId: orderWithItems.id!,
            items: quote.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
            reservationMinutes,
          },
          manager,
        );

        cart.markAsCheckout(now);
        await this.cartRepository.save(cart, manager);

        const paymentAttempt = await this.paymentAttemptPort.createAttempt(
          {
            orderId: orderWithItems.id!,
            orderCode: code,
            amountInCents: quote.totalCents,
            currency: 'COP',
            attemptNumber: 1,
          },
          manager,
        );

        const guestOrderToken =
          input.ownerType === 'GUEST' && orderWithItems.guestAccessExpiresAt
            ? this.guestOrderTokenService.generate({
                orderId: orderWithItems.id!,
                expiresAt: orderWithItems.guestAccessExpiresAt,
              })
            : null;

        return {
          order: orderWithItems,
          paymentAttempt,
          guestOrderToken,
          quote,
        };
      });

      return ok(output);
    } catch (error) {
      if (error instanceof OrderCreationError) {
        return err(error.appError);
      }
      if (
        error instanceof Error &&
        error.message.includes('PRODUCT_UNAVAILABLE')
      ) {
        return err(
          unprocessable(
            'PRODUCT_UNAVAILABLE',
            'No hay inventario suficiente para completar el checkout.',
          ),
        );
      }
      throw error;
    }
  }
}
