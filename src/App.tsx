import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  MessageSquare,
  ShoppingBag,
  Sparkles,
  Shield,
  Menu,
  X,
  Trash2,
  Sun,
  Moon,
  LogIn,
  User as UserIcon,
  Search,
  Pin,
  Pencil,
  Check,
  Share2,
  Folder,
  FolderPlus,
  Brain,
  Plug,
  EyeOff,
  BookOpen,
  Bell,
  Lightbulb,
  ShieldCheck,
  Scale,
} from 'lucide-react';
import { api, ApiError, setDevAdminBypass, streamChat } from './api';
import { signInWithGoogle, signOutUser, subscribeToAuth } from './firebase';
import { syncUserProfileToFirestore } from './firestoreSync';
import { ACCENTS } from './theme';
import { AuthModal } from './components/AuthModal';
import { AccountModal } from './components/AccountModal';
import { ChatView } from './components/ChatView';
import { EcommerceHub } from './components/EcommerceHub';
import { IdeaMachineView } from './components/IdeaMachineView';
import { SkillsView } from './components/SkillsView';
import { McpHubView } from './components/McpHubView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { LookoutsView } from './components/LookoutsView';
import { AdminPanel } from './components/AdminPanel';
import { ArtifactDrawer } from './components/ArtifactDrawer';
import { MemoryModal } from './components/MemoryModal';
import { PrivacyModal } from './components/PrivacyModal';
import { LicenseModal } from './components/LicenseModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ShareModal, SharedChatView } from './components/ShareModal';
import type {
  AccentKey,
  ArtifactItem,
  ChatAttachment,
  ChatFolder,
  ChatMessage,
  ChatSummary,
  Lang,
  PublicConfig,
  QuotaStatus,
  RouteMode,
  SearchScope,
  Skill,
  UserProfile,
} from './types';

type AppView = 'chat' | 'ecommerce' | 'ideas' | 'skills' | 'knowledge' | 'lookouts' | 'mcp' | 'admin';

const DEFAULT_CONFIG: PublicConfig = {
  appName: 'Tariq AI',
  guestDailyLimit: 3,
  userDailyLimit: 30,
  guestDailyImageLimit: 1,
  userDailyImageLimit: 5,
  maintenanceMode: false,
  noticeBannerBn: '',
  noticeBannerEn: '',
  features: {
    ecommerceHub: true,
    skillsLibrary: true,
    voiceTyping: true,
    proModeEnabled: true,
    defaultEasyMode: true,
    allowGuestChat: true,
    webSearch: true,
    imageGeneration: true,
    deepResearch: true,
    artifactsCanvas: true,
    compareMode: true,
    mcpHub: true,
    videoGenHook: false,
    musicGenHook: false,
    streamResumeHook: false,
  },
  skills: [],
  models: [
    {
      id: 'auto',
      label: 'Auto Router',
      labelBn: 'অটো রাউটার',
      provider: 'Tariq Smart Router',
      tier: 'auto',
      descBn: 'প্রশ্ন বুঝে নিজেই সেরা ও দ্রুত AI বেছে নেয়',
      descEn: 'Automatically picks the best model for each prompt',
    },
    {
      id: 'fast',
      label: 'Fast · Lite',
      labelBn: 'দ্রুত · লাইট',
      provider: 'Gemini / Gateway Fast',
      tier: 'fast',
      descBn: 'ছোট প্রশ্ন, ক্যাপশন ও তাৎক্ষণিক উত্তরের জন্য',
      descEn: 'Optimized for quick Q&A, captions, and drafts',
    },
    {
      id: 'deep',
      label: 'Deep · Reasoning',
      labelBn: 'গভীর · বিশ্লেষণ',
      provider: 'Gemini Helium Deep',
      tier: 'deep',
      descBn: 'কঠিন যুক্তি, কোডিং, বিশ্লেষণ ও কৌশল তৈরিতে',
      descEn: 'Strong reasoning for coding, strategy, and complex tasks',
    },
    {
      id: 'search',
      label: 'Web Search',
      labelBn: 'ওয়েব সার্চ',
      provider: 'Live Search Grounding',
      tier: 'search',
      descBn: 'ইন্টারনেট থেকে তাজা তথ্য ও সোর্স লিংকসহ উত্তর',
      descEn: 'Answers grounded with live web sources and citations',
    },
    {
      id: 'research',
      label: 'Deep Research',
      labelBn: 'ডিপ রিসার্চ',
      provider: 'Multi-Step Research',
      tier: 'research',
      descBn: 'কয়েক ধাপে গবেষণা করে সোর্সসহ পূর্ণাঙ্গ রিপোর্ট',
      descEn: 'Structured multi-section research report with citations',
    },
  ],
};

const DEFAULT_QUOTA: QuotaStatus = {
  isGuest: true,
  used: 0,
  limit: 3,
  remaining: 3,
  imageUsed: 0,
  imageLimit: 1,
  imageRemaining: 1,
  resetsAt: '',
};

function getShareIdFromPath(pathname: string): string | null {
  const m = pathname.match(/^\/share\/([a-f0-9]{8,24})$/i);
  return m ? m[1] : null;
}

