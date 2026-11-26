/**
 * Server-side AI model helper for NutriCare.
 *
 * Base44 originally exposed an OpenAI-compatible gateway via
 * `base44.asServiceRole.aiGateway.connection()` and TanStack AI's
 * `openaiCompatibleText`. That host is gone here, so this module reads
 * OpenAI-compatible settings from env instead.
 *
 * Required: OPENAI_API_KEY (or AI_GATEWAY_API_KEY)
 * Optional: OPENAI_BASE_URL / AI_GATEWAY_BASE_URL (defaults to OpenAI)
 * Optional: AI_MODEL (defaults to "gpt-4o-mini"; Base44 used "automatic")
 *
 * Call only from server code after authenticating the user. When AI chat
 * routes are ported, wrap this connection with the chosen SDK adapter.
 */

export type AiGatewayConnection = {
  model: string;
  name: string;
  baseURL: string;
  apiKey: string;
  defaultHeaders: Record<string, string>;
};

export function getAiGatewayConnection(
  model = process.env.AI_MODEL || "gpt-4o-mini",
): AiGatewayConnection {
  const apiKey =
    process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY || "";
  const baseURL =
    process.env.AI_GATEWAY_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    "https://api.openai.com/v1";

  if (!apiKey) {
    throw new Error(
      "AI is not configured. Set OPENAI_API_KEY (or AI_GATEWAY_API_KEY) in the server env.",
    );
  }

  return {
    model,
    name: "nutricare",
    baseURL: baseURL.replace(/\/$/, ""),
    apiKey,
    defaultHeaders: {},
  };
}

/** @deprecated Prefer getAiGatewayConnection — kept for Base44 call-site shape. */
export function gatewayModel(
  _context?: unknown,
  model = process.env.AI_MODEL || "gpt-4o-mini",
) {
  return getAiGatewayConnection(model);
}
