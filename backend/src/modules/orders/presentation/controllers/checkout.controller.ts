import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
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
import { CreateCheckoutQuoteUseCase } from '../../application/use-cases/create-checkout-quote.use-case';
import { CreateOrderFromCartUseCase } from '../../application/use-cases/create-order-from-cart.use-case';
import { CreateOrderDto } from '../dtos/checkout.dto';

@ApiTags('checkout')
@ApiBearerAuth()
@UseGuards(JwtPermissionsGuard)
@Controller('checkout')
export class CheckoutController {
  constructor(
    private readonly quoteUseCase: CreateCheckoutQuoteUseCase,
    private readonly createOrderUseCase: CreateOrderFromCartUseCase,
  ) {}

  @Post('quotes')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('CHECKOUT_CREATE')
  @ApiOperation({
    summary:
      'Cotizar el carrito ACTIVE recalculando precios y disponibilidad sin crear orden ni reservar inventario',
  })
  async quote(@CurrentActor() actor: CurrentActorInfo) {
    const result = await this.quoteUseCase.execute({
      ownerId: actor.id,
      ownerType: actor.identityType,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  @Post('orders')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('CHECKOUT_CREATE')
  @ApiOperation({
    summary:
      'Crear compra multiproducto con snapshot, reserva atómica de inventario e intento de pago -1',
  })
  async createOrder(
    @CurrentActor() actor: CurrentActorInfo,
    @Body() dto: CreateOrderDto,
  ) {
    const result = await this.createOrderUseCase.execute({
      ownerId: actor.id,
      ownerType: actor.identityType,
      customerFullName: dto.customerFullName,
      customerEmail: dto.customerEmail,
      customerPhone: dto.customerPhone,
      shippingAddressLine: dto.shippingAddressLine,
      shippingCity: dto.shippingCity,
      shippingRegion: dto.shippingRegion,
      shippingNotes: dto.shippingNotes ?? null,
      confirmPrice: dto.confirmPrice ?? false,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
}
