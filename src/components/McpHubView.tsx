import React, { useEffect, useState, useCallback } from 'react';
import {
  Globe,
  Image as ImageIcon,
  FileText,
  Code2,
  Calculator,
  Mic,
  Plug,
  Plus,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { api } from '../api';
import type { AppFeatures, Lang, McpConnector } from '../types';
import type { AccentTheme } from '../theme';

interface McpHubViewProps {
  features: AppFeatures;
  isAdmin: boolean;
  lang: Lang;
  accent: AccentTheme;
  onOpenChatTool: (action: 'search' | 'image' | 'code' | 'ecommerce') => void;
}

export function McpHubView({ features, isAdmin, lang, accent, onOpenChatTool }: McpHubViewProps) {
  const [connectors, setConnectors] = useState<McpConnector[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [transport, setTransport] = useState<'http' | 'sse'>('http');
  const [desc, setDesc] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const loadConnectors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listMcp();
      setConnectors(res.connectors);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConnectors();
  }, [loadConnectors]);

  const handleAddConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const res = await api.adminCreateMcp({
        name,
        url,
        transport,
        description: desc,
        enabled: true,
      });
      setConnectors((prev) => [...prev, res.connector]);
      setName('');
      setUrl('');
      setDesc('');
      setAdding(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to add connector.');
    }
  };

  const handleToggle = async (c: McpConnector) => {
    try {
      const res = await api.adminUpdateMcp(c.id, { enabled: !c.enabled });
      setConnectors((prev) => prev.map((x) => (x.id === c.id ? res.connector : x)));
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.adminDeleteMcp(id);
      setConnectors((prev) => prev.filter((x) => x.id !== id));
    } catch {
      // ignore
    }
  };

  const builtInTools = [
    {
      id: 'web',
      icon: Globe,
      titleBn: 'লাইভ ওয়েব সার্চ ও সোর্স',
      titleEn: 'Web Search Grounding',
      descBn: 'ইন্টারনেট থেকে সাম্প্রতিক তথ্য খুঁজে সোর্স লিংকসহ উত্তর তৈরি।',
      descEn: 'Retrieves fresh web info and displays clickable citation cards.',
      active: features.webSearch,
      action: 'search' as const,
    },
    {
      id: 'img',
      icon: ImageIcon,
      titleBn: 'ছবি তৈরি (Image Gen)',
      titleEn: 'Image Generation',
      descBn: 'দৈনিক ফ্রি সীমাসহ বাংলা বা ইংরেজি বর্ণনা থেকে ছবি তৈরি।',
      descEn: 'Creates images from prompts with configurable daily limits.',
      active: features.imageGeneration,
      action: 'image' as const,
    },
    {
      id: 'vision',
      icon: FileText,
      titleBn: 'ছবি ও PDF বিশ্লেষণ',
      titleEn: 'Vision & PDF Reader',
      descBn: 'আপলোড করা ছবি, স্ক্রিনশট বা PDF ডকুমেন্ট পড়ে সারাংশ ও উত্তর।',
      descEn: 'Inspects uploaded images, receipts, screenshots, and PDFs.',
      active: true,
      action: 'search' as const,
    },
    {
      id: 'canvas',
      icon: Code2,
      titleBn: 'লাইভ কোড আর্টিফ্যাক্ট ক্যানভাস',
      titleEn: 'Artifacts Code Canvas',
      descBn: 'HTML/CSS/SVG প্রিভিউ এবং JavaScript নিরাপদে রান করার স্যান্ডবক্স।',
      descEn: 'Sandboxed live preview for HTML, SVG, and console JS snippets.',
      active: features.artifactsCanvas,
      action: 'code' as const,
    },
    {
      id: 'ads',
      icon: Calculator,
      titleBn: 'ই-কমার্স ও অ্যাড অ্যানালাইজার',
      titleEn: 'E-Commerce & Ad Analyzer',
      descBn: 'Facebook, Google ও TikTok অ্যাডের ROAS/CPA হিসাব ও প্রোডাক্ট কিট।',
      descEn: 'Exact CTR/CPC/CPM/CPA/ROAS math plus marketing copy audits.',
      active: features.ecommerceHub,
      action: 'ecommerce' as const,
    },
    {
      id: 'voice',
      icon: Mic,
      titleBn: 'ভয়েস টাইপিং ও অডিও উত্তর',
      titleEn: 'Voice Input & Playback',
      descBn: 'মুখে বলে প্রশ্ন লেখা এবং AI-এর উত্তর শুনে নেওয়ার সুবিধা।',
      descEn: 'Browser speech-to-text input and read-aloud TTS controls.',
      active: features.voiceTyping,
      action: 'search' as const,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4 space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">
            {lang === 'bn' ? 'MCP ও বিল্ট-ইন টুলস' : 'Tools & MCP Connectors'}
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {lang === 'bn'
              ? 'চ্যাটে যুক্ত থাকা সক্রিয় টুলগুলো দেখুন এবং বাইরের অ্যাপ/MCP কানেক্টর পরিচালনা করুন।'
              : 'Explore active workspace tools and manage external MCP connector endpoints.'}
          </p>
        </div>

        {/* Built-in Active Tools */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
            {lang === 'bn' ? 'সক্রিয় বিল্ট-ইন টুলসমূহ' : 'Built-In Capabilities'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {builtInTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <div
                  key={tool.id}
                  onClick={() => tool.active && onOpenChatTool(tool.action)}
                  className={`p-4 rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 space-y-2 transition ${
                    tool.active ? `${accent.hoverBorder} cursor-pointer` : 'opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon size={17} className={tool.active ? accent.text : 'text-neutral-400'} />
                    <span className="text-[11px] font-data text-neutral-500 dark:text-neutral-400">
                      {tool.active ? (lang === 'bn' ? 'চালু' : 'Active') : (lang === 'bn' ? 'বন্ধ' : 'Off')}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold">{lang === 'bn' ? tool.titleBn : tool.titleEn}</h4>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {lang === 'bn' ? tool.descBn : tool.descEn}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* External MCP Connectors */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                {lang === 'bn' ? 'এক্সটার্নাল MCP কানেক্টর' : 'External MCP Connectors'}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {lang === 'bn'
                  ? 'Facebook, Google বা কাস্টম MCP সার্ভার রেজিস্ট্রি (নিরাপত্তার জন্য ওনার নিয়ন্ত্রিত)।'
                  : 'External MCP endpoint registry managed securely by the workspace owner.'}
              </p>
            </div>
            {isAdmin && (
              <button
                onClick={() => setAdding((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${accent.solid}`}
              >
                <Plus size={14} />
                <span>{lang === 'bn' ? 'কানেক্টর যোগ' : 'Add Connector'}</span>
              </button>
            )}
          </div>

          {adding && isAdmin && (
            <form
              onSubmit={handleAddConnector}
              className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Connector name"
                  className="px-3 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
                <input
                  required
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://mcp.example.com/sse"
                  className="px-3 py-2 rounded-lg text-sm font-data bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
                <select
                  value={transport}
                  onChange={(e) => setTransport(e.target.value as 'http' | 'sse')}
                  className="px-3 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                >
                  <option value="http">HTTP</option>
                  <option value="sse">SSE</option>
                </select>
              </div>
              <input
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Description"
                className="w-full px-3 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              />
              {err && <p className="text-xs text-red-600">{err}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="px-3 py-1.5 rounded-lg text-xs border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${accent.solid}`}
                >
                  Save Connector
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <p className="text-xs text-neutral-500 py-4">{lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading connectors...'}</p>
          ) : connectors.length === 0 ? (
            <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-6 text-center text-xs text-neutral-500">
              {lang === 'bn' ? 'কোনো এক্সটার্নাল MCP কানেক্টর যোগ করা হয়নি।' : 'No external MCP connectors registered yet.'}
            </div>
          ) : (
            <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800">
              {connectors.map((c) => (
                <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Plug size={14} className={c.enabled ? accent.text : 'text-neutral-400'} />
                      <span className="truncate">{c.name}</span>
                      <span className="text-[11px] font-data font-normal text-neutral-500 dark:text-neutral-400">
                        · {c.transport.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">{c.description || c.url}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isAdmin ? (
                      <>
                        <button
                          onClick={() => handleToggle(c)}
                          className={`px-2.5 py-1 rounded text-xs font-medium border cursor-pointer ${
                            c.enabled
                              ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400'
                              : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                          }`}
                        >
                          {c.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                          aria-label="Delete connector"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-neutral-500 font-data">
                        {c.enabled ? (lang === 'bn' ? 'চালু' : 'Ready') : (lang === 'bn' ? 'প্রস্তুত হচ্ছে' : 'Planned')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Reference Blueprints implemented in Tariq AI */}
        <section className="space-y-3 pt-2">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              {lang === 'bn' ? 'রেফারেন্স ও ফিচার ম্যাপ' : 'Reference Feature Map'}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {lang === 'bn'
                ? 'গাইডে উল্লেখ করা প্রতিটি রেফারেন্স থেকে যে আইডিয়াগুলো Tariq AI-তে বাস্তবায়ন করা হয়েছে:'
                : 'Core patterns distilled from the benchmark references in the product guide:'}
            </p>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-[#101614] border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">{lang === 'bn' ? 'রেফারেন্স' : 'Reference'}</th>
                    <th className="py-2.5 px-4 font-medium">{lang === 'bn' ? 'মূল ফিচার' : 'Adopted Pattern'}</th>
                    <th className="py-2.5 px-4 font-medium text-right">{lang === 'bn' ? 'লিংক' : 'Source'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {[
                    { name: 'Sary-OS', bn: 'সার্ভার Auto রাউটার, ফাইল আপলোড ও ছবি তৈরি', en: 'Server Auto router, file uploads & image gen', url: 'https://www.sary-os.com' },
                    { name: 'LibreChat', bn: 'অ্যাডমিন প্যানেল, দৈনিক সীমা, টোকেন/খরচ ও MCP', en: 'Admin console, daily limits, token cost & MCP', url: 'https://chat.librechat.ai' },
                    { name: 'Scira', bn: 'পরিষ্কার ডিজাইন এবং Web/Reddit/YouTube সার্চ স্কোপ', en: 'Clean layout & Web/Reddit/YouTube search scopes', url: 'https://scira.ai' },
                    { name: 'Morphic', bn: 'উত্তরের সাথে ক্লিকেবল সোর্স কার্ড ও অ্যাকশন বাটন', en: 'Source citation cards & quick action buttons', url: 'https://chat.morphic.sh' },
                    { name: 'TypingMind', bn: 'ব্যবসার এজেন্ট, প্রম্পট ও পাশাপাশি তুলনা (Compare)', en: 'Business agents, prompts & side-by-side compare', url: 'https://www.typingmind.com' },
                    { name: 'T3 Chat', bn: 'দ্রুত স্ট্রিমিং, ল্যাটেন্সি ও মাঝখান থেকে ব্রাঞ্চিং', en: 'Fast streaming, latency & chat branching', url: 'https://t3.chat' },
                    { name: 'LobeHub', bn: 'পরিচ্ছন্ন Google লগইন ও নিয়ন্ত্রণযোগ্য মেমরি', en: 'Clean Google sign-in & user-managed memory', url: 'https://app.lobehub.com' },
                    { name: 'Zola', bn: 'একটি সহজ ইনপুট বক্সে সব কাজের হোম পেজ', en: 'Minimal single-box home page composer', url: 'https://zola.chat' },
                    { name: 'NextChat', bn: 'ইনপুটের ওপরে টুল সারি ও তৈরি প্রম্পট (Masks)', en: 'Tool icon bar & ready prompt masks/skills', url: 'https://app.nextchat.club' },
                  ].map((ref) => (
                    <tr key={ref.name} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/30">
                      <td className="py-2.5 px-4 font-semibold whitespace-nowrap">{ref.name}</td>
                      <td className="py-2.5 px-4 text-neutral-600 dark:text-neutral-400">{lang === 'bn' ? ref.bn : ref.en}</td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 hover:underline ${accent.text}`}
                        >
                          <span>{lang === 'bn' ? 'খুলুন' : 'Visit'}</span>
                          <ExternalLink size={11} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
