import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

// Load local .env in development only without overriding platform-injected secrets.
if (process.env.NODE_ENV !== 'production') {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        const val = line.slice(eq + 1).trim();
        if (key && !(key in process.env)) {
          process.env[key] = val;
        }
      }
    }
  } catch {
    // ignore malformed local .env
  }
}
import {
  attachOptionalAuth,
  requireAdmin,
  requireAuth,
  type AuthedRequest,
} from './server/auth.ts';
import {
  addKnowledgeDoc,
  addMessageReport,
  addUserIdea,
  addUserMemory,
  appendMessagesToChat,
  branchUserChat,
  buildKnowledgeContext,
  buildMemoryContext,
  createChatShare,
  createLookout,
  createMcpConnector,
  createSkill,
  createUserChat,
  createUserFolder,
  deleteKnowledgeDoc,
  deleteLookout,
  deleteMcpConnector,
  deleteSkill,
  deleteUserAccountData,
  deleteUserChat,
  deleteUserFolder,
  deleteUserIdea,
  deleteUserMemory,
  exportUsageLedgerCsv,
  exportUserChats,
  getAdminOverviewStats,
  getAdminSettings,
  getLookoutById,
  getPublicConfig,
  getQuotaStatusForGuest,
  getQuotaStatusForUser,
  getResolvedGatewayConfig,
  getSharedSnapshot,
  getShopProfile,
  getSkillById,
  getUserChat,
  importUserChats,
  isSafeExternalUrl,
  listAllSkills,
  listAllUsers,
  listKnowledgeDocs,
  listLookouts,
  listMcpConnectors,
  listMessageReports,
  listUserChats,
  listUserFolders,
  listUserIdeas,
  listUserMemories,
  recordLookoutRun,
  recordUsageLog,
  refundImageQuota,
  refundQuota,
  reserveImageQuota,
  reserveQuota,
  resolveMessageReport,
  revokeChatShare,
  saveShopProfile,
  setMessageFeedback,
  updateAdminSettings,
  updateKnowledgeDoc,
  updateLookout,
  updateMcpConnector,
  updateSkill,
  updateUserAdminFields,
  updateUserChatMeta,
  updateUserIdea,
  updateUserMemory,
} from './server/store.ts';
import {
  buildSystemInstruction,
  generateImageServer,
  runStreamingAi,
} from './server/ai.ts';
import type { ChatAttachment, ChatMessage, CitationSource, CompareVariant, RouteMode, SearchScope } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function sanitizeMode(input: unknown): RouteMode {
  if (input === 'fast' || input === 'deep' || input === 'search' || input === 'research' || input === 'auto') {
    return input;
  }
  return 'auto';
}

const ALLOWED_SEARCH_SCOPES = new Set<SearchScope>([
  'web',
  'reddit',
  'youtube',
  'academic',
  'code',
  'finance',
  'news',
  'github',
  'social',
  'shopping',
  'crypto',
  'translate',
]);

