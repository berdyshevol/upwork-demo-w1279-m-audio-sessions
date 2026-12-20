import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogle } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { APICallError, generateText } from 'ai';
import { PROVIDERS, type Byok } from './byok';

/* Runs in the browser. The visitor's key goes straight to their provider and
   never touches this app's server. */
function modelFor({ provider, apiKey, model }: Byok) {
  switch (provider) {
    case 'anthropic':
      // Anthropic only answers browser (CORS) calls that opt in with this header.
      return createAnthropic({ apiKey, headers: { 'anthropic-dangerous-direct-browser-access': 'true' } })(model);
    case 'openai':
      return createOpenAI({ apiKey })(model);
    case 'google':
      return createGoogle({ apiKey })(model);
    default:
      throw new Error('Unknown provider');
  }
}

export async function ask(byok: Byok, prompt: string, signal: AbortSignal): Promise<string> {
  const { text } = await generateText({ model: modelFor(byok), prompt, maxRetries: 1, abortSignal: signal });
  return text;
}

/** A sentence for the visitor. Never echoes the raw provider error, which can contain key fragments. */
export function explain(error: unknown, byok: Byok): string {
  const who = byok.provider === 'mock' ? 'The mock model' : PROVIDERS[byok.provider].label;
  const cause = (error as { lastError?: unknown })?.lastError ?? error;
  const status = APICallError.isInstance(cause) ? cause.statusCode : undefined;
  const body = APICallError.isInstance(cause) ? cause.responseBody ?? '' : '';
  if (status === 401 || status === 403 || /api key not valid/i.test(body)) return `${who} rejected the API key. Check it in Settings.`;
  if (status === 404) return `${who} has no model called ${byok.model} for this key. Pick another in Settings.`;
  if (status === 429) return `${who} is limiting this key or it is out of credit. Try again shortly.`;
  return `${who} did not answer. Try again, or pick another model in Settings.`;
}
