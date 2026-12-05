// Purpose: Node example: a two-turn chat that keeps one vault for the whole conversation, so the
//   model only ever sees placeholders and the same value keeps the same placeholder.
//
// Run from the repository root:
//   (cd js && npm install && npm run build)       # build the library once
//   node examples/node/chat.mjs --llm offline     # offline stand-in, no account needed
//   node examples/node/chat.mjs --llm groq        # needs the GROQ_* settings in examples/.env
//   node examples/node/chat.mjs --llm claude      # needs `(cd examples/node && npm install)` and Claude credentials
// Every LLM setting comes from environment variables: see examples/README.md.

import { Vault, mask, unmask } from "../../js/dist/index.js"; // after the npm release: from "india-pii-guard"
import { ask, describe, loadConfig } from "./llm.mjs";

const SYSTEM_PROMPT =
  "You are a support assistant for a lending company. Answer in one or two sentences. " +
  "Messages may contain placeholders such as [PAN_1] or [PHONE_1]. Keep them exactly as written.";

// Synthetic data only. None of these numbers belong to a real person.
const userTurns = [
  "Hi, my PAN is ABCPE1234F and my number is 98765 43210. Is my KYC complete?",
  "Can you update the number on ABCPE1234F to +91 91234 56789?",
];

// Offline stand-in: answers the way a model would, using only the placeholders it was shown.
function standInModel(history) {
  const tokens = history.at(-1).content.match(/\[[A-Z]+_\d+\]/g) ?? [];
  const pan = tokens.find((t) => t.startsWith("[PAN"));
  const phone = tokens.filter((t) => t.startsWith("[PHONE")).at(-1);
  return history.length === 1
    ? `KYC for ${pan} is complete, and we will reach you on ${phone}.`
    : `Done: the number on ${pan} is now ${phone}.`;
}

const config = loadConfig();
console.log(`Model: ${describe(config)}\n`);
const vault = new Vault(); // one vault per conversation
const history = []; // what the model sees: masked text only

for (const turn of userTurns) {
  const masked = mask(turn, { vault, ...config.detectors }).text;
  history.push({ role: "user", content: masked });
  const reply = await ask(config, SYSTEM_PROMPT, history, standInModel);
  history.push({ role: "assistant", content: reply });

  console.log(`User (real):        ${turn}`);
  console.log(`Sent to the model:  ${masked}`);
  console.log(`Model reply:        ${reply}`);
  console.log(`Shown to the user:  ${unmask(reply, vault)}\n`);
}
console.log(`Placeholders in this conversation: ${vault.size} (the vault never leaves this process)`);
