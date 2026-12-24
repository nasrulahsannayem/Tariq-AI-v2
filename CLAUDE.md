# CLAUDE.md: AI Agent Rules & Workflow

These are the operational guidelines for any AI coding agent working on Tariq AI.

## 1. Golden Rules
- NEVER commit or push directly to `main`.
- ALWAYS create a task-specific branch: `feat/<dev>-<topic>` or `fix/<dev>-<topic>` (`a` for backend, `b` for frontend).
- ALWAYS verify the build and type safety (`npm run build` and `npx tsc --noEmit`) before opening a pull request.
- Never commit secrets, `.env` files, or raw API keys.

## 2. Architecture & Stack
- **Stack**: Node.js 22 + Express 5 backend (`server.ts`), React 19 + Vite 5 + Tailwind CSS v4 frontend (`src/`), Firebase Auth, and encrypted server storage.
- **Main Domain**: `ai.tariqul.digital` (Owner: Tarikul Islam, `tarikul.digital@gmail.com`).

## 3. Verification & Testing
- Run `npm run build` to ensure Vite bundles correctly.
- Run `npx tsc --noEmit` to verify TypeScript type-checking.
