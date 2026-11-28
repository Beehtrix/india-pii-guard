// Purpose: Tests the Verhoeff checksum, including rejection of non-digit input.

import { expect, it } from "vitest";
import { verhoeffCheckDigit, verhoeffValid } from "../src/index.js";

it("accepts a valid number", () => {
  expect(verhoeffValid("234567890124")).toBe(true);
});

it("rejects non-digit input instead of crashing", () => {
  expect(verhoeffValid("23456789x124")).toBe(false);
  expect(verhoeffValid("2345 6789 0124")).toBe(false);
  expect(verhoeffValid("")).toBe(false);
  expect(verhoeffValid("２３６３")).toBe(false);
});

it("check digit throws on non-digit input", () => {
  expect(() => verhoeffCheckDigit("23a")).toThrow(TypeError);
  expect(() => verhoeffCheckDigit("")).toThrow(TypeError);
});
