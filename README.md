# Tariq AI

ঠিকানা: `ai.tariqul.digital`

নিজের ডোমেইনে, নিজের নামে চলা একটি ফ্রি, বাংলা-প্রথম এআই চ্যাটবট ও ইনস্টলযোগ্য PWA। ইউজার একটাই শান্ত চ্যাটবক্স দেখবেন। পেছনে ব্যাকএন্ড ঠিক করবে প্রশ্নটা `Fast`, `Deep`, `Web Search`, নাকি `Deep Research` মোডে যাবে — এবং Google Gemini বা কনফিগারকৃত OpenAI-compatible গেটওয়ের মাধ্যমে উত্তর দেবে।

> অবস্থা: React 19 + Vite 6 + Tailwind CSS v4 + Express 5 + Firebase Auth-এর পূর্ণ source এই repository-তে আছে; কিন্তু বর্তমান Hostinger deploy শুধু PHP starter API প্রকাশ করে। Chat, auth, admin ও PWA-সহ পূর্ণ app live নয়—production readiness blocked, যতক্ষণ না Node/React deploy path তৈরি ও যাচাই হয়।

নিচের feature তালিকা repository source-এর সক্ষমতা বর্ণনা করে; বর্তমান live site-এ সব ফিচার চালু আছে—এমন দাবি নয়। সুনির্দিষ্ট deploy blocker ও মালিকের পরবর্তী কাজ: [credential ও launch guide](docs/15-agent-credentials-and-patches.md)।

---

## এক নজরে

| বিষয় | সিদ্ধান্ত |
|---|---|
| কার জন্য | সবাই — একদম নতুন থেকে অ্যাডভান্স ইউজার, ই-কমার্স উদ্যোক্তা ও ডেভেলপার |
| ইউজারের খরচ | ফ্রি (দৈনিক চ্যাট/ইমেজ কোটা ও মাসিক বাজেট গার্ডসহ) |
| এআই প্রোভাইডার | Google Gemini (`@google/genai`) এবং/অথবা অ্যাডমিন প্যানেলের OpenAI-compatible গেটওয়ে |
| ডেটাবেস ও স্টোর | Firebase Firestore (`firebase-blueprint.json` + `firestore.rules`) + সার্ভার অ্যাটমিক JSON স্টোর (`.data/tariq-ai-db.json`) + এক্সটারনাল ব্যবহারের জন্য PostgreSQL DDL (`database/001_tariq_ai_postgres.sql`) |
| ডিজাইন মিশ্রণ | Scira সাইডবার ও ১২টি সার্চ স্কোপ, Zola সিঙ্গেল কম্পোজার, Sary-OS অটো রাউটার, Morphic সোর্স কার্ড, NextChat টুল বার ও ১৬টি মাস্ক, LobeHub মেমরি, TypingMind তুলনা ও এজেন্ট, T3 Chat ব্রাঞ্চিং/ইমপোর্ট, LibreChat অ্যাডমিন ও খরচ লেজার |
| লাইসেন্স কমপ্লায়েন্স | সম্পূর্ণ নিজস্ব কোড — কোনো AGPL-3.0 (Scira) বা LobeHub-এর বাণিজ্যিক-সীমাবদ্ধ কোড কপি করা হয়নি |

---

## মূল ফিচারসমূহ

