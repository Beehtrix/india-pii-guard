<!-- Purpose: What the project is, the problem it solves, its current status and roadmap. -->

# india-pii-guard: Overview

## In one line

A small library that hides Indian personal identifiers (PAN and Aadhaar numbers) in text before the text is sent to an AI model, and puts the real values back into the model's answer.

## The problem

Companies in lending, insurance, payments and healthcare want to use AI models such as Claude, GPT or Gemini on everyday text: customer emails, support tickets, application forms, call notes and logs. That text is full of PAN and Aadhaar numbers.

- Sending those numbers to an outside AI provider is often against company policy, partner contracts or regulation.
- Most existing PII tools are built for US data (Social Security numbers, US phone formats) and miss Indian identifiers.
- A regex written by hand also catches order IDs, amounts and transaction numbers, so teams either leak data or break the text the AI needs.

## What the library does

Three steps, all inside your own application:

1. **Mask:** find PAN and Aadhaar numbers and replace each one with a placeholder such as [PAN_1].
2. **Send:** only the masked text goes to the AI model. The model can still talk about [PAN_1], but it never sees the real number.
3. **Unmask:** when the answer comes back, replace each placeholder with the real value.

```
Original:      Customer Ravi, PAN ABCPE1234F, Aadhaar 9876 5432 1012
Sent to AI:    Customer Ravi, PAN [PAN_1], Aadhaar [AADHAAR_1]
AI answer:     Verified [PAN_1] against [AADHAAR_1].
Final answer:  Verified ABCPE1234F against 9876 5432 1012.
```

## Who it is for

- Backend developers adding AI features to products that handle Indian customer data.
- Teams building AI agents and chatbots for banks, NBFCs, insurers, brokers and fintechs.
- Anyone who stores, logs or analyses text that may contain PAN or Aadhaar numbers.

## What makes it different

- **Checks, not only patterns:** a PAN must have a valid holder-type letter, and an Aadhaar number must pass its Verhoeff checksum. Random numbers are left alone.
- **Same value, same placeholder:** the same PAN written twice, or in lower case, becomes [PAN_1] both times, so the AI model can follow the conversation.
- **Two languages, one behaviour:** the Ruby and TypeScript packages pass the same set of test cases.
- **Nothing leaves your process:** no network calls, no tracking, no dependencies.

## What it detects today

- **PAN**, for example ABCPE1234F (version 0.1).
- **Aadhaar**, for example 2345 6789 0124, written with spaces, hyphens or neither, including the invisible non-breaking spaces in text copied from PDFs (version 0.1).
- **GSTIN**, for example 27ABCPE1234F1ZB (version 0.2). A GSTIN contains the holder's PAN, so it is always masked.
- **Indian mobile numbers**, for example +91 98765 43210 (version 0.2).
- **Email addresses** (version 0.2).
- **IFSC codes**, for example HDFC0001234 (version 0.2).
- **Passport numbers**, for example K1234567: one capital letter and 7 digits that stands alone (unreleased).

Numbers written in the digits of nine Indian scripts, such as Devanagari (२३४५) or Tamil (௨௩௪௫), are detected too.

Planned next: bank account numbers, and your own patterns such as policy, proposal or loan numbers.

## Current status (version 0.2, 5 December 2026)

- Detectors: PAN, Aadhaar, GSTIN, passport, Indian mobile, email and IFSC, including PDF and Word separators and the digits of nine Indian scripts. Users choose which run with only or except.
- Tests: 89 in Ruby and 86 in TypeScript, including 68 shared cases. CI runs on Ruby 3.2 to 3.4 and Node 20 to 24.
- Tested end to end on a real LLM (Groq, openai/gpt-oss-120b): 5 of 5 samples passed, 16 of 16 placeholders kept, no real values sent.
- Packages: india_pii_guard on RubyGems and india-pii-guard on npm.
- Repository: github.com/bhushan-naidu/india-pii-guard. Contributions are welcome.

## Roadmap

- **v0.2 (released):** six detectors, choosing detectors by name, examples for any LLM, and the browser playground.
- **v0.3:** bank account numbers (only next to words like "account" or "a/c") and custom patterns such as policy, proposal or loan numbers.
- **v0.4:** passport and voter ID numbers.
- **Later:** the masking layer inside Casefile and Atlas, so customer data stays out of their AI prompts.
