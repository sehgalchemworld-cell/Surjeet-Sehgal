/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Bell,
  BookOpen,
  Brain,
  Briefcase,
  CheckSquare,
  Cpu,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  MessagesSquare,
  Mic,
  Monitor,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ActivityLogItem,
  AdmissionTaskItem,
  AgencyProject,
  BusinessIntelReport,
  BusinessScenarioResult,
  ChatMessage,
  ChemistryContentItem,
  ClassScheduleItem,
  ClientEnquiry,
  ComputerCommandItem,
  ContentIdea,
  EmailDraftRecord,
  EmotionReading,
  EmotionSettings,
  GeminiChatMessage,
  GeminiChatRoleId,
  GroundedSource,
  JarvisCommandResponse,
  MarketingCampaign,
  ModuleId,
  Priority,
  ProactiveActionItem,
  ProactiveRule,
  ProviderStatusMap,
  ReminderItem,
  RequestedAIProvider,
  ResearchBrief,
  StudentEnquiry,
  TaskCategory,
  TaskItem,
  VoiceSettings,
} from './types';
import {
  DEFAULT_VOICE_SETTINGS,
  getRelativeDateTimeStr,
  getTodayDateStr,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_COMPUTER_COMMANDS,
  INITIAL_DEMO_ADMISSION_TASKS,
  INITIAL_DEMO_AGENCY_PROJECTS,
  INITIAL_DEMO_CAMPAIGNS,
  INITIAL_DEMO_CHEM_CONTENT,
  INITIAL_DEMO_CLASS_SCHEDULE,
  INITIAL_DEMO_CLIENT_ENQUIRIES,
  INITIAL_DEMO_CONTENT_IDEAS,
  INITIAL_DEMO_REMINDERS,
  INITIAL_DEMO_STUDENT_ENQUIRIES,
  INITIAL_DEMO_TASKS,
} from './data/demoData';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSpeechAssistant } from './hooks/useSpeechAssistant';
import {
  AcousticWakeGesture,
  playJarvisWakeChime,
  useClapDetector,
} from './hooks/useClapDetector';
import { BrandVideoMedallion, NxBrandMark } from './components/BrandLogo';
import { ReactorState } from './components/VoiceReactor';
import { VoiceHubModule } from './components/VoiceHubModule';
import { ChatModule, ChatWorkspaceMode } from './components/ChatModule';
import { TasksModule } from './components/TasksModule';
import { RemindersModule } from './components/RemindersModule';
import { BusinessOverviewModule } from './components/BusinessOverviewModule';
import { NextFutureXModule } from './components/NextFutureXModule';
import { RankRiseModule } from './components/RankRiseModule';
import { ComputerAssistantModule } from './components/ComputerAssistantModule';
import { ResearchModule } from './components/ResearchModule';
import { EmailModule } from './components/EmailModule';
import { SettingsHistoryModule } from './components/SettingsHistoryModule';
import { MultiAIModule } from './components/MultiAIModule';
import { EmotionProactiveModule } from './components/EmotionProactiveModule';
import { BusinessIntelModule } from './components/BusinessIntelModule';
import { GoogleChatModule } from './components/GoogleChatModule';
import { googleChatLogout } from './services/googleChatAuth';

const DEFAULT_EMOTION_SETTINGS: EmotionSettings = {
  autoAnalyzeMessages: true,
  adaptiveVoiceEnabled: true,
  liveAcousticMonitor: false,
};

const DEFAULT_PROACTIVE_RULES: ProactiveRule[] = [
  {
    id: 'rule-overdue-tasks',
    name: 'Overdue Task Watchdog',
    description: 'Detects overdue pending tasks and offers an immediate catch-up block.',
    category: 'Tasks',
    enabled: true,
  },
  {
    id: 'rule-rankrise-followups',
    name: 'Rank Rise Student Follow-Up Guard',
    description: 'Watches student enquiries marked Follow-Up Due and drafts warm parent outreach.',
    category: 'Rank Rise',
    enabled: true,
  },
  {
    id: 'rule-futurex-leads',
    name: 'Next FutureX New Lead Responder',
    description: 'Flags fresh agency client enquiries and prepares intro proposal drafts.',
    category: 'Next FutureX',
    enabled: true,
  },
  {
    id: 'rule-wellbeing-guard',
    name: 'Emotion & Stress De-escalation',
    description: 'When high stress or fatigue is detected, suggests deferring low-priority tasks.',
    category: 'Wellbeing',
    enabled: true,
  },
];

