import { randomUUID } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../../shared/errors/app-error';
import { ok, Result } from '../../../../shared/result/result';
import {
  GUEST_SESSION_REPOSITORY_PORT,
  type GuestSessionRepositoryPort,
} from '../../../identity/application/ports/guest-session-repository.port';
import {
  TOKEN_SERVICE_PORT,
  type TokenServicePort,
} from '../../../identity/application/ports/token-service.port';
import {
  CATALOG_REPOSITORY_PORT,
  type CatalogRepositoryPort,
} from '../../../catalog/application/ports/catalog-repository.port';
import {
  INVENTORY_REPOSITORY_PORT,
  type InventoryRepositoryPort,
} from '../../../inventory/application/ports/inventory-repository.port';
import { Cart } from '../../domain/cart';
import { CartItem } from '../../domain/cart-item';
import {
  CART_REPOSITORY_PORT,
  type CartRepositoryPort,
} from '../ports/cart-repository.port';

export interface TransferGuestCartInput {
  userId: string;
  guestToken?: string;
}

export interface TransferredItemInfo {
  productId: string;
  productName: string;
  quantity: number;
  priceCents: number;
}

export interface OmittedItemInfo {
  productId: string;
  productName: string;
  requestedQuantity: number;
  availableUnits: number;
  reason:
    | 'PRODUCT_NOT_FOUND'
    | 'NOT_AVAILABLE'
    | 'INSUFFICIENT_STOCK'
    | 'ALREADY_AT_MAX_STOCK';
}

export interface TransferGuestCartOutput {
  transferredItems: TransferredItemInfo[];
  omittedItems: OmittedItemInfo[];
  cart: Cart;
}

@Injectable()
export class TransferGuestCartToUserUseCase {
  constructor(
    @Inject(CART_REPOSITORY_PORT)
    private readonly cartRepository: CartRepositoryPort,
    @Inject(GUEST_SESSION_REPOSITORY_PORT)
    private readonly guestSessionRepository: GuestSessionRepositoryPort,
    @Inject(TOKEN_SERVICE_PORT)
    private readonly tokenService: TokenServicePort,
    @Inject(CATALOG_REPOSITORY_PORT)
    private readonly catalogRepository: CatalogRepositoryPort,
    @Inject(INVENTORY_REPOSITORY_PORT)
    private readonly inventoryRepository: InventoryRepositoryPort,
  ) {}

