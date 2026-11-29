export function generateOrderCode(now: Date, sequence: number): string {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const seq = String(sequence).padStart(4, '0');

  return `ORD-${yyyy}${mm}${dd}-${seq}-1`;
}