function sanitizeSearchScope(input: unknown): SearchScope {
  if (typeof input === 'string' && ALLOWED_SEARCH_SCOPES.has(input as SearchScope)) {
    return input as SearchScope;
  }
  return 'web';
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function sanitizeAttachments(raw: unknown): ChatAttachment[] {
  if (!Array.isArray(raw)) return [];
  const allowedImageMimes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  const out: ChatAttachment[] = [];
  for (const item of raw.slice(0, 4)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase() : '';
    const dataBase64 = typeof obj.dataBase64 === 'string' ? obj.dataBase64.trim() : '';
    if (!dataBase64 || dataBase64.length > 9_000_000) continue; // ~6.7MB binary cap
    const isPdf = mimeType === 'application/pdf';
    const isImg = allowedImageMimes.has(mimeType);
    if (!isPdf && !isImg) continue;
    out.push({
      id: typeof obj.id === 'string' ? obj.id.slice(0, 64) : crypto.randomUUID(),
      name: typeof obj.name === 'string' ? obj.name.slice(0, 120) : isPdf ? 'document.pdf' : 'image.png',
      mimeType,
      size: typeof obj.size === 'number' && Number.isFinite(obj.size) ? Math.max(0, Math.floor(obj.size)) : 0,
      kind: isPdf ? 'pdf' : 'image',
      dataBase64,
    });
  }
  return out;
}

async function startServer() {
  const app = express();
  const trustedProxies = (process.env.TRUST_PROXY || '')
    .split(',')
    .map((proxy) => proxy.trim())
    .filter(Boolean);
  app.set('trust proxy', trustedProxies.length > 0 ? trustedProxies : false);
  app.use(express.json({ limit: '12mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'tariq-ai',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Public bootstrap
  app.get('/api/bootstrap', attachOptionalAuth, (req: AuthedRequest, res) => {
    const config = getPublicConfig();
    const user = req.user || null;
    const quota = user
      ? getQuotaStatusForUser(user)
      : getQuotaStatusForGuest(req.guestId || 'anon');

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      config,
      quota,
      user,
      isAdmin: Boolean(user && user.role === 'admin'),
    });
  });

  app.get('/api/stream-test', (_req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.write(`data: ${JSON.stringify({ type: 'ok', message: 'SSE streaming active' })}\n\n`);
    res.end();
  });

  app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      user,
      quota: getQuotaStatusForUser(user),
      isAdmin: user.role === 'admin',
    });
  });

  app.delete('/api/me', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.user!.uid;
    deleteUserAccountData(uid);
    res.json({ deleted: true });
  });

  // --- Idea Machine Saved Board (docs/11-growth-ideas.md) ---
  app.get('/api/ideas', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ideas: listUserIdeas(req.user!.uid) });
  });

  app.post('/api/ideas', requireAuth, (req: AuthedRequest, res) => {
    const result = addUserIdea(req.user!.uid, {
      title: typeof req.body?.title === 'string' ? req.body.title : '',
      category: typeof req.body?.category === 'string' ? req.body.category : undefined,
      audience: typeof req.body?.audience === 'string' ? req.body.audience : undefined,
      budget: typeof req.body?.budget === 'string' ? req.body.budget : undefined,
      details: typeof req.body?.details === 'string' ? req.body.details : undefined,
    });
    if (result.error) {
      res.status(400).json({ error: { code: 'invalid_idea', message: result.error } });
      return;
    }
    res.status(201).json({ idea: result.idea });
  });

  app.patch('/api/ideas/:id', requireAuth, (req: AuthedRequest, res) => {
    const updated = updateUserIdea(req.user!.uid, String(req.params.id || ''), {
      status: req.body?.status,
      title: typeof req.body?.title === 'string' ? req.body.title : undefined,
      details: typeof req.body?.details === 'string' ? req.body.details : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: { code: 'not_found', message: 'আইডিয়া পাওয়া যায়নি।' } });
      return;
    }
    res.json({ idea: updated });
  });

  app.delete('/api/ideas/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteUserIdea(req.user!.uid, String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'আইডিয়া পাওয়া যায়নি।' } });
      return;
    }
    res.json({ deleted: true });
  });

  // --- Shop Profile (docs/12-ecommerce-hub.md) ---
  app.get('/api/shop-profile', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ profile: getShopProfile(req.user!.uid) });
  });

  app.put('/api/shop-profile', requireAuth, (req: AuthedRequest, res) => {
    const profile = saveShopProfile(req.user!.uid, {
      shopName: typeof req.body?.shopName === 'string' ? req.body.shopName : '',
      category: typeof req.body?.category === 'string' ? req.body.category : '',
      deliveryCharge: typeof req.body?.deliveryCharge === 'string' ? req.body.deliveryCharge : '',
      returnPolicy: typeof req.body?.returnPolicy === 'string' ? req.body.returnPolicy : '',
      tone: req.body?.tone,
    });
    res.json({ profile });
  });

  // --- Message Safety Report (docs/06 & docs/09) ---
  app.post('/api/reports', attachOptionalAuth, (req: AuthedRequest, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
    const snippet = typeof req.body?.snippet === 'string' ? req.body.snippet : '';
    const report = addMessageReport({
      reporterUid: req.user?.uid || null,
      reporterEmail: req.user?.email || null,
      chatId: typeof req.body?.chatId === 'string' ? req.body.chatId : null,
      messageId: typeof req.body?.messageId === 'string' ? req.body.messageId : null,
      reason,
      snippet,
    });
    res.status(201).json({ report });
  });

  // --- Shared Chat Read-Only Public Snapshot ---
  app.get('/api/share/:shareId', (req, res) => {
    const shareId = String(req.params.shareId || '').trim();
    if (!/^[a-f0-9]{8,24}$/i.test(shareId)) {
      res.status(404).json({ error: { code: 'not_found', message: 'শেয়ার করা চ্যাটটি পাওয়া যায়নি।' } });
      return;
    }
    const snapshot = getSharedSnapshot(shareId);
    if (!snapshot) {
      res.status(404).json({ error: { code: 'not_found', message: 'শেয়ার করা চ্যাটটি পাওয়া যায়নি বা মুছে ফেলা হয়েছে।' } });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ share: snapshot });
  });

  // --- Folders ---
  app.get('/api/folders', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ folders: listUserFolders(req.user!.uid) });
  });

  app.post('/api/folders', requireAuth, (req: AuthedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name : '';
    const folder = createUserFolder(req.user!.uid, name);
    if (!folder) {
      res.status(400).json({ error: { code: 'invalid_folder', message: 'ফোল্ডারের সঠিক নাম দিন।' } });
      return;
    }
    res.status(201).json({ folder });
  });

  app.delete('/api/folders/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteUserFolder(req.user!.uid, String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'ফোল্ডার পাওয়া যায়নি।' } });
      return;
    }
    res.json({ deleted: true });
  });

  // --- User Memory ---
  app.get('/api/memory', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ memories: listUserMemories(req.user!.uid) });
  });

  app.post('/api/memory', requireAuth, (req: AuthedRequest, res) => {
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const memory = addUserMemory(req.user!.uid, content);
    if (!memory) {
      res.status(400).json({ error: { code: 'invalid_memory', message: 'মেমরি তথ্য সঠিকভাবে লিখুন।' } });
      return;
    }
    res.status(201).json({ memory });
  });

  app.patch('/api/memory/:id', requireAuth, (req: AuthedRequest, res) => {
    const memory = updateUserMemory(req.user!.uid, String(req.params.id || ''), {
      content: typeof req.body?.content === 'string' ? req.body.content : undefined,
      enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
    });
    if (!memory) {
      res.status(404).json({ error: { code: 'not_found', message: 'মেমরি পাওয়া যায়নি।' } });
      return;
    }
    res.json({ memory });
  });

  app.delete('/api/memory/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteUserMemory(req.user!.uid, String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'মেমরি পাওয়া যায়নি।' } });
      return;
    }
    res.json({ deleted: true });
  });

  // --- Document Knowledge Base ---
  app.get('/api/knowledge', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ docs: listKnowledgeDocs(req.user!.uid) });
  });

  app.post('/api/knowledge', requireAuth, (req: AuthedRequest, res) => {
    const result = addKnowledgeDoc(req.user!.uid, {
      title: typeof req.body?.title === 'string' ? req.body.title : '',
      content: typeof req.body?.content === 'string' ? req.body.content : '',
      fileName: typeof req.body?.fileName === 'string' ? req.body.fileName : undefined,
    });
    if (result.error) {
      res.status(400).json({ error: { code: 'invalid_doc', message: result.error } });
      return;
    }
    res.status(201).json({ doc: result.doc });
  });

  app.patch('/api/knowledge/:id', requireAuth, (req: AuthedRequest, res) => {
    const doc = updateKnowledgeDoc(req.user!.uid, String(req.params.id || ''), {
      title: typeof req.body?.title === 'string' ? req.body.title : undefined,
      content: typeof req.body?.content === 'string' ? req.body.content : undefined,
      enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
    });
    if (!doc) {
      res.status(404).json({ error: { code: 'not_found', message: 'ডকুমেন্ট পাওয়া যায়নি।' } });
      return;
    }
    res.json({ doc });
  });

  app.delete('/api/knowledge/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteKnowledgeDoc(req.user!.uid, String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'ডকুমেন্ট পাওয়া যায়নি।' } });
      return;
    }
    res.json({ deleted: true });
  });

  // --- Scheduled Lookouts (Scira Lookouts) ---
  app.get('/api/lookouts', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ lookouts: listLookouts(req.user!.uid) });
  });

  app.post('/api/lookouts', requireAuth, (req: AuthedRequest, res) => {
    const result = createLookout(req.user!.uid, {
      topic: typeof req.body?.topic === 'string' ? req.body.topic : '',
      scope: sanitizeSearchScope(req.body?.scope),
      frequency: req.body?.frequency === 'weekly' ? 'weekly' : 'daily',
    });
    if (result.error) {
      res.status(400).json({ error: { code: 'invalid_lookout', message: result.error } });
      return;
    }
    res.status(201).json({ lookout: result.lookout });
  });

  app.patch('/api/lookouts/:id', requireAuth, (req: AuthedRequest, res) => {
    const lookout = updateLookout(req.user!.uid, String(req.params.id || ''), {
      topic: typeof req.body?.topic === 'string' ? req.body.topic : undefined,
      scope: req.body?.scope ? sanitizeSearchScope(req.body.scope) : undefined,
      frequency: req.body?.frequency === 'daily' || req.body?.frequency === 'weekly' ? req.body.frequency : undefined,
      enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
    });
    if (!lookout) {
      res.status(404).json({ error: { code: 'not_found', message: 'লুকআউট পাওয়া যায়নি।' } });
      return;
    }
    res.json({ lookout });
  });

  app.delete('/api/lookouts/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteLookout(req.user!.uid, String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'লুকআউট পাওয়া যায়নি।' } });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/lookouts/:id/run', requireAuth, async (req: AuthedRequest, res) => {
    const item = getLookoutById(req.user!.uid, String(req.params.id || ''));
    if (!item) {
      res.status(404).json({ error: { code: 'not_found', message: 'লুকআউট পাওয়া যায়নি।' } });
      return;
    }
    const reservation = reserveQuota({ user: req.user, guestId: req.guestId });
    if (!reservation.allowed) {
      res.status(429).json({
        error: { code: reservation.code, message: 'আজকের মেসেজ লিমিট শেষ হয়েছে।' },
        quota: reservation.quota,
      });
      return;
    }
    const start = Date.now();
    const gw = getResolvedGatewayConfig();
    const sys = buildSystemInstruction(
      gw.systemPrompt,
      'search',
      'You are running a scheduled Lookout briefing. Give a concise, up-to-date summary in simple Bangla (or English if the topic is in English) with bullet highlights and verifiable source references.',
      undefined,
      item.scope
    );
    const out = await runStreamingAi({
      message: `Provide a fresh update briefing on this tracked topic: ${item.topic}`,
      history: [],
      mode: 'search',
      systemInstruction: sys,
      webSearch: true,
      searchScope: item.scope,
      onChunk: () => {},
    });
    if (!out.ok || !out.fullReply) {
      const refunded = refundQuota({ user: req.user, guestId: req.guestId });
      res.status(503).json({
        error: { code: 'run_failed', message: out.errorMessage || 'আপডেট আনা যায়নি।' },
        quota: refunded,
      });
      return;
    }
    const latencyMs = Date.now() - start;
    recordUsageLog({
      actorType: 'user',
      actorId: req.user!.uid,
      kind: 'chat',
      mode: 'search',
      model: out.usedModel,
      estimatedTokens: estimateTokens(item.topic) + estimateTokens(out.fullReply),
      latencyMs,
    });
    const updated = recordLookoutRun(req.user!.uid, item.id, {
      summary: out.fullReply,
      model: out.usedModel,
      sources: out.sources,
      latencyMs,
    });
    res.json({ lookout: updated, quota: reservation.quota });
  });

  // --- MCP Connectors (Read public list) ---
  app.get('/api/mcp', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ connectors: listMcpConnectors() });
  });

  // --- Chats ---
  app.get('/api/chats', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ chats: listUserChats(req.user!.uid) });
  });

  app.get('/api/chats/export/all', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      exportedAt: new Date().toISOString(),
      userId: req.user!.uid,
      chats: exportUserChats(req.user!.uid),
    });
  });

  app.post('/api/chats/import', requireAuth, (req: AuthedRequest, res) => {
    const result = importUserChats(req.user!.uid, req.body?.data);
    if (result.importedCount === 0) {
      res.status(400).json({
        error: {
          code: 'invalid_import',
          message: 'বৈধ Tariq AI বা ChatGPT JSON ফাইল নির্বাচন করুন।',
        },
      });
      return;
    }
    res.status(201).json(result);
  });

  app.get('/api/chats/:id', requireAuth, (req: AuthedRequest, res) => {
    const chat = getUserChat(req.user!.uid, String(req.params.id || ''));
    if (!chat) {
      res.status(404).json({ error: { code: 'not_found', message: 'চ্যাটটি পাওয়া যায়নি।' } });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ chat });
  });

  app.post('/api/chats', requireAuth, (req: AuthedRequest, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title : undefined;
    const folderId = typeof req.body?.folderId === 'string' ? req.body.folderId : null;
    const chat = createUserChat(req.user!.uid, title, folderId);
    res.status(201).json({ chat });
  });

  app.patch('/api/chats/:id', requireAuth, (req: AuthedRequest, res) => {
    const chat = updateUserChatMeta(req.user!.uid, String(req.params.id || ''), {
      title: typeof req.body?.title === 'string' ? req.body.title : undefined,
      pinned: typeof req.body?.pinned === 'boolean' ? req.body.pinned : undefined,
      folderId:
        req.body?.folderId === null || typeof req.body?.folderId === 'string'
          ? req.body.folderId
          : undefined,
    });
    if (!chat) {
      res.status(404).json({ error: { code: 'not_found', message: 'চ্যাটটি পাওয়া যায়নি।' } });
      return;
    }
    res.json({ chat });
  });

  app.post('/api/chats/:id/branch', requireAuth, (req: AuthedRequest, res) => {
    const messageId = typeof req.body?.messageId === 'string' ? req.body.messageId : '';
    const branched = branchUserChat(req.user!.uid, String(req.params.id || ''), messageId);
    if (!branched) {
      res.status(404).json({ error: { code: 'not_found', message: 'চ্যাট ব্রাঞ্চ করা যায়নি।' } });
      return;
    }
    res.status(201).json({ chat: branched });
  });

  app.post('/api/chats/:id/share', requireAuth, (req: AuthedRequest, res) => {
    const snapshot = createChatShare(req.user!.uid, String(req.params.id || ''), req.user!.name);
    if (!snapshot) {
      res.status(404).json({ error: { code: 'not_found', message: 'চ্যাটটি শেয়ার করা যায়নি।' } });
      return;
    }
    res.json({ share: snapshot });
  });

  app.delete('/api/chats/:id/share', requireAuth, (req: AuthedRequest, res) => {
    const ok = revokeChatShare(req.user!.uid, String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'চ্যাট পাওয়া যায়নি।' } });
      return;
    }
    res.json({ revoked: true });
  });

  app.delete('/api/chats/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteUserChat(req.user!.uid, String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'চ্যাটটি পাওয়া যায়নি।' } });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/chats/:id/messages/:msgId/feedback', requireAuth, (req: AuthedRequest, res) => {
    const raw = req.body?.feedback;
    const feedback = raw === 'up' || raw === 'down' ? raw : null;
    const ok = setMessageFeedback(
      req.user!.uid,
      String(req.params.id || ''),
      String(req.params.msgId || ''),
      feedback
    );
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'মেসেজটি পাওয়া যায়নি।' } });
      return;
    }
    res.json({ saved: true, feedback });
  });

  // --- Streaming Chat (Auto routing, Web Search grounding, Deep Research, Vision/PDF, Memory, Temporary mode) ---
  app.post('/api/chat', attachOptionalAuth, async (req: AuthedRequest, res) => {
    const startedAt = Date.now();
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const mode = sanitizeMode(req.body?.mode);
    const chatId = typeof req.body?.chatId === 'string' ? req.body.chatId : undefined;
    const folderId = typeof req.body?.folderId === 'string' ? req.body.folderId : null;
    const temporary = Boolean(req.body?.temporary);
    const webSearch = Boolean(req.body?.webSearch) || mode === 'search' || mode === 'research';
    const searchScope = sanitizeSearchScope(req.body?.searchScope);
    const agentId = typeof req.body?.agentId === 'string' ? req.body.agentId : '';
    const rawCustomAgentPrompt =
      typeof req.body?.agentSystemPrompt === 'string' ? req.body.agentSystemPrompt.trim().slice(0, 1000) : '';
    const attachments = sanitizeAttachments(req.body?.attachments);
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!rawMessage && attachments.length === 0) {
      res.status(400).json({ error: { code: 'empty_message', message: 'অনুগ্রহ করে একটি প্রশ্ন লিখুন বা ফাইল যুক্ত করুন।' } });
      return;
    }
    if (rawMessage.length > 8000) {
      res.status(400).json({ error: { code: 'message_too_long', message: 'প্রশ্নটি অনেক বড়। একটু ছোট করে লিখুন।' } });
      return;
    }

    const reservation = reserveQuota({ user: req.user, guestId: req.guestId });
    if (!reservation.allowed) {
      const code = reservation.code;
      const status = code === 'login_required' ? 401 : code === 'banned' ? 403 : code === 'maintenance' ? 503 : 429;
      const msg =
        code === 'login_required'
          ? 'আপনার আজকের ফ্রি মেসেজ শেষ হয়েছে। চালিয়ে যেতে Google দিয়ে লগইন করুন।'
          : code === 'banned'
            ? 'আপনার অ্যাকাউন্ট সাময়িকভাবে বন্ধ আছে।'
            : code === 'maintenance'
              ? 'সাইটে আপডেটের কাজ চলছে। একটু পরে চেষ্টা করুন।'
              : code === 'budget_exceeded'
                ? 'এই মাসের ফ্রি বাজেট শেষ হয়ে গেছে। পরের মাসে আবার চালু হবে।'
                : 'আজকের মেসেজ লিমিট শেষ হয়েছে। আগামীকাল আবার চেষ্টা করুন।';
      res.status(status).json({ error: { code, message: msg }, quota: reservation.quota });
      return;
    }

    const safeHistory = rawHistory
      .slice(-10)
      .filter((h: unknown): h is { role: string; text: string } => {
        if (!h || typeof h !== 'object') return false;
        const item = h as Record<string, unknown>;
        return (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string';
      })
      .map((h: { role: string; text: string }) => ({
        role: (h.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
        text: h.text.slice(0, 3000),
      }));

    const gw = getResolvedGatewayConfig();
    const skill = agentId ? getSkillById(agentId) : undefined;
    const effectiveAgentPrompt = skill?.systemPrompt || rawCustomAgentPrompt || undefined;
    const memoryContext = buildMemoryContext(req.user?.uid) + buildKnowledgeContext(req.user?.uid);
    const systemInstruction = buildSystemInstruction(
      gw.systemPrompt,
      mode,
      effectiveAgentPrompt,
      memoryContext,
      webSearch ? searchScope : undefined
    );

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort();
    });

    let emittedSources: CitationSource[] = [];

    const effectivePrompt = rawMessage || (attachments.some((a) => a.kind === 'pdf')
      ? 'এই PDF ডকুমেন্টটি পড়ে সহজ বাংলায় মূল কথা ও সারাংশ দাও।'
      : 'এই ছবিটি দেখে সহজ বাংলায় বিস্তারিত ব্যাখ্যা দাও।');

    const result = await runStreamingAi({
      message: effectivePrompt,
      history: safeHistory,
      attachments,
      mode,
      systemInstruction,
      webSearch,
      searchScope: webSearch ? searchScope : undefined,
      signal: abortController.signal,
      onMeta: (model, routedTier, routeReason) => {
        sendEvent({ type: 'meta', model, mode, routedTier, routeReason, quota: reservation.quota });
      },
      onChunk: (text) => {
        sendEvent({ type: 'chunk', text });
      },
      onSources: (sources) => {
        emittedSources = sources;
        sendEvent({ type: 'sources', sources });
      },
    });

    if (!result.ok && !result.fullReply) {
      const refunded = refundQuota({ user: req.user, guestId: req.guestId });
      sendEvent({
        type: 'error',
        message: result.errorMessage || 'এই মুহূর্তে উত্তর দেওয়া যায়নি। একটু পরে আবার চেষ্টা করুন।',
        quota: refunded,
      });
      res.end();
      return;
    }

    const latencyMs = Date.now() - startedAt;
    const estTokens = estimateTokens(effectivePrompt) + estimateTokens(result.fullReply);

    recordUsageLog({
      actorType: req.user ? 'user' : 'guest',
      actorId: req.user ? req.user.uid : req.guestId || 'anon',
      kind: 'chat',
      mode,
      model: result.usedModel,
      estimatedTokens: estTokens,
      latencyMs,
    });

    let savedChatId: string | undefined;
    const assistantMsgId = crypto.randomUUID();
    const sources = result.sources.length > 0 ? result.sources : emittedSources;

    if (req.user && !temporary) {
      const now = new Date().toISOString();
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        text: effectivePrompt,
        mode,
        attachments: attachments.map((a) => ({
          id: a.id,
          name: a.name,
          mimeType: a.mimeType,
          size: a.size,
          kind: a.kind,
        })),
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        text: result.fullReply,
        model: result.usedModel,
        mode,
        routedTier: result.routedTier,
        routeReason: result.routeReason,
        latencyMs,
        sources: sources.length > 0 ? sources : undefined,
        isResearchReport: mode === 'research',
        feedback: null,
        createdAt: now,
      };
      const saved = appendMessagesToChat(req.user.uid, chatId, userMsg, assistantMsg, folderId);
      savedChatId = saved.id;
    }

    sendEvent({
      type: 'done',
      model: result.usedModel,
      routedTier: result.routedTier,
      routeReason: result.routeReason,
      latencyMs,
      sources,
      chatId: savedChatId,
      messageId: assistantMsgId,
      quota: reservation.quota,
    });
    res.end();
  });

  // --- Side-by-Side Compare Mode (runs Fast & Deep simultaneously) ---
  app.post('/api/chat/compare', attachOptionalAuth, async (req: AuthedRequest, res) => {
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const chatId = typeof req.body?.chatId === 'string' ? req.body.chatId : undefined;
    const temporary = Boolean(req.body?.temporary);

    if (!rawMessage) {
      res.status(400).json({ error: { code: 'empty_message', message: 'অনুগ্রহ করে একটি প্রশ্ন লিখুন।' } });
      return;
    }

    const reservation = reserveQuota({ user: req.user, guestId: req.guestId });
    if (!reservation.allowed) {
      res.status(reservation.code === 'login_required' ? 401 : 429).json({
        error: {
          code: reservation.code,
          message:
            reservation.code === 'login_required'
              ? 'তুলনা করতে হলে Google দিয়ে লগইন করুন।'
              : 'আজকের মেসেজ লিমিট শেষ হয়েছে।',
        },
        quota: reservation.quota,
      });
      return;
    }

    const gw = getResolvedGatewayConfig();
    const memoryContext = buildMemoryContext(req.user?.uid) + buildKnowledgeContext(req.user?.uid);

    const runVariant = async (id: string, label: string, mode: 'fast' | 'deep'): Promise<CompareVariant> => {
      const start = Date.now();
      let text = '';
      const sys = buildSystemInstruction(gw.systemPrompt, mode, undefined, memoryContext);
      const out = await runStreamingAi({
        message: rawMessage,
        history: [],
        mode,
        systemInstruction: sys,
        onChunk: (c) => {
          text += c;
        },
      });
      return {
        id,
        label,
        model: out.usedModel || mode,
        mode,
        text: out.ok ? out.fullReply : out.errorMessage || 'উত্তর পাওয়া যায়নি।',
        latencyMs: Date.now() - start,
        sources: out.sources,
      };
    };

    const [fastVar, deepVar] = await Promise.all([
      runVariant('v_fast', 'Fast · Quick Answer', 'fast'),
      runVariant('v_deep', 'Deep · Detailed Analysis', 'deep'),
    ]);

    const variants = [fastVar, deepVar];
    let compareSynthesis = '';
    const hasBangla = /[\u0980-\u09FF]/.test(rawMessage);
    if (fastVar.text && deepVar.text) {
      const synthPrompt = hasBangla
        ? `নিচে একই প্রশ্নের দুটি AI উত্তর দেওয়া হলো। নিজে থেকে নতুন তথ্য যোগ না করে সংক্ষেপে ৩-৪ বুলেট পয়েন্টে লিখে দাও: (১) দুই উত্তরে কোন পয়েন্টে মিল আছে, (২) কোথায় ভিন্নতা বা বাড়তি তথ্য আছে। শেষে লিখবে "নোট: এটি ১০০% যাচাইকৃত নয়, গুরুত্বপূর্ণ তথ্য নিজে যাচাই করুন।"\n\nপ্রশ্ন: ${rawMessage}\n\nউত্তর ১ (Fast):\n${fastVar.text.slice(0, 1200)}\n\nউত্তর ২ (Deep):\n${deepVar.text.slice(0, 1400)}`
        : `Below are two AI responses to the same question. Without inventing new facts, summarize in 3-4 brief bullets: (1) where both agree, (2) where they differ or add extra detail. End with "Note: Not 100% verified — check critical facts independently."\n\nQuestion: ${rawMessage}\n\nResponse 1 (Fast):\n${fastVar.text.slice(0, 1200)}\n\nResponse 2 (Deep):\n${deepVar.text.slice(0, 1400)}`;
      const synthOut = await runStreamingAi({
        message: synthPrompt,
        history: [],
        mode: 'fast',
        systemInstruction: buildSystemInstruction(gw.systemPrompt, 'fast'),
        onChunk: () => {},
      });
      if (synthOut.ok && synthOut.fullReply) {
        compareSynthesis = synthOut.fullReply;
      }
    }

    const totalTokens =
      estimateTokens(rawMessage) * 2 +
      estimateTokens(fastVar.text) +
      estimateTokens(deepVar.text) +
      estimateTokens(compareSynthesis);
    recordUsageLog({
      actorType: req.user ? 'user' : 'guest',
      actorId: req.user ? req.user.uid : req.guestId || 'anon',
      kind: 'chat',
      mode: 'deep',
      model: 'compare-dual',
      estimatedTokens: totalTokens,
      latencyMs: Math.max(fastVar.latencyMs || 0, deepVar.latencyMs || 0),
    });

    let savedChatId: string | undefined;
    const assistantMsgId = crypto.randomUUID();
    if (req.user && !temporary) {
      const now = new Date().toISOString();
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        text: rawMessage,
        mode: 'auto',
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        text: deepVar.text,
        model: 'Compare (Fast vs Deep)',
        mode: 'deep',
        compareVariants: variants,
        compareSynthesis: compareSynthesis || undefined,
        createdAt: now,
      };
      const saved = appendMessagesToChat(req.user.uid, chatId, userMsg, assistantMsg);
      savedChatId = saved.id;
    }

    res.json({
      variants,
      compareSynthesis: compareSynthesis || undefined,
      chatId: savedChatId,
      messageId: assistantMsgId,
      quota: reservation.quota,
    });
  });

  // --- Image Generation with Daily Quota ---
  app.post('/api/generate-image', attachOptionalAuth, async (req: AuthedRequest, res) => {
    const startedAt = Date.now();
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const aspectRatioRaw = req.body?.aspectRatio;
    const aspectRatio: '1:1' | '16:9' | '4:3' | '3:4' | '9:16' =
      aspectRatioRaw === '16:9' || aspectRatioRaw === '4:3' || aspectRatioRaw === '3:4' || aspectRatioRaw === '9:16'
        ? aspectRatioRaw
        : '1:1';
    const chatId = typeof req.body?.chatId === 'string' ? req.body.chatId : undefined;
    const temporary = Boolean(req.body?.temporary);

    if (!prompt) {
      res.status(400).json({ error: { code: 'empty_prompt', message: 'ছবি তৈরির বর্ণনা লিখুন।' } });
      return;
    }

    const reservation = reserveImageQuota({ user: req.user, guestId: req.guestId });
    if (!reservation.allowed) {
      const code = reservation.code;
      const status = code === 'login_required' ? 401 : code === 'disabled' ? 403 : 429;
      const message =
        code === 'login_required'
          ? 'আজকের ফ্রি ছবি তৈরির সীমা শেষ। আরও ছবি তৈরি করতে Google দিয়ে লগইন করুন।'
          : code === 'disabled'
            ? 'অ্যাডমিন প্যানেল থেকে ছবি তৈরি বন্ধ রাখা হয়েছে।'
            : 'আজকের ছবি তৈরির সীমা শেষ হয়েছে। আগামীকাল আবার চেষ্টা করুন।';
      res.status(status).json({ error: { code, message }, quota: reservation.quota });
      return;
    }

    const result = await generateImageServer(prompt, aspectRatio);
    if (!result.ok || !result.dataBase64) {
      const refunded = refundImageQuota({ user: req.user, guestId: req.guestId });
      res.status(503).json({
        error: { code: 'image_failed', message: result.errorMessage || 'ছবি তৈরি করা যায়নি।' },
        quota: refunded,
      });
      return;
    }

    recordUsageLog({
      actorType: req.user ? 'user' : 'guest',
      actorId: req.user ? req.user.uid : req.guestId || 'anon',
      kind: 'image',
      mode: 'auto',
      model: result.model || 'gemini-3.1-flash-lite-image',
      estimatedTokens: 1000,
      latencyMs: Date.now() - startedAt,
    });

    let savedChatId: string | undefined;
    const assistantMsgId = crypto.randomUUID();
    const imageObj = {
      mimeType: result.mimeType || 'image/png',
      dataBase64: result.dataBase64,
      prompt,
      model: result.model || 'gemini-3.1-flash-lite-image',
    };

    if (req.user && !temporary) {
      const now = new Date().toISOString();
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        text: `ছবি তৈরি করুন: ${prompt}`,
        mode: 'auto',
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        text: '',
        model: imageObj.model,
        generatedImage: imageObj,
        latencyMs: Date.now() - startedAt,
        createdAt: now,
      };
      const saved = appendMessagesToChat(req.user.uid, chatId, userMsg, assistantMsg);
      savedChatId = saved.id;
    }

    res.json({
      image: imageObj,
      chatId: savedChatId,
      messageId: assistantMsgId,
      quota: reservation.quota,
    });
  });

  // --- Owner / Admin Routes ---
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ stats: getAdminOverviewStats() });
  });

  app.get('/api/admin/settings', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ settings: getAdminSettings() });
  });

  app.patch('/api/admin/settings', requireAuth, requireAdmin, (req, res) => {
    const result = updateAdminSettings((req.body || {}) as Record<string, unknown>);
    if (result.error) {
      res.status(400).json({ error: { code: 'invalid_settings', message: result.error } });
      return;
    }
    res.json({ settings: result.settings });
  });

  app.post('/api/admin/test-gateway', requireAuth, requireAdmin, async (_req, res) => {
    const gw = getResolvedGatewayConfig();
    if (!gw.apiKey) {
      res.status(400).json({ ok: false, message: 'No external gateway API key configured on the server.' });
      return;
    }
    if (!isSafeExternalUrl(gw.baseUrl)) {
      res.status(400).json({ ok: false, message: 'Gateway URL is invalid or blocked.' });
      return;
    }
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12_000);
      const resp = await fetch(`${gw.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gw.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: gw.fastModel || 'auto:fast',
          messages: [{ role: 'user', content: 'Say OK' }],
          max_tokens: 16,
          stream: false,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const latencyMs = Date.now() - start;
      if (!resp.ok) {
        res.json({ ok: false, status: resp.status, latencyMs, message: `Gateway responded with HTTP ${resp.status}.` });
        return;
      }
      const data = (await resp.json()) as { model?: string };
      res.json({
        ok: true,
        status: resp.status,
        latencyMs,
        model: data.model || gw.fastModel,
        message: `Connected successfully in ${latencyMs} ms.`,
      });
    } catch (err) {
      res.json({
        ok: false,
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : 'Connection failed.',
      });
    }
  });

  app.get('/api/admin/users', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ users: listAllUsers() });
  });

  app.patch('/api/admin/users/:uid', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const result = updateUserAdminFields(String(req.params.uid || ''), req.user!.uid, req.body || {});
    if (result.error) {
      res.status(400).json({ error: { code: 'update_failed', message: result.error } });
      return;
    }
    res.json({ user: result.user });
  });

  app.get('/api/admin/skills', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ skills: listAllSkills() });
  });

  app.post('/api/admin/skills', requireAuth, requireAdmin, (req, res) => {
    const result = createSkill(req.body || {});
    if (result.error) {
      res.status(400).json({ error: { code: 'invalid_skill', message: result.error } });
      return;
    }
    res.status(201).json({ skill: result.skill });
  });

  app.patch('/api/admin/skills/:id', requireAuth, requireAdmin, (req, res) => {
    const result = updateSkill(String(req.params.id || ''), req.body || {});
    if (result.error) {
      res.status(404).json({ error: { code: 'not_found', message: result.error } });
      return;
    }
    res.json({ skill: result.skill });
  });

  app.delete('/api/admin/skills/:id', requireAuth, requireAdmin, (req, res) => {
    const ok = deleteSkill(String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'Skill not found.' } });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/admin/mcp', requireAuth, requireAdmin, (req, res) => {
    const result = createMcpConnector(req.body || {});
    if (result.error) {
      res.status(400).json({ error: { code: 'invalid_mcp', message: result.error } });
      return;
    }
    res.status(201).json({ connector: result.connector });
  });

  app.patch('/api/admin/mcp/:id', requireAuth, requireAdmin, (req, res) => {
    const result = updateMcpConnector(String(req.params.id || ''), req.body || {});
    if (result.error) {
      res.status(400).json({ error: { code: 'update_failed', message: result.error } });
      return;
    }
    res.json({ connector: result.connector });
  });

  app.delete('/api/admin/mcp/:id', requireAuth, requireAdmin, (req, res) => {
    const ok = deleteMcpConnector(String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: { code: 'not_found', message: 'Connector not found.' } });
      return;
    }
    res.json({ deleted: true });
  });

  app.get('/api/admin/reports', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ reports: listMessageReports() });
  });

  app.patch('/api/admin/reports/:id', requireAuth, requireAdmin, (req, res) => {
    const status = req.body?.status === 'resolved' ? 'resolved' : 'open';
    const updated = resolveMessageReport(String(req.params.id || ''), status);
    if (!updated) {
      res.status(404).json({ error: { code: 'not_found', message: 'Report not found.' } });
      return;
    }
    res.json({ report: updated });
  });

  app.get('/api/admin/ledger/export', requireAuth, requireAdmin, (_req, res) => {
    const csv = exportUsageLedgerCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tariq-ai-usage-ledger.csv"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(csv);
  });

  // --- Scira-style Quick Tools Proxy ---
  app.get('/api/tools/weather', async (req, res) => {
    const city = String(req.query.city || 'Dhaka').trim().slice(0, 80);
    if (!city) {
      res.status(400).json({ error: { code: 'invalid_city', message: 'City name is required.' } });
      return;
    }
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 7000);
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
        { signal: ac.signal }
      );
      if (!geoRes.ok) throw new Error('Geocoding failed');
      const geoData = (await geoRes.json()) as {
        results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
      };
      const loc = geoData.results?.[0];
      if (!loc) {
        res.status(404).json({ error: { code: 'city_not_found', message: 'শহরটি খুঁজে পাওয়া যায়নি।' } });
        return;
      }
      const wRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`,
        { signal: ac.signal }
      );
      if (!wRes.ok) throw new Error('Weather fetch failed');
      const wData = (await wRes.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
          weather_code?: number;
        };
      };
      res.json({
        weather: {
          city: loc.name,
          country: loc.country || '',
          temperatureC: wData.current?.temperature_2m ?? null,
          humidity: wData.current?.relative_humidity_2m ?? null,
          windKmh: wData.current?.wind_speed_10m ?? null,
          weatherCode: wData.current?.weather_code ?? 0,
        },
      });
    } catch {
      res.status(503).json({
        error: { code: 'weather_unavailable', message: 'এই মুহূর্তে আবহাওয়ার তথ্য আনা যাচ্ছে না। একটু পর চেষ্টা করুন।' },
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/tools/currency', async (req, res) => {
    const allowed = new Set(['USD', 'BDT', 'EUR', 'GBP', 'SAR', 'AED', 'INR', 'MYR', 'SGD', 'CAD']);
    const from = String(req.query.from || 'USD').toUpperCase().trim();
    const to = String(req.query.to || 'BDT').toUpperCase().trim();
    const amountRaw = Number(req.query.amount ?? 1);
    if (!allowed.has(from) || !allowed.has(to) || !Number.isFinite(amountRaw) || amountRaw < 0 || amountRaw > 1_000_000_000) {
      res.status(400).json({ error: { code: 'invalid_currency', message: 'সঠিক মুদ্রা ও পরিমাণ দিন।' } });
      return;
    }
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 7000);
    try {
      const fxRes = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`, { signal: ac.signal });
      if (!fxRes.ok) throw new Error('FX fetch failed');
      const fxData = (await fxRes.json()) as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string };
      const rate = fxData.rates?.[to];
      if (fxData.result !== 'success' || typeof rate !== 'number') {
        throw new Error('Rate unavailable');
      }
      res.json({
        conversion: {
          from,
          to,
          amount: amountRaw,
          rate: Number(rate.toFixed(4)),
          converted: Number((amountRaw * rate).toFixed(2)),
          updatedAt: fxData.time_last_update_utc || new Date().toISOString(),
        },
      });
    } catch {
      res.status(503).json({
        error: { code: 'currency_unavailable', message: 'লাইভ এক্সচেঞ্জ রেট পাওয়া যাচ্ছে না। একটু পর চেষ্টা করুন।' },
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.post('/api/tools/translate', attachOptionalAuth, async (req: AuthedRequest, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const target = req.body?.target === 'en' ? 'en' : 'bn';
    if (!text || text.length > 1200) {
      res.status(400).json({ error: { code: 'invalid_text', message: 'অনুবাদের জন্য ১ থেকে ১২০০ অক্ষরের লেখা দিন।' } });
      return;
    }
    const reservation = reserveQuota({ user: req.user, guestId: req.guestId });
    if (!reservation.allowed) {
      const code = reservation.code;
      const status = code === 'login_required' ? 401 : code === 'banned' ? 403 : code === 'maintenance' ? 503 : 429;
      res.status(status).json({
        error: { code: code || 'quota_exceeded', message: 'আজকের ফ্রি সীমা শেষ হয়ে গেছে।' },
        quota: reservation.quota,
      });
      return;
    }
    const isGuest = !req.user;
    const actorId = isGuest ? req.guestId : req.user!.uid;
    const started = Date.now();
    try {
      const targetLabel = target === 'bn' ? 'natural, clear Bangla' : 'natural, clear English';
      const result = await runStreamingAi({
        message: `Translate the following text into ${targetLabel}. Return ONLY the translated text without quotes or extra commentary:\n\n${text}`,
        history: [],
        mode: 'fast',
        systemInstruction: 'You are a concise, accurate Bangla-English translator.',
        onChunk: () => {},
      });
      if (!result.ok || !result.fullReply) {
        const refunded = refundQuota({ user: req.user, guestId: req.guestId });
        res.status(503).json({
          error: { code: 'translate_failed', message: result.errorMessage || 'অনুবাদ করা যায়নি। একটু পর আবার চেষ্টা করুন।' },
          quota: refunded,
        });
        return;
      }
      const latencyMs = Date.now() - started;
      recordUsageLog({
        actorType: isGuest ? 'guest' : 'user',
        actorId,
        kind: 'chat',
        mode: 'fast',
        model: result.usedModel,
        estimatedTokens: estimateTokens(text + result.fullReply),
        latencyMs,
      });
      res.json({
        translation: {
          sourceText: text,
          target,
          translatedText: result.fullReply.trim(),
          model: result.usedModel,
          latencyMs,
        },
        quota: isGuest ? getQuotaStatusForGuest(req.guestId) : getQuotaStatusForUser(req.user!),
      });
    } catch {
      refundQuota({ user: req.user, guestId: req.guestId });
      res.status(503).json({
        error: { code: 'translate_failed', message: 'অনুবাদ করা যায়নি। একটু পর আবার চেষ্টা করুন।' },
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.use((_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tariq AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
