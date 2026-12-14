import React, { useState } from 'react';
import {
  ArrowRight,
  Send,
  Volume2,
  AlertCircle,
  Globe,
  CheckCircle2,
  Clock,
  Briefcase,
  GraduationCap,
  Hand,
  Zap,
  Cpu,
} from 'lucide-react';
import {
  ChatMessage,
  ModuleId,
  ProviderStatusMap,
  RequestedAIProvider,
  VoiceSettings,
} from '../types';
import { ReactorState, VoiceReactor } from './VoiceReactor';

interface VoiceHubModuleProps {
  reactorState: ReactorState;
  recognitionSupported: boolean;
  synthesisSupported: boolean;
  interimTranscript: string;
  speechError: string | null;
  apiError: string | null;
  latestReply: ChatMessage | null;
  voiceSettings: VoiceSettings;
  providers: ProviderStatusMap | null;
  voices: SpeechSynthesisVoice[];
  activeVoice: SpeechSynthesisVoice | null;
  onUpdateVoiceSettings: (patch: Partial<VoiceSettings>) => void;
  onToggleListen: () => void;
  onStopAll: () => void;
  onSubmitCommand: (text: string, source: 'voice' | 'text') => Promise<void>;
  onSpeakText: (text: string) => void;
  onNavigate: (mod: ModuleId) => void;
  clapWake: {
    supported: boolean;
    isArmed: boolean;
    audioLevel: number;
    thresholdPercent: number;
    clapError: string | null;
    justTriggeredLabel: string | null;
    comboAwaitingFlick: boolean;
    onTestClap: () => void;
  };
  counts: {
    todayTasks: number;
    pendingTasks: number;
    upcomingReminders: number;
    futurexEnquiries: number;
    rankRiseFollowUps: number;
  };
}

const SAMPLE_COMMANDS = [
  'Jarvis, add a task to prepare an Instagram advertisement.',
  'Remind me to review Chemistry NEET batch notes in 30 minutes.',
  'Give me a summary of my tasks and business follow-ups today.',
  'Aaj ke pending tasks aur reminders batao.',
];

