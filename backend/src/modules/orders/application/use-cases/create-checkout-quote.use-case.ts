import { Injectable } from '@nestjs/common';
import { unprocessable, AppError } from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { CartOwnerType } from '../../../cart/domain/cart';
import { GetCartUseCase } from '../../../cart/application/use-cases/get-cart.use-case';

export interface CheckoutQuoteItemOutput {
  productId: string;
  sku: string;
  name: string;
  productDescription: string;
  productMainImageUrl: string | null;
  quantity: number;
  unitPriceCents: number;
  referencePriceCents: number;
  priceChanged: boolean;
  availableUnits: number;
  isAvailable: boolean;
  subtotalCents: number;
}

export interface CheckoutQuoteOutput {
  items: CheckoutQuoteItemOutput[];
  subtotalCents: number;
  baseFeeCents: number;
  shippingFeeCents: number;
  totalCents: number;
  priceChanged: boolean;
  blockedSkus: string[];
  canCheckout: boolean;
}

export interface CreateCheckoutQuoteInput {
  ownerId: string;
  ownerType: CartOwnerType;
}

@Injectable()
export class CreateCheckoutQuoteUseCase {
  constructor(private readonly getCartUseCase: GetCartUseCase) {}

  async execute(
    input: CreateCheckoutQuoteInput,
  ): Promise<Result<CheckoutQuoteOutput, AppError>> {
    const cartResult = await this.getCartUseCase.execute(input);
    if (!cartResult.ok) {
      return err(cartResult.error);
    }

    const cart = cartResult.value;
    if (!cart.items || cart.items.length === 0) {
      return err(
        unprocessable(
          'CART_EMPTY',
          'El carrito está vacío; no se puede cotizar.',
        ),
      );
    }

    const blockedSkus = cart.items
      .filter((item) => !item.isAvailable)
      .map((item) => item.sku);
    const priceChanged = cart.items.some((item) => item.priceChanged);

    return ok({
      items: cart.items.map((item) => ({
        productId: item.productId,
        sku: item.sku,
        name: item.name,
        productDescription: item.productDescription,
        productMainImageUrl: item.productMainImageUrl,
        quantity: item.quantity,
        unitPriceCents: item.currentUnitPriceCents,
        referencePriceCents: item.referencePriceCents,
        priceChanged: item.priceChanged,
        availableUnits: item.availableUnits,
        isAvailable: item.isAvailable,
        subtotalCents: item.subtotalCents,
      })),
      subtotalCents: cart.subtotalCents,
      baseFeeCents: cart.baseFeeCents,
      shippingFeeCents: cart.shippingFeeCents,
      totalCents: cart.totalCents,
      priceChanged,
      blockedSkus,
      canCheckout: blockedSkus.length === 0,
    });
  }
}
