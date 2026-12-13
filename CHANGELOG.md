<!-- Purpose: Record of every user-visible change, by version. -->

# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Detectors can mask only a named group `value` in their pattern, keeping the rest of the match (such as a keyword before a number) visible. This makes keyword detectors possible without changing the existing ones.
- Passport detector (`[PASSPORT_1]`): a passport keyword followed by one capital letter and 7 digits, so order, ticket and employee numbers such as `A1234567` stay visible and stay masked only when a keyword names a passport (issue #13).
- `examples/article/`: the complete support-ticket example from the launch article, in Node and Ruby, checked by CI on every pull request.

## [0.2.0] - 2026-12-05

### Added
- Examples: Ruby ticket summariser, Node chat, and a real-LLM check (`llm_check.mjs`) that verifies no real value is sent and every placeholder survives. Offline by default; Groq, Claude or xAI Grok via `PII_GUARD_LLM` / `--llm`, with every LLM setting read from environment variables or `examples/.env`.
- Browser playground (`playground/`), deployed to GitHub Pages.
- Indian mobile number detector (`[PHONE_1]`): 10 digits starting 6-9, with +91, 0091 or 0 prefixes and 5-5 or 3-3-4 spacing.
- Email detector (`[EMAIL_1]`).
- IFSC detector (`[IFSC_1]`).
- Choose what to mask by name: `only:` / `except:` per call, `IndiaPiiGuard.configure` for app-wide defaults (Ruby), `createGuard` (TypeScript), and `Detectors.names` / `DETECTOR_NAMES`. Unknown names raise an error.
- GSTIN detector with check-character validation (`[GSTIN_1]`).
- Numbers written in Indian-script digits (Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam) are detected. `unmask` restores them exactly as written.

### Changed
- When two detectors match exactly the same text, the one listed first wins in Ruby too, matching TypeScript.
- PAN is now masked when digits touch it (inside a GSTIN, or glued to a number in a bad export). Only letters next to it stop a match. Previously every GSTIN leaked the PAN inside it.

### Fixed
- Aadhaar numbers copied from PDFs, Word or web pages were not masked: non-breaking and thin spaces, double spaces, and en dashes are now accepted as separators.
- Verhoeff check accepted letters as zeros (Ruby) and crashed (TypeScript) on non-digit input; both now return false, and the check-digit helper raises an error. An empty string is no longer reported as valid.

## [0.1.0] - 2026-11-28

### Added
- `mask` and `unmask` for Ruby (`india_pii_guard`) and TypeScript (`india-pii-guard`).
- PAN detector with holder-type check.
- Aadhaar detector with Verhoeff checksum, plain, spaced and hyphenated formats.
- `Vault` for stable placeholders across a conversation.
- Shared conformance cases in `fixtures/cases.json`, run by both packages.