export const VoiceHubModule: React.FC<VoiceHubModuleProps> = ({
  reactorState,
  recognitionSupported,
  synthesisSupported,
  interimTranscript,
  speechError,
  apiError,
  latestReply,
  voiceSettings,
  providers,
  voices,
  activeVoice,
  onUpdateVoiceSettings,
  onToggleListen,
  onStopAll,
  onSubmitCommand,
  onSpeakText,
  onNavigate,
  clapWake,
  counts,
}) => {
  const [commandInput, setCommandInput] = useState('');

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed || reactorState === 'thinking') return;
    setCommandInput('');
    await onSubmitCommand(trimmed, 'text');
  };

  return (
    <div className="space-y-8">
      {/* Main Hero Command Panel */}
      <section className="rounded-2xl border border-cyan-500/20 bg-[#071022]/90 p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col items-center text-center">
          <p className="font-mono text-xs tracking-[0.24em] text-cyan-400">
            NEXT JARVIS ONLINE
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-slate-50">
            GOOD EVENING, SIR
          </h1>
          <p className="mt-2 max-w-xl text-sm sm:text-base text-slate-400">
            Speak naturally in English, Hindi, or Hinglish—or type a command below to manage tasks, reminders, emails, research, and business operations.
          </p>

          {/* Language & Voice Quick Bar */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
              <Globe className="h-3.5 w-3.5 text-cyan-400" />
              <span className="text-slate-400">Language</span>
              <select
                value={voiceSettings.recognitionLang}
                onChange={(e) =>
                  onUpdateVoiceSettings({
                    recognitionLang: e.target.value as VoiceSettings['recognitionLang'],
                  })
                }
                className="bg-transparent text-slate-100 focus:outline-none cursor-pointer"
                aria-label="Speech recognition language"
              >
                <option value="en-IN" className="bg-slate-900">English / Hinglish (India)</option>
                <option value="hi-IN" className="bg-slate-900">Hindi (हिन्दी / Hinglish)</option>
                <option value="en-US" className="bg-slate-900">English (International)</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              <span className="text-slate-400">AI Engine</span>
              <select
                value={voiceSettings.preferredAIProvider}
                onChange={(e) =>
                  onUpdateVoiceSettings({
                    preferredAIProvider: e.target.value as RequestedAIProvider,
                  })
                }
                className="bg-transparent text-slate-100 focus:outline-none cursor-pointer"
                aria-label="Select AI engine"
              >
                <option value="auto" className="bg-slate-900">Auto Smart</option>
                <option value="gemini" className="bg-slate-900">Gemini (Connected)</option>
                <option value="claude" className="bg-slate-900">
                  Claude {providers?.claude.configured ? '(Connected)' : '(Add Secret)'}
                </option>
                <option value="chatgpt" className="bg-slate-900">
                  ChatGPT {providers?.chatgpt.configured ? '(Connected)' : '(Add Secret)'}
                </option>
              </select>
            </label>

            {synthesisSupported && voices.length > 0 && (
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 max-w-xs">
                <Volume2 className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                <span className="text-slate-400 shrink-0">Voice</span>
                <select
                  value={voiceSettings.selectedVoiceURI || activeVoice?.voiceURI || ''}
                  onChange={(e) => onUpdateVoiceSettings({ selectedVoiceURI: e.target.value })}
                  className="bg-transparent text-slate-100 focus:outline-none truncate max-w-[180px] cursor-pointer"
                  aria-label="Select spoken response voice"
                >
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI} className="bg-slate-900">
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* Central Circular AI Voice Reactor */}
          <div className="mt-7">
            <VoiceReactor
              state={reactorState}
              voiceEnabled={voiceSettings.voiceEnabled}
              recognitionSupported={recognitionSupported}
              onToggleListen={onToggleListen}
              onStopAll={onStopAll}
              onToggleVoice={() =>
                onUpdateVoiceSettings({ voiceEnabled: !voiceSettings.voiceEnabled })
              }
            />
          </div>

          {/* Instant Clap & Finger Flick Wake Panel */}
          <div
            className={`mt-6 w-full max-w-2xl rounded-xl border p-4 text-left transition-colors ${
              clapWake.justTriggeredLabel
                ? 'border-cyan-300 bg-cyan-950/50'
                : clapWake.comboAwaitingFlick
                ? 'border-amber-400/60 bg-amber-950/25'
                : voiceSettings.clapWakeEnabled && clapWake.isArmed
                ? 'border-cyan-500/40 bg-[#051024]'
                : 'border-slate-800 bg-[#050B18]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    voiceSettings.clapWakeEnabled && clapWake.isArmed
                      ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  <Hand className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm font-semibold text-slate-100">
                      Clap &amp; Finger Flick Wake
                    </h2>
                    <span className="text-xs text-slate-400">·</span>
                    <span
                      className={`text-xs font-medium ${
                        clapWake.justTriggeredLabel
                          ? 'text-cyan-300'
                          : clapWake.comboAwaitingFlick
                          ? 'text-amber-300'
                          : voiceSettings.clapWakeEnabled && clapWake.isArmed
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {clapWake.justTriggeredLabel
                        ? `${clapWake.justTriggeredLabel} — Responding now`
                        : clapWake.comboAwaitingFlick
                        ? 'Step 1 heard — now flick finger or clap again'
                        : voiceSettings.clapWakeEnabled && clapWake.isArmed
                        ? 'Armed for claps & finger flicks'
                        : 'Off'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Clap or snap/flick your fingers to wake JARVIS immediately with chime, female voice greeting, and hands-free listening.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={clapWake.onTestClap}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors whitespace-nowrap min-h-[38px]"
                >
                  <Zap className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Test Wake</span>
                </button>
                <button
                  type="button"
                  disabled={!clapWake.supported}
                  onClick={() =>
                    onUpdateVoiceSettings({
                      clapWakeEnabled: !voiceSettings.clapWakeEnabled,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap min-h-[38px] ${
                    voiceSettings.clapWakeEnabled
                      ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                      : 'bg-blue-600 text-white hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500'
                  }`}
                >
                  <span>{voiceSettings.clapWakeEnabled ? 'Turn Off' : 'Enable Wake'}</span>
                </button>
              </div>
            </div>

            {/* Live Level Meter & Fine Controls when Armed */}
            {voiceSettings.clapWakeEnabled && (
              <div className="mt-4 space-y-3 border-t border-slate-800/80 pt-3.5">
                {/* Real-time visual sound spike bar with trigger threshold line */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Live Sound Spike Meter (clap or flick finger past cyan marker)</span>
                    <span className="font-mono tabular-nums text-cyan-300">
                      {clapWake.audioLevel}% / {clapWake.thresholdPercent}%
                    </span>
                  </div>
                  <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-300 transition-[width] duration-75"
                      style={{ width: `${clapWake.audioLevel}%` }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)]"
                      style={{ left: `${clapWake.thresholdPercent}%` }}
                      title="Clap & finger flick trigger threshold"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => onUpdateVoiceSettings({ clapMode: 'any' })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        voiceSettings.clapMode === 'any'
                          ? 'bg-cyan-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Clap or Flick
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateVoiceSettings({ clapMode: 'combo' })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        voiceSettings.clapMode === 'combo'
                          ? 'bg-cyan-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Clap + Flick
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateVoiceSettings({ clapMode: 'double' })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        voiceSettings.clapMode === 'double'
                          ? 'bg-cyan-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      2x Quick
                    </button>
                  </div>

                  <label className="flex items-center gap-2.5 flex-1 max-w-xs text-slate-300">
                    <span className="text-slate-400 shrink-0">Sensitivity</span>
                    <input
                      type="range"
                      min={0.25}
                      max={0.9}
                      step={0.03}
                      value={voiceSettings.clapSensitivity}
                      onChange={(e) =>
                        onUpdateVoiceSettings({ clapSensitivity: Number(e.target.value) })
                      }
                      className="flex-1 accent-cyan-500 cursor-pointer"
                      aria-label="Clap and finger flick sensitivity"
                    />
                    <span className="font-mono tabular-nums text-cyan-300 w-8 text-right">
                      {Math.round(voiceSettings.clapSensitivity * 100)}%
                    </span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={voiceSettings.clapAutoListen}
                      onChange={(e) =>
                        onUpdateVoiceSettings({ clapAutoListen: e.target.checked })
                      }
                      className="h-3.5 w-3.5 rounded accent-cyan-500"
                    />
                    <span>Auto-listen</span>
                  </label>
                </div>

                <p className="text-[11px] text-slate-500">
                  Audio is analyzed locally in Chrome for sharp claps &amp; finger snaps only—never recorded or uploaded.
                </p>
              </div>
            )}

            {clapWake.clapError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{clapWake.clapError}</span>
              </div>
            )}
          </div>

          {/* Unsupported speech recognition clear fallback */}
          {!recognitionSupported && (
            <div className="mt-5 flex items-start gap-3 max-w-xl rounded-lg border border-amber-500/30 bg-amber-950/25 px-4 py-3 text-left text-xs text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
              <span>
                Browser speech recognition is unavailable in this browser. Voice commands work best in Chrome on Windows or Android. Full text chat and all workspace modules remain ready below.
              </span>
            </div>
          )}

          {/* Live interim transcript */}
          {interimTranscript && (
            <div className="mt-5 w-full max-w-xl rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-3 text-sm text-cyan-100">
              <span className="text-xs text-cyan-400 mr-2">Heard:</span>
              &ldquo;{interimTranscript}&rdquo;
            </div>
          )}

          {/* Error Display */}
          {(speechError || apiError) && (
            <div className="mt-4 flex items-start gap-2.5 w-full max-w-xl rounded-lg border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-left text-sm text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{speechError || apiError}</span>
            </div>
          )}

          {/* Keyboard / Text Command Input Bar */}
          <form onSubmit={handleFormSubmit} className="mt-6 w-full max-w-2xl">
            <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#040915] p-1.5 focus-within:border-cyan-400/70 transition-colors">
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder='Type a command in English, Hindi, or Hinglish — e.g. "Add a task to prepare an Instagram ad"'
                className="flex-1 bg-transparent px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                disabled={reactorState === 'thinking'}
              />
              <button
                type="submit"
                disabled={!commandInput.trim() || reactorState === 'thinking'}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap min-h-[42px]"
              >
                <Send className="h-4 w-4" />
                <span>Send</span>
              </button>
            </div>
          </form>

          {/* Suggested Quick Commands */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 max-w-2xl">
            {SAMPLE_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                disabled={reactorState === 'thinking'}
                onClick={() => onSubmitCommand(cmd, 'text')}
                className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors text-left"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>

        {/* Latest JARVIS Response Strip */}
        {latestReply && (
          <div className="mt-8 border-t border-slate-800/80 pt-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-medium text-cyan-400">
                    Latest Response
                    {latestReply.providerUsed
                      ? ` (${
                          latestReply.providerUsed === 'claude'
                            ? 'Claude'
                            : latestReply.providerUsed === 'chatgpt'
                            ? 'ChatGPT'
                            : 'Gemini'
                        })`
                      : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {new Date(latestReply.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {latestReply.actionSummary && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-300">{latestReply.actionSummary}</span>
                    </>
                  )}
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-slate-100">
                  {latestReply.text}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {synthesisSupported && (
                  <button
                    type="button"
                    onClick={() => onSpeakText(latestReply.text)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 transition-colors whitespace-nowrap"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Read Aloud</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('chat')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-3 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-950/60 transition-colors whitespace-nowrap"
                >
                  <span>Full Chat</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Live Local Workspace Summary Row (Real Counts Only) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left rounded-xl border border-slate-800 bg-[#071022]/80 p-5 hover:border-cyan-500/40 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Today&apos;s Tasks</span>
            <CheckCircle2 className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-100">
            {counts.todayTasks}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {counts.pendingTasks} pending overall
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reminders')}
          className="text-left rounded-xl border border-slate-800 bg-[#071022]/80 p-5 hover:border-cyan-500/40 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Upcoming Reminders</span>
            <Clock className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-100">
            {counts.upcomingReminders}
          </p>
          <p className="mt-1 text-xs text-slate-400">Active browser alert queue</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('futurex')}
          className="text-left rounded-xl border border-slate-800 bg-[#071022]/80 p-5 hover:border-cyan-500/40 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Next FutureX Enquiries</span>
            <Briefcase className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-100">
            {counts.futurexEnquiries}
          </p>
          <p className="mt-1 text-xs text-slate-400">Client pipeline records</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rankrise')}
          className="text-left rounded-xl border border-slate-800 bg-[#071022]/80 p-5 hover:border-cyan-500/40 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Rank Rise Follow-Ups</span>
            <GraduationCap className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-100">
            {counts.rankRiseFollowUps}
          </p>
          <p className="mt-1 text-xs text-slate-400">Student enquiries tracked</p>
        </button>
      </section>
    </div>
  );
};
