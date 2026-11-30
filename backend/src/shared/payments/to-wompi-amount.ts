export function toWompiAmount(amountInPesos: number): number {
  if (!Number.isFinite(amountInPesos) || amountInPesos < 0) {
    throw new Error('El monto en pesos debe ser un número mayor o igual a cero');
  }

  return Math.round(amountInPesos * 100);
}
