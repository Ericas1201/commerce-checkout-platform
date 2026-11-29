export const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,31}$/;

export class Sku {
  readonly value: string;

  constructor(raw: string) {
    if (!raw || typeof raw !== 'string') {
      throw new Error('El SKU del producto es obligatorio.');
    }

    const normalized = raw.trim().toUpperCase();

    if (!SKU_PATTERN.test(normalized)) {
      throw new Error(
        `El SKU "${raw}" es inválido. Debe cumplir el patrón ^[A-Z0-9][A-Z0-9-]{2,31}$.`,
      );
    }

    this.value = normalized;
  }

  equals(other: Sku): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
