<!-- Purpose: First stop for users: what the library does, how to install it and how to use it. -->

# india-pii-guard

[![CI](https://github.com/bhushan-naidu/india-pii-guard/actions/workflows/ci.yml/badge.svg)](https://github.com/bhushan-naidu/india-pii-guard/actions/workflows/ci.yml)

**Mask Indian PII before text reaches an LLM, then put the real values back in the reply.**

For Ruby and TypeScript/JavaScript. No dependencies, no network calls: the real values never leave your process.

```text
You:      "Customer Ravi, PAN ABCPE1234F, Aadhaar 9876 5432 1012"
LLM sees: "Customer Ravi, PAN [PAN_1], Aadhaar [AADHAAR_1]"
LLM says: "Verified [PAN_1] against [AADHAAR_1]."
You get:  "Verified ABCPE1234F against 9876 5432 1012."
```

## Why

Teams in lending, insurance, payments and healthcare want to use LLMs on customer messages, documents, support tickets and logs. Those are full of PAN and Aadhaar numbers. Sending them to a model provider is often against policy or regulation, and generic PII tools are built for US data (SSNs, US phone numbers) and miss Indian identifiers.

## What it detects

| Type | Example | How false positives are avoided | Status |
|---|---|---|---|
| PAN | `ABCPE1234F` | 4th letter must be a valid holder type; must not be part of a longer word (digits next to it are fine) | ✅ v0.1 |
| Aadhaar | `2345 6789 0124` | First digit 2–9, Verhoeff checksum must pass, consistent separators (spaces of any kind, hyphens or dashes) | ✅ v0.1 |
| Indian mobile | `+91 98765 43210` | 10 digits starting 6–9, not part of a longer number; +91, 0091 or 0 prefix. No checksum exists, so any such number is masked | ✅ v0.2 |
| IFSC | `HDFC0001234` | 4 letters, a 0, then 6 letters or digits; not part of a longer word | ✅ v0.2 |
| Passport | `Passport no. K1234567` | A passport keyword then one capital letter and 7 digits; the number alone is left alone because order, ticket and employee numbers share that shape | ✅ unreleased |
| GSTIN | `27ABCPE1234F1ZB` | Check character must be valid; if it isn't, the PAN inside is still masked | ✅ v0.2 |
| Email | `name@example.com` | Domain must have a dot and a 2+ letter ending | ✅ v0.2 |
| Bank account | `123456789012` | | 🗓️ planned |
| Your own patterns | policy, proposal or loan numbers | | 🗓️ planned |

Numbers written in Indian-script digits (Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam) are detected too, and restored exactly as written.

All numbers in this repo are synthetic.

## Install

```bash
gem install india_pii_guard      # Ruby >= 3.2
npm install india-pii-guard      # Node >= 20
```

Or in a Gemfile: `gem "india_pii_guard"`.

## Try it

- **[Playground](https://bhushan-naidu.github.io/india-pii-guard/):** paste text in your browser and see exactly what an LLM would receive. Nothing leaves the page.
- **[Examples](examples/):** a Ruby support-ticket summariser, a Node chat, and a check that runs realistic samples through a real LLM. They work with any LLM you configure (Claude, Groq or xAI Grok) or offline.

## Usage

### Ruby

```ruby
require "india_pii_guard"

result = IndiaPiiGuard.mask("PAN ABCPE1234F, Aadhaar 2345 6789 0124")
result.text   # => "PAN [PAN_1], Aadhaar [AADHAAR_1]"
result.counts # => {"PAN"=>1, "AADHAAR"=>1}

reply = llm.chat(result.text)                 # the LLM only sees placeholders
IndiaPiiGuard.unmask(reply, result.vault)     # real values back
```

### TypeScript / JavaScript

```ts
import { mask, unmask } from "india-pii-guard";

const result = mask("PAN ABCPE1234F, Aadhaar 2345 6789 0124");
result.text; // "PAN [PAN_1], Aadhaar [AADHAAR_1]"

const reply = await llm.chat(result.text);
unmask(reply, result.vault);
```

### Conversations

Reuse one vault for every message, so the same value keeps the same placeholder and the model can reason about it across turns:

```ruby
vault = IndiaPiiGuard::Vault.new
IndiaPiiGuard.mask("PAN ABCPE1234F", vault: vault).text                 # "PAN [PAN_1]"
IndiaPiiGuard.mask("Is ABCPE1234F linked?", vault: vault).text          # "Is [PAN_1] linked?"
```

```ts
const vault = new Vault();
mask("PAN ABCPE1234F", { vault });
mask("Is ABCPE1234F linked?", { vault }); // "Is [PAN_1] linked?"
```

### Choose what to mask

Every detector runs by default. Pick by name with `only` or `except`:

```ruby
IndiaPiiGuard.mask(text, only: [:pan, :aadhaar])   # just these
IndiaPiiGuard.mask(text, except: [:gstin])         # everything but these
IndiaPiiGuard::Detectors.names  # => [:aadhaar, :gstin, :pan, :passport, :phone, :email, :ifsc]

# App-wide default, for example in config/initializers/india_pii_guard.rb
IndiaPiiGuard.configure { |c| c.except = [:gstin] }
```

```ts
import { mask, createGuard, DETECTOR_NAMES } from "india-pii-guard";

mask(text, { only: ["pan", "aadhaar"] });
const guard = createGuard({ except: ["gstin"] }); // checked once, reuse everywhere
guard.mask(text);
```

A misspelt name raises an error instead of being skipped, so a typo can never silently turn masking off. Turning GSTIN off while PAN is on still masks the PAN inside a GSTIN.

## Design

- **Precision through validation.** A regex alone flags order IDs and amounts. Each detector also checks structure (PAN holder type, Aadhaar checksum) before masking.
- **Same value, same placeholder.** `abcpe1234f` and `ABCPE1234F` both become `[PAN_1]`.
- **One behaviour, two languages.** Both packages run the same test cases from [`fixtures/cases.json`](fixtures/cases.json). A change that passes in one language and fails in the other cannot be merged.
- **Nothing leaves your process.** No network, no telemetry, no dependencies.

## Limits

This reduces exposure; it is not a compliance guarantee. It finds identifiers by pattern, so it will not catch PII written in words ("my PAN starts with ABC…") and it does not detect names or addresses yet. Review your own data and obligations.

## Contributing

New detectors, test cases and bug reports are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md); issues labelled `good first issue` are a good place to start. Found real data slipping through? Please report it privately (see [SECURITY.md](SECURITY.md)).

## License

[MIT](LICENSE)
