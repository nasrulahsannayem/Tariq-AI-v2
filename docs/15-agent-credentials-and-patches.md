# ১৫. AI Agent ক্রেডেনশিয়াল, কনফিগ ও প্যাচ গাইড

এই গাইডটি তৈরি করা হয়েছে যাতে যেকোনো AI coding agent (Claude Code, Codex, Cursor, Gemini, Copilot, Cloud Agent) বা ডেভেলপার **কয়েক সেকেন্ডেই বুঝতে পারে কোথায় কোন credential/config থাকে এবং কোনো সিক্রেট ফাঁস না করে কীভাবে নিরাপদে আপডেট করতে হয়।**

> **সুরক্ষা নিয়ম (বাধ্যতামূলক):**
> - কখনোই আসল API Key, পাসওয়ার্ড বা private token গিট, ডকুমেন্টেশন, লগ বা ফ্রন্টএন্ড কোডে লিখবেন না।
> - `.env` ফাইল সবসময় git-ignored থাকবে; `.env.example`-এ কেবল খালি প্লেসহোল্ডার থাকবে।

---

## ১. সব Credential ও Config লোকেশনের সম্পূর্ণ ম্যাপ

| কী পরিবর্তন করতে চান | কোথায় থাকে (ফাইল / ভ্যারিয়েবল) | ধরন |
|---|---|---|
| **Google Gemini API Key** | Server Env: `GEMINI_API_KEY` (AI Studio: Settings → Secrets, অথবা লোকাল `.env`) | Secret (Server-only) |
| **OpenAI-compatible AI Gateway URL** | Server Env: `UNIFIED_BASE_URL` **অথবা** `/admin` → *AI Gateway & API* | Config (Server-only) |
| **OpenAI-compatible AI Gateway Key** | Server Env: `UNIFIED_API_KEY` **অথবা** `/admin` → *AI Gateway & API* (AES-256-GCM এনক্রিপ্টেড) | Secret (Server-only) |
| **AES-256-GCM এনক্রিপশন পাসফ্রেজ** | Server Env: `KEY_ENCRYPTION_SECRET` | Secret (Server-only) |
| **মূল ওনার ইমেইল (Auto Admin)** | Server Env: `OWNER_EMAIL` (ডিফল্ট ফোলব্যাক: `tarikul.digital@gmail.com`) | Config (Server-only) |
| **অতিরিক্ত অ্যাডমিন ইমেইলসমূহ** | Server Env: `ADMIN_EMAILS` (কমা দিয়ে আলাদা, যেমন `admin1@gmail.com,admin2@gmail.com`) | Config (Server-only) |
| **ডেভ অ্যাডমিন বাইপাস (শুধু Dev!)** | Server Env: `DEV_ADMIN_BYPASS` (`true` কেবল `NODE_ENV !== 'production'` অবস্থায় কাজ করে) | Dev Flag (Server-only) |
| **Node রানটাইম পরিবেশ** | Server Env: `NODE_ENV` (`production` সেট করুন) | Config (Server-only) |
| **বিশ্বস্ত reverse proxy** | Server Env: `TRUST_PROXY` (কমা-সেপারেটেড IP/CIDR; নিশ্চিত না হলে ফাঁকা রাখুন) | Network trust config |
| **সার্ভার HTTP পোর্ট** | Server Env: `PORT` (ডিফল্ট `3000`) | Config (Server-only) |
| **Firebase Web SDK কনফিগ** | `/firebase-applet-config.json` (`projectId`, `appId`, `apiKey`, `authDomain`, `storageBucket`, `messagingSenderId`, `oAuthClientId`) | Public Web Config |
| **Cloud Firestore Database ID** | `/firebase-applet-config.json` → `firestoreDatabaseId` | Public Web Config |
| **Firestore ডেটা স্কিমা (IR)** | `/firebase-blueprint.json` | Schema Blueprint |
| **Firestore সিকিউরিটি রুলস (Admin ইমেইলসহ)** | `/firestore.rules` (`isAdmin()` ফাংশনের `email in [...]` তালিকা) | Security Rules |
| **সার্ভার অ্যাডমিন কী-স্টোর (JSON)** | `/.data/tariq-ai-db.json` (git-ignored, অ্যাটমিক রাইট) | Local Runtime Data |
| **এক্সটারনাল PostgreSQL স্কিমা** | `/database/001_tariq_ai_postgres.sql` | SQL DDL Reference |

## ১.১ বর্তমান deploy boundary

বর্তমান GitHub publish workflow `scripts/build-live.sh` চালিয়ে `live` branch তৈরি করে। এই script এখন PHP starter API এবং `web/public/` কপি করে; Node `server.ts`, root React/Vite bundle, Firebase auth, chat ও admin API প্রকাশ করে না। PHP API-তে শুধু `/api/health` ও `/api/stream-test` আছে। তাই এই তালিকার Node/Firebase/provider credentials বর্তমান PHP live artifact-এ ব্যবহৃত হচ্ছে না; পূর্ণ অ্যাপের deploy path ঠিক না হওয়া পর্যন্ত production launch করবেন না।

