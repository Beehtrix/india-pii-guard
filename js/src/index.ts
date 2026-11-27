import { ALL, scan, type Detector, type Match } from "./detectors.js";
import { Vault } from "./vault.js";

export { PAN, AADHAAR, GSTIN, ALL, type Detector, type Match } from "./detectors.js";
export { gstinValid, gstinCheckChar } from "./gstin.js";
export { Vault } from "./vault.js";
export { verhoeffValid, verhoeffCheckDigit } from "./verhoeff.js";

export interface MaskOptions {
  /** Pass the same vault for every message in a conversation. */
  vault?: Vault;
  detectors?: readonly Detector[];
}

export interface MaskResult {
  text: string;
  vault: Vault;
  counts: Record<string, number>;
}

/** Replace PII with placeholders like [PAN_1]. */
export function mask(text: string, options: MaskOptions = {}): MaskResult {
  const vault = options.vault ?? new Vault();
  const detectors = options.detectors ?? ALL;
  const matches = pickNonOverlapping(detectors.flatMap((d) => scan(d, text)));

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
