// Purpose: Tests choosing detectors by name: only, except, createGuard, and the errors for
//   mistakes.

import { expect, it } from "vitest";
import { DETECTOR_NAMES, PAN, chooseDetectors, createGuard, mask } from "../src/index.js";

it("lists the detector names", () => {
  expect(DETECTOR_NAMES).toEqual(["aadhaar", "gstin", "pan", "passport", "phone", "email", "ifsc"]);
});

it("accepts names in any case", () => {
  expect(chooseDetectors({ only: ["PAN"] })).toEqual([PAN]);
});

it("throws on an unknown name, listing the valid ones", () => {
  expect(() => mask("x", { only: ["pann"] })).toThrow(/"pann".*aadhaar, gstin, pan, passport, phone, email, ifsc/);
});

it("throws on invalid choices", () => {
  expect(() => mask("x", { only: ["pan"], except: ["gstin"] })).toThrow(TypeError);
  expect(() => mask("x", { only: [] })).toThrow(TypeError);
  expect(() => mask("x", { except: [...DETECTOR_NAMES] })).toThrow(TypeError);
  expect(() => mask("x", { detectors: [PAN], only: ["pan"] })).toThrow(TypeError);
});

it("createGuard checks once and reuses the choice", () => {
  const guard = createGuard({ only: ["aadhaar"] });
  expect(guard.mask("PAN ABCPE1234F 234567890124").text).toBe("PAN ABCPE1234F [AADHAAR_1]");
  expect(() => createGuard({ except: ["gstn"] })).toThrow(TypeError);
});
