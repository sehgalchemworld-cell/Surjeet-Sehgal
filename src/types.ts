export type ModuleId =
  | 'voice'
  | 'chat'
  | 'gchat'
  | 'emotion'
  | 'intel'
  | 'aihub'
  | 'tasks'
  | 'reminders'
  | 'business'
  | 'rankrise'
  | 'futurex'
  | 'computer'
  | 'research'
  | 'email'
  | 'settings';

export type AIProviderId = 'gemini' | 'claude' | 'chatgpt';
export type RequestedAIProvider = 'auto' | AIProviderId;

export interface ProviderStatusMap {
  gemini: { configured: boolean; model: string; label: string };
  claude: { configured: boolean; model: string; label: string };
  chatgpt: { configured: boolean; model: string; label: string };
}

export type Priority = 'High' | 'Medium' | 'Low';

export type TaskCategory = 'Personal' | 'Next FutureX' | 'Rank Rise' | 'Admin';

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DD
  priority: Priority;
  category: TaskCategory;
  completed: boolean;
  createdAt: string;
  isDemo?: boolean;
}

export interface ReminderItem {
  id: string;
  title: string;
  notes: string;
  remindAt: string; // YYYY-MM-DDTHH:MM
  notified: boolean;
  completed: boolean;
  createdAt: string;
  isDemo?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  intent?: string;
  actionSummary?: string;
  needsConfirmation?: boolean;
  source?: 'voice' | 'text';
  providerUsed?: AIProviderId;
}

export interface ActivityLogItem {
  id: string;
  timestamp: string;
  module: string;
  action: string;
  outcome: 'Completed' | 'Pending Approval' | 'Blocked' | 'Failed' | 'Info';
}

// Next FutureX records
export interface ClientEnquiry {
  id: string;
  clientName: string;
  businessType: string;
  contact: string;
  serviceNeeded: string;
  status: 'New' | 'Contacted' | 'Proposal Sent' | 'Converted';
  notes: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface AgencyProject {
  id: string;
  projectName: string;
  clientName: string;
  deliverable: string;
  deadline: string;
  progress: number;
  status: 'Active' | 'Review' | 'Completed';
  isDemo?: boolean;
}

export interface MarketingCampaign {
  id: string;
  campaignName: string;
  platform: 'Instagram' | 'Meta Ads' | 'YouTube' | 'Google Ads' | 'LinkedIn';
  objective: string;
  launchDate: string;
  status: 'Planned' | 'Running' | 'Paused' | 'Completed';
  isDemo?: boolean;
}

export interface ContentIdea {
  id: string;
  title: string;
  format: 'Reel' | 'Carousel' | 'YouTube Short' | 'Ad Copy' | 'Case Study';
  hook: string;
  status: 'Idea' | 'Scripting' | 'Filmed' | 'Published';
  isDemo?: boolean;
}

// Rank Rise Chemistry Gurukul records
export interface StudentEnquiry {
  id: string;
  studentName: string;
  targetExam: 'NEET' | 'JEE Main' | 'Class 12 Boards' | 'Class 11 Foundation';
  contact: string;
  status: 'New' | 'Follow-Up Due' | 'Demo Attended' | 'Admitted';
  followUpDate: string;
  notes: string;
  isDemo?: boolean;
}

export interface ClassScheduleItem {
  id: string;
  batchName: string;
  topic: string;
  dayAndTime: string;
  mode: 'Offline Classroom' | 'Live Online' | 'Hybrid';
  isDemo?: boolean;
}

export interface ChemistryContentItem {
  id: string;
  chapter: string;
  title: string;
  format: 'Lecture Video' | 'Short Reel' | 'PDF Notes' | 'Practice Test';
  status: 'Planned' | 'In Progress' | 'Ready' | 'Published';
  isDemo?: boolean;
}

export interface AdmissionTaskItem {
  id: string;
  title: string;
  batch: string;
  dueDate: string;
  completed: boolean;
  isDemo?: boolean;
}

// Computer Assistant preparation
export interface ComputerCommandItem {
  id: string;
  label: string;
  category: 'Applications' | 'Files & Folders' | 'System Controls' | 'Workspace Macros';
  description: string;
  commandPreview: string;
  requiresElevation?: boolean;
  status: 'Ready' | 'Awaiting Approval' | 'Helper Offline' | 'Cancelled';
  lastAttempt?: string;
}

export interface GroundedSource {
  title: string;
  url: string;
}

export interface ResearchFollowUpTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: GroundedSource[];
  timestamp: string;
}

export interface ResearchBrief {
  id: string;
  mode?: 'quick' | 'deep';
  query: string;
  focusArea: string;
  title: string;
  summary: string;
  reportMarkdown?: string;
  keyFindings: string[];
  actionableSteps: string[];
  caveats: string;
  searchQueries?: string[];
  sources?: GroundedSource[];
  modelUsed?: string;
  durationMs?: number;
  followUps?: ResearchFollowUpTurn[];
  createdAt: string;
}

export type GeminiChatRoleId = 'fast' | 'general' | 'stem' | 'strategist';

