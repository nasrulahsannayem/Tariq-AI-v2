import { getCurrentIdToken } from './firebase';
import type {
  AdminOverviewStats,
  AdminSettings,
  BootstrapResponse,
  ChatAttachment,
  ChatFolder,
  ChatSession,
  ChatSummary,
  CitationSource,
  CompareVariant,
  GeneratedImageData,
  KnowledgeDoc,
  LookoutItem,
  McpConnector,
  MessageReport,
  QuotaStatus,
  RouteMode,
  SavedIdea,
  SearchScope,
  SharedChatSnapshot,
  ShopProfile,
  Skill,
  UserGroup,
  UserMemory,
  UserProfile,
  UserRole,
} from './types';

let devAdminBypassEnabled = false;

export function setDevAdminBypass(enabled: boolean): void {
  devAdminBypassEnabled = Boolean(import.meta.env.DEV) && enabled;
}

export function isDevAdminBypassEnabled(): boolean {
  return devAdminBypassEnabled;
}

const GUEST_ID_KEY = 'tariq-guest-id';

function getGuestId(): string {
  try {
    let existing = localStorage.getItem(GUEST_ID_KEY);
    if (!existing || !/^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      existing = 'gid_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(GUEST_ID_KEY, existing);
    }
    return existing;
  } catch {
    return 'gid_ephemeral01';
  }
}

async function buildHeaders(includeJson = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'x-guest-id': getGuestId(),
  };
  if (includeJson) headers['Content-Type'] = 'application/json';
  const token = await getCurrentIdToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (devAdminBypassEnabled && import.meta.env.DEV) {
    headers['x-dev-admin-bypass'] = '1';
  }
  return headers;
}

export class ApiError extends Error {
  status: number;
  code: string;
  quota?: QuotaStatus;

  constructor(status: number, code: string, message: string, quota?: QuotaStatus) {
    super(message);
    this.status = status;
    this.code = code;
    this.quota = quota;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = await buildHeaders(Boolean(options.body));
  const res = await fetch(url, {
    ...options,
    headers: { ...headers, ...(options.headers as Record<string, string> | undefined) },
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string };
    quota?: QuotaStatus;
  } & T;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error?.code || 'request_failed',
      data.error?.message || 'একটু সমস্যা হয়েছে, আবার চেষ্টা করুন।',
      data.quota
    );
  }
  return data;
}

