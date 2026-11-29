import { join } from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { DATABASE_ENTITIES } from './entities';

export function buildTypeOrmOptions(
  env: Record<string, string | undefined>,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: env.DATABASE_URL,
    entities: DATABASE_ENTITIES,
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    synchronize: false,
    logging: env.NODE_ENV === 'development',
  };
}
