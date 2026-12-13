<!-- Purpose: How to set up, change and test the code, plus a map of every file. -->

# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

## Project map

Every file starts with a `Purpose:` line. In `fixtures/cases.json` it is the `_note` field, and in the issue templates it is the `about:` line, which GitHub shows in the template chooser. The same list, grouped:

### Start here

| File | Purpose |
|---|---|
| `README.md` | First stop for users: what the library does, how to install it and how to use it. |
| `docs/OVERVIEW.md` | What the project is, the problem it solves, its current status and roadmap. |
| `docs/USER_MANUAL.md` | Step-by-step guide to using the library in an application. |
| `docs/ARCHITECTURE.md` | How the library works inside: the masking pipeline, each part, design decisions and limits. |

### Project rules

| File | Purpose |
|---|---|
| `CONTRIBUTING.md` | How to set up, change and test the code, plus a map of every file. |
| `CHANGELOG.md` | Record of every user-visible change, by version. |
| `SECURITY.md` | How to report a privacy leak privately. |
| `CODE_OF_CONDUCT.md` | How people are expected to behave in this project. |
| `LICENSE` | The MIT license: what others may do with this code. |

### Shared tests (both languages)

| File | Purpose |
|---|---|
| `fixtures/cases.json` | Shared test cases. The Ruby and TypeScript packages must both pass every case, which keeps their behaviour identical. |

### Ruby gem: library

| File | Purpose |
|---|---|
| `ruby/lib/india_pii_guard.rb` | Public entry point of the gem: loads every part and defines IndiaPiiGuard.mask and IndiaPiiGuard.unmask. |
| `ruby/lib/india_pii_guard/version.rb` | The gem's version number, read by the gemspec. |
| `ruby/lib/india_pii_guard/configuration.rb` | App-wide defaults for which detectors run (IndiaPiiGuard.configure). |
| `ruby/lib/india_pii_guard/detectors.rb` | Detector definitions (PAN, Aadhaar, GSTIN): the pattern for each identifier and the checks that reject look-alikes. |
| `ruby/lib/india_pii_guard/guard.rb` | The masking pipeline: scan, validate, resolve overlaps, assign placeholders and build the masked text. |
| `ruby/lib/india_pii_guard/vault.rb` | Remembers which placeholder stands for which real value, and puts real values back on unmask. |
| `ruby/lib/india_pii_guard/verhoeff.rb` | Verhoeff checksum, used to validate the last digit of an Aadhaar number. |
| `ruby/lib/india_pii_guard/gstin_check.rb` | GSTIN check character (15th character): calculation and validation. |
| `ruby/lib/india_pii_guard/digits.rb` | Reads the digits of nine Indian scripts as 0-9, so detectors find numbers written in them. |

### Ruby gem: tests and build

| File | Purpose |
|---|---|
| `ruby/test/conformance_test.rb` | Runs every shared case in fixtures/cases.json against the Ruby package. |
| `ruby/test/guard_test.rb` | Tests mask and unmask beyond the shared cases: vault reuse, counts, choosing detectors. |
| `ruby/test/verhoeff_test.rb` | Tests the Verhoeff checksum, including rejection of non-digit input. |
| `ruby/test/gstin_check_test.rb` | Tests the GSTIN check character. |
| `ruby/test/digits_test.rb` | Tests the Indian-script digit conversion. |
| `ruby/test/detector_choice_test.rb` | Tests choosing detectors by name: only, except, configure, and the errors for mistakes. |
| `ruby/india_pii_guard.gemspec` | Gem metadata published to RubyGems: name, version, files and Ruby version. |
| `ruby/Gemfile` | Development dependencies for the Ruby package (minitest and rake). |
| `ruby/Rakefile` | Ruby tasks: rake test runs the tests, rake build builds the gem. |

### npm package: library

| File | Purpose |
|---|---|
| `js/src/index.ts` | Public entry point of the npm package: mask, unmask and everything users can import. |
| `js/src/detectors.ts` | Detector definitions (PAN, Aadhaar, GSTIN): the pattern for each identifier and the checks that reject look-alikes. |
| `js/src/vault.ts` | Remembers which placeholder stands for which real value, and puts real values back on unmask. |
| `js/src/verhoeff.ts` | Verhoeff checksum, used to validate the last digit of an Aadhaar number. |
| `js/src/gstin.ts` | GSTIN check character (15th character): calculation and validation. |
| `js/src/digits.ts` | Reads the digits of nine Indian scripts as 0-9, so detectors find numbers written in them. |

### npm package: tests and build

