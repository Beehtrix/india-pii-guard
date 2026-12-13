<!-- Purpose: How the library works inside: the masking pipeline, each part, design decisions and limits. -->

# Architecture

## The big picture

The library has two public functions, **mask** and **unmask**, and a **Vault** that remembers which placeholder stands for which real value. Everything runs in memory inside your application.

```
 Your text
    |
    v
 [0] Read Indian-script digits  ->  a scan copy where २३४५ reads as 2345 (same positions)
    |
    v
 [1] Detectors scan the copy    ->  candidate matches
    |
    v
 [2] Validate each candidate    ->  drop false positives (bad checksum, wrong format)
    |
    v
 [3] Normalise                  ->  "abcpe1234f" and "ABCPE1234F" become one key
    |
    v
 [4] Resolve overlaps           ->  if two matches cover the same text, keep one
    |
    v
 [5] Vault gives placeholders   ->  [PAN_1], [AADHAAR_1] (same key, same placeholder)
    |
    v
 [6] Replace in the text        ->  masked text + vault + counts
    |
    v
 Masked text goes to the AI model
    |
    v
 AI reply with placeholders  ->  unmask(reply, vault)  ->  reply with real values
```

## The parts

### Detector

A detector knows how to find one type of identifier. It has four parts:

- **type:** the label used in placeholders, for example PAN.
- **pattern:** a regular expression that finds candidates. If it has a named group `value`, only that group is masked and the rest of the match stays visible as context (see keyword detectors below).
- **validate** (optional): a check that rejects candidates that only look right.
- **normalize** (optional): turns different spellings of the same value into one key.

### PAN detector

Format: 5 letters, 4 digits, 1 letter, for example ABCPE1234F.

- The 4th letter is the holder type and must be one of P (person), C (company), H (HUF), F (firm), A (association of persons), T (trust), B (body of individuals), L (local authority), J (artificial juridical person) or G (government). ABCDE1234F is ignored because D is not a holder type.
- The match must not be joined to other letters, so XABCPE1234F is ignored. Digits next to it are allowed, so the PAN inside a GSTIN, or a PAN glued to a phone number, is still masked.
- Upper and lower case are both found, and both map to the same key.

### Aadhaar detector

Format: 12 digits, written as 234567890124, 2345 6789 0124 or 2345-6789-0124.

- The first digit must be 2 to 9.
- Separators can be one or two spaces of any kind (including the non-breaking and thin spaces that PDFs, Word and web pages produce) or one hyphen or dash. Both gaps must use the same separator, so 2345 6789-0124 is ignored.
- The number must not be part of a longer number, so a 13-digit transaction ID is ignored.
- The last digit must pass the Verhoeff checksum. This check stops random 12-digit numbers, such as order IDs, from being masked.

### Phone detector

Format: an Indian mobile number, 10 digits starting with 6 to 9, written as 9876543210, 98765 43210 or 987 654 3210, optionally after +91, 0091, "91 " or a leading 0.

- The number must not be part of a longer number, so an 11-digit or 13-digit ID is ignored.
- A bare 91 with no separator is not taken as a prefix, because 91 plus 10 digits is 12 digits and could be an Aadhaar number.
- Mobile numbers have no checksum, so any 10-digit number starting 6 to 9 is masked, including some order or policy numbers. Users who need those visible can turn the detector off with except: phone.
- The key is the last 10 digits, so +91 98765 43210 and 9876543210 share one placeholder.

### Email detector

Format: a local part, @, then a domain with at least one dot and an ending of two or more letters. The key is lower case, so RAVI@EXAMPLE.COM and ravi@example.com share one placeholder. An email that starts with a phone number or PAN is masked as one email, because the longer match wins.

### IFSC detector

Format: a 4-letter bank code, the digit 0, then a 6-character branch code, for example HDFC0001234. An IFSC is not personal on its own, but next to an account number it identifies one bank branch, so it is masked by default.

### Passport detector

Format: one capital letter and 7 digits, for example K1234567. The pattern is short enough to hit product codes, so a match must stand alone (no letter or digit next to it) and the letter must be capital: k1234567, K12345678, KL1234567, K123456 and K1234567A are all left alone. The key is upper case. ePassports are reported to use two letters and six digits; that shape is not masked yet.

### GSTIN detector

Format: 2-digit state code, then the holder's PAN, then an entity number, the letter Z and a check character, for example 27ABCPE1234F1ZB.

- The check character is a base-36 checksum over the first 14 characters. If it is valid, the whole GSTIN becomes [GSTIN_1].
- If it is not valid (a typo, or a made-up number), the GSTIN detector skips it and the PAN detector masks the PAN inside, so the PAN never leaks.

### Verhoeff checksum

The Verhoeff algorithm, which UIDAI uses for Aadhaar, catches every single-digit mistake and every swap of two neighbouring digits. The library uses it in two ways: **valid?** checks a full number, and **check_digit** computes the last digit, which is how the synthetic test numbers are made.

