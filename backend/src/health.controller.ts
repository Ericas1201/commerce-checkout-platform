import { Controller, Get, Optional } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@Optional() private readonly dataSource?: DataSource) {}

  @Get()
  @ApiOperation({
    summary: 'Verificar que la API y la base están en ejecución',
  })
  async check(): Promise<{
    status: string;
    timestamp: string;
    database: string;
  }> {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: await this.readDatabaseStatus(),
    };
  }

  private async readDatabaseStatus(): Promise<string> {
    if (!this.dataSource?.isInitialized) {
      return 'disabled';
    }

    await this.dataSource.query('SELECT 1');
    return 'up';
  }
}