interface NavItem {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'voice', label: 'AI Voice Assistant', icon: Mic },
  { id: 'chat', label: 'Chat with JARVIS', icon: MessageSquare },
  { id: 'gchat', label: 'Google Chat', icon: MessagesSquare },
  { id: 'emotion', label: 'Emotion & Proactive', icon: HeartPulse },
  { id: 'intel', label: 'Business Intel Genius', icon: Brain },
  { id: 'aihub', label: 'AI Hub (Claude & GPT)', icon: Cpu },
  { id: 'tasks', label: 'My Daily Tasks', icon: CheckSquare },
  { id: 'reminders', label: 'Reminder Manager', icon: Bell },
  { id: 'business', label: 'Business Management', icon: LayoutDashboard },
  { id: 'rankrise', label: 'Rank Rise Chemistry', icon: FlaskConical },
  { id: 'futurex', label: 'Next FutureX Manager', icon: Briefcase },
  { id: 'computer', label: 'Computer Assistant', icon: Monitor },
  { id: 'research', label: 'Research Assistant', icon: BookOpen },
  { id: 'email', label: 'Email Assistant', icon: Mail },
  { id: 'settings', label: 'Settings & History', icon: Settings },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('voice');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sessionDisconnected, setSessionDisconnected] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  // Persistent local state
  const [rawVoiceSettings, setVoiceSettings] = useLocalStorage<VoiceSettings>(
    'nj_voice_settings',
    DEFAULT_VOICE_SETTINGS
  );
  const voiceSettings = useMemo<VoiceSettings>(() => {
    const merged = { ...DEFAULT_VOICE_SETTINGS, ...rawVoiceSettings };
    const rawMode = merged.clapMode as string;
    if (rawMode !== 'any' && rawMode !== 'combo' && rawMode !== 'double') {
      merged.clapMode = 'any';
    }
    return merged;
  }, [rawVoiceSettings]);
  const [tasks, setTasks] = useLocalStorage<TaskItem[]>('nj_tasks', INITIAL_DEMO_TASKS);
  const [reminders, setReminders] = useLocalStorage<ReminderItem[]>(
    'nj_reminders',
    INITIAL_DEMO_REMINDERS
  );
  const [chatMessages, setChatMessages] = useLocalStorage<ChatMessage[]>(
    'nj_chat',
    INITIAL_CHAT_MESSAGES
  );
  const [activityLogs, setActivityLogs] = useLocalStorage<ActivityLogItem[]>(
    'nj_activity',
    INITIAL_ACTIVITY_LOGS
  );

  // Next FutureX local persistence
  const [clientEnquiries, setClientEnquiries] = useLocalStorage<ClientEnquiry[]>(
    'nj_nf_enquiries',
    INITIAL_DEMO_CLIENT_ENQUIRIES
  );
  const [projects, setProjects] = useLocalStorage<AgencyProject[]>(
    'nj_nf_projects',
    INITIAL_DEMO_AGENCY_PROJECTS
  );
  const [campaigns, setCampaigns] = useLocalStorage<MarketingCampaign[]>(
    'nj_nf_campaigns',
    INITIAL_DEMO_CAMPAIGNS
  );
  const [contentIdeas, setContentIdeas] = useLocalStorage<ContentIdea[]>(
    'nj_nf_content',
    INITIAL_DEMO_CONTENT_IDEAS
  );

  // Rank Rise Chemistry Gurukul local persistence
  const [studentEnquiries, setStudentEnquiries] = useLocalStorage<StudentEnquiry[]>(
    'nj_rr_enquiries',
    INITIAL_DEMO_STUDENT_ENQUIRIES
  );
  const [classSchedule, setClassSchedule] = useLocalStorage<ClassScheduleItem[]>(
    'nj_rr_schedule',
    INITIAL_DEMO_CLASS_SCHEDULE
  );
  const [chemContent, setChemContent] = useLocalStorage<ChemistryContentItem[]>(
    'nj_rr_content',
    INITIAL_DEMO_CHEM_CONTENT
  );
  const [admissionTasks, setAdmissionTasks] = useLocalStorage<AdmissionTaskItem[]>(
    'nj_rr_admissions',
    INITIAL_DEMO_ADMISSION_TASKS
  );

  // Computer assistant, research, and email drafts
  const [computerCommands, setComputerCommands] = useLocalStorage<ComputerCommandItem[]>(
    'nj_computer_cmds',
    INITIAL_COMPUTER_COMMANDS
  );
  const [researchBriefs, setResearchBriefs] = useLocalStorage<ResearchBrief[]>(
    'nj_research',
    []
  );
  const [emailDrafts, setEmailDrafts] = useLocalStorage<EmailDraftRecord[]>('nj_emails', []);
  const [geminiMessages, setGeminiMessages] = useLocalStorage<GeminiChatMessage[]>(
    'nj_gemini_chat',
    []
  );
  const [emotionHistory, setEmotionHistory] = useLocalStorage<EmotionReading[]>(
    'nj_emotion_log',
    []
  );
  const [emotionSettings, setEmotionSettings] = useLocalStorage<EmotionSettings>(
    'nj_emotion_settings',
    DEFAULT_EMOTION_SETTINGS
  );
  const [proactiveRules, setProactiveRules] = useLocalStorage<ProactiveRule[]>(
    'nj_proactive_rules',
    DEFAULT_PROACTIVE_RULES
  );
  const [proactiveActions, setProactiveActions] = useLocalStorage<ProactiveActionItem[]>(
    'nj_proactive_actions',
    []
  );
  const [intelReports, setIntelReports] = useLocalStorage<BusinessIntelReport[]>(
    'nj_intel_reports',
    []
  );
  const [intelScenarios, setIntelScenarios] = useLocalStorage<BusinessScenarioResult[]>(
    'nj_intel_scenarios',
    []
  );

  // Runtime states
  const [chatMode, setChatMode] = useState<ChatWorkspaceMode>('commands');
  const [activeGeminiRole, setActiveGeminiRole] = useState<GeminiChatRoleId>('general');
  const [geminiWebSearch, setGeminiWebSearch] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isGeminiThinking, setIsGeminiThinking] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [activeReminderAlert, setActiveReminderAlert] = useState<ReminderItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [clapTriggeredLabel, setClapTriggeredLabel] = useState<string | null>(null);
  const [providersStatus, setProvidersStatus] = useState<ProviderStatusMap | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const logActivity = useCallback(
    (
      module: string,
      action: string,
      outcome: ActivityLogItem['outcome'] = 'Completed'
    ) => {
      const entry: ActivityLogItem = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        module,
        action,
        outcome,
      };
      setActivityLogs((prev) => [entry, ...prev].slice(0, 120));
    },
    [setActivityLogs]
  );

  const fetchProvidersStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/providers');
      if (res.ok) {
        const data = (await res.json()) as { providers?: ProviderStatusMap };
        if (data.providers) {
          setProvidersStatus(data.providers);
        }
      }
    } catch {
      // Ignore transient status check errors
    }
  }, []);

  useEffect(() => {
    void fetchProvidersStatus();
  }, [fetchProvidersStatus]);

  // Live clock tick (every 30s)
  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Command submission to secure server-side Gemini endpoint
  const submitCommandRef = React.useRef<(text: string, source: 'voice' | 'text') => Promise<void>>(
    async () => {}
  );
  const submitGeminiChatRef = React.useRef<
    (
      text: string,
      roleId: GeminiChatRoleId,
      useWebSearch: boolean,
      source: 'voice' | 'text'
    ) => Promise<void>
  >(async () => {});
  const voiceTargetRef = React.useRef<{
    module: ModuleId;
    chatMode: ChatWorkspaceMode;
    role: GeminiChatRoleId;
    webSearch: boolean;
  }>({
    module: activeModule,
    chatMode,
    role: activeGeminiRole,
    webSearch: geminiWebSearch,
  });
  voiceTargetRef.current = {
    module: activeModule,
    chatMode,
    role: activeGeminiRole,
    webSearch: geminiWebSearch,
  };

  const speech = useSpeechAssistant(voiceSettings, (transcript) => {
    const target = voiceTargetRef.current;
    if (target.module === 'chat' && target.chatMode === 'gemini') {
      void submitGeminiChatRef.current(transcript, target.role, target.webSearch, 'voice');
    } else {
      void submitCommandRef.current(transcript, 'voice');
    }
  });

  const handleClapWakeTrigger = useCallback(
    (gesture: AcousticWakeGesture = 'clap') => {
      // Immediate 0ms futuristic audio chime + visual feedback
      playJarvisWakeChime();
      const label =
        gesture === 'flick'
          ? 'Finger flick detected'
          : gesture === 'combo'
          ? 'Clap + Finger flick detected'
          : 'Clap detected';

      setClapTriggeredLabel(label);
      window.setTimeout(() => setClapTriggeredLabel(null), 2400);

      const wakeReply =
        voiceSettings.recognitionLang === 'hi-IN'
          ? 'Ji Sir, main sun rahi hoon. Boliye.'
          : 'Yes Sir, I am right here. How can I help?';

      logActivity('Voice Assistant', `${label} — JARVIS responded immediately`, 'Completed');
      showToast(`${label}: "${wakeReply}"`);

      const startFollowUpListen = () => {
        if (voiceSettings.clapAutoListen && speech.recognitionSupported) {
          window.setTimeout(() => {
            speech.startListening();
          }, 120);
        }
      };

      if (voiceSettings.voiceEnabled && speech.synthesisSupported) {
        speech.speak(wakeReply, voiceSettings.recognitionLang, startFollowUpListen);
      } else {
        startFollowUpListen();
      }
    },
    [
      logActivity,
      showToast,
      speech,
      voiceSettings.clapAutoListen,
      voiceSettings.recognitionLang,
      voiceSettings.voiceEnabled,
    ]
  );

  const clapDetector = useClapDetector({
    enabled: voiceSettings.clapWakeEnabled && !sessionDisconnected,
    paused: speech.isListening || speech.isSpeaking || isThinking,
    sensitivity: voiceSettings.clapSensitivity,
    mode: voiceSettings.clapMode,
    onClapDetected: handleClapWakeTrigger,
  });

  const handleSubmitCommand = useCallback(
    async (rawText: string, source: 'voice' | 'text') => {
      const text = rawText.trim();
      if (!text) return;

      setApiError(null);
      setIsThinking(true);

      const userMessage: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: new Date().toISOString(),
        source,
      };

      const nextHistory = [...chatMessages, userMessage];
      setChatMessages(nextHistory);

      try {
        const todayStr = getTodayDateStr();
        const contextSnapshot = {
          todayDate: todayStr,
          tasks: tasks.slice(0, 12).map((t) => ({
            title: t.title,
            dueDate: t.dueDate,
            priority: t.priority,
            category: t.category,
            completed: t.completed,
            isDemo: t.isDemo,
          })),
          upcomingReminders: reminders
            .filter((r) => !r.completed)
            .slice(0, 8)
            .map((r) => ({ title: r.title, remindAt: r.remindAt, isDemo: r.isDemo })),
          nextFutureX: {
            enquiriesCount: clientEnquiries.length,
            activeProjects: projects.filter((p) => p.status !== 'Completed').length,
            campaignsCount: campaigns.length,
          },
          rankRise: {
            studentEnquiriesCount: studentEnquiries.length,
            followUpsDue: studentEnquiries.filter((s) => s.status === 'Follow-Up Due').length,
            classesCount: classSchedule.length,
          },
        };

        const latestMood = emotionHistory[0] ?? null;

        // Fire-and-forget live emotion check on user message when auto-analyze is enabled
        if (emotionSettings.autoAnalyzeMessages && text.length >= 4) {
          void fetch('/api/jarvis/emotion-analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, source }),
          })
            .then(async (r) => (r.ok ? r.json() : null))
            .then((emo: Partial<EmotionReading> | null) => {
              if (!emo || !emo.emotion) return;
              const reading: EmotionReading = {
                id: `emo-${Date.now()}`,
                timestamp: new Date().toISOString(),
                source,
                emotion: emo.emotion,
                confidence: emo.confidence ?? 80,
                stressScore: emo.stressScore ?? 25,
                energyLevel: emo.energyLevel || 'Balanced',
                cues: Array.isArray(emo.cues) ? emo.cues : [],
                adaptiveTone: emo.adaptiveTone || 'Crisp & Supportive',
                suggestedSpeechRate: emo.suggestedSpeechRate ?? 1.02,
                suggestedSpeechPitch: emo.suggestedSpeechPitch ?? 1.04,
                coachingNudge: emo.coachingNudge || 'Steady pace, Sir.',
              };
              setEmotionHistory((prev) => [reading, ...prev].slice(0, 40));
              if (emotionSettings.adaptiveVoiceEnabled) {
                setVoiceSettings((prev) => ({
                  ...DEFAULT_VOICE_SETTINGS,
                  ...prev,
                  speechRate: reading.suggestedSpeechRate,
                  speechPitch: reading.suggestedSpeechPitch,
                }));
              }
            })
            .catch(() => {
              // Non-blocking background emotion telemetry
            });
        }

        const res = await fetch('/api/jarvis/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            language: voiceSettings.recognitionLang,
            provider: voiceSettings.preferredAIProvider,
            history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
            contextSnapshot,
            emotionContext: latestMood
              ? { emotion: latestMood.emotion, adaptiveTone: latestMood.adaptiveTone }
              : undefined,
          }),
        });

        const data = (await res.json()) as JarvisCommandResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Unable to process command right now.');
        }

        let computedActionSummary = data.actionSummary || '';

        // Apply classified safe local actions
        if (data.intent === 'create_task' && data.taskTitle) {
          const validPriorities: Priority[] = ['High', 'Medium', 'Low'];
          const validCategories: TaskCategory[] = [
            'Personal',
            'Next FutureX',
            'Rank Rise',
            'Admin',
          ];
          const priority: Priority = validPriorities.includes(data.taskPriority as Priority)
            ? (data.taskPriority as Priority)
            : 'Medium';
          const category: TaskCategory = validCategories.includes(
            data.taskCategory as TaskCategory
          )
            ? (data.taskCategory as TaskCategory)
            : 'Personal';
          const dueDate =
            data.taskDueDate && /^\d{4}-\d{2}-\d{2}$/.test(data.taskDueDate)
              ? data.taskDueDate
              : todayStr;

          const newTask: TaskItem = {
            id: `task-${Date.now()}`,
            title: data.taskTitle.trim(),
            description: `Created via ${source === 'voice' ? 'voice' : 'chat'} command`,
            dueDate,
            priority,
            category,
            completed: false,
            createdAt: new Date().toISOString(),
          };
          setTasks((prev) => [newTask, ...prev]);
          computedActionSummary = `Added task: ${newTask.title}`;
          logActivity('Daily Tasks', `JARVIS added task "${newTask.title}"`, 'Completed');
          showToast(`Task added: ${newTask.title}`);
        } else if (data.intent === 'create_reminder' && data.reminderTitle) {
          const remindAt =
            data.reminderTime && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(data.reminderTime)
              ? data.reminderTime.slice(0, 16)
              : getRelativeDateTimeStr(30);
          const newRem: ReminderItem = {
            id: `rem-${Date.now()}`,
            title: data.reminderTitle.trim(),
            notes: `Scheduled via ${source === 'voice' ? 'voice' : 'chat'} command`,
            remindAt,
            notified: false,
            completed: false,
            createdAt: new Date().toISOString(),
          };
          setReminders((prev) => [newRem, ...prev]);
          computedActionSummary = `Scheduled reminder: ${newRem.title}`;
          logActivity('Reminders', `JARVIS scheduled reminder "${newRem.title}"`, 'Completed');
          showToast(`Reminder scheduled: ${newRem.title}`);
        } else if (data.intent === 'draft_email' && (data.emailSubject || data.emailBody)) {
          const draft: EmailDraftRecord = {
            id: `mail-${Date.now()}`,
            recipient: data.emailTo || '',
            subject: data.emailSubject || 'Draft from NEXT JARVIS',
            body: data.emailBody || '',
            reviewNotes: ['Review recipient and tone before confirming.'],
            confirmed: false,
            createdAt: new Date().toISOString(),
          };
          setEmailDrafts((prev) => [draft, ...prev]);
          computedActionSummary = `Draft saved in Email Assistant (confirmation required)`;
          logActivity(
            'Email Assistant',
            `JARVIS prepared draft "${draft.subject}"`,
            'Pending Approval'
          );
          showToast('Email draft prepared — review required in Email Assistant.');
        } else if (data.intent === 'prepare_computer_command' && data.computerCommandLabel) {
          const staged: ComputerCommandItem = {
            id: `cmd-${Date.now()}`,
            label: data.computerCommandLabel,
            category: 'Workspace Macros',
            description: 'Prepared via JARVIS command — requires approval and local Windows helper.',
            commandPreview:
              data.computerCommandShell ||
              `# Review command for: ${data.computerCommandLabel}`,
            status: 'Awaiting Approval',
          };
          setComputerCommands((prev) => [staged, ...prev]);
          computedActionSummary = 'Staged in Computer Assistant (approval required)';
          logActivity(
            'Computer Assistant',
            `Staged command "${staged.label}"`,
            'Pending Approval'
          );
          showToast('Command staged in Computer Assistant for your approval.');
        } else if (data.intent === 'add_enquiry' && data.enquiryName) {
          if (data.enquiryBusiness === 'Rank Rise') {
            const st: StudentEnquiry = {
              id: `rr-enq-${Date.now()}`,
              studentName: data.enquiryName,
              targetExam: 'NEET',
              contact: data.enquiryContact || 'Not provided',
              status: 'New',
              followUpDate: todayStr,
              notes: data.enquiryNotes || 'Logged via JARVIS',
            };
            setStudentEnquiries((prev) => [st, ...prev]);
            computedActionSummary = `Added Rank Rise student enquiry: ${st.studentName}`;
            logActivity('Rank Rise', `Added student enquiry "${st.studentName}"`, 'Completed');
          } else {
            const cl: ClientEnquiry = {
              id: `nf-enq-${Date.now()}`,
              clientName: data.enquiryName,
              businessType: 'Prospective Client',
              contact: data.enquiryContact || 'Not provided',
              serviceNeeded: 'Digital Marketing',
              status: 'New',
              notes: data.enquiryNotes || 'Logged via JARVIS',
              updatedAt: todayStr,
            };
            setClientEnquiries((prev) => [cl, ...prev]);
            computedActionSummary = `Added Next FutureX client enquiry: ${cl.clientName}`;
            logActivity('Next FutureX', `Added client enquiry "${cl.clientName}"`, 'Completed');
          }
          showToast(computedActionSummary);
        } else if (data.intent === 'safety_refusal') {
          computedActionSummary = 'Action declined by safety policy';
          logActivity('Safety', `Blocked restricted request: "${text.slice(0, 60)}"`, 'Blocked');
        } else {
          logActivity(
            'JARVIS AI',
            `${source === 'voice' ? 'Voice' : 'Text'} command processed`,
            'Completed'
          );
        }

        const assistantMessage: ChatMessage = {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          timestamp: new Date().toISOString(),
          intent: data.intent,
          actionSummary: computedActionSummary || undefined,
          needsConfirmation: data.needsConfirmation,
          source: 'text',
          providerUsed: data.providerUsed,
        };

        setChatMessages((prev) => [...prev, assistantMessage]);

        if (voiceSettings.voiceEnabled && voiceSettings.autoSpeak) {
          speech.speak(data.reply);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to reach NEXT JARVIS backend.';
        setApiError(message);
        logActivity('JARVIS AI', `Command error: ${message}`, 'Failed');
      } finally {
        setIsThinking(false);
      }
    },
    [
      campaigns.length,
      chatMessages,
      classSchedule.length,
      clientEnquiries.length,
      logActivity,
      projects,
      reminders,
      setChatMessages,
      setClientEnquiries,
      setComputerCommands,
      setEmailDrafts,
      setReminders,
      setStudentEnquiries,
      setTasks,
      showToast,
      speech,
      studentEnquiries,
      tasks,
      voiceSettings.autoSpeak,
      voiceSettings.preferredAIProvider,
      voiceSettings.recognitionLang,
      voiceSettings.voiceEnabled,
    ]
  );

  submitCommandRef.current = handleSubmitCommand;

  const handleSendGeminiMessage = useCallback(
    async (
      rawText: string,
      roleId: GeminiChatRoleId,
      useWebSearch: boolean,
      source: 'voice' | 'text'
    ) => {
      const text = rawText.trim();
      if (!text) return;

      setGeminiError(null);
      setIsGeminiThinking(true);

      const userMsg: GeminiChatMessage = {
        id: `gmsg-u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: new Date().toISOString(),
        roleId,
        source,
      };

      const roleHistory = geminiMessages
        .filter((m) => m.roleId === roleId)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      setGeminiMessages((prev) => [...prev, userMsg]);

      try {
        const todayStr = getTodayDateStr();
        const contextSnapshot = {
          todayDate: todayStr,
          pendingTasksCount: tasks.filter((t) => !t.completed).length,
          upcomingRemindersCount: reminders.filter((r) => !r.completed).length,
          nextFutureXActiveProjects: projects.filter((p) => p.status !== 'Completed').length,
          rankRiseFollowUpsDue: studentEnquiries.filter((s) => s.status === 'Follow-Up Due')
            .length,
        };

        const res = await fetch('/api/jarvis/gemini-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            roleId,
            useWebSearch,
            language: voiceSettings.recognitionLang,
            history: roleHistory,
            contextSnapshot,
          }),
        });

        const data = (await res.json()) as {
          reply?: string;
          modelUsed?: string;
          thinkingLevel?: string;
          durationMs?: number;
          sources?: GroundedSource[];
          searchQueries?: string[];
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || 'Unable to get a response from Gemini right now.');
        }

        const assistantMsg: GeminiChatMessage = {
          id: `gmsg-a-${Date.now()}`,
          role: 'assistant',
          text: data.reply || '',
          timestamp: new Date().toISOString(),
          roleId,
          modelUsed: data.modelUsed,
          thinkingLevel: data.thinkingLevel,
          durationMs: data.durationMs,
          sources: Array.isArray(data.sources) ? data.sources : [],
          searchQueries: Array.isArray(data.searchQueries) ? data.searchQueries : [],
          source: 'text',
        };

        setGeminiMessages((prev) => [...prev, assistantMsg]);
        logActivity(
          'Gemini Chat',
          `${roleId} role replied via ${data.modelUsed || 'gemini-4-hydrogen'}`,
          'Completed'
        );

        if (voiceSettings.voiceEnabled && voiceSettings.autoSpeak && source === 'voice') {
          speech.speak(assistantMsg.text.slice(0, 420));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Gemini chat backend.';
        setGeminiError(msg);
        logActivity('Gemini Chat', msg, 'Failed');
      } finally {
        setIsGeminiThinking(false);
      }
    },
    [
      geminiMessages,
      logActivity,
      projects,
      reminders,
      setGeminiMessages,
      speech,
      studentEnquiries,
      tasks,
      voiceSettings.autoSpeak,
      voiceSettings.recognitionLang,
      voiceSettings.voiceEnabled,
    ]
  );

  submitGeminiChatRef.current = handleSendGeminiMessage;

  const handleAddEmotionReading = useCallback(
    (reading: EmotionReading) => {
      setEmotionHistory((prev) => [reading, ...prev].slice(0, 40));
      if (emotionSettings.adaptiveVoiceEnabled) {
        setVoiceSettings((prev) => ({
          ...DEFAULT_VOICE_SETTINGS,
          ...prev,
          speechRate: reading.suggestedSpeechRate,
          speechPitch: reading.suggestedSpeechPitch,
        }));
      }
    },
    [emotionSettings.adaptiveVoiceEnabled, setEmotionHistory, setVoiceSettings]
  );

  const handleExecuteProactiveAction = useCallback(
    (action: ProactiveActionItem) => {
      const todayStrLocal = getTodayDateStr();
      if (action.actionType === 'create_task') {
        const validCategories: TaskCategory[] = ['Personal', 'Next FutureX', 'Rank Rise', 'Admin'];
        const category = validCategories.includes(action.payloadCategory as TaskCategory)
          ? (action.payloadCategory as TaskCategory)
          : action.business === 'Next FutureX' || action.business === 'Rank Rise'
          ? action.business
          : 'Personal';
        const created: TaskItem = {
          id: `task-${Date.now()}`,
          title: action.payloadTaskTitle || action.title,
          description: `Created via Proactive Automation: ${action.reason}`,
          dueDate:
            action.payloadDueDate && /^\d{4}-\d{2}-\d{2}$/.test(action.payloadDueDate)
              ? action.payloadDueDate
              : todayStrLocal,
          priority: action.priority,
          category,
          completed: false,
          createdAt: new Date().toISOString(),
        };
        setTasks((prev) => [created, ...prev]);
        logActivity('Proactive Automation', `Added task "${created.title}"`, 'Completed');
        showToast(`Task added: ${created.title}`);
      } else if (action.actionType === 'create_reminder') {
        const remindAt =
          action.payloadReminderAt &&
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(action.payloadReminderAt)
            ? action.payloadReminderAt.slice(0, 16)
            : getRelativeDateTimeStr(45);
        const created: ReminderItem = {
          id: `rem-${Date.now()}`,
          title: action.payloadReminderTitle || action.title,
          notes: action.reason,
          remindAt,
          notified: false,
          completed: false,
          createdAt: new Date().toISOString(),
        };
        setReminders((prev) => [created, ...prev]);
        logActivity('Proactive Automation', `Scheduled reminder "${created.title}"`, 'Completed');
        showToast(`Reminder scheduled: ${created.title}`);
      } else if (action.actionType === 'draft_email') {
        const draft: EmailDraftRecord = {
          id: `mail-${Date.now()}`,
          recipient: action.payloadEmailTo || '',
          subject: action.payloadEmailSubject || action.title,
          body: action.payloadEmailBody || action.reason,
          reviewNotes: ['Prepared by Proactive Automation — review recipient and copy before confirming.'],
          confirmed: false,
          createdAt: new Date().toISOString(),
        };
        setEmailDrafts((prev) => [draft, ...prev]);
        logActivity(
          'Proactive Automation',
          `Prepared email draft "${draft.subject}"`,
          'Pending Approval'
        );
        showToast('Email draft staged in Email Assistant for review.');
      } else if (action.actionType === 'reschedule_low_priority') {
        const tomorrowDate = new Date();
        tomorrowDate.setDate(tomorrowDate.getDate() + 1);
        const tomorrowIso = `${tomorrowDate.getFullYear()}-${String(
          tomorrowDate.getMonth() + 1
        ).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`;
        let movedCount = 0;
        setTasks((prev) =>
          prev.map((t) => {
            if (!t.completed && t.priority === 'Low' && t.dueDate <= todayStrLocal) {
              movedCount++;
              return { ...t, dueDate: tomorrowIso };
            }
            return t;
          })
        );
        logActivity(
          'Proactive Automation',
          `Deferred ${movedCount} low-priority tasks to ${tomorrowIso}`,
          'Completed'
        );
        showToast(
          movedCount > 0
            ? `Deferred ${movedCount} low-priority tasks to tomorrow.`
            : 'No low-priority tasks due today needed rescheduling.'
        );
      }

      setProactiveActions((prev) =>
        prev.map((item) => (item.id === action.id ? { ...item, executed: true } : item))
      );
    },
    [logActivity, setEmailDrafts, setProactiveActions, setReminders, setTasks, showToast]
  );

  // Periodic reminder check (every 15 seconds while browser tab is open)
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      const dueItem = reminders.find((r) => {
        if (r.completed || r.notified) return false;
        const ts = new Date(r.remindAt).getTime();
        return !Number.isNaN(ts) && ts <= now;
      });

      if (dueItem) {
        setReminders((prev) =>
          prev.map((r) => (r.id === dueItem.id ? { ...r, notified: true } : r))
        );
        setActiveReminderAlert(dueItem);
        logActivity('Reminders', `Triggered alert: ${dueItem.title}`, 'Info');

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'granted'
        ) {
          try {
            new window.Notification('NEXT JARVIS Reminder', {
              body: dueItem.notes ? `${dueItem.title} — ${dueItem.notes}` : dueItem.title,
            });
          } catch {
            // Browser blocked constructor in sandboxed context; in-app banner handles alert
          }
        }

        if (voiceSettings.voiceEnabled && voiceSettings.autoSpeak) {
          speech.speak(`Sir, reminder alert: ${dueItem.title}`);
        }
      }
    };

    const interval = window.setInterval(checkReminders, 15_000);
    return () => window.clearInterval(interval);
  }, [
    reminders,
    setReminders,
    logActivity,
    voiceSettings.voiceEnabled,
    voiceSettings.autoSpeak,
    speech,
  ]);

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      setNotificationPermission(perm);
      logActivity('Reminders', `Browser notification permission: ${perm}`, 'Info');
    } catch {
      setNotificationPermission('denied');
    }
  };

  // Backup Export / Import / Reset
  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'NEXT JARVIS',
      tasks,
      reminders,
      clientEnquiries,
      projects,
      campaigns,
      contentIdeas,
      studentEnquiries,
      classSchedule,
      chemContent,
      admissionTasks,
      researchBriefs,
      emailDrafts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `next-jarvis-backup-${getTodayDateStr()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    logActivity('Settings', 'Exported local JSON workspace backup', 'Completed');
  };

  const handleImportBackup = (jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks as TaskItem[]);
      if (Array.isArray(parsed.reminders)) setReminders(parsed.reminders as ReminderItem[]);
      if (Array.isArray(parsed.clientEnquiries))
        setClientEnquiries(parsed.clientEnquiries as ClientEnquiry[]);
      if (Array.isArray(parsed.projects)) setProjects(parsed.projects as AgencyProject[]);
      if (Array.isArray(parsed.campaigns)) setCampaigns(parsed.campaigns as MarketingCampaign[]);
      if (Array.isArray(parsed.contentIdeas))
        setContentIdeas(parsed.contentIdeas as ContentIdea[]);
      if (Array.isArray(parsed.studentEnquiries))
        setStudentEnquiries(parsed.studentEnquiries as StudentEnquiry[]);
      if (Array.isArray(parsed.classSchedule))
        setClassSchedule(parsed.classSchedule as ClassScheduleItem[]);
      if (Array.isArray(parsed.chemContent))
        setChemContent(parsed.chemContent as ChemistryContentItem[]);
      if (Array.isArray(parsed.admissionTasks))
        setAdmissionTasks(parsed.admissionTasks as AdmissionTaskItem[]);
      if (Array.isArray(parsed.researchBriefs))
        setResearchBriefs(parsed.researchBriefs as ResearchBrief[]);
      if (Array.isArray(parsed.emailDrafts))
        setEmailDrafts(parsed.emailDrafts as EmailDraftRecord[]);
      logActivity('Settings', 'Imported local JSON workspace backup', 'Completed');
      return { ok: true, message: 'Workspace backup restored successfully.' };
    } catch {
      return { ok: false, message: 'Invalid JSON backup file. No records were changed.' };
    }
  };

  const handleClearDemoData = () => {
    setTasks((prev) => prev.filter((item) => !item.isDemo));
    setReminders((prev) => prev.filter((item) => !item.isDemo));
    setClientEnquiries((prev) => prev.filter((item) => !item.isDemo));
    setProjects((prev) => prev.filter((item) => !item.isDemo));
    setCampaigns((prev) => prev.filter((item) => !item.isDemo));
    setContentIdeas((prev) => prev.filter((item) => !item.isDemo));
    setStudentEnquiries((prev) => prev.filter((item) => !item.isDemo));
    setClassSchedule((prev) => prev.filter((item) => !item.isDemo));
    setChemContent((prev) => prev.filter((item) => !item.isDemo));
    setAdmissionTasks((prev) => prev.filter((item) => !item.isDemo));
    logActivity('System', 'Cleared all demonstration records', 'Completed');
    showToast('Demonstration records cleared.');
  };

  const handleResetAllData = () => {
    setTasks(INITIAL_DEMO_TASKS);
    setReminders(INITIAL_DEMO_REMINDERS);
    setChatMessages(INITIAL_CHAT_MESSAGES);
    setClientEnquiries(INITIAL_DEMO_CLIENT_ENQUIRIES);
    setProjects(INITIAL_DEMO_AGENCY_PROJECTS);
    setCampaigns(INITIAL_DEMO_CAMPAIGNS);
    setContentIdeas(INITIAL_DEMO_CONTENT_IDEAS);
    setStudentEnquiries(INITIAL_DEMO_STUDENT_ENQUIRIES);
    setClassSchedule(INITIAL_DEMO_CLASS_SCHEDULE);
    setChemContent(INITIAL_DEMO_CHEM_CONTENT);
    setAdmissionTasks(INITIAL_DEMO_ADMISSION_TASKS);
    setComputerCommands(INITIAL_COMPUTER_COMMANDS);
    setResearchBriefs([]);
    setEmailDrafts([]);
    setGeminiMessages([]);
    setActivityLogs([
      {
        id: `log-reset-${Date.now()}`,
        timestamp: new Date().toISOString(),
        module: 'System',
        action: 'Workspace reset to initial demonstration state',
        outcome: 'Info',
      },
    ]);
    showToast('Workspace reset to initial state.');
  };

  const handleDisconnectSession = () => {
    speech.stopListening();
    speech.stopSpeaking();
    void googleChatLogout().catch(() => {});
    setVoiceSettings((prev) => ({ ...DEFAULT_VOICE_SETTINGS, ...prev, clapWakeEnabled: false }));
    logActivity('Session', 'Disconnected and locked NEXT JARVIS session', 'Info');
    setSessionDisconnected(true);
    setMobileNavOpen(false);
  };

  const reactorState: ReactorState = speech.isListening
    ? 'listening'
    : isThinking
    ? 'thinking'
    : speech.isSpeaking
    ? 'speaking'
    : 'idle';

  const latestReply = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i--) {
      if (chatMessages[i].role === 'assistant') return chatMessages[i];
    }
    return null;
  }, [chatMessages]);

  const hasDemoRecords = useMemo(
    () =>
      [
        ...tasks,
        ...reminders,
        ...clientEnquiries,
        ...projects,
        ...campaigns,
        ...contentIdeas,
        ...studentEnquiries,
        ...classSchedule,
        ...chemContent,
        ...admissionTasks,
      ].some((item) => Boolean(item.isDemo)),
    [
      tasks,
      reminders,
      clientEnquiries,
      projects,
      campaigns,
      contentIdeas,
      studentEnquiries,
      classSchedule,
      chemContent,
      admissionTasks,
    ]
  );

  const todayStr = getTodayDateStr();
  const hubCounts = useMemo(
    () => ({
      todayTasks: tasks.filter((t) => t.dueDate === todayStr && !t.completed).length,
      pendingTasks: tasks.filter((t) => !t.completed).length,
      upcomingReminders: reminders.filter((r) => !r.completed).length,
      futurexEnquiries: clientEnquiries.length,
      rankRiseFollowUps: studentEnquiries.filter((s) => s.status !== 'Admitted').length,
    }),
    [tasks, todayStr, reminders, clientEnquiries.length, studentEnquiries]
  );

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  // Disconnected / Standby Lock Screen
  if (sessionDisconnected) {
    return (
      <div className="min-h-screen jarvis-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-cyan-500/25 bg-[#071022]/95 p-8 text-center space-y-6">
          <div className="flex justify-center">
            <BrandVideoMedallion sizeClass="w-24 h-24" />
          </div>
          <div className="space-y-2">
            <p className="font-mono text-xs tracking-[0.22em] text-cyan-400">
              SESSION DISCONNECTED
            </p>
            <h1 className="font-display text-2xl font-semibold text-slate-100">
              NEXT JARVIS Standby
            </h1>
            <p className="text-sm text-slate-400">
              Voice listening and speech output are paused. Your local workspace data remains saved on this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSessionDisconnected(false);
              logActivity('Session', 'Reconnected NEXT JARVIS session', 'Info');
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-3 text-sm font-medium text-white hover:bg-cyan-500 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            <span>Reconnect NEXT JARVIS</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen jarvis-canvas text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Persistent Left Sidebar (264px desktop, slide-over mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-slate-800/90 bg-[#040A18]/98 backdrop-blur-md flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 px-5 h-16 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveModule('voice');
              setMobileNavOpen(false);
            }}
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            <NxBrandMark size={34} />
            <span className="font-display text-base font-semibold tracking-wider text-slate-50 whitespace-nowrap">
              NEXT JARVIS
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveModule(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors min-h-[42px] whitespace-nowrap ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30'
                    : 'text-slate-400 hover:bg-slate-900/80 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-cyan-300' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Disconnect / Lock */}
        <div className="border-t border-slate-800/80 p-3">
          <button
            type="button"
            onClick={handleDisconnectSession}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-200 transition-colors min-h-[40px] whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Disconnect Session</span>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-6 border-b border-slate-800/80 bg-[#030712]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 text-slate-200 hover:border-cyan-500/40 lg:hidden shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">NEXT JARVIS</span>
              <span className="hidden sm:inline text-slate-600" aria-hidden="true">/</span>
              <span className="font-display font-medium text-slate-100 truncate">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {emotionHistory[0] && (
              <button
                type="button"
                onClick={() => setActiveModule('emotion')}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap"
                title="View Real-Time Emotion & Proactive Hub"
              >
                <HeartPulse className="h-3.5 w-3.5" />
                <span>{emotionHistory[0].emotion}</span>
              </button>
            )}
            <span className="hidden md:inline font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap">
              {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>

            <button
              type="button"
              onClick={() => {
                setActiveModule('voice');
                if (speech.isListening) {
                  speech.stopListening();
                } else if (speech.recognitionSupported) {
                  speech.startListening();
                }
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap min-h-[38px] ${
                speech.isListening
                  ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                  : 'bg-cyan-600 text-white hover:bg-cyan-500'
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{speech.isListening ? 'Listening' : 'Voice Command'}</span>
            </button>
          </div>
        </header>

        {/* Active Reminder Banner when a Reminder Fires */}
        {activeReminderAlert && (
          <div className="border-b border-amber-500/35 bg-amber-950/40 px-4 sm:px-6 lg:px-8 py-3">
            <div className="mx-auto max-w-6xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-amber-100">
                <Bell className="h-4 w-4 text-amber-400 shrink-0" />
                <span>
                  <strong>Reminder Due:</strong> {activeReminderAlert.title}
                  {activeReminderAlert.notes ? ` — ${activeReminderAlert.notes}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const id = activeReminderAlert.id;
                    setReminders((prev) =>
                      prev.map((r) =>
                        r.id === id
                          ? { ...r, remindAt: getRelativeDateTimeStr(15), notified: false }
                          : r
                      )
                    );
                    setActiveReminderAlert(null);
                  }}
                  className="rounded-md border border-amber-400/40 bg-amber-900/40 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-900/70 transition-colors"
                >
                  Snooze 15m
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = activeReminderAlert.id;
                    setReminders((prev) =>
                      prev.map((r) => (r.id === id ? { ...r, completed: true } : r))
                    );
                    setActiveReminderAlert(null);
                  }}
                  className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  Mark Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-cyan-500/40 bg-[#08152C] px-4 py-3 text-xs font-medium text-cyan-100 shadow-2xl max-w-sm">
            {toastMessage}
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="mx-auto max-w-6xl">
            {activeModule === 'voice' && (
              <VoiceHubModule
                reactorState={reactorState}
                recognitionSupported={speech.recognitionSupported}
                synthesisSupported={speech.synthesisSupported}
                interimTranscript={speech.interimTranscript}
                speechError={speech.speechError}
                apiError={apiError}
                latestReply={latestReply}
                voiceSettings={voiceSettings}
                providers={providersStatus}
                voices={speech.voices}
                activeVoice={speech.activeVoice}
                onUpdateVoiceSettings={(patch) =>
                  setVoiceSettings((prev) => ({ ...prev, ...patch }))
                }
                onToggleListen={() => {
                  if (speech.isListening) {
                    speech.stopListening();
                  } else {
                    speech.startListening();
                  }
                }}
                onStopAll={() => {
                  speech.stopListening();
                  speech.stopSpeaking();
                }}
                onSubmitCommand={handleSubmitCommand}
                onSpeakText={(txt) => speech.speak(txt)}
                onNavigate={setActiveModule}
                clapWake={{
                  supported: clapDetector.supported,
                  isArmed: clapDetector.isArmed,
                  audioLevel: clapDetector.audioLevel,
                  thresholdPercent: clapDetector.thresholdPercent,
                  clapError: clapDetector.clapError,
                  justTriggeredLabel: clapTriggeredLabel,
                  comboAwaitingFlick: clapDetector.comboAwaitingFlick,
                  onTestClap: () => handleClapWakeTrigger('combo'),
                }}
                counts={hubCounts}
              />
            )}

            {activeModule === 'chat' && (
              <ChatModule
                chatMode={chatMode}
                onChangeChatMode={setChatMode}
                activeGeminiRole={activeGeminiRole}
                onChangeGeminiRole={setActiveGeminiRole}
                geminiWebSearch={geminiWebSearch}
                onToggleGeminiWebSearch={() => setGeminiWebSearch((v) => !v)}
                messages={chatMessages}
                geminiMessages={geminiMessages}
                isThinking={isThinking}
                isGeminiThinking={isGeminiThinking}
                isListening={speech.isListening}
                recognitionSupported={speech.recognitionSupported}
                synthesisSupported={speech.synthesisSupported}
                apiError={apiError}
                geminiError={geminiError}
                preferredProvider={voiceSettings.preferredAIProvider}
                providers={providersStatus}
                onChangePreferredProvider={(provider: RequestedAIProvider) =>
                  setVoiceSettings((prev) => ({ ...prev, preferredAIProvider: provider }))
                }
                onSendMessage={handleSubmitCommand}
                onSendGeminiMessage={handleSendGeminiMessage}
                onToggleListen={() => {
                  if (speech.isListening) speech.stopListening();
                  else speech.startListening();
                }}
                onSpeakText={(txt) => speech.speak(txt)}
                onClearHistory={() => {
                  setChatMessages(INITIAL_CHAT_MESSAGES);
                  logActivity('Chat', 'Cleared conversation history', 'Info');
                }}
                onClearGeminiRoleHistory={(roleId) => {
                  setGeminiMessages((prev) => prev.filter((m) => m.roleId !== roleId));
                  logActivity('Gemini Chat', `Cleared ${roleId} chat thread`, 'Info');
                }}
                onNavigate={setActiveModule}
              />
            )}

            {activeModule === 'gchat' && (
              <GoogleChatModule
                onCreateTaskFromMessage={(title, description, category) => {
                  const created: TaskItem = {
                    id: `task-${Date.now()}`,
                    title,
                    description,
                    dueDate: getTodayDateStr(),
                    priority: 'Medium',
                    category,
                    completed: false,
                    createdAt: new Date().toISOString(),
                  };
                  setTasks((prev) => [created, ...prev]);
                  logActivity('Google Chat', `Created task from message "${title}"`, 'Completed');
                  showToast('Added Google Chat message to Daily Tasks.');
                }}
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'emotion' && (
              <EmotionProactiveModule
                emotionHistory={emotionHistory}
                emotionSettings={emotionSettings}
                onUpdateEmotionSettings={(patch) =>
                  setEmotionSettings((prev) => ({ ...DEFAULT_EMOTION_SETTINGS, ...prev, ...patch }))
                }
                onAddEmotionReading={handleAddEmotionReading}
                onClearEmotionHistory={() => setEmotionHistory([])}
                proactiveRules={proactiveRules}
                onToggleProactiveRule={(id) =>
                  setProactiveRules((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
                  )
                }
                proactiveActions={proactiveActions}
                onSetProactiveActions={setProactiveActions}
                onExecuteProactiveAction={handleExecuteProactiveAction}
                onDismissProactiveAction={(id) =>
                  setProactiveActions((prev) =>
                    prev.map((a) => (a.id === id ? { ...a, dismissed: true } : a))
                  )
                }
                tasks={tasks}
                reminders={reminders}
                clientEnquiries={clientEnquiries}
                projects={projects}
                studentEnquiries={studentEnquiries}
                onSpeakText={(txt) => speech.speak(txt)}
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'intel' && (
              <BusinessIntelModule
                clientEnquiries={clientEnquiries}
                projects={projects}
                campaigns={campaigns}
                contentIdeas={contentIdeas}
                studentEnquiries={studentEnquiries}
                classSchedule={classSchedule}
                chemContent={chemContent}
                admissionTasks={admissionTasks}
                savedReports={intelReports}
                savedScenarios={intelScenarios}
                onSaveIntelReport={(report) =>
                  setIntelReports((prev) => [report, ...prev].slice(0, 10))
                }
                onSaveScenario={(scenario) =>
                  setIntelScenarios((prev) => [scenario, ...prev].slice(0, 12))
                }
                onCreateTaskFromRoadmap={(title, category, priority) => {
                  const created: TaskItem = {
                    id: `task-${Date.now()}`,
                    title,
                    description: 'Added from Business Intel Genius roadmap',
                    dueDate: getTodayDateStr(),
                    priority,
                    category,
                    completed: false,
                    createdAt: new Date().toISOString(),
                  };
                  setTasks((prev) => [created, ...prev]);
                  logActivity('Business Intel Genius', `Added roadmap task "${title}"`, 'Completed');
                  showToast('Roadmap step added to Daily Tasks.');
                }}
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'aihub' && (
              <MultiAIModule
                providers={providersStatus}
                preferredProvider={voiceSettings.preferredAIProvider}
                onChangePreferredProvider={(provider) => {
                  setVoiceSettings((prev) => ({ ...prev, preferredAIProvider: provider }));
                  showToast(`Default AI engine set to ${provider.toUpperCase()}.`);
                }}
                onRefreshProviders={fetchProvidersStatus}
                onCreateTaskFromOutput={(title, notes, category) => {
                  const created: TaskItem = {
                    id: `task-${Date.now()}`,
                    title,
                    description: notes,
                    dueDate: getTodayDateStr(),
                    priority: 'Medium',
                    category,
                    completed: false,
                    createdAt: new Date().toISOString(),
                  };
                  setTasks((prev) => [created, ...prev]);
                  logActivity('AI Hub', `Saved AI work output as task "${title}"`, 'Completed');
                  showToast('Saved AI output to Daily Tasks.');
                }}
                onSpeakText={(txt) => speech.speak(txt)}
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'tasks' && (
              <TasksModule
                tasks={tasks}
                latestEmotion={emotionHistory[0] ?? null}
                onAddTask={(item) => {
                  const created: TaskItem = {
                    ...item,
                    id: `task-${Date.now()}`,
                    completed: false,
                    createdAt: new Date().toISOString(),
                  };
                  setTasks((prev) => [created, ...prev]);
                  logActivity('Daily Tasks', `Added task "${created.title}"`, 'Completed');
                  showToast('Task added.');
                }}
                onAddTasksBatch={(items) => {
                  const now = Date.now();
                  const createdTasks: TaskItem[] = items.map((item, idx) => ({
                    id: `task-${now}-${idx}`,
                    title: item.title,
                    description: item.description,
                    dueDate: item.dueDate,
                    priority: item.priority,
                    category: item.category,
                    completed: false,
                    createdAt: new Date().toISOString(),
                  }));
                  setTasks((prev) => [...createdTasks, ...prev]);

                  const remItems: ReminderItem[] = items
                    .filter((i) => i.createReminder)
                    .map((item, idx) => ({
                      id: `rem-${now}-${idx}`,
                      title: item.title,
                      notes: `Automated milestone reminder (${item.category})`,
                      remindAt: `${item.dueDate}T10:00`,
                      notified: false,
                      completed: false,
                      createdAt: new Date().toISOString(),
                    }));
                  if (remItems.length > 0) {
                    setReminders((prev) => [...remItems, ...prev]);
                  }

                  logActivity(
                    'Smart Task Automation',
                    `Added ${createdTasks.length} automated tasks${
                      remItems.length ? ` and ${remItems.length} reminders` : ''
                    }`,
                    'Completed'
                  );
                  showToast(
                    `Added ${createdTasks.length} smart tasks${
                      remItems.length ? ` + ${remItems.length} reminders` : ''
                    }.`
                  );
                }}
                onUpdateTask={(id, patch) => {
                  setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
                  logActivity('Daily Tasks', 'Updated task details', 'Completed');
                }}
                onApplySmartPrioritization={(updates) => {
                  const map = new Map(updates.map((u) => [u.id, u]));
                  setTasks((prev) =>
                    prev.map((t) => {
                      const patch = map.get(t.id);
                      return patch
                        ? { ...t, priority: patch.priority, dueDate: patch.dueDate }
                        : t;
                    })
                  );
                  logActivity(
                    'Smart Task Automation',
                    `Applied smart schedule to ${updates.length} tasks`,
                    'Completed'
                  );
                  showToast(`Updated priorities & dates for ${updates.length} tasks.`);
                }}
                onToggleTask={(id) => {
                  setTasks((prev) =>
                    prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
                  );
                }}
                onDeleteTask={(id) => {
                  const target = tasks.find((t) => t.id === id);
                  setTasks((prev) => prev.filter((t) => t.id !== id));
                  if (target) {
                    logActivity('Daily Tasks', `Deleted task "${target.title}"`, 'Completed');
                  }
                }}
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'reminders' && (
              <RemindersModule
                reminders={reminders}
                notificationPermission={notificationPermission}
                onRequestNotificationPermission={handleRequestNotifications}
                onAddReminder={(item) => {
                  const created: ReminderItem = {
                    ...item,
                    id: `rem-${Date.now()}`,
                    notified: false,
                    completed: false,
                    createdAt: new Date().toISOString(),
                  };
                  setReminders((prev) => [created, ...prev]);
                  logActivity('Reminders', `Scheduled reminder "${created.title}"`, 'Completed');
                  showToast('Reminder scheduled.');
                }}
                onUpdateReminder={(id, patch) => {
                  setReminders((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
                  );
                }}
                onDeleteReminder={(id) => {
                  const target = reminders.find((r) => r.id === id);
                  setReminders((prev) => prev.filter((r) => r.id !== id));
                  if (target) {
                    logActivity('Reminders', `Deleted reminder "${target.title}"`, 'Completed');
                  }
                }}
                onSnoozeReminder={(id, minutes) => {
                  setReminders((prev) =>
                    prev.map((r) =>
                      r.id === id
                        ? { ...r, remindAt: getRelativeDateTimeStr(minutes), notified: false }
                        : r
                    )
                  );
                  showToast(`Snoozed reminder by ${minutes} minutes.`);
                }}
              />
            )}

            {activeModule === 'business' && (
              <BusinessOverviewModule
                clientEnquiries={clientEnquiries}
                projects={projects}
                campaigns={campaigns}
                contentIdeas={contentIdeas}
                studentEnquiries={studentEnquiries}
                classSchedule={classSchedule}
                chemContent={chemContent}
                admissionTasks={admissionTasks}
                hasDemoRecords={hasDemoRecords}
                onClearDemoData={handleClearDemoData}
                onNavigate={setActiveModule}
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'futurex' && (
              <NextFutureXModule
                enquiries={clientEnquiries}
                projects={projects}
                campaigns={campaigns}
                contentIdeas={contentIdeas}
                onAddEnquiry={(item) => {
                  setClientEnquiries((prev) => [
                    { ...item, id: `nf-enq-${Date.now()}`, updatedAt: getTodayDateStr() },
                    ...prev,
                  ]);
                  logActivity('Next FutureX', `Logged enquiry: ${item.clientName}`, 'Completed');
                }}
                onUpdateEnquiryStatus={(id, status) =>
                  setClientEnquiries((prev) =>
                    prev.map((e) =>
                      e.id === id ? { ...e, status, updatedAt: getTodayDateStr() } : e
                    )
                  )
                }
                onDeleteEnquiry={(id) =>
                  setClientEnquiries((prev) => prev.filter((e) => e.id !== id))
                }
                onAddProject={(item) => {
                  setProjects((prev) => [{ ...item, id: `nf-proj-${Date.now()}` }, ...prev]);
                  logActivity('Next FutureX', `Added project: ${item.projectName}`, 'Completed');
                }}
                onUpdateProjectProgress={(id, progress) =>
                  setProjects((prev) =>
                    prev.map((p) =>
                      p.id === id
                        ? {
                            ...p,
                            progress,
                            status:
                              progress === 100
                                ? 'Completed'
                                : progress >= 85
                                ? 'Review'
                                : 'Active',
                          }
                        : p
                    )
                  )
                }
                onDeleteProject={(id) =>
                  setProjects((prev) => prev.filter((p) => p.id !== id))
                }
                onAddCampaign={(item) => {
                  setCampaigns((prev) => [{ ...item, id: `nf-camp-${Date.now()}` }, ...prev]);
                  logActivity('Next FutureX', `Planned campaign: ${item.campaignName}`, 'Completed');
                }}
                onUpdateCampaignStatus={(id, status) =>
                  setCampaigns((prev) =>
                    prev.map((c) => (c.id === id ? { ...c, status } : c))
                  )
                }
                onDeleteCampaign={(id) =>
                  setCampaigns((prev) => prev.filter((c) => c.id !== id))
                }
                onAddContentIdea={(item) => {
                  setContentIdeas((prev) => [{ ...item, id: `nf-idea-${Date.now()}` }, ...prev]);
                  logActivity('Next FutureX', `Saved content idea: ${item.title}`, 'Completed');
                }}
                onUpdateContentStatus={(id, status) =>
                  setContentIdeas((prev) =>
                    prev.map((c) => (c.id === id ? { ...c, status } : c))
                  )
                }
                onDeleteContentIdea={(id) =>
                  setContentIdeas((prev) => prev.filter((c) => c.id !== id))
                }
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'rankrise' && (
              <RankRiseModule
                studentEnquiries={studentEnquiries}
                classSchedule={classSchedule}
                chemContent={chemContent}
                admissionTasks={admissionTasks}
                onAddStudentEnquiry={(item) => {
                  setStudentEnquiries((prev) => [
                    { ...item, id: `rr-enq-${Date.now()}` },
                    ...prev,
                  ]);
                  logActivity('Rank Rise', `Logged student enquiry: ${item.studentName}`, 'Completed');
                }}
                onUpdateStudentStatus={(id, status) =>
                  setStudentEnquiries((prev) =>
                    prev.map((s) => (s.id === id ? { ...s, status } : s))
                  )
                }
                onDeleteStudentEnquiry={(id) =>
                  setStudentEnquiries((prev) => prev.filter((s) => s.id !== id))
                }
                onAddClassItem={(item) => {
                  setClassSchedule((prev) => [{ ...item, id: `rr-cls-${Date.now()}` }, ...prev]);
                  logActivity('Rank Rise', `Scheduled batch: ${item.batchName}`, 'Completed');
                }}
                onDeleteClassItem={(id) =>
                  setClassSchedule((prev) => prev.filter((c) => c.id !== id))
                }
                onAddChemContent={(item) => {
                  setChemContent((prev) => [{ ...item, id: `rr-cnt-${Date.now()}` }, ...prev]);
                  logActivity('Rank Rise', `Planned chemistry content: ${item.title}`, 'Completed');
                }}
                onUpdateChemContentStatus={(id, status) =>
                  setChemContent((prev) =>
                    prev.map((c) => (c.id === id ? { ...c, status } : c))
                  )
                }
                onDeleteChemContent={(id) =>
                  setChemContent((prev) => prev.filter((c) => c.id !== id))
                }
                onAddAdmissionTask={(item) => {
                  setAdmissionTasks((prev) => [
                    { ...item, id: `rr-adm-${Date.now()}`, completed: false },
                    ...prev,
                  ]);
                  logActivity('Rank Rise', `Added admission task: ${item.title}`, 'Completed');
                }}
                onToggleAdmissionTask={(id) =>
                  setAdmissionTasks((prev) =>
                    prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
                  )
                }
                onDeleteAdmissionTask={(id) =>
                  setAdmissionTasks((prev) => prev.filter((t) => t.id !== id))
                }
              />
            )}

            {activeModule === 'computer' && (
              <ComputerAssistantModule
                commands={computerCommands}
                onAddCommand={(cmd) =>
                  setComputerCommands((prev) => [
                    { ...cmd, id: `cmd-${Date.now()}`, status: 'Ready' },
                    ...prev,
                  ])
                }
                onUpdateCommandStatus={(id, status, lastAttempt) =>
                  setComputerCommands((prev) =>
                    prev.map((c) =>
                      c.id === id ? { ...c, status, lastAttempt: lastAttempt ?? c.lastAttempt } : c
                    )
                  )
                }
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'research' && (
              <ResearchModule
                briefs={researchBriefs}
                onSaveBrief={(brief) => setResearchBriefs((prev) => [brief, ...prev])}
                onUpdateBrief={(id, patch) =>
                  setResearchBriefs((prev) =>
                    prev.map((b) => (b.id === id ? { ...b, ...patch } : b))
                  )
                }
                onDeleteBrief={(id) =>
                  setResearchBriefs((prev) => prev.filter((b) => b.id !== id))
                }
                onCreateTaskFromStep={(title, category) => {
                  const created: TaskItem = {
                    id: `task-${Date.now()}`,
                    title,
                    description: 'Added from Research Assistant brief',
                    dueDate: getTodayDateStr(),
                    priority: 'Medium',
                    category,
                    completed: false,
                    createdAt: new Date().toISOString(),
                  };
                  setTasks((prev) => [created, ...prev]);
                  logActivity('Research Assistant', `Converted step into task: ${title}`, 'Completed');
                  showToast('Added research step to Daily Tasks.');
                }}
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'email' && (
              <EmailModule
                drafts={emailDrafts}
                onSaveDraft={(draft) => setEmailDrafts((prev) => [draft, ...prev])}
                onUpdateDraft={(id, patch) =>
                  setEmailDrafts((prev) =>
                    prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
                  )
                }
                onDeleteDraft={(id) =>
                  setEmailDrafts((prev) => prev.filter((d) => d.id !== id))
                }
                onLogActivity={logActivity}
              />
            )}

            {activeModule === 'settings' && (
              <SettingsHistoryModule
                voiceSettings={voiceSettings}
                voices={speech.voices}
                activeVoice={speech.activeVoice}
                synthesisSupported={speech.synthesisSupported}
                activityLogs={activityLogs}
                onUpdateVoiceSettings={(patch) =>
                  setVoiceSettings((prev) => ({ ...prev, ...patch }))
                }
                onTestVoice={() =>
                  speech.speak(
                    'Good evening, Sir. NEXT JARVIS is online and ready to assist you.'
                  )
                }
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onResetAllData={handleResetAllData}
                onClearActivityLog={() => setActivityLogs([])}
                onDisconnectSession={handleDisconnectSession}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
