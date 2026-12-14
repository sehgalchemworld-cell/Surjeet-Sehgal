import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckSquare,
  ExternalLink,
  Hash,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  SmilePlus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  addGoogleChatReaction,
  createGoogleChatSpace,
  deleteGoogleChatMessage,
  GOOGLE_CHAT_CONSOLE_URL,
  GOOGLE_CHAT_PROJECT_ID,
  GoogleChatApiError,
  GoogleChatMember,
  GoogleChatMessage,
  GoogleChatSpace,
  googleChatLogout,
  googleChatSignIn,
  initGoogleChatAuth,
  listGoogleChatMembers,
  listGoogleChatMessages,
  listGoogleChatSpaces,
  sendGoogleChatMessage,
} from '../services/googleChatAuth';
import { TaskCategory } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface GoogleChatModuleProps {
  onCreateTaskFromMessage: (title: string, description: string, category: TaskCategory) => void;
  onLogActivity: (
    module: string,
    action: string,
    outcome: 'Completed' | 'Pending Approval' | 'Failed' | 'Info'
  ) => void;
}

const QUICK_REACTIONS = ['👍', '✅', '🙏', '🔥'];

export const GoogleChatModule: React.FC<GoogleChatModuleProps> = ({
  onCreateTaskFromMessage,
  onLogActivity,
}) => {
  // Auth state gated cleanly per Workspace Integration guidelines
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Live Google Chat data (never mocked or pre-populated)
  const [spaces, setSpaces] = useState<GoogleChatSpace[]>([]);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [selectedSpace, setSelectedSpace] = useState<GoogleChatSpace | null>(null);

  const [messages, setMessages] = useState<GoogleChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [members, setMembers] = useState<GoogleChatMember[]>([]);
  const [showMembers, setShowMembers] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // Errors (distinguishing 404 Chat App Not Configured vs 401 vs general errors)
  const [apiError, setApiError] = useState<string | null>(null);
  const [isAppNotConfiguredError, setIsAppNotConfiguredError] = useState(false);

  // Composer & AI drafting
  const [draftText, setDraftText] = useState('');
  const [isDraftingWithJarvis, setIsDraftingWithJarvis] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // New Space modal form
  const [showCreateSpace, setShowCreateSpace] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState('');
  const [newSpaceDesc, setNewSpaceDesc] = useState('');

  // Mandatory confirmation dialogs for every mutating Workspace API call
  const [pendingSendConfirm, setPendingSendConfirm] = useState(false);
  const [pendingCreateSpaceConfirm, setPendingCreateSpaceConfirm] = useState(false);
  const [pendingDeleteMsg, setPendingDeleteMsg] = useState<GoogleChatMessage | null>(null);
  const [pendingReaction, setPendingReaction] = useState<{
    message: GoogleChatMessage;
    emoji: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof GoogleChatApiError) {
      setApiError(err.message);
      setIsAppNotConfiguredError(err.isAppNotConfigured);
      if (err.isUnauthorized) {
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice('Your Google Workspace session expired. Please sign in again.');
      }
    } else {
      const msg = err instanceof Error ? err.message : 'Unable to reach Google Chat API.';
      setApiError(msg);
      setIsAppNotConfiguredError(false);
    }
  }, []);

  const fetchSpaces = useCallback(
    async (token: string) => {
      setLoadingSpaces(true);
      setApiError(null);
      setIsAppNotConfiguredError(false);
      try {
        const list = await listGoogleChatSpaces(token);
        setSpaces(list);
        setSelectedSpace((prev) => {
          if (prev && list.some((s) => s.name === prev.name)) return prev;
          return list[0] ?? null;
        });
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingSpaces(false);
      }
    },
    [handleApiError]
  );

  const fetchMessagesForSpace = useCallback(
    async (space: GoogleChatSpace, token: string) => {
      setLoadingMessages(true);
      setApiError(null);
      try {
        const list = await listGoogleChatMessages(space.name, token);
        setMessages(list);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingMessages(false);
      }
    },
    [handleApiError]
  );

  const fetchMembersForSpace = useCallback(
    async (space: GoogleChatSpace, token: string) => {
      setLoadingMembers(true);
      try {
        const list = await listGoogleChatMembers(space.name, token);
        setMembers(list);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingMembers(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    const unsubscribe = initGoogleChatAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void fetchSpaces(token);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setSpaces([]);
        setSelectedSpace(null);
        setMessages([]);
        setMembers([]);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [fetchSpaces]);

  useEffect(() => {
    if (selectedSpace && accessToken) {
      void fetchMessagesForSpace(selectedSpace, accessToken);
      if (showMembers) {
        void fetchMembersForSpace(selectedSpace, accessToken);
      }
    }
  }, [selectedSpace, accessToken, showMembers, fetchMessagesForSpace, fetchMembersForSpace]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedSpace?.name]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setApiError(null);
    setIsAppNotConfiguredError(false);
    try {
      const result = await googleChatSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      onLogActivity('Google Chat', `Connected as ${result.user.email || 'Google user'}`, 'Completed');
      await fetchSpaces(result.accessToken);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.';
      setAuthNotice(msg);
      onLogActivity('Google Chat', 'Google sign-in did not complete', 'Failed');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await googleChatLogout();
    setUser(null);
    setAccessToken(null);
    setSpaces([]);
    setSelectedSpace(null);
    setMessages([]);
    setMembers([]);
    setNeedsAuth(true);
    onLogActivity('Google Chat', 'Signed out of Google Workspace', 'Info');
  };

  const getSpaceTitle = (space: GoogleChatSpace): string => {
    if (space.displayName?.trim()) return space.displayName;
    if (space.spaceType === 'DIRECT_MESSAGE') return 'Direct Message';
    if (space.spaceType === 'GROUP_CHAT') return 'Group Conversation';
    return space.name.replace(/^spaces\//, 'Space ');
  };

  const handleDraftWithJarvis = async () => {
    if (!selectedSpace || isDraftingWithJarvis) return;
    setIsDraftingWithJarvis(true);
    try {
      const recentContext = messages
        .slice(-6)
        .map((m) => `${m.sender?.displayName || 'Team Member'}: ${m.text || ''}`)
        .join('\n');

      const res = await fetch('/api/jarvis/gemini-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleId: 'fast',
          useWebSearch: false,
          history: [],
          message: `Draft a concise, professional Google Chat reply for space "${getSpaceTitle(
            selectedSpace
          )}".${
            draftText.trim() ? ` My rough note: "${draftText.trim()}".` : ''
          }${recentContext ? `\n\nRecent messages:\n${recentContext}` : ''}\nReturn ONLY the ready-to-send message text with no quotes or preamble.`,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not draft reply.');
      if (data.reply) {
        setDraftText(data.reply.trim());
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to draft reply.');
    } finally {
      setIsDraftingWithJarvis(false);
    }
  };

  // Confirmed mutations
  const executeSendMessage = async () => {
    if (!selectedSpace || !accessToken || !draftText.trim()) return;
    setPendingSendConfirm(false);
    setIsSending(true);
    setApiError(null);
    try {
      const created = await sendGoogleChatMessage(selectedSpace.name, draftText.trim(), accessToken);
      setMessages((prev) => [...prev, created]);
      setDraftText('');
      onLogActivity(
        'Google Chat',
        `Sent message to "${getSpaceTitle(selectedSpace)}"`,
        'Completed'
      );
    } catch (err) {
      handleApiError(err);
      onLogActivity('Google Chat', 'Failed to send message', 'Failed');
    } finally {
      setIsSending(false);
    }
  };

  const executeDeleteMessage = async () => {
    if (!pendingDeleteMsg || !accessToken) return;
    const target = pendingDeleteMsg;
    setPendingDeleteMsg(null);
    setApiError(null);
    try {
      await deleteGoogleChatMessage(target.name, accessToken);
      setMessages((prev) => prev.filter((m) => m.name !== target.name));
      onLogActivity('Google Chat', 'Deleted Google Chat message', 'Completed');
    } catch (err) {
      handleApiError(err);
      onLogActivity('Google Chat', 'Failed to delete message', 'Failed');
    }
  };

  const executeCreateSpace = async () => {
    if (!accessToken || !newSpaceName.trim()) return;
    setPendingCreateSpaceConfirm(false);
    setApiError(null);
    try {
      const created = await createGoogleChatSpace(
        newSpaceName.trim(),
        newSpaceDesc.trim(),
        accessToken
      );
      setSpaces((prev) => [created, ...prev]);
      setSelectedSpace(created);
      setShowCreateSpace(false);
      setNewSpaceName('');
      setNewSpaceDesc('');
      onLogActivity('Google Chat', `Created space "${getSpaceTitle(created)}"`, 'Completed');
    } catch (err) {
      handleApiError(err);
      onLogActivity('Google Chat', 'Failed to create Google Chat space', 'Failed');
    }
  };

  const executeAddReaction = async () => {
    if (!pendingReaction || !accessToken || !selectedSpace) return;
    const { message, emoji } = pendingReaction;
    setPendingReaction(null);
    setApiError(null);
    try {
      await addGoogleChatReaction(message.name, emoji, accessToken);
      await fetchMessagesForSpace(selectedSpace, accessToken);
      onLogActivity('Google Chat', `Added ${emoji} reaction in Google Chat`, 'Completed');
    } catch (err) {
      handleApiError(err);
    }
  };

  // Loading auth state
  if (isCheckingAuth) {
    return (
      <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-slate-800 bg-[#071022]/90">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
          <span>Checking Google Workspace connection...</span>
        </div>
      </div>
    );
  }

  // Signed-out connect screen (never fake seed data)
  if (needsAuth) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-4">
        <div className="rounded-2xl border border-slate-800 bg-[#071022]/95 p-8 space-y-6">
          <div className="space-y-2">
            <p className="font-mono text-xs tracking-[0.2em] text-cyan-400">
              GOOGLE WORKSPACE INTEGRATION
            </p>
            <h2 className="font-display text-2xl font-semibold text-slate-100">
              Connect Google Chat to NEXT JARVIS
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Sign in with your Google Workspace account to view your live Google Chat spaces and direct messages, read team conversations, draft replies with JARVIS, convert messages into Daily Tasks, and send messages with explicit confirmation.
            </p>
          </div>

          {/* Prerequisites callout per Google Chat API requirements */}
          <div className="rounded-xl border border-slate-800 bg-[#040915] p-4 space-y-2.5 text-xs text-slate-300">
            <p className="font-medium text-cyan-300">Before signing in — Google Chat API requirements</p>
            <ul className="list-disc pl-4 space-y-1.5 text-slate-400 leading-relaxed">
              <li>
                Requires a <strong className="text-slate-200">Business or Enterprise Google Workspace</strong> account with Google Chat access (personal <span className="font-mono">@gmail.com</span> accounts are not supported by the Google Chat API).
              </li>
              <li>
                Complete the one-time Chat app setup (App name, Avatar URL, and Description) in Google Cloud Console for project{' '}
                <span className="font-mono text-slate-200">{GOOGLE_CHAT_PROJECT_ID}</span>:{' '}
                <a
                  href={GOOGLE_CHAT_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
                >
                  <span>Open Google Chat API Configuration</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>

          {authNotice && (
            <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-950/30 p-3.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{authNotice}</span>
            </div>
          )}

          {/* Official-style Sign in with Google button */}
          <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={() => void handleLogin()}
              disabled={isLoggingIn}
              className="inline-flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-[#1f1f1f] hover:bg-slate-100 active:bg-slate-200 disabled:opacity-60 transition-colors shadow-sm"
            >
              {isLoggingIn ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#4285F4]" />
              ) : (
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="h-5 w-5 shrink-0 block"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              )}
              <span>{isLoggingIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>

            <p className="text-xs text-slate-400">
              Tokens remain in memory only and clear on sign-out. Every sent or deleted message requires confirmation.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">Google Chat</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Connected as <span className="text-cyan-300">{user?.email || user?.displayName}</span> ·
            Live Google Workspace spaces &amp; messages
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => accessToken && void fetchSpaces(accessToken)}
            disabled={loadingSpaces}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:border-cyan-500/40 disabled:opacity-45 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingSpaces ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateSpace((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-medium text-white hover:bg-cyan-500 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Space</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-300 hover:border-rose-500/40 hover:text-rose-200 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Inline Create Space Form */}
      {showCreateSpace && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newSpaceName.trim()) setPendingCreateSpaceConfirm(true);
          }}
          className="rounded-xl border border-cyan-500/30 bg-[#071022]/95 p-4 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            required
            value={newSpaceName}
            onChange={(e) => setNewSpaceName(e.target.value)}
            placeholder="Space name (e.g., Next FutureX Campaigns)"
            className="flex-1 rounded-lg border border-slate-700 bg-[#040915] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <input
            type="text"
            value={newSpaceDesc}
            onChange={(e) => setNewSpaceDesc(e.target.value)}
            placeholder="Optional description"
            className="flex-1 rounded-lg border border-slate-700 bg-[#040915] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newSpaceName.trim()}
            className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-45 whitespace-nowrap"
          >
            Create Space
          </button>
        </form>
      )}

      {/* Error Surface (including explicit 404 Chat App Configuration guidance) */}
      {apiError && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-4 space-y-2.5 text-sm text-rose-100">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <div className="space-y-1.5">
              <p>{apiError}</p>
              {isAppNotConfiguredError && (
                <div className="pt-1 space-y-1.5 text-xs text-rose-200/90">
                  <p>
                    Complete the one-time Google Chat App configuration (App name, Avatar URL, and Description) in Google Cloud Console, then click Refresh.
                  </p>
                  <a
                    href={GOOGLE_CHAT_CONSOLE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-900/40 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-900/70 transition-colors"
                  >
                    <span>Configure Google Chat App in Cloud Console</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[540px]">
        {/* Spaces Sidebar */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#071022]/90 flex flex-col overflow-hidden">
          <div className="border-b border-slate-800 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              Spaces &amp; Conversations ({spaces.length})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70 max-h-[560px]">
            {loadingSpaces ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-12 rounded-lg bg-slate-800/50 animate-pulse"
                  />
                ))}
              </div>
            ) : spaces.length === 0 ? (
              <div className="p-6 text-center space-y-1.5">
                <p className="text-sm font-medium text-slate-300">No spaces found</p>
                <p className="text-xs text-slate-500">
                  Create a new space above or join a Google Chat space in your Google Workspace account.
                </p>
              </div>
            ) : (
              spaces.map((space) => {
                const active = selectedSpace?.name === space.name;
                return (
                  <button
                    key={space.name}
                    type="button"
                    onClick={() => setSelectedSpace(space)}
                    className={`w-full px-4 py-3 text-left transition-colors flex items-start gap-2.5 ${
                      active
                        ? 'bg-cyan-500/15 text-cyan-100'
                        : 'text-slate-300 hover:bg-slate-900/60'
                    }`}
                  >
                    <Hash
                      className={`h-4 w-4 mt-0.5 shrink-0 ${
                        active ? 'text-cyan-300' : 'text-slate-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{getSpaceTitle(space)}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {space.spaceType || space.type || 'SPACE'}
                        {space.spaceDetails?.description
                          ? ` · ${space.spaceDetails.description}`
                          : ''}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Space Messages Panel */}
        <section className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#071022]/90 flex flex-col overflow-hidden">
          {selectedSpace ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3.5">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-semibold text-slate-100 truncate">
                    {getSpaceTitle(selectedSpace)}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400 truncate">
                    {selectedSpace.name}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMembers((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                      showMembers
                        ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Members</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      accessToken && void fetchMessagesForSpace(selectedSpace, accessToken)
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-cyan-500/40"
                    aria-label="Reload messages"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingMessages ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              {/* Members Strip */}
              {showMembers && (
                <div className="border-b border-slate-800 bg-[#040915] px-5 py-3">
                  {loadingMembers ? (
                    <p className="text-xs text-slate-400">Loading space members...</p>
                  ) : members.length === 0 ? (
                    <p className="text-xs text-slate-400">No members returned for this space.</p>
                  ) : (
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <span className="text-slate-400">Members ({members.length}): </span>
                      {members
                        .map((m) => m.member?.displayName || m.member?.name || 'Member')
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 max-h-[420px]">
                {loadingMessages ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className="h-16 rounded-lg bg-slate-800/40 animate-pulse"
                      />
                    ))}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center space-y-1.5">
                    <MessageSquare className="mx-auto h-6 w-6 text-slate-600" />
                    <p className="text-sm text-slate-300">No messages in this space yet.</p>
                    <p className="text-xs text-slate-500">
                      Compose a message below or ask JARVIS to draft a quick update.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.name}
                      className="rounded-xl border border-slate-800/90 bg-[#0B1730]/80 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-cyan-300">
                          {msg.sender?.displayName || msg.sender?.name || 'Workspace Member'}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {msg.createTime
                            ? new Date(msg.createTime).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                        </span>
                      </div>

                      <p className="text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
                        {msg.text || '(No text content)'}
                      </p>

                      {msg.emojiReactionSummaries && msg.emojiReactionSummaries.length > 0 && (
                        <div className="flex flex-wrap gap-2 text-xs text-slate-300 font-mono tabular-nums">
                          {msg.emojiReactionSummaries.map((r, i) => (
                            <span key={i}>
                              {r.emoji?.unicode} {r.reactionCount ?? 1}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <SmilePlus className="h-3.5 w-3.5 text-slate-500" />
                          {QUICK_REACTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => setPendingReaction({ message: msg, emoji })}
                              className="rounded px-1.5 py-0.5 hover:bg-slate-800 transition-colors"
                              aria-label={`React with ${emoji}`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-3">
                          {msg.text && (
                            <button
                              type="button"
                              onClick={() =>
                                onCreateTaskFromMessage(
                                  msg.text!.slice(0, 120),
                                  `From Google Chat (${getSpaceTitle(selectedSpace)})`,
                                  'Personal'
                                )
                              }
                              className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200"
                            >
                              <CheckSquare className="h-3 w-3" />
                              <span>Add Task</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPendingDeleteMsg(msg)}
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draftText.trim() && !isSending) setPendingSendConfirm(true);
                }}
                className="border-t border-slate-800 bg-[#050B18] p-4 space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder={`Message ${getSpaceTitle(selectedSpace)}...`}
                    disabled={isSending}
                    className="flex-1 h-10 rounded-lg border border-slate-700/80 bg-[#071022] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleDraftWithJarvis()}
                    disabled={isDraftingWithJarvis || isSending}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-45 whitespace-nowrap"
                  >
                    {isDraftingWithJarvis ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">Draft with JARVIS</span>
                  </button>
                  <button
                    type="submit"
                    disabled={!draftText.trim() || isSending}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-cyan-600 px-4 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-45 whitespace-nowrap"
                  >
                    {isSending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Send</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-10 text-center">
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-slate-300">Select a Google Chat space</p>
                <p className="text-xs text-slate-500">
                  Choose a space on the left to read messages or compose a reply.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Mandatory Confirmation Modals for ALL Workspace Mutations */}
      <ConfirmModal
        open={pendingSendConfirm}
        title={`Send message to "${selectedSpace ? getSpaceTitle(selectedSpace) : 'Space'}"?`}
        description={`Google Chat will post the following message on your behalf:\n\n"${draftText.trim()}"`}
        confirmLabel="Confirm & Send"
        onConfirm={() => void executeSendMessage()}
        onCancel={() => setPendingSendConfirm(false)}
      />

      <ConfirmModal
        open={Boolean(pendingDeleteMsg)}
        title="Delete this Google Chat message?"
        description={`This will permanently remove "${(pendingDeleteMsg?.text || 'this message').slice(
          0,
          140
        )}" from Google Chat.`}
        confirmLabel="Delete Message"
        destructive
        onConfirm={() => void executeDeleteMessage()}
        onCancel={() => setPendingDeleteMsg(null)}
      />

      <ConfirmModal
        open={pendingCreateSpaceConfirm}
        title={`Create Google Chat space "${newSpaceName.trim()}"?`}
        description="This will create a new space inside your Google Workspace organization."
        confirmLabel="Create Space"
        onConfirm={() => void executeCreateSpace()}
        onCancel={() => setPendingCreateSpaceConfirm(false)}
      />

      <ConfirmModal
        open={Boolean(pendingReaction)}
        title={`Add ${pendingReaction?.emoji ?? ''} reaction?`}
        description={`Add reaction ${pendingReaction?.emoji ?? ''} to "${(
          pendingReaction?.message.text || 'this message'
        ).slice(0, 100)}" in Google Chat?`}
        confirmLabel="Add Reaction"
        onConfirm={() => void executeAddReaction()}
        onCancel={() => setPendingReaction(null)}
      />
    </div>
  );
};
