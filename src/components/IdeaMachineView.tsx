import React, { useEffect, useState } from 'react';
import { Lightbulb, Sparkles, Trash2, BookmarkPlus, Copy, Check, ArrowRight } from 'lucide-react';
import { api, streamChat } from '../api';
import type { Lang, SavedIdea } from '../types';
import type { AccentTheme } from '../theme';
import { MarkdownRenderer } from './MarkdownRenderer';

interface IdeaMachineViewProps {
  lang: Lang;
  accent: AccentTheme;
  isLoggedIn: boolean;
  onRequireLogin: () => void;
  onQuotaChange: (used: number, remaining: number, limit: number, isGuest: boolean) => void;
}

const CATEGORIES = [
  { id: 'business', bn: 'ব্যবসা', en: 'Business' },
  { id: 'content', bn: 'কনটেন্ট', en: 'Content' },
  { id: 'study', bn: 'পড়াশোনা', en: 'Study' },
  { id: 'video', bn: 'ভিডিও / রিলস', en: 'Video / Reels' },
  { id: 'gift', bn: 'উপহার / ইভেন্ট', en: 'Gift / Event' },
];

export function IdeaMachineView({
  lang,
  accent,
  isLoggedIn,
  onRequireLogin,
  onQuotaChange,
}: IdeaMachineViewProps) {
  const [subTab, setSubTab] = useState<'generate' | 'board'>('generate');
  const [category, setCategory] = useState('business');
  const [audience, setAudience] = useState('');
  const [budget, setBudget] = useState('');
  const [ideasText, setIdeasText] = useState('');
  const [selectedIdea, setSelectedIdea] = useState('');
  const [planText, setPlanText] = useState('');
  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [board, setBoard] = useState<SavedIdea[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const loadBoard = async () => {
    if (!isLoggedIn) {
      setBoard([]);
      return;
    }
    setLoadingBoard(true);
    try {
      const res = await api.listIdeas();
      setBoard(res.ideas);
    } catch {
      // ignore
    } finally {
      setLoadingBoard(false);
    }
  };

  useEffect(() => {
    loadBoard();
  }, [isLoggedIn]);

  const activeCategoryLabel =
    CATEGORIES.find((c) => c.id === category)?.[lang === 'bn' ? 'bn' : 'en'] || category;

  const handleGenerateTenIdeas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loadingIdeas) return;
    setLoadingIdeas(true);
    setIdeasText('');
    setPlanText('');
    setError(null);

    const prompt =
      lang === 'bn'
        ? `আইডিয়া মেশিন মোড। নিচের ৩টি তথ্যের ভিত্তিতে বাস্তবসম্মত ও কার্যকর ১০টি আইডিয়া বাংলায় নম্বর দিয়ে লিখে দাও। প্রতিটির পাশে ১ লাইনে কেন কাজ করবে তা লিখবে।\n১. বিষয়: ${activeCategoryLabel}\n২. কার জন্য: ${audience.trim() || 'সাধারণ দর্শক/ক্রেতা'}\n৩. বাজেট বা সময়: ${budget.trim() || 'কম বাজেট, দ্রুত শুরু'}`
        : `Idea Machine mode. Generate 10 practical, distinct ideas numbered 1-10 based on these 3 answers. Add 1 short line on why each works.\n1. Category: ${activeCategoryLabel}\n2. Audience: ${audience.trim() || 'General audience'}\n3. Budget/Time: ${budget.trim() || 'Low budget, fast start'}`;

    let out = '';
    await streamChat(
      { message: prompt, mode: 'fast', history: [] },
      {
        onChunk: (c) => {
          out += c;
          setIdeasText(out);
        },
        onDone: (info) => {
          setLoadingIdeas(false);
          if (info.quota) {
            onQuotaChange(info.quota.used, info.quota.remaining, info.quota.limit, info.quota.isGuest);
          }
        },
        onError: (msg, code, q) => {
          setLoadingIdeas(false);
          if (q) onQuotaChange(q.used, q.remaining, q.limit, q.isGuest);
          if (code === 'login_required') onRequireLogin();
          else setError(msg);
        },
      }
    );
  };

  const handleBuildSevenDayPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIdea.trim() || loadingPlan) return;
    setLoadingPlan(true);
    setPlanText('');
    setError(null);

    const prompt =
      lang === 'bn'
        ? `নিচের পছন্দের আইডিয়াটির জন্য বাস্তবসম্মত বিশ্লেষণ ও ৭ দিনের কাজের তালিকা বাংলায় লিখে দাও:\nআইডিয়া: ${selectedIdea.trim()}\nবিষয়: ${activeCategoryLabel}\nকার জন্য: ${audience.trim() || 'সাধারণ দর্শক'}\nবাজেট/সময়: ${budget.trim() || 'উল্লেখ নেই'}\n\nযা থাকবে:\n১. সম্ভাব্য দুর্বল দিক ও ঝুঁকি (৩টি)\n২. আনুমানিক শুরুর খরচ বা সময়\n৩. ৭ দিনের ধাপে ধাপে কাজের তালিকা (দিন ১ থেকে দিন ৭)\n৪. প্রথম সাফল্য মাপার সহজ উপায়`
        : `Create an honest critique and 7-day execution plan for this chosen idea:\nIdea: ${selectedIdea.trim()}\nCategory: ${activeCategoryLabel}\nAudience: ${audience.trim() || 'General'}\nBudget/Time: ${budget.trim() || 'Not specified'}\n\nInclude:\n1. Top 3 risks or weaknesses\n2. Realistic starting cost or time\n3. Day-by-day 7-day action plan\n4. Simple metric to validate early`;

    let out = '';
    await streamChat(
      { message: prompt, mode: 'deep', history: [] },
      {
        onChunk: (c) => {
          out += c;
          setPlanText(out);
        },
        onDone: (info) => {
          setLoadingPlan(false);
          if (info.quota) {
            onQuotaChange(info.quota.used, info.quota.remaining, info.quota.limit, info.quota.isGuest);
          }
        },
        onError: (msg, code, q) => {
          setLoadingPlan(false);
          if (q) onQuotaChange(q.used, q.remaining, q.limit, q.isGuest);
          if (code === 'login_required') onRequireLogin();
          else setError(msg);
        },
      }
    );
  };

  const handleSaveToBoard = async () => {
    if (!isLoggedIn) {
      onRequireLogin();
      return;
    }
    const title = selectedIdea.trim() || `${activeCategoryLabel} আইডিয়া`;
    try {
      const res = await api.addIdea({
        title,
        category,
        audience,
        budget,
        details: planText || ideasText,
      });
      setBoard((prev) => [res.idea, ...prev]);
      setSavedNotice(lang === 'bn' ? 'আইডিয়া বোর্ডে সেভ হয়েছে।' : 'Saved to your Idea Board.');
      setTimeout(() => setSavedNotice(null), 2600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save idea.');
    }
  };

  const handleStatusChange = async (id: string, status: 'thinking' | 'doing' | 'done') => {
    try {
      const res = await api.updateIdea(id, { status });
      setBoard((prev) => prev.map((x) => (x.id === id ? res.idea : x)));
    } catch {
      // ignore
    }
  };

  const handleDeleteIdea = async (id: string) => {
    try {
      await api.deleteIdea(id);
      setBoard((prev) => prev.filter((x) => x.id !== id));
    } catch {
      // ignore
    }
  };

  const statusLabel = (s: SavedIdea['status']) => {
    if (s === 'thinking') return lang === 'bn' ? 'ভাবছি' : 'Thinking';
    if (s === 'doing') return lang === 'bn' ? 'করছি' : 'In Progress';
    return lang === 'bn' ? 'শেষ' : 'Done';
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Lightbulb size={22} className={accent.text} />
              <span>{lang === 'bn' ? 'আইডিয়া মেশিন' : 'Idea Machine'}</span>
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {lang === 'bn'
                ? '৩টি প্রশ্নের উত্তর দিন → ১০টি আইডিয়া নিন → পছন্দের আইডিয়ার ৭ দিনের প্ল্যান ও বোর্ডে সেভ করুন।'
                : 'Answer 3 quick prompts → get 10 ideas → build a 7-day plan & track it on your board.'}
            </p>
          </div>

          <div className="inline-flex p-1 rounded-lg bg-neutral-200/70 dark:bg-neutral-800/80 text-xs shrink-0 self-start">
            <button
              onClick={() => setSubTab('generate')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer transition ${
                subTab === 'generate'
                  ? 'bg-white dark:bg-[#161c1a] text-neutral-900 dark:text-neutral-100 shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {lang === 'bn' ? 'আইডিয়া তৈরি' : 'Generate'}
            </button>
            <button
              onClick={() => setSubTab('board')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer transition ${
                subTab === 'board'
                  ? 'bg-white dark:bg-[#161c1a] text-neutral-900 dark:text-neutral-100 shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {lang === 'bn' ? `আইডিয়া বোর্ড (${board.length})` : `Idea Board (${board.length})`}
            </button>
          </div>
        </div>

        {savedNotice && (
          <p className="text-xs px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300">
            {savedNotice}
          </p>
        )}

        {error && (
          <p className="text-xs px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400">
            {error}
          </p>
        )}

        {subTab === 'generate' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <form
                onSubmit={handleGenerateTenIdeas}
                className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-4"
              >
                <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  {lang === 'bn' ? 'ধাপ ১ · ৩টি সহজ প্রশ্ন' : 'Step 1 · 3 quick prompts'}
                </p>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    {lang === 'bn' ? 'কী নিয়ে আইডিয়া চান?' : 'What topic do you need ideas for?'}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategory(c.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer transition ${
                          category === c.id
                            ? `${accent.border} ${accent.soft} ${accent.text} font-medium`
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {lang === 'bn' ? c.bn : c.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    {lang === 'bn' ? 'কার জন্য?' : 'Who is it for?'}
                  </label>
                  <input
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: বিশ্ববিদ্যালয়ের ছাত্র / অনলাইন ক্রেতা / নতুন উদ্যোক্তা'
                        : 'e.g. university students, local shoppers, beginners'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    {lang === 'bn' ? 'বাজেট বা সময় কত?' : 'Budget or time available'}
                  </label>
                  <input
                    type="text"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'যেমন: ৫,০০০ টাকা · দিনে ১ ঘণ্টা' : 'e.g. $50 · 1 hour/day'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loadingIdeas}
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50 ${accent.solid}`}
                >
                  <Sparkles size={15} />
                  <span>
                    {loadingIdeas
                      ? lang === 'bn' ? '১০টি আইডিয়া তৈরি হচ্ছে...' : 'Generating 10 ideas...'
                      : lang === 'bn' ? '১০টি আইডিয়া তৈরি করুন' : 'Generate 10 Ideas'}
                  </span>
                </button>
              </form>

              <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 min-h-[280px] flex flex-col">
                <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2.5 mb-3">
                  <span className="text-sm font-semibold">
                    {lang === 'bn' ? 'প্রস্তাবিত ১০টি আইডিয়া' : '10 Generated Ideas'}
                  </span>
                  {ideasText && (
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(ideasText);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1600);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      {copied ? <Check size={13} className={accent.text} /> : <Copy size={13} />}
                      <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                {ideasText ? (
                  <div className="text-sm flex-1">
                    <MarkdownRenderer text={ideasText} lang={lang} accent={accent} />
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-center text-sm text-neutral-500 dark:text-neutral-400 px-4">
                    {lang === 'bn'
                      ? 'বাঁ পাশের ৩টি প্রশ্ন পূরণ করলে দ্রুত সস্তা মডেলে ১০টি আইডিয়া তৈরি হবে।'
                      : 'Fill out the 3 prompts to brainstorm 10 ideas using the fast model.'}
                  </div>
                )}
              </div>
            </div>

            {/* Step 2: Validate chosen idea + 7-day plan */}
            <form
              onSubmit={handleBuildSevenDayPlan}
              className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  {lang === 'bn'
                    ? 'ধাপ ২ · পছন্দের আইডিয়ার ঝুঁকি, খরচ ও ৭ দিনের প্ল্যান'
                    : 'Step 2 · Critique, cost & 7-day plan for your favorite idea'}
                </p>
                {(planText || ideasText || selectedIdea.trim()) && (
                  <button
                    type="button"
                    onClick={handleSaveToBoard}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer self-start"
                  >
                    <BookmarkPlus size={14} className={accent.text} />
                    <span>{lang === 'bn' ? 'বোর্ডে সেভ করুন' : 'Save to Board'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={selectedIdea}
                  onChange={(e) => setSelectedIdea(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'উপরের তালিকা থেকে পছন্দের আইডিয়াটি এখানে লিখুন বা পেস্ট করুন...'
                      : 'Paste your favorite idea here to get risks & a 7-day plan...'
                  }
                  className="flex-1 px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
                <button
                  type="submit"
                  disabled={loadingPlan || !selectedIdea.trim()}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap ${accent.solid}`}
                >
                  <span>
                    {loadingPlan
                      ? lang === 'bn' ? 'প্ল্যান হচ্ছে...' : 'Planning...'
                      : lang === 'bn' ? '৭ দিনের প্ল্যান বানান' : 'Build 7-Day Plan'}
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {planText && (
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 text-sm">
                  <MarkdownRenderer text={planText} lang={lang} accent={accent} />
                </div>
              )}
            </form>
          </div>
        ) : !isLoggedIn ? (
          <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-8 text-center space-y-3">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {lang === 'bn'
                ? 'আপনার আইডিয়া বোর্ড সংরক্ষণ ও দেখতে Google দিয়ে লগইন করুন।'
                : 'Sign in with Google to save and track your Idea Board.'}
            </p>
            <button
              onClick={onRequireLogin}
              className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${accent.solid}`}
            >
              {lang === 'bn' ? 'Google লগইন' : 'Sign In'}
            </button>
          </div>
        ) : loadingBoard ? (
          <p className="text-sm text-neutral-500">{lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}</p>
        ) : board.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-8 text-center text-sm text-neutral-500">
            {lang === 'bn'
              ? 'এখনো কোনো আইডিয়া সেভ করা হয়নি। "আইডিয়া তৈরি" ট্যাব থেকে সেভ করুন।'
              : 'No saved ideas yet. Generate and save one from the Generate tab.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {board.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-4 space-y-3 flex flex-col"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {item.category}
                      {item.budget ? ` · ${item.budget}` : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteIdea(item.id)}
                    className="p-1.5 rounded text-neutral-400 hover:text-red-600 cursor-pointer shrink-0"
                    aria-label="Delete idea"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {(['thinking', 'doing', 'done'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusChange(item.id, st)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition ${
                        item.status === st
                          ? `${accent.border} ${accent.soft} ${accent.text}`
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {statusLabel(st)}
                    </button>
                  ))}
                </div>

                {item.details && (
                  <div className="text-xs text-neutral-600 dark:text-neutral-300 max-h-40 overflow-y-auto border-t border-neutral-200 dark:border-neutral-800 pt-2">
                    <MarkdownRenderer text={item.details} lang={lang} accent={accent} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
