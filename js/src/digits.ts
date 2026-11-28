// Purpose: Reads the digits of nine Indian scripts as 0-9, so detectors find numbers written in
//   them.

// Decimal digits of Indian scripts, read as 0-9 so detectors find numbers written in them.
// Every script below has its digits 0-9 in one contiguous block starting at the code point listed.
const ZEROS = [
  0x0966, // Devanagari
  0x09e6, // Bengali
  0x0a66, // Gurmukhi
  0x0ae6, // Gujarati
  0x0b66, // Odia
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
];

const INDIAN_DIGIT = new RegExp(
  `[${ZEROS.map((z) => `\\u${z.toString(16).padStart(4, "0")}-\\u${(z + 9).toString(16).padStart(4, "0")}`).join("")}]`,
  "g",
);

/**
 * One UTF-16 unit in, one out (all these digits are in the Basic Multilingual Plane),
 * so match positions in the result are valid positions in the original text.
 */
export function toAsciiDigits(text: string): string {
  return text.replace(INDIAN_DIGIT, (ch) => {
    const code = ch.charCodeAt(0);
    const zero = ZEROS.find((z) => code >= z && code <= z + 9)!;
    return String(code - zero);
  });
}
