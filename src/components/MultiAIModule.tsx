import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Cpu,
  ExternalLink,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  AIProviderId,
  ProviderStatusMap,
  RequestedAIProvider,
  TaskCategory,
} from '../types';

interface MultiAIModuleProps {
  providers: ProviderStatusMap | null;
  preferredProvider: RequestedAIProvider;
  onChangePreferredProvider: (provider: RequestedAIProvider) => void;
  onRefreshProviders: () => Promise<void>;
  onCreateTaskFromOutput: (title: string, notes: string, category: TaskCategory) => void;
  onSpeakText: (text: string) => void;
  onLogActivity: (
    module: string,
    action: string,
    outcome: 'Completed' | 'Failed' | 'Info'
  ) => void;
}

interface DelegateResult {
  provider: AIProviderId;
  ok: boolean;
  output?: string;
  error?: string;
  durationMs: number;
}

const WORK_PRESETS = [
  {
    label: 'Instagram Ad Script',
    business: 'Next FutureX',
    format: '30-Second Reel Script + Ad Caption',
    prompt:
      'Write a high-converting 30-second Instagram Reel ad script and caption for Next FutureX targeting local clinics and coaching institutes.',
  },
  {
    label: 'Client Proposal Outline',
    business: 'Next FutureX',
    format: 'Client Pitch & Deliverables',
    prompt:
      'Draft a crisp digital marketing monthly retainer proposal outline covering short-form reels, Meta lead ads, and weekly reporting.',
  },
  {
    label: 'Chemistry Revision Sheet',
    business: 'Rank Rise',
    format: 'Student Revision Notes',
    prompt:
      'Create a concise NEET quick-revision cheat sheet comparing Aldol Condensation and Cannizzaro Reaction with 3 exam-style practice questions.',
  },
  {
    label: 'Parent Follow-Up Script',
    business: 'Rank Rise',
    format: 'WhatsApp & Call Script',
    prompt:
      'Write a polite, reassuring Hindi/Hinglish follow-up script for parents whose student attended a Rank Rise Chemistry Gurukul demo lecture.',
  },
];

const PROVIDER_META: Record<
  AIProviderId,
  { name: string; role: string; secretName: string; webUrl: string; webLabel: string }
> = {
  gemini: {
    name: 'Gemini',
    role: 'Built-in fast voice, chat, tasks & workspace orchestration',
    secretName: 'GEMINI_API_KEY',
    webUrl: 'https://gemini.google.com',
    webLabel: 'Gemini Web',
  },
  claude: {
    name: 'Claude (Anthropic)',
    role: 'Deep writing, proposals, long-form scripts & structured analysis',
    secretName: 'ANTHROPIC_API_KEY',
    webUrl: 'https://claude.ai/new',
    webLabel: 'Open Claude.ai',
  },
  chatgpt: {
    name: 'ChatGPT (OpenAI)',
    role: 'Marketing hooks, ad variations, brainstorming & fast drafting',
    secretName: 'OPENAI_API_KEY',
    webUrl: 'https://chatgpt.com',
    webLabel: 'Open ChatGPT',
  },
};

