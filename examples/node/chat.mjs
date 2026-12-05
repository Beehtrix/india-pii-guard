// Purpose: Node example: a two-turn chat that keeps one vault for the whole conversation, so the
//   model only ever sees placeholders and the same value keeps the same placeholder.
//
// Run from the repository root:
//   (cd js && npm install && npm run build)       # build the library once
//   node examples/node/chat.mjs                   # offline: a stand-in model, no account needed
//   (cd examples/node && npm install)             # only for --live
//   node examples/node/chat.mjs --live            # real call to Claude (`ant auth login` or ANTHROPIC_API_KEY)

import { Vault, mask, unmask } from "../../js/dist/index.js"; // after the npm release: from "india-pii-guard"

const SYSTEM_PROMPT =
  "You are a support assistant for a lending company. Answer in one or two sentences. " +
  "Messages may contain placeholders such as [PAN_1] or [PHONE_1]. Keep them exactly as written.";

// Synthetic data only. None of these numbers belong to a real person.
const userTurns = [
  "Hi, my PAN is ABCPE1234F and my number is 98765 43210. Is my KYC complete?",
  "Can you update the number on ABCPE1234F to +91 91234 56789?",
];

async function askClaude(history) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic(); // ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, or an `ant auth login` profile
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // if the model declines, the API retries on a fallback model in the same call
      system: SYSTEM_PROMPT,
      messages: history,
    });
    if (response.stop_reason === "refusal") {
      throw new Error(`The model declined: ${response.stop_details?.explanation ?? "no reason given"}`);
    }
    return response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      throw new Error("No Claude credentials. Run `ant auth login` or set ANTHROPIC_API_KEY, or run without --live.");
    }
    if (error instanceof Anthropic.RateLimitError) throw new Error("Rate limited by the API. Try again in a minute.");
    throw error;
  }
}

// Offline stand-in: answers the way a model would, using only the placeholders it was shown.
function standInModel(history) {
  const tokens = history.at(-1).content.match(/\[[A-Z]+_\d+\]/g) ?? [];
  const pan = tokens.find((t) => t.startsWith("[PAN"));
  const phone = tokens.filter((t) => t.startsWith("[PHONE")).at(-1);
  return history.length === 1
    ? `KYC for ${pan} is complete, and we will reach you on ${phone}.`
    : `Done: the number on ${pan} is now ${phone}.`;
}

const live = process.argv.includes("--live");
const vault = new Vault(); // one vault per conversation
const history = []; // what the model sees: masked text only

for (const turn of userTurns) {
  const masked = mask(turn, { vault }).text;
  history.push({ role: "user", content: masked });
  const reply = live ? await askClaude(history) : standInModel(history);
  history.push({ role: "assistant", content: reply });

  console.log(`User (real):        ${turn}`);
  console.log(`Sent to the model:  ${masked}`);
  console.log(`Model reply:        ${reply}`);
  console.log(`Shown to the user:  ${unmask(reply, vault)}\n`);
}
console.log(`Placeholders in this conversation: ${vault.size} (the vault never leaves this process)`);
