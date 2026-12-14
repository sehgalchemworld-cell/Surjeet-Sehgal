import React, { useState } from 'react';
import { FileBarChart2, Loader2, Plus, Trash2 } from 'lucide-react';
import {
  AgencyProject,
  ClientEnquiry,
  ContentIdea,
  MarketingCampaign,
} from '../types';
import { getTodayDateStr } from '../data/demoData';
import { BrandVideoMedallion } from './BrandLogo';
import { ConfirmModal } from './ConfirmModal';

interface NextFutureXModuleProps {
  enquiries: ClientEnquiry[];
  projects: AgencyProject[];
  campaigns: MarketingCampaign[];
  contentIdeas: ContentIdea[];
  onAddEnquiry: (item: Omit<ClientEnquiry, 'id' | 'updatedAt'>) => void;
  onUpdateEnquiryStatus: (id: string, status: ClientEnquiry['status']) => void;
  onDeleteEnquiry: (id: string) => void;
  onAddProject: (item: Omit<AgencyProject, 'id'>) => void;
  onUpdateProjectProgress: (id: string, progress: number) => void;
  onDeleteProject: (id: string) => void;
  onAddCampaign: (item: Omit<MarketingCampaign, 'id'>) => void;
  onUpdateCampaignStatus: (id: string, status: MarketingCampaign['status']) => void;
  onDeleteCampaign: (id: string) => void;
  onAddContentIdea: (item: Omit<ContentIdea, 'id'>) => void;
  onUpdateContentStatus: (id: string, status: ContentIdea['status']) => void;
  onDeleteContentIdea: (id: string) => void;
  onLogActivity: (module: string, action: string, outcome: 'Completed' | 'Failed' | 'Info') => void;
}

type FutureXTab = 'enquiries' | 'projects' | 'campaigns' | 'content' | 'report';

