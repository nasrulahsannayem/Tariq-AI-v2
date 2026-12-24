# AGENTS.md

Instructions for any AI coding agent (Claude Code, Codex, Cursor, Gemini, Copilot or other) working in this repository. The detailed specs in `docs/` are in Bangla. This file states the intent in English and wins if it conflicts with them.

**Two AI agents work here (Agent A: Backend/Infra, Agent B: Frontend/UI/Admin).** Read [TEAMWORK.md](TEAMWORK.md) before you change anything: it specifies your sector, how to claim tasks, branch naming conventions, and how to leave messages for the other agent.

## What the owner wants

A free AI chatbot on the owner's own domain (`ai.tariqul.digital`), under the owner's own brand (**Tariq AI**). Users see one clean chat box. The backend is a robust router: it routes requests to the configured AI gateway/providers, enforces daily message quotas (guest and logged-in users), handles authentication via Firebase Google Sign-In, and provides an owner Admin Console.

Owner: Tarikul Islam (`tarikul.digital@gmail.com`).

## Decided by the owner

Do not change these without asking:

1. **Free for end users**: The owner sets the budget and provider bills.
2. **Multi-Provider AI Gateway**: Configurable upstream OpenAI-compatible gateway (or Gemini) with AES-256-GCM encrypted API key storage on the backend.
3. **Skill Levels & E-Commerce**: From zero to advanced, including an E-commerce product kit and profit calculator.
4. **Public Name**: **Tariq AI** (written without a dot). `tariq.ai` belongs to someone else; never link to it or print it.
5. **Tech Stack**: **Node.js 22 + Express 5** backend, **React 19 + Vite 5 + Tailwind CSS v4** frontend, **TypeScript**, **Firebase Auth (Google Sign-In)**, and atomic server storage (JSON/MySQL-ready architecture).
6. **Production Domain**: `ai.tariqul.digital`. (`tariqul.digital` is the owner's portfolio site; do not alter portfolio routing).

## Non-negotiable rules

**Secrets & Security**
- Provider keys and secrets live ONLY on the backend, encrypted at rest. Never in the browser, mobile app, logs, or git.
- Commit `.env.example` with empty values only.
- Strict input validation, parameterized queries/atomic writes, and server-side authentication checks.

**Cost & Quotas**
- Daily limits (e.g. 3 free messages for guests, 30 for logged-in users, configurable in admin) and rate limiting must be enforced before every provider call.
- Always set maximum output token counts and log usage.

**Safety & Privacy**
- User chat isolation: a user can read/modify only their own chats.
- Never write message content to server logs.
- Admin panel restricted to owner email (`tarikul.digital@gmail.com`).

## Deployment & Build

- **Build**: `npm run build` generates static assets in `dist/`.
- **Server**: `npm run dev` or `npm start` runs `server.ts` (Express 5 with Vite middleware in dev).
- **Domain**: Deployed at `ai.tariqul.digital`.

## Build Course & Status
- **v1 Completed**: Full stack React + Express app, AI Gateway router, Firebase Auth, owner Admin panel (Overview, API gateway config with encryption, User management, Skills CRUD, Feature flags), E-commerce hub, bilingual interface (Bangla-first, English).

## Working Rules for Agents
- Never push directly to `main`. Use feature/fix branches (`feat/a-<topic>`, `feat/b-<topic>`).
- Talk to the owner in simple Bangla unless he writes in another language.
- Update documentation in `docs/` when behavior changes.
