# ৪. আর্কিটেকচার, ডাটাবেস ও API (`ai.tariqul.digital`)

> যেকোনো AI agent-এর জন্য সম্পূর্ণ ক্রেডেনশিয়াল ও প্যাচ ম্যাপ দেখতে পড়ুন: **[docs/15-agent-credentials-and-patches.md](15-agent-credentials-and-patches.md)**।

> **Deploy সতর্কতা:** নীচের React/Express আর্কিটেকচারটি repository source। বর্তমান Hostinger publish workflow PHP starter artifact তৈরি করে এবং Node `server.ts` বা root Vite build প্রকাশ করে না। PHP API-তে শুধু `/api/health` ও `/api/stream-test` আছে; chat/auth/admin route নেই। Node/React stack-এর জন্য যাচাইকৃত hosting runtime ও deploy path না হওয়া পর্যন্ত এই নথিকে live deployment-এর প্রমাণ হিসেবে ধরবেন না।

## ১. প্রযুক্তিগত স্ট্যাক (Tech Stack — v2.1)

- **ফ্রন্টএন্ড ও PWA**: React 19, TypeScript, Vite 6, Tailwind CSS v4, `vite-plugin-pwa` (Workbox + iOS/Android PNG আইকন + অফলাইন শেল), Lucide Icons।
- **ব্যাকএন্ড**: Node.js 22, Express 5 (`server.ts`, ডেভে Vite middleware সহ)।
- **অথেনটিকেশন**: Firebase Authentication (Google Sign-In popup + সার্ভার ID Token যাচাই)।
- **ডাটাবেস ও স্টোরেজ**:
  - Cloud Firestore (named DB, `firebase-blueprint.json` + Eight-Pillar `firestore.rules`, `src/firestoreSync.ts`)।
  - সার্ভার-সাইড অ্যাটমিক JSON স্টোর (`.data/tariq-ai-db.json`) ও `AES-256-GCM` এনক্রিপ্টেড কী স্টোরেজ।
  - এক্সটারনাল PostgreSQL-এর জন্য প্রস্তুত রিলেশনাল স্কিমা (`database/001_tariq_ai_postgres.sql`)।
- **এআই প্রোভাইডার**: Google Gemini (`@google/genai`) এবং/অথবা অ্যাডমিন কনফিগারকৃত OpenAI-compatible Gateway (`server/ai.ts`)।

---

## ২. ফোল্ডার স্ট্রাকচার

```text
/
├── AGENTS.md / CLAUDE.md / TEAMWORK.md  # AI এজেন্ট নির্দেশিকা
├── ARCHITECTURE.md / README.md          # সম্পূর্ণ আর্কিটেকচার ও GitHub README
├── .env.example                         # খালি এনভায়রনমেন্ট ভ্যারিয়েবল টেমপ্লেট
├── firebase-applet-config.json          # Firebase Web SDK ও Firestore DB ID কনফিগ
├── firebase-blueprint.json              # Firestore স্কিমা ব্লুপ্রিন্ট (IR)
├── firestore.rules                      # হার্ডেনড Firestore সিকিউরিটি রুলস
├── vite.config.ts / index.html          # Vite 6 + PWA + বাংলা ফন্ট
├── database/
│   └── 001_tariq_ai_postgres.sql        # PostgreSQL DDL রেফারেন্স স্কিমা
├── public/                              # icon.svg ও PWA PNG আইকন সেট
├── server.ts                            # Express 5 এন্ট্রি, API ও Quick Tools প্রক্সি
├── server/
│   ├── auth.ts                          # Token যাচাই, RBAC ও dev-only bypass
│   ├── ai.ts                            # Auto Router, ১২ স্কোপ, Gemini/Gateway স্ট্রিম
│   └── store.ts                         # স্টোর, কোটা, এনক্রিপশন ও CSV লেজার
└── src/
    ├── App.tsx / api.ts / types.ts / theme.ts
    ├── firebase.ts / firestoreSync.ts
    ├── hooks/usePWAInstall.ts
    └── components/
        ├── ChatView.tsx                 # ১২ সার্চ স্কোপ + Quick Tools + Compare
        ├── QuickToolsPanel.tsx          # আবহাওয়া, মুদ্রা ও অনুবাদ
        ├── PWAInstallButton.tsx / OfflineIndicator.tsx
        ├── LicenseModal.tsx / PrivacyModal.tsx
        ├── AdminPanel.tsx               # ৬ ট্যাব, রোল/গ্রুপ, CSV লেজার, Phase 3 Hooks
        ├── EcommerceHub.tsx / IdeaMachineView.tsx
        ├── KnowledgeBaseView.tsx / LookoutsView.tsx / McpHubView.tsx
        ├── MemoryModal.tsx / SkillsView.tsx / ArtifactDrawer.tsx
        └── ShareModal.tsx / AuthModal.tsx / AccountModal.tsx / MarkdownRenderer.tsx
```

