import { Inject, Injectable } from '@nestjs/common';
import {
  notFound,
  unprocessable,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, Result } from '../../../../shared/result/result';
import {
  INVENTORY_REPOSITORY_PORT,
  type InventoryRepositoryPort,
} from '../../../inventory/application/ports/inventory-repository.port';
import { CartOwnerType } from '../../domain/cart';
import {
  CART_REPOSITORY_PORT,
  type CartRepositoryPort,
} from '../ports/cart-repository.port';
import { CartSummaryOutput, GetCartUseCase } from './get-cart.use-case';

export interface UpdateCartItemQuantityInput {
  ownerId: string;
  ownerType: CartOwnerType;
  productId: string;
  quantity: number;
}

@Injectable()
export class UpdateCartItemQuantityUseCase {
  constructor(
    @Inject(CART_REPOSITORY_PORT)
    private readonly cartRepository: CartRepositoryPort,
    @Inject(INVENTORY_REPOSITORY_PORT)
    private readonly inventoryRepository: InventoryRepositoryPort,
    private readonly getCartUseCase: GetCartUseCase,
  ) {}

  async execute(
    input: UpdateCartItemQuantityInput,
  ): Promise<Result<CartSummaryOutput, AppError>> {
    if (!Number.isInteger(input.quantity) || input.quantity < 1) {
      return err(
        unprocessable(
          'INVALID_QUANTITY',
          'La cantidad debe ser un entero mayor o igual a 1.',
        ),
      );
    }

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

    const inventory = await this.inventoryRepository.findByProductId(
      input.productId,
    );
    const availableUnits = inventory ? inventory.available : 0;

    if (input.quantity > availableUnits) {
      return err(
        unprocessable(
          'INSUFFICIENT_STOCK',
          `No hay suficiente stock disponible. Disponibles: ${availableUnits}, solicitados: ${input.quantity}.`,
          { availableUnits, requested: input.quantity },
        ),
      );
    }

    cart.updateItemQuantity(input.productId, input.quantity);
    await this.cartRepository.save(cart);

    return this.getCartUseCase.execute({
      ownerId: input.ownerId,
      ownerType: input.ownerType,
    });
  }
}
