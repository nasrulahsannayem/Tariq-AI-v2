import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Plus, Play, Trash2, Pause, ExternalLink, LogIn, RefreshCw } from 'lucide-react';
import { api } from '../api';
import type { Lang, LookoutItem, QuotaStatus, SearchScope } from '../types';
import type { AccentTheme } from '../theme';
import { MarkdownRenderer } from './MarkdownRenderer';

interface LookoutsViewProps {
  isLoggedIn: boolean;
  lang: Lang;
  accent: AccentTheme;
  onOpenLogin: () => void;
  onQuotaChange: (quota: QuotaStatus) => void;
}

const SCOPE_LABELS: Array<{ id: SearchScope; bn: string; en: string }> = [
  { id: 'web', bn: 'ওয়েব', en: 'Web' },
  { id: 'reddit', bn: 'Reddit', en: 'Reddit' },
  { id: 'youtube', bn: 'YouTube', en: 'YouTube' },
  { id: 'academic', bn: 'একাডেমিক', en: 'Academic' },
  { id: 'code', bn: 'কোড', en: 'Code' },
  { id: 'finance', bn: 'অর্থনীতি', en: 'Finance' },
];

export function LookoutsView({
  isLoggedIn,
  lang,
  accent,
  onOpenLogin,
  onQuotaChange,
}: LookoutsViewProps) {
  const [lookouts, setLookouts] = useState<LookoutItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState('');
  const [scope, setScope] = useState<SearchScope>('web');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [creating, setCreating] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadLookouts = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    try {
      const res = await api.listLookouts();
      setLookouts(res.lookouts);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    loadLookouts();
  }, [loadLookouts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await api.createLookout({ topic: topic.trim(), scope, frequency });
      setLookouts((prev) => [res.lookout, ...prev]);
      setTopic('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create lookout.');
    } finally {
      setCreating(false);
    }
  };

  const handleRunNow = async (item: LookoutItem) => {
    if (runningId) return;
    setRunningId(item.id);
    setError(null);
    try {
      const res = await api.runLookout(item.id);
      setLookouts((prev) => prev.map((l) => (l.id === item.id ? res.lookout : l)));
      if (res.quota) onQuotaChange(res.quota);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run briefing.');
    } finally {
      setRunningId(null);
    }
  };

  const handleToggle = async (item: LookoutItem) => {
    try {
      const res = await api.updateLookout(item.id, { enabled: !item.enabled });
      setLookouts((prev) => prev.map((l) => (l.id === item.id ? res.lookout : l)));
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteLookout(id);
      setLookouts((prev) => prev.filter((l) => l.id !== id));
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4 space-y-1">
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Bell size={22} className={accent.text} />
            <span>{lang === 'bn' ? 'শিডিউলড লুকআউটস (Lookouts)' : 'Scheduled Lookouts'}</span>
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {lang === 'bn'
              ? 'গুরুত্বপূর্ণ বিষয় (যেমন: ডলারের রেট, Facebook অ্যাড আপডেট বা প্রতিযোগীর খবর) ট্র্যাক করুন এবং যেকোনো সময় এক ক্লিকে তাজা ব্রিফিং নিন।'
              : 'Track recurring topics across Web, Reddit, YouTube, or Finance and pull cited briefings on demand.'}
          </p>
        </div>

        {!isLoggedIn ? (
          <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-8 text-center space-y-4">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {lang === 'bn'
                ? 'টপিক ট্র্যাক ও ব্রিফিং হিস্ট্রি সংরক্ষণ করতে Google দিয়ে লগইন করুন।'
                : 'Sign in with Google to save tracked topics and briefing history.'}
            </p>
            <button
              onClick={onOpenLogin}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${accent.solid}`}
            >
              <LogIn size={14} />
              <span>{lang === 'bn' ? 'Google দিয়ে লগইন' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <>
            <form
              onSubmit={handleCreate}
              className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: আজকের USD থেকে BDT রেট ও বাজার আপডেট'
                      : 'e.g. Latest Meta Ads policy updates & e-commerce trends'
                  }
                  className="sm:col-span-6 px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as SearchScope)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg text-xs bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                >
                  {SCOPE_LABELS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {lang === 'bn' ? s.bn : s.en}
                    </option>
                  ))}
                </select>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as 'daily' | 'weekly')}
                  className="sm:col-span-2 px-3 py-2 rounded-lg text-xs bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                >
                  <option value="daily">{lang === 'bn' ? 'প্রতিদিন' : 'Daily'}</option>
                  <option value="weekly">{lang === 'bn' ? 'প্রতি সপ্তাহে' : 'Weekly'}</option>
                </select>
                <button
                  type="submit"
                  disabled={creating || !topic.trim()}
                  className={`sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap ${accent.solid}`}
                >
                  <Plus size={14} />
                  <span>{lang === 'bn' ? 'যোগ করুন' : 'Track'}</span>
                </button>
              </div>
            </form>

            {error && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {loading ? (
              <p className="text-xs text-neutral-500 text-center py-8">
                {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading lookouts...'}
              </p>
            ) : lookouts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 p-10 text-center space-y-2">
                <Bell size={24} className="mx-auto text-neutral-400" />
                <p className="text-sm font-medium">
                  {lang === 'bn' ? 'কোনো ট্র্যাক করা টপিক নেই' : 'No tracked lookouts yet'}
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {lang === 'bn'
                    ? 'উপরে একটি বিষয় লিখে যোগ করুন, তারপর "এখনই চালান" বাটনে ক্লিক করে সোর্সসহ ব্রিফিং দেখুন।'
                    : 'Add a topic above, then click Run Now to pull a cited briefing.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {lookouts.map((item) => {
                  const latest = item.runs?.[0];
                  const isRunning = runningId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <h3 className={`text-[15px] font-semibold truncate ${item.enabled ? '' : 'text-neutral-400 line-through'}`}>
                            {item.topic}
                          </h3>
                          <p className="text-[11px] font-data text-neutral-500 dark:text-neutral-400">
                            {item.scope} · {item.frequency === 'daily' ? (lang === 'bn' ? 'প্রতিদিন' : 'Daily') : (lang === 'bn' ? 'প্রতি সপ্তাহে' : 'Weekly')}
                            {item.lastRunAt ? ` · Last: ${new Date(item.lastRunAt).toLocaleString()}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => handleRunNow(item)}
                            disabled={Boolean(runningId)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap ${accent.solid}`}
                          >
                            {isRunning ? <RefreshCw size={12} className="animate-spin" /> : <Play size={12} />}
                            <span>{isRunning ? (lang === 'bn' ? 'চলছে...' : 'Running...') : (lang === 'bn' ? 'এখনই চালান' : 'Run Now')}</span>
                          </button>
                          <button
                            onClick={() => handleToggle(item)}
                            className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                            title={item.enabled ? (lang === 'bn' ? 'বিরতি' : 'Pause') : (lang === 'bn' ? 'চালু' : 'Resume')}
                          >
                            <Pause size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 cursor-pointer"
                            aria-label="Delete lookout"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {latest && (
                        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
                          <MarkdownRenderer text={latest.summary} lang={lang} accent={accent} />
                          {latest.sources && latest.sources.length > 0 && (
                            <div className="flex gap-2 overflow-x-auto pt-1">
                              {latest.sources.map((src, i) => (
                                <a
                                  key={`${src.url}_${i}`}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[11px] font-data text-neutral-600 dark:text-neutral-300 hover:underline whitespace-nowrap shrink-0"
                                >
                                  <span>[{i + 1}] {src.domain || src.title}</span>
                                  <ExternalLink size={10} />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
