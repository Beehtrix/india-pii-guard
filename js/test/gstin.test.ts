// Purpose: Tests the GSTIN check character.

import { expect, it } from "vitest";
import { gstinCheckChar, gstinValid } from "../src/index.js";

it("computes the check character for synthetic numbers", () => {
  expect(gstinCheckChar("27ABCPE1234F1Z")).toBe("B");
  expect(gstinCheckChar("29ABCPE1234F2Z")).toBe("6");
});

it("validates", () => {
  expect(gstinValid("27ABCPE1234F1ZB")).toBe(true);
  expect(gstinValid("27ABCPE1234F1Z5")).toBe(false);
  expect(gstinValid("27abcpe1234f1zb")).toBe(false);
  expect(gstinValid("27ABCPE1234F1Z")).toBe(false);
  expect(gstinValid("")).toBe(false);
});

it("check character throws on bad input", () => {
  expect(() => gstinCheckChar("27ABCPE1234F1")).toThrow(TypeError);
  expect(() => gstinCheckChar("27ABCPE1234F1-")).toThrow(TypeError);
});
