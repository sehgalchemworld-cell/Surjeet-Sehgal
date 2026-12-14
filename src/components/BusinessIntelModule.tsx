import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Brain,
  Compass,
  Loader2,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  AdmissionTaskItem,
  AgencyProject,
  BusinessIntelReport,
  BusinessScenarioResult,
  ChemistryContentItem,
  ClassScheduleItem,
  ClientEnquiry,
  ContentIdea,
  MarketingCampaign,
  Priority,
  StudentEnquiry,
  TaskCategory,
} from '../types';
import { getTodayDateStr } from '../data/demoData';

interface BusinessIntelModuleProps {
  clientEnquiries: ClientEnquiry[];
  projects: AgencyProject[];
  campaigns: MarketingCampaign[];
  contentIdeas: ContentIdea[];
  studentEnquiries: StudentEnquiry[];
  classSchedule: ClassScheduleItem[];
  chemContent: ChemistryContentItem[];
  admissionTasks: AdmissionTaskItem[];
  savedReports: BusinessIntelReport[];
  savedScenarios: BusinessScenarioResult[];
  onSaveIntelReport: (report: BusinessIntelReport) => void;
  onSaveScenario: (scenario: BusinessScenarioResult) => void;
  onCreateTaskFromRoadmap: (title: string, category: TaskCategory, priority: Priority) => void;
  onLogActivity: (module: string, action: string, outcome: 'Completed' | 'Failed' | 'Info') => void;
}

const SCENARIO_PRESETS = [
  'What if Rank Rise runs a 14-day NEET Organic Chemistry crash bootcamp alongside 2 new Next FutureX Meta Ads clients?',
  'Should Next FutureX focus on monthly Instagram Reels + Performance Ads retainers or one-time website & branding projects?',
  'How can we convert 50% more Rank Rise demo attendees into full-year Chemistry admissions without extra ad spend?',
];

