import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentActor,
  type CurrentActorInfo,
} from '../../../identity/presentation/guards/current-actor.decorator';
import { JwtPermissionsGuard } from '../../../identity/presentation/guards/jwt-permissions.guard';
import { RequirePermissions } from '../../../identity/presentation/guards/require-permissions.decorator';
import { ClosePaymentAttemptUseCase } from '../../application/use-cases/close-payment-attempt.use-case';
import { CreateCardPaymentUseCase } from '../../application/use-cases/create-card-payment.use-case';
import { RetryPaymentAttemptUseCase } from '../../application/use-cases/retry-payment-attempt.use-case';
import { VerifyPaymentStatusUseCase } from '../../application/use-cases/verify-payment-status.use-case';
import { CreateCardPaymentDto } from '../dtos/create-card-payment.dto';
import {
  PAYMENT_GATEWAY_PORT,
  type PaymentGatewayPort,
} from '../../application/ports/payment-gateway.port';


@ApiTags('payments')
@ApiBearerAuth()
@UseGuards(JwtPermissionsGuard)
@Controller()
export class PaymentsController {
  constructor(
    private readonly retryUseCase: RetryPaymentAttemptUseCase,
    private readonly closeUseCase: ClosePaymentAttemptUseCase,
    private readonly verifyUseCase: VerifyPaymentStatusUseCase,
    private readonly createCardPaymentUseCase: CreateCardPaymentUseCase,
    @Inject(PAYMENT_GATEWAY_PORT)
    private readonly gateway: PaymentGatewayPort,
  ) {}

  private parseAttemptNumber(value: string): 1 | 2 | 3 {
    const parsed = Number(value);
    if (![1, 2, 3].includes(parsed)) {
      throw new BadRequestException('El número de intento debe ser 1, 2 o 3.');
    }
    return parsed as 1 | 2 | 3;
  }

  @Get('payments/client-config')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('CHECKOUT_CREATE')
  @ApiOperation({ summary: 'Obtener configuración pública de pago (tokenización y aceptación)' })
  async getClientConfig() {
    return this.gateway.getClientPaymentConfig();
  }

  @Post('payments/transactions')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('CHECKOUT_CREATE')
  @ApiOperation({ summary: 'Crear transacción de pago con tarjeta cifrada (JWE)' })
  async createCardPayment(
    @CurrentActor() actor: CurrentActorInfo,
    @Body() dto: CreateCardPaymentDto,
  ) {
    const result = await this.createCardPaymentUseCase.execute({
      orderId: dto.orderId,
      ownerId: actor.id,
      ownerType: actor.identityType,
      encryptedCardPayload: dto.encryptedCardPayload,
      acceptanceToken: dto.acceptanceToken,
      acceptPersonalAuth: dto.acceptPersonalAuth,
      installments: dto.installments,
    });
    if (!result.ok) throw result.error;
    return result.value;
  }

  @Post('orders/:orderId/attempts')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('PAYMENT_RETRY')
  @ApiParam({ name: 'orderId', description: 'ID de la compra' })
  @ApiOperation({
    summary: 'Crear el siguiente intento de pago (2 o 3) tras revalidar stock',
  })
  async retryAttempt(
    @CurrentActor() actor: CurrentActorInfo,
    @Param('orderId') orderId: string,
  ) {
    const result = await this.retryUseCase.execute({
      orderId,
      ownerId: actor.id,
      ownerType: actor.identityType,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  @Post('orders/:orderId/attempts/:attemptNumber/close')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('PAYMENT_CLOSE')
  @ApiParam({ name: 'attemptNumber', description: 'Número de intento (1-3)' })
  @ApiOperation({
    summary:
      'Cerrar el widget sin pagar y habilitar el siguiente intento de inmediato',
  })
  async closeAttempt(
    @CurrentActor() actor: CurrentActorInfo,
    @Param('orderId') orderId: string,
    @Param('attemptNumber') attemptNumber: string,
  ) {
    const result = await this.closeUseCase.execute({
      orderId,
      attemptNumber: this.parseAttemptNumber(attemptNumber),
      ownerId: actor.id,
      ownerType: actor.identityType,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  @Post('orders/:orderId/attempts/:attemptNumber/verify')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('ORDER_VERIFY_PAYMENT')
  @ApiParam({ name: 'attemptNumber', description: 'Número de intento (1-3)' })
  @ApiOperation({
    summary: 'Verificar manualmente el pago contra PaymentProvider Sandbox',
  })
  async verifyAttempt(
    @CurrentActor() actor: CurrentActorInfo,
    @Param('orderId') orderId: string,
    @Param('attemptNumber') attemptNumber: string,
  ) {
    const result = await this.verifyUseCase.execute({
      orderId,
      attemptNumber: this.parseAttemptNumber(attemptNumber),
      ownerId: actor.id,
      ownerType: actor.identityType,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
}
