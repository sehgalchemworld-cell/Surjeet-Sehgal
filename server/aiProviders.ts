export type AIProviderId = 'gemini' | 'claude' | 'chatgpt';
export type RequestedAIProvider = 'auto' | AIProviderId;

export interface ProviderStatusMap {
  gemini: { configured: boolean; model: string; label: string };
  claude: { configured: boolean; model: string; label: string };
  chatgpt: { configured: boolean; model: string; label: string };
}

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const CLAUDE_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5';
export const CHATGPT_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

export function getProviderStatus(): ProviderStatusMap {
  return {
    gemini: {
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: GEMINI_MODEL,
      label: 'Gemini',
    },
    claude: {
      configured: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
      model: CLAUDE_MODEL,
      label: 'Claude (Anthropic)',
    },
    chatgpt: {
      configured: Boolean(process.env.OPENAI_API_KEY?.trim()),
      model: CHATGPT_MODEL,
      label: 'ChatGPT (OpenAI)',
    },
  };
}

export function normalizeRequestedProvider(value: unknown): RequestedAIProvider {
  if (value === 'gemini' || value === 'claude' || value === 'chatgpt' || value === 'auto') {
    return value;
  }
  return 'auto';
}

export function detectExplicitProviderMention(message: string): AIProviderId | null {
  const lower = message.toLowerCase();
  if (/\b(ask|use|via|with|delegate to)\s+claude\b/.test(lower) || /\bclaude\s+se\b/.test(lower)) {
    return 'claude';
  }
  if (
    /\b(ask|use|via|with|delegate to)\s+(chatgpt|chat gpt|openai|gpt)\b/.test(lower) ||
    /\b(chatgpt|gpt)\s+se\b/.test(lower)
  ) {
    return 'chatgpt';
  }
  if (/\b(ask|use|via|with)\s+gemini\b/.test(lower)) {
    return 'gemini';
  }
  return null;
}

export function resolveProvider(
  requested: RequestedAIProvider,
  message = ''
): { provider: AIProviderId; note?: string } {
  const status = getProviderStatus();

  // Check if the user explicitly asked for Claude or ChatGPT inside their voice/text command
  const mentioned = requested === 'auto' ? detectExplicitProviderMention(message) : null;
  const target: RequestedAIProvider = mentioned ?? requested;

  if (target === 'claude') {
    if (!status.claude.configured) {
      const err = new Error(
        'Claude is not connected yet. Add ANTHROPIC_API_KEY in Settings > Secrets to let NEXT JARVIS run tasks directly through Claude.'
      ) as Error & { status?: number };
      err.status = 503;
      throw err;
    }
    return { provider: 'claude' };
  }

  if (target === 'chatgpt') {
    if (!status.chatgpt.configured) {
      const err = new Error(
        'ChatGPT is not connected yet. Add OPENAI_API_KEY in Settings > Secrets to let NEXT JARVIS run tasks directly through ChatGPT.'
      ) as Error & { status?: number };
      err.status = 503;
      throw err;
    }
    return { provider: 'chatgpt' };
  }

  if (target === 'gemini') {
    return { provider: 'gemini' };
  }

  // Auto mode: smartly use Claude for writing/strategy if connected, ChatGPT for marketing/ideas if connected, otherwise fast Gemini
  const lower = message.toLowerCase();
  if (
    status.claude.configured &&
    /\b(proposal|strategy|report|analyze|analysis|essay|letter|email|rewrite|script)\b/.test(lower)
  ) {
    return { provider: 'claude', note: 'Auto-routed to Claude for writing/analysis' };
  }
  if (
    status.chatgpt.configured &&
    /\b(instagram|caption|ad copy|reel|hook|campaign|marketing|brainstorm|ideas)\b/.test(lower)
  ) {
    return { provider: 'chatgpt', note: 'Auto-routed to ChatGPT for marketing copy' };
  }

  return { provider: 'gemini' };
}

export function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const unfenced = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced) as Record<string, unknown>;
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Model returned an unreadable JSON payload.');
  }
}

export async function callClaudeJson(
  systemInstruction: string,
  userPrompt: string,
  maxTokens = 1024
): Promise<Record<string, unknown>> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'ANTHROPIC_API_KEY is not configured. Add it in Settings > Secrets to connect Claude.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      system: `${systemInstruction}\n\nReturn ONLY a single valid JSON object with no markdown fences or commentary.`,
      messages: [{ role: 'user', content: userPrompt }],
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    content?: Array<{ type?: string; text?: string }>;
    error?: { message?: string };
  };

  if (!response.ok) {
    const err = new Error(
      payload?.error?.message || `Claude API request failed (${response.status}).`
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  const text = payload.content?.find((c) => c.type === 'text')?.text ?? '';
  if (!text) {
    throw new Error('Received an empty response from Claude.');
  }
  return extractJsonObject(text);
}

export async function callChatGPTJson(
  systemInstruction: string,
  userPrompt: string,
  maxTokens = 1024
): Promise<Record<string, unknown>> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'OPENAI_API_KEY is not configured. Add it in Settings > Secrets to connect ChatGPT.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: CHATGPT_MODEL,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `${systemInstruction}\n\nRespond strictly with a single valid JSON object.`,
        },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };

  if (!response.ok) {
    const err = new Error(
      payload?.error?.message || `ChatGPT API request failed (${response.status}).`
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  const text = payload.choices?.[0]?.message?.content ?? '';
  if (!text) {
    throw new Error('Received an empty response from ChatGPT.');
  }
  return extractJsonObject(text);
}

export async function callClaudeText(
  systemInstruction: string,
  userPrompt: string,
  maxTokens = 1200
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'Claude is not connected yet. Add ANTHROPIC_API_KEY in Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      system: systemInstruction,
      messages: [{ role: 'user', content: userPrompt }],
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    content?: Array<{ type?: string; text?: string }>;
    error?: { message?: string };
  };

  if (!response.ok) {
    const err = new Error(
      payload?.error?.message || `Claude API request failed (${response.status}).`
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return (payload.content?.find((c) => c.type === 'text')?.text ?? '').trim();
}

export async function callChatGPTText(
  systemInstruction: string,
  userPrompt: string,
  maxTokens = 1200
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'ChatGPT is not connected yet. Add OPENAI_API_KEY in Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: CHATGPT_MODEL,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };

  if (!response.ok) {
    const err = new Error(
      payload?.error?.message || `ChatGPT API request failed (${response.status}).`
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return (payload.choices?.[0]?.message?.content ?? '').trim();
}
