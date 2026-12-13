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
  /**
   * Must have the `g` flag. If it has a named group `value`, only that group is masked and the
   * rest of the match is context that stays visible, for example a keyword before a number:
   * /passport no\.? (?<value>[A-Z]\d{7})/g masks the number and keeps "passport no.".
   * A match whose `value` group is empty or did not take part is skipped.
   */
  pattern: RegExp;
  validate?: (value: string) => boolean;
  /** Turns different spellings of one value into one key, so they share a placeholder. */
  normalize?: (value: string) => string;
}

// Patterns with a `value` group need the `d` flag to report where the group starts. Users should
// not have to remember it, so a copy with the flag is made once per pattern and reused.
const withIndices = new WeakMap<RegExp, RegExp>();

function scanPattern(pattern: RegExp): RegExp {
  if (pattern.hasIndices || !/\(\?<value>/.test(pattern.source)) return pattern;
  let copy = withIndices.get(pattern);
  if (!copy) {
    copy = new RegExp(pattern.source, pattern.flags + "d");
    withIndices.set(pattern, copy);
  }
  return copy;
}

export function scan(detector: Detector, text: string): Match[] {
  const found: Match[] = [];
  for (const m of text.matchAll(scanPattern(detector.pattern))) {
    const group = m.indices?.groups?.value;
    const hasGroup = m.groups !== undefined && "value" in m.groups;
    if (hasGroup && (!group || group[0] === group[1])) continue;
    const value = group ? text.slice(group[0], group[1]) : m[0];
    if (detector.validate && !detector.validate(value)) continue;
    const start = group ? group[0] : (m.index ?? 0);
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

/**
 * Indian mobile: 10 digits starting 6-9, written as 9876543210, 98765 43210 or 987 654 3210,
 * optionally after +91, 0091, "91 " / "91-" or a leading 0. There is no checksum, so any
 * such 10-digit number is masked; leave it out with except: ["phone"] if that is too broad.
 * A bare "91" with no separator is not accepted, because "91" + 10 digits is also 12 digits
 * and could be an Aadhaar number.
 */
export const PHONE: Detector = {
  type: "PHONE",
  pattern: /(?<![\d+])(?:(?:\+91|0091|91)[ -]?(?=[6-9])|0(?=[6-9]))?(?<!\d91)[6-9](?:\d{9}|\d{4}[ -]\d{5}|\d{2}[ -]\d{3}[ -]\d{4})(?!\d)/g,
  normalize: (v) => v.replace(/\D/g, "").slice(-10),
};

/** Email: local part, @, a domain with at least one dot and a 2+ letter ending. */
export const EMAIL: Detector = {
  type: "EMAIL",
  pattern: /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(?![A-Za-z0-9-])/g,
  normalize: (v) => v.toLowerCase(),
};

/**
 * IFSC: 4-letter bank code, a 0, then a 6-character branch code, for example HDFC0001234.
 * Not personal on its own, but next to an account number it points to one bank branch.
 */
export const IFSC: Detector = {
  type: "IFSC",
  pattern: /(?<![A-Za-z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Za-z0-9])/gi,
  normalize: (v) => v.toUpperCase(),
};

/**
 * Passport: one capital letter and 7 digits, for example A1234567 (all values here are synthetic).
 * The run must stand alone and the letter must be capital, because eight characters like this also
 * appear in product codes: "k1234567", "K12345678", "KL1234567", "K123456" and "K1234567A" are all
 * left alone. ePassports are reported to use two letters and six digits; that shape is not masked yet.
 */
export const PASSPORT: Detector = {
  type: "PASSPORT",
  pattern: /(?:passport|पासपोर्ट)(?: no\.?| number)?(?: is)?[:#]? ?(?<value>[A-Z]\d{7})(?![A-Za-z0-9])/gi,
  normalize: (v) => v.toUpperCase(),
};

export const ALL: readonly Detector[] = [AADHAAR, GSTIN, PAN, PASSPORT, PHONE, EMAIL, IFSC];

/** The names users pass to `only` / `except`, for example ["aadhaar", "gstin", "pan", "phone", "email", "ifsc"]. */
export const DETECTOR_NAMES: readonly string[] = ALL.map((d) => d.type.toLowerCase());

export interface DetectorChoice {
  /** Mask only these, by name (any case): ["pan", "aadhaar"]. */
  only?: readonly string[];
  /** Mask everything except these, by name (any case): ["gstin"]. */
  except?: readonly string[];
}

/**
 * Pick detectors by name. Every mistake throws, because a silently skipped
 * detector means unmasked PII.
 */
export function chooseDetectors({ only, except }: DetectorChoice = {}): readonly Detector[] {
  if (only && except) throw new TypeError("pass only or except, not both");
  if (only) {
    const wanted = resolve(only);
    if (wanted.length === 0) {
      throw new TypeError(`only must name at least one detector (available: ${DETECTOR_NAMES.join(", ")})`);
    }
    return ALL.filter((d) => wanted.includes(d));
  }
  if (except) {
    const unwanted = resolve(except);
    const left = ALL.filter((d) => !unwanted.includes(d));
    if (left.length === 0) throw new TypeError("except leaves no detector, so nothing would be masked");
    return left;
  }
  return ALL;
}

function resolve(names: readonly string[]): Detector[] {
  return names.map((name) => {
    const detector = ALL.find((d) => d.type.toLowerCase() === String(name).trim().toLowerCase());
    if (!detector) {
      throw new TypeError(`unknown detector ${JSON.stringify(name)} (available: ${DETECTOR_NAMES.join(", ")})`);
    }
    return detector;
  });
}
