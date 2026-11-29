import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentActor,
  type CurrentActorInfo,
} from '../../../identity/presentation/guards/current-actor.decorator';
import { JwtPermissionsGuard } from '../../../identity/presentation/guards/jwt-permissions.guard';
import { RequirePermissions } from '../../../identity/presentation/guards/require-permissions.decorator';
import { AddCartItemUseCase } from '../../application/use-cases/add-cart-item.use-case';
import { GetCartUseCase } from '../../application/use-cases/get-cart.use-case';
import { RemoveCartItemUseCase } from '../../application/use-cases/remove-cart-item.use-case';
import { UpdateCartItemQuantityUseCase } from '../../application/use-cases/update-cart-item-quantity.use-case';
import { AddCartItemDto, UpdateCartItemQuantityDto } from '../dtos/cart.dto';

@ApiTags('cart')
@ApiBearerAuth()
@UseGuards(JwtPermissionsGuard)
@Controller('cart')
export class CartController {
  constructor(
    private readonly getCartUseCase: GetCartUseCase,
    private readonly addCartItemUseCase: AddCartItemUseCase,
    private readonly updateCartItemQuantityUseCase: UpdateCartItemQuantityUseCase,
    private readonly removeCartItemUseCase: RemoveCartItemUseCase,
  ) {}

  @Get()
  @RequirePermissions('CART_READ')
  @ApiOperation({
    summary:
      'Obtener el carrito ACTIVE del dueño con precios vigentes, disponibilidad y subtotal (sin envío ni cargos base)',
  })
  async getCart(@CurrentActor() actor: CurrentActorInfo) {
    const result = await this.getCartUseCase.execute({
      ownerId: actor.id,
      ownerType: actor.identityType,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  @Post('items')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('CART_WRITE')
  @ApiOperation({
    summary: 'Agregar un producto por SKU o ID al carrito ACTIVE del dueño',
  })
  async addItem(
    @CurrentActor() actor: CurrentActorInfo,
    @Body() dto: AddCartItemDto,
  ) {
    const result = await this.addCartItemUseCase.execute({
      ownerId: actor.id,
      ownerType: actor.identityType,
      productId: dto.productId,
      sku: dto.sku,
      quantity: dto.quantity,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  @Patch('items/:productId')
  @RequirePermissions('CART_WRITE')
  @ApiOperation({
    summary: 'Cambiar la cantidad de una línea del carrito ACTIVE del dueño',
  })
  async updateItemQuantity(
    @CurrentActor() actor: CurrentActorInfo,
    @Param('productId') productId: string,
    @Body() dto: UpdateCartItemQuantityDto,
  ) {
    const result = await this.updateCartItemQuantityUseCase.execute({
      ownerId: actor.id,
      ownerType: actor.identityType,
      productId,
      quantity: dto.quantity,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  @Delete('items/:productId')
  @RequirePermissions('CART_WRITE')
  @ApiOperation({
    summary: 'Quitar una línea del carrito ACTIVE del dueño',
  })
  async removeItem(
    @CurrentActor() actor: CurrentActorInfo,
    @Param('productId') productId: string,
  ) {
    const result = await this.removeCartItemUseCase.execute({
      ownerId: actor.id,
      ownerType: actor.identityType,
      productId,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
}
