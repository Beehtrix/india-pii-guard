import { verhoeffValid } from "./verhoeff.js";

/** One piece of PII found in the text. start/end are string indexes. */
export interface Match {
  type: string;
  value: string;
  key: string;
  start: number;
  end: number;
}

/** A regex that finds candidates, plus an optional validator that rejects false positives. */
export interface Detector {
  type: string;
  /** Must have the `g` flag. */
  pattern: RegExp;
  validate?: (value: string) => boolean;
  /** Turns different spellings of one value into one key, so they share a placeholder. */
  normalize?: (value: string) => string;
}

export function scan(detector: Detector, text: string): Match[] {
  const found: Match[] = [];
  for (const m of text.matchAll(detector.pattern)) {
    const value = m[0];
    if (detector.validate && !detector.validate(value)) continue;
    const start = m.index ?? 0;
    found.push({
      type: detector.type,
      value,
      key: detector.normalize ? detector.normalize(value) : value,
      start,
      end: start + value.length,
    });
  }
  return found;
}

/**
 * PAN: AAAPA9999A. The 4th letter is the holder type
 * (P person, C company, H HUF, F firm, A AOP, T trust, B BOI, L local authority, J juridical, G government).
 */
export const PAN: Detector = {
  type: "PAN",
  pattern: /(?<![A-Za-z0-9])[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z](?![A-Za-z0-9])/gi,
  normalize: (v) => v.toUpperCase(),
};

/**
 * Aadhaar: 12 digits, first digit 2-9, last digit is a Verhoeff checksum.
 * Accepts "234567890123", "2345 6789 0123" and "2345-6789-0123".
 */
export const AADHAAR: Detector = {
  type: "AADHAAR",
  pattern: /(?<!\d)[2-9]\d{3}([ -]?)\d{4}\1\d{4}(?!\d)/g,
  validate: (v) => verhoeffValid(v.replace(/\D/g, "")),
  normalize: (v) => v.replace(/\D/g, ""),
};

export const ALL: readonly Detector[] = [AADHAAR, PAN];
