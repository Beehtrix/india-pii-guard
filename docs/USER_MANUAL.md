<!-- Purpose: Step-by-step guide to using the library in an application. -->

# User Manual

## 1. Install

Ruby 3.2 or newer:

```
gem install india_pii_guard
```

Or add it to your Gemfile:

```
gem "india_pii_guard"
```

Node.js 20 or newer:

```
npm install india-pii-guard
```

The packages will be on RubyGems and npm from version 0.2. Until then, Ruby users can install from GitHub:

```
gem "india_pii_guard", github: "bhushan-naidu/india-pii-guard", glob: "ruby/*.gemspec"
```

## 2. Mask and unmask in Ruby

```
require "india_pii_guard"

result = IndiaPiiGuard.mask("PAN ABCPE1234F, Aadhaar 2345 6789 0124")
result.text    # => "PAN [PAN_1], Aadhaar [AADHAAR_1]"
result.counts  # => {"PAN"=>1, "AADHAAR"=>1}

reply = "Verified [PAN_1]."              # what the AI model returned
IndiaPiiGuard.unmask(reply, result.vault)
# => "Verified ABCPE1234F."
```

## 3. Mask and unmask in TypeScript or JavaScript

```
import { mask, unmask } from "india-pii-guard";

const result = mask("PAN ABCPE1234F, Aadhaar 2345 6789 0124");
result.text;    // "PAN [PAN_1], Aadhaar [AADHAAR_1]"
result.counts;  // { PAN: 1, AADHAAR: 1 }

unmask("Verified [PAN_1].", result.vault);
// "Verified ABCPE1234F."
```

CommonJS works too: const { mask, unmask } = require("india-pii-guard").

## 4. Use it with an AI model

The pattern is always the same: mask before the call, unmask after it.

```
result = IndiaPiiGuard.mask(customer_message)
reply  = llm_client.chat(prompt: "Summarise this ticket:\n#{result.text}")
answer = IndiaPiiGuard.unmask(reply, result.vault)
```

Ask the model to keep placeholders unchanged. A line like this in the system prompt helps:

```
Text may contain placeholders such as [PAN_1] or [AADHAAR_1]. Keep them exactly as written.
```

## 5. Conversations and chatbots

Create one vault per conversation and pass it to every mask call. The same PAN then gets the same placeholder in every message.

```
vault = IndiaPiiGuard::Vault.new
IndiaPiiGuard.mask("My PAN is ABCPE1234F", vault: vault).text
# => "My PAN is [PAN_1]"
IndiaPiiGuard.mask("Is ABCPE1234F linked to my loan?", vault: vault).text
# => "Is [PAN_1] linked to my loan?"
```

The same in TypeScript:

```
const vault = new Vault();
mask("My PAN is ABCPE1234F", { vault });
mask("Is ABCPE1234F linked to my loan?", { vault }).text;
// "Is [PAN_1] linked to my loan?"
```

Keep the vault where you keep the conversation: in memory, or in your own encrypted session store. Delete it when the conversation ends.

## 6. Choose which identifiers to mask

By default every detector runs: aadhaar, gstin, pan, phone, email and ifsc. Choose by name, in any case.

Mask only some identifiers:

```
IndiaPiiGuard.mask(text, only: [:pan, :aadhaar])
mask(text, { only: ["pan", "aadhaar"] });
```

Mask everything except some identifiers:

```
IndiaPiiGuard.mask(text, except: [:gstin])
mask(text, { except: ["gstin"] });
```

Set an app-wide default once. In Rails, put it in config/initializers/india_pii_guard.rb. A per-call only or except replaces it for that call.

```
IndiaPiiGuard.configure { |c| c.except = [:gstin] }
```

In TypeScript, create a guard once and reuse it:

```
const guard = createGuard({ except: ["gstin"] });
guard.mask(text);
```

List the available names with IndiaPiiGuard::Detectors.names (Ruby) or DETECTOR_NAMES (TypeScript).

Safety rules:

- **A misspelt name is an error,** with the list of valid names. It is never silently skipped.
- **only and except together are an error,** and so is a choice that leaves no detector.
- **Turning GSTIN off still masks the PAN inside a GSTIN** while PAN is on.

## 7. What you get back

- **text:** the masked text, safe to send.
- **vault:** the placeholder map. Keep it private.
- **counts:** how many of each type were found, for example {"PAN"=>2}. Useful for logs and metrics, because it contains no real values.

## 8. Do and don't

- **Do** mask everything that goes to the model: user messages, documents, tool results and logs.
- **Do** log result.counts if you want metrics. Never log the vault.
- **Do** keep the vault on your server. Never put it in the prompt.
- **Don't** assume everything is caught. Names, addresses and PII written in words are not detected yet.
- **Don't** use real customer numbers in tests or bug reports. Use synthetic values.

## 9. Troubleshooting

- **A number was not masked:** check the format. A PAN needs a valid 4th letter. An Aadhaar number must start with 2 to 9 and pass its checksum. If a real identifier was missed, report it privately (see SECURITY.md) with a synthetic example.
- **A normal number was masked:** open an issue with a synthetic example of the text.
- **A placeholder came back unchanged after unmask:** the AI model changed it (for example to [PAN 1]), or it came from a different vault. Use the same vault, and add the prompt line from section 4.
- **The same value got two placeholders:** two different vaults were used. Pass one vault for the whole conversation.

## 10. Run the tests yourself

```
cd ruby && bundle install && bundle exec rake test
cd js && npm install && npm test
```
