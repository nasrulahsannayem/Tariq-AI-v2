# CLAUDE.md: AI Agent Rules & Workflow

Quick operational rules for any AI coding agent working on **Tariq AI** (`ai.tariqul.digital`). Always read `AGENTS.md` and `docs/15-agent-credentials-and-patches.md` before changing auth, Firebase, credentials, or backend routes.

**Deployment status:** The React/Express application is repository source, but the current Hostinger publish pipeline only packages the PHP starter API and `web/public/`. Do not describe the full chat/auth/admin app as live or production-ready until the Node backend and Vite build are actually deployed and smoke-tested.

## 1. Golden Rules
- NEVER commit or push directly to `main` — use `feat/<sector>-<topic>` or `fix/<topic>`.
- NEVER commit `.env`, API keys, or private credentials. Keep `.env.example` empty placeholders only.
- NEVER print or link any unrelated third-party dotted domain variation; public name is always **Tariq AI**.
- Keep Phase 3 expensive extension hooks (`videoGenHook`, `musicGenHook`, `streamResumeHook`) disabled by default.
- Talk to the owner (`tarikul.digital@gmail.com`) in **simple Bangla**.

## 2. Active Architecture
- **Frontend / PWA**: React 19 + Vite 6 + Tailwind CSS v4 + `vite-plugin-pwa` (`src/`, `vite.config.ts`).
- **Backend**: Node.js 22 + Express 5 (`server.ts`, `server/auth.ts`, `server/ai.ts`, `server/store.ts`).
- **Auth & Cloud DB**: Firebase Auth + named Cloud Firestore (`firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`, `src/firestoreSync.ts`).
- **SQL Reference**: `database/001_tariq_ai_postgres.sql` for external PostgreSQL migration.

## 3. Mandatory Verification Before Handover
```bash
npx tsc --noEmit
npx tsc --noEmit --module NodeNext --moduleResolution NodeNext --target ES2022 --skipLibCheck --allowImportingTsExtensions server.ts server/ai.ts server/auth.ts server/store.ts
npm run build
```
Ensure `DEV_ADMIN_BYPASS=false` before sharing or publishing.
