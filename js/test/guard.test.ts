// Purpose: Tests mask and unmask beyond the shared cases: vault reuse, counts, choosing detectors,
//   and custom detectors that mask only a named `value` group.

import { describe, expect, it } from "vitest";
import { PAN, Vault, mask, unmask, verhoeffCheckDigit, verhoeffValid, type Detector } from "../src/index.js";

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

describe("a detector with a named `value` group", () => {
  // A keyword detector: only the number is masked, "policy no." stays as context.
  const POLICY: Detector = {
    type: "POLICY",
    pattern: /policy no\.? ?(?<value>P\d{6})(?!\d)/gi,
    normalize: (v) => v.toUpperCase(),
  };

  it("masks only the group and keeps the keyword", () => {
    const r = mask("Policy no. P123456 renewed", { detectors: [POLICY] });
    expect(r.text).toBe("Policy no. [POLICY_1] renewed");
    expect(unmask(r.text, r.vault)).toBe("Policy no. P123456 renewed");
  });

  it("leaves the number alone without its keyword", () => {
    expect(mask("Order P123456 shipped", { detectors: [POLICY] }).text).toBe("Order P123456 shipped");
  });

  it("gives the same value one placeholder", () => {
    expect(mask("policy no P123456, Policy no. p123456", { detectors: [POLICY] }).text).toBe(
      "policy no [POLICY_1], Policy no. [POLICY_1]",
    );
  });

  it("skips a match whose value group did not take part", () => {
    const optional: Detector = { type: "POLICY", pattern: /policy(?: no\. (?<value>P\d{6}))?/gi };
    expect(mask("policy pending", { detectors: [optional] }).text).toBe("policy pending");
  });

  it("works next to built-in detectors", () => {
    expect(mask("PAN ABCPE1234F, policy no. P123456", { detectors: [PAN, POLICY] }).text).toBe(
      "PAN [PAN_1], policy no. [POLICY_1]",
    );
  });

  it("reads Indian-script digits and restores them as written", () => {
    const r = mask("policy no. P१२३४५६", { detectors: [POLICY] });
    expect(r.text).toBe("policy no. [POLICY_1]");
    expect(unmask(r.text, r.vault)).toBe("policy no. P१२३४५६");
  });

  it("does not change the caller's regex", () => {
    mask("policy no. P123456", { detectors: [POLICY] });
    expect(POLICY.pattern.flags).toBe("gi");
  });
});
