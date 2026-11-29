import { ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { AppError } from './app-error';
import { GlobalExceptionFilter } from './global-exception.filter';

describe('GlobalExceptionFilter', () => {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  beforeEach(() => {
    json.mockReset();
    status.mockClear();
  });

  it('mapea errores de negocio sin stack ni secretos', () => {
    const filter = new GlobalExceptionFilter();
    const error = new AppError(
      'PRICE_CONFIRMATION_REQUIRED',
      'Confirma el precio',
      409,
      {
        subtotalCents: 1200,
      },
    );

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      code: 'PRICE_CONFIRMATION_REQUIRED',
      message: 'Confirma el precio',
      details: { subtotalCents: 1200 },
    });
    expect(JSON.stringify(json.mock.calls)).not.toContain('stack');
  });

  it('oculta stack, tokens y secretos en fallos técnicos', () => {
    const filter = new GlobalExceptionFilter();
    const failure = new Error('JWT_SECRET=super-secret token=abc.def.ghi');
    failure.stack =
      'Error: bearer eyJhbGciOiJIUzI1NiJ9.payload.sig\n at secret=leak';

    filter.catch(failure, host);

    const body = JSON.stringify(json.mock.calls[0]);
    expect(status).toHaveBeenCalledWith(500);
    expect(body).toContain('INTERNAL_ERROR');
    expect(body).not.toContain('super-secret');
    expect(body).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(body).not.toContain('stack');
    expect(body).not.toContain('$argon2id$');
  });

  it('normaliza mensajes de texto y códigos desconocidos', () => {
    const filter = new GlobalExceptionFilter();

    filter.catch(new HttpException('token=abc', HttpStatus.BAD_REQUEST), host);
    expect(json).toHaveBeenCalledWith({
      code: 'BAD_REQUEST',
      message: 'token=[redacted]',
      details: {},
    });

    json.mockReset();
    filter.catch(new HttpException({ message: 'password=secret' }, 418), host);
    expect(json).toHaveBeenCalledWith({
      code: 'INTERNAL_ERROR',
      message: 'password=[redacted]',
      details: {},
    });

    json.mockReset();
    filter.catch(
      new HttpException({ error: 'plain' }, HttpStatus.NOT_FOUND),
      host,
    );
    expect(json).toHaveBeenCalledWith({
      code: 'NOT_FOUND',
      message: 'NOT_FOUND',
      details: {},
    });
  });

  it('normaliza HttpException 422 sin filtrar el stack', () => {
    const filter = new GlobalExceptionFilter();
    const exception = new HttpException(
      {
        message: [
          'email must be an email',
          'Authorization: Bearer secret-token',
        ],
        stack: 'secret stack',
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(422);
    expect(json).toHaveBeenCalledWith({
      code: 'UNPROCESSABLE',
      message: 'Solicitud inválida',
      details: {
        fields: ['email must be an email', 'Authorization=[redacted]'],
      },
    });
  });
});
