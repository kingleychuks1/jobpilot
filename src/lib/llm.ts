/**
 * One place for text generation.
 *
 * Two providers:
 *  - FreeLLMAPI (self-hosted router over free model tiers, OpenAI-compatible /v1)
 *  - Anthropic Claude (paid, best quality)
 *
 * "auto" tries FreeLLMAPI first when it is configured and falls back to Claude if it
 * is unreachable, slow or returns an error. "anthropic" always uses Claude (for a final
 * pass on anything you will actually send).
 *
 * Env:
 *   FREELLM_BASE_URL   e.g. http://localhost:3001/v1 (leave empty to turn it off)
 *   FREELLM_API_KEY    the unified "freellmapi-..." key from its Keys page
 *   FREELLM_MODEL      optional, default "auto:smart"
 *   ANTHROPIC_API_KEY  Claude key (used for fallback and final passes)
 *   ANTHROPIC_MODEL    optional
 */

export type Provider = "auto" | "anthropic" | "free";

export interface CompleteInput {
  system: string;
  user: string;
  maxTokens: number;
  timeoutMs?: number;
  provider?: Provider;
}

export interface CompleteResult {
  text: string;
  provider: "freellm" | "anthropic";
  model: string;
}

export class LlmError extends Error {}

export function freeConfigured(): boolean {
  return !!(process.env.FREELLM_BASE_URL && process.env.FREELLM_API_KEY);
}

export function anthropicConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

async function viaFree(input: CompleteInput): Promise<CompleteResult> {
  const base = process.env.FREELLM_BASE_URL!.replace(/\/+$/, "");
  const model = process.env.FREELLM_MODEL || "auto:smart";
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.FREELLM_API_KEY}` },
    body: JSON.stringify({
      model,
      max_tokens: input.maxTokens,
      messages: [
        { role: "system", content: input.system },
        { role: "user", content: input.user },
      ],
    }),
    // Free models can queue; keep this shorter than the Claude timeout so fallback still fits.
    signal: AbortSignal.timeout(Math.min(input.timeoutMs ?? 90_000, 60_000)),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new LlmError(`FreeLLMAPI error ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as { model?: string; choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? "";
  if (!text.trim()) throw new LlmError("FreeLLMAPI returned an empty answer.");
  return { text, provider: "freellm", model: data.model || model };
}

async function viaAnthropic(input: CompleteInput): Promise<CompleteResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new LlmError("ANTHROPIC_API_KEY is not set. Add it to your environment variables.");
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model,
      max_tokens: input.maxTokens,
      system: input.system,
      messages: [{ role: "user", content: input.user }],
    }),
    signal: AbortSignal.timeout(input.timeoutMs ?? 90_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new LlmError(`Anthropic API error ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  const text = data.content.filter((c) => c.type === "text").map((c) => c.text || "").join("");
  return { text, provider: "anthropic", model };
}

/**
 * Generate text. With provider "auto", FreeLLMAPI is tried first (if configured) and
 * Claude is the fallback. `accept` can reject an answer (e.g. not valid JSON) so the
 * fallback runs instead of returning something unusable.
 */
export async function complete(input: CompleteInput, accept: (text: string) => boolean = () => true): Promise<CompleteResult> {
  const provider = input.provider ?? "auto";
  if (provider === "anthropic") return viaAnthropic(input);

  if (freeConfigured()) {
    try {
      const out = await viaFree(input);
      if (accept(out.text)) return out;
      console.warn("[llm] free model answer rejected, falling back to Claude");
    } catch (e) {
      console.warn("[llm] free model failed, falling back to Claude:", (e as Error).message);
      if (provider === "free") throw e;
    }
  } else if (provider === "free") {
    throw new LlmError("FreeLLMAPI is not set up. Add FREELLM_BASE_URL and FREELLM_API_KEY.");
  }
  if (provider === "free") throw new LlmError("The free model's answer was not usable. Try again or use Claude.");
  return viaAnthropic(input);
}
