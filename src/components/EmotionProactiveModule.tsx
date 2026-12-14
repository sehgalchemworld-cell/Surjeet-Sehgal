import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Activity,
  Bell,
  Camera,
  CameraOff,
  CheckCircle2,
  HeartPulse,
  Loader2,
  Mail,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  AgencyProject,
  ClientEnquiry,
  EmotionReading,
  EmotionSettings,
  ProactiveActionItem,
  ProactiveRule,
  ReminderItem,
  StudentEnquiry,
  TaskItem,
} from '../types';
import { getTodayDateStr } from '../data/demoData';

interface EmotionProactiveModuleProps {
  emotionHistory: EmotionReading[];
  emotionSettings: EmotionSettings;
  onUpdateEmotionSettings: (patch: Partial<EmotionSettings>) => void;
  onAddEmotionReading: (reading: EmotionReading) => void;
  onClearEmotionHistory: () => void;
  proactiveRules: ProactiveRule[];
  onToggleProactiveRule: (id: string) => void;
  proactiveActions: ProactiveActionItem[];
  onSetProactiveActions: (actions: ProactiveActionItem[]) => void;
  onExecuteProactiveAction: (action: ProactiveActionItem) => void;
  onDismissProactiveAction: (id: string) => void;
  tasks: TaskItem[];
  reminders: ReminderItem[];
  clientEnquiries: ClientEnquiry[];
  projects: AgencyProject[];
  studentEnquiries: StudentEnquiry[];
  onSpeakText: (text: string) => void;
  onLogActivity: (
    module: string,
    action: string,
    outcome: 'Completed' | 'Pending Approval' | 'Failed' | 'Info'
  ) => void;
}

