import React, { useState, useRef, useEffect } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Brain,
  ExternalLink,
  FlaskConical,
  Globe,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  ChatMessage,
  GeminiChatMessage,
  GeminiChatRoleId,
  ModuleId,
  ProviderStatusMap,
  RequestedAIProvider,
} from '../types';
import { ConfirmModal } from './ConfirmModal';
import { isSafeHttpUrl, SafeMarkdownView } from './SafeMarkdownView';

export type ChatWorkspaceMode = 'commands' | 'gemini';

interface GeminiRoleMeta {
  id: GeminiChatRoleId;
  label: string;
  modelLabel: string;
  subtitle: string;
  starterPrompts: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const GEMINI_ROLES: GeminiRoleMeta[] = [
  {
    id: 'fast',
    label: 'Quick Reply',
    modelLabel: 'Flash Lite · Instant',
    subtitle: 'Instant answers, quick WhatsApp/Instagram captions, and rapid Hinglish Q&A.',
    starterPrompts: [
      'Write a 3-line Hinglish WhatsApp follow-up for a NEET parent enquiry.',
      'Give me 5 sharp Instagram Reel hooks for Next FutureX digital marketing.',
    ],
    icon: Zap,
  },
  {
    id: 'general',
    label: 'Executive Assistant',
    modelLabel: 'Flash Lite · Balanced',
    subtitle: 'Structured daily planning, client proposals, and operations support.',
    starterPrompts: [
      'Plan a realistic 4-hour evening schedule balancing Rank Rise lectures and Next FutureX client review.',
      'Draft a concise monthly retainer proposal outline for a local coaching client.',
    ],
    icon: Sparkles,
  },
  {
    id: 'stem',
    label: 'Chemistry & STEM',
    modelLabel: 'Flash Lite · Medium Reasoning',
    subtitle: 'NEET/JEE reaction mechanisms, derivations, exam traps, and practice MCQs.',
    starterPrompts: [
      'Explain Aldol vs Cannizzaro reaction with a quick JEE Main comparison table and 3 MCQs.',
      'Create a 15-minute Class 12 Electrochemistry revision lecture outline.',
    ],
    icon: FlaskConical,
  },
  {
    id: 'strategist',
    label: 'Deep Strategy',
    modelLabel: 'Flash Lite · High Reasoning',
    subtitle: 'Deep multi-step reasoning for growth funnels, ROI analysis, and tough decisions.',
    starterPrompts: [
      'Design a 60-day paid + organic student admission funnel for Rank Rise Chemistry Gurukul.',
      'Audit how Next FutureX can package high-ticket video + Meta Ads retainers for local clinics.',
    ],
    icon: Brain,
  },
];

interface ChatModuleProps {
  chatMode: ChatWorkspaceMode;
  onChangeChatMode: (mode: ChatWorkspaceMode) => void;
  activeGeminiRole: GeminiChatRoleId;
  onChangeGeminiRole: (role: GeminiChatRoleId) => void;
  geminiWebSearch: boolean;
  onToggleGeminiWebSearch: () => void;
  messages: ChatMessage[];
  geminiMessages: GeminiChatMessage[];
  isThinking: boolean;
  isGeminiThinking: boolean;
  isListening: boolean;
  recognitionSupported: boolean;
  synthesisSupported: boolean;
  apiError: string | null;
  geminiError: string | null;
  preferredProvider: RequestedAIProvider;
  providers: ProviderStatusMap | null;
  onChangePreferredProvider: (provider: RequestedAIProvider) => void;
  onSendMessage: (text: string, source: 'voice' | 'text') => Promise<void>;
  onSendGeminiMessage: (
    text: string,
    roleId: GeminiChatRoleId,
    useWebSearch: boolean,
    source: 'voice' | 'text'
  ) => Promise<void>;
  onToggleListen: () => void;
  onSpeakText: (text: string) => void;
  onClearHistory: () => void;
  onClearGeminiRoleHistory: (roleId: GeminiChatRoleId) => void;
  onNavigate: (mod: ModuleId) => void;
}

export const ChatModule: React.FC<ChatModuleProps> = ({
  chatMode,
  onChangeChatMode,
  activeGeminiRole,
  onChangeGeminiRole,
  geminiWebSearch,
  onToggleGeminiWebSearch,
  messages,
  geminiMessages,
  isThinking,
  isGeminiThinking,
  isListening,
  recognitionSupported,
  synthesisSupported,
  apiError,
  geminiError,
  preferredProvider,
  providers,
  onChangePreferredProvider,
  onSendMessage,
  onSendGeminiMessage,
  onToggleListen,
  onSpeakText,
  onClearHistory,
  onClearGeminiRoleHistory,
  onNavigate,
}) => {
  const [input, setInput] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeRoleMeta =
    GEMINI_ROLES.find((r) => r.id === activeGeminiRole) ?? GEMINI_ROLES[1];
  const roleThread = geminiMessages.filter((m) => m.roleId === activeGeminiRole);
  const busy = chatMode === 'commands' ? isThinking : isGeminiThinking;
  const activeError = chatMode === 'commands' ? apiError : geminiError;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, roleThread.length, busy, chatMode, activeGeminiRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setInput('');
    if (chatMode === 'gemini') {
      await onSendGeminiMessage(trimmed, activeGeminiRole, geminiWebSearch, 'text');
    } else {
      await onSendMessage(trimmed, 'text');
    }
  };

