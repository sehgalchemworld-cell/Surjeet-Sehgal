import React, { useState, useRef } from 'react';
import {
  Download,
  History,
  LogOut,
  Shield,
  Trash2,
  Upload,
  Volume2,
  Wrench,
} from 'lucide-react';
import { ActivityLogItem, VoiceSettings } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface SettingsHistoryModuleProps {
  voiceSettings: VoiceSettings;
  voices: SpeechSynthesisVoice[];
  activeVoice: SpeechSynthesisVoice | null;
  synthesisSupported: boolean;
  activityLogs: ActivityLogItem[];
  onUpdateVoiceSettings: (patch: Partial<VoiceSettings>) => void;
  onTestVoice: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => { ok: boolean; message: string };
  onResetAllData: () => void;
  onClearActivityLog: () => void;
  onDisconnectSession: () => void;
}

export const SettingsHistoryModule: React.FC<SettingsHistoryModuleProps> = ({
  voiceSettings,
  voices,
  activeVoice,
  synthesisSupported,
  activityLogs,
  onUpdateVoiceSettings,
  onTestVoice,
  onExportBackup,
  onImportBackup,
  onResetAllData,
  onClearActivityLog,
  onDisconnectSession,
}) => {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportBackup(text);
      setImportStatus(result.message);
    } catch {
      setImportStatus('Could not read the selected backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">
            Settings &amp; Activity History
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Configure female voice synthesis, review safety safeguards, back up local data, and inspect workspace logs.
          </p>
        </div>

        <button
          type="button"
          onClick={onDisconnectSession}
          className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-950/60 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" />
          <span>Disconnect &amp; Lock Session</span>
        </button>
      </div>

      {/* Voice & Speech Configuration */}
      <section className="rounded-xl border border-slate-800 bg-[#071022]/90 p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-5 w-5 text-cyan-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Voice &amp; Speech Output
            </h3>
          </div>
          {synthesisSupported && (
            <button
              type="button"
              onClick={onTestVoice}
              className="rounded-lg border border-cyan-500/35 bg-cyan-950/40 px-3.5 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-950/70 transition-colors"
            >
              Test Female Voice
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs text-slate-300">
            <span className="block text-slate-400">Recognition Language (English, Hindi &amp; Hinglish)</span>
            <select
              value={voiceSettings.recognitionLang}
              onChange={(e) =>
                onUpdateVoiceSettings({
                  recognitionLang: e.target.value as VoiceSettings['recognitionLang'],
                })
              }
              className="w-full rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
            >
              <option value="en-IN">English &amp; Hinglish (en-IN)</option>
              <option value="hi-IN">Hindi &amp; Hinglish (hi-IN)</option>
              <option value="en-US">English International (en-US)</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs text-slate-300">
            <span className="block text-slate-400">
              Preferred Spoken Voice (defaults to available female English/Hindi voice)
            </span>
            <select
              value={voiceSettings.selectedVoiceURI || activeVoice?.voiceURI || ''}
              onChange={(e) => onUpdateVoiceSettings({ selectedVoiceURI: e.target.value })}
              className="w-full rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
              disabled={!voices.length}
            >
              {voices.length === 0 ? (
                <option value="">Default browser voice</option>
              ) : (
                voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))
              )}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
          <label className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Speech Rate</span>
              <span className="font-mono tabular-nums text-cyan-300">
                {voiceSettings.speechRate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={voiceSettings.speechRate}
              onChange={(e) => onUpdateVoiceSettings({ speechRate: Number(e.target.value) })}
              className="w-full accent-cyan-500 cursor-pointer"
            />
          </label>

          <label className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Voice Pitch</span>
              <span className="font-mono tabular-nums text-cyan-300">
                {voiceSettings.speechPitch.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.25}
              step={0.05}
              value={voiceSettings.speechPitch}
              onChange={(e) => onUpdateVoiceSettings({ speechPitch: Number(e.target.value) })}
              className="w-full accent-cyan-500 cursor-pointer"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-6 border-t border-slate-800/80 pt-4 text-sm text-slate-200">
          <label className="inline-flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={voiceSettings.voiceEnabled}
              onChange={(e) => onUpdateVoiceSettings({ voiceEnabled: e.target.checked })}
              className="h-4 w-4 rounded accent-cyan-500"
            />
            <span>Enable spoken responses</span>
          </label>

          <label className="inline-flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={voiceSettings.autoSpeak}
              onChange={(e) => onUpdateVoiceSettings({ autoSpeak: e.target.checked })}
              className="h-4 w-4 rounded accent-cyan-500"
            />
            <span>Automatically read new JARVIS replies aloud</span>
          </label>

          <label className="inline-flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={voiceSettings.clapWakeEnabled}
              onChange={(e) => onUpdateVoiceSettings({ clapWakeEnabled: e.target.checked })}
              className="h-4 w-4 rounded accent-cyan-500"
            />
            <span>Respond immediately on clap or finger flick</span>
          </label>
        </div>
      </section>

      {/* Safety, Privacy & Setup Information */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl border border-slate-800 bg-[#071022]/90 p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-cyan-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Safety &amp; Privacy Guardrails
            </h3>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-slate-300 list-disc pl-4">
            <li>Gemini AI calls run exclusively through the server-side backend; credentials never appear in browser code.</li>
            <li>Microphone listening starts only when you click the mic button and stops immediately when released or stopped.</li>
            <li>Financial transactions (payments, UPI, transfers) are explicitly refused by policy.</li>
            <li>Deletions, emails, and prepared computer commands require explicit confirmation before proceeding.</li>
            <li>No private messages, call logs, or device contacts are accessed without your direct authorization.</li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#071022]/90 p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <Wrench className="h-5 w-5 text-sky-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Setup &amp; Device Notes
            </h3>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-slate-300 list-disc pl-4">
            <li>
              <strong>Windows &amp; Android Chrome:</strong> Grant microphone permission when prompted to activate voice recognition for English, Hindi, and Hinglish.
            </li>
            <li>
              <strong>Notifications:</strong> Enable browser notifications in the Reminder Manager. Alerts fire while Chrome stays open; closed-device reminders require a future push service.
            </li>
            <li>
              <strong>Local Persistence:</strong> Tasks, reminders, and business entries persist in browser local storage. Use Backup JSON below to move data across devices.
            </li>
            <li>
              <strong>Windows Automation:</strong> Install and pair a local Windows helper agent later to execute approved commands from the Computer Assistant queue.
            </li>
          </ul>
        </section>
      </div>

      {/* Local Data Persistence Controls */}
      <section className="rounded-xl border border-slate-800 bg-[#071022]/90 p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-100">
          Local Storage &amp; Backup
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span>Import JSON Backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-950/25 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-950/50 transition-colors ml-auto"
          >
            <Trash2 className="h-4 w-4" />
            <span>Reset Local Data</span>
          </button>
        </div>

        {importStatus && <p className="text-xs text-cyan-300">{importStatus}</p>}
      </section>

      {/* Activity History Log */}
      <section className="rounded-xl border border-slate-800 bg-[#071022]/90 overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Activity History
            </h3>
          </div>
          {activityLogs.length > 0 && (
            <button
              type="button"
              onClick={onClearActivityLog}
              className="text-xs text-slate-400 hover:text-rose-300 transition-colors"
            >
              Clear Log
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-800/80 max-h-80 overflow-y-auto">
          {activityLogs.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">No activity logged yet.</p>
          ) : (
            activityLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-6 py-3 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-200">{log.action}</span>
                  <span className="text-slate-500"> · {log.module}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-slate-400">
                  <span
                    className={
                      log.outcome === 'Failed' || log.outcome === 'Blocked'
                        ? 'text-rose-400'
                        : log.outcome === 'Pending Approval'
                        ? 'text-amber-300'
                        : 'text-cyan-300'
                    }
                  >
                    {log.outcome}
                  </span>
                  <span>
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <ConfirmModal
        open={confirmResetOpen}
        title="Reset all local NEXT JARVIS data?"
        description="This restores initial demonstration data and clears your local tasks, reminders, chat messages, business records, and logs in this browser."
        confirmLabel="Reset Everything"
        destructive
        onConfirm={() => {
          onResetAllData();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
