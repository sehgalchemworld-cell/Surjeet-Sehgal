import React, { useState, useMemo } from 'react';
import {
  Check,
  Layers,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  EmotionReading,
  Priority,
  SmartPrioritizationItem,
  SmartTaskDraft,
  TaskCategory,
  TaskItem,
} from '../types';
import { getTodayDateStr } from '../data/demoData';
import { ConfirmModal } from './ConfirmModal';

interface TasksModuleProps {
  tasks: TaskItem[];
  latestEmotion: EmotionReading | null;
  onAddTask: (task: Omit<TaskItem, 'id' | 'createdAt' | 'completed'>) => void;
  onAddTasksBatch: (
    items: Array<
      Omit<TaskItem, 'id' | 'createdAt' | 'completed'> & { createReminder?: boolean }
    >
  ) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onApplySmartPrioritization: (
    updates: Array<{ id: string; priority: Priority; dueDate: string }>
  ) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onLogActivity: (module: string, action: string, outcome: 'Completed' | 'Failed' | 'Info') => void;
}

type TaskFilterTab = 'today' | 'pending' | 'completed' | 'all';
type AutomationTab = 'none' | 'decompose' | 'prioritize' | 'templates';

interface WorkflowTemplate {
  id: string;
  name: string;
  business: TaskCategory;
  summary: string;
  steps: Array<{
    title: string;
    description: string;
    priority: Priority;
    offsetDays: number;
    createReminder?: boolean;
  }>;
}

const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'tpl-fx-onboard',
    name: 'Next FutureX Client Onboarding Pack',
    business: 'Next FutureX',
    summary: '4 sequenced tasks to onboard a new agency client cleanly.',
    steps: [
      {
        title: 'Collect brand kit, Meta Business access & ad goals',
        description: 'Send onboarding checklist and confirm access credentials.',
        priority: 'High',
        offsetDays: 0,
        createReminder: true,
      },
      {
        title: 'Audit competitor ads & draft 30-day content calendar',
        description: 'Prepare hook angles for Reels, Carousels, and lead forms.',
        priority: 'High',
        offsetDays: 1,
      },
      {
        title: 'Create initial ad creatives & copy variations',
        description: 'Deliver 3 testable hooks and CTA scripts for client review.',
        priority: 'Medium',
        offsetDays: 3,
      },
      {
        title: 'Launch campaign & verify pixel / lead sheet tracking',
        description: 'Test live lead flow and share Day 1 launch confirmation.',
        priority: 'High',
        offsetDays: 4,
        createReminder: true,
      },
    ],
  },
  {
    id: 'tpl-rr-weekly',
    name: 'Rank Rise Weekly NEET/JEE Content Sprint',
    business: 'Rank Rise',
    summary: '4 sequenced tasks for lectures, short reels, and student follow-ups.',
    steps: [
      {
        title: 'Finalize high-yield Chemistry chapter sheet & PYQs',
        description: 'Select top 15 NEET/JEE questions and tricky exceptions.',
        priority: 'High',
        offsetDays: 0,
      },
      {
        title: 'Record 2 quick Chemistry concept Reels for admissions',
        description: 'Keep hooks under 3 seconds with clear NCERT callouts.',
        priority: 'Medium',
        offsetDays: 1,
      },
      {
        title: 'Call pending Rank Rise demo attendees & parents',
        description: 'Share batch timings, syllabus pace, and seat availability.',
        priority: 'High',
        offsetDays: 2,
        createReminder: true,
      },
      {
        title: 'Upload weekly practice test PDF & answer key',
        description: 'Distribute to active Class 11/12 & NEET batches.',
        priority: 'Medium',
        offsetDays: 4,
      },
    ],
  },
  {
    id: 'tpl-founder-shutdown',
    name: 'Founder Evening Reset & Next-Day Prep',
    business: 'Personal',
    summary: '3 quick habits to clear mental load and lock tomorrow’s top 3.',
    steps: [
      {
        title: 'Review completed tasks & carry forward open priorities',
        description: 'Close loops across Next FutureX and Rank Rise.',
        priority: 'Medium',
        offsetDays: 0,
      },
      {
        title: 'Pick tomorrow’s single highest-leverage 90m Deep Work block',
        description: 'Protect morning focus before checking WhatsApp/DMs.',
        priority: 'High',
        offsetDays: 0,
      },
      {
        title: 'Check upcoming reminders & batch timings for tomorrow',
        description: 'Ensure zero schedule conflicts before signing off.',
        priority: 'Low',
        offsetDays: 0,
      },
    ],
  },
];

