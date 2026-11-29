import { Inject, Injectable } from '@nestjs/common';
import { notFound, AppError } from '../../../../shared/errors/app-error';
import { err, Result } from '../../../../shared/result/result';
import { CartOwnerType } from '../../domain/cart';
import {
  CART_REPOSITORY_PORT,
  type CartRepositoryPort,
} from '../ports/cart-repository.port';
import { CartSummaryOutput, GetCartUseCase } from './get-cart.use-case';

export interface RemoveCartItemInput {
  ownerId: string;
  ownerType: CartOwnerType;
  productId: string;
}

@Injectable()
export class RemoveCartItemUseCase {
  constructor(
    @Inject(CART_REPOSITORY_PORT)
    private readonly cartRepository: CartRepositoryPort,
    private readonly getCartUseCase: GetCartUseCase,
  ) {}

  async execute(
    input: RemoveCartItemInput,
  ): Promise<Result<CartSummaryOutput, AppError>> {
    const cart = await this.cartRepository.findActiveByOwner(
      input.ownerId,
      input.ownerType,
    );

    if (!cart) {
      return err(
        notFound('CART_NOT_FOUND', 'No se encontró un carrito activo.'),
      );
    }

    const item = cart.findItem(input.productId);
    if (!item) {
      return err(
        notFound(
          'CART_ITEM_NOT_FOUND',
          'El producto no se encuentra en el carrito.',
        ),
      );
    }

    cart.removeItem(input.productId);
    await this.cartRepository.save(cart);

    return this.getCartUseCase.execute({
      ownerId: input.ownerId,
      ownerType: input.ownerType,
    });
  }
}