  const handleStarterClick = async (promptText: string) => {
    if (busy) return;
    await onSendGeminiMessage(promptText, activeGeminiRole, geminiWebSearch, 'text');
  };

  const getIntentLink = (intent?: string): { label: string; module: ModuleId } | null => {
    switch (intent) {
      case 'create_task':
        return { label: 'Open Daily Tasks', module: 'tasks' };
      case 'create_reminder':
        return { label: 'Open Reminders', module: 'reminders' };
      case 'draft_email':
        return { label: 'Review Email Draft', module: 'email' };
      case 'prepare_computer_command':
        return { label: 'Review Computer Queue', module: 'computer' };
      case 'research':
        return { label: 'Open Research Assistant', module: 'research' };
      case 'add_enquiry':
        return { label: 'Open Business Overview', module: 'business' };
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[560px] rounded-2xl border border-slate-800 bg-[#071022]/90 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex rounded-lg border border-slate-800 bg-[#040915] p-1"
            role="tablist"
            aria-label="Chat mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chatMode === 'commands'}
              onClick={() => onChangeChatMode('commands')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                chatMode === 'commands'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              JARVIS Commands
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatMode === 'gemini'}
              onClick={() => onChangeChatMode('gemini')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                chatMode === 'gemini'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Gemini Specialist Chat
            </button>
          </div>
          <p className="hidden md:block text-xs text-slate-400">
            {chatMode === 'commands'
              ? 'Creates tasks, reminders, drafts & queries across Gemini, Claude & ChatGPT'
              : `${activeRoleMeta.modelLabel} · Multi-turn conversation history`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {chatMode === 'commands' ? (
            <select
              value={preferredProvider}
              onChange={(e) =>
                onChangePreferredProvider(e.target.value as RequestedAIProvider)
              }
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none"
              aria-label="Select chat AI engine"
            >
              <option value="auto">Auto Smart</option>
              <option value="gemini">Gemini</option>
              <option value="claude">
                Claude {providers?.claude.configured ? '' : '(Setup)'}
              </option>
              <option value="chatgpt">
                ChatGPT {providers?.chatgpt.configured ? '' : '(Setup)'}
              </option>
            </select>
          ) : (
            <button
              type="button"
              onClick={onToggleGeminiWebSearch}
              aria-pressed={geminiWebSearch}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                geminiWebSearch
                  ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{geminiWebSearch ? 'Web Search On' : 'Web Search Off'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-300 transition-colors whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Gemini Role Selector Strip */}
      {chatMode === 'gemini' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 border-b border-slate-800/90 bg-[#050C1B] px-4 py-3">
          {GEMINI_ROLES.map((role) => {
            const Icon = role.icon;
            const selected = role.id === activeGeminiRole;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => onChangeGeminiRole(role.id)}
                className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors ${
                  selected
                    ? 'border-cyan-500/50 bg-cyan-500/12 text-slate-50'
                    : 'border-slate-800 bg-[#071022]/80 text-slate-300 hover:border-slate-700 hover:text-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      selected ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                  />
                  <span>{role.label}</span>
                </div>
                <span className="mt-0.5 text-[11px] font-mono text-slate-400 truncate w-full">
                  {role.modelLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
        {chatMode === 'commands' ? (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const intentLink = !isUser ? getIntentLink(msg.intent) : null;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1.5 flex items-center gap-2 text-xs text-slate-400">
                  <span
                    className={
                      isUser ? 'text-slate-300 font-medium' : 'text-cyan-400 font-medium'
                    }
                  >
                    {isUser
                      ? 'You'
                      : msg.providerUsed
                      ? `NEXT JARVIS · ${
                          msg.providerUsed === 'claude'
                            ? 'Claude'
                            : msg.providerUsed === 'chatgpt'
                            ? 'ChatGPT'
                            : 'Gemini'
                        }`
                      : 'NEXT JARVIS'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {msg.source === 'voice' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Voice</span>
                    </>
                  )}
                </div>

                <div
                  className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-blue-600/25 border border-blue-500/35 text-slate-100'
                      : 'bg-[#0B1730] border border-slate-800 text-slate-100'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {!isUser && (msg.actionSummary || intentLink || synthesisSupported) && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-2.5 text-xs">
                      <span className="text-cyan-300/90">
                        {msg.actionSummary ||
                          (msg.needsConfirmation ? 'Approval required before execution' : '')}
                      </span>

                      <div className="flex items-center gap-3 ml-auto">
                        {intentLink && (
                          <button
                            type="button"
                            onClick={() => onNavigate(intentLink.module)}
                            className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-medium transition-colors"
                          >
                            <span>{intentLink.label}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {synthesisSupported && (
                          <button
                            type="button"
                            onClick={() => onSpeakText(msg.text)}
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-cyan-300 transition-colors"
                            aria-label="Read message aloud"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Speak</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        ) : roleThread.length === 0 ? (
          <div className="mx-auto max-w-xl py-8 space-y-5 text-center">
            <div className="space-y-1.5">
              <p className="text-xs font-mono text-cyan-400">{activeRoleMeta.modelLabel}</p>
              <h3 className="font-display text-lg font-semibold text-slate-100">
                {activeRoleMeta.label} Ready
              </h3>
              <p className="text-sm text-slate-400">{activeRoleMeta.subtitle}</p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 text-left">
              {activeRoleMeta.starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void handleStarterClick(prompt)}
                  className="rounded-xl border border-slate-800 bg-[#0B1730]/80 px-4 py-3 text-xs text-slate-200 hover:border-cyan-500/40 hover:text-cyan-100 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          roleThread.map((msg) => {
            const isUser = msg.role === 'user';
            const validSources = (msg.sources ?? []).filter((s) => isSafeHttpUrl(s.url));
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span
                    className={
                      isUser ? 'text-slate-300 font-medium' : 'text-cyan-400 font-medium'
                    }
                  >
                    {isUser
                      ? 'You'
                      : `${activeRoleMeta.label} · ${msg.modelUsed || 'gemini-4-hydrogen'}`}
                  </span>
                  {msg.durationMs ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {(msg.durationMs / 1000).toFixed(1)}s
                      </span>
                    </>
                  ) : null}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {msg.source === 'voice' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Voice</span>
                    </>
                  )}
                </div>

                <div
                  className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-blue-600/25 border border-blue-500/35 text-slate-100'
                      : 'bg-[#0B1730] border border-slate-800 text-slate-100'
                  }`}
                >
                  {isUser ? (
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <SafeMarkdownView content={msg.text} compact />
                  )}

                  {!isUser && validSources.length > 0 && (
                    <div className="mt-3 border-t border-slate-800/80 pt-2.5 space-y-1.5">
                      <p className="text-[11px] text-slate-400">Live web sources</p>
                      <div className="flex flex-wrap gap-3 text-xs">
                        {validSources.slice(0, 6).map((src, idx) => (
                          <a
                            key={`${src.url}-${idx}`}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
                          >
                            <span className="max-w-[220px] truncate">{src.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {!isUser && synthesisSupported && (
                    <div className="mt-2.5 flex justify-end border-t border-slate-800/80 pt-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onSpeakText(msg.text)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-cyan-300 transition-colors"
                        aria-label="Read message aloud"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Speak</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {busy && (
          <div className="flex flex-col items-start">
            <span className="mb-1.5 text-xs font-medium text-cyan-400">
              {chatMode === 'gemini' ? activeRoleMeta.label : 'NEXT JARVIS'}
            </span>
            <div className="rounded-xl border border-cyan-500/25 bg-[#0B1730] px-4 py-3 text-sm text-cyan-200 flex items-center gap-2.5">
              <span className="h-4 w-4 rounded-full border-2 border-cyan-400/30 border-t-cyan-300 animate-spin" />
              <span>
                {chatMode === 'gemini'
                  ? geminiWebSearch
                    ? 'Searching live web & reasoning...'
                    : `Thinking with ${activeRoleMeta.label}...`
                  : 'Processing your command...'}
              </span>
            </div>
          </div>
        )}

        {activeError && (
          <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{activeError}</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-slate-800 bg-[#050B18] p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleListen}
            disabled={!recognitionSupported || busy}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isListening
                ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                : 'border-slate-700 bg-slate-900 text-cyan-300 hover:border-cyan-500/50 disabled:opacity-40'
            }`}
          >
            {recognitionSupported ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              chatMode === 'gemini'
                ? `Message ${activeRoleMeta.label}${geminiWebSearch ? ' (with live Google Search)' : ''}...`
                : 'Ask JARVIS anything, add a task, draft an email, or set a reminder...'
            }
            className="flex-1 h-11 rounded-lg border border-slate-700/80 bg-[#071022] px-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
            disabled={busy}
          />

          <button
            type="submit"
            disabled={!input.trim() || busy}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-cyan-600 px-4 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>

      <ConfirmModal
        open={confirmClearOpen}
        title={
          chatMode === 'gemini'
            ? `Clear ${activeRoleMeta.label} thread?`
            : 'Clear conversation history?'
        }
        description={
          chatMode === 'gemini'
            ? `This will remove saved messages for the ${activeRoleMeta.label} chatbot role on this device.`
            : "This will remove the saved chat messages from this device's local storage. Your tasks, reminders, and business records will not be affected."
        }
        confirmLabel="Clear Thread"
        destructive
        onConfirm={() => {
          if (chatMode === 'gemini') {
            onClearGeminiRoleHistory(activeGeminiRole);
          } else {
            onClearHistory();
          }
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
