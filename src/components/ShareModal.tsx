import React, { useEffect, useState } from 'react';
import { X, Copy, Check, Link2, Trash2, ArrowLeft } from 'lucide-react';
import { api } from '../api';
import type { Lang, SharedChatSnapshot } from '../types';
import type { AccentTheme } from '../theme';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ShareModalProps {
  open: boolean;
  chatId?: string;
  existingShareId?: string | null;
  lang: Lang;
  accent: AccentTheme;
  onClose: () => void;
  onShareChanged: (shareId: string | null) => void;
}

export function ShareModal({
  open,
  chatId,
  existingShareId,
  lang,
  accent,
  onClose,
  onShareChanged,
}: ShareModalProps) {
  const [shareId, setShareId] = useState<string | null>(existingShareId || null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setShareId(existingShareId || null);
    setError(null);
  }, [existingShareId, open]);

  if (!open || !chatId) return null;

  const shareUrl = shareId ? `${window.location.origin}/share/${shareId}` : '';

  const handleCreateShare = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.shareChat(chatId);
      setShareId(res.share.shareId);
      onShareChanged(res.share.shareId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link.');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    setLoading(true);
    try {
      await api.revokeShare(chatId);
      setShareId(null);
      onShareChanged(null);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Link2 size={17} className={accent.text} />
            <h2 className="text-base font-semibold">
              {lang === 'bn' ? 'চ্যাট শেয়ার করুন' : 'Share Chat Link'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {lang === 'bn'
              ? 'এই লিংকের মাধ্যমে অন্যরা আপনার এই চ্যাটের একটি রিড-অনলি কপি দেখতে পারবে। যেকোনো সময় লিংক বাতিল করতে পারবেন।'
              : 'Anyone with this link can view a read-only snapshot of this conversation. You can revoke access anytime.'}
          </p>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          )}

          {shareId ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-2 rounded-lg bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800">
                <input
                  readOnly
                  value={shareUrl}
                  className="flex-1 min-w-0 bg-transparent text-xs font-data outline-none"
                />
                <button
                  onClick={handleCopy}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer shrink-0 ${accent.solid}`}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                </button>
              </div>
              <button
                onClick={handleRevoke}
                disabled={loading}
                className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                <Trash2 size={13} />
                <span>{lang === 'bn' ? 'শেয়ার লিংক বাতিল করুন' : 'Revoke share link'}</span>
              </button>
            </div>
          ) : (
            <button
              onClick={handleCreateShare}
              disabled={loading}
              className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50 ${accent.solid}`}
            >
              {loading
                ? lang === 'bn' ? 'লিংক তৈরি হচ্ছে...' : 'Creating link...'
                : lang === 'bn' ? 'পাবলিক লিংক তৈরি করুন' : 'Create public link'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function SharedChatView({
  shareId,
  lang,
  accent,
  onBackToApp,
}: {
  shareId: string;
  lang: Lang;
  accent: AccentTheme;
  onBackToApp: () => void;
}) {
  const [snapshot, setSnapshot] = useState<SharedChatSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getSharedChat(shareId)
      .then((res) => setSnapshot(res.share))
      .catch((err) => setError(err instanceof Error ? err.message : 'Not found'))
      .finally(() => setLoading(false));
  }, [shareId]);

  return (
    <div className="min-h-screen bg-[#f8f9f7] dark:bg-[#0e1211] text-[#17211d] dark:text-[#edf2f0] flex flex-col">
      <header className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131816]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer shrink-0"
          >
            <ArrowLeft size={14} />
            <span>Tariq AI</span>
          </button>
          {snapshot && (
            <>
              <span className="text-neutral-300 dark:text-neutral-700">/</span>
              <span className="text-sm font-medium truncate">{snapshot.title}</span>
            </>
          )}
        </div>
        <button
          onClick={onBackToApp}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${accent.solid}`}
        >
          {lang === 'bn' ? 'নিজে চ্যাট শুরু করুন' : 'Try Tariq AI'}
        </button>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {loading ? (
          <p className="text-sm text-neutral-500 text-center py-12">
            {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading shared conversation...'}
          </p>
        ) : error || !snapshot ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#161c1a] p-8 text-center space-y-3">
            <h2 className="text-lg font-semibold">
              {lang === 'bn' ? 'লিংকটি পাওয়া যায়নি' : 'Conversation not found'}
            </h2>
            <p className="text-sm text-neutral-500">{error}</p>
          </div>
        ) : (
          <>
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4 space-y-1">
              <h1 className="text-2xl font-bold tracking-tight">{snapshot.title}</h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {snapshot.sharedByName} · {new Date(snapshot.createdAt).toLocaleDateString()} · Read-only snapshot
              </p>
            </div>

            <div className="space-y-6">
              {snapshot.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={
                      msg.role === 'user'
                        ? `max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 text-sm whitespace-pre-wrap ${accent.solid}`
                        : 'w-full space-y-2'
                    }
                  >
                    {msg.role === 'assistant' && msg.model && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="font-semibold text-neutral-800 dark:text-neutral-200">Tariq AI</span>
                        {' · '}
                        <span className="font-data">{msg.model}</span>
                      </p>
                    )}
                    {msg.generatedImage && (
                      <img
                        src={`data:${msg.generatedImage.mimeType};base64,${msg.generatedImage.dataBase64}`}
                        alt={msg.generatedImage.prompt}
                        className="max-w-md w-full rounded-xl border border-neutral-200 dark:border-neutral-800"
                      />
                    )}
                    {msg.text &&
                      (msg.role === 'assistant' ? (
                        <MarkdownRenderer text={msg.text} lang={lang} accent={accent} />
                      ) : (
                        msg.text
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
