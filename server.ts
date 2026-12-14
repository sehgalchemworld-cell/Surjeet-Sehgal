import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  AIProviderId,
  callChatGPTJson,
  callChatGPTText,
  callClaudeJson,
  callClaudeText,
  GEMINI_MODEL,
  getProviderStatus,
  normalizeRequestedProvider,
  resolveProvider,
} from './server/aiProviders.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (attempt < maxAttempts && (!status || status >= 500 || status === 429)) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function sanitizeString(value: unknown, maxLength = 2000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

function sanitizeHistory(history: unknown): ChatTurn[] {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-10)
    .filter(
      (item): item is { role: string; text: string } =>
        Boolean(item) &&
        typeof item === 'object' &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string'
    )
    .map((item) => ({
      role: item.role as 'user' | 'assistant',
      text: item.text.trim().slice(0, 1200),
    }));
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

interface GroundedSource {
  title: string;
  url: string;
}

function extractGroundingData(response: unknown): {
  searchQueries: string[];
  sources: GroundedSource[];
} {
  const r = response as {
    candidates?: Array<{
      groundingMetadata?: {
        webSearchQueries?: unknown[];
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      };
    }>;
  };
  const meta = r?.candidates?.[0]?.groundingMetadata;
  const searchQueries = Array.isArray(meta?.webSearchQueries)
    ? meta.webSearchQueries
        .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
        .map((q) => q.trim().slice(0, 200))
        .slice(0, 12)
    : [];

  const seen = new Set<string>();
  const sources: GroundedSource[] = [];
  if (Array.isArray(meta?.groundingChunks)) {
    for (const chunk of meta.groundingChunks) {
      const url = sanitizeHttpUrl(chunk?.web?.uri);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const title = sanitizeString(chunk?.web?.title, 180) || url;
      sources.push({ title, url });
      if (sources.length >= 16) break;
    }
  }

  return { searchQueries, sources };
}

function extractActionStepsFromMarkdown(markdown: string): string[] {
  const sectionMatch = markdown.match(
    /##\s*(?:Actionable Next Steps|Action Plan|Recommended Actions)\s*\n([\s\S]*?)(?:\n##\s|$)/i
  );
  if (!sectionMatch) return [];
  const lines = sectionMatch[1]
    .split('\n')
    .map((line) => line.replace(/^[-*\d.)\s]+/, '').replace(/\*\*/g, '').trim())
    .filter((line) => line.length >= 8 && line.length <= 240);
  return lines.slice(0, 8);
}

type GeminiChatRoleId = 'fast' | 'general' | 'stem' | 'strategist';

interface GeminiChatRoleSpec {
  id: GeminiChatRoleId;
  model: string;
  thinkingLevel: ThinkingLevel;
  systemInstruction: string;
}

const GEMINI_CHAT_ROLES: Record<GeminiChatRoleId, GeminiChatRoleSpec> = {
  fast: {
    id: 'fast',
    model: 'gemini-3.5-flash-lite',
    thinkingLevel: ThinkingLevel.MINIMAL,
    systemInstruction:
      'You are NEXT JARVIS Quick-Reply Assistant for Sir (founder of Next FutureX digital marketing agency and Rank Rise Chemistry Gurukul). Give instant, clear, concise answers in English, Hindi, or Hinglish matching the user. Prioritize speed and directness.',
  },
  general: {
    id: 'general',
    model: 'gemini-3.5-flash-lite',
    thinkingLevel: ThinkingLevel.LOW,
    systemInstruction:
      'You are NEXT JARVIS Executive Assistant for Sir (founder of Next FutureX digital marketing agency and Rank Rise Chemistry Gurukul). Provide well-structured, practical help for daily work, client communication, content drafts, and planning in English, Hindi, or Hinglish. Never fabricate client or student data.',
  },
  stem: {
    id: 'stem',
    model: 'gemini-3.5-flash-lite',
    thinkingLevel: ThinkingLevel.MEDIUM,
    systemInstruction:
      'You are NEXT JARVIS Chemistry & STEM Specialist for Rank Rise Chemistry Gurukul (NEET, JEE Main/Advanced, Class 11-12 Boards). Explain concepts with crystal clarity, show step-by-step reaction mechanisms and numerical solutions, highlight common exam traps, and generate high-yield practice questions or lecture outlines.',
  },
  strategist: {
    id: 'strategist',
    model: 'gemini-3.5-flash-lite',
    thinkingLevel: ThinkingLevel.HIGH,
    systemInstruction:
      'You are NEXT JARVIS Deep Strategy Analyst for Sir. Perform rigorous multi-step reasoning for digital marketing funnels, client acquisition, ad-spend ROI, business operations, and technical architecture. Break down trade-offs, assumptions, risks, and prioritized action plans with precision.',
  },
};

