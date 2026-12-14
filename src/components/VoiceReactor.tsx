import React from 'react';
import { Mic, MicOff, Square, Volume2, VolumeX } from 'lucide-react';

export type ReactorState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface VoiceReactorProps {
  state: ReactorState;
  voiceEnabled: boolean;
  recognitionSupported: boolean;
  onToggleListen: () => void;
  onStopAll: () => void;
  onToggleVoice: () => void;
}

export const VoiceReactor: React.FC<VoiceReactorProps> = ({
  state,
  voiceEnabled,
  recognitionSupported,
  onToggleListen,
  onStopAll,
  onToggleVoice,
}) => {
  const stateLabel =
    state === 'listening'
      ? 'Listening to your voice'
      : state === 'thinking'
      ? 'Analyzing command'
      : state === 'speaking'
      ? 'Speaking response'
      : 'Ready for voice or text command';

  const ringColor =
    state === 'listening'
      ? '#22D3EE'
      : state === 'thinking'
      ? '#60A5FA'
      : state === 'speaking'
      ? '#38BDF8'
      : '#0EA5E9';

  const outerGlow =
    state === 'listening'
      ? 'shadow-[0_0_70px_rgba(34,211,238,0.34)]'
      : state === 'thinking'
      ? 'shadow-[0_0_64px_rgba(59,130,246,0.32)]'
      : state === 'speaking'
      ? 'shadow-[0_0_68px_rgba(56,189,248,0.30)]'
      : 'shadow-[0_0_42px_rgba(14,165,233,0.16)]';

  return (
    <div className="flex flex-col items-center">
      {/* Central Animated Circular AI Voice Reactor */}
      <div className="relative flex items-center justify-center w-60 h-60 sm:w-72 sm:h-72 select-none">
        {/* Ambient radial core light */}
        <div
          className={`absolute inset-6 rounded-full transition-all duration-300 ${outerGlow}`}
          style={{
            background:
              state === 'listening'
                ? 'radial-gradient(circle, rgba(34,211,238,0.22) 0%, rgba(14,165,233,0.06) 55%, transparent 74%)'
                : 'radial-gradient(circle, rgba(14,165,233,0.16) 0%, rgba(37,99,235,0.05) 55%, transparent 74%)',
          }}
        />

        {/* Outer concentric precision SVG rings */}
        <svg
          viewBox="0 0 280 280"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Outer segmented telemetry ring */}
          <g className={state === 'thinking' ? 'animate-reactor-fast origin-center' : 'animate-reactor-slow origin-center'}>
            <circle
              cx="140"
              cy="140"
              r="130"
              fill="none"
              stroke="rgba(56, 189, 248, 0.22)"
              strokeWidth="1.2"
              strokeDasharray="18 10 6 10"
            />
            <circle
              cx="140"
              cy="140"
              r="122"
              fill="none"
              stroke={ringColor}
              strokeOpacity={state === 'idle' ? 0.35 : 0.78}
              strokeWidth="2"
              strokeDasharray="46 32 14 28"
              strokeLinecap="round"
            />
          </g>

          {/* Counter-rotating inner precision arc */}
          <g className={state === 'listening' || state === 'speaking' ? 'animate-reactor-reverse origin-center' : 'animate-reactor-slow origin-center'}>
            <circle
              cx="140"
              cy="140"
              r="104"
              fill="none"
              stroke="rgba(59, 130, 246, 0.42)"
              strokeWidth="1.5"
              strokeDasharray="24 14 8 14"
            />
            {/* 12 crisp radial ticks */}
            {Array.from({ length: 12 }).map((_, idx) => {
              const angle = idx * 30;
              return (
                <line
                  key={angle}
                  x1="140"
                  y1="44"
                  x2="140"
                  y2={idx % 3 === 0 ? '54' : '49'}
                  stroke={ringColor}
                  strokeOpacity={idx % 3 === 0 ? 0.7 : 0.32}
                  strokeWidth={idx % 3 === 0 ? '2' : '1.2'}
                  transform={`rotate(${angle} 140 140)`}
                />
              );
            })}
          </g>

          {/* Inner core halo ring */}
          <circle
            cx="140"
            cy="140"
            r="84"
            fill="rgba(6, 13, 31, 0.85)"
            stroke={ringColor}
            strokeOpacity={state === 'idle' ? 0.42 : 0.9}
            strokeWidth="1.8"
          />
        </svg>

        {/* Central Interactive Microphone Button */}
        <button
          type="button"
          onClick={onToggleListen}
          disabled={!recognitionSupported && state === 'idle'}
          aria-label={state === 'listening' ? 'Stop listening' : 'Start voice command'}
          className={`relative z-10 flex flex-col items-center justify-center w-36 h-36 sm:w-40 sm:h-40 rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#030712] ${
            state === 'listening'
              ? 'border-cyan-300 bg-gradient-to-b from-cyan-500/30 to-blue-700/35 text-cyan-100 scale-[1.03]'
              : state === 'thinking'
              ? 'border-blue-400/70 bg-gradient-to-b from-blue-500/25 to-slate-900/90 text-blue-100'
              : state === 'speaking'
              ? 'border-sky-300/80 bg-gradient-to-b from-sky-500/25 to-slate-900/90 text-sky-100'
              : 'border-cyan-500/45 bg-gradient-to-b from-[#0C1C38] to-[#060E20] text-cyan-200 hover:border-cyan-300/80 hover:from-[#10264B] hover:to-[#08132B]'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {/* Audio equalizer bars during listening or speaking */}
          {state === 'listening' || state === 'speaking' ? (
            <div className="flex items-center justify-center gap-1.5 h-10 mb-1.5" aria-hidden="true">
              {[0, 120, 240, 80, 180].map((delay, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-full bg-cyan-300 animate-reactor-wave"
                  style={{
                    height: i === 2 ? '34px' : i === 1 || i === 3 ? '24px' : '16px',
                    animationDelay: `${delay}ms`,
                  }}
                />
              ))}
            </div>
          ) : state === 'thinking' ? (
            <div className="h-9 w-9 mb-2 rounded-full border-2 border-cyan-400/30 border-t-cyan-300 animate-spin" />
          ) : recognitionSupported ? (
            <Mic className="h-9 w-9 mb-1.5 text-cyan-300" />
          ) : (
            <MicOff className="h-8 w-8 mb-1.5 text-slate-400" />
          )}

          <span className="font-display text-xs font-semibold tracking-wider text-cyan-100">
            {state === 'listening'
              ? 'TAP TO STOP'
              : state === 'thinking'
              ? 'THINKING'
              : state === 'speaking'
              ? 'SPEAKING'
              : 'TAP TO SPEAK'}
          </span>
        </button>
      </div>

      {/* Explicit state text readout */}
      <p className="mt-3 text-sm font-medium text-cyan-200/90 tracking-wide">
        {stateLabel}
      </p>

      {/* Direct Voice Controls: Start, Stop, Mute/Voice On-Off */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={onToggleListen}
          disabled={!recognitionSupported}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap min-h-[44px] ${
            state === 'listening'
              ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
              : 'bg-blue-600 text-white hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500'
          }`}
        >
          <Mic className="h-4 w-4" />
          <span>{state === 'listening' ? 'Listening' : 'Start Listening'}</span>
        </button>

        <button
          type="button"
          onClick={onStopAll}
          disabled={state === 'idle'}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap min-h-[44px]"
        >
          <Square className="h-3.5 w-3.5" />
          <span>Stop</span>
        </button>

        <button
          type="button"
          onClick={onToggleVoice}
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap min-h-[44px] ${
            voiceEnabled
              ? 'border-cyan-500/40 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-950/70'
              : 'border-slate-700 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          <span>{voiceEnabled ? 'Voice On' : 'Voice Muted'}</span>
        </button>
      </div>
    </div>
  );
};
