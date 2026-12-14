import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  MessageSquarePlus,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { GroundedSource, ResearchBrief, ResearchFollowUpTurn, TaskCategory } from '../types';
import { getTodayDateStr } from '../data/demoData';
import { isSafeHttpUrl, SafeMarkdownView } from './SafeMarkdownView';

interface ResearchModuleProps {
  briefs: ResearchBrief[];
  onSaveBrief: (brief: ResearchBrief) => void;
  onUpdateBrief: (id: string, patch: Partial<ResearchBrief>) => void;
  onDeleteBrief: (id: string) => void;
  onCreateTaskFromStep: (title: string, category: TaskCategory) => void;
  onLogActivity: (module: string, action: string, outcome: 'Completed' | 'Failed' | 'Info') => void;
}

type ResearchMode = 'deep' | 'quick';

const LIVE_STAGES = [
  'Analyzing research scope and formulating live search queries',
  'Searching web sources and gathering verifiable evidence',
  'Cross-checking facts and synthesizing structured report',
];

export const ResearchModule: React.FC<ResearchModuleProps> = ({
  briefs,
  onSaveBrief,
  onUpdateBrief,
  onDeleteBrief,
  onCreateTaskFromStep,
  onLogActivity,
}) => {
  const [mode, setMode] = useState<ResearchMode>('deep');
  const [query, setQuery] = useState('');
  const [focusArea, setFocusArea] = useState('General Research');
  const [depth, setDepth] = useState('Comprehensive');
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [urlsInput, setUrlsInput] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);

  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Follow-up state per brief
  const [followUpDrafts, setFollowUpDrafts] = useState<Record<string, string>>({});
  const [followUpLoadingId, setFollowUpLoadingId] = useState<string | null>(null);
  const [followUpError, setFollowUpError] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!loading) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loading]);

  const activeStageIndex = elapsedSec < 3 ? 0 : elapsedSec < 8 ? 1 : 2;

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      if (mode === 'deep') {
        const parsedUrls = urlsInput
          .split(/[\n,\s]+/)
          .map((u) => u.trim())
          .filter((u) => isSafeHttpUrl(u))
          .slice(0, 5);

        const res = await fetch('/api/jarvis/deep-research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: query.trim(),
            focusArea,
            depth,
            useWebSearch,
            referenceUrls: parsedUrls,
          }),
        });
        const data = (await res.json()) as {
          title?: string;
          summary?: string;
          reportMarkdown?: string;
          actionableSteps?: string[];
          searchQueries?: string[];
          sources?: GroundedSource[];
          modelUsed?: string;
          durationMs?: number;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Deep research request failed.');

        const newBrief: ResearchBrief = {
          id: `deep-${Date.now()}`,
          mode: 'deep',
          query: query.trim(),
          focusArea,
          title: data.title || query.trim(),
          summary: data.summary || '',
          reportMarkdown: data.reportMarkdown || '',
          keyFindings: [],
          actionableSteps: Array.isArray(data.actionableSteps) ? data.actionableSteps : [],
          caveats: '',
          searchQueries: Array.isArray(data.searchQueries) ? data.searchQueries : [],
          sources: Array.isArray(data.sources)
            ? data.sources.filter((s) => s && isSafeHttpUrl(s.url))
            : [],
          modelUsed: data.modelUsed || 'gemini-4-hydrogen',
          durationMs: data.durationMs,
          followUps: [],
          createdAt: new Date().toISOString(),
        };

        onSaveBrief(newBrief);
        onLogActivity(
          'Deep Research',
          `Completed web-grounded report: ${newBrief.title} (${newBrief.sources?.length ?? 0} sources)`,
          'Completed'
        );
        setQuery('');
        setUrlsInput('');
      } else {
        const res = await fetch('/api/jarvis/research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: query.trim(), focusArea, depth }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Research request failed.');

        const newBrief: ResearchBrief = {
          id: `brief-${Date.now()}`,
          mode: 'quick',
          query: query.trim(),
          focusArea,
          title: data.title || query.trim(),
          summary: data.summary || '',
          keyFindings: Array.isArray(data.keyFindings) ? data.keyFindings : [],
          actionableSteps: Array.isArray(data.actionableSteps) ? data.actionableSteps : [],
          caveats: data.caveats || '',
          createdAt: new Date().toISOString(),
        };

        onSaveBrief(newBrief);
        onLogActivity('Research Assistant', `Generated quick brief: ${newBrief.title}`, 'Completed');
        setQuery('');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete research.';
      setError(msg);
      onLogActivity('Research Assistant', msg, 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAskFollowUp = async (brief: ResearchBrief, e: React.FormEvent) => {
    e.preventDefault();
    const question = (followUpDrafts[brief.id] || '').trim();
    if (!question || followUpLoadingId) return;

    setFollowUpLoadingId(brief.id);
    setFollowUpError((prev) => ({ ...prev, [brief.id]: '' }));

    const userTurn: ResearchFollowUpTurn = {
      id: `fu-u-${Date.now()}`,
      role: 'user',
      text: question,
      timestamp: new Date().toISOString(),
    };

    const existingTurns = brief.followUps ?? [];
    onUpdateBrief(brief.id, { followUps: [...existingTurns, userTurn] });
    setFollowUpDrafts((prev) => ({ ...prev, [brief.id]: '' }));

    try {
      const res = await fetch('/api/jarvis/deep-research/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          originalQuery: brief.query,
          reportMarkdown: brief.reportMarkdown || brief.summary,
          history: existingTurns.map((t) => ({ role: t.role, text: t.text })),
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        sources?: GroundedSource[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Follow-up request failed.');

      const assistantTurn: ResearchFollowUpTurn = {
        id: `fu-a-${Date.now()}`,
        role: 'assistant',
        text: data.reply || '',
        sources: Array.isArray(data.sources)
          ? data.sources.filter((s) => s && isSafeHttpUrl(s.url))
          : [],
        timestamp: new Date().toISOString(),
      };

      onUpdateBrief(brief.id, {
        followUps: [...existingTurns, userTurn, assistantTurn],
      });
      onLogActivity('Deep Research', `Answered follow-up on "${brief.title}"`, 'Completed');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete follow-up.';
      setFollowUpError((prev) => ({ ...prev, [brief.id]: msg }));
      onLogActivity('Deep Research', msg, 'Failed');
    } finally {
      setFollowUpLoadingId(null);
    }
  };

  const handleCopyBrief = async (brief: ResearchBrief) => {
    const formatted = brief.reportMarkdown
      ? `${brief.reportMarkdown}${
          brief.sources && brief.sources.length > 0
            ? `\n\nSources:\n${brief.sources.map((s) => `- ${s.title}: ${s.url}`).join('\n')}`
            : ''
        }`
      : `${brief.title}\n\nSummary:\n${brief.summary}\n\nKey Findings:\n${brief.keyFindings
          .map((f) => `- ${f}`)
          .join('\n')}\n\nActionable Steps:\n${brief.actionableSteps
          .map((s) => `- ${s}`)
          .join('\n')}\n\nNote: ${brief.caveats}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(brief.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const mapFocusToCategory = (focus: string): TaskCategory => {
    if (focus === 'Digital Marketing') return 'Next FutureX';
    if (focus === 'Chemistry Education') return 'Rank Rise';
    return 'Personal';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">
            Research Assistant
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Run live web-grounded Deep Research with cited sources or generate rapid executive briefs.
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          className="inline-flex rounded-lg border border-slate-800 bg-[#050B18] p-1 shrink-0"
          role="tablist"
          aria-label="Research mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'deep'}
            onClick={() => {
              setMode('deep');
              setDepth('Comprehensive');
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'deep'
                ? 'bg-cyan-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Deep Web Research</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'quick'}
            onClick={() => {
              setMode('quick');
              setDepth('Standard');
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'quick'
                ? 'bg-cyan-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Quick Brief</span>
          </button>
        </div>
      </div>

      {/* Research Query Form */}
      <form
        onSubmit={handleResearch}
        className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type="text"
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'deep'
                  ? 'Enter deep research question (e.g., Latest 2026 Meta Ads cost benchmarks & Reels funnel strategies in India)'
                  : 'Enter quick brief topic (e.g., High-converting Instagram Reels funnel for local clinics)'
              }
              className="w-full rounded-lg border border-slate-700/80 bg-[#040915] pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
              aria-label="Research focus area"
            >
              <option value="General Research">General Research</option>
              <option value="Digital Marketing">Digital Marketing</option>
              <option value="Chemistry Education">Chemistry Education</option>
              <option value="Business Strategy">Business Strategy</option>
            </select>
            <select
              value={depth}
              onChange={(e) => setDepth(e.target.value)}
              className="rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
              aria-label="Research depth"
            >
              {mode === 'deep' ? (
                <>
                  <option value="Comprehensive">High Depth</option>
                  <option value="Exhaustive">Max Reasoning</option>
                </>
              ) : (
                <>
                  <option value="Quick">Quick</option>
                  <option value="Standard">Standard</option>
                  <option value="Deep Dive">Deep Dive</option>
                </>
              )}
            </select>
          </div>
        </div>

        {mode === 'deep' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setShowUrlField((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>
                  {showUrlField ? 'Hide reference URLs' : 'Add optional reference URLs'}
                </span>
              </button>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useWebSearch}
                  onChange={(e) => setUseWebSearch(e.target.checked)}
                  className="h-3.5 w-3.5 accent-cyan-500"
                />
                <span>Include Live Google Search (requires search quota)</span>
              </label>
            </div>
            {showUrlField && (
              <textarea
                rows={2}
                value={urlsInput}
                onChange={(e) => setUrlsInput(e.target.value)}
                placeholder="Paste up to 5 https:// URLs (one per line or space-separated)"
                className="w-full rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-400">
            {mode === 'deep'
              ? useWebSearch
                ? 'Live Google Search grounding · Gemini 4 Hydrogen · Citations & follow-ups'
                : 'Deep multi-angle synthesis · Gemini Flash Lite · Follow-up Q&A included'
              : 'Instant structured brief · Saved locally for reference'}
          </p>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'deep' ? (
              <Globe className="h-4 w-4" />
            ) : (
              <BookOpen className="h-4 w-4" />
            )}
            <span>
              {loading
                ? mode === 'deep'
                  ? 'Researching Web...'
                  : 'Generating...'
                : mode === 'deep'
                ? 'Run Deep Research'
                : 'Run Quick Brief'}
            </span>
          </button>
        </div>

        {/* Live Progress Indicator */}
        {loading && mode === 'deep' && (
          <div className="rounded-lg border border-cyan-500/25 bg-[#040915] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-cyan-300">Live Web Research in Progress</span>
              <span className="font-mono tabular-nums text-slate-400">{elapsedSec}s elapsed</span>
            </div>
            <div className="space-y-1.5">
              {LIVE_STAGES.map((stage, idx) => {
                const done = idx < activeStageIndex;
                const active = idx === activeStageIndex;
                return (
                  <div key={stage} className="flex items-center gap-2 text-xs">
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : active ? (
                      <Loader2 className="h-3.5 w-3.5 text-cyan-400 animate-spin shrink-0" />
                    ) : (
                      <span className="h-3.5 w-3.5 rounded-full border border-slate-700 shrink-0" />
                    )}
                    <span
                      className={
                        active
                          ? 'text-slate-100 font-medium'
                          : done
                          ? 'text-slate-400'
                          : 'text-slate-500'
                      }
                    >
                      {stage}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3 text-sm text-rose-200">
            {error}
          </div>
        )}
      </form>

      {/* Research Reports History */}
      <div className="space-y-5">
        {briefs.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 p-10 text-center">
            <p className="text-sm font-medium text-slate-300">No research reports saved yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              Ask a marketing, chemistry, or business question above to run live web-grounded Deep Research.
            </p>
          </div>
        ) : (
          briefs.map((brief) => {
            const isDeep = brief.mode === 'deep' || Boolean(brief.reportMarkdown);
            const sources = (brief.sources ?? []).filter((s) => isSafeHttpUrl(s.url));
            const queries = brief.searchQueries ?? [];
            const followUps = brief.followUps ?? [];

            return (
              <article
                key={brief.id}
                className="rounded-xl border border-slate-800 bg-[#071022]/90 p-6 space-y-5"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-cyan-400">
                      {isDeep ? 'Deep Web Research' : 'Quick Brief'} · {brief.focusArea}
                      {brief.durationMs ? (
                        <>
                          {' '}
                          ·{' '}
                          <span className="font-mono tabular-nums text-slate-400">
                            {(brief.durationMs / 1000).toFixed(1)}s
                          </span>
                        </>
                      ) : null}
                      {sources.length > 0 ? (
                        <>
                          {' '}
                          ·{' '}
                          <span className="font-mono tabular-nums text-slate-400">
                            {sources.length} {sources.length === 1 ? 'source' : 'sources'}
                          </span>
                        </>
                      ) : null}{' '}
                      ·{' '}
                      <span className="font-mono tabular-nums text-slate-400">
                        {new Date(brief.createdAt).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </p>
                    <h3 className="mt-1 font-display text-lg font-semibold text-slate-100">
                      {brief.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyBrief(brief)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/40 transition-colors whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedId === brief.id ? 'Copied' : 'Copy Report'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBrief(brief.id)}
                      className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                      aria-label="Delete research report"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Search Queries Executed (Proof of Work) */}
                {queries.length > 0 && (
                  <div className="rounded-lg border border-slate-800/90 bg-[#040915] px-4 py-3 space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-400">
                      Live web searches executed
                    </p>
                    <p className="text-xs text-cyan-200/90 leading-relaxed">
                      {queries.join(' · ')}
                    </p>
                  </div>
                )}

                {/* Report Body */}
                {brief.reportMarkdown ? (
                  <SafeMarkdownView content={brief.reportMarkdown} />
                ) : (
                  <p className="text-sm leading-relaxed text-slate-300">{brief.summary}</p>
                )}

                {/* Actionable Next Steps (Quick & Deep) */}
                {(brief.keyFindings.length > 0 || brief.actionableSteps.length > 0) && (
                  <div
                    className={`grid grid-cols-1 ${
                      brief.keyFindings.length > 0 ? 'md:grid-cols-2' : ''
                    } gap-6 border-t border-slate-800/80 pt-4`}
                  >
                    {brief.keyFindings.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold text-cyan-300 mb-2">Key Findings</h4>
                        <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-200">
                          {brief.keyFindings.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {brief.actionableSteps.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold text-sky-300 mb-2">
                          Convert Action Steps to Daily Tasks
                        </h4>
                        <ul className="space-y-2">
                          {brief.actionableSteps.map((step, i) => (
                            <li
                              key={i}
                              className="flex items-start justify-between gap-3 text-sm text-slate-200"
                            >
                              <span>{step}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  onCreateTaskFromStep(step, mapFocusToCategory(brief.focusArea))
                                }
                                title={`Add as task due ${getTodayDateStr()}`}
                                className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap"
                              >
                                <Plus className="h-3 w-3" />
                                <span>Add Task</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Cited Web Sources */}
                {sources.length > 0 && (
                  <div className="border-t border-slate-800/80 pt-4 space-y-2">
                    <h4 className="text-xs font-semibold text-slate-300">
                      Cited Web Sources ({sources.length})
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {sources.map((src, idx) => (
                        <a
                          key={`${src.url}-${idx}`}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#040915] px-3 py-2 text-xs text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors"
                        >
                          <span className="truncate">{src.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Follow-Up Q&A Thread for Deep Reports */}
                {isDeep && (
                  <div className="border-t border-slate-800/80 pt-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      <span>Ask a Follow-Up Question</span>
                    </div>

                    {followUps.length > 0 && (
                      <div className="space-y-3">
                        {followUps.map((turn) => (
                          <div
                            key={turn.id}
                            className={`rounded-lg px-4 py-3 text-sm ${
                              turn.role === 'user'
                                ? 'bg-blue-600/15 border border-blue-500/30 text-slate-100'
                                : 'bg-[#040915] border border-slate-800 text-slate-200'
                            }`}
                          >
                            <p className="mb-1 text-[11px] font-medium text-slate-400">
                              {turn.role === 'user' ? 'You' : 'NEXT JARVIS Research Analyst'}
                            </p>
                            {turn.role === 'assistant' ? (
                              <SafeMarkdownView content={turn.text} compact />
                            ) : (
                              <p>{turn.text}</p>
                            )}
                            {turn.sources && turn.sources.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-3 border-t border-slate-800/80 pt-2 text-[11px]">
                                {turn.sources
                                  .filter((s) => isSafeHttpUrl(s.url))
                                  .slice(0, 4)
                                  .map((s, idx) => (
                                    <a
                                      key={idx}
                                      href={s.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
                                    >
                                      <span className="max-w-[200px] truncate">{s.title}</span>
                                      <ExternalLink className="h-3 w-3 shrink-0" />
                                    </a>
                                  ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAskFollowUp(brief, e)}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={followUpDrafts[brief.id] || ''}
                        onChange={(e) =>
                          setFollowUpDrafts((prev) => ({ ...prev, [brief.id]: e.target.value }))
                        }
                        placeholder="Dig deeper, ask for a comparison, or request specific scripts based on this report..."
                        disabled={followUpLoadingId === brief.id}
                        className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={
                          followUpLoadingId === brief.id ||
                          !(followUpDrafts[brief.id] || '').trim()
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
                      >
                        {followUpLoadingId === brief.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        <span>Ask</span>
                      </button>
                    </form>

                    {followUpError[brief.id] && (
                      <p className="text-xs text-rose-300">{followUpError[brief.id]}</p>
                    )}
                  </div>
                )}

                {brief.caveats && (
                  <p className="border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                    Verification note: {brief.caveats}
                  </p>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