- **স্মার্ট চ্যাট, অটো রাউটিং ও ১২টি সার্চ স্কোপ:** বাংলা-প্রথম (+ ইংরেজি সুইচ), লাইট/ডার্ক থিম, ৪টি অ্যাকসেন্ট রঙ, সার্ভার Auto রাউটার ও রাউটের কারণ প্রদর্শন, **১২টি সার্চ স্কোপ** (`Web`, `News`, `YouTube`, `Reddit`, `Social/X`, `Academic`, `Code`, `GitHub`, `Finance`, `Crypto`, `Shopping`, `Translate`), নাম্বারযুক্ত ক্লিকযোগ্য সোর্স কার্ড, ডিপ রিসার্চ রিপোর্ট, ছবি ও PDF আপলোড, ভয়েস টাইপিং (STT) ও শুনে নেওয়া (TTS), ইমেজ জেনারেশন (দৈনিক সীমাসহ), এবং স্যান্ডবক্সড আর্টিফ্যাক্ট প্রিভিউ।
- **চ্যাটের মধ্যেই কুইক টুল (Scira-স্টাইল):** লাইভ **আবহাওয়া**, **মুদ্রা রূপান্তর** (BDT/USD/EUR/GBP/SAR/AED/INR/MYR/SGD/CAD), এবং দ্রুত **বাংলা ↔ ইংরেজি অনুবাদ** — এক ক্লিকে চ্যাটে পাঠানোর সুবিধাসহ।
- **পূর্ণাঙ্গ PWA ও অফলাইন সাপোর্ট:** Android/Desktop-এ এক ক্লিকে ইনস্টল (`beforeinstallprompt`), iOS Safari-র জন্য গাইড মোডাল, আলাদা `any` ও `maskable` PNG আইকন, `180x180` iOS আইকন, Workbox অ্যাপ-শেল ও ফন্ট ক্যাশিং, এবং অফলাইন ইন্ডিকেটর ব্যানার।
- **চ্যাট কন্ট্রোল ও গভীরতা:** মাঝখান থেকে ব্রাঞ্চিং, টেম্পোরারি (ইনকগনিটো) চ্যাট, ফোল্ডার, পিন, রিনেম, সার্চ, পাবলিক শেয়ার লিংক, **Tariq AI ও ChatGPT (`conversations.json`) ইমপোর্ট/এক্সপোর্ট**, Compare মোড (পাশাপাশি উত্তর + **মিলিয়ে উত্তর / Synthesis**), **সহজ / উদাহরণ / বিস্তারিত** বাটন, **প্রশ্ন গোছান** এবং **রিপোর্ট** বাটন।
- **নলেজ বেস, লুকআউটস ও মেমরি:** ডকুমেন্ট/নোট (`.txt`, `.md`, `.csv`, `.json`) জমা রেখে অটো কনটেক্সটে ব্যবহার, বিষয়ভিত্তিক ব্রিফিং **লুকআউটস (Run Now)**, এবং ইউজার নিজে দেখে এডিট/টগল/ডিলিট করতে পারা **পার্সোনাল মেমরি**।
- **আইডিয়া মেশিন (`docs/11`):** ৩টি সহজ প্রশ্নে ১০টি আইডিয়া → ঝুঁকি/খরচ/৭ দিনের কাজের প্ল্যান → পার্সোনাল **আইডিয়া বোর্ড** (`ভাবছি / করছি / শেষ`)।
- **ই-কমার্স ও অ্যাড হাব (`docs/12`):** দোকানের প্রোফাইল, প্রোডাক্ট কিট, Facebook/Google/TikTok অ্যাড বিশ্লেষণ, **COD Break-even CPA ও ১/২/৩ পিস কম্বো ক্যালকুলেটর**, ইনবক্স থেকে **অর্ডার টেবিল ও CSV**, ইনবক্স/কমেন্ট রিপ্লাই এবং **৩০ দিনের কনটেন্ট ক্যালেন্ডার**।
- **অ্যাডমিন প্যানেল (`/admin`):** ওভারভিউ ও USD/BDT খরচ, **ফর্মুলা-সেফ টোকেন লেজার CSV এক্সপোর্ট**, গেটওয়ে কনফিগারেশন ও টেস্ট, ইউজার **রোল ও গ্রুপ** (`user`/`pro`/`vip`/`admin` এবং `general`/`business`/`developer`/`vip`), ১৬টি স্কিল CRUD, ১২+ ফিচার ফ্ল্যাগ, **ডিফল্ট-বন্ধ ফেজ ৩ এক্সটেনশন হুক** (Video/Music/Stream Resume), MCP কানেক্টর এবং **রিপোর্টস** মডারেশন।
- **নিরাপত্তা ও কমপ্লায়েন্স:** API কী সবসময় ব্যাকএন্ডে এনক্রিপ্ট করে রাখা (`AES-256-GCM`), প্রাইভেট রাউটে Firebase Auth + Firestore Security Rules (Eight Pillars), প্রাইভেসি/১৮+ মোডাল, **লাইসেন্স ও কমপ্লায়েন্স মোডাল**, এবং স্থায়ী অ্যাকাউন্ট ডিলিট।