  async execute(
    input: TransferGuestCartInput,
  ): Promise<Result<TransferGuestCartOutput, AppError>> {
    // 1. Obtener el carrito ACTIVE actual del usuario
    let userCart = await this.cartRepository.findActiveByUser(input.userId);
    if (!userCart) {
      userCart = new Cart({
        id: randomUUID(),
        userId: input.userId,
        guestSessionId: null,
        status: 'ACTIVE',
        items: [],
      });
    }

    // 2. Si no se provee token de invitado, retornar el carrito actual conservado
    if (!input.guestToken) {
      const saved = await this.cartRepository.save(userCart);
      return ok({
        transferredItems: [],
        omittedItems: [],
        cart: saved,
      });
    }

    // 3. Validar JWT de invitado
    const verification = await this.tokenService.verifyToken(input.guestToken);
    if (!verification.ok || verification.value.tokenType !== 'GUEST') {
      const saved = await this.cartRepository.save(userCart);
      return ok({
        transferredItems: [],
        omittedItems: [],
        cart: saved,
      });
    }

    const guestSessionId = verification.value.sub;
    const guestSession =
      await this.guestSessionRepository.findById(guestSessionId);

    // Si la sesión está vencida o cerrada, conservar carrito del usuario
    if (
      !guestSession ||
      !guestSession.isValid() ||
      guestSession.tokenVersion !== verification.value.tokenVersion
    ) {
      const saved = await this.cartRepository.save(userCart);
      return ok({
        transferredItems: [],
        omittedItems: [],
        cart: saved,
      });
    }

    const guestCart =
      await this.cartRepository.findActiveByGuest(guestSessionId);

    // Si el carrito de invitado está vacío o no existe, conservar carrito del usuario
    if (!guestCart || guestCart.isEmpty) {
      // Cerrar sesión de invitado
      guestSession.close();
      await this.guestSessionRepository.save(guestSession);

      const saved = await this.cartRepository.save(userCart);
      return ok({
        transferredItems: [],
        omittedItems: [],
        cart: saved,
      });
    }

    // 4. Carrito de invitado tiene productos: se prepara transferencia atómica
    // Pasar carrito previo del usuario a REPLACED
    if (
      userCart.status === 'ACTIVE' &&
      userCart.items.length > 0 &&
      userCart.id !== guestCart.id
    ) {
      userCart.markAsReplaced();
      await this.cartRepository.save(userCart);
    }

    // 5. Consolidar ítems del invitado con duplicados hasta el disponible
    const productIds = Array.from(
      new Set(guestCart.items.map((i) => i.productId)),
    );
    const products = await this.catalogRepository.findByIds(productIds);
    const inventories =
      await this.inventoryRepository.findByProductIds(productIds);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const inventoryMap = new Map(
      inventories.map((inv) => [inv.productId, inv]),
    );

    const transferredItems: TransferredItemInfo[] = [];
    const omittedItems: OmittedItemInfo[] = [];
    const consolidatedItems: CartItem[] = [];

    // Agrupar por producto para combinar duplicados internos
    const groupedByProduct = new Map<string, number>();
    for (const item of guestCart.items) {
      groupedByProduct.set(
        item.productId,
        (groupedByProduct.get(item.productId) ?? 0) + item.quantity,
      );
    }

    for (const [productId, totalRequestedQty] of groupedByProduct.entries()) {
      const product = productMap.get(productId);
      const inv = inventoryMap.get(productId);
      const availableUnits = inv ? inv.available : 0;

      if (!product) {
        omittedItems.push({
          productId,
          productName: 'Producto no encontrado',
          requestedQuantity: totalRequestedQty,
          availableUnits: 0,
          reason: 'PRODUCT_NOT_FOUND',
        });
        continue;
      }

      if (!product.isAvailable) {
        omittedItems.push({
          productId,
          productName: product.name,
          requestedQuantity: totalRequestedQty,
          availableUnits,
          reason: 'NOT_AVAILABLE',
        });
        continue;
      }

      if (availableUnits <= 0) {
        omittedItems.push({
          productId,
          productName: product.name,
          requestedQuantity: totalRequestedQty,
          availableUnits: 0,
          reason: 'INSUFFICIENT_STOCK',
        });
        continue;
      }

      // Sumar duplicados internos hasta el disponible
      const finalQty = Math.min(totalRequestedQty, availableUnits);

      if (finalQty < totalRequestedQty) {
        omittedItems.push({
          productId,
          productName: product.name,
          requestedQuantity: totalRequestedQty - finalQty,
          availableUnits,
          reason: 'ALREADY_AT_MAX_STOCK',
        });
      }

      consolidatedItems.push(
        new CartItem({
          id: randomUUID(),
          cartId: userCart.id,
          productId,
          quantity: finalQty,
          referencePriceCents: product.priceCents,
        }),
      );

      transferredItems.push({
        productId,
        productName: product.name,
        quantity: finalQty,
        priceCents: product.priceCents,
      });
    }

    // 6. Crear nuevo carrito ACTIVE limpio para el usuario
    const newUserCart = new Cart({
      id: userCart.id,
      userId: input.userId,
      guestSessionId: null,
      status: 'ACTIVE',
      items: consolidatedItems,
    });

    const savedUserCart = await this.cartRepository.save(newUserCart);

    // 7. Cerrar sesión de invitado
    guestSession.close();
    await this.guestSessionRepository.save(guestSession);

    return ok({
      transferredItems,
      omittedItems,
      cart: savedUserCart,
    });
  }
}
