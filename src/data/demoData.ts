import {
  ActivityLogItem,
  AdmissionTaskItem,
  AgencyProject,
  ChatMessage,
  ChemistryContentItem,
  ClassScheduleItem,
  ClientEnquiry,
  ComputerCommandItem,
  ContentIdea,
  MarketingCampaign,
  ReminderItem,
  StudentEnquiry,
  TaskItem,
  VoiceSettings,
} from '../types';

export function getTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getRelativeDateStr(offsetDays: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getRelativeDateTimeStr(offsetMinutes: number): string {
  const dt = new Date(Date.now() + offsetMinutes * 60_000);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  const hours = String(dt.getHours()).padStart(2, '0');
  const mins = String(dt.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${mins}`;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  voiceEnabled: true,
  autoSpeak: true,
  recognitionLang: 'en-IN',
  selectedVoiceURI: '',
  speechRate: 1.0,
  speechPitch: 1.05,
  clapWakeEnabled: false,
  clapMode: 'any',
  clapSensitivity: 0.72,
  clapAutoListen: true,
  preferredAIProvider: 'auto',
};

export const INITIAL_DEMO_TASKS: TaskItem[] = [
  {
    id: 'demo-task-1',
    title: 'Prepare Instagram reel script for Next FutureX lead generation',
    description: 'Demonstration task — outline 3 hooks focused on local business ROI and short-form ad creatives.',
    dueDate: getTodayDateStr(),
    priority: 'High',
    category: 'Next FutureX',
    completed: false,
    createdAt: new Date().toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-task-2',
    title: 'Review Class 12 Organic Chemistry electrochemistry practice sheet',
    description: 'Demonstration task — verify numerical answers before evening coaching batch.',
    dueDate: getTodayDateStr(),
    priority: 'High',
    category: 'Rank Rise',
    completed: false,
    createdAt: new Date().toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-task-3',
    title: 'Audit weekly ad performance summary for active demo accounts',
    description: 'Demonstration task — compare CPL trends and draft client notes.',
    dueDate: getRelativeDateStr(1),
    priority: 'Medium',
    category: 'Next FutureX',
    completed: false,
    createdAt: new Date().toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-task-4',
    title: 'Update personal evening reading & workout checklist',
    description: 'Demonstration task — reserve 45 minutes after dinner.',
    dueDate: getTodayDateStr(),
    priority: 'Low',
    category: 'Personal',
    completed: true,
    createdAt: new Date().toISOString(),
    isDemo: true,
  },
];

export const INITIAL_DEMO_REMINDERS: ReminderItem[] = [
  {
    id: 'demo-rem-1',
    title: 'Evening NEET Chemistry Doubt Session Prep',
    notes: 'Demonstration reminder — check whiteboard markers and slide deck 15 minutes prior.',
    remindAt: getRelativeDateTimeStr(45),
    notified: false,
    completed: false,
    createdAt: new Date().toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-rem-2',
    title: 'Review Next FutureX Ad Creative Approval',
    notes: 'Demonstration reminder — confirm copy and call-to-action before campaign scheduling.',
    remindAt: getRelativeDateTimeStr(120),
    notified: false,
    completed: false,
    createdAt: new Date().toISOString(),
    isDemo: true,
  },
];

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome-jarvis-1',
    role: 'assistant',
    text: 'Good evening, Sir. NEXT JARVIS is online and ready. You can speak or type in English, Hindi, or Hinglish to manage tasks, set reminders, draft emails, run research, or review Next FutureX and Rank Rise Chemistry Gurukul operations.',
    timestamp: new Date().toISOString(),
    intent: 'chat',
    source: 'text',
  },
];

export const INITIAL_ACTIVITY_LOGS: ActivityLogItem[] = [
  {
    id: 'log-init-1',
    timestamp: new Date().toISOString(),
    module: 'System',
    action: 'NEXT JARVIS workspace initialized with local persistence',
    outcome: 'Info',
  },
];

export const INITIAL_DEMO_CLIENT_ENQUIRIES: ClientEnquiry[] = [
  {
    id: 'demo-nf-enq-1',
    clientName: 'Sample Dental Studio (Demo)',
    businessType: 'Healthcare Clinic',
    contact: 'demo-contact-1@example.invalid',
    serviceNeeded: 'Instagram Reels + Meta Lead Ads',
    status: 'Proposal Sent',
    notes: 'Demonstration record — interested in monthly local patient acquisition package.',
    updatedAt: getTodayDateStr(),
    isDemo: true,
  },
  {
    id: 'demo-nf-enq-2',
    clientName: 'Sample Fitness Hub (Demo)',
    businessType: 'Local Gym & Wellness',
    contact: 'demo-contact-2@example.invalid',
    serviceNeeded: 'Brand Refresh & Performance Marketing',
    status: 'New',
    notes: 'Demonstration record — requested discovery call for Q1 membership drive.',
    updatedAt: getTodayDateStr(),
    isDemo: true,
  },
];

export const INITIAL_DEMO_AGENCY_PROJECTS: AgencyProject[] = [
  {
    id: 'demo-nf-proj-1',
    projectName: 'Sample Local Retail Growth Sprint (Demo)',
    clientName: 'Sample Urban Wear (Demo)',
    deliverable: '12 Short-Form Reels + Ad Funnel Setup',
    deadline: getRelativeDateStr(5),
    progress: 65,
    status: 'Active',
    isDemo: true,
  },
  {
    id: 'demo-nf-proj-2',
    projectName: 'Sample Coaching Brand Launch (Demo)',
    clientName: 'Sample Academy Partner (Demo)',
    deliverable: 'Landing Page Copy + Lead Form Campaign',
    deadline: getRelativeDateStr(2),
    progress: 90,
    status: 'Review',
    isDemo: true,
  },
];

export const INITIAL_DEMO_CAMPAIGNS: MarketingCampaign[] = [
  {
    id: 'demo-nf-camp-1',
    campaignName: 'Sample Seasonal Lead Magnet (Demo)',
    platform: 'Instagram',
    objective: 'Direct WhatsApp & DM Enquiries',
    launchDate: getTodayDateStr(),
    status: 'Running',
    isDemo: true,
  },
  {
    id: 'demo-nf-camp-2',
    campaignName: 'Sample Authority Video Series (Demo)',
    platform: 'YouTube',
    objective: 'Agency Brand Awareness',
    launchDate: getRelativeDateStr(3),
    status: 'Planned',
    isDemo: true,
  },
];

export const INITIAL_DEMO_CONTENT_IDEAS: ContentIdea[] = [
  {
    id: 'demo-nf-idea-1',
    title: '3 Reasons Local Instagram Ads Waste Budget (Demo)',
    format: 'Reel',
    hook: 'Stop boosting posts randomly — fix this one targeting step first.',
    status: 'Scripting',
    isDemo: true,
  },
  {
    id: 'demo-nf-idea-2',
    title: 'Before & After Creative Breakdown Carousel (Demo)',
    format: 'Carousel',
    hook: 'How clear positioning turns scrollers into enquiries.',
    status: 'Idea',
    isDemo: true,
  },
];

export const INITIAL_DEMO_STUDENT_ENQUIRIES: StudentEnquiry[] = [
  {
    id: 'demo-rr-enq-1',
    studentName: 'Sample Student A (Demo)',
    targetExam: 'NEET',
    contact: 'demo-parent-a@example.invalid',
    status: 'Follow-Up Due',
    followUpDate: getTodayDateStr(),
    notes: 'Demonstration record — asked about Organic Chemistry crash revision batch timings.',
    isDemo: true,
  },
  {
    id: 'demo-rr-enq-2',
    studentName: 'Sample Student B (Demo)',
    targetExam: 'Class 12 Boards',
    contact: 'demo-parent-b@example.invalid',
    status: 'Demo Attended',
    followUpDate: getRelativeDateStr(1),
    notes: 'Demonstration record — attended trial lecture on Coordination Compounds.',
    isDemo: true,
  },
];

export const INITIAL_DEMO_CLASS_SCHEDULE: ClassScheduleItem[] = [
  {
    id: 'demo-rr-cls-1',
    batchName: 'NEET Achievers Batch (Demo)',
    topic: 'Chemical Kinetics — First Order Reaction Numericals',
    dayAndTime: 'Mon / Wed / Fri · 5:30 PM – 7:00 PM',
    mode: 'Hybrid',
    isDemo: true,
  },
  {
    id: 'demo-rr-cls-2',
    batchName: 'Class 12 Board Excellence (Demo)',
    topic: 'Aldehydes, Ketones & Named Reactions Mechanism',
    dayAndTime: 'Tue / Thu / Sat · 4:00 PM – 5:30 PM',
    mode: 'Offline Classroom',
    isDemo: true,
  },
];

export const INITIAL_DEMO_CHEM_CONTENT: ChemistryContentItem[] = [
  {
    id: 'demo-rr-cnt-1',
    chapter: 'Organic Chemistry',
    title: 'Aldol vs Cannizzaro Reaction 60-Second Trick (Demo)',
    format: 'Short Reel',
    status: 'Ready',
    isDemo: true,
  },
  {
    id: 'demo-rr-cnt-2',
    chapter: 'Physical Chemistry',
    title: 'Electrochemistry Nernst Equation Formula Sheet (Demo)',
    format: 'PDF Notes',
    status: 'In Progress',
    isDemo: true,
  },
];

export const INITIAL_DEMO_ADMISSION_TASKS: AdmissionTaskItem[] = [
  {
    id: 'demo-rr-adm-1',
    title: 'Prepare weekend scholarship & diagnostic test registration form (Demo)',
    batch: 'NEET 2027 Foundation',
    dueDate: getRelativeDateStr(2),
    completed: false,
    isDemo: true,
  },
  {
    id: 'demo-rr-adm-2',
    title: 'Confirm parent orientation timing for new batch enquiries (Demo)',
    batch: 'Class 12 Boards',
    dueDate: getTodayDateStr(),
    completed: false,
    isDemo: true,
  },
];

export const INITIAL_COMPUTER_COMMANDS: ComputerCommandItem[] = [
  {
    id: 'cmd-open-workspace',
    label: 'Open Morning Work Tabs in Chrome',
    category: 'Applications',
    description: 'Prepares a local launcher command to open calendar, analytics, and classroom portals in Chrome.',
    commandPreview: 'start chrome "https://calendar.google.com" "https://mail.google.com"',
    status: 'Ready',
  },
  {
    id: 'cmd-launch-vscode',
    label: 'Launch Visual Studio Code',
    category: 'Applications',
    description: 'Opens your local development editor when the Windows helper agent is paired.',
    commandPreview: 'code "%USERPROFILE%\\Projects"',
    status: 'Ready',
  },
  {
    id: 'cmd-check-storage',
    label: 'Check Windows Disk & Battery Health',
    category: 'System Controls',
    description: 'Read-only system summary command returning free disk space and battery charge.',
    commandPreview: 'powershell -Command "Get-PSDrive C; Get-CimInstance Win32_Battery | Select EstimatedChargeRemaining"',
    status: 'Ready',
  },
  {
    id: 'cmd-organize-downloads',
    label: 'Stage Downloads Folder Cleanup Plan (Dry Run)',
    category: 'Files & Folders',
    description: 'Lists files older than 30 days without deleting anything until explicitly approved.',
    commandPreview: 'powershell -Command "Get-ChildItem $env:USERPROFILE\\Downloads | Where-Object {$_.LastWriteTime -lt (Get-Date).AddDays(-30)} | Select Name, Length"',
    status: 'Ready',
  },
  {
    id: 'cmd-lock-pc',
    label: 'Lock Windows Workstation',
    category: 'System Controls',
    description: 'Locks the Windows desktop session immediately via local automation agent.',
    commandPreview: 'rundll32.exe user32.dll,LockWorkStation',
    requiresElevation: false,
    status: 'Ready',
  },
];
