# SmartNotepad

A modern cloud-based note-taking application built with Next.js, React, TypeScript, and Tailwind CSS.

## 🚀 Features

- **Next.js 15** application
- **React 19** interface
- **Cloud notes** with Supabase
- **Authentication** with Supabase Auth
- **Persistent user data**
- **Responsive note editor**
- **Modern Tailwind CSS interface**


## AI Web Research

SmartNotepad includes a live web-search panel and an AI research workflow. Search results can be turned into a structured research brief with source links, copied, or inserted into the active note.

Configure at least one provider key as a **server-side** environment variable in Vercel (Project Settings → Environment Variables):

- \`PERPLEXITY_API_KEY\` — preferred; uses Perplexity Sonar with live web search.
- \`GEMINI_API_KEY\` — fallback; uses Gemini with Google Search grounding.
- \`OPENAI_API_KEY\` — fallback; uses the OpenAI Responses API with web search.

The provider order is Perplexity → Gemini → OpenAI. Keys must never use a \`NEXT_PUBLIC_\` prefix. AI research returns a clear setup message if no provider key is configured. The existing web-results search remains available independently.

Optional model overrides:

- \`GEMINI_RESEARCH_MODEL\` (default: \`gemini-2.5-flash\`)
- \`OPENAI_RESEARCH_MODEL\` (default: \`gpt-4.1-mini\`)

## 🛠️ Tech Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- Supabase
- Vercel

## 🛠️ Run Locally

```bash
npm install
npm run dev
```

Open the local development server shown by Next.js.

## 📦 Production Build

```bash
npm run build
npm run start
```

## 🔐 Environment Variables

Configure the required Supabase environment variables in `.env.local`.

Never commit production secrets or API keys to GitHub.

## 📁 Project Structure

```text
SmartNotepad/
├── src/
│   ├── app/
│   ├── components/
│   └── lib/
├── public/
├── package.json
├── next.config.mjs
├── tailwind.config.js
└── README.md
```

## 📌 Project Status

SmartNotepad is an actively developed personal productivity project focused on writing, organizing, and securely storing notes in the cloud.

---

**Built with Next.js, React, TypeScript, Tailwind CSS, and Supabase.**
