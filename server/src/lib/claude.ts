// The AI behind the product builder: Claude, through Anthropic's API.
import Anthropic from "@anthropic-ai/sdk";
import { env } from "../env.js";

let client: Anthropic | undefined;
export function claude() {
  client ??= new Anthropic({ apiKey: env.anthropicApiKey ?? null, baseURL: env.anthropicUrl, maxRetries: 2, timeout: 280_000 });
  return client;
}

// US dollars per million tokens: input, output, reading the cache, writing it. Used for the monthly
// allowance, so update it when BUILDER_MODEL or Anthropic's prices change (https://claude.com/pricing).
type Price = { input: number; output: number; cacheRead: number; cacheWrite: number };
const PRICES: Record<string, Price> = {
  "claude-opus-5-6": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-6": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
};
// A model that isn't listed counts at a high price, so the allowance is never overspent by mistake
const UNKNOWN: Price = { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 };
const SEARCH_MICROS = 10_000; // $10 per 1,000 web searches

export type Tokens = { input: number; output: number; cacheRead: number; cacheWrite: number; searches: number };

type Counts = {
  input_tokens?: number | null; output_tokens?: number | null;
  cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null;
};
const counts = (u: Counts) => ({
  input: u.input_tokens ?? 0, output: u.output_tokens ?? 0,
  cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0,
});
const micros = (model: string, t: Omit<Tokens, "searches">) => {
  const p = PRICES[model] ?? UNKNOWN;
  return t.input * p.input + t.output * p.output + t.cacheRead * p.cacheRead + t.cacheWrite * p.cacheWrite;
};

/** What one answer used and cost, in millionths of a dollar. Counts every model that took part. */
export function costOf(message: Pick<Anthropic.Beta.BetaMessage, "model" | "usage">): Tokens & { costMicros: number } {
  const searches = message.usage.server_tool_use?.web_search_requests ?? 0;
  // iterations lists each attempt when a second model had to step in; the top-level usage has only the last
  const parts = (message.usage.iterations ?? []).map((i) => ({ model: ("model" in i && i.model) || message.model, ...counts(i) }));
  if (!parts.length) parts.push({ model: message.model, ...counts(message.usage) });
  const sum = (key: "input" | "output" | "cacheRead" | "cacheWrite") => parts.reduce((n, p) => n + p[key], 0);
  return {
    input: sum("input"), output: sum("output"), cacheRead: sum("cacheRead"), cacheWrite: sum("cacheWrite"), searches,
    costMicros: Math.ceil(parts.reduce((n, p) => n + micros(p.model, p), 0) + searches * SEARCH_MICROS),
  };
}
