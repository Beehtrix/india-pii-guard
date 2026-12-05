// Purpose: Detector definitions (PAN, Aadhaar, GSTIN): the pattern for each identifier and the
//   checks that reject look-alikes.

import { gstinValid } from "./gstin.js";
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
 * Only letters next to it disqualify a match. Digits do not: a PAN inside a GSTIN
 * ("27ABCPE1234F1Z5") or glued to a phone number in a bad export must still be masked.
 */
export const PAN: Detector = {
  type: "PAN",
  pattern: /(?<![A-Za-z])[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z](?![A-Za-z])/gi,
  normalize: (v) => v.toUpperCase(),
};

/**
 * Aadhaar: 12 digits, first digit 2-9, last digit is a Verhoeff checksum.
 * Accepts "234567890123", "2345 6789 0123" and "2345-6789-0123".
 * Separators: one or two spaces of any kind that text copied from PDFs, Word and web pages
 * produces (normal, non-breaking U+00A0, thin U+2009, narrow no-break U+202F), or one hyphen
 * or dash (U+2010 to U+2013, which Word's autocorrect creates). Both gaps must use the same separator.
 */
export const AADHAAR: Detector = {
  type: "AADHAAR",
  pattern: /(?<!\d)[2-9]\d{3}((?:[ \u00A0\u2009\u202F]{1,2}|[-\u2010-\u2013])?)\d{4}\1\d{4}(?!\d)/g,
  validate: (v) => verhoeffValid(v.replace(/\D/g, "")),
  normalize: (v) => v.replace(/\D/g, ""),
};

/**
 * GSTIN: 2-digit state code + the holder's PAN + entity number + "Z" + check character,
 * for example 27ABCPE1234F1ZB. Masked as a whole when the check character is valid.
 * If it is not, the PAN detector still masks the PAN inside it.
 */
export const GSTIN: Detector = {
  type: "GSTIN",
  pattern: /(?<![A-Za-z0-9])\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z](?![A-Za-z0-9])/gi,
  validate: (v) => gstinValid(v.toUpperCase()),
  normalize: (v) => v.toUpperCase(),
};

export const ALL: readonly Detector[] = [AADHAAR, GSTIN, PAN];