export const MultiAIModule: React.FC<MultiAIModuleProps> = ({
  providers,
  preferredProvider,
  onChangePreferredProvider,
  onRefreshProviders,
  onCreateTaskFromOutput,
  onSpeakText,
  onLogActivity,
}) => {
  const [taskPrompt, setTaskPrompt] = useState('');
  const [businessContext, setBusinessContext] = useState<'Next FutureX' | 'Rank Rise' | 'Personal'>(
    'Next FutureX'
  );
  const [outputFormat, setOutputFormat] = useState('Actionable Deliverable');
  const [selectedEngines, setSelectedEngines] = useState<AIProviderId[]>(['gemini']);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [results, setResults] = useState<DelegateResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const toggleEngine = (id: AIProviderId) => {
    setSelectedEngines((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshProviders();
    } finally {
      setRefreshing(false);
    }
  };

  const handleRunDelegation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskPrompt.trim() || loading) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/jarvis/multi-delegate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: taskPrompt.trim(),
          businessContext,
          outputFormat,
          providers: selectedEngines,
        }),
      });
      const data = (await res.json()) as { results?: DelegateResult[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not run multi-AI work delegation.');
      }
      setResults(data.results ?? []);
      onLogActivity(
        'AI Hub',
        `Delegated work task to ${selectedEngines.join(', ')}`,
        'Completed'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to execute task.';
      setError(msg);
      onLogActivity('AI Hub', msg, 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const buildWebHandoffPrompt = () => {
    const body = taskPrompt.trim() || 'Help me plan my next deliverable.';
    return `Context: ${businessContext} (${
      businessContext === 'Next FutureX'
        ? 'Digital Marketing Agency'
        : businessContext === 'Rank Rise'
        ? 'Rank Rise Chemistry Gurukul Coaching'
        : 'Personal Executive Work'
    })\nDeliverable Format: ${outputFormat}\n\nTask:\n${body}`;
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">
            AI Hub — Gemini, Claude &amp; ChatGPT
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Connect Claude and ChatGPT alongside Gemini so NEXT JARVIS can route voice commands and delegate your business work across multiple AI engines.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40 transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh Connections</span>
        </button>
      </div>

      {/* Live Server-Side Provider Connection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['gemini', 'claude', 'chatgpt'] as AIProviderId[]).map((id) => {
          const meta = PROVIDER_META[id];
          const status = providers?.[id];
          const isConnected = Boolean(status?.configured);
          const isDefault = preferredProvider === id;

          return (
            <div
              key={id}
              className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                isConnected
                  ? 'border-cyan-500/30 bg-[#071022]/95'
                  : 'border-slate-800 bg-[#071022]/75'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cpu className={`h-4 w-4 ${isConnected ? 'text-cyan-400' : 'text-slate-500'}`} />
                    <h3 className="font-display text-base font-semibold text-slate-100">
                      {meta.name}
                    </h3>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      isConnected ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {isConnected ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Connected</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Not Connected</span>
                      </>
                    )}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-400">{meta.role}</p>

                <p className="font-mono text-[11px] text-slate-500">
                  {isConnected
                    ? `Model: ${status?.model}`
                    : `Server secret needed: ${meta.secretName}`}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                <button
                  type="button"
                  onClick={() => onChangePreferredProvider(isDefault ? 'auto' : id)}
                  disabled={!isConnected}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    isDefault
                      ? 'bg-cyan-600 text-white'
                      : isConnected
                      ? 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/40'
                      : 'border border-slate-800 bg-slate-950 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isDefault ? 'Active Voice Engine' : 'Set as Voice Engine'}
                </button>

                <a
                  href={meta.webUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap"
                >
                  <span>{meta.webLabel}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Default Routing Selector & Secure Setup Notice */}
      <div className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Default Voice &amp; Chat AI Engine
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              In <strong>Auto</strong> mode, JARVIS uses Gemini for instant replies and automatically routes to Claude or ChatGPT when connected (or when you say &ldquo;ask Claude...&rdquo; / &ldquo;use ChatGPT...&rdquo;).
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#040915] p-1 overflow-x-auto shrink-0">
            {(
              [
                ['auto', 'Auto Smart'],
                ['gemini', 'Gemini'],
                ['claude', 'Claude'],
                ['chatgpt', 'ChatGPT'],
              ] as [RequestedAIProvider, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangePreferredProvider(id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  preferredProvider === id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-sky-500/25 bg-[#08152C] px-4 py-3 text-xs leading-relaxed text-slate-300">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-sky-400" />
          <p>
            To enable direct API calls inside NEXT JARVIS, add{' '}
            <code className="font-mono text-cyan-300">ANTHROPIC_API_KEY</code> (for Claude) and/or{' '}
            <code className="font-mono text-cyan-300">OPENAI_API_KEY</code> (for ChatGPT) in your AI Studio{' '}
            <strong>Settings &gt; Secrets</strong> panel, then click <strong>Refresh Connections</strong>. Secrets stay strictly on the server and are never exposed in browser code.
          </p>
        </div>
      </div>

      {/* Multi-AI Work Task Delegator */}
      <form
        onSubmit={handleRunDelegation}
        className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Work Task Delegator
            </h3>
            <p className="text-xs text-slate-400">
              Run a work task on one engine or compare responses side-by-side across Gemini, Claude, and ChatGPT.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['gemini', 'claude', 'chatgpt'] as AIProviderId[]).map((id) => {
              const active = selectedEngines.includes(id);
              const configured = Boolean(providers?.[id]?.configured);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleEngine(id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {PROVIDER_META[id].name.split(' ')[0]}
                  {!configured ? ' (Setup)' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Work Presets */}
        <div className="flex flex-wrap gap-2">
          {WORK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setBusinessContext(preset.business as 'Next FutureX' | 'Rank Rise');
                setOutputFormat(preset.format);
                setTaskPrompt(preset.prompt);
              }}
              className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={businessContext}
            onChange={(e) =>
              setBusinessContext(e.target.value as 'Next FutureX' | 'Rank Rise' | 'Personal')
            }
            className="rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
            aria-label="Work context"
          >
            <option value="Next FutureX">Next FutureX (Digital Marketing)</option>
            <option value="Rank Rise">Rank Rise Chemistry Gurukul</option>
            <option value="Personal">Personal Productivity</option>
          </select>

          <input
            type="text"
            value={outputFormat}
            onChange={(e) => setOutputFormat(e.target.value)}
            placeholder="Desired format (e.g., Proposal, Ad Copy, Lesson Notes)"
            className="rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
        </div>

        <textarea
          required
          rows={3}
          value={taskPrompt}
          onChange={(e) => setTaskPrompt(e.target.value)}
          placeholder="Describe the work task you want NEXT JARVIS to complete..."
          className="w-full rounded-lg border border-slate-700/80 bg-[#040915] p-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Zero-API-key Web Handoff shortcut */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => handleCopyText('handoff', buildWebHandoffPrompt())}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copiedKey === 'handoff' ? 'Prompt Copied' : 'Copy Context Prompt'}</span>
            </button>
            <a
              href="https://claude.ai/new"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleCopyText('handoff', buildWebHandoffPrompt())}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-slate-300 hover:text-cyan-200 transition-colors"
            >
              <span>Paste in Claude.ai</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://chatgpt.com"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleCopyText('handoff', buildWebHandoffPrompt())}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-slate-300 hover:text-cyan-200 transition-colors"
            >
              <span>Paste in ChatGPT</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <button
            type="submit"
            disabled={loading || !taskPrompt.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{loading ? 'Executing...' : 'Run Selected AI Engines'}</span>
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3 text-sm text-rose-200">
            {error}
          </div>
        )}
      </form>

      {/* Side-by-Side Execution Results */}
      {results.length > 0 && (
        <div
          className={`grid grid-cols-1 ${
            results.length > 1 ? 'lg:grid-cols-2' : ''
          } gap-4`}
        >
          {results.map((res) => (
            <article
              key={res.provider}
              className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <h4 className="font-display text-sm font-semibold text-cyan-300">
                      {PROVIDER_META[res.provider].name}
                    </h4>
                    <p className="font-mono text-[11px] tabular-nums text-slate-500">
                      {res.ok ? `Completed in ${(res.durationMs / 1000).toFixed(2)}s` : 'Connection needed'}
                    </p>
                  </div>

                  {res.ok && res.output && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSpeakText(res.output ?? '')}
                        className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:text-cyan-300 transition-colors"
                        aria-label="Read output aloud"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText(`res-${res.provider}`, res.output ?? '')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-500/40"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedKey === `res-${res.provider}` ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {res.ok ? (
                  <div className="text-sm leading-relaxed text-slate-200 whitespace-pre-wrap">
                    {res.output}
                  </div>
                ) : (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3.5 text-xs leading-relaxed text-amber-200">
                    {res.error}
                  </div>
                )}
              </div>

              {res.ok && res.output && (
                <div className="border-t border-slate-800/80 pt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onCreateTaskFromOutput(
                        `${businessContext}: ${outputFormat}`,
                        res.output?.slice(0, 320) ?? '',
                        businessContext
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-950/30 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-950/60 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Save as Daily Task</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
