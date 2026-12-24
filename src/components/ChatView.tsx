import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Square,
  Mic,
  MicOff,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  LogIn,
  Paperclip,
  Globe,
  BookOpen,
  Image as ImageIcon,
  Columns2,
  GitBranch,
  Volume2,
  VolumeX,
  X,
  FileText,
  Download,
  ChevronDown,
  ExternalLink,
  EyeOff,
  ArrowUpRight,
  Compass,
  Lightbulb,
  PenTool,
  Code2,
  Megaphone,
  Search,
  Flag,
  Wand2,
  Wrench,
} from 'lucide-react';
import type {
  AppFeatures,
  ArtifactItem,
  ChatAttachment,
  ChatMessage,
  Lang,
  ModelOption,
  QuotaStatus,
  RouteMode,
  SearchScope,
  Skill,
} from '../types';
import type { AccentTheme } from '../theme';
import { MarkdownRenderer } from './MarkdownRenderer';
import { QuickToolsPanel } from './QuickToolsPanel';

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ChatViewProps {
  messages: ChatMessage[];
  input: string;
  attachments: ChatAttachment[];
  isStreaming: boolean;
  isProMode: boolean;
  features: AppFeatures;
  models: ModelOption[];
  selectedMode: RouteMode;
  activeAgent: Skill | null;
  webSearchEnabled: boolean;
  searchScope: SearchScope;
  imageGenMode: boolean;
  imageAspectRatio: '1:1' | '16:9' | '4:3' | '9:16';
  compareMode: boolean;
  temporaryMode: boolean;
  quota: QuotaStatus;
  isLoggedIn: boolean;
  lang: Lang;
  accent: AccentTheme;
  onInputChange: (val: string) => void;
  onAddAttachments: (files: ChatAttachment[]) => void;
  onRemoveAttachment: (id: string) => void;
  onModeChange: (mode: RouteMode) => void;
  onToggleWebSearch: () => void;
  onChangeSearchScope: (scope: SearchScope) => void;
  onToggleImageGen: () => void;
  onChangeImageAspect: (ar: '1:1' | '16:9' | '4:3' | '9:16') => void;
  onToggleCompareMode: () => void;
  onToggleTemporary: () => void;
  onClearAgent: () => void;
  onSend: (text?: string, overrideMode?: RouteMode) => void;
  onStop: () => void;
  onRegenerate: () => void;
  onFeedback: (msgId: string, feedback: 'up' | 'down') => void;
  onReportMessage?: (msgId: string, snippet: string) => void;
  onBranchMessage: (msgId: string) => void;
  onOpenArtifact: (artifact: ArtifactItem) => void;
  onOpenLogin: () => void;
  onOpenEcommerce: () => void;
  onQuotaUpdate?: (q: QuotaStatus) => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

export function ChatView({
  messages,
  input,
  attachments,
  isStreaming,
  features,
  models,
  selectedMode,
  activeAgent,
  webSearchEnabled,
  searchScope,
  imageGenMode,
  imageAspectRatio,
  compareMode,
  temporaryMode,
  quota,
  isLoggedIn,
  lang,
  accent,
  onInputChange,
  onAddAttachments,
  onRemoveAttachment,
  onModeChange,
  onToggleWebSearch,
  onChangeSearchScope,
  onToggleImageGen,
  onChangeImageAspect,
  onToggleCompareMode,
  onToggleTemporary,
  onClearAgent,
  onSend,
  onStop,
  onRegenerate,
  onFeedback,
  onReportMessage,
  onBranchMessage,
  onOpenArtifact,
  onOpenLogin,
  onOpenEcommerce,
  onQuotaUpdate,
}: ChatViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reportedId, setReportedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [quickToolsOpen, setQuickToolsOpen] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length > 0) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleSpeak = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNotice(
        lang === 'bn'
          ? 'এই ব্রাউজারে অডিও প্লেব্যাক সাপোর্ট নেই।'
          : 'Text-to-speech is not supported in this browser.'
      );
      setTimeout(() => setVoiceNotice(null), 3000);
      return;
    }
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text.replace(/```[\s\S]*?```/g, ' ').replace(/[#*`_>]/g, ' ').slice(0, 1500);
    const utter = new SpeechSynthesisUtterance(clean);
    const hasBangla = /[\u0980-\u09FF]/.test(clean);
    utter.lang = hasBangla ? 'bn-BD' : 'en-US';
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  };

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice(
        lang === 'bn'
          ? 'ভয়েস টাইপিং চালু করতে Chrome বা Edge ব্যবহার করুন।'
          : 'Voice typing requires Chrome or Edge.'
      );
      setTimeout(() => setVoiceNotice(null), 3200);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          onInputChange(input ? `${input} ${transcript}` : transcript);
        }
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNotice(
          lang === 'bn'
            ? 'মাইক্রোফোন অনুমতি দিয়ে আবার চেষ্টা করুন।'
            : 'Please allow microphone access and try again.'
        );
        setTimeout(() => setVoiceNotice(null), 3200);
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (!fileList.length) return;
    setAttachError(null);

    const added: ChatAttachment[] = [];
    for (const file of fileList.slice(0, 4 - attachments.length)) {
      const isPdf = file.type === 'application/pdf';
      const isImg = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type);
      if (!isPdf && !isImg) {
        setAttachError(
          lang === 'bn' ? 'শুধু ছবি (PNG/JPG/WebP) বা PDF আপলোড করা যাবে।' : 'Only images (PNG/JPG/WebP) or PDF files are supported.'
        );
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setAttachError(
          lang === 'bn' ? 'প্রতিটি ফাইল ৫ MB-এর কম হতে হবে।' : 'Each file must be under 5 MB.'
        );
        continue;
      }
      try {
        const base64 = await readFileAsBase64(file);
        added.push({
          id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type,
          size: file.size,
          kind: isPdf ? 'pdf' : 'image',
          dataBase64: base64,
          previewUrl: isImg ? `data:${file.type};base64,${base64}` : undefined,
        });
      } catch {
        setAttachError(lang === 'bn' ? 'ফাইল পড়া যায়নি।' : 'Could not read file.');
      }
    }
    if (added.length > 0) onAddAttachments(added);
  };

  const handleDownloadGeneratedImage = (dataBase64: string, mimeType: string) => {
    const a = document.createElement('a');
    a.href = `data:${mimeType};base64,${dataBase64}`;
    a.download = `tariq-ai-image-${Date.now()}.png`;
    a.click();
  };

  const activeModelObj = models.find((m) => m.id === selectedMode) || models[0];
  const isGuestOut = quota.isGuest && (imageGenMode ? quota.imageRemaining <= 0 : quota.remaining <= 0);

  // Morphic-inspired quick action chips
  const actionButtons = [
    {
      id: 'decide',
      icon: Compass,
      bn: 'সিদ্ধান্ত নিন',
      en: 'Decide',
      mode: 'deep' as RouteMode,
      promptBn: 'আমার দুটি অপশনের মধ্যে কোনটি ভালো হবে তুলনা করে দাও: ',
      promptEn: 'Help me compare two options and decide: ',
    },
    {
      id: 'howto',
      icon: Lightbulb,
      bn: 'কীভাবে করবেন',
      en: 'How-to',
      mode: 'auto' as RouteMode,
      promptBn: 'ধাপে ধাপে সহজ বাংলায় বুঝিয়ে দাও কীভাবে ',
      promptEn: 'Explain step by step how to ',
    },
    {
      id: 'create',
      icon: PenTool,
      bn: 'তৈরি করুন',
      en: 'Create',
      mode: 'fast' as RouteMode,
      promptBn: 'আমার অনলাইন শপের জন্য ৩টি আকর্ষণীয় পোস্ট ও ক্যাপশন লিখে দাও। পণ্য: ',
      promptEn: 'Create 3 engaging social captions for my product: ',
    },
    {
      id: 'research',
      icon: Search,
      bn: 'গবেষণা করুন',
      en: 'Research',
      mode: 'research' as RouteMode,
      promptBn: 'সোর্সসহ বিস্তারিত গবেষণা রিপোর্ট দাও: ',
      promptEn: 'Write a structured research report with sources about: ',
    },
    {
      id: 'code',
      icon: Code2,
      bn: 'কোড লিখুন',
      en: 'Code',
      mode: 'deep' as RouteMode,
      promptBn: 'একটি সিঙ্গেল-ফাইল HTML/CSS/JS প্রজেক্ট কোড লিখে দাও যাতে লাইভ প্রিভিউ দেখা যায়: ',
      promptEn: 'Build a clean single-file HTML/CSS/JS live preview for: ',
    },
    {
      id: 'ads',
      icon: Megaphone,
      bn: 'অ্যাড বিশ্লেষণ',
      en: 'Ads',
      mode: 'auto' as RouteMode,
      isEcommerce: true,
    },
  ];

  const starterPrompts =
    lang === 'bn'
      ? [
          { title: 'ফেসবুক অ্যাড কপি ও হুক লিখে দাও', desc: 'অনলাইন বিক্রির জন্য ৩টি পরীক্ষিত কাঠামো', mode: 'fast' as RouteMode },
          { title: 'আজকের ডলার থেকে টাকার রেট কত?', desc: 'সোর্সসহ লাইভ ওয়েব সার্চ উত্তর', mode: 'search' as RouteMode },
          { title: 'একটি ইন্টারঅ্যাকটিভ EMI ক্যালকুলেটর HTML বানাও', desc: 'আর্টিফ্যাক্ট ক্যানভাসে সরাসরি প্রিভিউ', mode: 'deep' as RouteMode },
          { title: 'ইংরেজি ইমেইলকে ভদ্র ও প্রফেশনাল করো', desc: 'ভুল শুধরে সহজ বাংলায় ব্যাখ্যাসহ', mode: 'auto' as RouteMode },
        ]
      : [
          { title: 'Write 3 Facebook ad hooks & captions', desc: 'Conversion-focused copy without hype', mode: 'fast' as RouteMode },
          { title: 'What is today’s USD to BDT exchange rate?', desc: 'Grounded live web search answer', mode: 'search' as RouteMode },
          { title: 'Build an interactive HTML loan calculator', desc: 'Preview live in the Artifacts canvas', mode: 'deep' as RouteMode },
          { title: 'Polish this email into crisp business English', desc: 'Clear tone with grammar notes', mode: 'auto' as RouteMode },
        ];

  const composerElement = (isHero: boolean) => (
    <div className="w-full space-y-2.5">
      {isGuestOut && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs sm:text-sm">
          <span className="text-amber-900 dark:text-amber-200">
            {imageGenMode
              ? lang === 'bn'
                ? 'আজকের ফ্রি ছবি তৈরির সীমা শেষ। চালিয়ে যেতে Google দিয়ে লগইন করুন।'
                : 'Guest image limit reached. Sign in with Google to generate more.'
              : lang === 'bn'
                ? `আজকের ${quota.limit}টি ফ্রি মেসেজ শেষ। চালিয়ে যেতে Google দিয়ে লগইন করুন।`
                : `You've used all ${quota.limit} guest messages today. Sign in with Google to continue.`}
          </span>
          <button
            onClick={onOpenLogin}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap ${accent.solid}`}
          >
            <LogIn size={13} />
            <span>{lang === 'bn' ? 'Google লগইন' : 'Sign In'}</span>
          </button>
        </div>
      )}

      {(voiceNotice || attachError) && (
        <p className="text-xs text-amber-800 dark:text-amber-300 px-1">{attachError || voiceNotice}</p>
      )}

      {/* NextChat-inspired subtle Tool Icon Row above composer */}
      <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
            className="hidden"
            onChange={handleFilePick}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80 transition cursor-pointer whitespace-nowrap"
            title={lang === 'bn' ? 'ছবি বা PDF আপলোড' : 'Attach image or PDF'}
          >
            <Paperclip size={14} />
            <span className="hidden sm:inline">{lang === 'bn' ? 'ফাইল / ছবি' : 'Attach'}</span>
          </button>

          {features.webSearch && !imageGenMode && (
            <button
              type="button"
              onClick={onToggleWebSearch}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer whitespace-nowrap ${
                webSearchEnabled || selectedMode === 'search' || selectedMode === 'research'
                  ? `${accent.soft} ${accent.text} font-medium`
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80'
              }`}
              title={lang === 'bn' ? 'সোর্সসহ ওয়েব সার্চ' : 'Web Search with citations'}
            >
              <Globe size={14} />
              <span>{lang === 'bn' ? 'সার্চ' : 'Search'}</span>
            </button>
          )}

          {features.deepResearch && !imageGenMode && (
            <button
              type="button"
              onClick={() => onModeChange(selectedMode === 'research' ? 'auto' : 'research')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer whitespace-nowrap ${
                selectedMode === 'research'
                  ? `${accent.soft} ${accent.text} font-medium`
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80'
              }`}
              title={lang === 'bn' ? 'ডিপ রিসার্চ রিপোর্ট' : 'Deep Research report'}
            >
              <BookOpen size={14} />
              <span className="hidden sm:inline">{lang === 'bn' ? 'রিসার্চ' : 'Research'}</span>
            </button>
          )}

          {features.imageGeneration && (
            <button
              type="button"
              onClick={onToggleImageGen}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer whitespace-nowrap ${
                imageGenMode
                  ? `${accent.soft} ${accent.text} font-medium`
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80'
              }`}
              title={lang === 'bn' ? 'লেখা থেকে ছবি তৈরি' : 'Generate image'}
            >
              <ImageIcon size={14} />
              <span>{lang === 'bn' ? 'ছবি তৈরি' : 'Image'}</span>
            </button>
          )}

          {features.compareMode && !imageGenMode && (
            <button
              type="button"
              onClick={onToggleCompareMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer whitespace-nowrap ${
                compareMode
                  ? `${accent.soft} ${accent.text} font-medium`
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80'
              }`}
              title={lang === 'bn' ? 'দুই AI-এর উত্তর পাশাপাশি তুলনা' : 'Compare two models side-by-side'}
            >
              <Columns2 size={14} />
              <span className="hidden md:inline">{lang === 'bn' ? 'তুলনা' : 'Compare'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setQuickToolsOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer whitespace-nowrap shrink-0 ${
              quickToolsOpen
                ? `${accent.soft} ${accent.text} font-medium`
                : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80'
            }`}
            title={lang === 'bn' ? 'আবহাওয়া, মুদ্রা ও অনুবাদ টুল' : 'Weather, currency & translate tools'}
          >
            <Wrench size={13} />
            <span className="hidden sm:inline">{lang === 'bn' ? 'টুল' : 'Tools'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTemporary}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer whitespace-nowrap shrink-0 ${
              temporaryMode
                ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-medium'
                : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80'
            }`}
            title={lang === 'bn' ? 'টেম্পোরারি চ্যাট (হিস্ট্রিতে সেভ হবে না)' : 'Temporary chat (not saved)'}
          >
            <EyeOff size={13} />
            <span className="hidden sm:inline">{lang === 'bn' ? 'অস্থায়ী' : 'Temp'}</span>
          </button>
        </div>
      </div>

      <QuickToolsPanel
        open={quickToolsOpen}
        lang={lang}
        accent={accent}
        onClose={() => setQuickToolsOpen(false)}
        onSendToChat={(text) => {
          setQuickToolsOpen(false);
          onSend(text);
        }}
        onQuotaUpdate={onQuotaUpdate}
      />

      {/* Main Scira-inspired Composer Box */}
      <div
        className={`rounded-2xl bg-white dark:bg-[#161c1a] border border-neutral-300/90 dark:border-neutral-700/80 shadow-sm transition ${accent.ring}`}
      >
        {/* Scira-inspired Search Scope Strip (12 Modes) */}
        {(webSearchEnabled || selectedMode === 'search' || selectedMode === 'research') && !imageGenMode && (
          <div className="flex items-center gap-1 px-3 pt-2.5 overflow-x-auto">
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 mr-1 whitespace-nowrap shrink-0">
              {lang === 'bn' ? 'সার্চ স্কোপ:' : 'Focus:'}
            </span>
            {(
              [
                { id: 'web', bn: 'ওয়েব', en: 'Web' },
                { id: 'news', bn: 'খবর', en: 'News' },
                { id: 'youtube', bn: 'YouTube', en: 'YouTube' },
                { id: 'reddit', bn: 'Reddit', en: 'Reddit' },
                { id: 'social', bn: 'সোশ্যাল/X', en: 'Social/X' },
                { id: 'academic', bn: 'একাডেমিক', en: 'Academic' },
                { id: 'code', bn: 'কোড', en: 'Code' },
                { id: 'github', bn: 'GitHub', en: 'GitHub' },
                { id: 'finance', bn: 'অর্থনীতি', en: 'Finance' },
                { id: 'crypto', bn: 'ক্রিপ্টো', en: 'Crypto' },
                { id: 'shopping', bn: 'কেনাকাটা', en: 'Shopping' },
                { id: 'translate', bn: 'অনুবাদ', en: 'Translate' },
              ] as Array<{ id: SearchScope; bn: string; en: string }>
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChangeSearchScope(s.id)}
                className={`px-2 py-1 rounded-md text-[11px] transition cursor-pointer whitespace-nowrap shrink-0 ${
                  searchScope === s.id
                    ? `${accent.soft} ${accent.text} font-semibold`
                    : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {lang === 'bn' ? s.bn : s.en}
              </button>
            ))}
          </div>
        )}

        {/* Active Agent Strip */}
        {activeAgent && (
          <div className="flex items-center justify-between gap-2 px-4 pt-2.5 text-xs">
            <span className="text-neutral-600 dark:text-neutral-300">
              {lang === 'bn' ? 'সক্রিয় এজেন্ট:' : 'Agent:'}{' '}
              <strong className={accent.text}>
                {lang === 'bn' ? activeAgent.titleBn : activeAgent.titleEn || activeAgent.titleBn}
              </strong>
            </span>
            <button
              onClick={onClearAgent}
              className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
              aria-label="Clear agent"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Attachment Preview Strip */}
        {attachments.length > 0 && (
          <div className="flex items-center gap-2 px-4 pt-3 flex-wrap">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative flex items-center gap-2 pr-2 pl-2 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs max-w-[200px]"
              >
                {att.kind === 'image' && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="w-8 h-8 rounded object-cover shrink-0"
                  />
                ) : (
                  <FileText size={16} className={`${accent.text} shrink-0`} />
                )}
                <span className="truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  className="p-0.5 rounded hover:bg-neutral-300/60 dark:hover:bg-neutral-700 cursor-pointer shrink-0"
                  aria-label="Remove file"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (!isStreaming) onSend();
            }
          }}
          placeholder={
            imageGenMode
              ? lang === 'bn'
                ? 'কী ধরনের ছবি তৈরি করতে চান তা বিস্তারিত লিখুন...'
                : 'Describe the image you want to create...'
              : compareMode
                ? lang === 'bn'
                  ? 'দুটি AI মডেলে পাশাপাশি তুলনা করার প্রশ্ন লিখুন...'
                  : 'Ask a question to compare Fast vs Deep side-by-side...'
                : isGuestOut
                  ? lang === 'bn'
                    ? 'আরও মেসেজ করতে Google দিয়ে লগইন করুন...'
                    : 'Sign in with Google to send more messages...'
                  : lang === 'bn'
                    ? 'যেকোনো প্রশ্ন লিখুন, ফাইল যুক্ত করুন বা বলুন...'
                    : 'Ask anything, attach an image/PDF, or search the web...'
          }
          rows={isHero ? 3 : 2}
          className="w-full bg-transparent px-4 pt-3.5 pb-2 text-[14.5px] sm:text-[15px] outline-none resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
        />

        {/* Composer Bottom Controls */}
        <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
          <div className="flex items-center gap-2 min-w-0">
            {imageGenMode ? (
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-[11px]">
                {(['1:1', '16:9', '4:3', '9:16'] as const).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => onChangeImageAspect(ar)}
                    className={`px-2 py-1 rounded-md font-data cursor-pointer transition ${
                      imageAspectRatio === ar
                        ? 'bg-white dark:bg-[#161c1a] text-neutral-900 dark:text-neutral-100 shadow-sm font-semibold'
                        : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>
            ) : (
              <div ref={modelMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setModelMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800/90 hover:bg-neutral-200/80 dark:hover:bg-neutral-700/80 transition cursor-pointer whitespace-nowrap"
                >
                  <span>{lang === 'bn' ? activeModelObj?.labelBn : activeModelObj?.label}</span>
                  <ChevronDown size={13} className="opacity-70" />
                </button>

                {modelMenuOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-72 rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 shadow-xl p-1.5 z-40">
                    <p className="px-2.5 py-1.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      {lang === 'bn' ? 'স্মার্ট রাউটিং ও মডেল বাছাই' : 'Smart Routing & Model'}
                    </p>
                    {models.map((m) => {
                      const active = selectedMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            onModeChange(m.id as RouteMode);
                            setModelMenuOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg transition cursor-pointer space-y-0.5 ${
                            active
                              ? `${accent.soft}`
                              : 'hover:bg-neutral-100 dark:hover:bg-neutral-800/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-semibold ${active ? accent.text : ''}`}>
                              {lang === 'bn' ? m.labelBn : m.label}
                            </span>
                            <span className="text-[10px] font-data text-neutral-500 dark:text-neutral-400">
                              {m.provider}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {lang === 'bn' ? m.descBn : m.descEn}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {compareMode && !imageGenMode && (
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap hidden sm:inline">
                {lang === 'bn' ? 'Fast বনাম Deep' : 'Fast vs Deep'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {input.trim().length > 4 && !isStreaming && !imageGenMode && (
              <button
                type="button"
                onClick={() => {
                  const improved =
                    lang === 'bn'
                      ? `${input.trim()}\n\n(সহজ ও গোছানোভাবে ধাপে ধাপে ব্যাখ্যা করো, বাস্তব উদাহরণ ও মূল পয়েন্টসহ।)`
                      : `${input.trim()}\n\n(Answer clearly in concise structured steps with a practical example.)`;
                  onInputChange(improved);
                  textareaRef.current?.focus();
                }}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                title={lang === 'bn' ? 'প্রশ্নটি আরও ভালো করে সাজান' : 'Refine prompt for better answer'}
              >
                <Wand2 size={13} />
                <span className="hidden sm:inline">{lang === 'bn' ? 'প্রশ্ন গোছান' : 'Refine'}</span>
              </button>
            )}

            {features.voiceTyping && (
              <button
                type="button"
                onClick={toggleVoice}
                className={`p-2 rounded-lg transition cursor-pointer ${
                  listening
                    ? 'bg-red-600 text-white'
                    : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
                aria-label="Voice typing"
                title={lang === 'bn' ? 'বলে লিখুন' : 'Voice typing'}
              >
                {listening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
            )}

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <Square size={12} />
                <span>{lang === 'bn' ? 'থামান' : 'Stop'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSend()}
                disabled={!input.trim() && attachments.length === 0}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${accent.solid}`}
                aria-label="Send message"
              >
                <Send size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Subtle footer quota & disclaimer */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 px-1">
        <span className="truncate">
          {temporaryMode
            ? lang === 'bn'
              ? 'অস্থায়ী চ্যাট চালু — এই আলোচনা হিস্ট্রিতে জমা হবে না।'
              : 'Temporary mode — this chat will not be saved.'
            : lang === 'bn'
              ? 'পাসওয়ার্ড, কার্ড বা এনআইডি নম্বর লিখবেন না · এআই ভুল করতে পারে।'
              : 'Never share passwords, cards, or IDs · AI can make mistakes.'}
        </span>
        <span className="font-data whitespace-nowrap shrink-0">
          {imageGenMode
            ? lang === 'bn'
              ? `ছবি বাকি: ${quota.imageRemaining}/${quota.imageLimit}`
              : `Images: ${quota.imageRemaining}/${quota.imageLimit}`
            : lang === 'bn'
              ? `বাকি: ${quota.remaining}/${quota.limit}`
              : `${quota.remaining}/${quota.limit} left`}
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {messages.length === 0 ? (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-center">
          <div className="w-full max-w-3xl mx-auto space-y-6">
            <div className="text-center space-y-2.5">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                {lang === 'bn'
                  ? 'কী জানতে বা বানাতে চান?'
                  : 'What would you like to know or build?'}
              </h1>
              <p className="text-sm sm:text-[15px] text-neutral-500 dark:text-neutral-400 max-w-xl mx-auto">
                {lang === 'bn'
                  ? 'অটো রাউটিং, সোর্সসহ ওয়েব সার্চ, ছবি ও PDF বিশ্লেষণ, লাইভ কোড আর্টিফ্যাক্ট এবং ব্যবসার টুলস — এক জায়গায়।'
                  : 'Auto routing, cited web search, vision & PDF reading, live code artifacts, and business tools in one calm workspace.'}
              </p>
            </div>

            {composerElement(true)}

            {/* Morphic-inspired Action Buttons */}
            <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
              {actionButtons.map((btn) => {
                const Icon = btn.icon;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => {
                      if (btn.isEcommerce) {
                        onOpenEcommerce();
                        return;
                      }
                      if (btn.mode) onModeChange(btn.mode);
                      onInputChange(lang === 'bn' ? btn.promptBn || '' : btn.promptEn || '');
                      textareaRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-600 text-neutral-700 dark:text-neutral-300 transition cursor-pointer whitespace-nowrap"
                  >
                    <Icon size={13} className="opacity-70" />
                    <span>{lang === 'bn' ? btn.bn : btn.en}</span>
                  </button>
                );
              })}
            </div>

            {/* Clean 2x2 starter suggestions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              {starterPrompts.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => onSend(p.title, p.mode)}
                  className={`p-3.5 rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 ${accent.hoverBorder} text-left transition cursor-pointer group space-y-0.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium truncate">{p.title}</span>
                    <ArrowUpRight size={14} className="text-neutral-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition shrink-0" />
                  </div>
                  <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">{p.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
            {messages.map((msg, idx) => {
              const isLastAssistant =
                msg.role === 'assistant' && idx === messages.length - 1;
              return (
                <div
                  key={msg.id}
                  className={`max-w-3xl mx-auto flex ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={
                      msg.role === 'user'
                        ? `max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-tr-sm px-4 py-3 text-[14.5px] leading-relaxed space-y-2 ${accent.solid}`
                        : 'w-full space-y-2.5'
                    }
                  >
                    {/* User attachments */}
                    {msg.role === 'user' && msg.attachments && msg.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 pb-1">
                        {msg.attachments.map((att) =>
                          att.kind === 'image' && att.previewUrl ? (
                            <img
                              key={att.id}
                              src={att.previewUrl}
                              alt={att.name}
                              className="max-h-40 rounded-lg object-cover border border-white/20"
                            />
                          ) : (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-black/15 text-xs"
                            >
                              <FileText size={13} />
                              <span className="truncate max-w-[160px]">{att.name}</span>
                            </span>
                          )
                        )}
                      </div>
                    )}

                    {msg.role === 'user' && (
                      <div className="whitespace-pre-wrap">{msg.text}</div>
                    )}

                    {/* Assistant message */}
                    {msg.role === 'assistant' && (
                      <>
                        {/* Compare Mode Side-by-Side + Synthesized Verdict (docs/03) */}
                        {msg.compareVariants && msg.compareVariants.length > 0 ? (
                          <div className="space-y-3">
                            {msg.compareSynthesis && (
                              <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-300 dark:border-neutral-700 p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className={`font-semibold ${accent.text}`}>
                                    {lang === 'bn' ? 'মিলিয়ে উত্তর (Synthesis)' : 'Combined Summary (Synthesis)'}
                                  </span>
                                  <span className="text-[11px] text-neutral-500">
                                    {lang === 'bn' ? 'মিল ও অমিলের সারসংক্ষেপ' : 'Agreements & differences'}
                                  </span>
                                </div>
                                <div className="text-sm">
                                  <MarkdownRenderer
                                    text={msg.compareSynthesis}
                                    lang={lang}
                                    accent={accent}
                                    onOpenArtifact={features.artifactsCanvas ? onOpenArtifact : undefined}
                                  />
                                </div>
                              </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {msg.compareVariants.map((variant) => (
                                <div
                                  key={variant.id}
                                  className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-4 space-y-2.5 flex flex-col"
                                >
                                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-200 dark:border-neutral-800">
                                    <span className="text-xs font-semibold">{variant.label}</span>
                                    <span className="text-[11px] font-data text-neutral-500 dark:text-neutral-400">
                                      {variant.model}
                                      {variant.latencyMs ? ` · ${(variant.latencyMs / 1000).toFixed(1)}s` : ''}
                                    </span>
                                  </div>
                                  <div className="flex-1 text-sm">
                                    <MarkdownRenderer
                                      text={variant.text}
                                      lang={lang}
                                      accent={accent}
                                      onOpenArtifact={features.artifactsCanvas ? onOpenArtifact : undefined}
                                    />
                                  </div>
                                  <div className="pt-2 flex items-center justify-end">
                                    <button
                                      onClick={() => handleCopy(variant.id, variant.text)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                                    >
                                      {copiedId === variant.id ? <Check size={12} className={accent.text} /> : <Copy size={12} />}
                                      <span>{copiedId === variant.id ? (lang === 'bn' ? 'কপি' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <>
                            {/* Grounded Web Search Source Cards (Scira / Morphic style) */}
                            {msg.sources && msg.sources.length > 0 && (
                              <div className="space-y-1.5 pb-1">
                                <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                                  {lang === 'bn' ? `সোর্সসমূহ (${msg.sources.length})` : `Sources (${msg.sources.length})`}
                                </p>
                                <div className="flex gap-2 overflow-x-auto pb-1">
                                  {msg.sources.map((src, sIdx) => (
                                    <a
                                      key={`${src.url}_${sIdx}`}
                                      href={src.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="shrink-0 w-52 p-2.5 rounded-lg bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 transition space-y-1"
                                    >
                                      <p className="text-xs font-medium line-clamp-2 leading-snug">
                                        <span className={`font-data mr-1.5 ${accent.text}`}>[{sIdx + 1}]</span>
                                        {src.title}
                                      </p>
                                      <p className="flex items-center gap-1 text-[10.5px] font-data text-neutral-500 dark:text-neutral-400 truncate">
                                        <ExternalLink size={10} className="shrink-0" />
                                        <span className="truncate">{src.domain || src.url}</span>
                                      </p>
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Generated Image Output */}
                            {msg.generatedImage && (
                              <div className="space-y-2">
                                <img
                                  src={`data:${msg.generatedImage.mimeType};base64,${msg.generatedImage.dataBase64}`}
                                  alt={msg.generatedImage.prompt}
                                  className="max-w-md w-full rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-sm"
                                />
                                <div className="flex items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                                  <span className="truncate max-w-xs">{msg.generatedImage.prompt}</span>
                                  <button
                                    onClick={() =>
                                      handleDownloadGeneratedImage(
                                        msg.generatedImage!.dataBase64,
                                        msg.generatedImage!.mimeType
                                      )
                                    }
                                    className={`inline-flex items-center gap-1 font-medium cursor-pointer hover:underline ${accent.text}`}
                                  >
                                    <Download size={13} />
                                    <span>{lang === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Markdown text output */}
                            {msg.text ? (
                              <MarkdownRenderer
                                text={msg.text}
                                lang={lang}
                                accent={accent}
                                onOpenArtifact={features.artifactsCanvas ? onOpenArtifact : undefined}
                              />
                            ) : isLastAssistant && isStreaming ? (
                              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                                {selectedMode === 'research'
                                  ? lang === 'bn'
                                    ? 'ওয়েব তথ্য যাচাই ও রিসার্চ রিপোর্ট তৈরি হচ্ছে...'
                                    : 'Researching sources and compiling report...'
                                  : selectedMode === 'search' || webSearchEnabled
                                    ? lang === 'bn'
                                      ? 'ওয়েব সার্চ করা হচ্ছে...'
                                      : 'Searching live sources...'
                                    : imageGenMode
                                      ? lang === 'bn'
                                        ? 'ছবি তৈরি হচ্ছে...'
                                        : 'Generating image...'
                                      : compareMode
                                        ? lang === 'bn'
                                          ? 'দুটি মডেলের উত্তর আনা হচ্ছে...'
                                          : 'Comparing Fast and Deep responses...'
                                        : lang === 'bn'
                                          ? 'উত্তর লেখা হচ্ছে...'
                                          : 'Writing response...'}
                              </p>
                            ) : null}
                          </>
                        )}

                        {/* Model Attribution + Actions Row beneath every AI reply (per PDF roadmap) */}
                        {(msg.text || msg.generatedImage || msg.compareVariants) &&
                          !(isLastAssistant && isStreaming) && (
                            <div className="flex items-center justify-between gap-2 flex-wrap pt-1.5 text-neutral-500 dark:text-neutral-400">
                              <div className="flex items-center gap-1 flex-wrap">
                                {msg.text && (
                                  <>
                                    <button
                                      onClick={() => handleCopy(msg.id, msg.text)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                                      title={lang === 'bn' ? 'কপি' : 'Copy'}
                                    >
                                      {copiedId === msg.id ? <Check size={13} className={accent.text} /> : <Copy size={13} />}
                                      <span>{copiedId === msg.id ? (lang === 'bn' ? 'কপি' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                                    </button>

                                    <button
                                      onClick={() => handleSpeak(msg.id, msg.text)}
                                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer ${
                                        speakingId === msg.id ? accent.text : ''
                                      }`}
                                      title={lang === 'bn' ? 'শুনে নিন' : 'Listen'}
                                    >
                                      {speakingId === msg.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                                      <span className="hidden sm:inline">
                                        {speakingId === msg.id ? (lang === 'bn' ? 'থামান' : 'Stop') : (lang === 'bn' ? 'শুনুন' : 'Listen')}
                                      </span>
                                    </button>
                                  </>
                                )}

                                {msg.isResearchReport && features.artifactsCanvas && (
                                  <button
                                    onClick={() =>
                                      onOpenArtifact({
                                        id: msg.id,
                                        title: lang === 'bn' ? 'ডিপ রিসার্চ রিপোর্ট' : 'Research Report',
                                        language: 'markdown',
                                        code: msg.text,
                                        type: 'markdown',
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                                  >
                                    <BookOpen size={13} />
                                    <span className="hidden sm:inline">{lang === 'bn' ? 'ক্যানভাস' : 'Canvas'}</span>
                                  </button>
                                )}

                                {isLoggedIn && !temporaryMode && (
                                  <button
                                    onClick={() => onBranchMessage(msg.id)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                                    title={lang === 'bn' ? 'এখান থেকে নতুন শাখায় চ্যাট' : 'Branch chat from here'}
                                  >
                                    <GitBranch size={13} />
                                    <span className="hidden sm:inline">{lang === 'bn' ? 'ব্রাঞ্চ' : 'Branch'}</span>
                                  </button>
                                )}

                                {isLastAssistant && !msg.generatedImage && !msg.compareVariants && (
                                  <button
                                    onClick={onRegenerate}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                                    title={lang === 'bn' ? 'আবার লিখুন' : 'Regenerate'}
                                  >
                                    <RotateCcw size={12} />
                                  </button>
                                )}

                                {isLoggedIn && !temporaryMode && (
                                  <>
                                    <button
                                      onClick={() => onFeedback(msg.id, 'up')}
                                      className={`p-1.5 rounded-md hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer ${
                                        msg.feedback === 'up' ? accent.text : ''
                                      }`}
                                      aria-label="Helpful"
                                    >
                                      <ThumbsUp size={13} />
                                    </button>
                                    <button
                                      onClick={() => onFeedback(msg.id, 'down')}
                                      className={`p-1.5 rounded-md hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer ${
                                        msg.feedback === 'down' ? 'text-red-600 dark:text-red-400' : ''
                                      }`}
                                      aria-label="Not helpful"
                                    >
                                      <ThumbsDown size={13} />
                                    </button>
                                  </>
                                )}
                                {onReportMessage && (
                                  <button
                                    onClick={() => {
                                      onReportMessage(msg.id, msg.text || msg.generatedImage?.prompt || '');
                                      setReportedId(msg.id);
                                      setTimeout(() => setReportedId(null), 2200);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
                                    title={lang === 'bn' ? 'রিপোর্ট করুন' : 'Report response'}
                                  >
                                    <Flag size={12} className={reportedId === msg.id ? 'text-amber-600' : ''} />
                                    <span className="hidden sm:inline">
                                      {reportedId === msg.id
                                        ? lang === 'bn' ? 'পাঠানো হয়েছে' : 'Reported'
                                        : lang === 'bn' ? 'রিপোর্ট' : 'Report'}
                                    </span>
                                  </button>
                                )}

                                {isLastAssistant && !msg.generatedImage && !msg.compareVariants && msg.text && (
                                  <div className="flex items-center gap-1 pl-1">
                                    {[
                                      {
                                        id: 'simple',
                                        bn: 'সহজ',
                                        en: 'Simpler',
                                        promptBn: 'উপরের উত্তরটি একদম সহজ বাংলায় ৩টি ছোট পয়েন্টে বুঝিয়ে বলো।',
                                        promptEn: 'Explain the previous answer simply in 3 short bullet points.',
                                        mode: 'fast' as RouteMode,
                                      },
                                      {
                                        id: 'example',
                                        bn: 'উদাহরণ',
                                        en: 'Example',
                                        promptBn: 'উপরের বিষয়টির ২টি বাস্তব উদাহরণ দাও।',
                                        promptEn: 'Give 2 practical examples of the previous answer.',
                                        mode: 'fast' as RouteMode,
                                      },
                                      {
                                        id: 'detail',
                                        bn: 'বিস্তারিত',
                                        en: 'Deeper',
                                        promptBn: 'উপরের উত্তরটি আরও বিস্তারিত, কাঠামোবদ্ধ ও পেশাদারভাবে ব্যাখ্যা করো।',
                                        promptEn: 'Expand the previous answer with deeper structure and details.',
                                        mode: 'deep' as RouteMode,
                                      },
                                    ].map((chip) => (
                                      <button
                                        key={chip.id}
                                        type="button"
                                        onClick={() => onSend(lang === 'bn' ? chip.promptBn : chip.promptEn, chip.mode)}
                                        className="px-2 py-0.5 rounded-md text-[11px] border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                                      >
                                        {lang === 'bn' ? chip.bn : chip.en}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Clean unboxed Sary-OS route, model & latency attribution */}
                              <div className="text-[11px] font-data text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
                                {msg.routeReason ? `${msg.routeReason} · ` : ''}
                                {msg.model || 'Tariq AI'}
                                {msg.latencyMs ? ` · ${(msg.latencyMs / 1000).toFixed(1)}s` : ''}
                              </div>
                            </div>
                          )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>

          <div className="px-4 sm:px-6 pb-4 pt-2 shrink-0 border-t border-neutral-200/70 dark:border-neutral-800/70 bg-[#f8f9f7] dark:bg-[#0e1211]">
            <div className="max-w-3xl mx-auto">{composerElement(false)}</div>
          </div>
        </>
      )}
    </div>
  );
}
