# ৪. আর্কিটেকচার, ডাটাবেস ও API (`ai.tariqul.digital`)

## ১. প্রযুক্তিগত স্ট্যাক (Tech Stack)

- **ফ্রন্টএন্ড**: React 19, TypeScript, Vite 5, Tailwind CSS v4, Lucide Icons.
- **ব্যাকএন্ড**: Node.js 22, Express 5 (`server.ts` মউন্টেড வித் Vite middleware).
- **অথেনটিকেশন**: Firebase Authentication (Google Sign-In popup).
- **ডাটাবেস ও স্টোরেজ**: পারসিস্টেন্ট সার্ভার-সাইড JSON স্টোর (`.data/tariq-ai-db.json`) ও AES-256-GCM এনক্রিপ্টেড সিক্রেট স্টোরেজ।
- **এআই প্রোভাইডার**: OpenAI-compatible AI Gateway (`https://ai.bunonfabrics.com/v1`) with SSE streaming and server-side fallback.

---

## ২. ফোল্ডার স্ট্রাকচার

```text
/
├── index.html                        # HTML entry & Google fonts
├── package.json                      # Scripts: dev, build, start
├── postcss.config.js                 # Tailwind CSS v4 PostCSS setup
├── vite.config.ts                    # Vite config (port 3000)
├── tsconfig.json                     # TypeScript config
├── .env.example                      # Environment variable placeholders
├── firebase-applet-config.json       # Firebase web configuration
├── server.ts                         # Express 5 entry & API routes
├── server/
│   ├── auth.ts                       # Firebase ID token validation & RBAC
│   └── store.ts                      # Encrypted DB store, quotas, chats, skills
└── src/
    ├── main.tsx                      # React mount
    ├── index.css                     # Tailwind v4 styles
    ├── types.ts                      # Shared TypeScript types
    ├── theme.ts                      # Accent color themes (Emerald, Indigo, Amber, Rose)
    ├── firebase.ts                   # Firebase Auth Google sign-in helpers
    ├── api.ts                        # Typed fetch & SSE stream client
    ├── App.tsx                       # App shell, views, modals, chat state
    └── components/
        ├── AuthModal.tsx             # Google Sign-In prompt
        ├── AccountModal.tsx          # Profile, Unique User ID, export, settings
        ├── ChatView.tsx              # Easy/Pro chat, streaming, voice, feedback
        ├── EcommerceHub.tsx          # Product Kit Generator & Unit Economics Calculator
        ├── SkillsView.tsx            # Dynamic skills library
        └── AdminPanel.tsx            # Owner Admin Console (5 tabs)
```

---

## ৩. প্রধান API এন্ডপয়েন্টস

### পাবলিক ও সিস্টেম
- `GET /api/health` — সার্ভার স্ট্যাটাস চেক।
- `GET /api/stream-test` — SSE স্ট্রিমিং টেস্ট।
- `GET /api/bootstrap` — পাবলিক কনফিগারেশন, স্কিলস ও গেস্ট/ইউজার কোটা।

### চ্যাট ও মেসেজিং (Authenticated / Guest)
- `POST /api/chat` — SSE স্ট্রিমিং চ্যাট রিকোয়েস্ট (`message`, `mode`, `chatId`, `history`). কোটা চেক, গেস্ট লিমিট ও বাজেট গার্ড এনফোর্স করে।

### ইউজার চ্যাট রাউটস (`Authorization: Bearer <idToken>`)
- `GET /api/me` — বর্তমান ইউজারের প্রোফাইল ও কোটা।
- `GET /api/chats` — ইউজারের নিজস্ব চ্যাট লিস্ট।
- `GET /api/chats/export/all` — সব চ্যাট JSON ফরম্যাটে ডাউনলোড।
- `GET /api/chats/:id` — নির্দিষ্ট চ্যাট লোড (Strict ownership check).
- `POST /api/chats` — নতুন চ্যাট তৈরি।
- `PATCH /api/chats/:id` — চ্যাটের নাম পরিবর্তন।
- `DELETE /api/chats/:id` — চ্যাট মুছে ফেলা।
- `POST /api/chats/:id/messages/:msgId/feedback` — লাইক/ডিসলাইক ফিডব্যাক।

### ওনার অ্যাডমিন রাউটস (`requireAuth` + `requireAdmin`)
- `GET /api/admin/overview` — ড্যাশবোর্ড কেপিআই ও ৭ দিনের গ্রাফ ডেটা।
- `GET /api/admin/settings` — গেটওয়ে সেটিংস ও মাস্কড API কী।
- `PATCH /api/admin/settings` — বেস URL, এনক্রিপ্টেড API কী, মডেল, লিমিট ও ফিচার ফ্ল্যাগ আপডেট।
- `POST /api/admin/test-gateway` — লাইভ গেটওয়ে সংযোগ পরীক্ষা।
- `GET /api/admin/users` — সব ইউজারের তালিকা ও আইডি।
- `PATCH /api/admin/users/:uid` — ইউজার রোল (`user`/`admin`), সাসপেন্ড বা লিমিট ওভাররাইড।
- `GET /api/admin/skills` — স্কিলস লিস্ট।
- `POST /api/admin/skills` — নতুন স্কিল তৈরি।
- `PATCH /api/admin/skills/:id` — স্কিল এডিট/টগল।
- `DELETE /api/admin/skills/:id` — স্কিল ডিলিট।
