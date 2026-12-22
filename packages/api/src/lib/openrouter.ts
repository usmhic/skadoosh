/**
 * OpenRouter chat completions (OpenAI-compatible). Server-only: OPENROUTER_API_KEY
 * must never reach a client bundle.
 */
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';

export class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly kind: 'not_configured' | 'request_failed',
  ) {
    super(message);
    this.name = 'OpenRouterError';
  }
}

export function isOpenRouterConfigured() {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

/** Sends one system + user turn and returns the reply text. */
export async function completeWithOpenRouter(options: {
  system: string;
  user: string;
  json?: boolean;
}): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new OpenRouterError('OPENROUTER_API_KEY is not configured.', 'not_configured');

  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(process.env.APP_URL ? { 'HTTP-Referer': process.env.APP_URL } : {}),
      'X-Title': 'skaddosh',
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
      messages: [
        { role: 'system', content: options.system },
        { role: 'user', content: options.user },
      ],
      ...(options.json ? { response_format: { type: 'json_object' } } : {}),
    }),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new OpenRouterError(
      `OpenRouter request failed: ${await response.text()}`,
      'request_failed',
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  return payload.choices?.[0]?.message?.content?.trim() ?? '';
}
