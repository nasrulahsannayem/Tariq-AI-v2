import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Upload, Plus, Trash2, FileText, LogIn } from 'lucide-react';
import { api } from '../api';
import type { KnowledgeDoc, Lang } from '../types';
import type { AccentTheme } from '../theme';

interface KnowledgeBaseViewProps {
  isLoggedIn: boolean;
  lang: Lang;
  accent: AccentTheme;
  onOpenLogin: () => void;
}

export function KnowledgeBaseView({
  isLoggedIn,
  lang,
  accent,
  onOpenLogin,
}: KnowledgeBaseViewProps) {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocs = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    try {
      const res = await api.listKnowledge();
      setDocs(res.docs);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);

    if (file.size > 512 * 1024) {
      setError(lang === 'bn' ? 'ফাইলটি ৫১২ KB-এর কম হতে হবে।' : 'File must be under 512 KB.');
      return;
    }

    const okExt = /\.(txt|md|csv|json|log)$/i.test(file.name);
    if (!okExt && !file.type.startsWith('text/')) {
      setError(
        lang === 'bn'
          ? 'নলেজ বেসে .txt, .md, .csv বা টেক্সট ফাইল যুক্ত করুন (PDF চ্যাটে সরাসরি আপলোড করুন)।'
          : 'Upload .txt, .md, .csv, or plain text files here (PDFs can be attached directly in chat).'
      );
      return;
    }

    try {
      const text = await file.text();
      setTitle(file.name.replace(/\.[^.]+$/, ''));
      setFileName(file.name);
      setContent(text.slice(0, 24000));
      setAdding(true);
    } catch {
      setError(lang === 'bn' ? 'ফাইলটি পড়া যায়নি।' : 'Could not read the file.');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await api.addKnowledge({
        title: title.trim(),
        content: content.trim(),
        fileName,
      });
      setDocs((prev) => [res.doc, ...prev]);
      setTitle('');
      setContent('');
      setFileName(undefined);
      setAdding(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save document.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (doc: KnowledgeDoc) => {
    try {
      const res = await api.updateKnowledge(doc.id, { enabled: !doc.enabled });
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? res.doc : d)));
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteKnowledge(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <BookOpen size={22} className={accent.text} />
              <span>{lang === 'bn' ? 'নলেজ বেস (Knowledge Base)' : 'Knowledge Base'}</span>
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {lang === 'bn'
                ? 'ব্যবসার FAQ, প্রোডাক্ট লিস্ট বা রেফারেন্স নোট এখানে সেভ রাখুন — সক্রিয় ডকুমেন্টগুলো প্রতিটি চ্যাটে AI নিজেই ব্যবহার করবে।'
                : 'Store product lists, FAQs, or reference notes. Enabled documents are automatically used as context in every chat.'}
            </p>
          </div>

          {isLoggedIn && (
            <div className="flex items-center gap-2 shrink-0 self-start">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv,.json,text/plain,text/markdown"
                className="hidden"
                onChange={handleFilePick}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
              >
                <Upload size={14} />
                <span>{lang === 'bn' ? 'ফাইল আপলোড' : 'Upload File'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileName(undefined);
                  setAdding((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${accent.solid}`}
              >
                <Plus size={14} />
                <span>{lang === 'bn' ? 'নোট যোগ' : 'Add Note'}</span>
              </button>
            </div>
          )}
        </div>

        {!isLoggedIn ? (
          <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-8 text-center space-y-4">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {lang === 'bn'
                ? 'নিজের ব্যক্তিগত নলেজ বেস তৈরি ও সংরক্ষণ করতে Google দিয়ে লগইন করুন।'
                : 'Sign in with Google to save private knowledge documents and business FAQs.'}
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
            {error && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {adding && (
              <form
                onSubmit={handleAdd}
                className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    {lang === 'bn' ? 'নতুন ডকুমেন্ট বা নোট যোগ করুন' : 'New Knowledge Document'}
                  </h3>
                  {fileName && (
                    <span className="text-[11px] font-data text-neutral-500">{fileName}</span>
                  )}
                </div>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'শিরোনাম (যেমন: শপের ডেলিভারি ও রিটার্ন নীতি)' : 'Title (e.g. Store Return Policy)'}
                  className="w-full px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
                <textarea
                  required
                  rows={6}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'আপনার তথ্য, FAQ, প্রোডাক্ট দাম বা ডকুমেন্টের টেক্সট এখানে পেস্ট করুন...'
                      : 'Paste reference facts, FAQs, pricing tables, or notes here...'
                  }
                  className="w-full px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none resize-y"
                />
                <div className="flex items-center justify-between text-[11px] text-neutral-500">
                  <span className="font-data">{content.length.toLocaleString()} / 24,000 chars</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAdding(false)}
                      className="px-3 py-1.5 rounded-lg text-xs border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className={`px-4 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50 ${accent.solid}`}
                    >
                      {saving ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Document')}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {loading ? (
              <p className="text-xs text-neutral-500 text-center py-8">
                {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading documents...'}
              </p>
            ) : docs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 p-10 text-center space-y-2">
                <FileText size={24} className="mx-auto text-neutral-400" />
                <p className="text-sm font-medium">
                  {lang === 'bn' ? 'এখনো কোনো ডকুমেন্ট যোগ করা হয়নি' : 'No knowledge documents yet'}
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
                  {lang === 'bn'
                    ? 'উপরে "নোট যোগ" বা "ফাইল আপলোড" দিয়ে আপনার ব্যবসার তথ্য, প্রাইস লিস্ট বা নিয়মাবলী সংরক্ষণ করুন।'
                    : 'Click Add Note or Upload File to store facts your AI should always know.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {docs.map((doc) => {
                  const isOpen = expandedId === doc.id;
                  return (
                    <div
                      key={doc.id}
                      className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={doc.enabled}
                            onChange={() => handleToggle(doc)}
                            className="mt-1 accent-[#0b6b4f] cursor-pointer"
                          />
                          <div className="min-w-0">
                            <p className={`text-sm font-semibold truncate ${doc.enabled ? '' : 'line-through text-neutral-400'}`}>
                              {doc.title}
                            </p>
                            <p className="text-[11px] font-data text-neutral-500 dark:text-neutral-400">
                              {doc.sizeChars.toLocaleString()} chars
                              {doc.fileName ? ` · ${doc.fileName}` : ''}
                              {' · '}
                              {new Date(doc.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </label>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => setExpandedId(isOpen ? null : doc.id)}
                            className="px-2.5 py-1 rounded-md text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          >
                            {isOpen ? (lang === 'bn' ? 'সংক্ষিপ্ত' : 'Hide') : (lang === 'bn' ? 'দেখুন' : 'View')}
                          </button>
                          <button
                            onClick={() => handleDelete(doc.id)}
                            className="p-1.5 rounded-md text-neutral-400 hover:text-red-600 cursor-pointer"
                            aria-label="Delete document"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      {isOpen && (
                        <pre className="mt-2 p-3 rounded-lg bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 text-xs whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                          {doc.content}
                        </pre>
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
