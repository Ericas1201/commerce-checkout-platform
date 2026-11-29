import { SwaggerModule } from '@nestjs/swagger';
import { configureApp } from './app.setup';

describe('configureApp', () => {
  it('aplica prefijo, validación, filtro e interceptor', () => {
    jest.spyOn(SwaggerModule, 'createDocument').mockReturnValue({} as never);
    jest.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);
    const app = {
      setGlobalPrefix: jest.fn(),
      useGlobalPipes: jest.fn(),
      useGlobalFilters: jest.fn(),
      useGlobalInterceptors: jest.fn(),
    };

    configureApp(app as never);

    expect(app.setGlobalPrefix).toHaveBeenCalledWith('api');
    expect(app.useGlobalPipes).toHaveBeenCalled();
    expect(app.useGlobalFilters).toHaveBeenCalled();
    expect(app.useGlobalInterceptors).toHaveBeenCalled();
  });
});