---

## প্রজেক্ট স্ট্রাকচার

```text
/
├── AGENTS.md                         # যেকোনো AI agent-এর জন্য মাস্টার নিয়ম
├── CLAUDE.md                         # সংক্ষিপ্ত AI agent ওয়ার্কফ্লো গাইড
├── ARCHITECTURE.md                   # সম্পূর্ণ আর্কিটেকচার ও API রেফারেন্স
├── TEAMWORK.md                       # এজেন্ট কো-অর্ডিনেশন নিয়ম
├── llms.txt / llms-full.txt          # AI এজেন্টদের জন্য কুইক ইনডেক্স
├── .env.example                      # খালি এনভায়রনমেন্ট ভ্যারিয়েবল টেমপ্লেট
├── firebase-applet-config.json       # Firebase Web SDK ও Firestore DB ID কনফিগ
├── firebase-blueprint.json           # Firestore ডেটা স্কিমা ব্লুপ্রিন্ট (IR)
├── firestore.rules                   # হার্ডেনড Firestore সিকিউরিটি রুলস
├── vite.config.ts                    # Vite 6 + VitePWA কনফিগারেশন
├── index.html                        # HTML এন্ট্রি, বাংলা ফন্ট ও PWA মেটা ট্যাগ
├── database/
│   └── 001_tariq_ai_postgres.sql     # প্রোডাকশন PostgreSQL রিলেশনাল স্কিমা (DDL)
├── public/
│   ├── icon.svg                      # ব্র্যান্ড ভেক্টর আইকন
│   ├── pwa-192x192.png               # Android/Desktop আইকন (any)
│   ├── pwa-512x512.png               # Splash/Store আইকন (any)
│   ├── pwa-maskable-512x512.png      # নিরাপদ প্যাডিংযুক্ত Maskable আইকন
│   └── apple-touch-icon.png          # iOS Safari PNG আইকন (180x180)
├── server.ts                         # Express 5 সার্ভার, API ও Quick Tools প্রক্সি
├── server/
│   ├── auth.ts                       # Firebase ID Token যাচাই, RBAC ও dev-only bypass
│   ├── ai.ts                         # Auto Router, ১২ সার্চ স্কোপ, Gemini ও Gateway স্ট্রিম
│   └── store.ts                      # অ্যাটমিক JSON স্টোর, কোটা, এনক্রিপশন ও CSV লেজার
├── src/
│   ├── main.tsx / index.css          # React এন্ট্রি ও Tailwind v4 থিম
│   ├── App.tsx                       # মূল অ্যাপ শেল, নেভিগেশন, PWA ও মোডালসমূহ
│   ├── api.ts                        # টাইপড API, SSE স্ট্রিম ও Quick Tools ক্লায়েন্ট
│   ├── firebase.ts                   # Firebase Auth + named Firestore + Error Handler
│   ├── firestoreSync.ts              # নন-ব্লকিং Firestore প্রোফাইল ও চ্যাট সিঙ্ক
│   ├── types.ts / theme.ts           # শেয়ার্ড টাইপ ও ৪টি অ্যাকসেন্ট থিম
│   ├── hooks/
│   │   └── usePWAInstall.ts          # PWA ইনস্টল ও অনলাইন/অফলাইন হুক
│   └── components/
│       ├── ChatView.tsx              # Scira/Zola কম্পোজার, ১২ স্কোপ ও Quick Tools
│       ├── QuickToolsPanel.tsx       # আবহাওয়া, মুদ্রা ও অনুবাদ কার্ড
│       ├── PWAInstallButton.tsx      # ইনস্টল বাটন ও iOS গাইড মোডাল
│       ├── OfflineIndicator.tsx      # অফলাইন কানেক্টিভিটি ব্যানার
│       ├── LicenseModal.tsx          # MIT/Apache-2.0 লাইসেন্স কমপ্লায়েন্স মোডাল
│       ├── PrivacyModal.tsx          # প্রাইভেসি, ১৮+ ও প্রোভাইডার ডিসক্লোজার
│       ├── AdminPanel.tsx            # ওনার অ্যাডমিন কনসোল (৬ ট্যাব + CSV এক্সপোর্ট)
│       ├── EcommerceHub.tsx          # কিট, অ্যাড অ্যানালাইজার, COD প্রফিট, অর্ডার, ইনবক্স
│       ├── IdeaMachineView.tsx       # আইডিয়া জেনারেটর ও বোর্ড
│       ├── KnowledgeBaseView.tsx     # নলেজ বেস আপলোড ও কনটেক্সট টগল
│       ├── LookoutsView.tsx          # শিডিউলড লুকআউটস ও লাইভ রান
│       ├── McpHubView.tsx            # MCP কানেক্টর হাব
│       ├── MemoryModal.tsx           # এডিটেবল পার্সোনাল মেমরি
│       ├── SkillsView.tsx            # ১৬+ স্কিল / মাস্ক লাইব্রেরি
│       ├── ArtifactDrawer.tsx        # স্যান্ডবক্সড HTML/SVG/JS প্রিভিউ
│       ├── ShareModal.tsx            # চ্যাট শেয়ার লিংক ও ভিউয়ার
│       ├── AuthModal.tsx / AccountModal.tsx / MarkdownRenderer.tsx
└── docs/
    ├── 01-frontend-features.md ... 14-developer-hub.md
    └── 15-agent-credentials-and-patches.md  # AI এজেন্টদের জন্য সব ক্রেডেনশিয়াল ও প্যাচ ম্যাপ
```

