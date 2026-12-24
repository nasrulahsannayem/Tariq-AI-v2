import React, { useState } from 'react';
import { ArrowRight, Plus, Trash2, X, Search } from 'lucide-react';
import type { Lang, Skill } from '../types';
import type { AccentTheme } from '../theme';

interface SkillsViewProps {
  skills: Skill[];
  lang: Lang;
  accent: AccentTheme;
  onSelectSkill: (skill: Skill) => void;
}

const CUSTOM_AGENTS_KEY = 'tariq-custom-agents';

const CATEGORY_LABELS: Record<Skill['category'], { bn: string; en: string }> = {
  marketing: { bn: 'মার্কেটিং', en: 'Marketing' },
  business: { bn: 'ব্যবসা', en: 'Business' },
  writing: { bn: 'লেখালেখি', en: 'Writing' },
  learning: { bn: 'পড়াশোনা', en: 'Learning' },
  code: { bn: 'কোড', en: 'Code' },
};

function loadCustomAgents(): Skill[] {
  try {
    const raw = localStorage.getItem(CUSTOM_AGENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function SkillsView({ skills, lang, accent, onSelectSkill }: SkillsViewProps) {
  const [filter, setFilter] = useState<'all' | 'custom' | Skill['category']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [customAgents, setCustomAgents] = useState<Skill[]>(() => loadCustomAgents());
  const [creating, setCreating] = useState(false);

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [promptTemplate, setPromptTemplate] = useState('');
  const [category, setCategory] = useState<Skill['category']>('business');

  const saveCustomAgents = (next: Skill[]) => {
    setCustomAgents(next);
    try {
      localStorage.setItem(CUSTOM_AGENTS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage error
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !promptTemplate.trim()) return;
    const item: Skill = {
      id: `custom_${Date.now()}`,
      titleBn: title.trim(),
      titleEn: title.trim(),
      descBn: desc.trim() || (lang === 'bn' ? 'ব্যক্তিগত কাস্টম এজেন্ট' : 'Personal custom agent'),
      descEn: desc.trim() || 'Personal custom agent',
      systemPrompt: systemPrompt.trim() || undefined,
      promptTemplate: promptTemplate.trim(),
      category,
      enabled: true,
      sortOrder: 100 + customAgents.length,
      isCustom: true,
    };
    saveCustomAgents([item, ...customAgents]);
    setTitle('');
    setDesc('');
    setSystemPrompt('');
    setPromptTemplate('');
    setCreating(false);
  };

  const handleDeleteCustom = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    saveCustomAgents(customAgents.filter((a) => a.id !== id));
  };

  const allItems = [...customAgents, ...skills];
  const byCategory =
    filter === 'all'
      ? allItems
      : filter === 'custom'
        ? customAgents
        : allItems.filter((s) => s.category === filter);
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? byCategory.filter(
        (s) =>
          s.titleBn.toLowerCase().includes(q) ||
          s.titleEn.toLowerCase().includes(q) ||
          s.descBn.toLowerCase().includes(q) ||
          s.descEn.toLowerCase().includes(q)
      )
    : byCategory;

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight">
              {lang === 'bn' ? 'এজেন্ট ও স্কিল লাইব্রেরি' : 'Agents & Skills Library'}
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {lang === 'bn'
                ? 'ব্যবসা, মার্কেটিং, লেখালেখি ও কোডের তৈরি সহকারী — অথবা নিজের কাস্টম এজেন্ট বানান।'
                : 'Ready-made AI assistants for business, ads, writing, and coding — or build your own.'}
            </p>
          </div>

          <button
            onClick={() => setCreating((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer shrink-0 self-start whitespace-nowrap ${accent.solid}`}
          >
            {creating ? <X size={14} /> : <Plus size={14} />}
            <span>{creating ? (lang === 'bn' ? 'বাতিল' : 'Cancel') : (lang === 'bn' ? 'নিজের এজেন্ট বানান' : 'Create Agent')}</span>
          </button>
        </div>

        {/* Create Custom Agent Form */}
        {creating && (
          <form
            onSubmit={handleCreate}
            className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold">
              {lang === 'bn' ? 'নতুন কাস্টম এজেন্ট তৈরি করুন' : 'New Custom Agent'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={lang === 'bn' ? 'এজেন্টের নাম' : 'Agent name'}
                className="px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              />
              <input
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder={lang === 'bn' ? 'ছোট বর্ণনা' : 'Short description'}
                className="px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Skill['category'])}
                className="px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {lang === 'bn' ? v.bn : v.en}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'সিস্টেম নির্দেশনা (ঐচ্ছিক, যেমন: সংক্ষিপ্ত ও ভদ্র বাংলায় উত্তর দাও)'
                  : 'Optional system persona instruction'
              }
              className="w-full px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none resize-none"
            />
            <textarea
              required
              rows={2}
              value={promptTemplate}
              onChange={(e) => setPromptTemplate(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'শুরুর প্রম্পট (এজেন্টে ক্লিক করলে চ্যাট বক্সে বসবে)'
                  : 'Starter prompt inserted into chat when selected'
              }
              className="w-full px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none resize-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${accent.solid}`}
              >
                {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Agent'}
              </button>
            </div>
          </form>
        )}

        {/* Filter bar + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-neutral-200/70 dark:bg-neutral-800/80 text-xs overflow-x-auto max-w-full w-fit">
            <button
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                filter === 'all'
                  ? 'bg-white dark:bg-[#161c1a] text-neutral-900 dark:text-neutral-100 shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {lang === 'bn' ? `সবগুলো (${allItems.length})` : `All (${allItems.length})`}
            </button>
            {customAgents.length > 0 && (
              <button
                onClick={() => setFilter('custom')}
                className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                  filter === 'custom'
                    ? 'bg-white dark:bg-[#161c1a] text-neutral-900 dark:text-neutral-100 shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {lang === 'bn' ? `আমার এজেন্ট (${customAgents.length})` : `My Agents (${customAgents.length})`}
              </button>
            )}
            {(Object.keys(CATEGORY_LABELS) as Skill['category'][]).map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                  filter === cat
                    ? 'bg-white dark:bg-[#161c1a] text-neutral-900 dark:text-neutral-100 shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {lang === 'bn' ? CATEGORY_LABELS[cat].bn : CATEGORY_LABELS[cat].en}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64 shrink-0">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'এজেন্ট বা মাস্ক খুঁজুন...' : 'Search agents & masks...'}
              className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 outline-none"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
            {lang === 'bn' ? 'এই বিভাগে কোনো এজেন্ট নেই।' : 'No agents in this category yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((skill) => (
              <div
                key={skill.id}
                onClick={() => onSelectSkill(skill)}
                className={`p-5 rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 ${accent.hoverBorder} text-left transition cursor-pointer group flex flex-col justify-between gap-4`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {lang === 'bn' ? CATEGORY_LABELS[skill.category].bn : CATEGORY_LABELS[skill.category].en}
                      {skill.isCustom ? (lang === 'bn' ? ' · কাস্টম' : ' · Custom') : ''}
                    </p>
                    {skill.isCustom && (
                      <button
                        onClick={(e) => handleDeleteCustom(skill.id, e)}
                        className="p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                        aria-label="Delete custom agent"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <h3 className="text-[15px] font-semibold leading-snug">
                    {lang === 'bn' ? skill.titleBn : skill.titleEn || skill.titleBn}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {lang === 'bn' ? skill.descBn : skill.descEn || skill.descBn}
                  </p>
                </div>
                <div className={`flex items-center gap-1 text-xs font-medium ${accent.text}`}>
                  <span>{lang === 'bn' ? 'এজেন্ট চালু করুন' : 'Launch agent'}</span>
                  <ArrowRight size={13} className="group-hover:translate-x-0.5 transition" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
