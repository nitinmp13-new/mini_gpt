# Mini GPT — AI Agent Builder

> **Live demo:** <https://mini-gpt-lilac.vercel.app>
> **Source:** <https://github.com/nitinmp13-new/mini_gpt>
> **Design doc:** [`DESIGN.md`](./DESIGN.md)

A ChatGPT-style agent builder where users sign in with Google, build their own AI agents with custom instructions, connect them to tools (GitHub, Notion, Slack, Gmail, Drive, Linear, Jira, Confluence, Teams), and give them skills (PR Reviewer, Code Search, Notion Search, Doc Q&A…). The agent can call its tools mid-chat — e.g. "Review https://github.com/owner/repo/pull/42" triggers the PR Reviewer skill, which fetches the diff via GitHub and streams a review back.

Built for an interview case study. Stack chosen so the whole thing deploys free on Vercel + Supabase + Gemini.

> Sign-in is gated by Google OAuth in **Testing** mode — to access the live demo, your email needs to be on the test-users allowlist. Reach out and I'll add you.

## What's in here

| Layer        | Tech                                                                         |
| ------------ | ---------------------------------------------------------------------------- |
| Framework    | Next.js 15 (App Router, TypeScript, Server Components, Server Actions)       |
| UI           | Tailwind CSS + hand-rolled shadcn-style components, Lucide icons, Sonner    |
| Auth         | Auth.js v5 (NextAuth) with Google provider + Drizzle adapter                |
| Database     | Postgres (Supabase free tier) via Drizzle ORM                               |
| LLM          | Google Gemini 2.5 (free tier) with native function calling                  |
| Streaming    | Server-Sent Events for token-by-token + tool-call status                    |
| Encryption   | AES-256-GCM for connector credentials at rest                               |
| Deploy       | Vercel free tier                                                            |

## Demo flow

1. Visit the deployed URL → click **Sign in** → continue with Google.
2. Land in the agent builder. Click **New agent**.
3. Walk the 5-step wizard: Basics → Instructions → Connectors → Skills → Review.
4. Open **Connections** → click **Connect** on GitHub → paste a PAT (`repo` scope). Credentials are AES-encrypted before they hit the DB.
5. Go back to your agent → click **New chat** → type:
   > Review this PR: https://github.com/vercel/next.js/pull/72000