export default function App() {
  const [shareRouteId, setShareRouteId] = useState<string | null>(() =>
    getShareIdFromPath(window.location.pathname)
  );

  const [config, setConfig] = useState<PublicConfig>(DEFAULT_CONFIG);
  const [quota, setQuota] = useState<QuotaStatus>(DEFAULT_QUOTA);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const [view, setView] = useState<AppView>(() =>
    window.location.pathname === '/admin' ? 'admin' : 'chat'
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem('tariq-lang') === 'en' ? 'en' : 'bn'
  );
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('tariq-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [accentColor, setAccentColor] = useState<AccentKey>(() => {
    const saved = localStorage.getItem('tariq-accent') as AccentKey | null;
    return saved && saved in ACCENTS ? saved : 'emerald';
  });

  // Chat composer & mode state
  const [selectedMode, setSelectedMode] = useState<RouteMode>('auto');
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [searchScope, setSearchScope] = useState<SearchScope>('web');
  const [imageGenMode, setImageGenMode] = useState(false);
  const [imageAspectRatio, setImageAspectRatio] = useState<'1:1' | '16:9' | '4:3' | '9:16'>('1:1');
  const [compareMode, setCompareMode] = useState(false);
  const [temporaryMode, setTemporaryMode] = useState(false);
  const [activeAgent, setActiveAgent] = useState<Skill | null>(null);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);

  // History, folders, search, inline rename
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [folders, setFolders] = useState<ChatFolder[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const [activeChatId, setActiveChatId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  // Modals & drawers
  const [activeArtifact, setActiveArtifact] = useState<ArtifactItem | null>(null);
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<'limit' | 'manual'>('manual');
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const accent = ACCENTS[accentColor];

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('tariq-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    localStorage.setItem('tariq-lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('tariq-accent', accentColor);
  }, [accentColor]);

  const navigate = (next: AppView) => {
    setShareRouteId(null);
    setView(next);
    setSidebarOpen(false);
    const nextPath = next === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  };

  useEffect(() => {
    const onPop = () => {
      const sid = getShareIdFromPath(window.location.pathname);
      setShareRouteId(sid);
      if (!sid) {
        setView(window.location.pathname === '/admin' ? 'admin' : 'chat');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshUserLists = useCallback(async () => {
    try {
      const [chatRes, folderRes] = await Promise.all([api.listChats(), api.listFolders()]);
      setChats(chatRes.chats);
      setFolders(folderRes.folders);
    } catch {
      // ignore list refresh failure
    }
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await api.bootstrap();
      setConfig(data.config);
      setQuota(data.quota);
      setUser(data.user);
      setIsAdmin(data.isAdmin);

      if (data.user) {
        void syncUserProfileToFirestore({
          lang,
          theme: isDark ? 'dark' : 'light',
        });
        await refreshUserLists();
      } else {
        setChats([]);
        setFolders([]);
      }
    } catch {
      // keep existing UI state
    }
  }, [refreshUserLists, lang, isDark]);

  useEffect(() => {
    const unsub = subscribeToAuth(async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setIsAdmin(false);
        setChats([]);
        setFolders([]);
        setActiveFolderId(null);
        setActiveChatId(undefined);
      }
      await refreshBootstrap();
      setAuthReady(true);
    });
    return unsub;
  }, [refreshBootstrap]);

  const activeChatSummary = useMemo(
    () => chats.find((c) => c.id === activeChatId),
    [chats, activeChatId]
  );

  const filteredChats = useMemo(() => {
    const q = chatSearchQuery.trim().toLowerCase();
    return chats.filter((c) => {
      if (activeFolderId && c.folderId !== activeFolderId) return false;
      if (q && !c.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [chats, activeFolderId, chatSearchQuery]);

  const pinnedChats = useMemo(() => filteredChats.filter((c) => c.pinned), [filteredChats]);
  const recentChats = useMemo(() => filteredChats.filter((c) => !c.pinned), [filteredChats]);

  const openChat = async (id: string) => {
    try {
      const { chat } = await api.getChat(id);
      setTemporaryMode(false);
      setActiveChatId(chat.id);
      setMessages(chat.messages);
      navigate('chat');
    } catch {
      notify(lang === 'bn' ? 'চ্যাটটি খোলা যায়নি।' : 'Could not open chat.');
    }
  };

  const startNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveChatId(undefined);
    setMessages([]);
    setInput('');
    setAttachments([]);
    navigate('chat');
  };

  const handleDeleteChat = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteChat(id);
      setChats((prev) => prev.filter((c) => c.id !== id));
      if (activeChatId === id) {
        setActiveChatId(undefined);
        setMessages([]);
      }
    } catch {
      notify(lang === 'bn' ? 'চ্যাট মুছে ফেলা যায়নি।' : 'Could not delete chat.');
    }
  };

  const handleTogglePin = async (chat: ChatSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const { chat: updated } = await api.updateChat(chat.id, { pinned: !chat.pinned });
      setChats((prev) => {
        const next = prev.map((c) => (c.id === chat.id ? { ...c, pinned: updated.pinned } : c));
        return next.sort((a, b) => {
          if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
          return b.updatedAt.localeCompare(a.updatedAt);
        });
      });
    } catch {
      notify(lang === 'bn' ? 'আপডেট করা যায়নি।' : 'Could not update chat.');
    }
  };

  const startRenameChat = (chat: ChatSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingChatId(chat.id);
    setRenameDraft(chat.title);
  };

  const commitRenameChat = async (chatId: string) => {
    const title = renameDraft.trim();
    setRenamingChatId(null);
    if (!title) return;
    try {
      const { chat: updated } = await api.renameChat(chatId, title);
      setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, title: updated.title } : c)));
    } catch {
      notify(lang === 'bn' ? 'নাম পরিবর্তন করা যায়নি।' : 'Could not rename chat.');
    }
  };

  const handleMoveChatToFolder = async (chatId: string, folderId: string | null) => {
    try {
      await api.updateChat(chatId, { folderId });
      setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, folderId } : c)));
      notify(lang === 'bn' ? 'ফোল্ডার আপডেট হয়েছে।' : 'Chat moved.');
    } catch {
      notify(lang === 'bn' ? 'ফোল্ডার পরিবর্তন করা যায়নি।' : 'Could not move chat.');
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    try {
      const { folder } = await api.createFolder(name);
      setFolders((prev) => [...prev, folder]);
      setNewFolderName('');
      setCreatingFolder(false);
    } catch {
      notify(lang === 'bn' ? 'ফোল্ডার তৈরি করা যায়নি।' : 'Could not create folder.');
    }
  };

  const handleDeleteFolder = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteFolder(id);
      setFolders((prev) => prev.filter((f) => f.id !== id));
      setChats((prev) => prev.map((c) => (c.folderId === id ? { ...c, folderId: null } : c)));
      if (activeFolderId === id) setActiveFolderId(null);
    } catch {
      notify(lang === 'bn' ? 'ফোল্ডার মুছে ফেলা যায়নি।' : 'Could not delete folder.');
    }
  };

  const handleBranchMessage = async (msgId: string) => {
    if (!activeChatId || !user) return;
    try {
      const { chat: branched } = await api.branchChat(activeChatId, msgId);
      setActiveChatId(branched.id);
      setMessages(branched.messages);
      await refreshUserLists();
      notify(lang === 'bn' ? 'নতুন শাখায় চ্যাট খোলা হয়েছে।' : 'Branched into a new chat.');
    } catch {
      notify(lang === 'bn' ? 'ব্রাঞ্চ তৈরি করা যায়নি।' : 'Could not branch chat.');
    }
  };

  const handleSend = async (
    overrideText?: string,
    overrideMode?: RouteMode,
    isRegenerate = false
  ) => {
    const text = (overrideText ?? input).trim();
    const currentAttachments = isRegenerate ? [] : attachments;
    if ((!text && currentAttachments.length === 0) || isStreaming) return;

    const effectiveMode = overrideMode || selectedMode;

    // Guest quota gate
    if (quota.isGuest && (imageGenMode ? quota.imageRemaining <= 0 : quota.remaining <= 0)) {
      setAuthModalReason('limit');
      setAuthModalOpen(true);
      return;
    }

    const baseMessages = isRegenerate ? messages.slice(0, -1) : messages;
    const now = new Date().toISOString();
    const displayText =
      text ||
      (currentAttachments.some((a) => a.kind === 'pdf')
        ? lang === 'bn'
          ? 'এই PDF ডকুমেন্টটি পড়ে সারাংশ দাও।'
          : 'Summarize this PDF document.'
        : lang === 'bn'
          ? 'এই ছবিটি বিশ্লেষণ করো।'
          : 'Analyze this image.');

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: imageGenMode ? (lang === 'bn' ? `ছবি তৈরি করুন: ${displayText}` : `Generate image: ${displayText}`) : displayText,
      mode: effectiveMode,
      attachments: currentAttachments.map((a) => ({
        id: a.id,
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
        kind: a.kind,
        previewUrl: a.previewUrl,
      })),
      createdAt: now,
    };

    const tempAssistantId = `a_${Date.now() + 1}`;
    const assistantMsg: ChatMessage = {
      id: tempAssistantId,
      role: 'assistant',
      text: '',
      mode: effectiveMode,
      feedback: null,
      createdAt: now,
    };

    if (isRegenerate) {
      setMessages([...baseMessages, assistantMsg]);
    } else {
      setMessages([...baseMessages, userMsg, assistantMsg]);
      setInput('');
      setAttachments([]);
    }

    setIsStreaming(true);

    // 1. Image Generation Mode
    if (imageGenMode && !isRegenerate) {
      try {
        const res = await api.generateImage({
          prompt: displayText,
          aspectRatio: imageAspectRatio,
          chatId: temporaryMode ? undefined : activeChatId,
          temporary: temporaryMode,
        });
        if (res.quota) setQuota(res.quota);
        if (res.chatId && !temporaryMode) setActiveChatId(res.chatId);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAssistantId
              ? {
                  ...m,
                  id: res.messageId || m.id,
                  model: res.image.model,
                  generatedImage: res.image,
                }
              : m
          )
        );
        if (user && !temporaryMode) refreshUserLists();
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.quota) setQuota(err.quota);
          if (err.code === 'login_required') {
            setMessages(baseMessages);
            setInput(displayText);
            setAuthModalReason('limit');
            setAuthModalOpen(true);
            return;
          }
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? { ...m, text: err.message, isError: true } : m))
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    text: lang === 'bn' ? 'ছবি তৈরি করা যায়নি।' : 'Could not generate image.',
                    isError: true,
                  }
                : m
            )
          );
        }
      } finally {
        setIsStreaming(false);
      }
      return;
    }

    // 2. Side-by-Side Compare Mode
    if (compareMode && !isRegenerate) {
      try {
        const res = await api.compareChat({
          message: displayText,
          chatId: temporaryMode ? undefined : activeChatId,
          temporary: temporaryMode,
        });
        if (res.quota) setQuota(res.quota);
        if (res.chatId && !temporaryMode) setActiveChatId(res.chatId);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAssistantId
              ? {
                  ...m,
                  id: res.messageId || m.id,
                  model: 'Compare (Fast vs Deep)',
                  text: res.variants[1]?.text || res.variants[0]?.text || '',
                  compareVariants: res.variants,
                  compareSynthesis: res.compareSynthesis,
                }
              : m
          )
        );
        if (user && !temporaryMode) refreshUserLists();
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.quota) setQuota(err.quota);
          if (err.code === 'login_required') {
            setMessages(baseMessages);
            setInput(displayText);
            setAuthModalReason('limit');
            setAuthModalOpen(true);
            return;
          }
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? { ...m, text: err.message, isError: true } : m))
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    text: lang === 'bn' ? 'তুলনা সম্পন্ন করা যায়নি।' : 'Comparison failed.',
                    isError: true,
                  }
                : m
            )
          );
        }
      } finally {
        setIsStreaming(false);
      }
      return;
    }

    // 3. Standard / Streaming / Web Search / Deep Research / Multimodal Chat
    const historyPayload = baseMessages
      .slice(-10)
      .filter((m) => m.text.trim().length > 0)
      .map((m) => ({ role: m.role, text: m.text }));

    const controller = new AbortController();
    abortRef.current = controller;

    let accText = '';
    let accModel = '';

    try {
      await streamChat(
        {
          message: displayText,
          mode: effectiveMode,
          chatId: temporaryMode ? undefined : activeChatId,
          folderId: temporaryMode ? null : activeFolderId,
          temporary: temporaryMode,
          webSearch: webSearchEnabled || effectiveMode === 'search' || effectiveMode === 'research',
          searchScope,
          agentId: activeAgent && !activeAgent.isCustom ? activeAgent.id : undefined,
          agentSystemPrompt: activeAgent?.isCustom ? activeAgent.systemPrompt : undefined,
          attachments: currentAttachments,
          history: historyPayload,
        },
        {
          onMeta: (info) => {
            accModel = info.model;
            if (info.quota) setQuota(info.quota);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? {
                      ...m,
                      model: info.model,
                      routedTier: info.routedTier ?? m.routedTier,
                      routeReason: info.routeReason ?? m.routeReason,
                    }
                  : m
              )
            );
          },
          onSources: (sources) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === tempAssistantId ? { ...m, sources } : m))
            );
          },
          onChunk: (chunk) => {
            accText += chunk;
            const snapshot = accText;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId ? { ...m, text: snapshot, model: accModel || m.model } : m
              )
            );
          },
          onDone: async (info) => {
            if (info.quota) setQuota(info.quota);
            if (info.chatId && !temporaryMode) setActiveChatId(info.chatId);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? {
                      ...m,
                      id: info.messageId || m.id,
                      model: info.model || m.model,
                      routedTier: info.routedTier ?? m.routedTier,
                      routeReason: info.routeReason ?? m.routeReason,
                      latencyMs: info.latencyMs ?? m.latencyMs,
                      sources: info.sources && info.sources.length > 0 ? info.sources : m.sources,
                      isResearchReport: effectiveMode === 'research',
                    }
                  : m
              )
            );
            if (user && !temporaryMode) {
              refreshUserLists();
            }
          },
          onError: (msg, code, q) => {
            if (q) setQuota(q);
            if (code === 'login_required') {
              setMessages(baseMessages);
              setInput(displayText);
              setAuthModalReason('limit');
              setAuthModalOpen(true);
              return;
            }
            setMessages((prev) =>
              prev.map((m) => (m.id === tempAssistantId ? { ...m, text: msg, isError: true } : m))
            );
          },
        },
        controller.signal
      );
    } catch {
      if (!controller.signal.aborted) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAssistantId
              ? {
                  ...m,
                  text:
                    lang === 'bn'
                      ? 'সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
                      : 'Connection failed. Please retry.',
                  isError: true,
                }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      handleSend(lastUser.text, lastUser.mode, true);
    }
  };

  const handleFeedback = async (msgId: string, feedback: 'up' | 'down') => {
    const target = messages.find((m) => m.id === msgId);
    const next = target?.feedback === feedback ? null : feedback;
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, feedback: next } : m)));
    if (activeChatId && user) {
      try {
        await api.setFeedback(activeChatId, msgId, next);
      } catch {
        // ignore feedback sync failure
      }
    }
  };

  const handleSelectSkill = (skill: Skill) => {
    setActiveAgent(skill);
    setImageGenMode(false);
    setInput(skill.promptTemplate);
    navigate('chat');
  };

  const handleOpenChatTool = (action: 'search' | 'image' | 'code' | 'ecommerce') => {
    if (action === 'ecommerce') {
      navigate('ecommerce');
      return;
    }
    if (action === 'search') {
      setImageGenMode(false);
      setWebSearchEnabled(true);
      setSelectedMode('search');
    } else if (action === 'image') {
      setImageGenMode(true);
      setCompareMode(false);
    } else if (action === 'code') {
      setImageGenMode(false);
      setSelectedMode('deep');
      setInput(
        lang === 'bn'
          ? 'একটি পরিষ্কার সিঙ্গেল-ফাইল HTML/CSS/JS প্রজেক্ট বানিয়ে দাও: '
          : 'Build a clean single-file HTML/CSS/JS live preview for: '
      );
    }
    navigate('chat');
  };

  const handleGoogleLogin = async () => {
    await signInWithGoogle();
    await refreshBootstrap();
    notify(lang === 'bn' ? 'সফলভাবে লগইন হয়েছে।' : 'Signed in successfully.');
  };

  const handleSignOut = async () => {
    await signOutUser();
    setView('chat');
    setMessages([]);
    setActiveChatId(undefined);
    setChats([]);
    setFolders([]);
    setActiveFolderId(null);
    setActiveAgent(null);
    notify(lang === 'bn' ? 'লগআউট সম্পন্ন হয়েছে।' : 'Signed out.');
  };

  const handleExportChats = async () => {
    const data = await api.exportChats();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tariq-ai-chats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportChats = async (data: unknown): Promise<number> => {
    const res = await api.importChats(data);
    await refreshUserLists();
    notify(
      lang === 'bn'
        ? `${res.importedCount}টি চ্যাট ইমপোর্ট করা হয়েছে।`
        : `Imported ${res.importedCount} conversations.`
    );
    return res.importedCount;
  };

  // Dedicated read-only shared chat route
  if (shareRouteId) {
    return (
      <SharedChatView
        shareId={shareRouteId}
        lang={lang}
        accent={accent}
        onBackToApp={() => navigate('chat')}
      />
    );
  }

  const noticeText = lang === 'bn' ? config.noticeBannerBn : config.noticeBannerEn || config.noticeBannerBn;

  const renderChatRow = (c: ChatSummary) => {
    const isActive = activeChatId === c.id && view === 'chat';
    if (renamingChatId === c.id) {
      return (
        <div
          key={c.id}
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#1a2220] border border-neutral-300 dark:border-neutral-700"
        >
          <input
            autoFocus
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRenameChat(c.id);
              if (e.key === 'Escape') setRenamingChatId(null);
            }}
            className="flex-1 min-w-0 bg-transparent text-xs outline-none"
          />
          <button
            onClick={() => commitRenameChat(c.id)}
            className={`p-1 rounded cursor-pointer ${accent.text}`}
            aria-label="Save title"
          >
            <Check size={13} />
          </button>
        </div>
      );
    }

    return (
      <div
        key={c.id}
        onClick={() => openChat(c.id)}
        className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition ${
          isActive
            ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium text-neutral-900 dark:text-neutral-100'
            : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-600 dark:text-neutral-400'
        }`}
      >
        <span className="truncate flex-1">{c.title}</span>
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 shrink-0 transition">
          <button
            onClick={(e) => handleTogglePin(c, e)}
            className={`p-1 rounded hover:bg-neutral-300/60 dark:hover:bg-neutral-700 cursor-pointer ${
              c.pinned ? accent.text : ''
            }`}
            title={c.pinned ? (lang === 'bn' ? 'আনপিন' : 'Unpin') : (lang === 'bn' ? 'পিন' : 'Pin')}
          >
            <Pin size={12} />
          </button>
          <button
            onClick={(e) => startRenameChat(c, e)}
            className="p-1 rounded hover:bg-neutral-300/60 dark:hover:bg-neutral-700 cursor-pointer"
            title={lang === 'bn' ? 'নাম পরিবর্তন' : 'Rename'}
          >
            <Pencil size={12} />
          </button>
          {folders.length > 0 && (
            <select
              value={c.folderId || ''}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => handleMoveChatToFolder(c.id, e.target.value || null)}
              className="w-4 h-5 opacity-60 hover:opacity-100 bg-transparent text-[10px] cursor-pointer"
              title={lang === 'bn' ? 'ফোল্ডারে নিন' : 'Move to folder'}
            >
              <option value="">{lang === 'bn' ? 'সব' : 'None'}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={(e) => handleDeleteChat(c.id, e)}
            className="p-1 rounded hover:text-red-600 cursor-pointer"
            aria-label="Delete chat"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen w-full bg-[#f8f9f7] dark:bg-[#0e1211] text-[#17211d] dark:text-[#edf2f0] overflow-hidden">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[264px] shrink-0 bg-[#f0f1ee] dark:bg-[#121715] border-r border-neutral-200 dark:border-neutral-800 transform transition-transform duration-200 md:relative md:translate-x-0 flex flex-col ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => navigate('chat')}
            className="text-base font-bold tracking-tight cursor-pointer whitespace-nowrap"
          >
            Tariq <span className={accent.text}>AI</span>
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-md hover:bg-neutral-200 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-3">
          <button
            onClick={startNewChat}
            className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium cursor-pointer transition ${accent.solid}`}
          >
            <Plus size={16} />
            <span>{lang === 'bn' ? 'নতুন চ্যাট' : 'New Chat'}</span>
          </button>
        </div>

        <nav className="px-2.5 pb-2 space-y-0.5 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => navigate('chat')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
              view === 'chat'
                ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium'
                : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-700 dark:text-neutral-300'
            }`}
          >
            <MessageSquare size={16} className={view === 'chat' ? accent.text : 'opacity-70'} />
            <span>{lang === 'bn' ? 'চ্যাট' : 'Chat'}</span>
          </button>

          {config.features.ecommerceHub && (
            <button
              onClick={() => navigate('ecommerce')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
                view === 'ecommerce'
                  ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium'
                  : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <ShoppingBag size={16} className={view === 'ecommerce' ? accent.text : 'opacity-70'} />
              <span>{lang === 'bn' ? 'ই-কমার্স ও অ্যাড' : 'E-Commerce & Ads'}</span>
            </button>
          )}

          {config.features.skillsLibrary && (
            <button
              onClick={() => navigate('skills')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
                view === 'skills'
                  ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium'
                  : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <Sparkles size={16} className={view === 'skills' ? accent.text : 'opacity-70'} />
              <span>{lang === 'bn' ? 'এজেন্ট ও স্কিল' : 'Agents & Skills'}</span>
            </button>
          )}

          <button
            onClick={() => navigate('ideas')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
              view === 'ideas'
                ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium'
                : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-700 dark:text-neutral-300'
            }`}
          >
            <Lightbulb size={16} className={view === 'ideas' ? accent.text : 'opacity-70'} />
            <span>{lang === 'bn' ? 'আইডিয়া মেশিন' : 'Idea Machine'}</span>
          </button>

          <button
            onClick={() => navigate('knowledge')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
              view === 'knowledge'
                ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium'
                : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-700 dark:text-neutral-300'
            }`}
          >
            <BookOpen size={16} className={view === 'knowledge' ? accent.text : 'opacity-70'} />
            <span>{lang === 'bn' ? 'নলেজ বেস' : 'Knowledge Base'}</span>
          </button>

          <button
            onClick={() => navigate('lookouts')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
              view === 'lookouts'
                ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium'
                : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-700 dark:text-neutral-300'
            }`}
          >
            <Bell size={16} className={view === 'lookouts' ? accent.text : 'opacity-70'} />
            <span>{lang === 'bn' ? 'লুকআউটস' : 'Lookouts'}</span>
          </button>

          {config.features.mcpHub && (
            <button
              onClick={() => navigate('mcp')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
                view === 'mcp'
                  ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium'
                  : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <Plug size={16} className={view === 'mcp' ? accent.text : 'opacity-70'} />
              <span>{lang === 'bn' ? 'MCP ও টুলস' : 'MCP & Tools'}</span>
            </button>
          )}

          {(isAdmin || import.meta.env.DEV) && (
            <button
              onClick={() => navigate('admin')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
                view === 'admin'
                  ? 'bg-neutral-200/80 dark:bg-neutral-800 font-medium'
                  : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <Shield size={16} className={accent.text} />
              <span>{lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}</span>
            </button>
          )}
        </nav>

        {/* Search, Folders & History */}
        <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-2.5">
          {user && (
            <>
              {/* Search input */}
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  placeholder={lang === 'bn' ? 'চ্যাট খুঁজুন...' : 'Search chats...'}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg text-xs bg-white/80 dark:bg-[#181f1d] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
              </div>

              {/* Folders filter */}
              <div className="space-y-1">
                <div className="flex items-center justify-between px-1.5">
                  <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    {lang === 'bn' ? 'ফোল্ডার' : 'Folders'}
                  </span>
                  <button
                    onClick={() => setCreatingFolder((v) => !v)}
                    className="p-0.5 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                    title={lang === 'bn' ? 'নতুন ফোল্ডার' : 'New folder'}
                  >
                    <FolderPlus size={13} />
                  </button>
                </div>

                {creatingFolder && (
                  <form onSubmit={handleCreateFolder} className="flex gap-1 px-1">
                    <input
                      autoFocus
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder={lang === 'bn' ? 'ফোল্ডারের নাম' : 'Folder name'}
                      className="flex-1 min-w-0 px-2 py-1 rounded text-xs bg-white dark:bg-[#181f1d] border border-neutral-300 dark:border-neutral-700 outline-none"
                    />
                    <button
                      type="submit"
                      className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${accent.solid}`}
                    >
                      +
                    </button>
                  </form>
                )}

                {folders.length > 0 && (
                  <div className="space-y-0.5">
                    <button
                      onClick={() => setActiveFolderId(null)}
                      className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-xs cursor-pointer ${
                        activeFolderId === null
                          ? 'bg-neutral-200/70 dark:bg-neutral-800 font-medium'
                          : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/40 dark:hover:bg-neutral-800/40'
                      }`}
                    >
                      <Folder size={12} />
                      <span>{lang === 'bn' ? 'সব চ্যাট' : 'All Chats'}</span>
                    </button>
                    {folders.map((f) => (
                      <div
                        key={f.id}
                        onClick={() => setActiveFolderId(f.id)}
                        className={`group flex items-center justify-between gap-1 px-2 py-1 rounded-md text-xs cursor-pointer ${
                          activeFolderId === f.id
                            ? 'bg-neutral-200/70 dark:bg-neutral-800 font-medium'
                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/40 dark:hover:bg-neutral-800/40'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Folder size={12} className={accent.text} />
                          <span className="truncate">{f.name}</span>
                        </span>
                        <button
                          onClick={(e) => handleDeleteFolder(f.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-0.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                          aria-label="Delete folder"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {!user ? (
            <div className="space-y-1.5 px-2 pt-1">
              <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {lang === 'bn' ? 'সাম্প্রতিক চ্যাট' : 'Recent Chats'}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {lang === 'bn'
                  ? 'চ্যাট হিস্ট্রি, ফোল্ডার ও মেমরি সেভ রাখতে Google দিয়ে লগইন করুন।'
                  : 'Sign in with Google to save chats, folders, and personal memory.'}
              </p>
            </div>
          ) : filteredChats.length === 0 ? (
            <p className="px-2.5 text-xs text-neutral-500 dark:text-neutral-400">
              {chatSearchQuery
                ? lang === 'bn'
                  ? 'কোনো মিল পাওয়া যায়নি।'
                  : 'No matching chats.'
                : lang === 'bn'
                  ? 'এখনো কোনো পুরনো চ্যাট নেই।'
                  : 'No saved chats yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {pinnedChats.length > 0 && (
                <div className="space-y-0.5">
                  <p className="px-2.5 pb-0.5 text-[10.5px] font-medium text-neutral-500 dark:text-neutral-400">
                    {lang === 'bn' ? 'পিন করা' : 'Pinned'}
                  </p>
                  {pinnedChats.map(renderChatRow)}
                </div>
              )}

              {recentChats.length > 0 && (
                <div className="space-y-0.5">
                  <p className="px-2.5 pb-0.5 text-[10.5px] font-medium text-neutral-500 dark:text-neutral-400">
                    {lang === 'bn' ? 'সাম্প্রতিক' : 'Recent'}
                  </p>
                  {recentChats.map(renderChatRow)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Quota & Account */}
        <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
          <div className="space-y-1.5 px-1">
            <div className="flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400">
              <span>{lang === 'bn' ? 'মেসেজ বাকি' : 'Messages left'}</span>
              <span className="font-data font-medium">
                {quota.remaining} / {quota.limit}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${accent.solid.split(' ')[0]}`}
                style={{ width: `${Math.min(100, (quota.remaining / Math.max(1, quota.limit)) * 100)}%` }}
              />
            </div>
          </div>

          {user ? (
            <button
              onClick={() => setAccountModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-neutral-200/70 dark:hover:bg-neutral-800 text-left cursor-pointer transition"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${accent.soft} ${accent.text}`}>
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">{user.name}</p>
                <p className="text-[10px] font-data text-neutral-500 dark:text-neutral-400 truncate">
                  {user.email}
                </p>
              </div>
            </button>
          ) : (
            <button
              onClick={() => {
                setAuthModalReason('manual');
                setAuthModalOpen(true);
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 cursor-pointer transition"
            >
              <LogIn size={14} />
              <span>{lang === 'bn' ? 'Google দিয়ে লগইন' : 'Sign in with Google'}</span>
            </button>
          )}
          <PWAInstallButton lang={lang} />
          <div className="flex items-center justify-center gap-3 pt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
            <button
              type="button"
              onClick={() => setPrivacyModalOpen(true)}
              className="inline-flex items-center gap-1 hover:underline cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck size={12} />
              <span>{lang === 'bn' ? 'প্রাইভেসি ও ১৮+' : 'Privacy & 18+'}</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setLicenseModalOpen(true)}
              className="inline-flex items-center gap-1 hover:underline cursor-pointer whitespace-nowrap"
            >
              <Scale size={12} />
              <span>{lang === 'bn' ? 'লাইসেন্স' : 'Licenses'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column + Optional Artifact Canvas Drawer */}
      <div className="flex-1 flex min-w-0 h-full overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Clean Top Bar */}
          <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-white/80 dark:bg-[#121715]/80 backdrop-blur-sm shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="md:hidden p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
                aria-label="Open menu"
              >
                <Menu size={19} />
              </button>
              <span className="text-sm font-semibold whitespace-nowrap truncate">
                {view === 'admin'
                  ? lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Console'
                  : view === 'ecommerce'
                    ? lang === 'bn' ? 'ই-কমার্স ও অ্যাড হাব' : 'E-Commerce & Ads'
                    : view === 'ideas'
                      ? lang === 'bn' ? 'আইডিয়া মেশিন' : 'Idea Machine'
                      : view === 'skills'
                        ? lang === 'bn' ? 'এজেন্ট ও স্কিল' : 'Agents & Skills'
                        : view === 'knowledge'
                          ? lang === 'bn' ? 'নলেজ বেস' : 'Knowledge Base'
                          : view === 'lookouts'
                            ? lang === 'bn' ? 'লুকআউটস' : 'Lookouts'
                            : view === 'mcp'
                              ? lang === 'bn' ? 'MCP ও টুলস' : 'MCP & Tools'
                              : activeChatSummary?.title || 'Tariq AI'}
              </span>
              {view === 'chat' && temporaryMode && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap shrink-0">
                  <EyeOff size={12} />
                  <span className="hidden sm:inline">{lang === 'bn' ? 'অস্থায়ী' : 'Temp'}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {view === 'chat' && activeChatId && user && !temporaryMode && (
                <button
                  onClick={() => setShareModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                  title={lang === 'bn' ? 'চ্যাট শেয়ার করুন' : 'Share chat'}
                >
                  <Share2 size={14} />
                  <span className="hidden sm:inline">{lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
                </button>
              )}
              <button
                onClick={() => setMemoryModalOpen(true)}
                className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                title={lang === 'bn' ? 'পার্সোনাল মেমরি' : 'Saved Memory'}
                aria-label="Saved memory"
              >
                <Brain size={16} />
              </button>
              <button
                onClick={() => setIsDark((d) => !d)}
                className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                aria-label="Toggle theme"
              >
                {isDark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <button
                onClick={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn' ? 'EN' : 'বাংলা'}
              </button>
              <button
                onClick={() => setAccountModalOpen(true)}
                className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                aria-label="Account and preferences"
              >
                <UserIcon size={16} />
              </button>
            </div>
          </header>

          {/* Admin notice banner */}
          {noticeText && (
            <div className="px-4 py-2 text-xs text-center bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 shrink-0">
              {noticeText}
            </div>
          )}

          {/* Active View */}
          {!authReady ? (
            <div className="flex-1 flex items-center justify-center text-sm text-neutral-500">
              {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}
            </div>
          ) : view === 'admin' ? (
            isAdmin && user ? (
              <AdminPanel
                lang={lang}
                accent={accent}
                currentUserUid={user.uid}
                onBackToApp={() => navigate('chat')}
                onConfigUpdated={refreshBootstrap}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="max-w-md w-full rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-6 text-center space-y-4">
                  <h2 className="text-lg font-semibold">
                    {lang === 'bn' ? 'শুধু অ্যাডমিনের জন্য সংরক্ষিত' : 'Admin Access Required'}
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    {user
                      ? lang === 'bn'
                        ? 'এই অ্যাকাউন্টে অ্যাডমিন অনুমতি নেই।'
                        : 'Your signed-in account does not have admin permission.'
                      : lang === 'bn'
                        ? 'অ্যাডমিন প্যানেল দেখতে মালিকের Google অ্যাকাউন্ট দিয়ে লগইন করুন।'
                        : 'Sign in with the owner Google account to open the admin console.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {!user && (
                      <button
                        onClick={() => {
                          setAuthModalReason('manual');
                          setAuthModalOpen(true);
                        }}
                        className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${accent.solid}`}
                      >
                        {lang === 'bn' ? 'Google লগইন' : 'Sign In'}
                      </button>
                    )}
                    {import.meta.env.DEV && !isAdmin && (
                      <button
                        onClick={async () => {
                          setDevAdminBypass(true);
                          try {
                            const data = await api.bootstrap();
                            if (data.isAdmin && data.user) {
                              setUser(data.user);
                              setIsAdmin(true);
                              setQuota(data.quota);
                              notify(
                                lang === 'bn'
                                  ? 'Dev Admin Bypass চালু হয়েছে।'
                                  : 'Dev Admin Bypass enabled.'
                              );
                            } else {
                              setDevAdminBypass(false);
                              notify(
                                lang === 'bn'
                                  ? 'Dev bypass চালু করতে DEV_ADMIN_BYPASS=true সেট করে সার্ভার রিস্টার্ট করুন।'
                                  : 'Set DEV_ADMIN_BYPASS=true in server env to enable dev bypass.'
                              );
                            }
                          } catch {
                            setDevAdminBypass(false);
                            notify(
                              lang === 'bn'
                                ? 'সার্ভারের সাথে যোগাযোগ করা যায়নি।'
                                : 'Could not verify dev bypass with server.'
                            );
                          }
                        }}
                        className="px-4 py-2 rounded-lg text-xs font-medium border border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 cursor-pointer"
                      >
                        {lang === 'bn' ? 'Dev Bypass চালু করুন' : 'Enable Dev Bypass'}
                      </button>
                    )}
                    <button
                      onClick={() => navigate('chat')}
                      className="px-4 py-2 rounded-lg text-xs font-medium border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                    >
                      {lang === 'bn' ? 'চ্যাটে ফিরুন' : 'Back to Chat'}
                    </button>
                  </div>
                </div>
              </div>
            )
          ) : view === 'ecommerce' && config.features.ecommerceHub ? (
            <EcommerceHub
              lang={lang}
              accent={accent}
              isLoggedIn={Boolean(user)}
              onRequireLogin={() => {
                setAuthModalReason('limit');
                setAuthModalOpen(true);
              }}
              onQuotaChange={(used, remaining, limit, isGuest) =>
                setQuota((prev) => ({ ...prev, used, remaining, limit, isGuest }))
              }
            />
          ) : view === 'ideas' ? (
            <IdeaMachineView
              lang={lang}
              accent={accent}
              isLoggedIn={Boolean(user)}
              onRequireLogin={() => {
                setAuthModalReason('manual');
                setAuthModalOpen(true);
              }}
              onQuotaChange={(used, remaining, limit, isGuest) =>
                setQuota((prev) => ({ ...prev, used, remaining, limit, isGuest }))
              }
            />
          ) : view === 'skills' && config.features.skillsLibrary ? (
            <SkillsView
              skills={config.skills}
              lang={lang}
              accent={accent}
              onSelectSkill={handleSelectSkill}
            />
          ) : view === 'knowledge' ? (
            <KnowledgeBaseView
              isLoggedIn={Boolean(user)}
              lang={lang}
              accent={accent}
              onOpenLogin={() => {
                setAuthModalReason('manual');
                setAuthModalOpen(true);
              }}
            />
          ) : view === 'lookouts' ? (
            <LookoutsView
              isLoggedIn={Boolean(user)}
              lang={lang}
              accent={accent}
              onOpenLogin={() => {
                setAuthModalReason('manual');
                setAuthModalOpen(true);
              }}
              onQuotaChange={setQuota}
            />
          ) : view === 'mcp' && config.features.mcpHub ? (
            <McpHubView
              features={config.features}
              isAdmin={isAdmin}
              lang={lang}
              accent={accent}
              onOpenChatTool={handleOpenChatTool}
            />
          ) : (
            <ChatView
              messages={messages}
              input={input}
              attachments={attachments}
              isStreaming={isStreaming}
              isProMode={config.features.proModeEnabled}
              features={config.features}
              models={config.models.length > 0 ? config.models : DEFAULT_CONFIG.models}
              selectedMode={selectedMode}
              activeAgent={activeAgent}
              webSearchEnabled={webSearchEnabled}
              searchScope={searchScope}
              imageGenMode={imageGenMode}
              imageAspectRatio={imageAspectRatio}
              compareMode={compareMode}
              temporaryMode={temporaryMode}
              quota={quota}
              isLoggedIn={Boolean(user)}
              lang={lang}
              accent={accent}
              onInputChange={setInput}
              onAddAttachments={(files) => setAttachments((prev) => [...prev, ...files].slice(0, 4))}
              onRemoveAttachment={(id) => setAttachments((prev) => prev.filter((a) => a.id !== id))}
              onModeChange={(mode) => {
                setImageGenMode(false);
                setSelectedMode(mode);
                if (mode === 'search' || mode === 'research') {
                  setWebSearchEnabled(true);
                }
              }}
              onToggleWebSearch={() => {
                setWebSearchEnabled((v) => {
                  const next = !v;
                  if (!next && (selectedMode === 'search' || selectedMode === 'research')) {
                    setSelectedMode('auto');
                  }
                  return next;
                });
              }}
              onChangeSearchScope={setSearchScope}
              onToggleImageGen={() => {
                setImageGenMode((v) => {
                  const next = !v;
                  if (next) setCompareMode(false);
                  return next;
                });
              }}
              onChangeImageAspect={setImageAspectRatio}
              onToggleCompareMode={() => {
                setCompareMode((v) => {
                  const next = !v;
                  if (next) setImageGenMode(false);
                  return next;
                });
              }}
              onToggleTemporary={() => {
                setTemporaryMode((v) => {
                  const next = !v;
                  if (next) {
                    setActiveChatId(undefined);
                    setMessages([]);
                  }
                  return next;
                });
              }}
              onClearAgent={() => setActiveAgent(null)}
              onSend={(t, m) => handleSend(t, m)}
              onStop={handleStop}
              onRegenerate={handleRegenerate}
              onFeedback={handleFeedback}
              onQuotaUpdate={setQuota}
              onReportMessage={async (msgId, snippet) => {
                try {
                  await api.submitReport({
                    chatId: activeChatId || null,
                    messageId: msgId,
                    reason: lang === 'bn' ? 'ইউজার ফ্ল্যাগ করেছেন' : 'Flagged by user',
                    snippet: snippet.slice(0, 380),
                  });
                  notify(
                    lang === 'bn'
                      ? 'রিপোর্টটি অ্যাডমিনের কাছে পাঠানো হয়েছে।'
                      : 'Report sent to admin review.'
                  );
                } catch {
                  notify(lang === 'bn' ? 'রিপোর্ট পাঠানো যায়নি।' : 'Could not submit report.');
                }
              }}
              onBranchMessage={handleBranchMessage}
              onOpenArtifact={setActiveArtifact}
              onOpenLogin={() => {
                setAuthModalReason('manual');
                setAuthModalOpen(true);
              }}
              onOpenEcommerce={() => navigate('ecommerce')}
            />
          )}
        </div>

        {/* Sandboxed Live Preview / Code Canvas Drawer */}
        {config.features.artifactsCanvas && (
          <ArtifactDrawer
            artifact={activeArtifact}
            lang={lang}
            accent={accent}
            onClose={() => setActiveArtifact(null)}
          />
        )}
      </div>

      {/* Modals */}
      <MemoryModal
        open={memoryModalOpen}
        isLoggedIn={Boolean(user)}
        lang={lang}
        accent={accent}
        onClose={() => setMemoryModalOpen(false)}
        onOpenLogin={() => {
          setAuthModalReason('manual');
          setAuthModalOpen(true);
        }}
      />

      <ShareModal
        open={shareModalOpen}
        chatId={activeChatId}
        existingShareId={activeChatSummary?.shareId}
        lang={lang}
        accent={accent}
        onClose={() => setShareModalOpen(false)}
        onShareChanged={(shareId) => {
          if (activeChatId) {
            setChats((prev) =>
              prev.map((c) => (c.id === activeChatId ? { ...c, shareId } : c))
            );
          }
        }}
      />

      <AuthModal
        open={authModalOpen}
        reason={authModalReason}
        guestLimit={config.guestDailyLimit}
        userLimit={config.userDailyLimit}
        userImageLimit={config.userDailyImageLimit}
        lang={lang}
        accent={accent}
        onClose={() => setAuthModalOpen(false)}
        onGoogleLogin={handleGoogleLogin}
      />

      <PrivacyModal
        open={privacyModalOpen}
        lang={lang}
        onClose={() => setPrivacyModalOpen(false)}
      />

      <LicenseModal
        open={licenseModalOpen}
        lang={lang}
        onClose={() => setLicenseModalOpen(false)}
      />

      <OfflineIndicator lang={lang} />

      <AccountModal
        open={accountModalOpen}
        user={user}
        quota={quota}
        lang={lang}
        isDark={isDark}
        accentColor={accentColor}
        accent={accent}
        onClose={() => setAccountModalOpen(false)}
        onToggleTheme={setIsDark}
        onChangeAccent={setAccentColor}
        onChangeLang={setLang}
        onExportChats={handleExportChats}
        onImportChats={handleImportChats}
        onSignOut={handleSignOut}
        onOpenLogin={() => {
          setAuthModalReason('manual');
          setAuthModalOpen(true);
        }}
        onOpenMemory={() => setMemoryModalOpen(true)}
        onOpenPrivacy={() => setPrivacyModalOpen(true)}
        onDeleteAccount={async () => {
          await api.deleteAccount();
          await handleSignOut();
          notify(
            lang === 'bn'
              ? 'আপনার অ্যাকাউন্ট ও সব ডেটা মুছে ফেলা হয়েছে।'
              : 'Your account and data have been permanently deleted.'
          );
        }}
        onOpenAdmin={isAdmin ? () => navigate('admin') : undefined}
      />
    </div>
  );
}