export const BusinessIntelModule: React.FC<BusinessIntelModuleProps> = ({
  clientEnquiries,
  projects,
  campaigns,
  contentIdeas,
  studentEnquiries,
  classSchedule,
  chemContent,
  admissionTasks,
  savedReports,
  savedScenarios,
  onSaveIntelReport,
  onSaveScenario,
  onCreateTaskFromRoadmap,
  onLogActivity,
}) => {
  const [scope, setScope] = useState<'Combined' | 'Next FutureX' | 'Rank Rise'>('Combined');
  const [loadingIntel, setLoadingIntel] = useState(false);
  const [intelError, setIntelError] = useState<string | null>(null);

  const [scenarioInput, setScenarioInput] = useState('');
  const [loadingScenario, setLoadingScenario] = useState(false);
  const [scenarioError, setScenarioError] = useState<string | null>(null);

  const latestReport = savedReports[0] ?? null;

  // Deterministic Health Gauges computed purely from real local workspace records
  const healthMetrics = useMemo(() => {
    const nfTotal = clientEnquiries.length;
    const nfProgressed = clientEnquiries.filter(
      (c) => c.status === 'Proposal Sent' || c.status === 'Converted'
    ).length;
    const nfPipelineScore = nfTotal > 0 ? Math.round((nfProgressed / nfTotal) * 100) : 0;

    const avgProjectProgress =
      projects.length > 0
        ? Math.round(projects.reduce((sum, p) => sum + p.progress, 0) / projects.length)
        : 0;

    const rrTotal = studentEnquiries.length;
    const rrConvertedOrDemo = studentEnquiries.filter(
      (s) => s.status === 'Demo Attended' || s.status === 'Admitted'
    ).length;
    const rrConversionScore = rrTotal > 0 ? Math.round((rrConvertedOrDemo / rrTotal) * 100) : 0;

    const allContentTotal = contentIdeas.length + chemContent.length;
    const readyOrPublished =
      contentIdeas.filter((c) => c.status === 'Filmed' || c.status === 'Published').length +
      chemContent.filter((c) => c.status === 'Ready' || c.status === 'Published').length;
    const contentVelocity =
      allContentTotal > 0 ? Math.round((readyOrPublished / allContentTotal) * 100) : 0;

    return [
      {
        label: 'Next FutureX Pipeline Progress',
        value: `${nfPipelineScore}%`,
        sub: `${nfProgressed} of ${nfTotal} enquiries at proposal/converted`,
        pct: nfPipelineScore,
      },
      {
        label: 'Agency Delivery Velocity',
        value: `${avgProjectProgress}%`,
        sub: `Average completion across ${projects.length} tracked projects`,
        pct: avgProjectProgress,
      },
      {
        label: 'Rank Rise Demo & Admission Rate',
        value: `${rrConversionScore}%`,
        sub: `${rrConvertedOrDemo} of ${rrTotal} students attended demo or admitted`,
        pct: rrConversionScore,
      },
      {
        label: 'Content Production Readiness',
        value: `${contentVelocity}%`,
        sub: `${readyOrPublished} of ${allContentTotal} planned assets filmed/ready`,
        pct: contentVelocity,
      },
    ];
  }, [clientEnquiries, projects, studentEnquiries, contentIdeas, chemContent]);

  const buildSnapshot = () => ({
    todayDate: getTodayDateStr(),
    nextFutureX: {
      clientEnquiries,
      projects,
      campaigns,
      contentIdeas,
    },
    rankRise: {
      studentEnquiries,
      classSchedule,
      chemContent,
      admissionTasks,
    },
  });

  const handleRunIntelAudit = async () => {
    if (loadingIntel) return;
    setLoadingIntel(true);
    setIntelError(null);
    try {
      const res = await fetch('/api/jarvis/business-intel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope,
          businessSnapshot: buildSnapshot(),
        }),
      });
      const data = (await res.json()) as Partial<BusinessIntelReport> & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Business intelligence audit failed.');

      const report: BusinessIntelReport = {
        id: `intel-${Date.now()}`,
        generatedAt: new Date().toISOString(),
        scope,
        executiveSummary: data.executiveSummary || '',
        bottlenecks: Array.isArray(data.bottlenecks) ? data.bottlenecks : [],
        growthPlays: Array.isArray(data.growthPlays) ? data.growthPlays : [],
        sevenDayRoadmap: Array.isArray(data.sevenDayRoadmap) ? data.sevenDayRoadmap : [],
        kpiWarnings: Array.isArray(data.kpiWarnings) ? data.kpiWarnings : [],
      };

      onSaveIntelReport(report);
      onLogActivity('Business Intel Genius', `Generated ${scope} strategic audit`, 'Completed');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate business intelligence.';
      setIntelError(msg);
      onLogActivity('Business Intel Genius', msg, 'Failed');
    } finally {
      setLoadingIntel(false);
    }
  };

  const handleSimulateScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = scenarioInput.trim();
    if (!q || loadingScenario) return;
    setLoadingScenario(true);
    setScenarioError(null);
    try {
      const res = await fetch('/api/jarvis/business-scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          businessSnapshot: buildSnapshot(),
        }),
      });
      const data = (await res.json()) as Partial<BusinessScenarioResult> & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Scenario simulation failed.');

      const verdict =
        data.verdict === 'Go Ahead' ||
        data.verdict === 'Test Small First' ||
        data.verdict === 'Rework Before Scaling'
          ? data.verdict
          : 'Test Small First';

      const result: BusinessScenarioResult = {
        id: `scen-${Date.now()}`,
        question: q,
        createdAt: new Date().toISOString(),
        headline: data.headline || q,
        verdict,
        expectedImpact: data.expectedImpact || '',
        risks: Array.isArray(data.risks) ? data.risks : [],
        keyMetricsToTrack: Array.isArray(data.keyMetricsToTrack) ? data.keyMetricsToTrack : [],
        executionSteps: Array.isArray(data.executionSteps) ? data.executionSteps : [],
      };

      onSaveScenario(result);
      onLogActivity('Business Intel Genius', `Simulated scenario: ${result.headline}`, 'Completed');
      setScenarioInput('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to simulate scenario.';
      setScenarioError(msg);
      onLogActivity('Business Intel Genius', msg, 'Failed');
    } finally {
      setLoadingScenario(false);
    }
  };

  const mapCategory = (cat: string): TaskCategory => {
    if (cat === 'Next FutureX' || cat === 'Rank Rise' || cat === 'Admin' || cat === 'Personal') {
      return cat;
    }
    return 'Personal';
  };

  const mapPriority = (p: string): Priority => {
    if (p === 'High' || p === 'Medium' || p === 'Low') return p;
    return 'Medium';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">
            Advanced Business Intel Genius
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Real-time operational diagnostics, bottleneck detection, 7-day growth roadmaps, and what-if simulations across Next FutureX and Rank Rise.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as 'Combined' | 'Next FutureX' | 'Rank Rise')}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none"
            aria-label="Business intelligence scope"
          >
            <option value="Combined">Combined Operations</option>
            <option value="Next FutureX">Next FutureX Only</option>
            <option value="Rank Rise">Rank Rise Chemistry Only</option>
          </select>
          <button
            type="button"
            onClick={handleRunIntelAudit}
            disabled={loadingIntel}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {loadingIntel ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Brain className="h-4 w-4" />
            )}
            <span>{loadingIntel ? 'Analyzing...' : 'Run Genius Audit'}</span>
          </button>
        </div>
      </div>

      {/* Deterministic Health Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {healthMetrics.map((m) => (
          <div
            key={m.label}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-4 space-y-2.5"
          >
            <p className="text-xs text-slate-400">{m.label}</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-50">
              {m.value}
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full rounded-full bg-cyan-400"
                style={{ width: `${m.pct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">{m.sub}</p>
          </div>
        ))}
      </div>

      {intelError && (
        <div className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3.5 text-sm text-rose-200">
          {intelError}
        </div>
      )}

      {/* Latest Strategic Genius Audit */}
      {latestReport ? (
        <div className="rounded-xl border border-slate-800 bg-[#071022]/90 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <p className="text-xs text-cyan-400">
                Genius Audit · {latestReport.scope} ·{' '}
                <span className="font-mono tabular-nums text-slate-400">
                  {new Date(latestReport.generatedAt).toLocaleString([], {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </p>
              <h3 className="mt-1 font-display text-lg font-semibold text-slate-100">
                Executive Strategic Diagnosis
              </h3>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{latestReport.executiveSummary}</p>

          {/* Bottlenecks & KPI Warnings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Detected Operational Bottlenecks</span>
              </div>
              <div className="space-y-2.5">
                {latestReport.bottlenecks.map((b, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-800 bg-[#040915] p-3.5 space-y-1"
                  >
                    <p className="text-xs font-semibold text-slate-100">{b.area}</p>
                    <p className="text-xs text-slate-300">{b.issue}</p>
                    <p className="text-[11px] text-amber-300/90">Impact: {b.impact}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <TrendingUp className="h-3.5 w-3.5" />
                <span>High-Leverage Growth Plays</span>
              </div>
              <div className="space-y-2.5">
                {latestReport.growthPlays.map((g, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-800 bg-[#040915] p-3.5 space-y-1"
                  >
                    <p className="text-[11px] text-cyan-400">
                      {g.business} · {g.leverage} Leverage
                    </p>
                    <p className="text-xs font-semibold text-slate-100">{g.title}</p>
                    <p className="text-xs text-slate-300">{g.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 7-Day Execution Roadmap */}
          {latestReport.sevenDayRoadmap.length > 0 && (
            <div className="border-t border-slate-800/80 pt-5 space-y-3">
              <h4 className="text-xs font-semibold text-sky-300">
                7-Day Founder Execution Roadmap
              </h4>
              <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#040915]">
                {latestReport.sevenDayRoadmap.map((step, i) => (
                  <div
                    key={i}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-cyan-400">
                        {step.day} · {step.category} · {step.priority} Priority
                      </p>
                      <p className="mt-0.5 text-sm text-slate-200">{step.action}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onCreateTaskFromRoadmap(
                          step.action,
                          mapCategory(step.category),
                          mapPriority(step.priority)
                        )
                      }
                      className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Task</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {latestReport.kpiWarnings.length > 0 && (
            <div className="border-t border-slate-800/80 pt-4 space-y-1.5">
              <p className="text-xs font-semibold text-slate-300">KPI Watchlist</p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-400">
                {latestReport.kpiWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-[#071022]/85 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">Ready to run your Strategic Genius Audit</p>
          <p className="text-xs text-slate-400">
            Click &ldquo;Run Genius Audit&rdquo; above to diagnose bottlenecks, uncover high-leverage growth plays, and build a 7-day execution roadmap from your live records.
          </p>
        </div>
      )}

      {/* What-If Strategic Scenario Simulator */}
      <section className="rounded-xl border border-slate-800 bg-[#071022]/90 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-cyan-400" />
          <h3 className="font-display text-base font-semibold text-slate-100">
            What-If Strategic Scenario Simulator
          </h3>
        </div>
        <p className="text-xs text-slate-400">
          Stress-test any business decision, pricing shift, or batch expansion before committing time or ad budget.
        </p>

        <div className="flex flex-wrap gap-2">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setScenarioInput(preset)}
              className="rounded-lg border border-slate-800 bg-[#040915] px-3 py-1.5 text-left text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-100 transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>

        <form onSubmit={handleSimulateScenario} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={scenarioInput}
            onChange={(e) => setScenarioInput(e.target.value)}
            placeholder="Ask a what-if question (e.g., What if I hire a video editor for Next FutureX and double Reel output?)"
            className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!scenarioInput.trim() || loadingScenario}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {loadingScenario ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{loadingScenario ? 'Simulating...' : 'Simulate'}</span>
          </button>
        </form>

        {scenarioError && (
          <p className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3 text-xs text-rose-200">
            {scenarioError}
          </p>
        )}

        {savedScenarios.length > 0 && (
          <div className="space-y-4 pt-2">
            {savedScenarios.slice(0, 3).map((scen) => (
              <div
                key={scen.id}
                className="rounded-lg border border-slate-800 bg-[#040915] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-base font-semibold text-slate-100">
                    {scen.headline}
                  </h4>
                  <span
                    className={`text-xs font-semibold ${
                      scen.verdict === 'Go Ahead'
                        ? 'text-emerald-300'
                        : scen.verdict === 'Test Small First'
                        ? 'text-amber-300'
                        : 'text-rose-300'
                    }`}
                  >
                    Verdict: {scen.verdict}
                  </span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{scen.expectedImpact}</p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-800/80 pt-3 text-xs">
                  <div>
                    <p className="font-semibold text-rose-300 mb-1.5">Key Risks</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {scen.risks.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-cyan-300 mb-1.5">Metrics to Track</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {scen.keyMetricsToTrack.map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-sky-300 mb-1.5">Execution Steps</p>
                    <ul className="space-y-1.5 text-slate-300">
                      {scen.executionSteps.map((s, idx) => (
                        <li key={idx} className="flex items-start justify-between gap-2">
                          <span>{s}</span>
                          <button
                            type="button"
                            onClick={() =>
                              onCreateTaskFromRoadmap(s, 'Personal', 'Medium')
                            }
                            className="shrink-0 text-[11px] text-cyan-300 hover:text-cyan-200 underline"
                          >
                            +Task
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
