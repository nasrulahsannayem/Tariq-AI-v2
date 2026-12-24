export type Lang = 'bn' | 'en';
export type RouteMode = 'auto' | 'fast' | 'deep' | 'search' | 'research';
export type SearchScope =
  | 'web'
  | 'reddit'
  | 'youtube'
  | 'academic'
  | 'code'
  | 'finance'
  | 'news'
  | 'github'
  | 'social'
  | 'shopping'
  | 'crypto'
  | 'translate';
export type AccentKey = 'emerald' | 'indigo' | 'amber' | 'rose';
export type UserRole = 'user' | 'pro' | 'vip' | 'admin';
export type UserGroup = 'general' | 'business' | 'developer' | 'vip';

export interface AppFeatures {
  ecommerceHub: boolean;
  skillsLibrary: boolean;
  voiceTyping: boolean;
  proModeEnabled: boolean;
  defaultEasyMode: boolean;
  allowGuestChat: boolean;
  webSearch: boolean;
  imageGeneration: boolean;
  deepResearch: boolean;
  artifactsCanvas: boolean;
  compareMode: boolean;
  mcpHub: boolean;
  videoGenHook: boolean;
  musicGenHook: boolean;
  streamResumeHook: boolean;
}

export interface Skill {
  id: string;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
  promptTemplate: string;
  systemPrompt?: string;
  category: 'marketing' | 'writing' | 'learning' | 'code' | 'business';
  enabled: boolean;
  sortOrder: number;
  isCustom?: boolean;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf';
  dataBase64: string;
  previewUrl?: string;
}

export interface CitationSource {
  title: string;
  url: string;
  domain?: string;
}

export interface GeneratedImageData {
  mimeType: string;
  dataBase64: string;
  prompt: string;
  model: string;
}

export interface CompareVariant {
  id: string;
  label: string;
  model: string;
  mode: 'fast' | 'deep' | 'auto';
  text: string;
  latencyMs?: number;
  sources?: CitationSource[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  mode?: RouteMode;
  routedTier?: 'fast' | 'deep' | 'search' | 'research';
  routeReason?: string;
  latencyMs?: number;
  feedback?: 'up' | 'down' | null;
  attachments?: Array<{
    id: string;
    name: string;
    mimeType: string;
    size: number;
    kind: 'image' | 'pdf';
    previewUrl?: string;
  }>;
  sources?: CitationSource[];
  generatedImage?: GeneratedImageData;
  compareVariants?: CompareVariant[];
  compareSynthesis?: string;
  isResearchReport?: boolean;
  isError?: boolean;
  createdAt: string;
}

export interface ChatFolder {
  id: string;
  name: string;
  createdAt: string;
}

export interface ChatSummary {
  id: string;
  title: string;
  messageCount: number;
  pinned?: boolean;
  folderId?: string | null;
  shareId?: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface ChatSession extends ChatSummary {
  userId: string;
  messages: ChatMessage[];
  branchedFromChatId?: string | null;
}

export interface SharedChatSnapshot {
  shareId: string;
  title: string;
  sharedByName: string;
  createdAt: string;
  messages: ChatMessage[];
}

export interface UserMemory {
  id: string;
  content: string;
  enabled: boolean;
  createdAt: string;
}

export interface KnowledgeDoc {
  id: string;
  title: string;
  fileName?: string;
  content: string;
  sizeChars: number;
  enabled: boolean;
  createdAt: string;
}

export interface LookoutRun {
  id: string;
  ranAt: string;
  summary: string;
  model: string;
  sources: CitationSource[];
  latencyMs?: number;
}

export interface LookoutItem {
  id: string;
  topic: string;
  scope: SearchScope;
  frequency: 'daily' | 'weekly';
  enabled: boolean;
  lastRunAt?: string | null;
  runs: LookoutRun[];
  createdAt: string;
}

export interface SavedIdea {
  id: string;
  title: string;
  category: string;
  audience: string;
  budget: string;
  details: string;
  status: 'thinking' | 'doing' | 'done';
  createdAt: string;
  updatedAt: string;
}

export interface ShopProfile {
  shopName: string;
  category: string;
  deliveryCharge: string;
  returnPolicy: string;
  tone: 'friendly' | 'formal' | 'energetic';
  updatedAt: string;
}

export interface MessageReport {
  id: string;
  reporterUid: string | null;
  reporterEmail: string | null;
  chatId?: string | null;
  messageId?: string | null;
  reason: string;
  snippet: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface McpConnector {
  id: string;
  name: string;
  url: string;
  transport: 'sse' | 'http';
  description: string;
  enabled: boolean;
  createdAt: string;
}

export interface ArtifactItem {
  id: string;
  title: string;
  language: string;
  code: string;
  type: 'html' | 'svg' | 'javascript' | 'markdown' | 'code';
}

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  photoURL: string;
  role: UserRole;
  groupName?: UserGroup;
  banned: boolean;
  dailyLimitOverride: number | null;
  messagesToday: number;
  imagesToday?: number;
  lastMessageDate: string;
  totalMessages: number;
  createdAt: string;
  lastSeenAt: string;
}

export interface QuotaStatus {
  isGuest: boolean;
  used: number;
  limit: number;
  remaining: number;
  imageUsed: number;
  imageLimit: number;
  imageRemaining: number;
  resetsAt: string;
}

export interface ModelOption {
  id: string;
  label: string;
  labelBn: string;
  provider: string;
  tier: 'auto' | 'fast' | 'deep' | 'search' | 'research';
  descBn: string;
  descEn: string;
}

export interface PublicConfig {
  appName: string;
  guestDailyLimit: number;
  userDailyLimit: number;
  guestDailyImageLimit: number;
  userDailyImageLimit: number;
  maintenanceMode: boolean;
  noticeBannerBn: string;
  noticeBannerEn: string;
  features: AppFeatures;
  skills: Skill[];
  models: ModelOption[];
}

export interface BootstrapResponse {
  config: PublicConfig;
  quota: QuotaStatus;
  user: UserProfile | null;
  isAdmin: boolean;
}

export interface AdminSettings {
  gatewayBaseUrl: string;
  apiKeyConfigured: boolean;
  apiKeyLast4: string;
  apiKeySource: 'admin' | 'env' | 'none';
  geminiConfigured: boolean;
  defaultModel: string;
  fastModel: string;
  deepModel: string;
  maxTokens: number;
  systemPrompt: string;
  guestDailyLimit: number;
  userDailyLimit: number;
  guestDailyImageLimit: number;
  userDailyImageLimit: number;
  monthlyBudgetMessages: number;
  maintenanceMode: boolean;
  noticeBannerBn: string;
  noticeBannerEn: string;
  features: AppFeatures;
}

export interface AdminOverviewStats {
  totalUsers: number;
  activeUsersToday: number;
  bannedUsers: number;
  totalChats: number;
  totalMessages: number;
  messagesToday: number;
  imagesToday: number;
  guestMessagesToday: number;
  registeredMessagesToday: number;
  monthlyMessagesUsed: number;
  monthlyBudgetMessages: number;
  totalEstimatedTokens: number;
  estimatedCostUsd: number;
  gatewayConfigured: boolean;
  geminiConfigured: boolean;
  dailyBreakdown: Array<{
    date: string;
    total: number;
    guest: number;
    user: number;
  }>;
  modelBreakdown: Array<{
    model: string;
    count: number;
    tokens: number;
    estimatedCostUsd: number;
  }>;
}
