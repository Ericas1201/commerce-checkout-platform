import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from '../catalog/catalog.module';
import { InventoryModule } from '../inventory/inventory.module';
import { IdentityModule } from '../identity/identity.module';
import { CART_REPOSITORY_PORT } from './application/ports/cart-repository.port';
import { GetCartUseCase } from './application/use-cases/get-cart.use-case';
import { MarkCartAsCheckoutUseCase } from './application/use-cases/mark-cart-as-checkout.use-case';
import { AddCartItemUseCase } from './application/use-cases/add-cart-item.use-case';
import { UpdateCartItemQuantityUseCase } from './application/use-cases/update-cart-item-quantity.use-case';
import { RemoveCartItemUseCase } from './application/use-cases/remove-cart-item.use-case';
import { TransferGuestCartToUserUseCase } from './application/use-cases/transfer-guest-cart.use-case';
import { CartController } from './presentation/controllers/cart.controller';
import { TypeOrmCartRepository } from './infrastructure/adapters/typeorm-cart.repository';
import { CartItemEntity } from './infrastructure/persistence/cart-item.entity';
import { CartEntity } from './infrastructure/persistence/cart.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([CartEntity, CartItemEntity]),
    CatalogModule,
    InventoryModule,
    forwardRef(() => IdentityModule),
  ],
  controllers: [CartController],
  providers: [
    {
      provide: CART_REPOSITORY_PORT,
      useClass: TypeOrmCartRepository,
    },
    TypeOrmCartRepository,
    GetCartUseCase,
    MarkCartAsCheckoutUseCase,
    AddCartItemUseCase,
    UpdateCartItemQuantityUseCase,
    RemoveCartItemUseCase,
    TransferGuestCartToUserUseCase,
  ],
  exports: [
    CART_REPOSITORY_PORT,
    TypeOrmCartRepository,
    GetCartUseCase,
    MarkCartAsCheckoutUseCase,
    AddCartItemUseCase,
    UpdateCartItemQuantityUseCase,
    RemoveCartItemUseCase,
    TransferGuestCartToUserUseCase,
  ],
})
export class CartModule {}
