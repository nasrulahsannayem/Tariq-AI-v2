import React, { useEffect, useState, useCallback } from 'react';
import { X, Plus, Trash2, Brain, Pencil, Check } from 'lucide-react';
import { api } from '../api';
import type { Lang, UserMemory } from '../types';
import type { AccentTheme } from '../theme';

interface MemoryModalProps {
  open: boolean;
  isLoggedIn: boolean;
  lang: Lang;
  accent: AccentTheme;
  onClose: () => void;
  onOpenLogin: () => void;
}

export function MemoryModal({
  open,
  isLoggedIn,
  lang,
  accent,
  onClose,
  onOpenLogin,
}: MemoryModalProps) {
  const [memories, setMemories] = useState<UserMemory[]>([]);
  const [loading, setLoading] = useState(false);
  const [newText, setNewText] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const loadMemories = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    try {
      const res = await api.listMemory();
      setMemories(res.memories);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (open && isLoggedIn) {
      loadMemories();
    }
  }, [open, isLoggedIn, loadMemories]);

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim() || saving) return;
    setSaving(true);
    try {
      const res = await api.addMemory(newText.trim());
      setMemories((prev) => [res.memory, ...prev]);
      setNewText('');
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (m: UserMemory) => {
    try {
      const res = await api.updateMemory(m.id, { enabled: !m.enabled });
      setMemories((prev) => prev.map((x) => (x.id === m.id ? res.memory : x)));
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteMemory(id);
      setMemories((prev) => prev.filter((x) => x.id !== id));
    } catch {
      // ignore
    }
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editDraft.trim();
    setEditingId(null);
    if (!trimmed) return;
    try {
      const res = await api.updateMemory(id, { content: trimmed });
      setMemories((prev) => prev.map((x) => (x.id === id ? res.memory : x)));
    } catch {
      // ignore
    }
  };

  const starterNotes =
    lang === 'bn'
      ? [
          'সবসময় সহজ ও সংক্ষিপ্ত বাংলায় উত্তর দাও',
          'আমি ঢাকায় একটি অনলাইন শপ চালাই',
          'ডেলিভারি চার্জ: ঢাকার ভেতরে ৭০৳, বাইরে ১৩০৳',
        ]
      : [
          'Always reply concisely in plain language',
          'I run an online retail shop in Dhaka',
          'Delivery: 70 BDT inside Dhaka, 130 BDT outside',
        ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Brain size={18} className={accent.text} />
            <h2 className="text-base font-semibold">
              {lang === 'bn' ? 'পার্সোনাল মেমরি' : 'Saved Memory'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {lang === 'bn'
              ? 'এখানে যে তথ্য বা পছন্দগুলো সংরক্ষণ করবেন, Tariq AI প্রতিটি উত্তরে তা মনে রেখে আপনার মতো করে উত্তর দেবে। আপনি যেকোনো সময় মুছতে বা বন্ধ করতে পারবেন।'
              : 'Preferences and facts saved here are automatically kept in mind across your chats. You can toggle or delete them anytime.'}
          </p>

          {!isLoggedIn ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-5 text-center space-y-3">
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                {lang === 'bn'
                  ? 'পার্সোনাল মেমরি সেভ রাখতে Google দিয়ে লগইন করুন।'
                  : 'Sign in with Google to save private preferences and memory.'}
              </p>
              <button
                onClick={() => {
                  onClose();
                  onOpenLogin();
                }}
                className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${accent.solid}`}
              >
                {lang === 'bn' ? 'Google দিয়ে লগইন' : 'Sign in with Google'}
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={handleAdd} className="flex gap-2">
                <input
                  type="text"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: আমি ঢাকায় একটি ক্লোথিং অনলাইন শপ চালাই'
                      : 'e.g. I run an online clothing store in Dhaka'
                  }
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
                <button
                  type="submit"
                  disabled={!newText.trim() || saving}
                  className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50 shrink-0 ${accent.solid}`}
                >
                  <Plus size={14} />
                  <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {starterNotes.map((note) => (
                  <button
                    key={note}
                    type="button"
                    onClick={() => setNewText(note)}
                    className="px-2.5 py-1 rounded-md text-[11px] bg-neutral-100 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/80 dark:hover:bg-neutral-700 cursor-pointer transition"
                  >
                    + {note}
                  </button>
                ))}
              </div>

              {loading ? (
                <p className="text-xs text-neutral-500 text-center py-6">
                  {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}
                </p>
              ) : memories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 p-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                  {lang === 'bn'
                    ? 'এখনো কোনো মেমরি বা নলেজ নোট যোগ করা হয়নি। উপরে আপনার ব্যবসা, ডেলিভারি নীতি বা পছন্দের উত্তর শৈলী যোগ করুন।'
                    : 'No saved memories or knowledge notes yet. Add facts about your business, FAQs, or preferred reply style.'}
                </div>
              ) : (
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
                  {memories.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-3 bg-white dark:bg-[#161c1a]"
                    >
                      {editingId === m.id ? (
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <input
                            autoFocus
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(m.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-300 dark:border-neutral-700 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(m.id)}
                            className={`p-1.5 rounded-md cursor-pointer ${accent.text}`}
                            aria-label="Save edit"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                            aria-label="Cancel edit"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={m.enabled}
                              onChange={() => handleToggle(m)}
                              className="mt-0.5 accent-[#0b6b4f] cursor-pointer"
                            />
                            <span
                              className={`text-sm leading-snug ${
                                m.enabled ? '' : 'line-through text-neutral-400'
                              }`}
                            >
                              {m.content}
                            </span>
                          </label>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(m.id);
                                setEditDraft(m.content);
                              }}
                              className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100 cursor-pointer"
                              aria-label="Edit memory"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(m.id)}
                              className="p-1.5 rounded-md text-neutral-400 hover:text-red-600 cursor-pointer"
                              aria-label="Delete memory"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
