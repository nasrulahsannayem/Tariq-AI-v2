# Tariq AI — Full-Stack Architecture & AI Agent Handoff

This document describes the repository source and intended **v2.1** architecture of **Tariq AI** so any developer or AI coding agent (Claude Code, Codex, Cursor, Gemini, Copilot, Cloud Agent) can understand, run, patch credentials, and extend the repository.

> **Deployment status:** This repository has React/Express application source, but the current Hostinger publish workflow generates a PHP starter artifact. The published API only supports `/api/health` and `/api/stream-test`; the chat, Firebase auth, admin API, and PWA app are not live. Production readiness is blocked until the full Node/React deployment path is configured and verified. See the owner launch steps in [docs/15-agent-credentials-and-patches.md](docs/15-agent-credentials-and-patches.md).

> Public brand name: **Tariq AI** (always without a dot).  
> Production domain: `ai.tariqul.digital` (`tariqul.digital` is the owner's portfolio — never modify its routing).  
> For exact credential locations & safe patching procedures, read **[docs/15-agent-credentials-and-patches.md](docs/15-agent-credentials-and-patches.md)**.

---

## 1. Stack Overview

| Layer | Technology | Entry / Location |
|---|---|---|
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS v4 (`@tailwindcss/postcss`), Lucide React | `src/App.tsx`, `src/components/*`, `src/index.css` |
| PWA & Offline | `vite-plugin-pwa` (Workbox precache + Google Fonts `CacheFirst` + `/api` denylist) | `vite.config.ts`, `public/*`, `src/hooks/usePWAInstall.ts` |
| Backend | Node.js 22, Express 5 (`tsx server.ts` in dev, `node server.ts` in prod) | `server.ts`, `server/auth.ts`, `server/ai.ts`, `server/store.ts` |
| Authentication | Firebase Authentication (Google Sign-In popup) + Identity Toolkit lookup | `src/firebase.ts`, `firebase-applet-config.json`, `server/auth.ts` |
| Cloud Database | Cloud Firestore (named DB provisioned) + hardened Eight-Pillar rules | `firebase-blueprint.json`, `firestore.rules`, `src/firestoreSync.ts` |
| Server Storage | Atomic JSON store in `.data/tariq-ai-db.json` (git-ignored) + AES-256-GCM encrypted API keys | `server/store.ts` |
| SQL Migration Ready | Normalized PostgreSQL relational schema DDL (for external Postgres deployment) | `database/001_tariq_ai_postgres.sql` |
| AI Router & Providers | Sary-OS-style auto router + Google Gemini (`@google/genai`) and/or OpenAI-compatible gateway | `server/ai.ts`, `server.ts` |

---

## 2. System Data Flow

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Browser / Installable PWA (React 19)               │
│  Scira Sidebar + Zola Composer + 12 Search Scopes + Quick Tools Bar  │
│  AuthModal · Memory · Knowledge · Lookouts · Ecommerce · Ideas · MCP │
│  Artifact Canvas · Share Viewer · Privacy/18+ · License Compliance   │
│  PWAInstallButton (Chromium/iOS) · OfflineIndicator                  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ HTTPS / SSE (Bearer ID Token + x-guest-id)
         ┌──────────────────────┴───────────────────────┐
         ▼                                              ▼
┌──────────────────────────────┐     ┌──────────────────────────────────┐
│ Cloud Firestore (Named DB)   │     │ Express 5 Backend (Port 3000)    │
│ • /users/{uid} (PII gated)   │     │ • server/auth.ts (RBAC + bypass) │
│ • /users/{uid}/chats/*       │     │ • server/ai.ts (Router + 12 scp) │
│ • /users/{uid}/memories/*    │     │ • /api/tools/* (Weather/FX/Trans)│
│ • /reports/* · /admins/*     │     │ • server/store.ts (Quotas, AES,  │
│ Guarded by firestore.rules   │     │   Chats, Ledger CSV, Skills)     │
└──────────────────────────────┘     └─────────────────┬────────────────┘
                                                       │
                                      ┌────────────────┴────────────────┐
                                      ▼                                 ▼
                           Gemini API (@google/genai)     OpenAI-Compatible Gateway
                           (server-side GEMINI_API_KEY)   (Admin encrypted / env key)
```

---

## 3. Environment Variables & Secrets Boundary

Secrets live **ONLY** on the backend runtime environment (never in `VITE_*` variables, client bundles, logs, or git). Template: `.env.example`.

| Variable | Side | Purpose |
|---|---|---|
| `PORT` | Server | HTTP port (default `3000`) |
| `OWNER_EMAIL` | Server | Verified Google email auto-promoted to `admin` (`tarikul.digital@gmail.com`) |
| `ADMIN_EMAILS` | Server | Optional comma-separated extra admin emails |
| `DEV_ADMIN_BYPASS` | Server | **Dev only** (`true` enables `x-dev-admin-bypass: 1` when `NODE_ENV !== 'production'`; strictly ignored in production) |
| `GEMINI_API_KEY` | Server | Google Gemini API key (`@google/genai`) |
| `UNIFIED_BASE_URL` | Server | Optional OpenAI-compatible AI gateway base URL |
| `UNIFIED_API_KEY` | Server | Optional bearer token for the gateway (or store encrypted via `/admin`) |
| `KEY_ENCRYPTION_SECRET` | Server | Passphrase hashed with SHA-256 for AES-256-GCM encryption of admin-entered keys |

**Public client config (NOT secret):**
- `firebase-applet-config.json` — Contains Firebase Web SDK identifiers (`projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId`, `storageBucket`, `messagingSenderId`, `oAuthClientId`). Restrict API key domains in Google Cloud Console for production.

---

## 4. Backend API Routes Reference

### Public & System
- `GET /api/health` — `{ status: "ok", app: "tariq-ai", version: "2.0.0", timestamp }`
- `GET /api/stream-test` — 5 SSE events verifying non-buffered streaming
- `GET /api/bootstrap` — `{ config, quota, user, isAdmin }` (public config, 16+ skills, models, quotas; zero secrets)
- `GET /api/mcp` — Configured MCP connector list
- `GET /api/share/:shareId` — Public read-only shared chat snapshot
- `POST /api/reports` — Safety/accuracy report submission

### Quick Tools Proxy (Scira-style)
- `GET /api/tools/weather?city=Dhaka` — Live Open-Meteo geocoding + weather (7s timeout)
- `GET /api/tools/currency?from=USD&to=BDT&amount=100` — Live exchange rate conversion (7s timeout, strict currency allowlist)
- `POST /api/tools/translate` — Fast Bangla ↔ English translation (1–1200 chars, quota enforced & refunded on failure)

### Chat, Search, Compare & Image Generation
- `POST /api/chat` — SSE streaming (`meta`, `chunk`, `sources`, `error`, `done`). Supports `mode` (`auto|fast|deep|search|research`), 12 `searchScope` values (`web|reddit|youtube|academic|code|finance|news|github|social|shopping|crypto|translate`), image/PDF `attachments`, `temporary`, and `agentId`.
- `POST /api/chat/compare` — Side-by-side Fast vs Deep comparison + **Compare Synthesis** summary.
- `POST /api/generate-image` — Text-to-image generation with separate daily guest/user quotas.

### Authenticated User Routes (`Authorization: Bearer <firebaseIdToken>`)
- `GET /api/me` / `DELETE /api/me` — Profile/quota and permanent account + data deletion.
- `GET/POST/PATCH/DELETE /api/chats` — Owner-isolated chats (`pinned`, `folderId`, `title`).
- `POST /api/chats/:id/branch` — Branch conversation from any message.
- `POST/DELETE /api/chats/:id/share` — Create or revoke public read-only share link.
- `POST /api/chats/:id/messages/:msgId/feedback` — `up | down | null`.
- `GET /api/chats/export/all` & `POST /api/chats/import` — Export/import Tariq AI JSON or ChatGPT `conversations.json`.
- `GET/POST/DELETE /api/folders` — Chat folders.
- `GET/POST/PATCH/DELETE /api/memory` — Personal editable memory entries.
- `GET/POST/PATCH/DELETE /api/knowledge` — Personal Document Knowledge Base.
- `GET/POST/PATCH/DELETE /api/lookouts` & `POST /api/lookouts/:id/run` — Scheduled topic briefings.
- `GET/POST/PATCH/DELETE /api/ideas` — Idea Machine Board (`thinking|doing|done`).
- `GET/PUT /api/shop-profile` — E-Commerce shop profile.

### Owner / Admin Routes (`requireAuth` + `requireAdmin`)
- `GET /api/admin/overview` — KPIs, 7-day chart data, tokens, estimated USD/BDT cost, model breakdown.
- `GET /api/admin/ledger/export` — Formula-injection-safe CSV download of usage ledger.
- `GET/PATCH /api/admin/settings` — Gateway URL, encrypted API key (`newApiKey` or `"__CLEAR__"`), models, limits, maintenance mode, feature flags, and **Phase 3 extension hooks** (`videoGenHook`, `musicGenHook`, `streamResumeHook` — all `false` by default).
- `POST /api/admin/test-gateway` — Tests live upstream gateway connectivity.
- `GET /api/admin/users` & `PATCH /api/admin/users/:uid` — Manages `role` (`user|pro|vip|admin`), `groupName` (`general|business|developer|vip`), `banned`, and `dailyLimitOverride`.
- `GET/POST/PATCH/DELETE /api/admin/skills` — Skills/Masks CRUD.
- `POST/PATCH/DELETE /api/admin/mcp` — MCP connector CRUD.
- `GET/PATCH /api/admin/reports` — Moderation queue.

---

## 5. Security & Licensing Guarantees

1. **Zero Secret Exposure:** API keys stay strictly on the server (encrypted with AES-256-GCM at rest when entered in `/admin`). Raw keys are never returned by API responses.
2. **Firestore Hardened Rules (`firestore.rules`):** Default-deny catch-all, `isValidId()`, `email_verified == true` for writes, strict `hasAll`/`hasOnly` schema helpers, owner-only PII isolation, server `request.time` integrity, immutable `ownerId`/`createdAt`, action-based updates, and query-enforced `allow list`.
3. **SSRF & CSV Protections:** Gateway and MCP URLs pass `isSafeExternalUrl()`. Admin ledger CSV cells neutralize formula prefixes (`=`, `+`, `-`, `@`).
4. **No Message Content in Logs:** Usage ledger tracks tokens, model, mode, and latency only.
5. **Clean-Room License Compliance:** Built independently using MIT/Apache-2.0-compatible patterns. Zero AGPL-3.0 (Scira) or commercially restricted (LobeHub) code copied.

---

## 6. Verification Checklist (For Any Agent)

Before finishing any PR or change:
```bash
npx tsc --noEmit
npx tsc --noEmit --module NodeNext --moduleResolution NodeNext --target ES2022 --skipLibCheck --allowImportingTsExtensions server.ts server/ai.ts server/auth.ts server/store.ts
npm run build
```
Confirm no secrets, raw API keys, or banned third-party links were added.
