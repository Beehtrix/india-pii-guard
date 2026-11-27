# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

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
