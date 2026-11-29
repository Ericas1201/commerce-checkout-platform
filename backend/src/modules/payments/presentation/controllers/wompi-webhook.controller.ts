import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ProcessWompiWebhookUseCase } from '../../application/use-cases/process-wompi-webhook.use-case';

@ApiTags('wompi')
@Controller('payments/wompi')
export class WompiWebhookController {
  constructor(private readonly processWebhook: ProcessWompiWebhookUseCase) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Recibir notificación de Wompi Sandbox validada por checksum (sin JWT)',
  })
  async handleWebhook(
    @Req() request: Request,
    @Body() payload: Record<string, unknown>,
    @Headers('x-wompi-checksum') checksumHeader?: string,
    @Headers('x-wompi-timestamp') timestampHeader?: string,
  ) {
    const signature = (payload.signature ?? {}) as Record<string, unknown>;
    const checksum =
      checksumHeader ??
      (typeof signature.checksum === 'string' ? signature.checksum : undefined);
    const timestamp =
      timestampHeader ??
      (payload.timestamp !== undefined ? String(payload.timestamp) : undefined);

    const rawBody =
      typeof (request as Request & { rawBody?: Buffer | string }).rawBody ===
      'string'
        ? (request as Request & { rawBody: string }).rawBody
        : JSON.stringify(payload);

    const result = await this.processWebhook.execute({
      rawBody,
      checksum,
      timestamp,
      payload,
    });

    if (!result.ok) {
      throw result.error;
    }

    return result.value;
  }
}
