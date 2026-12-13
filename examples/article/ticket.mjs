// Purpose: The complete example from the Medium article "Every GSTIN leaks a PAN": mask a support
//   ticket, send only placeholders to any OpenAI-compatible LLM, and unmask the reply.
//
// Run it (Node 20+), from this folder:
//   npm install
//   node ticket.mjs                     # no model: prints exactly what would be sent
//   LLM_BASE_URL=... LLM_API_KEY=... LLM_MODEL=... node ticket.mjs   # with a real model
//
// Keep this file in step with the article: CI runs it on every pull request.

import { mask, unmask } from "india-pii-guard";

const ticket = `Hi, this is Priya. My EMI was debited twice this month.
PAN ABCPE1234F, Aadhaar 2345 6789 0124, salary account IFSC HDFC0001234.
Please refund the extra amount. Call me on 98765 43210 or mail priya.s@example.com.`;

// 1. Mask: real values stay in `vault`, inside your app.
const { text: safe, vault, counts } = mask(ticket);
console.log("--- What the LLM receives ---\n" + safe);
console.log("\nMasked:", counts);

// No model configured? Stop here: you have already seen exactly what would be sent.
const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL } = process.env;
if (!LLM_BASE_URL || !LLM_MODEL) {
  console.log("\nSet LLM_BASE_URL, LLM_MODEL (and LLM_API_KEY) to call a model.");
  process.exit(0);
}

// 2. Send: any OpenAI-compatible endpoint (Groq, OpenAI, a local Ollama...).
const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${LLM_API_KEY ?? ""}` },
  body: JSON.stringify({
    model: LLM_MODEL,
    messages: [
      { role: "system", content: "You are a support agent at an Indian lender. Write a short reply to the customer. Copy placeholders such as [PAN_1] exactly as written; never invent new ones." },
      { role: "user", content: safe },
    ],
  }),
});
if (!res.ok) throw new Error(`LLM call failed: ${res.status} ${await res.text()}`);
const reply = (await res.json()).choices[0].message.content;

console.log("\n--- What the LLM replied ---\n" + reply);
// 3. Unmask: put the real values back for your agent or customer.
console.log("\n--- What your agent sees ---\n" + unmask(reply, vault));