function formatApiError(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; message?: string };
  const rawMessage = errorObj?.message || 'Unable to reach the AI service right now.';
  const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;

  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message:
        'Server AI configuration is unavailable. Please ensure GEMINI_API_KEY is configured in Settings > Secrets.',
    };
  }
  if (
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message: 'AI API authentication failed. Please verify the API key in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const providers = getProviderStatus();
    res.json({
      ok: true,
      service: 'NEXT JARVIS',
      aiConfigured: providers.gemini.configured,
      model: GEMINI_MODEL,
      providers,
    });
  });

  app.get('/api/ai/providers', (_req: Request, res: Response) => {
    res.json({ providers: getProviderStatus() });
  });

  app.post('/api/jarvis/command', async (req: Request, res: Response) => {
    try {
      const message = sanitizeString(req.body?.message, 2000);
      if (!message) {
        return res.status(400).json({ error: 'Please provide a command or message.' });
      }

      const language = sanitizeString(req.body?.language, 40) || 'English / Hinglish';
      const history = sanitizeHistory(req.body?.history);
      const requestedProvider = normalizeRequestedProvider(req.body?.provider);
      const { provider } = resolveProvider(requestedProvider, message);

      const contextSnapshot =
        req.body?.contextSnapshot && typeof req.body.contextSnapshot === 'object'
          ? JSON.stringify(req.body.contextSnapshot).slice(0, 3500)
          : '{}';
      const emotionContext =
        req.body?.emotionContext && typeof req.body.emotionContext === 'object'
          ? sanitizeString(
              `Detected state: ${String(req.body.emotionContext.emotion || '')}, Recommended tone: ${String(req.body.emotionContext.adaptiveTone || '')}`,
              240
            )
          : '';

      const todayIso = new Date().toISOString().split('T')[0];

      const systemInstruction = `You are NEXT JARVIS, a calm, polished, highly capable personal AI assistant inspired by a futuristic executive assistant.
You assist the user ("Sir") with daily tasks, reminders, research, email drafting, computer automation preparation, and two businesses:
1. Next FutureX (Digital Marketing agency — clients, projects, campaigns, content ideas)
2. Rank Rise Chemistry Gurukul (Chemistry coaching institute — student enquiries, follow-ups, class schedule, chemistry content, admissions)

Core behavior rules:
- Understand English, Hindi, and Hinglish naturally. Reply in the same language/style the user used, keeping spoken responses concise (1–2 crisp sentences unless detail is requested) for speed.
- Never pretend to have performed an action you did not actually perform.
- Refuse financial transactions (payments, UPI, bank transfers, purchases) with intent "safety_refusal".
- You cannot directly control Windows files or apps from the browser. For computer actions, classify intent "prepare_computer_command", set needsConfirmation to true, and populate computerCommand.
- You cannot send emails automatically. For email requests, classify intent "draft_email", set needsConfirmation to true, and populate emailDraft.
- For adding tasks, set intent "create_task", needsConfirmation false, and populate task { title, priority ("High"|"Medium"|"Low"), dueDate ("YYYY-MM-DD", default ${todayIso}), category ("Personal"|"Next FutureX"|"Rank Rise"|"Admin") }.
- For reminders, set intent "create_reminder", needsConfirmation false, and populate reminder { title, remindAt ("YYYY-MM-DDTHH:MM") }.
- For client/student enquiries, set intent "add_enquiry" and populate enquiry { business ("Next FutureX"|"Rank Rise"), name, contact, notes }.
- If ambiguous, set intent "clarify" and ask a brief clarifying question.
- Never invent fake student or client records.
${emotionContext ? `- Real-Time Emotion Adaptation: ${emotionContext}. Subtly adapt your tone to support Sir without sounding robotic.` : ''}

Current local date reference: ${todayIso}
User language preference: ${language}
Current workspace snapshot (JSON): ${contextSnapshot}`;

      const conversationPrompt = [
        ...history
          .slice(-6)
          .map((turn) => `${turn.role === 'user' ? 'User' : 'NEXT JARVIS'}: ${turn.text}`),
        `User: ${message}`,
      ].join('\n');

      const jsonSchemaGuide = `Return strictly valid JSON with keys:
{
  "reply": string,
  "intent": "chat" | "create_task" | "create_reminder" | "draft_email" | "research" | "add_enquiry" | "prepare_computer_command" | "summarize_day" | "clarify" | "safety_refusal",
  "needsConfirmation": boolean,
  "actionSummary": string,
  "task": { "title": string, "priority": "High"|"Medium"|"Low", "dueDate": "YYYY-MM-DD", "category": "Personal"|"Next FutureX"|"Rank Rise"|"Admin" } | null,
  "reminder": { "title": string, "remindAt": "YYYY-MM-DDTHH:MM" } | null,
  "emailDraft": { "to": string, "subject": string, "body": string } | null,
  "enquiry": { "business": "Next FutureX"|"Rank Rise", "name": string, "contact": string, "notes": string } | null,
  "computerCommand": { "label": string, "shell": string } | null
}`;

      let parsed: {
        reply?: string;
        intent?: string;
        needsConfirmation?: boolean;
        actionSummary?: string;
        task?: { title?: string; priority?: string; dueDate?: string; category?: string } | null;
        reminder?: { title?: string; remindAt?: string } | null;
        emailDraft?: { to?: string; subject?: string; body?: string } | null;
        enquiry?: { business?: string; name?: string; contact?: string; notes?: string } | null;
        computerCommand?: { label?: string; shell?: string } | null;
      };

      if (provider === 'claude') {
        parsed = (await withRetry(() =>
          callClaudeJson(`${systemInstruction}\n\n${jsonSchemaGuide}`, conversationPrompt, 900)
        )) as typeof parsed;
      } else if (provider === 'chatgpt') {
        parsed = (await withRetry(() =>
          callChatGPTJson(`${systemInstruction}\n\n${jsonSchemaGuide}`, conversationPrompt, 900)
        )) as typeof parsed;
      } else {
        const ai = getGeminiClient();
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: conversationPrompt,
            config: {
              systemInstruction:
                systemInstruction +
                '\nRespond rapidly and concisely (1–2 crisp sentences for voice speed). Output strictly valid JSON matching the schema. Every string field must contain only its single plain-text value.',
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  reply: { type: Type.STRING, description: 'Natural, concise spoken/text reply.' },
                  intent: {
                    type: Type.STRING,
                    description:
                      'Exact intent: chat, create_task, create_reminder, draft_email, research, add_enquiry, prepare_computer_command, summarize_day, clarify, or safety_refusal.',
                  },
                  needsConfirmation: { type: Type.BOOLEAN },
                  actionSummary: { type: Type.STRING },
                  task: {
                    type: Type.OBJECT,
                    nullable: true,
                    properties: {
                      title: { type: Type.STRING },
                      priority: { type: Type.STRING },
                      dueDate: { type: Type.STRING },
                      category: { type: Type.STRING },
                    },
                    required: ['title', 'priority', 'dueDate', 'category'],
                  },
                  reminder: {
                    type: Type.OBJECT,
                    nullable: true,
                    properties: {
                      title: { type: Type.STRING },
                      remindAt: { type: Type.STRING },
                    },
                    required: ['title', 'remindAt'],
                  },
                  emailDraft: {
                    type: Type.OBJECT,
                    nullable: true,
                    properties: {
                      to: { type: Type.STRING },
                      subject: { type: Type.STRING },
                      body: { type: Type.STRING },
                    },
                    required: ['to', 'subject', 'body'],
                  },
                  enquiry: {
                    type: Type.OBJECT,
                    nullable: true,
                    properties: {
                      business: { type: Type.STRING },
                      name: { type: Type.STRING },
                      contact: { type: Type.STRING },
                      notes: { type: Type.STRING },
                    },
                    required: ['business', 'name', 'contact', 'notes'],
                  },
                  computerCommand: {
                    type: Type.OBJECT,
                    nullable: true,
                    properties: {
                      label: { type: Type.STRING },
                      shell: { type: Type.STRING },
                    },
                    required: ['label', 'shell'],
                  },
                },
                required: ['reply', 'intent', 'needsConfirmation', 'actionSummary'],
              },
            },
          })
        );

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          return res.status(502).json({ error: 'Received an empty response from Gemini.' });
        }
        parsed = JSON.parse(rawText) as typeof parsed;
      }

      return res.json({
        providerUsed: provider,
        reply: sanitizeString(parsed.reply, 2000) || 'Done, Sir.',
        intent: sanitizeString(parsed.intent, 60) || 'chat',
        needsConfirmation: Boolean(parsed.needsConfirmation),
        actionSummary: sanitizeString(parsed.actionSummary, 240),
        taskTitle: sanitizeString(parsed.task?.title, 200),
        taskPriority: sanitizeString(parsed.task?.priority, 20),
        taskDueDate: sanitizeString(parsed.task?.dueDate, 20),
        taskCategory: sanitizeString(parsed.task?.category, 40),
        reminderTitle: sanitizeString(parsed.reminder?.title, 200),
        reminderTime: sanitizeString(parsed.reminder?.remindAt, 30),
        emailTo: sanitizeString(parsed.emailDraft?.to, 200),
        emailSubject: sanitizeString(parsed.emailDraft?.subject, 240),
        emailBody: sanitizeString(parsed.emailDraft?.body, 3000),
        enquiryBusiness: sanitizeString(parsed.enquiry?.business, 40),
        enquiryName: sanitizeString(parsed.enquiry?.name, 160),
        enquiryContact: sanitizeString(parsed.enquiry?.contact, 160),
        enquiryNotes: sanitizeString(parsed.enquiry?.notes, 500),
        computerCommandLabel: sanitizeString(parsed.computerCommand?.label, 200),
        computerCommandShell: sanitizeString(parsed.computerCommand?.shell, 500),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/jarvis/multi-delegate', async (req: Request, res: Response) => {
    try {
      const task = sanitizeString(req.body?.task, 2000);
      const businessContext = sanitizeString(req.body?.businessContext, 120) || 'General Work';
      const outputFormat = sanitizeString(req.body?.outputFormat, 120) || 'Actionable Deliverable';
      const requestedList = Array.isArray(req.body?.providers) ? req.body.providers : ['gemini'];

      if (!task) {
        return res.status(400).json({ error: 'Please enter a work task to delegate.' });
      }

      const validProviders: AIProviderId[] = requestedList
        .filter((p: unknown): p is AIProviderId => p === 'gemini' || p === 'claude' || p === 'chatgpt')
        .slice(0, 3);

      const targetProviders: AIProviderId[] = validProviders.length ? validProviders : ['gemini'];

      const systemInstruction = `You are NEXT JARVIS executing a delegated work task for the user ("Sir"), founder of Next FutureX (Digital Marketing agency) and Rank Rise Chemistry Gurukul (NEET/JEE & Board Chemistry coaching).
Deliver a ready-to-use, practical, well-structured work output tailored to "${businessContext}" in the format "${outputFormat}". Be direct, clear, and immediately usable—no fluff.`;

      const userPrompt = `Work Task: ${task}`;

      const results = await Promise.all(
        targetProviders.map(async (provider) => {
          const startedAt = Date.now();
          try {
            let output = '';
            if (provider === 'claude') {
              output = await callClaudeText(systemInstruction, userPrompt, 1200);
            } else if (provider === 'chatgpt') {
              output = await callChatGPTText(systemInstruction, userPrompt, 1200);
            } else {
              const ai = getGeminiClient();
              const resp = await withRetry(() =>
                ai.models.generateContent({
                  model: GEMINI_MODEL,
                  contents: userPrompt,
                  config: {
                    systemInstruction,
                    thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                  },
                })
              );
              output = (resp.text ?? '').trim();
            }
            return {
              provider,
              ok: true,
              output,
              durationMs: Date.now() - startedAt,
            };
          } catch (err) {
            const formatted = formatApiError(err);
            return {
              provider,
              ok: false,
              error: formatted.message,
              durationMs: Date.now() - startedAt,
            };
          }
        })
      );

      return res.json({ results });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/jarvis/research', async (req: Request, res: Response) => {
    try {
      const query = sanitizeString(req.body?.query, 1200);
      const focusArea = sanitizeString(req.body?.focusArea, 100) || 'General Brief';
      const depth = sanitizeString(req.body?.depth, 40) || 'Standard';
      const requestedProvider = normalizeRequestedProvider(req.body?.provider);
      const { provider } = resolveProvider(requestedProvider, query);

      if (!query) {
        return res.status(400).json({ error: 'Please enter a research topic or question.' });
      }

      const systemInstruction =
        'You are NEXT JARVIS Research Assistant. Deliver factual, structured, actionable research briefs tailored for an entrepreneur running a digital marketing agency (Next FutureX) and a chemistry coaching institute (Rank Rise Chemistry Gurukul). Clearly note caveats where live web verification is recommended.';
      const prompt = `Research Topic: ${query}\nFocus Area: ${focusArea}\nDepth: ${depth}`;

      let parsed: Record<string, unknown>;
      if (provider === 'claude') {
        parsed = await callClaudeJson(
          `${systemInstruction}\nReturn JSON: { "title": string, "summary": string, "keyFindings": string[], "actionableSteps": string[], "caveats": string }`,
          prompt,
          1200
        );
      } else if (provider === 'chatgpt') {
        parsed = await callChatGPTJson(
          `${systemInstruction}\nReturn JSON: { "title": string, "summary": string, "keyFindings": string[], "actionableSteps": string[], "caveats": string }`,
          prompt,
          1200
        );
      } else {
        const ai = getGeminiClient();
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
              systemInstruction,
              thinkingConfig: {
                thinkingLevel: depth === 'Deep Dive' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL,
              },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
                  actionableSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                  caveats: { type: Type.STRING },
                },
                required: ['title', 'summary', 'keyFindings', 'actionableSteps', 'caveats'],
              },
            },
          })
        );
        parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      }

      return res.json({ ...parsed, providerUsed: provider });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/jarvis/deep-research', async (req: Request, res: Response) => {
    try {
      const query = sanitizeString(req.body?.query, 1500);
      const focusArea = sanitizeString(req.body?.focusArea, 100) || 'General Research';
      const depth = sanitizeString(req.body?.depth, 40) || 'Comprehensive';
      const rawUrls: unknown[] = Array.isArray(req.body?.referenceUrls)
        ? req.body.referenceUrls
        : [];
      const referenceUrls = rawUrls
        .map((u) => sanitizeHttpUrl(u))
        .filter((u): u is string => Boolean(u))
        .slice(0, 5);

      if (!query) {
        return res.status(400).json({ error: 'Please enter a research topic or question.' });
      }

      const startedAt = Date.now();
      const ai = getGeminiClient();
      const useWebSearch = Boolean(req.body?.useWebSearch);
      const thinkingLevel =
        depth === 'Exhaustive' ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;

      const urlSection =
        referenceUrls.length > 0
          ? `\nReference URLs provided by user:\n${referenceUrls.map((u) => `- ${u}`).join('\n')}`
          : '';

      const systemInstruction = `You are NEXT JARVIS Deep Research Analyst for Sir (founder of Next FutureX digital marketing agency and Rank Rise Chemistry Gurukul).
Conduct deep, multi-angle analytical research and structure your report clearly in clean Markdown with these sections:
# <Clear Descriptive Report Title>
## Executive Summary
## Key Findings & Evidence
## Strategic Analysis
## Actionable Next Steps
- Provide 4 to 6 concrete, immediately executable bullet points starting with "- ".

Be factual, note caveats where real-time external verification is helpful, and tailor recommendations to "${focusArea}".`;

      const config: Record<string, unknown> = {
        systemInstruction,
        thinkingConfig: { thinkingLevel },
      };
      if (useWebSearch) {
        const tools: Array<Record<string, unknown>> = [{ googleSearch: {} }];
        if (referenceUrls.length > 0) tools.push({ urlContext: {} });
        config.tools = tools;
      }

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: useWebSearch ? 'gemini-4-hydrogen' : 'gemini-3.5-flash-lite',
          contents: `Research Objective: ${query}\nFocus Domain: ${focusArea}\nDepth Level: ${depth}${urlSection}`,
          config,
        })
      );

      const reportMarkdown = (response.text ?? '').trim();
      if (!reportMarkdown) {
        return res.status(502).json({ error: 'Received an empty research report from Gemini.' });
      }

      const { searchQueries, sources } = useWebSearch
        ? extractGroundingData(response)
        : { searchQueries: [], sources: [] };
      const titleMatch = reportMarkdown.match(/^#\s+(.+)$/m);
      const title = sanitizeString(titleMatch?.[1]?.replace(/\*\*/g, ''), 180) || query.slice(0, 120);
      const summaryMatch = reportMarkdown.match(
        /##\s*Executive Summary\s*\n([\s\S]*?)(?:\n##\s|$)/i
      );
      const summary =
        sanitizeString(summaryMatch?.[1]?.replace(/\*\*/g, ''), 700) ||
        reportMarkdown.slice(0, 420);
      const actionableSteps = extractActionStepsFromMarkdown(reportMarkdown);

      return res.json({
        title,
        summary,
        reportMarkdown,
        actionableSteps,
        searchQueries,
        sources,
        modelUsed: useWebSearch ? 'gemini-4-hydrogen' : 'gemini-3.5-flash-lite',
        thinkingLevel,
        durationMs: Date.now() - startedAt,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/jarvis/deep-research/followup', async (req: Request, res: Response) => {
    try {
      const question = sanitizeString(req.body?.question, 1200);
      const originalQuery = sanitizeString(req.body?.originalQuery, 500);
      const reportExcerpt = sanitizeString(req.body?.reportMarkdown, 8000);
      const history = sanitizeHistory(req.body?.history);

      if (!question) {
        return res.status(400).json({ error: 'Please enter a follow-up question.' });
      }

      const startedAt = Date.now();
      const ai = getGeminiClient();

      const contents = [
        {
          role: 'user' as const,
          parts: [
            {
              text: `Original Research Topic: ${originalQuery}\n\nCompleted Research Report:\n${reportExcerpt}`,
            },
          ],
        },
        {
          role: 'model' as const,
          parts: [
            {
              text: 'I have reviewed the completed research report and am ready to answer follow-up questions.',
            },
          ],
        },
        ...history.map((turn) => ({
          role: (turn.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
          parts: [{ text: turn.text }],
        })),
        {
          role: 'user' as const,
          parts: [{ text: question }],
        },
      ];

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction:
              'You are NEXT JARVIS Deep Research Analyst answering follow-up questions about a completed research report. Keep answers sharp, practical, and well-structured.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const reply = (response.text ?? '').trim();
      if (!reply) {
        return res.status(502).json({ error: 'Received an empty follow-up response from Gemini.' });
      }

      return res.json({
        reply,
        searchQueries: [],
        sources: [],
        modelUsed: 'gemini-3.5-flash-lite',
        durationMs: Date.now() - startedAt,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/jarvis/gemini-chat', async (req: Request, res: Response) => {
    try {
      const message = sanitizeString(req.body?.message, 2500);
      if (!message) {
        return res.status(400).json({ error: 'Please enter a message.' });
      }

      const rawRole = sanitizeString(req.body?.roleId, 40) as GeminiChatRoleId;
      const roleSpec: GeminiChatRoleSpec =
        GEMINI_CHAT_ROLES[rawRole] ?? GEMINI_CHAT_ROLES.general;
      const useWebSearch = Boolean(req.body?.useWebSearch);
      const history = sanitizeHistory(req.body?.history);
      const language = sanitizeString(req.body?.language, 40) || 'English / Hinglish';
      const contextSnapshot =
        req.body?.contextSnapshot && typeof req.body.contextSnapshot === 'object'
          ? JSON.stringify(req.body.contextSnapshot).slice(0, 2500)
          : '';

      const startedAt = Date.now();
      const ai = getGeminiClient();

      // Use gemini-4-hydrogen whenever Google Search grounding is enabled
      const effectiveModel = useWebSearch ? 'gemini-4-hydrogen' : roleSpec.model;
      const effectiveThinkingLevel =
        effectiveModel === 'gemini-4-hydrogen' &&
        roleSpec.thinkingLevel === ThinkingLevel.MINIMAL
          ? ThinkingLevel.LOW
          : roleSpec.thinkingLevel;

      const todayIso = new Date().toISOString().split('T')[0];
      const fullSystemInstruction = `${roleSpec.systemInstruction}
Current date: ${todayIso}. User language preference: ${language}.
${contextSnapshot ? `Current workspace context (reference only, never invent missing records): ${contextSnapshot}` : ''}`;

      const contents = [
        ...history.map((turn) => ({
          role: (turn.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
          parts: [{ text: turn.text }],
        })),
        {
          role: 'user' as const,
          parts: [{ text: message }],
        },
      ];

      const config: Record<string, unknown> = {
        systemInstruction: fullSystemInstruction,
        thinkingConfig: { thinkingLevel: effectiveThinkingLevel },
      };
      if (useWebSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: effectiveModel,
          contents,
          config,
        })
      );

      const reply = (response.text ?? '').trim();
      if (!reply) {
        return res.status(502).json({ error: 'Received an empty response from Gemini.' });
      }

      const { searchQueries, sources } = useWebSearch
        ? extractGroundingData(response)
        : { searchQueries: [], sources: [] };

      return res.json({
        reply,
        roleId: roleSpec.id,
        modelUsed: effectiveModel,
        thinkingLevel: effectiveThinkingLevel,
        searchQueries,
        sources,
        durationMs: Date.now() - startedAt,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/jarvis/email-draft', async (req: Request, res: Response) => {
    try {
      const recipient = sanitizeString(req.body?.recipient, 200);
      const purpose = sanitizeString(req.body?.purpose, 1500);
      const tone = sanitizeString(req.body?.tone, 60) || 'Executive & Clear';
      const language = sanitizeString(req.body?.language, 60) || 'English';
      const requestedProvider = normalizeRequestedProvider(req.body?.provider);
      const { provider } = resolveProvider(requestedProvider, purpose);

      if (!purpose) {
        return res.status(400).json({ error: 'Please describe the purpose of the email.' });
      }

      const systemInstruction =
        'You are NEXT JARVIS Email Assistant. Draft crisp, professional, human-sounding emails ready for review. Never fabricate prices, dates, or legal commitments unless provided by the user. Include a short review checklist for the user before sending.';
      const prompt = `Recipient: ${recipient || 'Not specified'}\nTone: ${tone}\nLanguage: ${language}\nPurpose / Key Points: ${purpose}`;

      let parsed: Record<string, unknown>;
      if (provider === 'claude') {
        parsed = await callClaudeJson(
          `${systemInstruction}\nReturn JSON: { "subject": string, "body": string, "reviewNotes": string[] }`,
          prompt,
          900
        );
      } else if (provider === 'chatgpt') {
        parsed = await callChatGPTJson(
          `${systemInstruction}\nReturn JSON: { "subject": string, "body": string, "reviewNotes": string[] }`,
          prompt,
          900
        );
      } else {
        const ai = getGeminiClient();
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  subject: { type: Type.STRING },
                  body: { type: Type.STRING },
                  reviewNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['subject', 'body', 'reviewNotes'],
              },
            },
          })
        );
        parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      }

      return res.json({ ...parsed, providerUsed: provider });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/jarvis/business-report', async (req: Request, res: Response) => {
    try {
      const scope = sanitizeString(req.body?.scope, 80) || 'Combined Operations';
      const requestedProvider = normalizeRequestedProvider(req.body?.provider);
      const { provider } = resolveProvider(requestedProvider, scope);
      const metricsSnapshot =
        req.body?.metricsSnapshot && typeof req.body.metricsSnapshot === 'object'
          ? JSON.stringify(req.body.metricsSnapshot).slice(0, 4000)
          : '{}';

      const systemInstruction =
        'You are NEXT JARVIS Operations Analyst. Summarize ONLY the records provided in the JSON snapshot. Clearly mention if entries are marked as demonstration data. Do not invent fake revenue, student names, or client names.';
      const prompt = `Generate a concise daily operations report for: ${scope}.\nWorkspace Records JSON: ${metricsSnapshot}`;

      let parsed: Record<string, unknown>;
      if (provider === 'claude') {
        parsed = await callClaudeJson(
          `${systemInstruction}\nReturn JSON: { "headline": string, "overview": string, "priorities": string[], "risksAndFollowUps": string[] }`,
          prompt,
          900
        );
      } else if (provider === 'chatgpt') {
        parsed = await callChatGPTJson(
          `${systemInstruction}\nReturn JSON: { "headline": string, "overview": string, "priorities": string[], "risksAndFollowUps": string[] }`,
          prompt,
          900
        );
      } else {
        const ai = getGeminiClient();
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  headline: { type: Type.STRING },
                  overview: { type: Type.STRING },
                  priorities: { type: Type.ARRAY, items: { type: Type.STRING } },
                  risksAndFollowUps: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['headline', 'overview', 'priorities', 'risksAndFollowUps'],
              },
            },
          })
        );
        parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      }

      return res.json({ ...parsed, providerUsed: provider });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Real-Time Emotion Analysis (text, voice acoustic cues, or optional single camera frame)
  app.post('/api/jarvis/emotion-analyze', async (req: Request, res: Response) => {
    try {
      const text = sanitizeString(req.body?.text, 1500);
      const source = sanitizeString(req.body?.source, 24) || 'text';
      const acousticMetrics =
        req.body?.acousticMetrics && typeof req.body.acousticMetrics === 'object'
          ? JSON.stringify(req.body.acousticMetrics).slice(0, 600)
          : '';
      const rawImage = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
      const imageBase64 = rawImage.length <= 450_000 ? rawImage : '';

      if (!text && !acousticMetrics && !imageBase64) {
        return res
          .status(400)
          .json({ error: 'Provide text, vocal metrics, or a snapshot to analyze emotion.' });
      }

      const ai = getGeminiClient();
      const parts: Array<Record<string, unknown>> = [];

      if (imageBase64) {
        const cleanedB64 = imageBase64.replace(/^data:image\/(jpeg|jpg|png|webp);base64,/, '');
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: cleanedB64,
          },
        });
      }

      parts.push({
        text: [
          `Input Source: ${source}`,
          text ? `User Message / Transcript: "${text}"` : '',
          acousticMetrics ? `Live Microphone Acoustic Metrics: ${acousticMetrics}` : '',
          imageBase64
            ? 'Observe the facial expression, eye tension, and posture in the single snapshot provided.'
            : '',
        ]
          .filter(Boolean)
          .join('\n'),
      });

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: { parts },
          config: {
            systemInstruction: `You are NEXT JARVIS Real-Time Emotion Intelligence module.
Classify the user's emotional state accurately from the provided text, Hinglish/Hindi/English phrasing, voice acoustics, and/or facial snapshot.
Allowed emotion values ONLY: "Calm", "Focused", "Energized", "Stressed", "Frustrated", "Fatigued", "Urgent".
Allowed energyLevel values ONLY: "Low", "Balanced", "High".
Suggest practical speech synthesis tuning: suggestedSpeechRate (0.88 to 1.15) and suggestedSpeechPitch (0.94 to 1.10).
Give 1 crisp, supportive coaching nudge (under 20 words) tailored to a busy founder.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                emotion: { type: Type.STRING },
                confidence: { type: Type.INTEGER },
                stressScore: { type: Type.INTEGER },
                energyLevel: { type: Type.STRING },
                cues: { type: Type.ARRAY, items: { type: Type.STRING } },
                adaptiveTone: { type: Type.STRING },
                suggestedSpeechRate: { type: Type.NUMBER },
                suggestedSpeechPitch: { type: Type.NUMBER },
                coachingNudge: { type: Type.STRING },
              },
              required: [
                'emotion',
                'confidence',
                'stressScore',
                'energyLevel',
                'cues',
                'adaptiveTone',
                'suggestedSpeechRate',
                'suggestedSpeechPitch',
                'coachingNudge',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const validEmotions = [
        'Calm',
        'Focused',
        'Energized',
        'Stressed',
        'Frustrated',
        'Fatigued',
        'Urgent',
      ];
      const emotion = validEmotions.includes(String(parsed.emotion))
        ? String(parsed.emotion)
        : 'Focused';
      const validEnergy = ['Low', 'Balanced', 'High'];
      const energyLevel = validEnergy.includes(String(parsed.energyLevel))
        ? String(parsed.energyLevel)
        : 'Balanced';

      return res.json({
        emotion,
        confidence: Math.min(99, Math.max(40, Number(parsed.confidence) || 78)),
        stressScore: Math.min(100, Math.max(0, Number(parsed.stressScore) || 25)),
        energyLevel,
        cues: Array.isArray(parsed.cues)
          ? parsed.cues.slice(0, 4).map((c) => sanitizeString(c, 90))
          : [],
        adaptiveTone: sanitizeString(parsed.adaptiveTone, 80) || 'Crisp & Supportive',
        suggestedSpeechRate: Math.min(1.15, Math.max(0.88, Number(parsed.suggestedSpeechRate) || 1.02)),
        suggestedSpeechPitch: Math.min(1.12, Math.max(0.92, Number(parsed.suggestedSpeechPitch) || 1.04)),
        coachingNudge:
          sanitizeString(parsed.coachingNudge, 200) || 'Steady pace, Sir. Ready when you are.',
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Proactive Automation Watchdog Scan
  app.post('/api/jarvis/proactive-scan', async (req: Request, res: Response) => {
    try {
      const workspaceSnapshot =
        req.body?.workspaceSnapshot && typeof req.body.workspaceSnapshot === 'object'
          ? JSON.stringify(req.body.workspaceSnapshot).slice(0, 5500)
          : '{}';
      const todayIso = new Date().toISOString().split('T')[0];

      const ai = getGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Current date: ${todayIso}\nWorkspace & Emotion Snapshot JSON:\n${workspaceSnapshot}`,
          config: {
            systemInstruction: `You are NEXT JARVIS Proactive Automation Engine.
Inspect ONLY the provided workspace records (tasks, reminders, Next FutureX enquiries/projects/campaigns, Rank Rise student enquiries/admissions, and recent emotion reading).
Generate 3 to 5 concrete, high-value proactive automation actions Sir can approve and execute in 1 click.
Allowed actionType values ONLY: "create_task", "create_reminder", "draft_email", "reschedule_low_priority".
Allowed business values ONLY: "Personal", "Next FutureX", "Rank Rise", "Wellbeing".
Allowed priority values ONLY: "High", "Medium", "Low".
Populate matching payload fields cleanly (for draft_email include realistic editable subject/body referencing ONLY real records; for create_task include payloadTaskTitle, payloadDueDate YYYY-MM-DD, payloadCategory; for create_reminder include payloadReminderTitle and payloadReminderAt YYYY-MM-DDTHH:MM). Never invent fake clients or students.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                urgencySummary: { type: Type.STRING },
                actions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      business: { type: Type.STRING },
                      priority: { type: Type.STRING },
                      actionType: { type: Type.STRING },
                      payloadTaskTitle: { type: Type.STRING },
                      payloadDueDate: { type: Type.STRING },
                      payloadCategory: { type: Type.STRING },
                      payloadReminderTitle: { type: Type.STRING },
                      payloadReminderAt: { type: Type.STRING },
                      payloadEmailTo: { type: Type.STRING },
                      payloadEmailSubject: { type: Type.STRING },
                      payloadEmailBody: { type: Type.STRING },
                    },
                    required: ['title', 'reason', 'business', 'priority', 'actionType'],
                  },
                },
              },
              required: ['headline', 'urgencySummary', 'actions'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      return res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Advanced Business Intel Genius Audit
  app.post('/api/jarvis/business-intel', async (req: Request, res: Response) => {
    try {
      const scope = sanitizeString(req.body?.scope, 40) || 'Combined';
      const businessSnapshot =
        req.body?.businessSnapshot && typeof req.body.businessSnapshot === 'object'
          ? JSON.stringify(req.body.businessSnapshot).slice(0, 6000)
          : '{}';

      const ai = getGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Analysis Scope: ${scope}\nLive Business Workspace Data JSON:\n${businessSnapshot}`,
          config: {
            systemInstruction: `You are NEXT JARVIS Advanced Business Intel Genius for Sir, founder of:
1. Next FutureX (Digital Marketing & Performance Agency)
2. Rank Rise Chemistry Gurukul (NEET/JEE & Board Chemistry Coaching)

Deliver a sharp, CFO/COO-level strategic intelligence audit grounded strictly in the provided workspace records.
Clearly note if data contains demonstration entries, and NEVER invent fake revenue figures or fake people.
Identify concrete bottlenecks, 3-4 high-leverage growth plays, a concrete 7-day execution roadmap (days Day 1 to Day 7), and KPI warnings.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                executiveSummary: { type: Type.STRING },
                bottlenecks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      area: { type: Type.STRING },
                      issue: { type: Type.STRING },
                      impact: { type: Type.STRING },
                    },
                    required: ['area', 'issue', 'impact'],
                  },
                },
                growthPlays: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      business: { type: Type.STRING },
                      leverage: { type: Type.STRING },
                      summary: { type: Type.STRING },
                    },
                    required: ['title', 'business', 'leverage', 'summary'],
                  },
                },
                sevenDayRoadmap: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      day: { type: Type.STRING },
                      action: { type: Type.STRING },
                      category: { type: Type.STRING },
                      priority: { type: Type.STRING },
                    },
                    required: ['day', 'action', 'category', 'priority'],
                  },
                },
                kpiWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'executiveSummary',
                'bottlenecks',
                'growthPlays',
                'sevenDayRoadmap',
                'kpiWarnings',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      return res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Business Intel What-If Scenario Simulator
  app.post('/api/jarvis/business-scenario', async (req: Request, res: Response) => {
    try {
      const question = sanitizeString(req.body?.question, 1200);
      const businessSnapshot =
        req.body?.businessSnapshot && typeof req.body.businessSnapshot === 'object'
          ? JSON.stringify(req.body.businessSnapshot).slice(0, 4500)
          : '{}';

      if (!question) {
        return res.status(400).json({ error: 'Please enter a strategic what-if scenario.' });
      }

      const ai = getGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Strategic Scenario Question: ${question}\nCurrent Operations Snapshot JSON:\n${businessSnapshot}`,
          config: {
            systemInstruction: `You are NEXT JARVIS Strategic Scenario Simulator for Next FutureX and Rank Rise Chemistry Gurukul.
Evaluate the proposed scenario rigorously: bandwidth/capacity trade-offs, funnel impact, risks, KPIs to measure, and step-by-step execution.
Allowed verdict values ONLY: "Go Ahead", "Test Small First", "Rework Before Scaling".`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                verdict: { type: Type.STRING },
                expectedImpact: { type: Type.STRING },
                risks: { type: Type.ARRAY, items: { type: Type.STRING } },
                keyMetricsToTrack: { type: Type.ARRAY, items: { type: Type.STRING } },
                executionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'headline',
                'verdict',
                'expectedImpact',
                'risks',
                'keyMetricsToTrack',
                'executionSteps',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      return res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Smart Task Automation (Goal-to-Tasks Decomposer & Auto-Prioritizer)
  app.post('/api/jarvis/smart-tasks', async (req: Request, res: Response) => {
    try {
      const mode = sanitizeString(req.body?.mode, 30) || 'decompose';
      const todayIso = new Date().toISOString().split('T')[0];
      const ai = getGeminiClient();

      if (mode === 'prioritize') {
        const pendingTasks = Array.isArray(req.body?.tasks) ? req.body.tasks.slice(0, 25) : [];
        const emotionState = sanitizeString(req.body?.emotionState, 60) || 'Focused';
        if (pendingTasks.length === 0) {
          return res.status(400).json({ error: 'No pending tasks available to prioritize.' });
        }

        const response = await withRetry(() =>
          ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: `Today: ${todayIso}\nUser Current Mood/Energy: ${emotionState}\nPending Tasks JSON:\n${JSON.stringify(pendingTasks).slice(0, 4500)}`,
            config: {
              systemInstruction: `You are NEXT JARVIS Smart Task Prioritizer.
Re-rank the provided pending tasks by business impact, deadline urgency, and the user's current energy state.
Return exact matching taskId values from the input list.
Allowed recommendedPriority values ONLY: "High", "Medium", "Low".
Set recommendedDueDate in YYYY-MM-DD format and a realistic focusSlot (e.g., "Deep Work Block 1", "Quick Win (15m)", "Evening Batch", "Defer Tomorrow").`,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  strategyNote: { type: Type.STRING },
                  recommendations: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        taskId: { type: Type.STRING },
                        recommendedPriority: { type: Type.STRING },
                        recommendedDueDate: { type: Type.STRING },
                        focusSlot: { type: Type.STRING },
                        reason: { type: Type.STRING },
                      },
                      required: [
                        'taskId',
                        'recommendedPriority',
                        'recommendedDueDate',
                        'focusSlot',
                        'reason',
                      ],
                    },
                  },
                },
                required: ['strategyNote', 'recommendations'],
              },
            },
          })
        );

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
        return res.json(parsed);
      }

      // Default mode: 'decompose'
      const goal = sanitizeString(req.body?.goal, 1200);
      const category = sanitizeString(req.body?.category, 40) || 'Next FutureX';
      const timeframeDays = Math.min(30, Math.max(1, Number(req.body?.timeframeDays) || 7));

      if (!goal) {
        return res.status(400).json({ error: 'Please describe the goal or project to automate.' });
      }

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Today: ${todayIso}\nGoal: ${goal}\nPrimary Category: ${category}\nTimeframe: ${timeframeDays} days`,
          config: {
            systemInstruction: `You are NEXT JARVIS Smart Task Automation Engine.
Break the user's goal into 4 to 7 sequenced, crisp, immediately actionable tasks scheduled across the next ${timeframeDays} days starting from ${todayIso}.
Allowed priority values ONLY: "High", "Medium", "Low".
Allowed category values ONLY: "Personal", "Next FutureX", "Rank Rise", "Admin".
Set createReminder to true only for the 1-2 most critical milestone tasks.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                planSummary: { type: Type.STRING },
                tasks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      dueDate: { type: Type.STRING },
                      priority: { type: Type.STRING },
                      category: { type: Type.STRING },
                      estimatedMinutes: { type: Type.INTEGER },
                      createReminder: { type: Type.BOOLEAN },
                    },
                    required: [
                      'title',
                      'description',
                      'dueDate',
                      'priority',
                      'category',
                      'estimatedMinutes',
                      'createReminder',
                    ],
                  },
                },
              },
              required: ['planSummary', 'tasks'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      return res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXT JARVIS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NEXT JARVIS server:', err);
  process.exit(1);
});
