import { CompactEncrypt, importSPKI } from "jose";

export interface CardEncryptionInput {
  number: string;
  cvc: string;
  expMonth: string;
  expYear: string;
  cardHolder: string;
}

export async function encryptCardToJwe(
  tokenizationPublicKeyPem: string,
  card: CardEncryptionInput,
): Promise<string> {
  const key = await importSPKI(tokenizationPublicKeyPem, "RSA-OAEP-256");
  const payload = JSON.stringify({
    number: card.number.replace(/\s+/g, ""),
    cvc: card.cvc,
    exp_month: card.expMonth,
    exp_year: card.expYear,
    card_holder: card.cardHolder.trim(),
  });

  return new CompactEncrypt(new TextEncoder().encode(payload))
    .setProtectedHeader({ alg: "RSA-OAEP-256", enc: "A256GCM" })
    .encrypt(key);
}