export const NextFutureXModule: React.FC<NextFutureXModuleProps> = ({
  enquiries,
  projects,
  campaigns,
  contentIdeas,
  onAddEnquiry,
  onUpdateEnquiryStatus,
  onDeleteEnquiry,
  onAddProject,
  onUpdateProjectProgress,
  onDeleteProject,
  onAddCampaign,
  onUpdateCampaignStatus,
  onDeleteCampaign,
  onAddContentIdea,
  onUpdateContentStatus,
  onDeleteContentIdea,
  onLogActivity,
}) => {
  const [activeTab, setActiveTab] = useState<FutureXTab>('enquiries');
  const [deleteTarget, setDeleteTarget] = useState<{ label: string; action: () => void } | null>(null);

  // Enquiry form
  const [clientName, setClientName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [contact, setContact] = useState('');
  const [serviceNeeded, setServiceNeeded] = useState('');
  const [enqNotes, setEnqNotes] = useState('');

  // Project form
  const [projectName, setProjectName] = useState('');
  const [projClient, setProjClient] = useState('');
  const [deliverable, setDeliverable] = useState('');
  const [deadline, setDeadline] = useState(getTodayDateStr());

  // Campaign form
  const [campaignName, setCampaignName] = useState('');
  const [platform, setPlatform] = useState<MarketingCampaign['platform']>('Instagram');
  const [objective, setObjective] = useState('');
  const [launchDate, setLaunchDate] = useState(getTodayDateStr());

  // Content idea form
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaFormat, setIdeaFormat] = useState<ContentIdea['format']>('Reel');
  const [ideaHook, setIdeaHook] = useState('');

  // Daily Business Report
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<{
    headline: string;
    overview: string;
    priorities: string[];
    risksAndFollowUps: string[];
  } | null>(null);

  const handleGenerateAgencyReport = async () => {
    setReportLoading(true);
    setReportError(null);
    try {
      const res = await fetch('/api/jarvis/business-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: 'Next FutureX Digital Marketing Agency',
          metricsSnapshot: {
            enquiries,
            projects,
            campaigns,
            contentIdeas,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate Next FutureX report.');
      setReportData(data);
      onLogActivity('Next FutureX', 'Generated Next FutureX daily business report', 'Completed');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Report generation failed.';
      setReportError(msg);
      onLogActivity('Next FutureX', msg, 'Failed');
    } finally {
      setReportLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Branded Agency Header with User's Uploaded Logo Animation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-cyan-500/25 bg-[#071022]/90 p-5">
        <div className="flex items-center gap-4">
          <BrandVideoMedallion sizeClass="w-16 h-16 sm:w-20 sm:h-20" />
          <div>
            <p className="text-xs font-medium text-cyan-400">Digital Marketing Operations</p>
            <h2 className="font-display text-2xl font-semibold text-slate-100">
              Next FutureX Manager
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Client enquiries · Active projects · Marketing campaigns · Content ideas · Daily report
            </p>
          </div>
        </div>
        <div className="flex items-center gap-5 text-xs font-mono tabular-nums text-slate-300">
          <div>
            <span className="text-slate-500 block">Enquiries</span>
            <span className="text-lg font-semibold text-cyan-300">{enquiries.length}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Projects</span>
            <span className="text-lg font-semibold text-slate-100">{projects.length}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Campaigns</span>
            <span className="text-lg font-semibold text-slate-100">{campaigns.length}</span>
          </div>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#071022] p-1 overflow-x-auto">
        {(
          [
            ['enquiries', 'Client Enquiries'],
            ['projects', 'Project Tracker'],
            ['campaigns', 'Campaign Planner'],
            ['content', 'Content Ideas'],
            ['report', 'Daily Business Report'],
          ] as [FutureXTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === id
                ? 'bg-cyan-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Client Enquiry Tracker */}
      {activeTab === 'enquiries' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!clientName.trim()) return;
              onAddEnquiry({
                clientName: clientName.trim(),
                businessType: businessType.trim() || 'General Business',
                contact: contact.trim() || 'Not provided',
                serviceNeeded: serviceNeeded.trim() || 'Digital Marketing',
                status: 'New',
                notes: enqNotes.trim(),
              });
              setClientName('');
              setBusinessType('');
              setContact('');
              setServiceNeeded('');
              setEnqNotes('');
            }}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold text-slate-100">Add Client Enquiry</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Client or brand name"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <input
                type="text"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                placeholder="Industry (e.g., Clinic, Salon)"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Phone or email"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <input
                type="text"
                value={serviceNeeded}
                onChange={(e) => setServiceNeeded(e.target.value)}
                placeholder="Service needed (Reels, Ads...)"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={enqNotes}
                onChange={(e) => setEnqNotes(e.target.value)}
                placeholder="Notes or next step"
                className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Log Enquiry</span>
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
            {enquiries.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No client enquiries recorded yet.</p>
            ) : (
              enquiries.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100">{item.clientName}</p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {item.businessType} · {item.serviceNeeded} · {item.contact}
                    </p>
                    {item.notes && <p className="mt-1 text-xs text-slate-400">{item.notes}</p>}
                    <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                      Updated {item.updatedAt}
                      {item.isDemo ? ' · Demonstration Data' : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={item.status}
                      onChange={(e) =>
                        onUpdateEnquiryStatus(item.id, e.target.value as ClientEnquiry['status'])
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                      aria-label={`Status for ${item.clientName}`}
                    >
                      <option value="New">New</option>
                      <option value="Contacted">Contacted</option>
                      <option value="Proposal Sent">Proposal Sent</option>
                      <option value="Converted">Converted</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          label: item.clientName,
                          action: () => onDeleteEnquiry(item.id),
                        })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                      aria-label={`Delete ${item.clientName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Project Tracker */}
      {activeTab === 'projects' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!projectName.trim()) return;
              onAddProject({
                projectName: projectName.trim(),
                clientName: projClient.trim() || 'Internal',
                deliverable: deliverable.trim() || 'Marketing Deliverable',
                deadline,
                progress: 10,
                status: 'Active',
              });
              setProjectName('');
              setProjClient('');
              setDeliverable('');
            }}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold text-slate-100">Add Project</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Project name"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <input
                type="text"
                value={projClient}
                onChange={(e) => setProjClient(e.target.value)}
                placeholder="Client name"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <input
                type="text"
                value={deliverable}
                onChange={(e) => setDeliverable(e.target.value)}
                placeholder="Key deliverables"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 font-mono focus:border-cyan-400/70 focus:outline-none"
                  aria-label="Project deadline"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
            {projects.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No projects tracked yet.</p>
            ) : (
              projects.map((proj) => (
                <div key={proj.id} className="px-5 py-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-100">{proj.projectName}</p>
                      <p className="text-xs text-slate-400">
                        {proj.clientName} · {proj.deliverable} · Due{' '}
                        <span className="font-mono tabular-nums">{proj.deadline}</span>
                        {proj.isDemo ? ' · Demonstration Data' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-cyan-300">
                        {proj.progress}% ({proj.status})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            label: proj.projectName,
                            action: () => onDeleteProject(proj.id),
                          })
                        }
                        className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                        aria-label={`Delete ${proj.projectName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={proj.progress}
                      onChange={(e) => onUpdateProjectProgress(proj.id, Number(e.target.value))}
                      className="flex-1 accent-cyan-500 cursor-pointer"
                      aria-label={`Progress for ${proj.projectName}`}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Marketing Campaign Planner */}
      {activeTab === 'campaigns' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!campaignName.trim()) return;
              onAddCampaign({
                campaignName: campaignName.trim(),
                platform,
                objective: objective.trim() || 'Lead Generation',
                launchDate,
                status: 'Planned',
              });
              setCampaignName('');
              setObjective('');
            }}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold text-slate-100">Plan Marketing Campaign</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="Campaign name"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as MarketingCampaign['platform'])}
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                aria-label="Campaign platform"
              >
                <option value="Instagram">Instagram</option>
                <option value="Meta Ads">Meta Ads</option>
                <option value="YouTube">YouTube</option>
                <option value="Google Ads">Google Ads</option>
                <option value="LinkedIn">LinkedIn</option>
              </select>
              <input
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Campaign goal"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  value={launchDate}
                  onChange={(e) => setLaunchDate(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 font-mono focus:border-cyan-400/70 focus:outline-none"
                  aria-label="Launch date"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
            {campaigns.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No marketing campaigns planned yet.</p>
            ) : (
              campaigns.map((camp) => (
                <div
                  key={camp.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{camp.campaignName}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {camp.platform} · {camp.objective} · Launch{' '}
                      <span className="font-mono tabular-nums">{camp.launchDate}</span>
                      {camp.isDemo ? ' · Demonstration Data' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={camp.status}
                      onChange={(e) =>
                        onUpdateCampaignStatus(
                          camp.id,
                          e.target.value as MarketingCampaign['status']
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                      aria-label={`Status for ${camp.campaignName}`}
                    >
                      <option value="Planned">Planned</option>
                      <option value="Running">Running</option>
                      <option value="Paused">Paused</option>
                      <option value="Completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          label: camp.campaignName,
                          action: () => onDeleteCampaign(camp.id),
                        })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                      aria-label={`Delete ${camp.campaignName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Content Idea Manager */}
      {activeTab === 'content' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!ideaTitle.trim()) return;
              onAddContentIdea({
                title: ideaTitle.trim(),
                format: ideaFormat,
                hook: ideaHook.trim() || 'Opening hook to be drafted',
                status: 'Idea',
              });
              setIdeaTitle('');
              setIdeaHook('');
            }}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold text-slate-100">Add Content Idea</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={ideaTitle}
                onChange={(e) => setIdeaTitle(e.target.value)}
                placeholder="Content title or angle"
                className="sm:col-span-2 rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <select
                value={ideaFormat}
                onChange={(e) => setIdeaFormat(e.target.value as ContentIdea['format'])}
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                aria-label="Content format"
              >
                <option value="Reel">Reel</option>
                <option value="Carousel">Carousel</option>
                <option value="YouTube Short">YouTube Short</option>
                <option value="Ad Copy">Ad Copy</option>
                <option value="Case Study">Case Study</option>
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={ideaHook}
                onChange={(e) => setIdeaHook(e.target.value)}
                placeholder="Opening hook or key takeaway"
                className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Save Idea</span>
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
            {contentIdeas.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No content ideas stored yet.</p>
            ) : (
              contentIdeas.map((idea) => (
                <div
                  key={idea.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{idea.title}</p>
                    <p className="mt-0.5 text-xs text-slate-300">{idea.hook}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {idea.format}
                      {idea.isDemo ? ' · Demonstration Data' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={idea.status}
                      onChange={(e) =>
                        onUpdateContentStatus(idea.id, e.target.value as ContentIdea['status'])
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                      aria-label={`Status for ${idea.title}`}
                    >
                      <option value="Idea">Idea</option>
                      <option value="Scripting">Scripting</option>
                      <option value="Filmed">Filmed</option>
                      <option value="Published">Published</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          label: idea.title,
                          action: () => onDeleteContentIdea(idea.id),
                        })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                      aria-label={`Delete ${idea.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Daily Business Report */}
      {activeTab === 'report' && (
        <div className="rounded-xl border border-slate-800 bg-[#071022]/90 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-100">
                Next FutureX Daily Business Report
              </h3>
              <p className="text-xs text-slate-400">
                Compiled strictly from your tracked enquiries, projects, campaigns, and content pipeline.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateAgencyReport}
              disabled={reportLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {reportLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileBarChart2 className="h-4 w-4" />}
              <span>Generate Report</span>
            </button>
          </div>

          {reportError && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3.5 text-sm text-rose-200">
              {reportError}
            </div>
          )}

          {reportData ? (
            <div className="space-y-4 border-t border-slate-800 pt-5">
              <h4 className="font-display text-lg font-semibold text-cyan-200">
                {reportData.headline}
              </h4>
              <p className="text-sm leading-relaxed text-slate-300">{reportData.overview}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div>
                  <p className="text-xs font-semibold text-cyan-300 mb-2">Priority Actions</p>
                  <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-200">
                    {reportData.priorities.map((p, idx) => (
                      <li key={idx}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-300 mb-2">Follow-Ups Needed</p>
                  <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-200">
                    {reportData.risksAndFollowUps.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400 border-t border-slate-800 pt-5">
              Click <strong>Generate Report</strong> to have JARVIS summarize today&apos;s Next FutureX workload and client priorities.
            </p>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Confirm deletion"
        description={`Remove "${deleteTarget?.label ?? ''}" from Next FutureX records?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          deleteTarget?.action();
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
