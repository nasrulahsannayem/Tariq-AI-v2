import React, { useMemo, useState } from 'react';
import { X, Copy, Check, Download, Code2, Eye, Play, RefreshCw } from 'lucide-react';
import type { ArtifactItem, Lang } from '../types';
import type { AccentTheme } from '../theme';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ArtifactDrawerProps {
  artifact: ArtifactItem | null;
  lang: Lang;
  accent: AccentTheme;
  onClose: () => void;
}

function buildSandboxDoc(artifact: ArtifactItem): string {
  if (artifact.type === 'html') {
    return artifact.code;
  }
  if (artifact.type === 'svg') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8f9f7;font-family:system-ui,sans-serif;padding:16px;}svg{max-width:100%;height:auto;}</style></head><body>${artifact.code}</body></html>`;
  }
  if (artifact.type === 'javascript') {
    const escaped = artifact.code.replace(/<\/script>/gi, '<\\/script>');
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#0e1211;color:#e6efec;font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.6;}.line{padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06);white-space:pre-wrap;word-break:break-word;}.err{color:#f87171;}.muted{color:#8da099;}</style></head><body><div id="out"><div class="muted">Running script output...</div></div><script>
      const out = document.getElementById('out');
      out.innerHTML = '';
      const push = (cls, args) => {
        const div = document.createElement('div');
        div.className = 'line ' + cls;
        div.textContent = args.map(a => {
          try { return typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a); } catch { return String(a); }
        }).join(' ');
        out.appendChild(div);
      };
      console.log = (...a) => push('', a);
      console.info = (...a) => push('', a);
      console.warn = (...a) => push('', a);
      console.error = (...a) => push('err', a);
      try {
        ${escaped}
        if (!out.children.length) push('muted', ['Finished with no console output.']);
      } catch (e) {
        push('err', [e && e.message ? e.message : String(e)]);
      }
    <\/script></body></html>`;
  }
  return '';
}

export function ArtifactDrawer({ artifact, lang, accent, onClose }: ArtifactDrawerProps) {
  const canPreview = Boolean(
    artifact && (artifact.type === 'html' || artifact.type === 'svg' || artifact.type === 'javascript' || artifact.type === 'markdown')
  );
  const [tab, setTab] = useState<'preview' | 'code'>(canPreview ? 'preview' : 'code');
  const [copied, setCopied] = useState(false);
  const [runKey, setRunKey] = useState(0);

  const srcDoc = useMemo(() => {
    if (!artifact || artifact.type === 'markdown' || artifact.type === 'code') return '';
    return buildSandboxDoc(artifact);
  }, [artifact]);

  if (!artifact) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(artifact.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const ext =
      artifact.type === 'html'
        ? 'html'
        : artifact.type === 'svg'
          ? 'svg'
          : artifact.type === 'javascript'
            ? 'js'
            : artifact.type === 'markdown'
              ? 'md'
              : artifact.language || 'txt';
    const blob = new Blob([artifact.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tariq-ai-artifact.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside className="fixed inset-0 z-50 lg:static lg:inset-auto lg:z-auto w-full lg:w-[46%] lg:max-w-[640px] lg:min-w-[380px] h-full flex flex-col border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131816] shrink-0">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold truncate">{artifact.title}</h3>
          <p className="text-[11px] font-data text-neutral-500 dark:text-neutral-400">
            {artifact.language} · Sandbox Canvas
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canPreview && (
            <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs">
              <button
                onClick={() => setTab('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer transition whitespace-nowrap ${
                  tab === 'preview'
                    ? 'bg-white dark:bg-[#181f1d] text-neutral-900 dark:text-neutral-100 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                {artifact.type === 'javascript' ? <Play size={12} /> : <Eye size={12} />}
                <span>{artifact.type === 'javascript' ? (lang === 'bn' ? 'আউটপুট' : 'Output') : (lang === 'bn' ? 'প্রিভিউ' : 'Preview')}</span>
              </button>
              <button
                onClick={() => setTab('code')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer transition whitespace-nowrap ${
                  tab === 'code'
                    ? 'bg-white dark:bg-[#181f1d] text-neutral-900 dark:text-neutral-100 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                <Code2 size={12} />
                <span>{lang === 'bn' ? 'কোড' : 'Code'}</span>
              </button>
            </div>
          )}

          {tab === 'preview' && artifact.type !== 'markdown' && (
            <button
              onClick={() => setRunKey((k) => k + 1)}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              title={lang === 'bn' ? 'পুনরায় চালান' : 'Re-run'}
            >
              <RefreshCw size={14} />
            </button>
          )}
          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            title={lang === 'bn' ? 'কপি' : 'Copy'}
          >
            {copied ? <Check size={14} className={accent.text} /> : <Copy size={14} />}
          </button>
          <button
            onClick={handleDownload}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            title={lang === 'bn' ? 'ডাউনলোড' : 'Download'}
          >
            <Download size={14} />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="Close canvas"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden bg-[#f8f9f7] dark:bg-[#0e1211]">
        {tab === 'preview' && canPreview ? (
          artifact.type === 'markdown' ? (
            <div className="h-full overflow-y-auto p-6">
              <MarkdownRenderer text={artifact.code} lang={lang} accent={accent} />
            </div>
          ) : (
            <iframe
              key={`${artifact.id}_${runKey}`}
              title={artifact.title}
              sandbox="allow-scripts"
              srcDoc={srcDoc}
              className="w-full h-full border-0 bg-white"
            />
          )
        ) : (
          <pre className="h-full overflow-auto p-4 text-xs leading-relaxed font-data text-neutral-800 dark:text-neutral-200">
            <code>{artifact.code}</code>
          </pre>
        )}
      </div>
    </aside>
  );
}
