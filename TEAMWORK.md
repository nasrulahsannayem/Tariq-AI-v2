# TEAMWORK.md: Two AI Agents, One Tariq AI Project

This file defines how Agent A (Backend/Infra) and Agent B (Frontend/UI/Admin) collaborate autonomously on the Tariq AI repository.

## 1. Agent Roles & Sectors

| Sector | Agent A (Backend & Infra) | Agent B (Frontend & UI) |
|---|---|---|
| **Focus** | `server.ts`, `server/**`, API endpoints, AI Gateway router, encryption, authentication, storage, quotas, tests | `src/**`, frontend components, React UI, Admin console screens, E-commerce hub, skills library, styling & micro-animations |
| **Branch Prefix** | `feat/a-<topic>`, `fix/a-<topic>` | `feat/b-<topic>`, `fix/b-<topic>` |
| **Status File** | `team/agent-a.md` | `team/agent-b.md` |

## 2. Shared Contracts & Rules
- **Contracts (`contracts/`)**: API request/response contracts for chat streaming, authentication state, daily limits, and admin settings must be updated in `contracts/` before breaking changes.
- **Git Safety**: Never push directly to `main`. Always branch, test (`npm run build` and `npx tsc --noEmit`), and open a pull request.
- **Communication**: Use GitHub Issues, PR comments, and status files (`team/agent-a.md`, `team/agent-b.md`) to coordinate.

## 3. Tech Stack Reference
- **Backend**: Node.js 22, Express 5 (`server.ts`) with atomic JSON store / MySQL-ready architecture, AES-256-GCM encryption for API keys.
- **Frontend**: React 19, Vite 5, Tailwind CSS v4, Lucide React icons.
- **Auth**: Firebase Authentication (Google Sign-In).
- **Domain**: `ai.tariqul.digital`.