### Indian-script digits

Before scanning, the guard makes a copy of the text in which the digits of nine Indian scripts (Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam) are replaced by 0 to 9. Each digit is one character, so every position in the copy is the same position in the original. Detectors run on the copy, and the replacement happens in the original, so unmask gives back the number exactly as it was written. Because the key is built from the copy, the same Aadhaar written in Devanagari and in Latin digits gets one placeholder.

### Match

One finding in the text: its type, the original value, the normalised key, and its start and end position.

### Vault

The vault is the memory of the masking.

- It gives each (type, key) pair a placeholder, numbered per type: [PAN_1], [PAN_2], [AADHAAR_1].
- It maps each placeholder back to the original value, as it was first written.
- **restore** swaps every known placeholder back. Unknown placeholders, such as [PAN_9], are left as they are.
- It stays inside your process. Never send it to the AI model and never log it, because it holds the real values.
- Reusing one vault across many messages keeps the placeholders stable for a whole conversation.

### Choosing detectors

Each detector has a name taken from its type: aadhaar, gstin, pan, passport, phone, email, ifsc. Users pick detectors with only (mask just these) or except (mask everything but these), per call or as an app-wide default (IndiaPiiGuard.configure in Ruby, createGuard in TypeScript). The choice is checked when it is made: an unknown name, only and except together, or a choice that leaves no detector raises an error. A privacy library must never silently stop masking because of a typo.

### Guard

The guard runs the pipeline. It collects matches from every detector, keeps only non-overlapping ones (the earlier match wins, then the longer one), asks the vault for placeholders in reading order, and builds the masked text. It returns a result with three fields: **text**, **vault** and **counts** (how many of each type were found).

## Repository layout

```
india-pii-guard/
  README.md                  what it is and how to use it
  fixtures/cases.json        shared test cases for both languages
  ruby/                      Ruby gem: india_pii_guard
    lib/india_pii_guard/       verhoeff, detectors, vault, guard
    test/                      conformance and unit tests
  js/                        npm package: india-pii-guard
    src/                       verhoeff, detectors, vault, index
    test/                      conformance and unit tests
  docs/                      overview, architecture, user manual
  .github/workflows/ci.yml   tests on Ruby 3.2 to 3.4 and Node 20 to 24
  CHANGELOG.md  CONTRIBUTING.md  SECURITY.md  LICENSE (MIT)
```

## How the two languages stay identical

Every behaviour is written once, as a case in fixtures/cases.json: the input, the expected masked text, and optionally the expected unmasked text and sample AI replies. Both test suites read the same file. A change that passes in Ruby but fails in TypeScript, or the other way round, fails CI and cannot be merged.

The 41 cases today cover: text with no PII, single and repeated PANs, lower case, an invalid holder type, a PAN next to letters or digits, Hindi text around a PAN, valid and invalid GSTINs, every Aadhaar format including PDF and Word separators, a bad checksum, numbers starting with 0 or 1, a 13-digit number, the same Aadhaar in two formats, Aadhaar numbers in four Indian scripts, and a full customer record with AI replies.

## Design decisions

- **Validation over plain regex.** False positives matter, because masking an order ID breaks the text the AI needs.
- **Lean towards masking when the surroundings are unclear.** An Aadhaar number right after a hyphen, as in ID-234567890124, is masked.
- **Placeholders are plain text in square brackets.** AI models copy them reliably, and people can read them in logs.
- **Numbering per type** ([PAN_1], [AADHAAR_1]) instead of one global counter, so placeholders stay short and readable.
- **No dependencies,** so the library is safe to add to regulated codebases and easy to audit.

## Known limits

- It finds identifiers by pattern. It does not catch PII written in words or split across lines.
- It does not detect names or addresses yet.
- If the AI model changes a placeholder, for example writes [PAN 1], unmask cannot restore it.
- It reduces exposure. It is not a compliance certificate.

## How to add a new detector

1. Add cases to fixtures/cases.json: values that must be masked and values that must not be.
2. Add the detector in ruby/lib/india_pii_guard/detectors.rb and add it to ALL.
3. Add the same detector in js/src/detectors.ts and add it to ALL.
4. Run both test suites, then add a line to CHANGELOG.md.

### Keyword detectors

Some identifiers have no checksum and share their shape with order, ticket or policy numbers. For those, require a keyword just before the number and mask only the number, by putting it in a named group `value`:

```
/passport no\.? ?(?<value>[A-Z]\d{7})(?!\d)/i     # Ruby (add the g flag in TypeScript)
```

`Passport no. K1234567` becomes `Passport no. [PASSPORT_1]`, and `Order K1234567` is left alone. The keyword stays visible, so the model still knows what the placeholder is. A match whose `value` group is empty or did not take part is skipped. Write the same pattern in both packages, and add shared cases both with and without the keyword.