Node app চালানোর জন্য `npm run dev` ও `npm start` `.env` থাকলে সেটি লোড করে। Production hosting-এ secrets-কে host-এর server-side environment-এ দিন; public build বা `VITE_*` variable-এ নয়। `NODE_ENV=production`, `DEV_ADMIN_BYPASS=false` (বা unset) রাখুন। `TRUST_PROXY` কেবল hosting reverse proxy-র সঠিক IP/CIDR জানা থাকলে সেট করুন; `true` বা wildcard trust ব্যবহার করবেন না।

### লাইভ করার আগে মালিকের হাতে করতে হবে

1. Hosting-এ Node.js app চালানো সমর্থিত কি না নিশ্চিত করুন; বর্তমান workflow কেবল PHP starter প্রকাশ করে। Node hosting বেছে নিলে root Vite build ও Express server-কে একসঙ্গে প্রকাশ করার deployment path তৈরি/যাচাই করুন। PHP-only hosting থাকলে backend port না করে আলাদা নিরাপদ Node runtime লাগবে।
2. Hosting server environment-এ `NODE_ENV=production`, `DEV_ADMIN_BYPASS=false`, `OWNER_EMAIL`, provider key (`GEMINI_API_KEY` অথবা `UNIFIED_BASE_URL` + `UNIFIED_API_KEY`) এবং যথেষ্ট দৈর্ঘ্যের `KEY_ENCRYPTION_SECRET` দিন। `ADMIN_EMAILS` ঐচ্ছিক; server থেকে আলাদা Firebase access লাগলে `/admins/{uid}` marker trusted Admin SDK দিয়ে তৈরি করুন।
3. Firebase Console-এ Google Sign-In চালু করুন, `ai.tariqul.digital` ও preview host-গুলো Authorized domains-এ যোগ করুন, named Firestore database তৈরি/নিশ্চিত করুন এবং যাচাইকৃত `firestore.rules` deploy করুন।
4. Provider budget/auto-recharge, guest ও user quota, data persistence/backup এবং reverse proxy IP/CIDR যাচাই করুন। `TRUST_PROXY` অজানা থাকলে ফাঁকা রাখুন।
5. Public DNS ও HTTPS নিশ্চিত করে live host-এ `/api/health` = 200, `/manifest.webmanifest` = JSON manifest, এবং authentication ছাড়া `/api/admin/overview` = 401 যাচাই করুন। Current PHP artifact-এ শেষের দুটি শর্ত পূরণ হয় না।

---

## ২. Firebase প্রজেক্ট বা Credential বদলানোর exact Patch ধাপ

আপনি যখন নতুন Firebase প্রজেক্ট যোগ করবেন বা বর্তমান Firebase প্রজেক্ট পরিবর্তন করবেন, AI agent-কে ঠিক এই **৪টি জায়গা** আপডেট করতে হবে:

1. **`/firebase-applet-config.json`**
   - নতুন প্রজেক্টের Web SDK ভ্যালুগুলো বসান:
     `projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId`, `storageBucket`, `messagingSenderId`, `oAuthClientId`।
   - ক্লায়েন্ট (`src/firebase.ts`) এবং ব্যাকএন্ড টোকেন ভেরিফায়ার (`server/auth.ts`) — **দুটোই স্বয়ংক্রিয়ভাবে এই ফাইল থেকে পড়ে**, তাই আলাদা করে `src/firebase.ts` বা `server/auth.ts` এ কী হার্ডকোড করতে হয় না।
2. **`/src/firebase.ts`**
   - নিশ্চিত করুন `getFirestore(app, firebaseConfig.firestoreDatabaseId)` লাইনটি অক্ষুণ্ণ আছে। (ডিফল্ট `(default)` ডাটাবেস হলে `firestoreDatabaseId` ফাঁকা না রেখে `"(default)"` দিন অথবা প্রোভিশনড নাম ব্যবহার করুন।)
3. **`/firestore.rules`**
   - `isAdmin()`-এ শুধু যাচাইকৃত `OWNER_EMAIL`-এর ঠিকানাটি কোডে থাকে; অতিরিক্ত server admin email এখানে hardcode করবেন না।
   - অতিরিক্ত Firebase admin-কে out-of-band trusted server/Admin SDK দিয়ে `/admins/{uid}` marker দিন। Client থেকে admin marker লেখা নিষিদ্ধই থাকবে।
   - Owner email বদলালে rules-এ owner email-টিও মিলিয়ে পরিবর্তন করুন; সবসময় `request.auth.token.email_verified == true` গার্ড রাখবেন।
   - পরিবর্তন শেষে রুলস ডিপ্লয় করুন (`DeployRules` / `firebase deploy --only firestore:rules`)।
4. **Firebase Console (Google Auth ও Domain Allowlist)**
   - **Authentication → Sign-in method**: Google চালু করুন।
   - **Authentication → Settings → Authorized domains**: আপনার প্রোডাকশন ডোমেইন (`ai.tariqul.digital`) এবং ডেভেলপমেন্ট প্রিভিউ ডোমেইন যুক্ত করুন।

---