6. The agent calls the `pr_reviewer` skill (you'll see a "Calling pr_reviewer" pill), the server fetches the diff via the GitHub API, feeds it back to Gemini, and streams a structured review into the chat.

### Extending with your own skill (parity with ChatGPT Actions)

7. Open **Skills** in the sidebar → **Create skill**.
8. Pick a tab:
   - **Form** — example: `GET https://api.weatherapi.com/v1/current.json` with `q` (query) and `key` (query) params. Pick API-key auth, put your key as the value, header name = `key` if the API uses it in query — or use `None` and embed it as a query param.
   - **OpenAPI** — paste any OpenAPI 3.x schema and we'll list every operation as its own callable function.
9. Open an agent → **Edit** → **Custom skills** section → toggle the new skill on → Save.
10. Chat: "Get current weather in Berlin." The agent calls the right operation, you see the request/response in a collapsible pill.

## Architecture

```
┌────────────────────────────────────────────────────────────┐
│                       Browser (React)                      │
│   sidebar · chat thread · agent wizard · connections grid  │
└──────────────────────┬─────────────────────────────────────┘
                       │  SSE stream
┌──────────────────────▼─────────────────────────────────────┐
│              Next.js API routes (Edge-able)                │
│   /api/auth/[...nextauth]   Google sign-in                 │
│   /api/agents               CRUD                           │
│   /api/connections          encrypt + store creds          │
│   /api/threads              create chat thread             │
│   /api/threads/[id]/messages SSE: Gemini + tool loop       │
└──────────────────────┬─────────────────────────────────────┘
                       │
       ┌───────────────┼────────────────┐
       ▼               ▼                ▼
   ┌────────┐    ┌────────────┐   ┌─────────────┐
   │Postgres│    │  Gemini    │   │ Connectors  │
   │(Drizzle)│   │  (function │   │ (GitHub now,│
   │         │   │  calling)  │   │ stubs rest) │
   └────────┘    └────────────┘   └─────────────┘
```

**Extensibility points**

- `src/lib/connectors/` — one file per built-in connector. Implement the `ConnectorDef` interface and add to the registry.
- `src/lib/skills/` — one file per built-in skill. Implement `run(ctx, args)` and declare `requiredConnectors`. The skill is automatically exposed as a Gemini function tool to any agent that enables it.
- **`custom_skill` table** — user-uploaded skills are stored per-user. The Skills page lets any user add their own. At chat time, `loadAgentSkillsAndCreds` merges built-in skills + the user's custom ones into a single tool list before calling Gemini.

## Connectors

Real & wired up:

- **GitHub** (PAT) — verifies token, fetches PRs and diffs, code search.

Visible in UI as cards with "Connect" forms, credentials stored but no API calls yet (easy to fill in):

- Slack · Gmail · Google Drive · Microsoft Teams · Notion · Linear · Jira · Confluence

## Skills

### Built-in (in the registry)

Real:

- **PR Reviewer** — input: PR URL. Fetches metadata + full diff, feeds them to Gemini with review instructions.
- **Code Search** — input: query + optional `owner/repo`. Uses GitHub code search.

Visible/stubbed:

- Channel Summarizer · Inbox Triage · Doc Q&A · Issue Triage · Meeting Notes

### Custom skills (the "Actions" equivalent)

Mirrors what OpenAI's ChatGPT agent builder calls **Actions**. From the **Skills** page (sidebar), click **Create skill**. A dialog opens with two tabs:

- **Form** — pick a method, paste a URL, define query/path/header/body parameters, optional API-key auth. Best for one-off endpoints.
- **OpenAPI** — paste a full OpenAPI 3.x schema (JSON or YAML). Each operation in the spec becomes an independent callable function the agent can choose from.

Auth options (per skill):

- **None** — public API
- **API Key** — any header (default `Authorization: Bearer …`), value AES-encrypted at rest

At chat time, every operation of every selected custom skill is exposed to Gemini as a function declaration; when Gemini calls it, the server runs the HTTP request with the right method, URL params, headers, body, and the decrypted auth value attached. Response is JSON-parsed if possible, truncated at 100KB, returned to the model.

## Conversation starters

Each agent can have up to 6 suggested prompt chips that show on its home screen (the same UX as ChatGPT custom GPTs). Clicking a chip creates a new chat and prefills the prompt — you press Enter to send.

## Local development

```bash
npm install
cp .env.example .env.local
# Fill the env vars (see below), then:
npm run db:push       # apply schema to your Postgres
npm run dev
```

Open <http://localhost:3000>.

### Required environment variables

| Variable                | Where to get it                                                                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `AUTH_SECRET`           | Generate: `openssl rand -base64 32`                                                                      |
| `AUTH_GOOGLE_ID`        | <https://console.cloud.google.com/apis/credentials> → Create OAuth client (Web)                          |
| `AUTH_GOOGLE_SECRET`    | Same place                                                                                               |
| `DATABASE_URL`          | Supabase / Neon / any Postgres. Use the **pooled** connection string                                     |
| `GEMINI_API_KEY`        | <https://aistudio.google.com/app/apikey> (free)                                                          |
| `CREDS_ENCRYPTION_KEY`  | Generate: `openssl rand -hex 32` (must be 64 hex chars)                                                  |
| `NEXTAUTH_URL`          | `http://localhost:3000` locally; your Vercel URL in prod                                                 |

### Google OAuth setup

1. <https://console.cloud.google.com> → create a project (or pick one).
2. **APIs & Services → OAuth consent screen** → External → fill app name, support email.
3. **Credentials → Create credentials → OAuth client ID** → Web application.
4. Authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://<your-app>.vercel.app/api/auth/callback/google`
5. Copy Client ID → `AUTH_GOOGLE_ID`, Client secret → `AUTH_GOOGLE_SECRET`.

### Supabase setup

1. <https://supabase.com> → New project (free tier).
2. **Project Settings → Database → Connection string → Connection pooling** (port 6543). Copy as `DATABASE_URL`.
3. Append `?pgbouncer=true&connection_limit=1` if not already present.
4. Run `npm run db:push` locally to create tables.

### Gemini API key

<https://aistudio.google.com/app/apikey> → Create API key. Free tier: 15 RPM on 2.5 Flash, plenty for a demo.

## Deploy to Vercel

1. Push this repo to your GitHub.
2. <https://vercel.com/new> → import the repo.
3. **Environment Variables** section → click **Import .env** and upload a sanitized `.env` containing the 6 production-needed vars: `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `DATABASE_URL`, `GEMINI_API_KEY`, `CREDS_ENCRYPTION_KEY`. **Do NOT** upload `NEXTAUTH_URL` (Auth.js auto-detects from Vercel headers) or any local-only vars.
4. Click **Deploy**. Build takes ~60–90s.
5. After deploy, copy the assigned URL (e.g. `mini-gpt-xyz.vercel.app`).
6. **Add the production URL to Google OAuth** (or sign-in will fail with `redirect_uri_mismatch`):
   - <https://console.cloud.google.com/apis/credentials> → your OAuth client → Authorized redirect URIs → add `https://<your-app>.vercel.app/api/auth/callback/google`. Save.
   - Also add `https://<your-app>.vercel.app` to Authorized JavaScript origins.
7. **Add test users** under OAuth consent screen → Test users → add each reviewer's Gmail (the app is in External + Testing mode by default, so only allowlisted emails can sign in).
8. Visit your URL, sign in, share.

This project's own deploy is at <https://mini-gpt-lilac.vercel.app>.

## Project structure

```
src/
├── app/
│   ├── (app)/                          # protected route group (requires auth)
│   │   ├── _components/sidebar.tsx
│   │   ├── app/
│   │   │   ├── page.tsx                # agents grid (home after sign-in)
│   │   │   ├── connections/            # connector cards page
│   │   │   └── agents/
│   │   │       ├── _components/        # wizard, editor, chat-thread, message-parts
│   │   │       ├── new/page.tsx
│   │   │       └── [id]/
│   │   │           ├── page.tsx        # agent overview + recent chats
│   │   │           ├── edit/page.tsx
│   │   │           └── threads/[threadId]/page.tsx  # chat
│   │   └── layout.tsx                  # sidebar + main
│   ├── api/
│   │   ├── auth/[...nextauth]/         # Auth.js handlers
│   │   ├── agents/                     # CRUD
│   │   ├── connections/                # store encrypted creds
│   │   └── threads/[id]/messages/      # SSE: Gemini + tool-calling loop
│   ├── signin/page.tsx
│   ├── page.tsx                        # public landing
│   └── layout.tsx
├── auth.ts                             # Auth.js v5 config
├── middleware.ts                       # protects /app/*
├── components/
│   ├── theme-provider.tsx
│   ├── connector-logo.tsx
│   └── ui/                             # hand-rolled shadcn-style primitives
├── db/schema.ts                        # Drizzle: users, agents, connections, threads, messages
└── lib/
    ├── agent-runtime.ts                # loads skills + decrypted creds
    ├── auth.ts → see src/auth.ts
    ├── crypto.ts                       # AES-GCM
    ├── db.ts                           # Drizzle client
    ├── env.ts                          # Zod-validated env
    ├── gemini.ts                       # SDK + skill→Tool conversion
    ├── gemini-models-client.ts         # client-safe model list
    ├── connectors/                     # GitHub + 8 stubs
    └── skills/                         # PR Reviewer + Code Search + 5 stubs
```

## License

MIT
