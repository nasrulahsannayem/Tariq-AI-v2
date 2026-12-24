# AGENTS.md

Instructions for **any AI coding agent** (Claude Code, Codex, Cursor, Gemini, Copilot, Cloud Agent, or others) working in this repository. Detailed product specs live in `docs/` (Bangla). This file states the binding intent in English and wins if anything conflicts.

Read **[TEAMWORK.md](TEAMWORK.md)** for branch conventions and **[docs/15-agent-credentials-and-patches.md](docs/15-agent-credentials-and-patches.md)** before touching Firebase, credentials, gateway keys, or admin auth.

---

## 1. What the Owner Wants

A free, Bangla-first AI chatbot and installable PWA on the owner's own domain (`ai.tariqul.digital`), under the owner's own brand (**Tariq AI**). Users see one calm Scira + Zola chat workspace. The Express 5 backend routes each question (`Auto`, `Fast`, `Deep`, `Web Search`, `Deep Research`), runs Quick Tools, enforces daily quotas, verifies Firebase Google Sign-In, syncs user metadata to Cloud Firestore, and powers the Owner Admin Console (`/admin`).

Owner: **Tarikul Islam** (`tarikul.digital@gmail.com`).

### Current deployment status

The repository contains the intended React/Vite and Express application source, but the current Hostinger publish workflow packages only a PHP starter API and `web/public/`. The published API exposes only `/api/health` and `/api/stream-test`; chat, Firebase auth, admin routes, and the PWA build are not live. Treat production readiness as blocked until a compatible Node/React deployment path is configured and verified.

---

## 2. Locked Owner Decisions (Do Not Change Without Asking)

1. **Free for end users**: Owner controls budgets, daily quotas, and provider bills.
2. **Multi-Provider AI Gateway**: Supports server-side Google Gemini (`GEMINI_API_KEY`) and/or owner-configured OpenAI-compatible gateway (`UNIFIED_BASE_URL` + `UNIFIED_API_KEY`, or AES-256-GCM encrypted in `/admin`).
3. **Public Name**: Always **Tariq AI** (no dot). Never link to or print any unrelated dotted domain variation.
4. **Tech Stack**: Node.js 22 + Express 5 (`server.ts`), React 19 + Vite 6 + Tailwind CSS v4 + `vite-plugin-pwa`, TypeScript, Firebase Auth + Cloud Firestore, atomic JSON server store (plus `database/001_tariq_ai_postgres.sql` for external PostgreSQL).
5. **Production Domain**: `ai.tariqul.digital` (`tariqul.digital` is the owner's portfolio — do not alter portfolio routing).
6. **Clean-Room Licensing**: Never copy AGPL-3.0 (Scira) or commercially restricted (LobeHub) source code. Keep MIT/Apache-2.0 compliance intact.

---

## 3. Non-Negotiable Rules

**Secrets & Credentials**
- NEVER hardcode or commit API keys, `.env`, or service account private keys into git, source files, logs, or docs.
- Keep `.env.example` strictly empty placeholders.
- Admin-entered gateway keys live exclusively on the backend encrypted with `AES-256-GCM`.
- Full credential file map & safe patch guide: `docs/15-agent-credentials-and-patches.md`.

**Auth, RBAC & Dev Bypass**
- Production ALWAYS enforces verified Firebase ID tokens (`server/auth.ts`) and hardened `firestore.rules`.
- `DEV_ADMIN_BYPASS=true` works **only** when `NODE_ENV !== 'production'` and must be set to `false` (or unset) before publishing or sharing links.
- User chats, memories, knowledge docs, lookouts, and ideas are strictly owner-isolated.

**Cost & Safety**
- Reserve daily quota before every chat, image, or translate call; refund automatically on upstream error.
- Keep Phase 3 expensive hooks (`videoGenHook`, `musicGenHook`, `streamResumeHook`) **disabled (`false`) by default**.
- Never write chat message bodies to server logs.

---

## 4. Build & Verification Commands

```bash
npm run dev       # Express 5 + Vite middleware (port 3000)
npx tsc --noEmit  # Client TypeScript check
npx tsc --noEmit --module NodeNext --moduleResolution NodeNext --target ES2022 --skipLibCheck --allowImportingTsExtensions server.ts server/ai.ts server/auth.ts server/store.ts
npm run build     # Production build + PWA assets (dist/)
```

---

## 5. Working Rules for Agents

- Talk to the owner in **simple Bangla** unless he writes in another language.
- Never push directly to `main`; use `feat/a-<topic>`, `feat/b-<topic>`, or `fix/<topic>`.
- Never run long-lived dev servers directly inside non-managed shell sessions; restart via platform controls.
- Keep `README.md`, `ARCHITECTURE.md`, `docs/15-agent-credentials-and-patches.md`, `firebase-blueprint.json`, and `firestore.rules` synchronized whenever behavior or data schemas change.