---

## চালু করা ও বিল্ড

```bash
npm install
cp .env.example .env      # প্রয়োজনীয় ভ্যারিয়েবল পূরণ করুন (কোনো সিক্রেট গিটে দেবেন না)
npm run dev               # Express 5 + Vite middleware (http://localhost:3000)
npx tsc --noEmit          # ফ্রন্টএন্ড টাইপ-চেক
npm run build             # প্রোডাকশন বিল্ড + PWA Service Worker (dist/)
NODE_ENV=production npm start
```

> **সতর্কতা:** প্রোডাকশন বা পাবলিশ করার আগে অবশ্যই `DEV_ADMIN_BYPASS=false` (বা ভ্যারিয়েবলটি বাদ) দিন।

---

## ক্রেডেনশিয়াল ও AI Agent প্যাচ গাইড

আপনি বা যেকোনো AI agent কীভাবে **Firebase**, **Firestore Database ID**, **Gemini API Key**, **OpenAI-compatible Gateway**, **Owner/Admin ইমেইল**, বা **PostgreSQL** পরিবর্তন ও আপডেট করবেন — তার সম্পূর্ণ ফাইল-বাই-ফাইল ম্যাপ আছে:

👉 **[docs/15-agent-credentials-and-patches.md](docs/15-agent-credentials-and-patches.md)**

---

## সম্পূর্ণ ডকুমেন্টেশন তালিকা

1. [ফ্রন্টএন্ড: ইউজার কী কী পাবেন](docs/01-frontend-features.md)
2. [ব্যাকএন্ড ও অ্যাডমিন প্যানেল](docs/02-backend-admin.md)
3. [রাউটারের অ্যালগোরিদম](docs/03-router-algorithm.md)
4. [আর্কিটেকচার, ডাটাবেস ও API](docs/04-architecture.md)
5. [খরচ ও ফ্রি লিমিট](docs/05-cost-and-limits.md)
6. [নিরাপত্তা ও প্রোভাইডারের শর্ত](docs/06-security-and-terms.md)
7. [কাজের ধাপ](docs/07-roadmap.md)
8. [অ্যাডভান্স ফিচার](docs/08-advanced-features.md)
9. [মোবাইল অ্যাপ](docs/09-mobile-app.md)
10. [MCP, বিজ্ঞাপন বিশ্লেষণ ও এজেন্ট](docs/10-mcp-marketing-agents.md)
11. [আইডিয়া মেশিন](docs/11-growth-ideas.md)
12. [ই-কমার্স হাব](docs/12-ecommerce-hub.md)
13. [সবার জন্য: জিরো থেকে অ্যাডভান্স](docs/13-user-levels.md)
14. [কোড হাব](docs/14-developer-hub.md)
15. [AI Agent ক্রেডেনশিয়াল, কনফিগ ও প্যাচ গাইড](docs/15-agent-credentials-and-patches.md)

---

Developed by Nasrul Ahsan Nayem
