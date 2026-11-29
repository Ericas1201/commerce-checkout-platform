import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';
import { buildTypeOrmOptions } from './typeorm.config';

export function createDatabaseOptions(
  config: ConfigService,
): DataSourceOptions {
  return buildTypeOrmOptions({
    NODE_ENV: config.get<string>('NODE_ENV'),
    DATABASE_URL: config.get<string>('DATABASE_URL'),
  });
}

export function resolveDatabaseImports(): Array<typeof DatabaseModule> {
  if (process.env.TYPEORM_ENABLED === 'false') {
    return [];
  }

  return [DatabaseModule];
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: createDatabaseOptions,
    }),
  ],
})
export class DatabaseModule {}
