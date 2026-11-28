// Purpose: Tests mask and unmask beyond the shared cases: vault reuse, counts, choosing detectors.

import { expect, it } from "vitest";
import { PAN, Vault, mask, verhoeffCheckDigit, verhoeffValid } from "../src/index.js";

it("keeps placeholders stable across a conversation with one vault", () => {
  const vault = new Vault();
  const first = mask("PAN ABCPE1234F", { vault });
  const second = mask("Aadhaar 234567890124, PAN ABCPE1234F", { vault });

  expect(first.text).toBe("PAN [PAN_1]");
  expect(second.text).toBe("Aadhaar [AADHAAR_1], PAN [PAN_1]");
  expect(vault.size).toBe(2);
});

it("counts matches by type", () => {
  expect(mask("ABCPE1234F, XYZCA9876K, 234567890124").counts).toEqual({ PAN: 2, AADHAAR: 1 });
});

it("lets you choose detectors", () => {
  expect(mask("ABCPE1234F 234567890124", { detectors: [PAN] }).text).toBe("[PAN_1] 234567890124");
});

it("can be called repeatedly (no shared regex state)", () => {
  expect(mask("ABCPE1234F").text).toBe("[PAN_1]");
  expect(mask("ABCPE1234F").text).toBe("[PAN_1]");
});

it("verhoeff matches the known example", () => {
  expect(verhoeffCheckDigit("236")).toBe(3);
  expect(verhoeffValid("2363")).toBe(true);
  expect(verhoeffValid("2364")).toBe(false);
});