export const EmotionProactiveModule: React.FC<EmotionProactiveModuleProps> = ({
  emotionHistory,
  emotionSettings,
  onUpdateEmotionSettings,
  onAddEmotionReading,
  onClearEmotionHistory,
  proactiveRules,
  onToggleProactiveRule,
  proactiveActions,
  onSetProactiveActions,
  onExecuteProactiveAction,
  onDismissProactiveAction,
  tasks,
  reminders,
  clientEnquiries,
  projects,
  studentEnquiries,
  onSpeakText,
  onLogActivity,
}) => {
  const latestEmotion = emotionHistory[0] ?? null;

  // Text mood check
  const [moodText, setMoodText] = useState('');
  const [analyzingEmotion, setAnalyzingEmotion] = useState(false);
  const [emotionError, setEmotionError] = useState<string | null>(null);

  // Opt-in Live Vocal Acoustic Monitor
  const [acousticActive, setAcousticActive] = useState(false);
  const [liveEnergy, setLiveEnergy] = useState(0);
  const [peakBurstCount, setPeakBurstCount] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const energySamplesRef = useRef<number[]>([]);

  // Opt-in Facial Mood Snapshot Camera
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  // Proactive AI Scan
  const [scanningProactive, setScanningProactive] = useState(false);
  const [proactiveHeadline, setProactiveHeadline] = useState<string | null>(null);
  const [proactiveSummary, setProactiveSummary] = useState<string | null>(null);
  const [proactiveError, setProactiveError] = useState<string | null>(null);

  const stopAcousticMonitor = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setAcousticActive(false);
    setLiveEnergy(0);
  };

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopAcousticMonitor();
      stopCamera();
    };
  }, []);

  const startAcousticMonitor = async () => {
    setEmotionError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setEmotionError('Microphone access is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      audioStreamRef.current = stream;
      audioCtxRef.current = ctx;
      energySamplesRef.current = [];
      setPeakBurstCount(0);
      setAcousticActive(true);

      const data = new Uint8Array(analyser.fftSize);
      let lastPeakTs = 0;

      const loop = () => {
        if (!audioStreamRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const norm = (data[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const pct = Math.min(100, Math.round(rms * 340));
        setLiveEnergy(pct);
        energySamplesRef.current = [...energySamplesRef.current.slice(-120), pct];

        const now = performance.now();
        if (pct > 38 && now - lastPeakTs > 280) {
          lastPeakTs = now;
          setPeakBurstCount((c) => c + 1);
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setEmotionError('Microphone permission was denied for vocal tone monitoring.');
    }
  };

  const runEmotionApi = async (payload: {
    source: EmotionReading['source'];
    text?: string;
    acousticMetrics?: Record<string, unknown>;
    imageBase64?: string;
  }) => {
    setAnalyzingEmotion(true);
    setEmotionError(null);
    try {
      const res = await fetch('/api/jarvis/emotion-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as Partial<EmotionReading> & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Emotion analysis failed.');

      const reading: EmotionReading = {
        id: `emo-${Date.now()}`,
        timestamp: new Date().toISOString(),
        source: payload.source,
        emotion: (data.emotion as EmotionReading['emotion']) || 'Focused',
        confidence: data.confidence ?? 80,
        stressScore: data.stressScore ?? 25,
        energyLevel: data.energyLevel || 'Balanced',
        cues: Array.isArray(data.cues) ? data.cues : [],
        adaptiveTone: data.adaptiveTone || 'Crisp & Supportive',
        suggestedSpeechRate: data.suggestedSpeechRate ?? 1.02,
        suggestedSpeechPitch: data.suggestedSpeechPitch ?? 1.04,
        coachingNudge: data.coachingNudge || 'Steady pace, Sir.',
      };

      onAddEmotionReading(reading);
      onLogActivity(
        'Real-Time Emotion',
        `Detected ${reading.emotion} (${reading.confidence}%) via ${payload.source}`,
        'Completed'
      );
      if (emotionSettings.adaptiveVoiceEnabled) {
        onSpeakText(reading.coachingNudge);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze emotion.';
      setEmotionError(msg);
      onLogActivity('Real-Time Emotion', msg, 'Failed');
    } finally {
      setAnalyzingEmotion(false);
    }
  };

  const handleAnalyzeAcoustic = async () => {
    const samples = energySamplesRef.current;
    const avg =
      samples.length > 0 ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : liveEnergy;
    const max = samples.length > 0 ? Math.max(...samples) : liveEnergy;
    await runEmotionApi({
      source: 'acoustic',
      text: moodText.trim() || undefined,
      acousticMetrics: {
        averageEnergyPercent: avg,
        peakEnergyPercent: max,
        vocalBurstCount: peakBurstCount,
        sampleCount: samples.length,
      },
    });
  };

  const startCamera = async () => {
    setEmotionError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setEmotionError('Camera access is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 480, height: 360 },
      });
      cameraStreamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setEmotionError('Camera permission was denied. Text and vocal mood analysis remain active.');
    }
  };

  const handleCaptureFacialMood = async () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    stopCamera();
    await runEmotionApi({
      source: 'camera',
      imageBase64: dataUrl,
    });
  };

  const handleTextMoodCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moodText.trim() || analyzingEmotion) return;
    const text = moodText.trim();
    setMoodText('');
    await runEmotionApi({ source: 'text', text });
  };

  // Deterministic live watchdog signals from real workspace records
  const todayStr = getTodayDateStr();
  const liveSignals = useMemo(() => {
    const signals: Array<{
      id: string;
      ruleId: string;
      severity: 'High' | 'Medium' | 'Info';
      title: string;
      detail: string;
      quickAction: ProactiveActionItem;
    }> = [];

    const ruleEnabled = (id: string) =>
      proactiveRules.find((r) => r.id === id)?.enabled ?? true;

    const overdueTasks = tasks.filter((t) => !t.completed && t.dueDate < todayStr);
    if (ruleEnabled('rule-overdue-tasks') && overdueTasks.length > 0) {
      signals.push({
        id: 'sig-overdue',
        ruleId: 'rule-overdue-tasks',
        severity: 'High',
        title: `${overdueTasks.length} overdue ${overdueTasks.length === 1 ? 'task' : 'tasks'} need attention`,
        detail: overdueTasks
          .slice(0, 2)
          .map((t) => t.title)
          .join(', '),
        quickAction: {
          id: `auto-overdue-${todayStr}`,
          title: `Schedule 30m overdue catch-up block`,
          reason: `Clear ${overdueTasks.length} overdue tasks before evening work stacks up.`,
          business: 'Personal',
          priority: 'High',
          actionType: 'create_reminder',
          payloadReminderTitle: `Clear overdue task: ${overdueTasks[0].title}`,
          payloadReminderAt: `${todayStr}T18:30`,
        },
      });
    }

    const followUpsDue = studentEnquiries.filter((s) => s.status === 'Follow-Up Due');
    if (ruleEnabled('rule-rankrise-followups') && followUpsDue.length > 0) {
      const target = followUpsDue[0];
      signals.push({
        id: 'sig-rr-followup',
        ruleId: 'rule-rankrise-followups',
        severity: 'High',
        title: `${followUpsDue.length} Rank Rise student ${
          followUpsDue.length === 1 ? 'follow-up' : 'follow-ups'
        } due`,
        detail: `${target.studentName} (${target.targetExam}) · ${target.notes}`,
        quickAction: {
          id: `auto-rr-${target.id}`,
          title: `Draft parent follow-up for ${target.studentName}`,
          reason: `Keep Rank Rise admission pipeline warm for ${target.targetExam}.`,
          business: 'Rank Rise',
          priority: 'High',
          actionType: 'draft_email',
          payloadEmailTo: target.contact,
          payloadEmailSubject: `Rank Rise Chemistry Gurukul — ${target.targetExam} Batch Demo Follow-Up`,
          payloadEmailBody: `Hello,\n\nFollowing up regarding ${target.studentName}'s enquiry for our ${target.targetExam} Chemistry batch at Rank Rise Chemistry Gurukul. Would you like us to reserve a seat for the upcoming demo session?\n\nBest regards,\nRank Rise Chemistry Gurukul`,
        },
      });
    }

    const newClients = clientEnquiries.filter((c) => c.status === 'New');
    if (ruleEnabled('rule-futurex-leads') && newClients.length > 0) {
      const lead = newClients[0];
      signals.push({
        id: 'sig-fx-lead',
        ruleId: 'rule-futurex-leads',
        severity: 'Medium',
        title: `${newClients.length} new Next FutureX client ${
          newClients.length === 1 ? 'enquiry' : 'enquiries'
        } awaiting outreach`,
        detail: `${lead.clientName} (${lead.businessType}) · ${lead.serviceNeeded}`,
        quickAction: {
          id: `auto-fx-${lead.id}`,
          title: `Draft intro proposal for ${lead.clientName}`,
          reason: `Fast response converts digital marketing leads at higher close rates.`,
          business: 'Next FutureX',
          priority: 'High',
          actionType: 'draft_email',
          payloadEmailTo: lead.contact,
          payloadEmailSubject: `Next FutureX — Growth Plan for ${lead.clientName}`,
          payloadEmailBody: `Hi ${lead.clientName} Team,\n\nThank you for reaching out to Next FutureX regarding ${lead.serviceNeeded}. I would love to share a quick 10-minute strategy audit tailored for ${lead.businessType}. What time works best tomorrow?\n\nBest regards,\nNext FutureX`,
        },
      });
    }

    const stressed =
      latestEmotion &&
      (latestEmotion.emotion === 'Stressed' ||
        latestEmotion.emotion === 'Fatigued' ||
        latestEmotion.emotion === 'Frustrated' ||
        latestEmotion.stressScore >= 65);
    if (ruleEnabled('rule-wellbeing-guard') && stressed) {
      signals.push({
        id: 'sig-wellbeing',
        ruleId: 'rule-wellbeing-guard',
        severity: 'Medium',
        title: `Elevated load detected (${latestEmotion.emotion} · ${latestEmotion.stressScore}% stress)`,
        detail: latestEmotion.coachingNudge,
        quickAction: {
          id: `auto-wellbeing-${Date.now()}`,
          title: 'Defer low-priority tasks to tomorrow',
          reason: 'Protects your focus for critical work while reducing cognitive overload.',
          business: 'Wellbeing',
          priority: 'Medium',
          actionType: 'reschedule_low_priority',
        },
      });
    }

    return signals;
  }, [proactiveRules, tasks, todayStr, studentEnquiries, clientEnquiries, latestEmotion]);

  const handleRunProactiveScan = async () => {
    if (scanningProactive) return;
    setScanningProactive(true);
    setProactiveError(null);
    try {
      const workspaceSnapshot = {
        todayDate: todayStr,
        latestEmotion: latestEmotion
          ? {
              emotion: latestEmotion.emotion,
              stressScore: latestEmotion.stressScore,
              energyLevel: latestEmotion.energyLevel,
            }
          : null,
        pendingTasks: tasks
          .filter((t) => !t.completed)
          .slice(0, 12)
          .map((t) => ({
            title: t.title,
            dueDate: t.dueDate,
            priority: t.priority,
            category: t.category,
          })),
        upcomingReminders: reminders
          .filter((r) => !r.completed)
          .slice(0, 6)
          .map((r) => ({ title: r.title, remindAt: r.remindAt })),
        nextFutureX: {
          enquiries: clientEnquiries.slice(0, 8),
          projects: projects.slice(0, 8),
        },
        rankRise: {
          studentEnquiries: studentEnquiries.slice(0, 8),
        },
      };

      const res = await fetch('/api/jarvis/proactive-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceSnapshot }),
      });
      const data = (await res.json()) as {
        headline?: string;
        urgencySummary?: string;
        actions?: Array<Omit<ProactiveActionItem, 'id'>>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Proactive scan failed.');

      const formattedActions: ProactiveActionItem[] = (Array.isArray(data.actions)
        ? data.actions
        : []
      ).map((item, idx) => ({
        ...item,
        id: `proact-${Date.now()}-${idx}`,
        executed: false,
        dismissed: false,
      }));

      setProactiveHeadline(data.headline || 'Proactive Automation Recommendations');
      setProactiveSummary(data.urgencySummary || '');
      onSetProactiveActions(formattedActions);
      onLogActivity(
        'Proactive Automation',
        `Generated ${formattedActions.length} proactive automation actions`,
        'Completed'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to run proactive scan.';
      setProactiveError(msg);
      onLogActivity('Proactive Automation', msg, 'Failed');
    } finally {
      setScanningProactive(false);
    }
  };

  const emotionAccent = (emotion?: EmotionReading['emotion']) => {
    switch (emotion) {
      case 'Stressed':
      case 'Frustrated':
        return 'text-rose-300';
      case 'Fatigued':
        return 'text-amber-300';
      case 'Urgent':
        return 'text-orange-300';
      case 'Energized':
        return 'text-emerald-300';
      default:
        return 'text-cyan-300';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">
            Real-Time Emotion &amp; Proactive Automation
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Detect vocal, text, or opt-in facial mood cues to adapt JARVIS tone, and execute proactive workflow triggers in one click.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunProactiveScan}
          disabled={scanningProactive}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
        >
          {scanningProactive ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Zap className="h-4 w-4" />
          )}
          <span>{scanningProactive ? 'Scanning Workspace...' : 'Run AI Proactive Scan'}</span>
        </button>
      </div>

      {/* Section 1: Real-Time Emotion Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Mood Readout */}
        <section className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <HeartPulse className="h-4 w-4 text-cyan-400" />
              <h3 className="font-display text-base font-semibold text-slate-100">
                Live Emotion State
              </h3>
            </div>
            {latestEmotion && (
              <span className="font-mono text-xs tabular-nums text-slate-400">
                {new Date(latestEmotion.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          {latestEmotion ? (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className={`font-display text-3xl font-semibold ${emotionAccent(latestEmotion.emotion)}`}>
                    {latestEmotion.emotion}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Adaptive Tone: <span className="text-slate-200">{latestEmotion.adaptiveTone}</span>
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-lg font-semibold text-slate-100">{latestEmotion.confidence}%</p>
                  <p className="text-[11px] text-slate-400">Confidence</p>
                </div>
              </div>

              {/* Stress Load Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Cognitive / Stress Load</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {latestEmotion.stressScore}% · Energy: {latestEmotion.energyLevel}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      latestEmotion.stressScore >= 65
                        ? 'bg-rose-400'
                        : latestEmotion.stressScore >= 40
                        ? 'bg-amber-400'
                        : 'bg-cyan-400'
                    }`}
                    style={{ width: `${latestEmotion.stressScore}%` }}
                  />
                </div>
              </div>

              <p className="rounded-lg border border-slate-800 bg-[#040915] px-3.5 py-2.5 text-xs leading-relaxed text-cyan-100">
                {latestEmotion.coachingNudge}
              </p>

              {latestEmotion.cues.length > 0 && (
                <p className="text-xs text-slate-400">
                  Detected cues: <span className="text-slate-300">{latestEmotion.cues.join(' · ')}</span>
                </p>
              )}

              <div className="flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400 font-mono tabular-nums">
                <span>Voice Rate {latestEmotion.suggestedSpeechRate.toFixed(2)}x</span>
                <span>Pitch {latestEmotion.suggestedSpeechPitch.toFixed(2)}</span>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-800 bg-[#040915] p-5 text-center space-y-2">
              <p className="text-sm font-medium text-slate-200">Awaiting first mood signal</p>
              <p className="text-xs text-slate-400">
                Send a voice/chat command, analyze vocal energy, or run an opt-in facial check.
              </p>
            </div>
          )}

          {/* Emotion Settings Toggles */}
          <div className="space-y-2.5 border-t border-slate-800/80 pt-4">
            <label className="flex items-center justify-between gap-3 text-xs text-slate-300 cursor-pointer">
              <span>Auto-analyze every voice &amp; chat message</span>
              <input
                type="checkbox"
                checked={emotionSettings.autoAnalyzeMessages}
                onChange={(e) =>
                  onUpdateEmotionSettings({ autoAnalyzeMessages: e.target.checked })
                }
                className="h-4 w-4 accent-cyan-500"
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-xs text-slate-300 cursor-pointer">
              <span>Adapt JARVIS voice pace &amp; tone automatically</span>
              <input
                type="checkbox"
                checked={emotionSettings.adaptiveVoiceEnabled}
                onChange={(e) =>
                  onUpdateEmotionSettings({ adaptiveVoiceEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-cyan-500"
              />
            </label>
          </div>
        </section>

        {/* Multimodal Emotion Sensors */}
        <section className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              <h3 className="font-display text-base font-semibold text-slate-100">
                Real-Time Emotion Sensors (Opt-In Only)
              </h3>
            </div>
            {emotionHistory.length > 0 && (
              <button
                type="button"
                onClick={onClearEmotionHistory}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-300 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Log</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Live Vocal Energy Monitor */}
            <div className="rounded-lg border border-slate-800 bg-[#040915] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200">Vocal Energy &amp; Cadence</span>
                <span className="font-mono text-[11px] tabular-nums text-cyan-300">
                  {acousticActive ? `${liveEnergy}% · ${peakBurstCount} bursts` : 'Standby'}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full rounded-full bg-cyan-400 transition-all duration-75"
                  style={{ width: `${liveEnergy}%` }}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (acousticActive ? stopAcousticMonitor() : void startAcousticMonitor())}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    acousticActive
                      ? 'border-rose-500/40 bg-rose-950/40 text-rose-200 hover:bg-rose-950/60'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/40'
                  }`}
                >
                  {acousticActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  <span>{acousticActive ? 'Stop Mic' : 'Start Mic Monitor'}</span>
                </button>
                <button
                  type="button"
                  disabled={!acousticActive || analyzingEmotion}
                  onClick={() => void handleAnalyzeAcoustic()}
                  className="rounded-lg bg-cyan-600 px-3 py-2 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  Analyze Tone
                </button>
              </div>
            </div>

            {/* Opt-In Camera Snapshot Mood Check */}
            <div className="rounded-lg border border-slate-800 bg-[#040915] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200">Facial Mood Snapshot</span>
                <span className="text-[11px] text-slate-400">
                  {cameraActive ? 'Preview Live' : 'Camera Off'}
                </span>
              </div>

              {cameraActive ? (
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="h-28 w-full rounded-md border border-slate-800 bg-black object-cover"
                />
              ) : (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Captures one frame on demand to detect fatigue or tension, then releases the camera immediately.
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (cameraActive ? stopCamera() : void startCamera())}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    cameraActive
                      ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/40'
                  }`}
                >
                  {cameraActive ? (
                    <CameraOff className="h-3.5 w-3.5" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  <span>{cameraActive ? 'Stop Camera' : 'Open Camera'}</span>
                </button>
                {cameraActive && (
                  <button
                    type="button"
                    disabled={analyzingEmotion}
                    onClick={() => void handleCaptureFacialMood()}
                    className="rounded-lg bg-cyan-600 px-3 py-2 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    Capture Check
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Direct Text / Voice Check-in */}
          <form onSubmit={handleTextMoodCheck} className="flex items-center gap-2">
            <input
              type="text"
              value={moodText}
              onChange={(e) => setMoodText(e.target.value)}
              placeholder="Share how you feel right now (English, Hindi, or Hinglish) for an instant adaptive check-in..."
              className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!moodText.trim() || analyzingEmotion}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              {analyzingEmotion ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Analyze</span>
            </button>
          </form>

          {emotionError && (
            <p className="rounded-lg border border-rose-500/35 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
              {emotionError}
            </p>
          )}

          {/* Session Mood Timeline */}
          {emotionHistory.length > 0 && (
            <div className="space-y-2 border-t border-slate-800/80 pt-3">
              <p className="text-xs font-medium text-slate-400">Recent Mood Timeline</p>
              <div className="divide-y divide-slate-800/70 max-h-40 overflow-y-auto">
                {emotionHistory.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className={`font-medium ${emotionAccent(entry.emotion)}`}>
                        {entry.emotion}
                      </span>
                      <span className="text-slate-500"> · {entry.source} · </span>
                      <span className="text-slate-300 truncate">{entry.coachingNudge}</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-500 shrink-0">
                      {entry.stressScore}% load
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Section 2: Proactive Automation Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Watchdog & AI Proactive Queue */}
        <section className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Proactive Automation Queue
              </h3>
              <p className="text-xs text-slate-400">
                Live workspace triggers &amp; AI-prepared actions — every execution requires your one-click approval.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunProactiveScan}
              disabled={scanningProactive}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-cyan-200 hover:border-cyan-500/40 disabled:opacity-45 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${scanningProactive ? 'animate-spin' : ''}`} />
              <span>Refresh AI Scan</span>
            </button>
          </div>

          {proactiveError && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3 text-xs text-rose-200">
              {proactiveError}
            </div>
          )}

          {/* Real-Time Deterministic Signals */}
          {liveSignals.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-cyan-300">
                Active Real-Time Watchdog Triggers ({liveSignals.length})
              </p>
              <div className="space-y-2.5">
                {liveSignals.map((sig) => (
                  <div
                    key={sig.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#040915] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100">{sig.title}</p>
                      <p className="mt-0.5 text-xs text-slate-400">{sig.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onExecuteProactiveAction(sig.quickAction)}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{sig.quickAction.title}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI-Generated Proactive Actions */}
          <div className="space-y-3 border-t border-slate-800/80 pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-300">
                {proactiveHeadline || 'AI Autopilot Recommendations'}
              </p>
              {proactiveSummary && (
                <span className="text-xs text-slate-400 truncate max-w-md">{proactiveSummary}</span>
              )}
            </div>

            {proactiveActions.filter((a) => !a.dismissed).length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-[#040915] p-6 text-center">
                <p className="text-sm text-slate-300">No queued AI proactive actions right now.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Click &ldquo;Run AI Proactive Scan&rdquo; above to let NEXT JARVIS inspect your tasks, Next FutureX leads, Rank Rise follow-ups, and mood.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {proactiveActions
                  .filter((a) => !a.dismissed)
                  .map((action) => (
                    <div
                      key={action.id}
                      className="rounded-lg border border-slate-800 bg-[#040915] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs text-cyan-400">
                          {action.business} · {action.priority} Priority ·{' '}
                          <span className="text-slate-400">
                            {action.actionType === 'draft_email'
                              ? 'Email Draft (Review Required)'
                              : action.actionType === 'create_reminder'
                              ? 'Reminder'
                              : action.actionType === 'reschedule_low_priority'
                              ? 'Workload Rebalance'
                              : 'Task'}
                          </span>
                        </p>
                        <p className="text-sm font-medium text-slate-100">{action.title}</p>
                        <p className="text-xs text-slate-400">{action.reason}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {action.executed ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Executed</span>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onExecuteProactiveAction(action)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
                            >
                              {action.actionType === 'draft_email' ? (
                                <Mail className="h-3.5 w-3.5" />
                              ) : action.actionType === 'create_reminder' ? (
                                <Bell className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                              <span>Approve &amp; Run</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDismissProactiveAction(action.id)}
                              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>

        {/* Configurable Automation Guardrails */}
        <section className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Automation Guardrails
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Choose which live workspace signals NEXT JARVIS monitors automatically. External messages always require confirmation.
          </p>

          <div className="space-y-3">
            {proactiveRules.map((rule) => (
              <label
                key={rule.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#040915] p-3.5 cursor-pointer hover:border-slate-700 transition-colors"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-slate-100">{rule.name}</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{rule.description}</p>
                  <p className="text-[11px] text-cyan-400/90 pt-0.5">{rule.category}</p>
                </div>
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={() => onToggleProactiveRule(rule.id)}
                  className="mt-1 h-4 w-4 shrink-0 accent-cyan-500"
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
