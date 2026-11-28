// Purpose: Remembers which placeholder stands for which real value, and puts real values back on
//   unmask.

import type { Match } from "./detectors.js";

const TOKEN = /\[[A-Z]+_\d+\]/g;

/**
 * Remembers which placeholder stands for which real value.
 * It never leaves your process: only the masked text goes to the LLM.
 * Reuse one vault across a conversation so the same value keeps the same placeholder.
 */
export class Vault {
  private tokenByKey = new Map<string, string>();
  private valueByToken = new Map<string, string>();
  private counters = new Map<string, number>();

  tokenFor(match: Match): string {
    const key = `${match.type}\u0000${match.key}`;
    const existing = this.tokenByKey.get(key);
    if (existing) return existing;

    const n = (this.counters.get(match.type) ?? 0) + 1;
    this.counters.set(match.type, n);
    const token = `[${match.type}_${n}]`;
    this.tokenByKey.set(key, token);
    this.valueByToken.set(token, match.value);
    return token;
  }

  /** Put real values back. Unknown placeholders are left as they are. */
  restore(text: string): string {
    return text.replace(TOKEN, (token) => this.valueByToken.get(token) ?? token);
  }

  get size(): number {
    return this.valueByToken.size;
  }

  toJSON(): Record<string, string> {
    return Object.fromEntries(this.valueByToken);
  }
}
