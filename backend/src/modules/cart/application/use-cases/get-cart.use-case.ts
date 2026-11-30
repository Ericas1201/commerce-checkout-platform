import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { AppError } from '../../../../shared/errors/app-error';
import { ok, Result } from '../../../../shared/result/result';
import { toWompiAmount } from '../../../../shared/payments/to-wompi-amount';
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

export interface CartItemDetailOutput {
  productId: string;
  sku: string;
  name: string;
  productDescription: string;
  productMainImageUrl: string | null;
  quantity: number;
  currentUnitPriceCents: number;
  referencePriceCents: number;
  priceChanged: boolean;
  availableUnits: number;
  isAvailable: boolean;
  subtotalCents: number;
}

export interface CartSummaryOutput {
  id: string;
  status: 'ACTIVE' | 'CHECKOUT' | 'REPLACED';
  ownerType: CartOwnerType;
  ownerId: string;
  items: CartItemDetailOutput[];
  totalItems: number;
  subtotalCents: number;
  baseFeeCents: number;
  shippingFeeCents: number;
  totalCents: number;
  hasShippingCost: boolean;
  hasBaseCharges: boolean;
}

export interface GetCartInput {
  ownerId: string;
  ownerType: CartOwnerType;
}

@Injectable()
export class GetCartUseCase {
  constructor(
    @Inject(CART_REPOSITORY_PORT)
    private readonly cartRepository: CartRepositoryPort,
    @Inject(CATALOG_REPOSITORY_PORT)
    private readonly catalogRepository: CatalogRepositoryPort,
    @Inject(INVENTORY_REPOSITORY_PORT)
    private readonly inventoryRepository: InventoryRepositoryPort,
    private readonly configService: ConfigService,
  ) {}

  async execute(
    input: GetCartInput,
  ): Promise<Result<CartSummaryOutput, AppError>> {
    let cart = await this.cartRepository.findActiveByOwner(
      input.ownerId,
      input.ownerType,
    );

    // Recuperación o creación de carrito ACTIVE si no existe
    if (!cart) {
      const newCart = new Cart({
        id: randomUUID(),
        userId: input.ownerType === 'USER' ? input.ownerId : null,
        guestSessionId: input.ownerType === 'GUEST' ? input.ownerId : null,
        status: 'ACTIVE',
        items: [],
      });
      cart = await this.cartRepository.save(newCart);
    }

    // Actualizar precios vigentes, calcular disponibilidad y subtotal
    const productIds = cart.items.map((i) => i.productId);
    const products =
      productIds.length > 0
        ? await this.catalogRepository.findByIds(productIds)
        : [];
    const inventories =
      productIds.length > 0
        ? await this.inventoryRepository.findByProductIds(productIds)
        : [];

    const productMap = new Map(products.map((p) => [p.id, p]));
    const inventoryMap = new Map(
      inventories.map((inv) => [inv.productId, inv]),
    );

    let totalItems = 0;
    let subtotalCents = 0;

    const itemsDetail: CartItemDetailOutput[] = cart.items.map((item) => {
      const product = productMap.get(item.productId);
      const inv = inventoryMap.get(item.productId);
      const currentUnitPriceCents =
        product?.priceCents ?? item.referencePriceCents;
      const availableUnits = inv ? inv.available : 0;
      const isAvailable = Boolean(
        product?.isAvailable && availableUnits >= item.quantity,
      );
      const priceChanged = currentUnitPriceCents !== item.referencePriceCents;
      const itemSubtotal = currentUnitPriceCents * item.quantity;

      totalItems += item.quantity;
      subtotalCents += itemSubtotal;

      return {
        productId: item.productId,
        sku: product?.sku.value ?? 'UNKNOWN',
        name: product?.name ?? 'Producto',
        productDescription: product?.description ?? 'Producto',
        productMainImageUrl: product?.mainImageUrl ?? null,
        quantity: item.quantity,
        currentUnitPriceCents,
        referencePriceCents: item.referencePriceCents,
        priceChanged,
        availableUnits,
        isAvailable,
        subtotalCents: itemSubtotal,
      };
    });

    const baseFeeCents = toWompiAmount(
      Number(this.configService.get('PAYMENT_BASE_FEE_COP', 0)),
    );
    const shippingFeeCents = toWompiAmount(
      Number(this.configService.get('PAYMENT_SHIPPING_FEE_COP', 0)),
    );
    const totalCents = subtotalCents + baseFeeCents + shippingFeeCents;

    return ok({
      id: cart.id,
      status: cart.status,
      ownerType: cart.ownerType,
      ownerId: cart.ownerId,
      items: itemsDetail,
      totalItems,
      subtotalCents,
      baseFeeCents,
      shippingFeeCents,
      totalCents,
      hasShippingCost: shippingFeeCents > 0,
      hasBaseCharges: baseFeeCents > 0,
    });
  }
}