function addDaysIso(baseIso: string, offsetDays: number): string {
  const date = new Date(`${baseIso}T00:00:00`);
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const TasksModule: React.FC<TasksModuleProps> = ({
  tasks,
  latestEmotion,
  onAddTask,
  onAddTasksBatch,
  onUpdateTask,
  onApplySmartPrioritization,
  onToggleTask,
  onDeleteTask,
  onLogActivity,
}) => {
  const todayStr = getTodayDateStr();
  const [filterTab, setFilterTab] = useState<TaskFilterTab>('all');
  const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state for add/edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(todayStr);
  const [priority, setPriority] = useState<Priority>('Medium');
  const [category, setCategory] = useState<TaskCategory>('Personal');

  // Smart Task Automation state
  const [autoTab, setAutoTab] = useState<AutomationTab>('decompose');
  const [goalInput, setGoalInput] = useState('');
  const [goalCategory, setGoalCategory] = useState<TaskCategory>('Next FutureX');
  const [goalDays, setGoalDays] = useState(7);
  const [autoLoading, setAutoLoading] = useState(false);
  const [autoError, setAutoError] = useState<string | null>(null);
  const [planSummary, setPlanSummary] = useState<string | null>(null);
  const [draftPlan, setDraftPlan] = useState<SmartTaskDraft[]>([]);

  // Auto-Prioritize state
  const [prioStrategyNote, setPrioStrategyNote] = useState<string | null>(null);
  const [prioItems, setPrioItems] = useState<SmartPrioritizationItem[]>([]);

  const [pendingDelete, setPendingDelete] = useState<TaskItem | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDueDate(todayStr);
    setPriority('Medium');
    setCategory('Personal');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingId) {
      onUpdateTask(editingId, {
        title: title.trim(),
        description: description.trim(),
        dueDate,
        priority,
        category,
        isDemo: false,
      });
    } else {
      onAddTask({
        title: title.trim(),
        description: description.trim(),
        dueDate,
        priority,
        category,
      });
    }
    resetForm();
  };

  const startEdit = (task: TaskItem) => {
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description);
    setDueDate(task.dueDate);
    setPriority(task.priority);
    setCategory(task.category);
  };

  const handleDecomposeGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalInput.trim() || autoLoading) return;
    setAutoLoading(true);
    setAutoError(null);
    try {
      const res = await fetch('/api/jarvis/smart-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'decompose',
          goal: goalInput.trim(),
          category: goalCategory,
          timeframeDays: goalDays,
        }),
      });
      const data = (await res.json()) as {
        planSummary?: string;
        tasks?: Array<{
          title: string;
          description: string;
          dueDate: string;
          priority: string;
          category: string;
          estimatedMinutes: number;
          createReminder: boolean;
        }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not generate smart task plan.');

      const validPrio: Priority[] = ['High', 'Medium', 'Low'];
      const validCat: TaskCategory[] = ['Personal', 'Next FutureX', 'Rank Rise', 'Admin'];
      const drafts: SmartTaskDraft[] = (Array.isArray(data.tasks) ? data.tasks : []).map(
        (t, idx) => ({
          id: `draft-${Date.now()}-${idx}`,
          title: t.title,
          description: t.description || '',
          dueDate: /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate) ? t.dueDate : todayStr,
          priority: validPrio.includes(t.priority as Priority)
            ? (t.priority as Priority)
            : 'Medium',
          category: validCat.includes(t.category as TaskCategory)
            ? (t.category as TaskCategory)
            : goalCategory,
          estimatedMinutes: Math.max(10, Number(t.estimatedMinutes) || 30),
          createReminder: Boolean(t.createReminder),
          selected: true,
        })
      );

      setPlanSummary(data.planSummary || null);
      setDraftPlan(drafts);
      onLogActivity(
        'Smart Task Automation',
        `Decomposed goal into ${drafts.length} sequenced tasks`,
        'Completed'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate smart task plan.';
      setAutoError(msg);
      onLogActivity('Smart Task Automation', msg, 'Failed');
    } finally {
      setAutoLoading(false);
    }
  };

  const handleApproveDraftPlan = () => {
    const selected = draftPlan.filter((d) => d.selected);
    if (selected.length === 0) return;
    onAddTasksBatch(
      selected.map((d) => ({
        title: d.title,
        description: `${d.description}${d.estimatedMinutes ? ` (~${d.estimatedMinutes}m)` : ''}`,
        dueDate: d.dueDate,
        priority: d.priority,
        category: d.category,
        createReminder: d.createReminder,
      }))
    );
    setDraftPlan([]);
    setPlanSummary(null);
    setGoalInput('');
  };

  const handleRunAutoPrioritize = async () => {
    const pending = tasks.filter((t) => !t.completed);
    if (pending.length === 0 || autoLoading) return;
    setAutoLoading(true);
    setAutoError(null);
    try {
      const res = await fetch('/api/jarvis/smart-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'prioritize',
          emotionState: latestEmotion
            ? `${latestEmotion.emotion} (${latestEmotion.energyLevel} energy, ${latestEmotion.stressScore}% stress)`
            : 'Focused',
          tasks: pending.map((t) => ({
            id: t.id,
            title: t.title,
            dueDate: t.dueDate,
            priority: t.priority,
            category: t.category,
          })),
        }),
      });
      const data = (await res.json()) as {
        strategyNote?: string;
        recommendations?: Array<{
          taskId: string;
          recommendedPriority: string;
          recommendedDueDate: string;
          focusSlot: string;
          reason: string;
        }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not prioritize tasks.');

      const validPrio: Priority[] = ['High', 'Medium', 'Low'];
      const mapped: SmartPrioritizationItem[] = (Array.isArray(data.recommendations)
        ? data.recommendations
        : []
      )
        .map((rec) => {
          const orig = pending.find((p) => p.id === rec.taskId);
          if (!orig) return null;
          return {
            taskId: orig.id,
            taskTitle: orig.title,
            currentPriority: orig.priority,
            recommendedPriority: validPrio.includes(rec.recommendedPriority as Priority)
              ? (rec.recommendedPriority as Priority)
              : orig.priority,
            recommendedDueDate: /^\d{4}-\d{2}-\d{2}$/.test(rec.recommendedDueDate)
              ? rec.recommendedDueDate
              : orig.dueDate,
            focusSlot: rec.focusSlot || 'Focus Block',
            reason: rec.reason || '',
          };
        })
        .filter((x): x is SmartPrioritizationItem => Boolean(x));

      setPrioStrategyNote(data.strategyNote || null);
      setPrioItems(mapped);
      onLogActivity(
        'Smart Task Automation',
        `Auto-prioritized ${mapped.length} pending tasks`,
        'Completed'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to auto-prioritize tasks.';
      setAutoError(msg);
      onLogActivity('Smart Task Automation', msg, 'Failed');
    } finally {
      setAutoLoading(false);
    }
  };

  const handleApplyPrioritization = () => {
    if (prioItems.length === 0) return;
    onApplySmartPrioritization(
      prioItems.map((item) => ({
        id: item.taskId,
        priority: item.recommendedPriority,
        dueDate: item.recommendedDueDate,
      }))
    );
    setPrioItems([]);
    setPrioStrategyNote(null);
  };

  const handleRunTemplate = (tpl: WorkflowTemplate) => {
    onAddTasksBatch(
      tpl.steps.map((s) => ({
        title: s.title,
        description: s.description,
        dueDate: addDaysIso(todayStr, s.offsetDays),
        priority: s.priority,
        category: tpl.business,
        createReminder: s.createReminder,
      }))
    );
    onLogActivity('Smart Task Automation', `Launched workflow pack: ${tpl.name}`, 'Completed');
  };

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (filterTab === 'today') return t.dueDate === todayStr;
        if (filterTab === 'pending') return !t.completed;
        if (filterTab === 'completed') return t.completed;
        return true;
      })
      .filter((t) => (priorityFilter === 'All' ? true : t.priority === priorityFilter))
      .filter((t) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [tasks, filterTab, priorityFilter, searchQuery, todayStr]);

  const counts = useMemo(
    () => ({
      today: tasks.filter((t) => t.dueDate === todayStr).length,
      pending: tasks.filter((t) => !t.completed).length,
      completed: tasks.filter((t) => t.completed).length,
      all: tasks.length,
    }),
    [tasks, todayStr]
  );

  const priorityTone = (p: Priority) =>
    p === 'High'
      ? 'text-rose-400'
      : p === 'Medium'
      ? 'text-amber-300'
      : 'text-slate-400';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">
            My Daily Tasks &amp; Smart Automation
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Automate goals into sequenced action plans, auto-prioritize by urgency and mood, or manage daily tasks manually.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-400 font-mono tabular-nums">
          <span>Today: {counts.today}</span>
          <span aria-hidden="true">·</span>
          <span>Pending: {counts.pending}</span>
          <span aria-hidden="true">·</span>
          <span>Completed: {counts.completed}</span>
        </div>
      </div>

      {/* Smart Task Automation Studio */}
      <section className="rounded-xl border border-cyan-500/25 bg-[#071022]/95 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Smart Task Automation Studio
            </h3>
          </div>
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#040915] p-1">
            {(
              [
                ['decompose', 'Goal to Tasks'],
                ['prioritize', 'Auto-Prioritize'],
                ['templates', 'Workflow Packs'],
              ] as [AutomationTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAutoTab(autoTab === id ? 'none' : id);
                  setAutoError(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  autoTab === id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {autoError && (
          <p className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3 text-xs text-rose-200">
            {autoError}
          </p>
        )}

        {autoTab === 'decompose' && (
          <div className="space-y-4">
            <form onSubmit={handleDecomposeGoal} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder="Describe a goal (e.g., Launch Rank Rise NEET crash batch admission drive in 7 days)"
                className="md:col-span-6 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <select
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value as TaskCategory)}
                className="md:col-span-2 rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2.5 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                aria-label="Goal business category"
              >
                <option value="Next FutureX">Next FutureX</option>
                <option value="Rank Rise">Rank Rise</option>
                <option value="Personal">Personal</option>
                <option value="Admin">Admin</option>
              </select>
              <select
                value={goalDays}
                onChange={(e) => setGoalDays(Number(e.target.value))}
                className="md:col-span-2 rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2.5 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                aria-label="Goal timeframe"
              >
                <option value={3}>3-Day Sprint</option>
                <option value={7}>7-Day Plan</option>
                <option value={14}>14-Day Plan</option>
              </select>
              <button
                type="submit"
                disabled={!goalInput.trim() || autoLoading}
                className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                {autoLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>Auto-Build</span>
              </button>
            </form>

            {draftPlan.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-[#040915] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-cyan-300">
                      Generated Action Plan ({draftPlan.filter((d) => d.selected).length} selected)
                    </p>
                    {planSummary && <p className="text-xs text-slate-400 mt-0.5">{planSummary}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={handleApproveDraftPlan}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-cyan-500 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Approve &amp; Add Selected</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-800/80">
                  {draftPlan.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-start gap-3 py-2.5 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          setDraftPlan((prev) =>
                            prev.map((d) =>
                              d.id === item.id ? { ...d, selected: e.target.checked } : d
                            )
                          )
                        }
                        className="mt-0.5 h-4 w-4 accent-cyan-500"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-100">{item.title}</p>
                        <p className="text-slate-400 mt-0.5">{item.description}</p>
                        <p className="text-slate-500 font-mono tabular-nums mt-1">
                          {item.priority} · {item.category} · Due {item.dueDate} · ~
                          {item.estimatedMinutes}m
                          {item.createReminder ? ' · +Auto Reminder' : ''}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {autoTab === 'prioritize' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-400">
                Re-rank your {counts.pending} pending tasks by impact, deadlines, and current mood
                {latestEmotion ? ` (${latestEmotion.emotion} · ${latestEmotion.energyLevel} energy)` : ''}.
              </p>
              <button
                type="button"
                disabled={counts.pending === 0 || autoLoading}
                onClick={() => void handleRunAutoPrioritize()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                {autoLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                <span>Analyze &amp; Smart Schedule</span>
              </button>
            </div>

            {prioItems.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-[#040915] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-cyan-300">Recommended Focus Order</p>
                    {prioStrategyNote && (
                      <p className="text-xs text-slate-400 mt-0.5">{prioStrategyNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyPrioritization}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-cyan-500 transition-colors"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Apply Smart Schedule</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-800/80">
                  {prioItems.map((item) => (
                    <div
                      key={item.taskId}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-100">{item.taskTitle}</p>
                        <p className="text-slate-400 mt-0.5">{item.reason}</p>
                      </div>
                      <div className="shrink-0 font-mono tabular-nums text-right text-cyan-300">
                        <p>{item.focusSlot}</p>
                        <p className="text-slate-400">
                          {item.recommendedPriority} · Due {item.recommendedDueDate}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {autoTab === 'templates' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {WORKFLOW_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-lg border border-slate-800 bg-[#040915] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-[11px] text-cyan-400">
                    {tpl.business} · {tpl.steps.length} tasks
                  </p>
                  <p className="text-sm font-medium text-slate-100">{tpl.name}</p>
                  <p className="text-xs text-slate-400">{tpl.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRunTemplate(tpl)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 transition-colors"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Deploy Workflow Pack</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Task Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-slate-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              {editingId ? 'Edit Task' : 'Add Manual Task'}
            </h3>
          </div>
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title (e.g., Prepare Instagram ad creative)"
            className="md:col-span-2 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 font-mono focus:border-cyan-400/70 focus:outline-none"
            aria-label="Due date"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
              aria-label="Priority"
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className="rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
              aria-label="Category"
            >
              <option value="Personal">Personal</option>
              <option value="Next FutureX">Next FutureX</option>
              <option value="Rank Rise">Rank Rise</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes or checklist details"
            className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap min-h-[42px]"
          >
            <Plus className="h-4 w-4" />
            <span>{editingId ? 'Save Changes' : 'Add Task'}</span>
          </button>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#071022] p-1 overflow-x-auto">
          {(
            [
              ['all', `All (${counts.all})`],
              ['today', `Today (${counts.today})`],
              ['pending', `Pending (${counts.pending})`],
              ['completed', `Completed (${counts.completed})`],
            ] as [TaskFilterTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterTab(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filterTab === id
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'All' | Priority)}
            className="rounded-lg border border-slate-800 bg-[#071022] px-3 py-2 text-xs text-slate-200 focus:border-cyan-400/70 focus:outline-none"
            aria-label="Filter by priority"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="w-full rounded-lg border border-slate-800 bg-[#071022] pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Task List */}
      <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-300">No tasks match the current view.</p>
            <p className="mt-1 text-xs text-slate-500">
              Use Smart Task Automation above or add a task manually.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 hover:bg-slate-900/40 transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  aria-label={task.completed ? 'Mark task pending' : 'Mark task completed'}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    task.completed
                      ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                      : 'border-slate-600 bg-slate-950 hover:border-cyan-400'
                  }`}
                >
                  {task.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-medium ${
                      task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.description && (
                    <p className="mt-0.5 text-xs text-slate-400">{task.description}</p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className={priorityTone(task.priority)}>{task.priority} Priority</span>
                    <span aria-hidden="true">·</span>
                    <span>{task.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Due {task.dueDate}</span>
                    {task.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-400/80">Demonstration Data</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => startEdit(task)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(task)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete this task?"
        description={`Are you sure you want to permanently remove "${pendingDelete?.title ?? ''}" from your task list?`}
        confirmLabel="Delete Task"
        destructive
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteTask(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
