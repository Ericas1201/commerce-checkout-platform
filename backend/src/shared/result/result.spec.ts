import { andThen, err, isErr, isOk, map, ok } from './result';

describe('Result', () => {
  it('encadena transformaciones exitosas', () => {
    const result = andThen(
      map(ok(2), (value) => value + 3),
      (value) => ok(value * 2),
    );

    expect(isOk(result)).toBe(true);
    if (isOk(result)) {
      expect(result.value).toBe(10);
    }
  });

  it('corta la cadena cuando aparece un error', () => {
    const next = jest.fn(() => ok('no-debe-ejecutarse'));
    const result = andThen(err('fallo'), next);

    expect(next).not.toHaveBeenCalled();
    expect(isErr(result)).toBe(true);
    if (isErr(result)) {
      expect(result.error).toBe('fallo');
    }
  });

  it('no transforma el valor de un error', () => {
    const result = map(err('fallo'), (value: number) => value + 1);

    expect(isErr(result)).toBe(true);
    if (isErr(result)) {
      expect(result.error).toBe('fallo');
    }
  });
});
