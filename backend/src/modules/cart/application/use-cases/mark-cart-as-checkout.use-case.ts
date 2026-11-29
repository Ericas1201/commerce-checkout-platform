import { Inject, Injectable } from '@nestjs/common';
import { notFound, AppError } from '../../../../shared/errors/app-error';
import { err, ok, Result } from '../../../../shared/result/result';
import { Cart, CartOwnerType } from '../../domain/cart';
import {
  CART_REPOSITORY_PORT,
  type CartRepositoryPort,
} from '../ports/cart-repository.port';

export interface MarkCartAsCheckoutInput {
  ownerId?: string;
  ownerType?: CartOwnerType;
  cartId?: string;
}

@Injectable()
export class MarkCartAsCheckoutUseCase {
  constructor(
    @Inject(CART_REPOSITORY_PORT)
    private readonly cartRepository: CartRepositoryPort,
  ) {}

  async execute(
    input: MarkCartAsCheckoutInput,
  ): Promise<
    Result<{ success: boolean; cart: Cart; newActiveCart?: Cart }, AppError>
  > {
    let cart: Cart | null = null;

    if (input.cartId) {
      cart = await this.cartRepository.findById(input.cartId);
    } else if (input.ownerId && input.ownerType) {
      cart = await this.cartRepository.findActiveByOwner(
        input.ownerId,
        input.ownerType,
      );
    }

    if (!cart) {
      return err(
        notFound('CART_NOT_FOUND', 'No se encontró un carrito activo.'),
      );
    }

    cart.markAsCheckout();
    const updated = await this.cartRepository.save(cart);

    return ok({
      success: true,
      cart: updated,
    });
  }
}
