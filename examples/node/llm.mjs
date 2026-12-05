// Purpose: Shared LLM layer for the Node examples: reads which LLM to use and every LLM setting
//   from environment variables (or examples/.env), then calls Claude, Groq, xAI Grok or an
//   offline stand-in behind one ask() function.
//
// The library itself never reads the environment; this file shows how an application can.
// All settings are listed in examples/.env.example.

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// examples/.env is loaded if it exists. Variables already set in the shell win over the file.
const ENV_FILE = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(ENV_FILE) && typeof process.loadEnvFile === "function") process.loadEnvFile(ENV_FILE); // Node 20.12+

const PROVIDERS = ["offline", "claude", "groq", "xai"]; // nothing is chosen for you
const CLAUDE_EFFORTS = ["low", "medium", "high", "xhigh", "max"];

// OpenAI-compatible providers: same request format, different address, key and defaults.
const OPENAI_COMPATIBLE = {
  // baseUrl is each API's official address (override with <PREFIX>_BASE_URL). There is no default model.
  groq: { name: "Groq", prefix: "GROQ", baseUrl: "https://api.groq.com/openai/v1", keyUrl: "console.groq.com/keys" },
  xai: { name: "xAI Grok", prefix: "XAI", baseUrl: "https://api.x.ai/v1", keyUrl: "console.x.ai" },
};

function required(env, name, hint) {
  const value = (env[name] ?? "").trim();
  if (!value) throw new Error(`${name} is required${hint ? ` (${hint})` : ""}. See examples/.env.example.`);
  return value;
}

function int(env, name, { isRequired = false } = {}) {
  if (!env[name]) {
    if (isRequired) required(env, name, "a positive whole number");
    return undefined;
  }
  const n = Number(env[name]);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive whole number (got ${JSON.stringify(env[name])})`);
  return n;
}

function num(env, name) {
  if (!env[name]) return undefined;
  const n = Number(env[name]);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number (got ${JSON.stringify(env[name])})`);
  return n;
}

function oneOf(name, raw, allowed) {
  const value = (raw ?? "").trim().toLowerCase() || undefined;
  if (value !== undefined && !allowed.includes(value)) {
    throw new Error(`${name} must be one of ${allowed.join(", ")} (got ${JSON.stringify(raw)})`);
  }
  return value;
}

function list(env, name) {
  const raw = (env[name] ?? "").trim();
  return raw ? raw.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
}

/**
 * Every setting, from the environment. --llm on the command line overrides PII_GUARD_LLM.
 * Mistakes throw at start-up, so a typo never silently changes which model or detectors run.
 */
export function loadConfig(env = process.env, argv = process.argv) {
  const flag = argv.indexOf("--llm");
  const provider = flag >= 0 ? oneOf("--llm", argv[flag + 1], PROVIDERS) : oneOf("PII_GUARD_LLM", env.PII_GUARD_LLM, PROVIDERS);
  if (!provider) {
    throw new Error(`Choose an LLM: set PII_GUARD_LLM or pass --llm (${PROVIDERS.join(", ")}). See examples/.env.example.`);
  }

  const config = {
    provider,
    timeoutMs: int(env, "LLM_TIMEOUT_MS"), // unset: the HTTP client's own limit
    // Which identifiers to mask, passed straight to mask(): e.g. PII_GUARD_EXCEPT=phone,ifsc
    detectors: { only: list(env, "PII_GUARD_ONLY"), except: list(env, "PII_GUARD_EXCEPT") },
  };

  if (provider === "claude") {
    config.claude = {
      model: required(env, "CLAUDE_MODEL", "for example claude-opus-5-5"),
      maxTokens: int(env, "CLAUDE_MAX_TOKENS", { isRequired: true }),
      effort: oneOf("CLAUDE_EFFORT", env.CLAUDE_EFFORT, CLAUDE_EFFORTS), // unset: not sent
      fallbacks: oneOf("CLAUDE_FALLBACKS", env.CLAUDE_FALLBACKS, ["default", "off"]) ?? "off", // unset: not sent
      // The SDK reads the key and address itself: ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN /
      // an `ant auth login` profile, and ANTHROPIC_BASE_URL.
    };
  }

  const p = OPENAI_COMPATIBLE[provider];
  if (p) {
    config.openai = {
      name: p.name,
      keyName: `${p.prefix}_API_KEY`,
      keyUrl: p.keyUrl,
      apiKey: required(env, `${p.prefix}_API_KEY`, `create one at ${p.keyUrl}`),
      baseUrl: (env[`${p.prefix}_BASE_URL`] || p.baseUrl).replace(/\/+$/, ""),
      model: required(env, `${p.prefix}_MODEL`, "any chat model the provider lists"),
      maxTokens: int(env, `${p.prefix}_MAX_TOKENS`, { isRequired: true }),
      temperature: num(env, `${p.prefix}_TEMPERATURE`), // unset: not sent
      reasoningEffort: env[`${p.prefix}_REASONING_EFFORT`] || undefined, // only sent when set
    };
  }
  return config;
}

