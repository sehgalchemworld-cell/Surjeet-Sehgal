import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_CHAT_PROJECT_ID = firebaseConfig.projectId || 'gen-lang-client-0648266079';
export const GOOGLE_CHAT_CONSOLE_URL = `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${GOOGLE_CHAT_PROJECT_ID}`;

export const GOOGLE_CHAT_SCOPES = [
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.spaces.create',
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.messages.readonly',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.messages.reactions.readonly',
  'https://www.googleapis.com/auth/chat.messages.reactions.create',
  'https://www.googleapis.com/auth/chat.messages.reactions',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.delete',
  'https://www.googleapis.com/auth/chat.customemojis.readonly',
  'https://www.googleapis.com/auth/chat.customemojis',
  'https://www.googleapis.com/auth/chat.users.readstate.readonly',
  'https://www.googleapis.com/auth/chat.users.readstate',
  'https://www.googleapis.com/auth/chat.users.sections.readonly',
  'https://www.googleapis.com/auth/chat.users.sections',
  'https://www.googleapis.com/auth/chat.users.spacesettings',
  'https://www.googleapis.com/auth/chat.admin.spaces.readonly',
  'https://www.googleapis.com/auth/chat.admin.spaces',
  'https://www.googleapis.com/auth/chat.admin.memberships.readonly',
  'https://www.googleapis.com/auth/chat.admin.memberships',
  'https://www.googleapis.com/auth/chat.admin.delete',
] as const;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request core interactive Google Chat scopes for user session
[
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.messages.reactions',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
].forEach((scope) => provider.addScope(scope));

let isSigningIn = false;
// In-memory only: never persisted to localStorage or sessionStorage
let cachedAccessToken: string | null = null;

export const initGoogleChatAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleChatSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Workspace access token from sign-in.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleChatAccessToken = (): string | null => cachedAccessToken;

export const googleChatLogout = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

// Google Chat REST API types & client
export interface GoogleChatSpace {
  name: string; // e.g. "spaces/AAAA..."
  type?: string;
  spaceType?: 'SPACE' | 'GROUP_CHAT' | 'DIRECT_MESSAGE' | string;
  displayName?: string;
  singleUserBotDm?: boolean;
  spaceDetails?: {
    description?: string;
    guidelines?: string;
  };
}

export interface GoogleChatEmojiSummary {
  emoji?: { unicode?: string };
  reactionCount?: number;
}

export interface GoogleChatMessage {
  name: string; // e.g. "spaces/AAA/messages/BBB"
  sender?: {
    name?: string;
    displayName?: string;
    type?: string;
  };
  createTime?: string;
  text?: string;
  formattedText?: string;
  emojiReactionSummaries?: GoogleChatEmojiSummary[];
  thread?: { name?: string };
}

export interface GoogleChatMember {
  name: string;
  role?: string;
  state?: string;
  member?: {
    name?: string;
    displayName?: string;
    type?: string;
  };
}

export class GoogleChatApiError extends Error {
  status: number;
  isAppNotConfigured: boolean;
  isUnauthorized: boolean;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GoogleChatApiError';
    this.status = status;
    this.isUnauthorized = status === 401;
    this.isAppNotConfigured =
      status === 404 &&
      (message.toLowerCase().includes('google chat app not found') ||
        message.toLowerCase().includes('configure the app'));
  }
}

const CHAT_API_BASE = 'https://chat.googleapis.com/v1';

async function chatFetch<T>(
  path: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${CHAT_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  const payload = (await res.json().catch(() => ({}))) as {
    error?: { message?: string; status?: string };
  };

  if (!res.ok) {
    const rawMsg =
      payload?.error?.message || `Google Chat API error (HTTP ${res.status}).`;
    if (res.status === 401) {
      cachedAccessToken = null;
    }
    throw new GoogleChatApiError(res.status, rawMsg);
  }

  return payload as T;
}

export async function listGoogleChatSpaces(accessToken: string): Promise<GoogleChatSpace[]> {
  const data = await chatFetch<{ spaces?: GoogleChatSpace[] }>(
    '/spaces?pageSize=50',
    accessToken
  );
  return Array.isArray(data.spaces) ? data.spaces : [];
}

export async function listGoogleChatMessages(
  spaceName: string,
  accessToken: string
): Promise<GoogleChatMessage[]> {
  const safeSpace = encodeURI(spaceName);
  const data = await chatFetch<{ messages?: GoogleChatMessage[] }>(
    `/${safeSpace}/messages?pageSize=40&orderBy=createTime%20desc`,
    accessToken
  );
  const list = Array.isArray(data.messages) ? data.messages : [];
  return list.slice().reverse();
}

export async function listGoogleChatMembers(
  spaceName: string,
  accessToken: string
): Promise<GoogleChatMember[]> {
  const safeSpace = encodeURI(spaceName);
  const data = await chatFetch<{ memberships?: GoogleChatMember[] }>(
    `/${safeSpace}/members?pageSize=50`,
    accessToken
  );
  return Array.isArray(data.memberships) ? data.memberships : [];
}

export async function sendGoogleChatMessage(
  spaceName: string,
  text: string,
  accessToken: string
): Promise<GoogleChatMessage> {
  const safeSpace = encodeURI(spaceName);
  return chatFetch<GoogleChatMessage>(`/${safeSpace}/messages`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function deleteGoogleChatMessage(
  messageName: string,
  accessToken: string
): Promise<void> {
  const safeMsg = encodeURI(messageName);
  await chatFetch<Record<string, unknown>>(`/${safeMsg}`, accessToken, {
    method: 'DELETE',
  });
}

export async function createGoogleChatSpace(
  displayName: string,
  description: string,
  accessToken: string
): Promise<GoogleChatSpace> {
  return chatFetch<GoogleChatSpace>('/spaces', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      spaceType: 'SPACE',
      displayName,
      spaceDetails: description ? { description } : undefined,
    }),
  });
}

export async function addGoogleChatReaction(
  messageName: string,
  unicodeEmoji: string,
  accessToken: string
): Promise<void> {
  const safeMsg = encodeURI(messageName);
  await chatFetch<Record<string, unknown>>(`/${safeMsg}/reactions`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      emoji: { unicode: unicodeEmoji },
    }),
  });
}
