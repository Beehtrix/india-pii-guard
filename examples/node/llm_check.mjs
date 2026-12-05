// Purpose: Real-LLM check: sends realistic synthetic samples through mask -> LLM -> unmask and
//   verifies nothing real was sent and every placeholder survived. Exits non-zero on a failure.
//
// Run from the repository root (library built once with `cd js && npm run build`):
//   node examples/node/llm_check.mjs --llm offline    # offline stand-in: checks the harness itself
//   node examples/node/llm_check.mjs --llm groq       # needs the GROQ_* settings in examples/.env
//   node examples/node/llm_check.mjs --llm claude     # needs Claude credentials
// Every LLM setting comes from environment variables: see examples/README.md.

import { mask, unmask } from "../../js/dist/index.js";
import { ask, describe, loadConfig } from "./llm.mjs";

const SYSTEM_PROMPT =
  "Rewrite the user's message as a short, neutral note for a colleague in the operations team. " +
  "The message contains placeholders such as [PAN_1], [AADHAAR_1] or [PHONE_1]. " +
  "Copy every placeholder into your note exactly as written: same brackets, capitals, underscore and number. " +
  "Do not invent new placeholders and do not guess the values behind them.";

// Synthetic data only. Each sample is shaped like text that broke earlier versions.
const dev = (s) => s.replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d)));
const SAMPLES = [
  ["loan ticket", "Hi, I'm Ravi. Loan stuck. PAN ABCPE1234F, Aadhaar 2345 6789 0124. Call +91 98765 43210 or mail ravi.kumar@example.com."],
  ["invoice", "Invoice to Ravi Traders, GSTIN 27ABCPE1234F1ZB. PAN on record ABCPE1234F. Remit to IFSC SBIN0005943."],
  ["pdf copy", "Applicant Aadhaar: 2345 6789 0124. Co-applicant Aadhaar: 9876 5432 1012. Mobile 0091 98765 43210."],
  ["hindi", `नमस्ते, मेरा आधार ${dev("2345 6789 0124")} है और फ़ोन ${dev("98765 43210")}। PAN: abcpe1234f`],
  ["bank update", "Please change my salary account to IFSC HDFC0001234 and send the letter to priya.s@example.in. Phone 87654 32109."],
];

const TOKEN = /\[[A-Z]+_\d+\]/g;
const GARBLED = /\[(?:PAN|AADHAAR|GSTIN|PHONE|EMAIL|IFSC)[ _-]?\d*\]|\b(?:PAN|AADHAAR|GSTIN|PHONE|EMAIL|IFSC)_\d+\b(?!\])/g;

const config = loadConfig();
console.log(`Model: ${describe(config)}\n`);

let failures = 0;
let leaks = 0;
const rows = [];
for (const [name, text] of SAMPLES) {
  const result = mask(text, config.detectors);
  const values = Object.values(result.vault.toJSON());
  const sent = new Set(result.text.match(TOKEN) ?? []);

  // 1. Nothing real in what leaves the process.
  const leakedInPrompt = values.filter((v) => result.text.includes(v));
  leaks += leakedInPrompt.length;
  const reply = await ask(config, SYSTEM_PROMPT, [{ role: "user", content: result.text }], (m) => `Note: ${m[0].content}`);
  const back = new Set(reply.match(TOKEN) ?? []);

  // 2. Every placeholder came back, 3. none was invented, 4. none was garbled.
  const dropped = [...sent].filter((t) => !back.has(t));
  const invented = [...back].filter((t) => !sent.has(t));
  const garbled = (reply.replace(TOKEN, "").match(GARBLED) ?? []);
  // 5. Unmask restored every value the model kept.
  const restored = unmask(reply, result.vault);
  const unrestored = (restored.match(TOKEN) ?? []).filter((t) => sent.has(t));

  const ok = !leakedInPrompt.length && !dropped.length && !invented.length && !garbled.length && !unrestored.length;
  if (!ok) failures++;
  rows.push({ sample: name, masked: sent.size, kept: sent.size - dropped.length, ok: ok ? "PASS" : "FAIL" });
  console.log(`## ${name}: ${ok ? "PASS" : "FAIL"}`);
  console.log(`   sent:     ${result.text}`);
  console.log(`   reply:    ${reply.replace(/\s+/g, " ").trim()}`);
  if (leakedInPrompt.length) console.log(`   LEAK: real values in the prompt: ${leakedInPrompt.length}`);
  if (dropped.length) console.log(`   dropped:  ${dropped.join(" ")}`);
  if (invented.length) console.log(`   invented: ${invented.join(" ")}`);
  if (garbled.length) console.log(`   garbled:  ${garbled.join(" ")}`);
  console.log("");
}

console.table(rows);
const kept = rows.reduce((a, r) => a + r.kept, 0);
const total = rows.reduce((a, r) => a + r.masked, 0);
console.log(`${rows.length - failures}/${rows.length} samples passed; ${kept}/${total} placeholders kept by the model; ${leaks} real values sent.`);
process.exitCode = failures ? 1 : 0;