| File | Purpose |
|---|---|
| `js/test/conformance.test.ts` | Runs every shared case in fixtures/cases.json against the TypeScript package. |
| `js/test/guard.test.ts` | Tests mask and unmask beyond the shared cases: vault reuse, counts, choosing detectors. |
| `js/test/verhoeff.test.ts` | Tests the Verhoeff checksum, including rejection of non-digit input. |
| `js/test/gstin.test.ts` | Tests the GSTIN check character. |
| `js/test/digits.test.ts` | Tests the Indian-script digit conversion. |
| `js/test/detector-choice.test.ts` | Tests choosing detectors by name: only, except, createGuard, and the errors for mistakes. |
| `js/package.json` | npm package metadata: name, version, entry points, scripts and dev dependencies. |
| `js/package-lock.json` | Exact versions of every npm dependency, so installs are reproducible. Generated by npm; do not edit by hand. |
| `js/tsconfig.json` | TypeScript compiler settings for type-checking the source and tests. |
| `js/tsconfig.build.json` | TypeScript settings used only to generate the .d.ts type files for the published package. |

### Examples and playground

| File | Purpose |
|---|---|
| `examples/README.md` | How to run the examples, configure the LLM through environment variables, and test against a real model. |
| `examples/ruby/summarize_ticket.rb` | Ruby example: mask a support ticket, send only the masked text to an LLM, and unmask the reply. Settings come from the environment. |
| `examples/node/chat.mjs` | Node example: a two-turn chat that keeps one vault for the whole conversation. |
| `examples/article/ticket.mjs` | The complete example from the Medium article: mask a support ticket, send placeholders to any OpenAI-compatible LLM, unmask the reply. Run by CI. |
| `examples/article/ticket.rb` | Ruby version of the article example, standard library only. Run by CI. |
| `examples/article/package.json` | Installs india-pii-guard from npm for the article example. |
| `examples/node/package.json` | Installs the Anthropic SDK, only needed to run the Node example with --live. |
| `examples/.env.example` | Template for examples/.env, the local settings file (which LLM, model, keys). examples/.env is git-ignored. |
| `examples/node/llm.mjs` | The LLM layer the Node examples share: reads which LLM and every setting from the environment, then calls Claude, Groq, xAI or the offline stand-in. |
| `examples/node/llm_check.mjs` | Real-LLM check: sends realistic samples through mask, a real model and unmask, and verifies nothing real was sent and every placeholder survived. |
| `playground/index.html` | Browser playground: paste text, choose detectors and see exactly what an LLM would receive. Runs fully in the browser. |
| `playground/app.js` | Playground logic: runs the real library build in the browser and redraws on every keystroke. |

### GitHub and tooling

| File | Purpose |
|---|---|
| `.editorconfig` | Editor settings (UTF-8, LF line endings, 2-space indent) so every contributor's editor formats files the same way. |
| `.gitignore` | Files git should not track: installed dependencies, build output and packaged gems. |
| `.github/workflows/ci.yml` | Runs the Ruby and TypeScript test suites on every push and pull request (Ruby 3.2 to 3.4, Node 20 to 24). |
| `.github/workflows/pages.yml` | Publishes the browser playground to GitHub Pages on every push to main (public repo only). |
| `.github/ISSUE_TEMPLATE/config.yml` | Sets up GitHub's New issue page and links to private reporting for real PII leaks. |
| `.github/ISSUE_TEMPLATE/missed-or-wrong-mask.md` | Issue form for text that was not masked, or was masked when it should not have been. |
| `.github/ISSUE_TEMPLATE/new-detector.md` | Issue form for requesting a new identifier, or a new way of writing an existing one. |
| `.github/PULL_REQUEST_TEMPLATE.md` | Checklist shown on every pull request: shared cases, both languages, changelog, synthetic data only. |

## Setup

```bash
# Ruby
cd ruby && bundle install && bundle exec rake test

# TypeScript
cd js && npm install && npm test && npm run typecheck
```

## The one rule: both languages, same behaviour

Every behaviour is described as a case in [`fixtures/cases.json`](fixtures/cases.json), and both packages must pass every case.

To add or change a detector:

1. Add cases to `fixtures/cases.json` first: what must be masked, and what must **not** be masked (the false positives matter as much).
2. Implement it in `ruby/lib/india_pii_guard/detectors.rb` and `js/src/detectors.ts`.
3. Run both test suites.
4. Add a line under `Unreleased` in `CHANGELOG.md`.

## Test data

Use synthetic values only. Never paste a real PAN, Aadhaar, phone number or account number into an issue, pull request or test. For Aadhaar, generate a number with a valid checksum:

```bash
cd ruby && ruby -Ilib -rindia_pii_guard -e 'b="23456789012"; puts b + IndiaPiiGuard::Verhoeff.check_digit(b).to_s'
```

## Commits

Write commit messages in the imperative ("Add IFSC detector"). One logical change per commit.
