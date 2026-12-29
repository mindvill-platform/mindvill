// OpenAI, used by the AI product builder: the client, and what each answer costs us.
import OpenAI from "openai";
import { env } from "../env.js";

let client: OpenAI | undefined;
export function openai() {
  if (!env.openaiApiKey) throw new Error("OPENAI_API_KEY is not set");
  return (client ??= new OpenAI({ apiKey: env.openaiApiKey, baseURL: env.openaiUrl }));
}

// US dollars for a million tokens, checked 29 December 2026. These count against each creator's
// allowance, so update them when BUILDER_MODEL or OpenAI's prices change
// (https://developers.openai.com/api/docs/pricing).
const PRICES: Record<string, { input: number; cacheRead: number; cacheWrite: number; output: number }> = {
  "gpt-6.3-astra": { input: 8, cacheRead: 0.4, cacheWrite: 10, output: 40 },
  "gpt-6.2-sol": { input: 2, cacheRead: 0.1, cacheWrite: 2.5, output: 10 },
  "gpt-6.1-terra": { input: 1, cacheRead: 0.05, cacheWrite: 1.25, output: 5 },
  "gpt-6-luna": { input: 0.1, cacheRead: 0.01, cacheWrite: 0.125, output: 0.5 },
};
// A model that isn't listed counts at a high price, so the allowance is never overspent by mistake
const UNKNOWN = { input: 10, cacheRead: 1, cacheWrite: 12.5, output: 50 };
const SEARCH_MICROS = 10_000; // $10 for 1,000 web searches; what they find is billed as input
const LONG_CONTEXT = 272_000; // above this much input, the whole request costs more

export type Usage = { input: number; cacheRead: number; cacheWrite: number; output: number; searches: number };

/** What one answer cost, in millionths of a dollar. input leaves out what was read from or written to the cache. */
export function costMicros(model: string, u: Usage): number {
  const price = PRICES[model] ?? UNKNOWN;
  const long = u.input + u.cacheRead + u.cacheWrite > LONG_CONTEXT;
  const input = u.input * price.input + u.cacheRead * price.cacheRead + u.cacheWrite * price.cacheWrite;
  return Math.ceil(input * (long ? 2 : 1) + u.output * price.output * (long ? 1.5 : 1) + u.searches * SEARCH_MICROS);
}

export function usageOf(response: OpenAI.Responses.Response): Usage {
  const usage = response.usage;
  const cacheRead = usage?.input_tokens_details.cached_tokens ?? 0;
  const cacheWrite = usage?.input_tokens_details.cache_write_tokens ?? 0;
  return {
    input: (usage?.input_tokens ?? 0) - cacheRead - cacheWrite, cacheRead, cacheWrite, output: usage?.output_tokens ?? 0,
    searches: response.output.filter((item) => item.type === "web_search_call" && item.action?.type === "search").length,
  };
}