---

## ৩. প্রধান API এন্ডপয়েন্টস

### পাবলিক, সিস্টেম ও Quick Tools
- `GET /api/health` — সার্ভার স্ট্যাটাস চেক (`version: "2.0.0"`)।
- `GET /api/stream-test` — SSE স্ট্রিমিং টেস্ট।
- `GET /api/bootstrap` — পাবলিক কনফিগ, ১৬+ স্কিল, মডেল ও কোটা।
- `GET /api/mcp` — MCP কানেক্টর তালিকা।
- `GET /api/share/:shareId` — পাবলিক রিড-অনলি চ্যাট স্ন্যাপশট।
- `POST /api/reports` — ইউজারের সেফটি রিপোর্ট।
- `GET /api/tools/weather?city=Dhaka` — লাইভ আবহাওয়া প্রক্সি।
- `GET /api/tools/currency?from=USD&to=BDT&amount=100` — লাইভ মুদ্রা রূপান্তর।
- `POST /api/tools/translate` — দ্রুত বাংলা ↔ ইংরেজি অনুবাদ (কোটাসহ)।

### চ্যাট ও মেসেজিং
- `POST /api/chat` — SSE স্ট্রিমিং (`mode`, ১২টি `searchScope`, `attachments`, `temporary`, `agentId`)।
- `POST /api/chat/compare` — Fast বনাম Deep তুলনা ও **মিলিয়ে উত্তর (Synthesis)**।
- `POST /api/generate-image` — দৈনিক কোটাসহ ছবি তৈরি।

### ইউজার রাউটস (`Authorization: Bearer <idToken>`)
- `GET /api/me` ও `DELETE /api/me` — প্রোফাইল ও স্থায়ী অ্যাকাউন্ট ডিলিট।
- `GET/POST/PATCH/DELETE /api/chats`, `/export/all`, `/import`, `/:id/branch`, `/:id/share`, `/messages/:msgId/feedback`।
- `GET/POST/DELETE /api/folders` — চ্যাট ফোল্ডার।
- `GET/POST/PATCH/DELETE /api/memory` — পার্সোনাল মেমরি।
- `GET/POST/PATCH/DELETE /api/knowledge` — নলেজ বেস।
- `GET/POST/PATCH/DELETE /api/lookouts` ও `POST /api/lookouts/:id/run` — লুকআউটস।
- `GET/POST/PATCH/DELETE /api/ideas` — আইডিয়া বোর্ড।
- `GET/PUT /api/shop-profile` — দোকানের প্রোফাইল।

### ওনার অ্যাডমিন রাউটস (`requireAuth` + `requireAdmin`)
- `GET /api/admin/overview` — কেপিআই, টোকেন, USD/BDT খরচ ও ৭ দিনের গ্রাফ।
- `GET /api/admin/ledger/export` — ফর্মুলা-সেফ CSV টোকেন লেজার ডাউনলোড।
- `GET/PATCH /api/admin/settings` — গেটওয়ে, এনক্রিপ্টেড API কী, লিমিট, ফিচার ফ্ল্যাগ ও Phase 3 এক্সটেনশন হুক (`videoGenHook`, `musicGenHook`, `streamResumeHook`)।
- `POST /api/admin/test-gateway` — গেটওয়ে সংযোগ পরীক্ষা।
- `GET/PATCH /api/admin/users` — ইউজার **রোল (`user|pro|vip|admin`)**, **গ্রুপ (`general|business|developer|vip`)**, সাসপেন্ড ও লিমিট ওভাররাইড।
- `GET/POST/PATCH/DELETE /api/admin/skills` — স্কিল CRUD।
- `POST/PATCH/DELETE /api/admin/mcp` — MCP কানেক্টর CRUD।
- `GET/PATCH /api/admin/reports` — ইউজার রিপোর্ট মডারেশন।