## ৩. Owner / Admin ইমেইল পরিবর্তন করার Patch লোকেশন

কোনো ইমেইলকে স্থায়ীভাবে অ্যাডমিন অধিকার দিতে চাইলে ঠিক এই **৩টি জায়গা** মিলিয়ে নিন:

1. **Server Environment:** `OWNER_EMAIL` এবং `ADMIN_EMAILS` (কমা-সেপারেটেড) আপডেট করুন।
2. **`/server/store.ts`:** `isOwnerEmail()` `OWNER_EMAIL` ও `ADMIN_EMAILS` দেখে; অতিরিক্ত admin email কোডে hardcode করবেন না।
3. **`/firestore.rules`:** owner email মিলিয়ে রাখুন। `ADMIN_EMAILS`-এর Firebase access দিতে হলে প্রতিটি অতিরিক্ত admin UID-এর জন্য trusted server/Admin SDK দিয়ে `/admins/{uid}` marker তৈরি করুন; তারপর rules রি-ডিপ্লয় করুন।

---

## ৪. AI Provider / Gateway Key বদলানোর নিয়ম

- **সবচেয়ে সহজ উপায় (রানটাইমে):** অ্যাডমিন হিসেবে `/admin` → **AI Gateway & API** ট্যাবে Base URL, API Key এবং Fast/Deep মডেল সেট করে **Save** ও **Test Connection** চাপুন। কী-টি `AES-256-GCM` দিয়ে এনক্রিপ্ট হয়ে `/.data/tariq-ai-db.json`-এ জমা থাকবে।
- **পরিবেশ ভ্যারিয়েবল দিয়ে (CI/Cloud/Docker):** `GEMINI_API_KEY` অথবা `UNIFIED_BASE_URL` + `UNIFIED_API_KEY` সার্ভারের Secrets/Env-এ সেট করে সার্ভার রিস্টার্ট করুন।
- **মডেল রাউটিং হিন্ট:** `server/ai.ts` ফাইলের `classifyRoute()` এবং `SEARCH_SCOPE_HINTS` দেখুন।

---

## ৫. `DEV_ADMIN_BYPASS` (ডেভেলপমেন্ট বনাম প্রোডাকশন)

- **কোথায় চেক হয়:** `server/auth.ts` (`isDevAdminBypassActive`) এবং `src/api.ts` (`setDevAdminBypass`)।
- **কীভাবে কাজ করে:** কেবল `process.env.NODE_ENV !== 'production' && process.env.DEV_ADMIN_BYPASS === 'true'` থাকলেই ফ্রন্টএন্ডের ইন-মেমরি `x-dev-admin-bypass: 1` হেডার অনুমোদিত হয়।
- **প্রোডাকশনের আগে বাধ্যতামূলক কাজ:**
  - `.env` বা Hosting Secrets-এ `DEV_ADMIN_BYPASS=false` করুন (অথবা ভ্যারিয়েবলটি মুছে দিন)।
  - নিশ্চিত করুন `NODE_ENV=production` সেট করা আছে।

---

## ৬. এক্সটারনাল PostgreSQL মাইগ্রেশন (যদি পরে চান)

বর্তমানে Cloud Firestore (`src/firestoreSync.ts`) ও সার্ভার অ্যাটমিক JSON স্টোর (`server/store.ts`) সক্রিয় আছে। পরে নিজস্ব VPS/Supabase/RDS PostgreSQL-এ নিতে চাইলে:
1. `/database/001_tariq_ai_postgres.sql` চালিয়ে সব টেবিল (`users`, `folders`, `chats`, `messages`, `usage_ledger`, `guest_usage`, `memories`, `knowledge_docs`, `lookouts`, `saved_ideas`, `shop_profiles`, `message_reports`, `skills`, `mcp_connectors`, `app_settings`) তৈরি করুন।
2. `server/store.ts`-এর এক্সপোর্টকৃত ফাংশন সিগনেচারগুলো অক্ষুণ্ণ রেখে Postgres রিপোজিটরি অ্যাডাপ্টার বসান।
3. `DATABASE_URL` বা `SQL_*` ভ্যারিয়েবল কেবল সার্ভার env-এ রাখুন — কখনো ব্রাউজারে নয়।

---

## ৭. যেকোনো AI Agent-এর জন্য ফাইনাল ভেরিফিকেশন কমান্ড

যেকোনো patch শেষে এই কমান্ডগুলো চালিয়ে যাচাই বাধ্যতামূলক:

```bash
# ১. Client TypeScript
npx tsc --noEmit

# ২. Server strict TypeScript
npx tsc --noEmit --module NodeNext --moduleResolution NodeNext --target ES2022 --skipLibCheck --allowImportingTsExtensions server.ts server/ai.ts server/auth.ts server/store.ts

# ৩. Production build + PWA service worker
npm run build

# ৪. Live endpoint smoke checks (সার্ভার চালু থাকা অবস্থায়)
curl -s http://localhost:3000/api/health
curl -s http://localhost:3000/manifest.webmanifest | head -c 120
curl -s -o /dev/null -w "admin_no_auth:%{http_code}\n" http://localhost:3000/api/admin/overview
```