export const api = {
  bootstrap: () => requestJson<BootstrapResponse>('/api/bootstrap'),
  listChats: () => requestJson<{ chats: ChatSummary[] }>('/api/chats'),
  getChat: (id: string) => requestJson<{ chat: ChatSession }>(`/api/chats/${encodeURIComponent(id)}`),
  createChat: (title?: string, folderId?: string | null) =>
    requestJson<{ chat: ChatSession }>('/api/chats', {
      method: 'POST',
      body: JSON.stringify({ title, folderId }),
    }),
  updateChat: (id: string, patch: { title?: string; pinned?: boolean; folderId?: string | null }) =>
    requestJson<{ chat: ChatSession }>(`/api/chats/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  renameChat: (id: string, title: string) =>
    requestJson<{ chat: ChatSession }>(`/api/chats/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),
  branchChat: (id: string, messageId: string) =>
    requestJson<{ chat: ChatSession }>(`/api/chats/${encodeURIComponent(id)}/branch`, {
      method: 'POST',
      body: JSON.stringify({ messageId }),
    }),
  shareChat: (id: string) =>
    requestJson<{ share: SharedChatSnapshot }>(`/api/chats/${encodeURIComponent(id)}/share`, {
      method: 'POST',
    }),
  revokeShare: (id: string) =>
    requestJson<{ revoked: boolean }>(`/api/chats/${encodeURIComponent(id)}/share`, {
      method: 'DELETE',
    }),
  getSharedChat: (shareId: string) =>
    requestJson<{ share: SharedChatSnapshot }>(`/api/share/${encodeURIComponent(shareId)}`),
  deleteChat: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/chats/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  setFeedback: (chatId: string, msgId: string, feedback: 'up' | 'down' | null) =>
    requestJson<{ saved: boolean }>(
      `/api/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(msgId)}/feedback`,
      {
        method: 'POST',
        body: JSON.stringify({ feedback }),
      }
    ),
  exportChats: () =>
    requestJson<{ exportedAt: string; userId: string; chats: ChatSession[] }>('/api/chats/export/all'),
  importChats: (data: unknown) =>
    requestJson<{ importedCount: number; chats: ChatSummary[] }>('/api/chats/import', {
      method: 'POST',
      body: JSON.stringify({ data }),
    }),

  // Folders
  listFolders: () => requestJson<{ folders: ChatFolder[] }>('/api/folders'),
  createFolder: (name: string) =>
    requestJson<{ folder: ChatFolder }>('/api/folders', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  deleteFolder: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/folders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Memory
  listMemory: () => requestJson<{ memories: UserMemory[] }>('/api/memory'),
  addMemory: (content: string) =>
    requestJson<{ memory: UserMemory }>('/api/memory', {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  updateMemory: (id: string, patch: { content?: string; enabled?: boolean }) =>
    requestJson<{ memory: UserMemory }>(`/api/memory/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteMemory: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/memory/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Document Knowledge Base
  listKnowledge: () => requestJson<{ docs: KnowledgeDoc[] }>('/api/knowledge'),
  addKnowledge: (payload: { title: string; content: string; fileName?: string }) =>
    requestJson<{ doc: KnowledgeDoc }>('/api/knowledge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateKnowledge: (id: string, patch: { title?: string; content?: string; enabled?: boolean }) =>
    requestJson<{ doc: KnowledgeDoc }>(`/api/knowledge/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteKnowledge: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/knowledge/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Scheduled Lookouts
  listLookouts: () => requestJson<{ lookouts: LookoutItem[] }>('/api/lookouts'),
  createLookout: (payload: { topic: string; scope: SearchScope; frequency: 'daily' | 'weekly' }) =>
    requestJson<{ lookout: LookoutItem }>('/api/lookouts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateLookout: (id: string, patch: { topic?: string; scope?: SearchScope; frequency?: 'daily' | 'weekly'; enabled?: boolean }) =>
    requestJson<{ lookout: LookoutItem }>(`/api/lookouts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteLookout: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/lookouts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  runLookout: (id: string) =>
    requestJson<{ lookout: LookoutItem; quota?: QuotaStatus }>(
      `/api/lookouts/${encodeURIComponent(id)}/run`,
      { method: 'POST' }
    ),

  // MCP
  listMcp: () => requestJson<{ connectors: McpConnector[] }>('/api/mcp'),

  // Account Deletion
  deleteAccount: () => requestJson<{ deleted: boolean }>('/api/me', { method: 'DELETE' }),

  // Idea Machine Board
  listIdeas: () => requestJson<{ ideas: SavedIdea[] }>('/api/ideas'),
  addIdea: (payload: { title: string; category?: string; audience?: string; budget?: string; details?: string }) =>
    requestJson<{ idea: SavedIdea }>('/api/ideas', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateIdea: (id: string, patch: { status?: 'thinking' | 'doing' | 'done'; title?: string; details?: string }) =>
    requestJson<{ idea: SavedIdea }>(`/api/ideas/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteIdea: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/ideas/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Shop Profile
  getShopProfile: () => requestJson<{ profile: ShopProfile | null }>('/api/shop-profile'),
  saveShopProfile: (payload: Omit<ShopProfile, 'updatedAt'>) =>
    requestJson<{ profile: ShopProfile }>('/api/shop-profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Safety Report
  submitReport: (payload: { chatId?: string | null; messageId?: string | null; reason: string; snippet: string }) =>
    requestJson<{ report: MessageReport }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Compare & Image Gen
  compareChat: (payload: { message: string; chatId?: string; temporary?: boolean }) =>
    requestJson<{
      variants: CompareVariant[];
      compareSynthesis?: string;
      chatId?: string;
      messageId?: string;
      quota?: QuotaStatus;
    }>('/api/chat/compare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateImage: (payload: {
    prompt: string;
    aspectRatio?: '1:1' | '16:9' | '4:3' | '3:4' | '9:16';
    chatId?: string;
    temporary?: boolean;
  }) =>
    requestJson<{ image: GeneratedImageData; chatId?: string; messageId?: string; quota?: QuotaStatus }>(
      '/api/generate-image',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // Quick Tools
  toolWeather: (city: string) =>
    requestJson<{
      weather: {
        city: string;
        country: string;
        temperatureC: number | null;
        humidity: number | null;
        windKmh: number | null;
        weatherCode: number;
      };
    }>(`/api/tools/weather?city=${encodeURIComponent(city)}`),
  toolCurrency: (from: string, to: string, amount: number) =>
    requestJson<{
      conversion: {
        from: string;
        to: string;
        amount: number;
        rate: number;
        converted: number;
        updatedAt: string;
      };
    }>(`/api/tools/currency?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&amount=${encodeURIComponent(String(amount))}`),
  toolTranslate: (text: string, target: 'bn' | 'en') =>
    requestJson<{
      translation: {
        sourceText: string;
        target: 'bn' | 'en';
        translatedText: string;
        model: string;
        latencyMs: number;
      };
      quota?: QuotaStatus;
    }>('/api/tools/translate', {
      method: 'POST',
      body: JSON.stringify({ text, target }),
    }),

  // Admin
  adminOverview: () => requestJson<{ stats: AdminOverviewStats }>('/api/admin/overview'),
  adminGetSettings: () => requestJson<{ settings: AdminSettings }>('/api/admin/settings'),
  adminUpdateSettings: (patch: Record<string, unknown>) =>
    requestJson<{ settings: AdminSettings }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  adminTestGateway: () =>
    requestJson<{ ok: boolean; status?: number; latencyMs?: number; model?: string; message: string }>(
      '/api/admin/test-gateway',
      { method: 'POST' }
    ),
  adminListUsers: () => requestJson<{ users: UserProfile[] }>('/api/admin/users'),
  adminUpdateUser: (
    uid: string,
    patch: { role?: UserRole; groupName?: UserGroup; banned?: boolean; dailyLimitOverride?: number | null }
  ) =>
    requestJson<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  adminExportLedgerCsv: async (): Promise<void> => {
    const headers = await buildHeaders(false);
    const res = await fetch('/api/admin/ledger/export', { headers });
    if (!res.ok) {
      throw new ApiError(res.status, 'export_failed', 'Could not export usage ledger CSV.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tariq-ai-usage-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
  adminListSkills: () => requestJson<{ skills: Skill[] }>('/api/admin/skills'),
  adminCreateSkill: (skill: Partial<Skill>) =>
    requestJson<{ skill: Skill }>('/api/admin/skills', {
      method: 'POST',
      body: JSON.stringify(skill),
    }),
  adminUpdateSkill: (id: string, patch: Partial<Skill>) =>
    requestJson<{ skill: Skill }>(`/api/admin/skills/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  adminDeleteSkill: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/admin/skills/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminCreateMcp: (connector: Partial<McpConnector>) =>
    requestJson<{ connector: McpConnector }>('/api/admin/mcp', {
      method: 'POST',
      body: JSON.stringify(connector),
    }),
  adminUpdateMcp: (id: string, patch: Partial<McpConnector>) =>
    requestJson<{ connector: McpConnector }>(`/api/admin/mcp/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  adminDeleteMcp: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/admin/mcp/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminListReports: () => requestJson<{ reports: MessageReport[] }>('/api/admin/reports'),
  adminResolveReport: (id: string, status: 'open' | 'resolved') =>
    requestJson<{ report: MessageReport }>(`/api/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};

export interface StreamCallbacks {
  onMeta?: (info: {
    model: string;
    routedTier?: 'fast' | 'deep' | 'search' | 'research';
    routeReason?: string;
    quota?: QuotaStatus;
  }) => void;
  onChunk: (text: string) => void;
  onSources?: (sources: CitationSource[]) => void;
  onDone: (info: {
    model: string;
    routedTier?: 'fast' | 'deep' | 'search' | 'research';
    routeReason?: string;
    latencyMs?: number;
    sources?: CitationSource[];
    chatId?: string;
    messageId?: string;
    quota?: QuotaStatus;
  }) => void;
  onError: (message: string, code?: string, quota?: QuotaStatus) => void;
}

export async function streamChat(
  payload: {
    message: string;
    mode: RouteMode;
    chatId?: string;
    folderId?: string | null;
    temporary?: boolean;
    webSearch?: boolean;
    searchScope?: SearchScope;
    agentId?: string;
    agentSystemPrompt?: string;
    attachments?: ChatAttachment[];
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  },
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const headers = await buildHeaders(true);
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as {
      error?: { code?: string; message?: string };
      quota?: QuotaStatus;
    };
    callbacks.onError(
      data.error?.message || 'একটু সমস্যা হয়েছে, আবার চেষ্টা করুন।',
      data.error?.code,
      data.quota
    );
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    callbacks.onError('স্ট্রিমিং সংযোগ পাওয়া যায়নি।');
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data: ')) continue;
      try {
        const evt = JSON.parse(trimmed.slice(6)) as {
          type?: string;
          text?: string;
          model?: string;
          routedTier?: 'fast' | 'deep' | 'search' | 'research';
          routeReason?: string;
          latencyMs?: number;
          sources?: CitationSource[];
          chatId?: string;
          messageId?: string;
          message?: string;
          quota?: QuotaStatus;
        };
        if (evt.type === 'meta' && evt.model) {
          callbacks.onMeta?.({
            model: evt.model,
            routedTier: evt.routedTier,
            routeReason: evt.routeReason,
            quota: evt.quota,
          });
        } else if (evt.type === 'sources' && Array.isArray(evt.sources)) {
          callbacks.onSources?.(evt.sources);
        } else if (evt.type === 'chunk' && evt.text) {
          callbacks.onChunk(evt.text);
        } else if (evt.type === 'error') {
          finished = true;
          callbacks.onError(evt.message || 'একটু সমস্যা হয়েছে।', 'provider_error', evt.quota);
        } else if (evt.type === 'done') {
          finished = true;
          callbacks.onDone({
            model: evt.model || 'Tariq AI',
            routedTier: evt.routedTier,
            routeReason: evt.routeReason,
            latencyMs: evt.latencyMs,
            sources: evt.sources,
            chatId: evt.chatId,
            messageId: evt.messageId,
            quota: evt.quota,
          });
        }
      } catch {
        // skip partial json
      }
    }
  }

  if (!finished) {
    callbacks.onDone({ model: 'Tariq AI' });
  }
}
