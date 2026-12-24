import { GoogleGenAI } from '@google/genai';
import type { ChatAttachment, CitationSource, RouteMode, SearchScope } from '../src/types.ts';
import { getResolvedGatewayConfig, isSafeExternalUrl } from './store.ts';

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getDomain(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function extractCitationsFromInteraction(interaction: unknown): CitationSource[] {
  const sources: CitationSource[] = [];
  const seen = new Set<string>();
  const steps = (interaction as { steps?: Array<Record<string, unknown>> })?.steps || [];
  for (const step of steps) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            const url = typeof ann.url === 'string' ? ann.url : '';
            if (ann.type === 'url_citation' && url && isSafeExternalUrl(url) && !seen.has(url)) {
              seen.add(url);
              sources.push({
                url,
                title: typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : getDomain(url),
                domain: getDomain(url),
              });
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 8);
}

export function classifyRoute(
  mode: RouteMode,
  message: string,
  hasAttachments: boolean,
  webSearchRequested: boolean
): { tier: 'fast' | 'deep' | 'search' | 'research'; reason: string } {
  if (mode === 'research') {
    return { tier: 'research', reason: 'Deep Research' };
  }
  if (mode === 'search') {
    return { tier: 'search', reason: 'Web Search' };
  }
  if (mode === 'deep') {
    return { tier: 'deep', reason: 'Manual Deep' };
  }
  if (mode === 'fast') {
    return { tier: 'fast', reason: 'Manual Fast' };
  }

  // Auto Router decision (Sary-OS style)
  if (webSearchRequested) {
    return { tier: 'search', reason: 'Auto → Search' };
  }
  const lower = message.toLowerCase();
  const searchSignals = [
    'আজকে', 'আজকের', 'সর্বশেষ', 'এখন', 'দাম কত', 'খবর', '২০২৫', '২০২৬', 'আবহাওয়া',
    'today', 'latest', 'current', 'news', 'price of', 'weather', 'live', 'recent', 'who won', 'exchange rate', 'usd to bdt',
  ];
  if (searchSignals.some((k) => lower.includes(k))) {
    return { tier: 'search', reason: 'Auto → Search' };
  }

  const deepSignals = [
    'ব্যাখ্যা', 'বিশ্লেষণ', 'তুলনা', 'কৌশল', 'আর্কিটেকচার', 'প্রোগ্রাম', 'কোড', 'সমাধান', 'html', 'react', 'typescript',
    'explain', 'analyze', 'compare', 'strategy', 'architecture', 'debug', 'refactor', 'plan', 'report', 'sql', 'algorithm',
  ];
  if (hasAttachments) {
    return { tier: 'deep', reason: 'Auto → Vision/PDF' };
  }
  if (message.length > 260 || deepSignals.some((k) => lower.includes(k))) {
    return { tier: 'deep', reason: 'Auto → Deep' };
  }
  return { tier: 'fast', reason: 'Auto → Fast' };
}

export function detectAutoRoute(message: string, hasAttachments: boolean, webSearchRequested: boolean): 'fast' | 'deep' | 'search' {
  const res = classifyRoute('auto', message, hasAttachments, webSearchRequested);
  return res.tier === 'research' ? 'search' : res.tier;
}

const SEARCH_SCOPE_HINTS: Record<SearchScope, string> = {
  web: 'Search broadly across reliable, authoritative web sources.',
  reddit: 'Focus on community discussions, real user experiences, and reviews from Reddit (site:reddit.com).',
  youtube: 'Focus on relevant video tutorials, talks, and walkthroughs on YouTube (site:youtube.com).',
  academic: 'Focus on peer-reviewed papers, university publications, and research sources (e.g., scholar, arxiv, pubmed).',
  code: 'Focus on official technical documentation, programming references, and Stack Overflow answers.',
  finance: 'Focus on market data, official financial news, exchange rates, and economic reports.',
  news: 'Focus on breaking and recent verified news reports with dates and publications.',
  github: 'Focus on open-source repositories, issues, releases, and documentation on GitHub (site:github.com).',
  social: 'Focus on recent public posts and social discussions (e.g., X/Twitter, public threads).',
  shopping: 'Focus on product comparisons, authentic prices (especially in Bangladesh/BDT when relevant), and verified buyer reviews.',
  crypto: 'Focus on current cryptocurrency prices, market cap, tokenomics, and official blockchain updates (never financial advice).',
  translate: 'Provide accurate, natural translation preserving tone, idioms, and context (prioritize natural Bangla ↔ English).',
};

export function buildSystemInstruction(
  basePrompt: string,
  mode: RouteMode,
  agentPrompt?: string,
  memoryContext?: string,
  searchScope?: SearchScope
): string {
  let instruction = basePrompt;
  if (agentPrompt) {
    instruction += `\n\nActive Agent Persona:\n${agentPrompt}`;
  }
  if (mode === 'research') {
    instruction +=
      '\n\nYou are in Deep Research mode. Produce a thorough, structured, multi-section report with: Executive Summary, Key Findings, Practical Recommendations, and a clear takeaway in natural Bangla (or English if asked in English). Cite verified web findings naturally when web search is available.';
  } else if (mode === 'search') {
    instruction +=
      '\n\nYou are answering with live web search grounding. Be accurate, concise, cite exact facts, dates, and numbers from the retrieved sources, and write clearly in the user language.';
  } else if (mode === 'deep') {
    instruction += '\n\nProvide thoughtful, structured, well-reasoned answers with clear examples or clean code blocks when relevant.';
  }
  if (searchScope && searchScope !== 'web') {
    instruction += `\n\nSearch Focus Scope (${searchScope}): ${SEARCH_SCOPE_HINTS[searchScope]}`;
  }
  if (memoryContext) {
    instruction += memoryContext;
  }
  return instruction;
}

export interface StreamAiRequest {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  attachments?: ChatAttachment[];
  mode: RouteMode;
  systemInstruction: string;
  webSearch?: boolean;
  searchScope?: SearchScope;
  signal?: AbortSignal;
  onMeta?: (model: string, routedTier: 'fast' | 'deep' | 'search' | 'research', routeReason: string) => void;
  onChunk: (text: string) => void;
  onSources?: (sources: CitationSource[]) => void;
}

export async function runStreamingAi(req: StreamAiRequest): Promise<{
  ok: boolean;
  fullReply: string;
  usedModel: string;
  routedTier: 'fast' | 'deep' | 'search' | 'research';
  routeReason: string;
  sources: CitationSource[];
  errorMessage?: string;
}> {
  const gw = getResolvedGatewayConfig();
  const hasAttachments = Boolean(req.attachments && req.attachments.length > 0);
  const decision = classifyRoute(req.mode, req.message, hasAttachments, Boolean(req.webSearch));
  const needsGeminiFeatures = hasAttachments || decision.tier === 'search' || decision.tier === 'research' || Boolean(req.webSearch);

  let fullReply = '';
  let usedModel = '';
  let sources: CitationSource[] = [];

  // 1. Prefer Gemini Interactions API when attachments, web search, or deep research are requested — or if gateway is not configured
  const ai = getGeminiClient();
  const tryGeminiFirst = Boolean(ai && (needsGeminiFeatures || gw.source === 'none'));

  if (tryGeminiFirst && ai) {
    const result = await callGeminiInteraction(ai, req);
    if (result.ok) return result;
    // fall through to gateway if available and non-attachment
    if (gw.source === 'none' || !gw.apiKey) return result;
  }

  // 2. OpenAI-compatible AI Gateway (configured in Admin Console or env)
  if (gw.apiKey && isSafeExternalUrl(gw.baseUrl)) {
    const targetModel =
      decision.tier === 'fast'
        ? gw.fastModel
        : decision.tier === 'deep' || decision.tier === 'research'
          ? gw.deepModel
          : gw.defaultModel;
    usedModel = targetModel;
    req.onMeta?.(usedModel, decision.tier, decision.reason);

    const timeoutController = new AbortController();
    const onOuterAbort = () => timeoutController.abort();
    req.signal?.addEventListener('abort', onOuterAbort);
    const timeoutId = setTimeout(() => timeoutController.abort(), 45_000);

    try {
      const userContent = hasAttachments
        ? [
            { type: 'text', text: req.message },
            ...(req.attachments || [])
              .filter((a) => a.kind === 'image')
              .map((a) => ({
                type: 'image_url',
                image_url: { url: `data:${a.mimeType};base64,${a.dataBase64}` },
              })),
          ]
        : req.message;

      const messages = [
        { role: 'system', content: req.systemInstruction },
        ...req.history.map((h) => ({ role: h.role, content: h.text })),
        { role: 'user', content: userContent },
      ];

      const upstream = await fetch(`${gw.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gw.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: targetModel,
          messages,
          max_tokens: gw.maxTokens,
          stream: true,
        }),
        signal: timeoutController.signal,
      });

      clearTimeout(timeoutId);
      req.signal?.removeEventListener('abort', onOuterAbort);

      if (!upstream.ok) {
        throw new Error(`Gateway HTTP ${upstream.status}`);
      }

      const reader = upstream.body?.getReader();
      if (!reader) throw new Error('Gateway body unavailable');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith(':') || trimmed === 'data: [DONE]') continue;
          if (!trimmed.startsWith('data: ')) continue;
          try {
            const json = JSON.parse(trimmed.slice(6)) as {
              model?: string;
              choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
            };
            if (json.model && json.model !== usedModel) {
              usedModel = json.model;
              req.onMeta?.(usedModel, decision.tier, decision.reason);
            }
            const delta =
              json.choices?.[0]?.delta?.content ??
              json.choices?.[0]?.message?.content ??
              '';
            if (delta) {
              fullReply += delta;
              req.onChunk(delta);
            }
          } catch {
            // ignore malformed stream line
          }
        }
      }

      if (fullReply.trim().length > 0) {
        return {
          ok: true,
          fullReply,
          usedModel,
          routedTier: decision.tier,
          routeReason: decision.reason,
          sources,
        };
      }
    } catch (err) {
      clearTimeout(timeoutId);
      req.signal?.removeEventListener('abort', onOuterAbort);
      console.warn('Gateway request failed:', err instanceof Error ? err.message : 'unknown');
    }
  }

  // 3. Fallback to Gemini Interactions API if not already tried
  if (!tryGeminiFirst && ai) {
    return callGeminiInteraction(ai, req);
  }

  return {
    ok: false,
    fullReply: '',
    usedModel: usedModel || 'Tariq AI',
    routedTier: decision.tier,
    routeReason: decision.reason,
    sources: [],
    errorMessage:
      gw.source === 'none' && !ai
        ? 'এআই সার্ভার কী এখনো সেট করা হয়নি। অ্যাডমিন প্যানেল থেকে Gateway Key সেট করুন অথবা সার্ভারে GEMINI_API_KEY যোগ করুন।'
        : 'এই মুহূর্তে এআই সার্ভারে সংযোগ করা যায়নি। একটু পরে আবার চেষ্টা করুন।',
  };
}

async function callGeminiInteraction(
  ai: GoogleGenAI,
  req: StreamAiRequest
): Promise<{
  ok: boolean;
  fullReply: string;
  usedModel: string;
  routedTier: 'fast' | 'deep' | 'search' | 'research';
  routeReason: string;
  sources: CitationSource[];
  errorMessage?: string;
}> {
  const decision = classifyRoute(req.mode, req.message, Boolean(req.attachments?.length), Boolean(req.webSearch));
  const autoTier = decision.tier;

  const model = autoTier === 'fast' ? 'gemini-3.5-flash-lite' : 'gemini-helium';
  const useSearch = autoTier === 'search' || autoTier === 'research' || Boolean(req.webSearch);
  const thinkingLevel =
    autoTier === 'research' ? 'high' : autoTier === 'deep' ? 'medium' : autoTier === 'fast' ? 'minimal' : undefined;

  req.onMeta?.(model, decision.tier, decision.reason);

  const historyParts: string[] = [];
  if (req.history.length > 0) {
    historyParts.push('Previous conversation context:');
    for (const h of req.history.slice(-10)) {
      historyParts.push(`${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text.slice(0, 2500)}`);
    }
    historyParts.push('\nCurrent user message:');
  }
  const scopePrefix =
    useSearch && req.searchScope && req.searchScope !== 'web'
      ? `[Search focus: ${req.searchScope}] `
      : '';
  const promptText =
    historyParts.length > 0
      ? `${historyParts.join('\n')}\n${scopePrefix}${req.message}`
      : `${scopePrefix}${req.message}`;

  const inputBlocks: Array<Record<string, unknown>> = [];
  for (const att of (req.attachments || []).slice(0, 4)) {
    if (att.kind === 'image' && att.mimeType.startsWith('image/')) {
      inputBlocks.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.dataBase64,
      });
    } else if (att.kind === 'pdf' && att.mimeType === 'application/pdf') {
      inputBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: att.dataBase64,
      });
    }
  }
  inputBlocks.push({ type: 'text', text: promptText });

  const inputPayload = inputBlocks.length === 1 ? promptText : inputBlocks;

  try {
    // Non-streaming call when web search is enabled so url_citation annotations are reliably returned
    if (useSearch) {
      const interaction = await ai.interactions.create({
        model,
        input: inputPayload as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: req.systemInstruction,
        tools: [{ type: 'google_search' }],
        ...(thinkingLevel ? { generation_config: { thinking_level: thinkingLevel } } : {}),
        store: false,
      });

      const text = interaction.output_text || '';
      const sources = extractCitationsFromInteraction(interaction);
      if (sources.length > 0) {
        req.onSources?.(sources);
      }
      if (text) {
        // emit smoothly in chunks so UI feels responsive
        const stepSize = 18;
        for (let i = 0; i < text.length; i += stepSize) {
          if (req.signal?.aborted) break;
          req.onChunk(text.slice(i, i + stepSize));
        }
        return { ok: true, fullReply: text, usedModel: model, routedTier: decision.tier, routeReason: decision.reason, sources };
      }
    }

    // Standard SSE streaming for fast/deep/multimodal chat
    const stream = await ai.interactions.create({
      model,
      input: inputPayload as Parameters<typeof ai.interactions.create>[0]['input'],
      system_instruction: req.systemInstruction,
      ...(thinkingLevel ? { generation_config: { thinking_level: thinkingLevel } } : {}),
      stream: true,
      store: false,
    });

    let fullReply = '';
    for await (const event of stream) {
      if (req.signal?.aborted) break;
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        fullReply += event.delta.text;
        req.onChunk(event.delta.text);
      }
    }

    if (fullReply.trim().length > 0) {
      return { ok: true, fullReply, usedModel: model, routedTier: decision.tier, routeReason: decision.reason, sources: [] };
    }

    return {
      ok: false,
      fullReply: '',
      usedModel: model,
      routedTier: decision.tier,
      routeReason: decision.reason,
      sources: [],
      errorMessage: 'উত্তর তৈরি করা যায়নি। একটু পরে আবার চেষ্টা করুন।',
    };
  } catch (err) {
    console.warn('Gemini interaction failed:', err instanceof Error ? err.message : 'unknown');
    return {
      ok: false,
      fullReply: '',
      usedModel: model,
      routedTier: decision.tier,
      routeReason: decision.reason,
      sources: [],
      errorMessage: 'এআই সার্ভারে সংযোগ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    };
  }
}

export async function generateImageServer(
  prompt: string,
  aspectRatio: '1:1' | '16:9' | '4:3' | '3:4' | '9:16' = '1:1'
): Promise<{
  ok: boolean;
  dataBase64?: string;
  mimeType?: string;
  model?: string;
  errorMessage?: string;
}> {
  const ai = getGeminiClient();
  if (ai) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.1-flash-lite-image',
        input: prompt,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
        },
        store: false,
      });

      const img = interaction.output_image;
      if (img?.data) {
        return {
          ok: true,
          dataBase64: img.data,
          mimeType: img.mime_type || 'image/png',
          model: 'gemini-3.1-flash-lite-image',
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unknown';
      console.warn('Gemini image generation failed:', msg);
    }
  }

  // Fallback to configured OpenAI-compatible gateway /images/generations
  const gw = getResolvedGatewayConfig();
  if (gw.apiKey && isSafeExternalUrl(gw.baseUrl)) {
    try {
      const size =
        aspectRatio === '16:9' ? '1792x1024' : aspectRatio === '9:16' ? '1024x1792' : '1024x1024';
      const resp = await fetch(`${gw.baseUrl}/images/generations`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gw.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt,
          n: 1,
          size,
          response_format: 'b64_json',
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          data?: Array<{ b64_json?: string; url?: string }>;
        };
        const first = json.data?.[0];
        if (first?.b64_json) {
          return {
            ok: true,
            dataBase64: first.b64_json,
            mimeType: 'image/png',
            model: 'gateway-image',
          };
        }
      }
    } catch (err) {
      console.warn('Gateway image generation failed:', err instanceof Error ? err.message : 'unknown');
    }
  }

  return {
    ok: false,
    errorMessage:
      'ছবি তৈরি করার সেবা এই মুহূর্তে চালু নেই বা পেইড ইমেজ মডেল কী কনফিগার করা হয়নি। Settings > Secrets বা Admin Gateway যাচাই করুন।',
  };
}
