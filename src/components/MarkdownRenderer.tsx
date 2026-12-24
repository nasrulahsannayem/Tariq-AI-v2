import React, { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import type { ArtifactItem, Lang } from '../types';
import type { AccentTheme } from '../theme';

interface MarkdownRendererProps {
  text: string;
  lang: Lang;
  accent: AccentTheme;
  onOpenArtifact?: (artifact: ArtifactItem) => void;
}

function isSafeHref(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches **bold**, `code`, [label](url), or *italic*
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}_${idx++}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={k} className="font-semibold text-[#111916] dark:text-[#f5f8f7]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={k}
          className="px-1.5 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800/90 text-[0.88em] font-data"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch && isSafeHref(linkMatch[2])) {
        nodes.push(
          <a
            key={k}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-neutral-400 underline-offset-2 hover:text-[#0b6b4f] dark:hover:text-[#5fd0a8]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={k} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function CodeBlock({
  language,
  code,
  lang,
  accent,
  onOpenArtifact,
}: {
  language: string;
  code: string;
  lang: Lang;
  accent: AccentTheme;
  onOpenArtifact?: (artifact: ArtifactItem) => void;
}) {
  const [copied, setCopied] = useState(false);
  const normLang = language.toLowerCase().trim() || 'text';
  const canPreview =
    normLang === 'html' ||
    normLang === 'svg' ||
    normLang === 'javascript' ||
    normLang === 'js' ||
    normLang === 'jsx' ||
    code.trim().startsWith('<!doctype html') ||
    code.trim().startsWith('<html') ||
    code.trim().startsWith('<svg');

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleOpenCanvas = () => {
    if (!onOpenArtifact) return;
    let type: ArtifactItem['type'] = 'code';
    if (normLang === 'html' || code.trim().startsWith('<!doctype html') || code.trim().startsWith('<html')) {
      type = 'html';
    } else if (normLang === 'svg' || code.trim().startsWith('<svg')) {
      type = 'svg';
    } else if (normLang === 'javascript' || normLang === 'js') {
      type = 'javascript';
    } else if (normLang === 'markdown' || normLang === 'md') {
      type = 'markdown';
    }
    onOpenArtifact({
      id: `art_${Math.random().toString(36).slice(2, 9)}`,
      title: type === 'html' ? 'HTML Live Preview' : type === 'svg' ? 'SVG Graphic' : `${normLang.toUpperCase()} Snippet`,
      language: normLang,
      code,
      type,
    });
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-[#f4f5f2] dark:bg-[#0b0e0d]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-600 dark:text-neutral-400">
        <span className="font-data font-medium">{normLang}</span>
        <div className="flex items-center gap-1.5">
          {onOpenArtifact && (
            <button
              onClick={handleOpenCanvas}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-neutral-200/80 dark:hover:bg-neutral-800 cursor-pointer transition ${canPreview ? accent.text : ''}`}
            >
              <Play size={11} />
              <span>
                {canPreview
                  ? lang === 'bn' ? 'প্রিভিউ / রান' : 'Run / Preview'
                  : lang === 'bn' ? 'আর্টিফ্যাক্ট' : 'Artifact'}
              </span>
            </button>
          )}
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-neutral-200/80 dark:hover:bg-neutral-800 cursor-pointer transition"
          >
            {copied ? <Check size={12} className={accent.text} /> : <Copy size={12} />}
            <span>{copied ? (lang === 'bn' ? 'কপি' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
          </button>
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs leading-relaxed font-data text-neutral-800 dark:text-neutral-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ text, lang, accent, onOpenArtifact }: MarkdownRendererProps) {
  if (!text) return null;

  // Split by fenced code blocks first
  const segments = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-[14.5px] sm:text-[15px] leading-7 text-[#17211d] dark:text-[#edf2f0]">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```') && segment.length >= 6) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const language = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : 'text';
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1).replace(/\n$/, '') : inner;
          return (
            <CodeBlock
              key={`cb_${segIdx}`}
              language={language}
              code={code}
              lang={lang}
              accent={accent}
              onOpenArtifact={onOpenArtifact}
            />
          );
        }

        // Parse plain text lines for headings, lists, blockquotes, tables, paragraphs
        const lines = segment.split('\n');
        const elements: React.ReactNode[] = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i];
          const trimmed = line.trim();

          if (!trimmed) {
            i++;
            continue;
          }

          // Heading
          const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
          if (headingMatch) {
            const level = headingMatch[1].length;
            const content = renderInline(headingMatch[2], `h_${segIdx}_${i}`);
            const cls =
              level === 1
                ? 'text-xl font-bold pt-2 pb-1'
                : level === 2
                  ? 'text-lg font-semibold pt-2 pb-0.5'
                  : 'text-base font-semibold pt-1.5';
            elements.push(
              <div key={`h_${segIdx}_${i}`} className={cls}>
                {content}
              </div>
            );
            i++;
            continue;
          }

          // Horizontal rule
          if (/^---+$/.test(trimmed)) {
            elements.push(<hr key={`hr_${segIdx}_${i}`} className="border-neutral-200 dark:border-neutral-800 my-2" />);
            i++;
            continue;
          }

          // Markdown table detection
          if (trimmed.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]+\s*$/.test(lines[i + 1])) {
            const headerCells = trimmed
              .replace(/^\|/, '')
              .replace(/\|$/, '')
              .split('|')
              .map((c) => c.trim());
            const rows: string[][] = [];
            i += 2;
            while (i < lines.length && lines[i].trim().includes('|')) {
              const r = lines[i]
                .trim()
                .replace(/^\|/, '')
                .replace(/\|$/, '')
                .split('|')
                .map((c) => c.trim());
              rows.push(r);
              i++;
            }
            elements.push(
              <div key={`tbl_${segIdx}_${i}`} className="my-2 overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-neutral-100 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
                    <tr>
                      {headerCells.map((h, hi) => (
                        <th key={hi} className="px-3 py-2 font-semibold whitespace-nowrap">
                          {renderInline(h, `th_${segIdx}_${i}_${hi}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {rows.map((r, ri) => (
                      <tr key={ri}>
                        {r.map((cell, ci) => (
                          <td key={ci} className="px-3 py-2">
                            {renderInline(cell, `td_${segIdx}_${i}_${ri}_${ci}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            continue;
          }

          // Blockquote
          if (trimmed.startsWith('>')) {
            const quoteLines: string[] = [];
            while (i < lines.length && lines[i].trim().startsWith('>')) {
              quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
              i++;
            }
            elements.push(
              <blockquote
                key={`bq_${segIdx}_${i}`}
                className="my-2 px-4 py-2.5 rounded-lg bg-neutral-100/80 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 text-sm"
              >
                {renderInline(quoteLines.join(' '), `bq_${segIdx}_${i}`)}
              </blockquote>
            );
            continue;
          }

          // Unordered list
          if (/^[-*•]\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
              i++;
            }
            elements.push(
              <ul key={`ul_${segIdx}_${i}`} className="list-disc pl-5 space-y-1 my-1">
                {items.map((item, ii) => (
                  <li key={ii}>{renderInline(item, `li_${segIdx}_${i}_${ii}`)}</li>
                ))}
              </ul>
            );
            continue;
          }

          // Ordered list
          if (/^\d+[.)]\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
              i++;
            }
            elements.push(
              <ol key={`ol_${segIdx}_${i}`} className="list-decimal pl-5 space-y-1 my-1">
                {items.map((item, ii) => (
                  <li key={ii}>{renderInline(item, `oli_${segIdx}_${i}_${ii}`)}</li>
                ))}
              </ol>
            );
            continue;
          }

          // Regular paragraph line
          elements.push(
            <p key={`p_${segIdx}_${i}`} className="whitespace-pre-wrap">
              {renderInline(line, `p_${segIdx}_${i}`)}
            </p>
          );
          i++;
        }

        return <React.Fragment key={`seg_${segIdx}`}>{elements}</React.Fragment>;
      })}
    </div>
  );
}
