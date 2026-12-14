import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Info,
  Monitor,
  Play,
  Plus,
  ShieldAlert,
  Terminal,
  XCircle,
} from 'lucide-react';
import { ComputerCommandItem } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface ComputerAssistantModuleProps {
  commands: ComputerCommandItem[];
  onAddCommand: (cmd: Omit<ComputerCommandItem, 'id' | 'status'>) => void;
  onUpdateCommandStatus: (
    id: string,
    status: ComputerCommandItem['status'],
    lastAttempt?: string
  ) => void;
  onLogActivity: (
    module: string,
    action: string,
    outcome: 'Completed' | 'Pending Approval' | 'Blocked' | 'Failed' | 'Info'
  ) => void;
}

const LOCAL_HELPER_SPEC = `// Future Local Windows Automation Agent Blueprint (Runs on 127.0.0.1:4820)
// 1. Install Node.js or Python helper locally on Windows.
// 2. Pair with NEXT JARVIS using a short-lived local session token.
// 3. Whitelist only explicitly approved commands (never arbitrary shell execution).
// 4. Return structured JSON { ok: true|false, stdout, stderr } back to NEXT JARVIS.`;

export const ComputerAssistantModule: React.FC<ComputerAssistantModuleProps> = ({
  commands,
  onAddCommand,
  onUpdateCommandStatus,
  onLogActivity,
}) => {
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<ComputerCommandItem['category']>('Applications');
  const [description, setDescription] = useState('');
  const [commandPreview, setCommandPreview] = useState('');
  const [approvalTarget, setApprovalTarget] = useState<ComputerCommandItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handlePrepareCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !commandPreview.trim()) return;
    onAddCommand({
      label: label.trim(),
      category,
      description: description.trim() || 'Prepared custom Windows automation command.',
      commandPreview: commandPreview.trim(),
    });
    onLogActivity('Computer Assistant', `Prepared command: ${label.trim()}`, 'Pending Approval');
    setLabel('');
    setDescription('');
    setCommandPreview('');
  };

  const handleApproveExecution = () => {
    if (!approvalTarget) return;
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    // Honest behavior: never pretend a browser app executed a Windows command without a paired local helper.
    onUpdateCommandStatus(approvalTarget.id, 'Helper Offline', timestamp);
    onLogActivity(
      'Computer Assistant',
      `Approved "${approvalTarget.label}" — execution not run because local Windows helper is not connected`,
      'Failed'
    );
    setApprovalTarget(null);
  };

  const handleCopyCommand = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">
            Computer Assistant
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Prepare, review, and approve Windows automation commands for future connection to a local desktop helper agent.
          </p>
        </div>
        <div className="text-xs font-medium text-amber-300">
          Local Windows Helper: Not Connected
        </div>
      </div>

      {/* Honest Browser Security Boundary Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3.5 text-xs leading-relaxed text-amber-100/90">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
        <p>
          <strong className="font-semibold text-amber-200">Browser Safety Boundary:</strong> A browser-based web app cannot directly launch Windows applications, modify local files, or execute PowerShell commands without an installed local Windows automation helper. Commands below are staged for review, explicit user approval, and manual copy until your local agent is paired.
        </p>
      </div>

      {/* Prepare New Command Form */}
      <form
        onSubmit={handlePrepareCommand}
        className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
      >
        <h3 className="font-display text-sm font-semibold text-slate-100">
          Prepare New Computer Command
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Command title (e.g., Open Chemistry Slides Folder)"
            className="md:col-span-2 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ComputerCommandItem['category'])}
            className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
            aria-label="Command category"
          >
            <option value="Applications">Applications</option>
            <option value="Files & Folders">Files &amp; Folders</option>
            <option value="System Controls">System Controls</option>
            <option value="Workspace Macros">Workspace Macros</option>
          </select>
        </div>

        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What should this command do?"
          className="w-full rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
        />

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            value={commandPreview}
            onChange={(e) => setCommandPreview(e.target.value)}
            placeholder='Command preview (e.g., explorer "%USERPROFILE%\\Documents")'
            className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2 font-mono text-xs text-cyan-200 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Stage Command</span>
          </button>
        </div>
      </form>

      {/* Prepared Commands Queue */}
      <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
        {commands.map((cmd) => (
          <div key={cmd.id} className="p-5 space-y-3">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Monitor className="h-4 w-4 text-cyan-400" />
                  <h4 className="text-sm font-semibold text-slate-100">{cmd.label}</h4>
                  <span className="text-xs text-slate-500">· {cmd.category}</span>
                </div>
                <p className="text-xs text-slate-400">{cmd.description}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyCommand(cmd.id, cmd.commandPreview)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/40 transition-colors whitespace-nowrap"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copiedId === cmd.id ? 'Copied' : 'Copy Command'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateCommandStatus(cmd.id, 'Awaiting Approval');
                    setApprovalTarget(cmd);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Review &amp; Approve</span>
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#040915] px-3.5 py-2.5 font-mono text-xs text-cyan-200/90 overflow-x-auto">
              {cmd.commandPreview}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {cmd.status === 'Helper Offline' ? (
                <span className="inline-flex items-center gap-1.5 text-rose-300">
                  <XCircle className="h-3.5 w-3.5" />
                  <span>
                    Execution blocked — Local Windows helper is not connected ({cmd.lastAttempt}). Copy the command manually or pair a local agent.
                  </span>
                </span>
              ) : cmd.status === 'Awaiting Approval' ? (
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <Info className="h-3.5 w-3.5" />
                  <span>Awaiting explicit user approval</span>
                </span>
              ) : cmd.status === 'Cancelled' ? (
                <span className="text-slate-400">Cancelled by user</span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-cyan-300/90">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Prepared and awaiting approval</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Future Local Windows Helper Blueprint */}
      <div className="rounded-xl border border-slate-800 bg-[#071022]/85 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Local Windows Automation Agent Integration Guide
            </h3>
          </div>
          <button
            type="button"
            onClick={() => handleCopyCommand('spec', LOCAL_HELPER_SPEC)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:text-cyan-200 transition-colors"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{copiedId === 'spec' ? 'Copied' : 'Copy Notes'}</span>
          </button>
        </div>
        <pre className="rounded-lg border border-slate-800 bg-[#040915] p-3.5 font-mono text-xs leading-relaxed text-slate-300 overflow-x-auto">
          {LOCAL_HELPER_SPEC}
        </pre>
      </div>

      <ConfirmModal
        open={Boolean(approvalTarget)}
        title="Approve prepared Windows command?"
        description={`Command: ${approvalTarget?.label ?? ''}. Because no local Windows helper agent is currently paired with this browser session, approving will verify the bridge status and report honestly without faking execution.`}
        confirmLabel="Approve & Check Bridge"
        onConfirm={handleApproveExecution}
        onCancel={() => {
          if (approvalTarget) {
            onUpdateCommandStatus(approvalTarget.id, 'Cancelled');
            onLogActivity('Computer Assistant', `Cancelled command: ${approvalTarget.label}`, 'Blocked');
          }
          setApprovalTarget(null);
        }}
      />
    </div>
  );
};
