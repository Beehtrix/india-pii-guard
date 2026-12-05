<!-- Purpose: How to run the examples, and what each one shows. -->

# Examples

Each example masks synthetic customer text, sends **only the masked text** to an LLM, and puts the real values back into the reply. They run offline by default with a stand-in model, so you can try them without an account. Add `--live` to call Claude.

| Example | Shows |
|---|---|
| [`ruby/summarize_ticket.rb`](ruby/summarize_ticket.rb) | One request: mask a support ticket, summarise it, unmask the summary |
| [`node/chat.mjs`](node/chat.mjs) | A conversation: one vault for every turn, so the same PAN or phone number keeps the same placeholder |

## Run

From the repository root:

```bash
# Ruby
ruby examples/ruby/summarize_ticket.rb

# Node (build the library once)
(cd js && npm install && npm run build)
node examples/node/chat.mjs
```

## Run against Claude

```bash
ant auth login            # or: export ANTHROPIC_API_KEY=...
gem install anthropic && ruby examples/ruby/summarize_ticket.rb --live
(cd examples/node && npm install) && node examples/node/chat.mjs --live
```

The live runs use `claude-opus-5-5`. The Node example turns on server-side refusal fallbacks (`fallbacks: "default"`), so if the model declines, the API retries on a fallback model in the same call.

In every run, read the "sent to the model" lines: no PAN, Aadhaar, phone, email, IFSC or GSTIN ever leaves your machine.