export interface GeminiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  roleId: GeminiChatRoleId;
  modelUsed?: string;
  thinkingLevel?: string;
  durationMs?: number;
  sources?: GroundedSource[];
  searchQueries?: string[];
  source?: 'voice' | 'text';
}

export interface EmailDraftRecord {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  reviewNotes: string[];
  confirmed: boolean;
  createdAt: string;
}

export interface VoiceSettings {
  voiceEnabled: boolean;
  autoSpeak: boolean;
  recognitionLang: 'en-IN' | 'hi-IN' | 'en-US';
  selectedVoiceURI: string;
  speechRate: number;
  speechPitch: number;
  clapWakeEnabled: boolean;
  clapMode: 'any' | 'combo' | 'double';
  clapSensitivity: number;
  clapAutoListen: boolean;
  preferredAIProvider: RequestedAIProvider;
}

export interface JarvisCommandResponse {
  reply: string;
  providerUsed?: AIProviderId;
  intent:
    | 'chat'
    | 'create_task'
    | 'create_reminder'
    | 'draft_email'
    | 'research'
    | 'add_enquiry'
    | 'prepare_computer_command'
    | 'summarize_day'
    | 'clarify'
    | 'safety_refusal';
  needsConfirmation: boolean;
  actionSummary?: string;
  taskTitle?: string;
  taskPriority?: Priority;
  taskDueDate?: string;
  taskCategory?: TaskCategory;
  reminderTitle?: string;
  reminderTime?: string;
  emailTo?: string;
  emailSubject?: string;
  emailBody?: string;
  enquiryBusiness?: 'Next FutureX' | 'Rank Rise';
  enquiryName?: string;
  enquiryContact?: string;
  enquiryNotes?: string;
  computerCommandLabel?: string;
  computerCommandShell?: string;
  researchTopic?: string;
}

// Real-Time Emotion Intelligence
export type EmotionLabel =
  | 'Calm'
  | 'Focused'
  | 'Energized'
  | 'Stressed'
  | 'Frustrated'
  | 'Fatigued'
  | 'Urgent';

export interface EmotionReading {
  id: string;
  timestamp: string;
  source: 'voice' | 'text' | 'camera' | 'acoustic';
  emotion: EmotionLabel;
  confidence: number; // 0-100
  stressScore: number; // 0-100
  energyLevel: 'Low' | 'Balanced' | 'High';
  cues: string[];
  adaptiveTone: string;
  suggestedSpeechRate: number;
  suggestedSpeechPitch: number;
  coachingNudge: string;
}

export interface EmotionSettings {
  autoAnalyzeMessages: boolean;
  adaptiveVoiceEnabled: boolean;
  liveAcousticMonitor: boolean;
}

// Proactive Automation
export interface ProactiveRule {
  id: string;
  name: string;
  description: string;
  category: 'Tasks' | 'Rank Rise' | 'Next FutureX' | 'Wellbeing';
  enabled: boolean;
}

export type ProactiveActionType =
  | 'create_task'
  | 'create_reminder'
  | 'draft_email'
  | 'reschedule_low_priority';

export interface ProactiveActionItem {
  id: string;
  title: string;
  reason: string;
  business: 'Personal' | 'Next FutureX' | 'Rank Rise' | 'Wellbeing';
  priority: Priority;
  actionType: ProactiveActionType;
  executed?: boolean;
  dismissed?: boolean;
  payloadTaskTitle?: string;
  payloadDueDate?: string;
  payloadCategory?: TaskCategory;
  payloadReminderTitle?: string;
  payloadReminderAt?: string;
  payloadEmailTo?: string;
  payloadEmailSubject?: string;
  payloadEmailBody?: string;
}

// Advanced Business Intel Genius
export interface BusinessIntelReport {
  id: string;
  generatedAt: string;
  scope: 'Combined' | 'Next FutureX' | 'Rank Rise';
  executiveSummary: string;
  bottlenecks: Array<{ area: string; issue: string; impact: string }>;
  growthPlays: Array<{
    title: string;
    business: 'Next FutureX' | 'Rank Rise' | 'Combined';
    leverage: 'High' | 'Medium';
    summary: string;
  }>;
  sevenDayRoadmap: Array<{
    day: string;
    action: string;
    category: TaskCategory;
    priority: Priority;
  }>;
  kpiWarnings: string[];
}

export interface BusinessScenarioResult {
  id: string;
  question: string;
  createdAt: string;
  headline: string;
  verdict: 'Go Ahead' | 'Test Small First' | 'Rework Before Scaling';
  expectedImpact: string;
  risks: string[];
  keyMetricsToTrack: string[];
  executionSteps: string[];
}

// Smart Task Automation
export interface SmartTaskDraft {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: Priority;
  category: TaskCategory;
  estimatedMinutes: number;
  createReminder: boolean;
  selected: boolean;
}

export interface SmartPrioritizationItem {
  taskId: string;
  taskTitle: string;
  currentPriority: Priority;
  recommendedPriority: Priority;
  recommendedDueDate: string;
  focusSlot: string;
  reason: string;
}
