import React, { useState, useMemo } from 'react';
import { Bell, BellRing, Check, Clock, Info, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ReminderItem } from '../types';
import { getRelativeDateTimeStr } from '../data/demoData';
import { ConfirmModal } from './ConfirmModal';

interface RemindersModuleProps {
  reminders: ReminderItem[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => Promise<void>;
  onAddReminder: (rem: Omit<ReminderItem, 'id' | 'createdAt' | 'notified' | 'completed'>) => void;
  onUpdateReminder: (id: string, patch: Partial<ReminderItem>) => void;
  onDeleteReminder: (id: string) => void;
  onSnoozeReminder: (id: string, minutes: number) => void;
}

type ReminderTab = 'upcoming' | 'completed' | 'all';

export const RemindersModule: React.FC<RemindersModuleProps> = ({
  reminders,
  notificationPermission,
  onRequestNotificationPermission,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
  onSnoozeReminder,
}) => {
  const [tab, setTab] = useState<ReminderTab>('upcoming');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [remindAt, setRemindAt] = useState(getRelativeDateTimeStr(30));
  const [pendingDelete, setPendingDelete] = useState<ReminderItem | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setNotes('');
    setRemindAt(getRelativeDateTimeStr(30));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !remindAt) return;
    if (editingId) {
      onUpdateReminder(editingId, {
        title: title.trim(),
        notes: notes.trim(),
        remindAt,
        notified: false,
        isDemo: false,
      });
    } else {
      onAddReminder({
        title: title.trim(),
        notes: notes.trim(),
        remindAt,
      });
    }
    resetForm();
  };

  const startEdit = (item: ReminderItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setNotes(item.notes);
    setRemindAt(item.remindAt);
  };

  const visibleReminders = useMemo(() => {
    return reminders
      .filter((r) => {
        if (tab === 'upcoming') return !r.completed;
        if (tab === 'completed') return r.completed;
        return true;
      })
      .sort((a, b) => a.remindAt.localeCompare(b.remindAt));
  }, [reminders, tab]);

  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">Reminder Manager</h2>
          <p className="mt-1 text-sm text-slate-400">
            Schedule personal and class alerts with desktop and Android Chrome notifications.
          </p>
        </div>

        <div className="shrink-0">
          {notificationPermission === 'granted' ? (
            <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
              <BellRing className="h-4 w-4" />
              <span>Browser Notifications Enabled</span>
            </span>
          ) : notificationPermission === 'unsupported' ? (
            <span className="text-xs text-slate-400">Notifications unavailable in this browser</span>
          ) : (
            <button
              type="button"
              onClick={onRequestNotificationPermission}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-4 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-950/70 transition-colors whitespace-nowrap"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Enable Browser Notifications</span>
            </button>
          )}
        </div>
      </div>

      {/* Explicit Honest Browser Limitation Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-sky-500/25 bg-[#08152C] px-4 py-3.5 text-xs leading-relaxed text-slate-300">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-sky-400" />
        <p>
          <strong className="font-semibold text-slate-100">Background Delivery Notice:</strong> Browser notifications trigger automatically while NEXT JARVIS is open in Chrome. Reminders may not trigger when your browser is completely closed or your device is powered off unless a background push notification service or local Windows helper is connected.
        </p>
      </div>

      {/* Add / Edit Reminder Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-100">
            {editingId ? 'Edit Reminder' : 'Create Reminder'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Reminder title (e.g., Call client about ad campaign)"
            className="md:col-span-2 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <input
            type="datetime-local"
            required
            value={remindAt}
            onChange={(e) => setRemindAt(e.target.value)}
            className="rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 font-mono focus:border-cyan-400/70 focus:outline-none"
            aria-label="Reminder date and time"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional context or notes"
            className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap min-h-[42px]"
          >
            <Plus className="h-4 w-4" />
            <span>{editingId ? 'Save Reminder' : 'Schedule Reminder'}</span>
          </button>
        </div>
      </form>

      {/* Filter Tabs */}
      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#071022] p-1">
        {(
          [
            ['upcoming', 'Upcoming'],
            ['completed', 'Completed'],
            ['all', 'All'],
          ] as [ReminderTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === id ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Reminders List */}
      <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
        {visibleReminders.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-300">No reminders in this list.</p>
            <p className="mt-1 text-xs text-slate-500">
              Schedule one above or ask JARVIS to remind you at a specific time.
            </p>
          </div>
        ) : (
          visibleReminders.map((rem) => {
            const remMs = new Date(rem.remindAt).getTime();
            const isDue = !rem.completed && !Number.isNaN(remMs) && remMs <= nowMs;

            return (
              <div
                key={rem.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 hover:bg-slate-900/40 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onUpdateReminder(rem.id, { completed: !rem.completed })}
                    aria-label={rem.completed ? 'Reopen reminder' : 'Mark reminder completed'}
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      rem.completed
                        ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                        : 'border-slate-600 bg-slate-950 hover:border-cyan-400'
                    }`}
                  >
                    {rem.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>

                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        rem.completed ? 'line-through text-slate-500' : 'text-slate-100'
                      }`}
                    >
                      {rem.title}
                    </p>
                    {rem.notes && <p className="mt-0.5 text-xs text-slate-400">{rem.notes}</p>}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-cyan-300">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(rem.remindAt).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      {isDue && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-amber-300">Due Now</span>
                        </>
                      )}
                      {rem.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-400/80">Demonstration Data</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                  {!rem.completed && (
                    <button
                      type="button"
                      onClick={() => onSnoozeReminder(rem.id, 15)}
                      className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors whitespace-nowrap"
                    >
                      Snooze +15m
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEdit(rem)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(rem)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete this reminder?"
        description={`Remove "${pendingDelete?.title ?? ''}" from your reminder schedule?`}
        confirmLabel="Delete Reminder"
        destructive
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteReminder(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
