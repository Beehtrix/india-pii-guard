// Purpose: GSTIN check character (15th character): calculation and validation.

// The GSTIN check character (15th character): a Luhn-style checksum in base 36.
const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FORMAT = /^[0-9A-Z]{15}$/;
const FIRST14 = /^[0-9A-Z]{14}$/;

export function gstinValid(gstin: string): boolean {
  if (typeof gstin !== "string" || !FORMAT.test(gstin)) return false;
  return gstinCheckChar(gstin.slice(0, 14)) === gstin[14];
}

export function gstinCheckChar(first14: string): string {
  if (typeof first14 !== "string" || !FIRST14.test(first14)) {
    throw new TypeError(`expected 14 characters 0-9 or A-Z, got ${JSON.stringify(first14)}`);
  }
  let sum = 0;
  [...first14].forEach((ch, i) => {
    const product = CHARS.indexOf(ch) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  });
  return CHARS[(36 - (sum % 36)) % 36];
}
