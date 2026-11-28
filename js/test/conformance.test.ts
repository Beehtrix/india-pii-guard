// Purpose: Runs every shared case in fixtures/cases.json against the TypeScript package.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { mask, unmask } from "../src/index.js";

// Runs the shared cases in fixtures/cases.json. The Ruby package runs the same file.
interface Case {
  name: string;
  input: string;
  masked: string;
  unmasked?: string;
  options?: { only?: string[]; except?: string[] };
  replies?: { reply: string; expected: string }[];
}

const file = fileURLToPath(new URL("../../fixtures/cases.json", import.meta.url));
const { cases } = JSON.parse(readFileSync(file, "utf8")) as { cases: Case[] };

describe("conformance", () => {
  for (const c of cases) {
    it(c.name, () => {
      const result = mask(c.input, c.options ?? {});
      expect(result.text).toBe(c.masked);
      expect(unmask(result.text, result.vault)).toBe(c.unmasked ?? c.input);
      for (const r of c.replies ?? []) {
        expect(unmask(r.reply, result.vault)).toBe(r.expected);
      }
    });
  }
});
