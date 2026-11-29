import { AppModule } from '../app.module';
import {
  conflict,
  forbidden,
  notFound,
  unauthorized,
  unprocessable,
} from './errors/app-error';
import { statusToCode } from './errors/http-error.mapper';
import {
  createDatabaseOptions,
  resolveDatabaseImports,
} from './database/database.module';
import { AppDataSource } from './database/data-source';
import { SystemClock } from './time/system-clock';

describe('arranque compartido', () => {
  it('expone el módulo, el reloj y los errores tipados', () => {
    expect(AppModule).toBeDefined();
    expect(AppDataSource.options.synchronize).toBe(false);
    expect(new SystemClock().now()).toBeInstanceOf(Date);
    expect(unauthorized().statusCode).toBe(401);
    expect(forbidden().statusCode).toBe(403);
    expect(notFound().statusCode).toBe(404);
    expect(conflict().statusCode).toBe(409);
    expect(unprocessable().statusCode).toBe(422);
    expect(statusToCode(499)).toBe('INTERNAL_ERROR');
  });

  it('omite TypeORM en pruebas y lo incluye fuera de ellas', () => {
    expect(resolveDatabaseImports()).toEqual([]);

    process.env.TYPEORM_ENABLED = 'true';
    expect(resolveDatabaseImports()).toHaveLength(1);
    process.env.TYPEORM_ENABLED = 'false';

    const options = createDatabaseOptions({
      get: (key: string) =>
        key === 'DATABASE_URL'
          ? 'postgresql://checkout:secret@localhost:5432/checkout'
          : 'test',
    } as never);

    expect(options.synchronize).toBe(false);
  });
});
