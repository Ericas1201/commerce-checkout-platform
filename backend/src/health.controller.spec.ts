import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reporta la base deshabilitada cuando no hay conexión', async () => {
    const result = await new HealthController().check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('disabled');
  });

  it('consulta la base cuando el DataSource está inicializado', async () => {
    const dataSource = {
      isInitialized: true,
      query: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    };
    const result = await new HealthController(dataSource as never).check();

    expect(dataSource.query).toHaveBeenCalledWith('SELECT 1');
    expect(result.database).toBe('up');
  });
});
