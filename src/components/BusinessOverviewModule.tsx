import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  FileBarChart2,
  GraduationCap,
  Info,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  AdmissionTaskItem,
  AgencyProject,
  ChemistryContentItem,
  ClassScheduleItem,
  ClientEnquiry,
  ContentIdea,
  MarketingCampaign,
  ModuleId,
  StudentEnquiry,
} from '../types';
import { BrandVideoMedallion } from './BrandLogo';
import { ConfirmModal } from './ConfirmModal';

interface BusinessOverviewModuleProps {
  clientEnquiries: ClientEnquiry[];
  projects: AgencyProject[];
  campaigns: MarketingCampaign[];
  contentIdeas: ContentIdea[];
  studentEnquiries: StudentEnquiry[];
  classSchedule: ClassScheduleItem[];
  chemContent: ChemistryContentItem[];
  admissionTasks: AdmissionTaskItem[];
  hasDemoRecords: boolean;
  onClearDemoData: () => void;
  onNavigate: (mod: ModuleId) => void;
  onLogActivity: (module: string, action: string, outcome: 'Completed' | 'Failed' | 'Info') => void;
}

interface GeneratedBusinessReport {
  headline: string;
  overview: string;
  priorities: string[];
  risksAndFollowUps: string[];
}

export const BusinessOverviewModule: React.FC<BusinessOverviewModuleProps> = ({
  clientEnquiries,
  projects,
  campaigns,
  contentIdeas,
  studentEnquiries,
  classSchedule,
  chemContent,
  admissionTasks,
  hasDemoRecords,
  onClearDemoData,
  onNavigate,
  onLogActivity,
}) => {
  const [report, setReport] = useState<GeneratedBusinessReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);

  const handleGenerateReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/jarvis/business-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: 'Combined Operations (Next FutureX + Rank Rise Chemistry Gurukul)',
          metricsSnapshot: {
            hasDemoRecords,
            nextFutureX: {
              clientEnquiriesCount: clientEnquiries.length,
              activeProjectsCount: projects.filter((p) => p.status !== 'Completed').length,
              runningCampaigns: campaigns.filter((c) => c.status === 'Running').length,
              contentIdeasCount: contentIdeas.length,
              recentEnquiries: clientEnquiries.slice(0, 5).map((e) => ({
                name: e.clientName,
                status: e.status,
                service: e.serviceNeeded,
                isDemo: e.isDemo,
              })),
            },
            rankRiseChemistryGurukul: {
              studentEnquiriesCount: studentEnquiries.length,
              followUpsDue: studentEnquiries.filter((s) => s.status === 'Follow-Up Due').length,
              scheduledBatches: classSchedule.length,
              chemistryContentCount: chemContent.length,
              pendingAdmissionsTasks: admissionTasks.filter((t) => !t.completed).length,
            },
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate operations brief.');
      }
      setReport(data as GeneratedBusinessReport);
      onLogActivity('Business Management', 'Generated combined AI daily business brief', 'Completed');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate report.';
      setError(message);
      onLogActivity('Business Management', `Daily report failed: ${message}`, 'Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">Business Management</h2>
          <p className="mt-1 text-sm text-slate-400">
            Executive command overview across Next FutureX and Rank Rise Chemistry Gurukul.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasDemoRecords && (
            <button
              type="button"
              onClick={() => setConfirmClearDemo(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-amber-500/40 hover:text-amber-200 transition-colors whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Demonstration Data</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileBarChart2 className="h-4 w-4" />}
            <span>Generate Daily Brief</span>
          </button>
        </div>
      </div>

      {hasDemoRecords && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-950/20 px-4 py-3 text-xs text-amber-200/90">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            Sample entries labeled <strong>Demonstration Data</strong> are preloaded so you can test workflows immediately without fabricated live client or student records. Clear them anytime to enter your real records.
          </span>
        </div>
      )}

      {/* Two Business Pillar Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Next FutureX Card */}
        <div className="flex flex-col justify-between rounded-xl border border-cyan-500/25 bg-[#071022]/90 p-6">
          <div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <BrandVideoMedallion sizeClass="w-14 h-14" />
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-100">
                    Next FutureX
                  </h3>
                  <p className="text-xs text-cyan-400">Digital Marketing Agency</p>
                </div>
              </div>
              <Briefcase className="h-5 w-5 text-cyan-400/80 shrink-0" />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-5">
              <div>
                <p className="text-xs text-slate-400">Client Enquiries</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
                  {clientEnquiries.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Active Projects</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
                  {projects.filter((p) => p.status !== 'Completed').length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Campaigns Planned/Live</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
                  {campaigns.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Content Ideas</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
                  {contentIdeas.length}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('futurex')}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/35 bg-cyan-950/35 px-4 py-2.5 text-sm font-medium text-cyan-200 hover:bg-cyan-950/65 transition-colors"
          >
            <span>Open Next FutureX Manager</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Rank Rise Chemistry Gurukul Card */}
        <div className="flex flex-col justify-between rounded-xl border border-blue-500/25 bg-[#071022]/90 p-6">
          <div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-blue-400/35 bg-blue-950/50 text-blue-300 font-display text-lg font-bold">
                  RR
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-100">
                    Rank Rise Chemistry Gurukul
                  </h3>
                  <p className="text-xs text-blue-300">NEET, JEE &amp; Board Chemistry Institute</p>
                </div>
              </div>
              <GraduationCap className="h-5 w-5 text-blue-400/80 shrink-0" />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-5">
              <div>
                <p className="text-xs text-slate-400">Student Enquiries</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
                  {studentEnquiries.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Follow-Ups Due</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-300">
                  {studentEnquiries.filter((s) => s.status === 'Follow-Up Due').length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Scheduled Batches</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
                  {classSchedule.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Open Admission Tasks</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
                  {admissionTasks.filter((t) => !t.completed).length}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('rankrise')}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-500/35 bg-blue-950/35 px-4 py-2.5 text-sm font-medium text-blue-200 hover:bg-blue-950/65 transition-colors"
          >
            <span>Open Rank Rise Chemistry Manager</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* AI Operations Brief Output */}
      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {report && (
        <section className="rounded-xl border border-cyan-500/30 bg-[#081327] p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-cyan-400">AI Daily Business Brief</p>
            <h3 className="mt-1 font-display text-xl font-semibold text-slate-100">
              {report.headline}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{report.overview}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-800/80 pt-5">
            <div>
              <h4 className="text-xs font-semibold text-cyan-300 mb-2.5">Top Operational Priorities</h4>
              <ul className="space-y-2 text-sm text-slate-200 list-disc pl-4">
                {report.priorities.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-amber-300 mb-2.5">Follow-Ups &amp; Attention Points</h4>
              <ul className="space-y-2 text-sm text-slate-200 list-disc pl-4">
                {report.risksAndFollowUps.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <ConfirmModal
        open={confirmClearDemo}
        title="Remove all demonstration records?"
        description="This clears sample demonstration items across tasks, reminders, Next FutureX, and Rank Rise so you can work exclusively with your own data. Any records you added manually will be kept."
        confirmLabel="Clear Demo Data"
        destructive
        onConfirm={() => {
          onClearDemoData();
          setConfirmClearDemo(false);
        }}
        onCancel={() => setConfirmClearDemo(false)}
      />
    </div>
  );
};
