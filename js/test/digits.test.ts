// Purpose: Tests the Indian-script digit conversion.

import { expect, it } from "vitest";
import { toAsciiDigits } from "../src/index.js";

const ZEROS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];

it("maps every script's 0-9", () => {
  for (const zero of ZEROS) {
    const native = Array.from({ length: 10 }, (_, n) => String.fromCharCode(zero + n)).join("");
    expect(toAsciiDigits(native)).toBe("0123456789");
  }
});

it("keeps length and other text", () => {
  const text = "आधार २३४५, PAN ABC";
  const out = toAsciiDigits(text);
  expect(out).toBe("आधार 2345, PAN ABC");
  expect(out.length).toBe(text.length);
});
