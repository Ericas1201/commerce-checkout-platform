import { randomUUID } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  notFound,
  unprocessable,
  AppError,
} from '../../../../shared/errors/app-error';
import { err, Result } from '../../../../shared/result/result';
import {
  CATALOG_REPOSITORY_PORT,
  type CatalogRepositoryPort,
} from '../../../catalog/application/ports/catalog-repository.port';
import {
  INVENTORY_REPOSITORY_PORT,
  type InventoryRepositoryPort,
} from '../../../inventory/application/ports/inventory-repository.port';
import { Cart, CartOwnerType } from '../../domain/cart';
import {
  CART_REPOSITORY_PORT,
  type CartRepositoryPort,
} from '../ports/cart-repository.port';
import { CartSummaryOutput, GetCartUseCase } from './get-cart.use-case';

export interface AddCartItemInput {
  ownerId: string;
  ownerType: CartOwnerType;
  productId?: string;
  sku?: string;
  quantity: number;
}

@Injectable()
export class AddCartItemUseCase {
  constructor(
    @Inject(CART_REPOSITORY_PORT)
    private readonly cartRepository: CartRepositoryPort,
    @Inject(CATALOG_REPOSITORY_PORT)
    private readonly catalogRepository: CatalogRepositoryPort,
    @Inject(INVENTORY_REPOSITORY_PORT)
    private readonly inventoryRepository: InventoryRepositoryPort,
    private readonly getCartUseCase: GetCartUseCase,
  ) {}

  async execute(
    input: AddCartItemInput,
  ): Promise<Result<CartSummaryOutput, AppError>> {
    if (!Number.isInteger(input.quantity) || input.quantity < 1) {
      return err(
        unprocessable(
          'INVALID_QUANTITY',
          'La cantidad debe ser un entero mayor o igual a 1.',
        ),
      );
    }

    // Buscar producto por ID o por SKU
    const product = input.productId
      ? await this.catalogRepository.findById(input.productId)
      : input.sku
        ? await this.catalogRepository.findBySku(input.sku)
        : null;

    if (!product) {
      return err(notFound('PRODUCT_NOT_FOUND', 'El producto no existe.'));
    }

    if (!product.isAvailable) {
      return err(
        unprocessable(
          'PRODUCT_NOT_AVAILABLE',
          'El producto no está disponible.',
        ),
      );
    }

    const inventory = await this.inventoryRepository.findByProductId(
      product.id,
    );
    const availableUnits = inventory ? inventory.available : 0;

    // Validar que la suma total (existente + a agregar) no exceda el disponible
    const cart = await this.cartRepository.findActiveByOwner(
      input.ownerId,
      input.ownerType,
    );
    const currentQty = cart?.findItem(product.id)?.quantity ?? 0;
    const totalRequested = currentQty + input.quantity;

    if (totalRequested > availableUnits) {
      return err(
        unprocessable(
          'INSUFFICIENT_STOCK',
          `No hay suficiente stock disponible. Disponibles: ${availableUnits}, solicitados en total: ${totalRequested}.`,
          { availableUnits, requested: totalRequested },
        ),
      );
    }

    let targetCart = cart;
    if (!targetCart) {
      targetCart = new Cart({
        id: randomUUID(),
        userId: input.ownerType === 'USER' ? input.ownerId : null,
        guestSessionId: input.ownerType === 'GUEST' ? input.ownerId : null,
        status: 'ACTIVE',
        items: [],
      });
    }

    targetCart.addOrIncrementItem(
      product.id,
      input.quantity,
      product.priceCents,
      () => randomUUID(),
    );

    await this.cartRepository.save(targetCart);

    const summaryResult = await this.getCartUseCase.execute({
      ownerId: input.ownerId,
      ownerType: input.ownerType,
    });

    return summaryResult;
  }
}
