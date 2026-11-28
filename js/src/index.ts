// Purpose: Public entry point of the npm package: mask, unmask and everything users can import.

import { chooseDetectors, scan, type Detector, type DetectorChoice, type Match } from "./detectors.js";
import { toAsciiDigits } from "./digits.js";
import { Vault } from "./vault.js";

export {
  PAN,
  AADHAAR,
  GSTIN,
  PHONE,
  EMAIL,
  IFSC,
  ALL,
  DETECTOR_NAMES,
  chooseDetectors,
  type Detector,
  type DetectorChoice,
  type Match,
} from "./detectors.js";
export { gstinValid, gstinCheckChar } from "./gstin.js";
export { Vault } from "./vault.js";
export { verhoeffValid, verhoeffCheckDigit } from "./verhoeff.js";
export { toAsciiDigits } from "./digits.js";

export interface GuardOptions extends DetectorChoice {
  /** Detector objects, for custom detectors. Use either this or only/except. */
  detectors?: readonly Detector[];
}

export interface MaskOptions extends GuardOptions {
  /** Pass the same vault for every message in a conversation. */
  vault?: Vault;
}

/** A guard with its detectors chosen and checked once, for reuse across calls. */
export interface Guard {
  readonly detectors: readonly Detector[];
  mask(text: string, options?: { vault?: Vault }): MaskResult;
  unmask(text: string, vault: Vault): string;
}

export interface MaskResult {
  text: string;
  vault: Vault;
  counts: Record<string, number>;
}

/** Choose detectors once, for example `createGuard({ except: ["gstin"] })`, then call `guard.mask(text)`. */
export function createGuard(options: GuardOptions = {}): Guard {
  const detectors = resolveDetectors(options);
  return {
    detectors,
    mask: (text, opts = {}) => maskWith(detectors, text, opts.vault ?? new Vault()),
    unmask,
  };
}

/** Replace PII with placeholders like [PAN_1]. `only` / `except` choose detectors by name. */
export function mask(text: string, options: MaskOptions = {}): MaskResult {
  return maskWith(resolveDetectors(options), text, options.vault ?? new Vault());
}

function resolveDetectors(options: GuardOptions): readonly Detector[] {
  if (options.detectors && (options.only || options.except)) {
    throw new TypeError("pass detectors or only/except, not both");
  }
  return options.detectors ?? chooseDetectors(options);
}

function maskWith(detectors: readonly Detector[], text: string, vault: Vault): MaskResult {
  // Detectors read a copy with Indian-script digits as 0-9 (same length, same positions).
  // The original text is what gets replaced and what the vault stores.
  const scanText = toAsciiDigits(text);
  const matches = pickNonOverlapping(detectors.flatMap((d) => scan(d, scanText)));
  for (const m of matches) m.value = text.slice(m.start, m.end);

  let out = "";
  let cursor = 0;
  const counts: Record<string, number> = {};
  for (const m of matches) {
    out += text.slice(cursor, m.start) + vault.tokenFor(m);
    cursor = m.end;
    counts[m.type] = (counts[m.type] ?? 0) + 1;
  }
  out += text.slice(cursor);

  return { text: out, vault, counts };
}

/** Put real values back into an LLM reply. */
export function unmask(text: string, vault: Vault): string {
  return vault.restore(text);
}

// When two detectors claim overlapping text, the earlier and then longer match wins.
function pickNonOverlapping(matches: Match[]): Match[] {
  const sorted = [...matches].sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const kept: Match[] = [];
  for (const m of sorted) {
    if (kept.length === 0 || m.start >= kept[kept.length - 1].end) kept.push(m);
  }
  return kept;
}
