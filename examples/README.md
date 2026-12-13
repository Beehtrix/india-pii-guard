<!-- Purpose: How to run the examples, configure the LLM through environment variables, and test against a real model. -->

# Examples

Each example masks synthetic customer text, sends **only the masked text** to an LLM, and puts the real values back into the reply. They run offline by default with a stand-in model, so you can try them without an account.

| File | Shows |
|---|---|
| [`ruby/summarize_ticket.rb`](ruby/summarize_ticket.rb) | One request: mask a support ticket, summarise it, unmask the summary |
| [`node/chat.mjs`](node/chat.mjs) | A conversation: one vault for every turn, so the same PAN or phone number keeps the same placeholder |
| [`node/llm_check.mjs`](node/llm_check.mjs) | **Real-LLM check:** sends 5 realistic samples through a real model and verifies that no real value was sent and every placeholder came back. Exits with an error if one did not |
| [`node/llm.mjs`](node/llm.mjs) | The LLM layer the Node examples share: reads every setting from the environment |
| [`article/`](article/) | The complete example from the Medium article, in Node and Ruby: installs the library from npm or RubyGems and works with any OpenAI-compatible API. Run it with no settings to see exactly what would be sent. Its own run steps are at the top of each file |

## Run offline

From the repository root. `--llm offline` uses a stand-in model, so no account is needed:

```bash
ruby examples/ruby/summarize_ticket.rb --llm offline
(cd js && npm install && npm run build)   # once, for the Node examples
node examples/node/chat.mjs --llm offline
node examples/node/llm_check.mjs --llm offline
```

## Run against a real LLM

Nothing is chosen for you: there is no default LLM and no default model.

1. Copy the settings template. `examples/.env` is git-ignored, so your key stays on your machine.

   ```bash
   cp examples/.env.example examples/.env
   ```

2. In `examples/.env`, set `PII_GUARD_LLM` and the required settings for that LLM (table below).
3. Run any example. `--llm` overrides `PII_GUARD_LLM` for one run.

## Settings

Every setting is an environment variable, read from your shell or from `examples/.env`; the shell wins. A missing or wrong value stops the example at start-up with a clear message. Optional settings are sent to the API only when you set them.

The library never reads the environment itself: your application reads its own configuration and passes it in, as [`node/llm.mjs`](node/llm.mjs) and the Ruby example do.

| Variable | Required | Meaning |
|---|---|---|
| `PII_GUARD_LLM` | **yes** | `offline`, `claude`, `groq` or `xai` |
| `PII_GUARD_ONLY` / `PII_GUARD_EXCEPT` | no | Comma-separated detector names to mask only, or to skip: `aadhaar, gstin, pan, passport, phone, email, ifsc`. Empty: mask everything |
| `LLM_TIMEOUT_MS` | no | How long to wait for one reply. Empty: the HTTP client's own limit |
| **Claude** | | |
| `ANTHROPIC_API_KEY` | **yes**, or `ant auth login` | Leave unset (not empty) to use the sign-in |
| `CLAUDE_MODEL` | **yes** | For example `claude-opus-5-5` |
| `CLAUDE_MAX_TOKENS` | **yes** | Longest reply, in tokens |
| `CLAUDE_EFFORT` | no | `low`, `medium`, `high`, `xhigh` or `max` |
| `CLAUDE_FALLBACKS` | no | Node only. `default`: retry a declined request on a fallback model |
| **Groq** ([key](https://console.groq.com/keys), [models](https://console.groq.com/docs/models)) | | |
| `GROQ_API_KEY` | **yes** | |
| `GROQ_MODEL` | **yes** | Any Groq chat model |
| `GROQ_MAX_TOKENS` | **yes** | Sent as `max_completion_tokens` |
| `GROQ_TEMPERATURE`, `GROQ_REASONING_EFFORT`, `GROQ_BASE_URL` | no | Base URL: for a proxy or gateway; the official address is used otherwise |
| **xAI Grok** ([key](https://console.x.ai), [models](https://docs.x.ai/docs/models)) | | |
| `XAI_API_KEY`, `XAI_MODEL`, `XAI_MAX_TOKENS` | **yes** | Same meaning as for Groq |
| `XAI_TEMPERATURE`, `XAI_REASONING_EFFORT`, `XAI_BASE_URL` | no | |

On a rate limit (common on free tiers), the examples wait as long as the API asks, up to 60 seconds, and retry once.

In every run, read the "sent" lines: no PAN, Aadhaar, phone, email, IFSC or GSTIN ever leaves your machine.
