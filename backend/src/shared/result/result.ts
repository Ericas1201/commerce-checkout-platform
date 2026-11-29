export class Ok<T> {
  readonly ok = true as const;

  constructor(readonly value: T) {}
}

export class Err<E> {
  readonly ok = false as const;

  constructor(readonly error: E) {}
}

export type Result<T, E> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> {
  return new Ok(value);
}

export function err<E>(error: E): Err<E> {
  return new Err(error);
}

export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result.ok;
}

export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return !result.ok;
}

export function map<T, U, E>(
  result: Result<T, E>,
  mapper: (value: T) => U,
): Result<U, E> {
  if (isErr(result)) {
    return result;
  }

  return ok(mapper(result.value));
}

export function andThen<T, U, E>(
  result: Result<T, E>,
  mapper: (value: T) => Result<U, E>,
): Result<U, E> {
  if (isErr(result)) {
    return result;
  }

  return mapper(result.value);
}