/** What will run, without secrets. */
export function describe(config) {
  if (config.claude) {
    const c = config.claude;
    return `Claude ${c.model} (max_tokens ${c.maxTokens}, effort ${c.effort ?? "not set"}, fallbacks ${c.fallbacks})`;
  }
  if (config.openai) {
    const o = config.openai;
    const extras = [`max_completion_tokens ${o.maxTokens}`, `temperature ${o.temperature ?? "not set"}`];
    if (o.reasoningEffort) extras.push(`reasoning_effort ${o.reasoningEffort}`);
    return `${o.name} ${o.model} at ${o.baseUrl} (${extras.join(", ")})`;
  }
  return "offline stand-in (no network)";
}

/** messages: [{ role: "user" | "assistant", content: string }], masked text only. */
export async function ask(config, system, messages, standIn) {
  if (config.claude) return askClaude(config, system, messages);
  if (config.openai) return askOpenAICompatible(config, system, messages);
  return standIn(messages);
}

async function askClaude(config, system, messages) {
  const c = config.claude;
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic(config.timeoutMs ? { timeout: config.timeoutMs } : {});
  const params = { model: c.model, max_tokens: c.maxTokens, system, messages, ...(c.effort && { output_config: { effort: c.effort } }) };
  try {
    const response =
      c.fallbacks === "default"
        ? // If the model declines, the API retries on a fallback model in the same call.
          await client.beta.messages.create({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" })
        : await client.messages.create(params);
    if (response.stop_reason === "refusal") {
      throw new Error(`Claude declined: ${response.stop_details?.explanation ?? "no reason given"}`);
    }
    if (response.stop_reason === "max_tokens") console.warn("(Claude's reply was cut off: raise CLAUDE_MAX_TOKENS.)");
    return response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new Error("No Claude credentials. Run `ant auth login` or set ANTHROPIC_API_KEY.");
    if (error instanceof Anthropic.RateLimitError) throw new Error("Rate limited by the Claude API. Try again in a minute.");
    throw error;
  }
}

async function askOpenAICompatible(config, system, messages, attempt = 1) {
  const o = config.openai;
  const body = {
    model: o.model,
    max_completion_tokens: o.maxTokens,
    messages: [{ role: "system", content: system }, ...messages],
    ...(o.temperature !== undefined && { temperature: o.temperature }),
    ...(o.reasoningEffort && { reasoning_effort: o.reasoningEffort }),
  };
  const response = await fetch(`${o.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${o.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...(config.timeoutMs && { signal: AbortSignal.timeout(config.timeoutMs) }),
  });
  if (response.status === 429 && attempt === 1) {
    // Free tiers allow only a few requests a minute: wait as long as the API asks, once.
    const wait = Math.min(Number(response.headers.get("retry-after")) || 10, 60);
    console.warn(`(${o.name} rate limit reached; retrying in ${wait}s.)`);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return askOpenAICompatible(config, system, messages, 2);
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error(`${o.name} rejected the key (HTTP ${response.status}). Check ${o.keyName}.`);
  }
  if (response.status === 429) throw new Error(`${o.name} rate limit reached again. Wait a minute and retry.`);
  if (!response.ok) throw new Error(`${o.name} error HTTP ${response.status}: ${await response.text()}`);
  const choice = (await response.json()).choices?.[0];
  if (choice?.finish_reason === "length") console.warn(`(${o.name}'s reply was cut off: raise ${o.keyName.replace("API_KEY", "MAX_TOKENS")}.)`);
  return choice?.message?.content ?? "";
}
