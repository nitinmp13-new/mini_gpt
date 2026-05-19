# Mini GPT — Agent Builder

> A self-hosted, ChatGPT-style agent builder where users create AI agents, connect them to their tools (GitHub, Notion, …), give them skills (built-in or uploaded), and chat with them.

**Author:** Nitin Arora
**Status:** Working prototype — case study
**Repository:** <https://github.com/nitinmp13-new/mini_gpt>
**Live demo:** <https://mini-gpt-lilac.vercel.app>

---

## 1. Executive Summary

Mini GPT is a working clone of OpenAI's "Custom GPT" / agent builder experience. Users sign in with Google, build personal AI agents with custom instructions, connect those agents to real tools (GitHub and Notion are wired end-to-end; 7 more are stubbed for visual completeness), and add skills either from a built-in registry or by uploading their own — via a guided form or by pasting an OpenAPI 3.x schema (the same path ChatGPT calls "Actions").

The Google Gemini API drives the conversation. When an agent decides to use a skill, the server runs the underlying HTTP call with the user's encrypted credentials, feeds the result back to the model, and streams the final answer token-by-token over Server-Sent Events.

The whole stack runs on a free Vercel + Supabase + Gemini deployment, so the live demo can be shared via a public URL.

---

## 2. Goals & Non-Goals

### Goals

| | |
| --- | --- |
| **G1** | Recreate the core ChatGPT agent-builder UX: create agent → connect tools → add skills → chat |
| **G2** | First-class **bring-your-own skill** path — users add tools without writing code, via Form **or** OpenAPI paste, matching ChatGPT Actions |
| **G3** | At least one real, end-to-end working connector (GitHub) plus one real second one to prove the framework (Notion) |
| **G4** | Streaming chat with transparent tool-call inspection (collapsible request/response cards) |
| **G5** | Per-user persistence with Google sign-in and AES-encrypted credential storage |
| **G6** | Deployable for free, shareable via a single public URL |

### Non-Goals

- Multi-tenant org/team management
- Marketplace for sharing agents publicly (ChatGPT's GPT Store)
- Long-running autonomous agents / scheduled tasks
- Knowledge file upload with vector RAG (would need an embeddings pipeline)
- Voice / image input
- OAuth flows for every connector (kept to PAT-style auth for connectors beyond GitHub/Notion — stubs show extensibility surface)

---

## 3. Inspiration: How ChatGPT Handles "Upload a Skill"

OpenAI's Custom GPT builder has a feature called **Actions**. The flow:

1. Inside the GPT builder → **Configure** tab → **Actions** → **Create new action**
2. Three fields appear:
   - **Schema** — paste an OpenAPI 3.1 document (JSON or YAML)
   - **Authentication** — dropdown: `None` / `API Key` (Bearer/Basic/Custom) / `OAuth` (client id, secret, scopes)
   - **Privacy policy URL** — required for published GPTs
3. ChatGPT parses each operation in the spec as a separate callable function
4. At chat time, those operations are exposed to the model as function tools; ChatGPT's backend executes the HTTP request server-side, attaches auth headers, returns the response to the model
5. First time an action runs, the user gets an in-chat **Allow once / Always allow / Decline** consent prompt scoped by domain
6. There's an "ActionsGPT" helper that drafts OpenAPI schemas conversationally for non-developers

Mini GPT mirrors this with **two upload tabs**:

- **Form tab** — for one-off single-endpoint skills (name, method, URL, parameters, auth)
- **OpenAPI tab** — paste full OpenAPI 3.x JSON or YAML (each operation becomes its own callable function)

Both paths produce the same normalized internal representation, run through the same generic HTTP executor at chat time.

---

## 4. Product Walkthrough

### 4.1 Landing & Sign-in

Public landing page → click **Sign in** → Google OAuth → first sign-in provisions a user row in Postgres → user lands inside the agent builder.

### 4.2 The agent builder shell

A ChatGPT-style left sidebar with:

- **+ New agent** button at top
- **Agents** — list of the user's agents with nested chat threads
- **Skills** — manage user-uploaded custom skills
- **Connections** — connect external tools
- User dropdown with sign-out

### 4.3 Agent creation — 6-step wizard

| Step | What's asked |
| --- | --- |
| **1. Basics** | Emoji avatar (tooltips suggest a vibe), name, description, model picker (Gemini 2.5 Flash / Pro / 2.0 Flash) |
| **2. Instructions** | Free-text system prompt |
| **3. Conversation starters** | Up to 6 suggested-prompt chips (rendered on agent home, mirrors ChatGPT) |
| **4. Connectors** | Toggle which tools this agent can use; green "Connected" badge shows already-configured ones |
| **5. Skills** | Two sections — **Built-in** (from the registry) and **Custom (uploaded)**. The latter has an inline **+ New custom skill** button that opens the same dialog as the Skills page — no need to leave the wizard |
| **6. Review** | Final summary before creation |

### 4.4 Connections page

Cards for each connector. Connected ones get a green badge; the rest have **+ Connect** buttons. Clicking **Connect** opens a dialog with the connector's auth fields (e.g. PAT input for GitHub). Credentials are AES-256-GCM encrypted before being stored.

### 4.5 Skills page

The user's custom skills. **+ Create skill** opens a dialog with two tabs:

- **Form** — name, description, HTTP method, URL with `{path_params}` placeholders, parameter list (name, in: query/path/header/body, type, required), static headers, auth (None / API Key with custom header name + prefix)
- **OpenAPI** — paste a 3.x spec (JSON or YAML); each operation in the spec becomes its own callable function

Auth values are AES-encrypted at rest with the same key as connector credentials.

### 4.6 Chat

ChatGPT-style stream with:

- User messages: violet bubble, right-aligned
- Assistant messages: card with subtle border, left-aligned, full markdown + syntax-highlighted code with copy buttons
- Tool calls: collapsible violet pill — click to see arguments
- Tool results: collapsible emerald pill — click to see raw JSON response (errors show as red)
- "Thinking…" indicator with a spinner while waiting
- Token-by-token streaming via SSE

---

## 5. System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                            Browser (React)                            │
│  Sidebar · Agent wizard/editor · Chat thread · Skills/Connections     │
└──────────────┬─────────────────────────────────────────┬─────────────┘
               │ HTTP / SSE                              │ Server actions
               ▼                                         ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    Next.js 15 (App Router, RSC)                       │
│                                                                       │
│  /api/auth/[...nextauth]   Auth.js v5 — Google provider              │
│  /api/agents               CRUD                                       │
│  /api/connections          Encrypt + store + verify credentials       │
│  /api/skills               Normalize + store custom skills            │
│  /api/threads              Create thread                              │
│  /api/threads/[id]/messages SSE: Gemini + function-call loop          │
│                                                                       │
│  middleware.ts             Edge-runtime auth gate (JWT)               │
└──────────────┬───────────────────────────────┬──────────────────────┘
               │                               │
               ▼                               ▼
   ┌──────────────────────┐         ┌────────────────────────┐
   │   Postgres            │         │   Google Gemini API    │
   │   (Supabase free)     │         │   (function calling)   │
   │   Drizzle ORM         │         │                        │
   └──────────────────────┘         └────────────────────────┘
                                              │
                                              │ Function calls
                                              ▼
                         ┌─────────────────────────────────────────┐
                         │       Skill execution layer             │
                         │                                         │
                         │  Built-in skills    Custom HTTP runner  │
                         │  ───────────────    ──────────────────  │
                         │  pr_reviewer        Form-defined ops    │
                         │  code_search        OpenAPI-defined ops │
                         │  notion_search      Auth attached       │
                         │  notion_read_page   (decrypted from DB) │
                         └─────────────────────────────────────────┘
                                              │
                                              ▼
                         ┌─────────────────────────────────────────┐
                         │      External APIs                      │
                         │  github.com · notion.com · any HTTP     │
                         └─────────────────────────────────────────┘
```

### Two runtime separations worth noting

1. **Auth.js config is split** (`auth.config.ts` vs `auth.ts`) so the **edge middleware** doesn't pull in the postgres-js client (which uses Node-only APIs). The middleware only verifies the JWT cookie. Full server contexts use the Drizzle-adapter version that *does* hit the DB.

2. **Gemini SDK runs server-side only**, never reaches the browser. The browser receives only the streaming SSE events (text deltas, tool-call pills, tool-result pills, done/error events).

---

## 6. Technology Stack

| Layer | Choice | Why |
| --- | --- | --- |
| **Framework** | Next.js 15 (App Router, TypeScript, RSC, Server Actions, Turbopack dev) | Server Components keep data-fetching close to the DB; one repo for frontend + API; first-class Vercel deploy |
| **UI library** | Tailwind CSS + hand-rolled shadcn-style primitives (Radix UI underneath) | Total visual control without depending on a CLI scaffolder; same primitives ChatGPT clones use |
| **Auth** | Auth.js v5 (NextAuth beta) with Google provider + Drizzle adapter | Industry standard for Next.js, supports edge middleware via JWT, persists users via the adapter |
| **Database** | Postgres (Supabase free tier) | Free tier is generous; pooled connection works on serverless; Drizzle has first-class Supabase support |
| **ORM** | Drizzle ORM + `postgres-js` driver | Typed schema, no codegen step, prepared-statement-free for pooled connections |
| **LLM** | Google Gemini 2.5 Flash (default) / 2.5 Pro / 2.0 Flash, via `@google/generative-ai` SDK | Free API tier removes friction for reviewers; native function-calling for skills |
| **Streaming** | Server-Sent Events (SSE) | Native to `fetch` Streams; one-way server-to-client is the right shape for chat |
| **Encryption** | Node `crypto` — AES-256-GCM with per-record IV + auth tag | Standard authenticated encryption for credential blobs |
| **Validation** | Zod | Runtime validation at every API boundary; matches TypeScript types |
| **Markdown** | `react-markdown` + `remark-gfm` | Renders assistant replies; GFM for tables/checklists |
| **Code blocks** | Tailwind-styled `<pre>` + copy buttons | Lightweight, no shiki bundle for v1 |
| **YAML** | `js-yaml` | OpenAPI specs accept YAML; parsed server-side |
| **Toasts** | `sonner` | Single import, good defaults |
| **Icons** | `lucide-react` | Same set Vercel/shadcn use |
| **Theme** | `next-themes` | Light/dark switch persisted to cookie |

### Why this stack vs. alternatives

| Alternative considered | Reason rejected |
| --- | --- |
| OpenAI API instead of Gemini | Reviewers without a paid OpenAI account couldn't test; Gemini has a real free tier |
| Anthropic Claude | Same friction; though Claude is excellent — kept as a future option |
| SQLite / Prisma | Wanted real Postgres for the production deploy; Drizzle is more direct than Prisma's codegen |
| tRPC | Overkill for ~10 endpoints; raw Next.js route handlers are fine |
| Convex / Inngest | Adds another vendor + free tier; Postgres alone is enough for v1 |
| Self-hosted LLM (e.g. via Ollama) | Demo URL would have to run on a paid GPU machine |

---

## 7. Data Model

```
┌─────────────┐       ┌──────────────┐
│   user      │─1:N──▶│   agent      │
│             │       │              │
│ id (text)   │       │ id (uuid)    │
│ email       │       │ name         │
│ name        │       │ description  │
│ image       │       │ systemPrompt │
└─────────────┘       │ model        │
   │                  │ connectors[] │  ← jsonb array of connector ids
   │                  │ skills[]     │  ← jsonb array of built-in skill ids
   │                  │ customSkills[]│ ← jsonb array of custom_skill ids
   │                  │ conversationStarters[] │
   │                  │ emoji        │
   │                  └──────────────┘
   │                         │
   │                         │ 1:N
   │                         ▼
   │                  ┌──────────────┐
   │                  │   thread     │
   │                  │              │
   │                  │ id (uuid)    │
   │                  │ title        │
   │                  └──────────────┘
   │                         │
   │                         │ 1:N
   │                         ▼
   │                  ┌──────────────┐
   │                  │   message    │
   │                  │              │
   │                  │ role         │  user | assistant | tool
   │                  │ parts (jsonb)│  text | tool_call | tool_result
   │                  └──────────────┘
   │
   ├─1:N──▶ ┌─────────────────────┐
   │       │  connection          │
   │       │                      │
   │       │ id (uuid)            │
   │       │ connectorId (text)   │  github | notion | slack | …
   │       │ label                │
   │       │ credentialsEnc       │  ← AES-GCM encrypted JSON
   │       │ metadata (jsonb)     │  ← non-secret meta (login, workspace, …)
   │       └─────────────────────┘
   │
   └─1:N──▶ ┌─────────────────────┐
           │  custom_skill        │
           │                      │
           │ id (uuid)            │
           │ name                 │
           │ description          │
           │ source (text)        │  form | openapi
           │ rawSpec (text)       │  ← original input
           │ operations (jsonb)   │  ← normalized NormalizedOperation[]
           │ domain (text)        │  ← for display + future consent UI
           │ authEnc (text)       │  ← AES-GCM encrypted auth config
           └─────────────────────┘

Plus Auth.js tables: account, session, verificationToken
```

### Why agent ↔ skills/connectors are `jsonb` arrays, not join tables

Per-agent enabling is set-membership against a small bounded list (< 50 per user typically). A jsonb array on the agent row is one read, no join, no orphaned rows on agent deletion. If we ever need per-(agent, skill) configuration (e.g. per-skill cost limits), this would refactor to a join table.

### `NormalizedOperation` type

The bridge between form input and OpenAPI input — everything funnels through this:

```ts
type NormalizedOperation = {
  name: string;                  // Gemini-safe function name
  description: string;           // Shown to the LLM
  method: "GET"|"POST"|"PUT"|"PATCH"|"DELETE";
  urlTemplate: string;           // Can contain {path_params}
  parameters: {                  // JSON Schema-ish
    type: "object";
    properties: Record<string, {
      type: "string"|"number"|"boolean"|"array";
      description?: string;
      in: "query"|"path"|"header"|"body";
    }>;
    required: string[];
  };
  staticHeaders: Record<string, string>;
};
```

---

## 8. Connectors

A `ConnectorDef` registers a connector in the system:

```ts
{
  id: "github",
  name: "GitHub",
  brand: "github",                 // for the colored logo tile
  description: "...",
  category: "code" | "comms" | "docs" | "email" | "tickets",
  authType: "pat" | "oauth" | "stub",
  authFields: AuthField[],         // Renders inputs in the Connect dialog
  stub: boolean,                   // If true, no real API calls
}
```

### Currently wired end-to-end

| Connector | Auth | Skills using it |
| --- | --- | --- |
| **GitHub** | Fine-grained PAT (or classic) | `pr_reviewer`, `code_search` |
| **Notion** | Internal Integration Token | `notion_search`, `notion_read_page` |

### Stubbed in UI (extension points)

Slack · Gmail · Google Drive · Microsoft Teams · Linear · Jira · Confluence

Each is `~50 lines` to wire up: implement `verify()` + per-skill HTTP wrappers, register in `connectors/index.ts`, remove from `stubs.ts`.

### GitHub — what the connector exposes

When the **PR Reviewer** skill runs against a PR URL, the server makes parallel calls:

- `GET /repos/{owner}/{repo}/pulls/{n}` — metadata (title, body, labels, reviewers, etc.)
- `GET /repos/{owner}/{repo}/pulls/{n}/commits` — full commit list
- `GET /repos/{owner}/{repo}/pulls/{n}/files` — changed files with additions/deletions
- `GET /repos/{owner}/{repo}/pulls/{n}/reviews` — review state per reviewer
- `GET /repos/{owner}/{repo}/pulls/{n}` with diff media type — full unified diff (truncated to 60KB)

All five flow into Gemini as a single `pr_reviewer` tool result; follow-up questions like "how many commits?" or "who reviewed it?" get answered without another GitHub round trip.

### Notion — what the connector exposes

- `notion_search` — POST `/v1/search` with the user's query, returns hits with id, type, title, URL, last edited time
- `notion_read_page` — accepts a Notion URL or raw page id, calls `/v1/pages/{id}` + `/v1/blocks/{id}/children`, walks blocks (paragraphs, headings 1–3, bullets, numbered lists, to-dos, quotes, code, callouts) and flattens to plain text (~30KB truncation)

---

## 9. Skills

Two parallel skill systems share the same `SkillDef` interface and the same Gemini tool-declaration pipeline.

### Built-in registry

Files in `src/lib/skills/`. Each is a TS module exporting a `SkillDef`. Currently:

- `pr_reviewer` (GitHub-backed)
- `code_search` (GitHub-backed)
- `notion_search` (Notion-backed)
- `notion_read_page` (Notion-backed)
- 5 stubs (Channel Summarizer, Inbox Triage, Doc Q&A, Issue Triage, Meeting Notes)

### User-uploaded custom skills

Persisted in `custom_skill`. At chat time the runtime loads the user's enabled custom skills, decrypts their auth config, and exposes each operation as its own Gemini function tool.

### Generic HTTP runner

A single function in `src/lib/skills/runner.ts` executes any `NormalizedOperation`:

1. Substitute `{path_params}` from args
2. Build query string from `in: query` args
3. Build `Authorization` header (or other) from auth config
4. Build JSON body from `in: body` args
5. `fetch()` with a 45-second timeout
6. Return `{ status, ok, url, method, body, truncated }` — body parsed as JSON if possible, truncated at 100KB

### The function-calling loop

For each user message the server:

1. Loads the agent, decrypts the user's connector creds for enabled connectors, loads the user's enabled custom skills
2. Builds the conversation history including any prior tool calls & results
3. Generates Gemini function declarations from all enabled skills (built-in + custom)
4. Opens a streaming Gemini call with the history + tools
5. As Gemini streams: pipes text deltas straight to the client as SSE; if Gemini emits a `functionCall`, the server executes it (built-in handler or generic HTTP runner), appends the result to the conversation, and re-invokes Gemini
6. Loop up to 6 rounds (safety cap to prevent infinite tool loops)
7. Persists the final assistant message (with all interleaved text + tool_call + tool_result parts) so the thread is reloadable

This is bounded, transparent, and easy to debug — each tool call/result is preserved verbatim in the DB.

---

## 10. Security

### Authentication
- Google OAuth via Auth.js v5
- JWT-strategy sessions (so edge middleware can verify without a DB hit)
- Drizzle adapter persists user + account on first sign-in

### Authorization
- Every API route calls `auth()` and filters by `session.user.id`
- Drizzle queries are always scoped by `userId` — no cross-user data exposure
- Middleware redirects any non-public path to `/signin` if no session

### Credential encryption
- AES-256-GCM with a server-only key (`CREDS_ENCRYPTION_KEY`, 32 random bytes hex-encoded)
- Each record gets a fresh 96-bit IV; the GCM auth tag is stored alongside, so tampered ciphertext fails decryption (rather than silently producing garbage)
- The plaintext credential never reaches the client after the initial save — even the Connections UI shows only metadata (e.g. GitHub login, Notion workspace name)

### Secret handling in custom skills
- API-key value entered in the Create-skill dialog is encrypted with the same key before storage
- The browser never sees the value again
- When a custom skill runs, the runner attaches it to the outbound request server-side; the value never round-trips through Gemini

### Privacy
- Public landing & sign-in pages only
- Everything inside `/app/*` is gated by middleware
- `.env.local` is git-ignored; `CREDS_ENCRYPTION_KEY` and OAuth secrets are environment-only

### Limits intentionally not implemented (future work)
- First-call user-consent prompt for custom skills (ChatGPT does this per-domain; out of v1 scope)
- Rate limits per user (Gemini's free tier provides natural throttling)
- Audit log of skill calls

---

## 11. UI Design

### Design language
- Sophisticated dark theme by default (deep indigo background, off-white text)
- Violet primary accent (`hsl(262, 83%, 62%)`) for actions, selection state, and the agent brand
- Emerald for "success" / tool result; Red for errors; Muted gray for neutral
- 12px radius, subtle borders, lots of backdrop-blur for depth
- All interactive elements have keyboard focus rings and proper `aria-*` attributes
- Hover tooltips on emojis and dense controls

### Why violet, not green
- Visually distinct from ChatGPT (green) so the demo isn't visually confused for OpenAI's product
- Pairs well with both bright tool brand colors and the dark background
- Matches the Sparkles icon already used in the logo

### Chat message hierarchy
- User: violet gradient bubble — clear "this is what I said"
- Assistant: card with border — clear "the agent's reply"
- Tool calls/results: collapsible pills nested under the assistant message — clear "intermediate work the agent did"

### Empty states
- Agent home: large gradient sparkles + "Try this" chips
- No agents: hero CTA "Create your first agent"
- No skills: dashed-border card with inline create button

---

## 12. Deployment

This project is live at **<https://mini-gpt-lilac.vercel.app>** (Vercel + Supabase + Gemini, all free-tier).

### Local development

```bash
npm install
cp .env.example .env.local        # then fill in the values
npm run db:push                   # apply schema to Supabase
npm run dev                       # http://localhost:3000
```

### Production (Vercel)

1. Push the repo to GitHub.
2. Import into <https://vercel.com/new>.
3. **Environment Variables** → click **Import .env** and upload a file containing only the 6 production-needed vars: `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `DATABASE_URL`, `GEMINI_API_KEY`, `CREDS_ENCRYPTION_KEY`. Do NOT upload `NEXTAUTH_URL` (Auth.js v5 auto-detects from Vercel headers) or `GITHUB_TOKEN` (laptop-only).
4. Click **Deploy** — build takes ~60–90s.
5. Add the assigned URL to **Google OAuth → Authorized redirect URIs** as `https://<your-app>.vercel.app/api/auth/callback/google` (otherwise sign-in fails with `redirect_uri_mismatch`). Also add `https://<your-app>.vercel.app` to JavaScript origins.
6. Add reviewers' emails to **OAuth consent screen → Test users** (the app is in External + Testing mode, so only allowlisted emails can sign in — natural gate to control demo access).
7. Visit, sign in, share.

### Why "Test users" is good for a case-study deploy

Keeping the OAuth app in Testing mode means **only emails in the test-users allowlist can ever sign in**. That's a one-click way to:

- Limit who can rack up your Gemini quota
- Restrict access to specific reviewers
- Avoid GA'ing the OAuth app (which would require Google verification)

### Required services (all free-tier)

| Service | What for |
| --- | --- |
| Vercel | Hosting + edge middleware + serverless functions |
| Supabase | Postgres (pooled at port 6543, IPv4-proxied for serverless) |
| Google Cloud Console | OAuth client for sign-in |
| Google AI Studio | Gemini API key (free tier: 15 RPM Flash, 1,500 RPD, 1M tokens/day) |
| (Optional) GitHub | Fine-grained PAT for the GitHub connector demo |
| (Optional) Notion | Internal integration token for the Notion connector demo |

### Multi-user safety on a shared deploy

Even though anyone in the test-users list can sign in, the app enforces strict per-user data isolation:

- All API routes call `auth()` and filter every Drizzle query by `session.user.id`
- Connections, custom skills, agents, threads, messages are all `userId`-scoped — there is no code path that returns another user's row
- Connector credentials are AES-GCM encrypted with a server-only key; decrypted only inside the per-request agent runtime
- The shared resources between users on a single deployment are: the Supabase storage tier, and the deployer's Gemini API key (which counts against the deployer's free-tier quota, not the signed-in user's)

---

## 13. Project Structure

```
src/
├── auth.ts                                 # Full Auth.js config (DB adapter)
├── auth.config.ts                          # Edge-safe Auth.js config
├── middleware.ts                           # Route protection
├── app/
│   ├── (app)/                              # Auth-gated route group
│   │   ├── layout.tsx                      # Sidebar + main shell
│   │   ├── _components/sidebar.tsx
│   │   └── app/
│   │       ├── page.tsx                    # Agents grid (home)
│   │       ├── agents/
│   │       │   ├── _components/            # wizard · editor · chat-thread · message-parts · starter-chips · new-chat-button
│   │       │   ├── new/page.tsx            # Create wizard
│   │       │   └── [id]/
│   │       │       ├── page.tsx            # Agent overview
│   │       │       ├── edit/page.tsx
│   │       │       └── threads/[threadId]/page.tsx
│   │       ├── connections/                # Connections grid + cards
│   │       └── skills/                     # Custom skills + create dialog
│   ├── api/
│   │   ├── auth/[...nextauth]/
│   │   ├── agents/
│   │   ├── connections/
│   │   ├── skills/
│   │   └── threads/[id]/messages/          # SSE: Gemini + tool loop
│   ├── signin/page.tsx
│   ├── page.tsx                            # Public landing
│   ├── layout.tsx                          # Root layout + theme
│   └── globals.css                         # Tailwind tokens + dark mode
├── components/
│   ├── theme-provider.tsx
│   ├── connector-logo.tsx                  # Branded logo tile
│   └── ui/                                 # Hand-rolled shadcn-style primitives
├── db/schema.ts                            # All Drizzle tables
└── lib/
    ├── auth.ts                             # (uses src/auth.ts)
    ├── crypto.ts                           # AES-256-GCM helpers
    ├── db.ts                               # Postgres-js + Drizzle client
    ├── env.ts                              # Zod-validated env
    ├── gemini.ts                           # SDK + skill→tool conversion + history conversion
    ├── gemini-models-client.ts             # Client-safe model list
    ├── agent-runtime.ts                    # Loads skills + decrypts creds for a chat
    ├── connectors/
    │   ├── types.ts
    │   ├── github.ts                       # ✅ Real
    │   ├── notion.ts                       # ✅ Real
    │   ├── stubs.ts                        # 7 stubs
    │   └── index.ts                        # Registry
    └── skills/
        ├── types.ts
        ├── pr-reviewer.ts                  # ✅ Real (GitHub)
        ├── code-search.ts                  # ✅ Real (GitHub)
        ├── notion-search.ts                # ✅ Real (Notion)
        ├── notion-read-page.ts             # ✅ Real (Notion)
        ├── stubs.ts                        # 5 stubs
        ├── custom-skills.ts                # Form + OpenAPI normalizer
        ├── runner.ts                       # Generic HTTP runner
        └── index.ts                        # Registry
```

---

## 14. Key API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/[...nextauth]` | Auth.js callbacks |
| `POST` | `/api/agents` | Create agent |
| `PATCH` | `/api/agents/:id` | Update agent |
| `DELETE` | `/api/agents/:id` | Delete agent |
| `POST` | `/api/connections` | Verify + encrypt + store credentials |
| `DELETE` | `/api/connections/:id` | Disconnect |
| `POST` | `/api/skills` | Normalize (form or OpenAPI) + encrypt auth + store |
| `DELETE` | `/api/skills/:id` | Delete custom skill |
| `POST` | `/api/threads` | Create new chat thread |
| `POST` | `/api/threads/:id/messages` | **SSE** — Gemini + function-call loop |

The SSE event stream emits the following named events:

- `user_message` — persisted user message id (replaces optimistic id on client)
- `text_delta` — `{ delta: string }` for assistant token streaming
- `tool_call` — `{ toolCallId, name, args }` when Gemini invokes a tool
- `tool_result` — `{ toolCallId, name, result, isError }` after the server executes
- `done` — final assistant message id
- `error` — terminal error message

---

## 15. Demo Verification Script

Recommended sequence for the reviewer:

### Setup (one time, ~5 min)
1. Sign in with Google
2. Connections → connect GitHub (paste PAT)
3. Connections → connect Notion (paste integration token + share a page with it)

### Demo (3 min)
1. **+ New agent** → wizard
2. Step 5 (Connectors) → toggle GitHub + Notion
3. Step 6 (Skills) → toggle PR Reviewer, Notion Search, Notion Read Page
4. (Also in step 6) → click **+ New custom skill** → Form tab → fill: name `get_cat_fact`, GET, `https://catfact.ninja/fact`, no auth → save → see it auto-toggled on
5. Step 7 → Create agent
6. In chat, run in order:
   - `Review this PR: https://github.com/sindresorhus/got/pull/2400` (or any public PR)
   - `How many commits in that PR?` (proves enriched response + multi-turn memory)
   - `Search my Notion for "roadmap"` (proves second connector)
   - `Tell me a cat fact` (proves custom skill via Form)
7. Each prompt shows: 🟣 calling-pill, 🟢 result-pill, streaming reply

### Bonus (1 min)
8. Sidebar → Skills → Create skill → OpenAPI tab → paste a 10-line PokéAPI spec → save → toggle on in agent edit → ask "What kind of Pokémon is pikachu?"

---

## 16. Known Limitations & Trade-offs

| Limitation | Trade-off rationale |
| --- | --- |
| Only Google sign-in | Lowest friction for the demo; adding GitHub/Email is a 30-line config change |
| No OAuth flows for connectors beyond Google sign-in itself | PAT/API-key auth is universal across the 9 SaaS apps + drastically simpler to implement; OAuth-per-connector takes a couple of hours each |
| Custom-skill response truncated at 100KB | Prevents bloating the Gemini context with megabytes; should be enough for any sensibly-paginated API |
| Diff truncated at 60KB for PR Reviewer | Same reason; almost no PRs exceed this once whitespace-only changes are filtered |
| No first-run consent prompt for custom skills | ChatGPT shows "Allow once / Always allow / Decline" before calling a new domain; v1 trusts the user-uploader since it's their own creds |
| 5 stub skills + 7 stub connectors | Visible extension surface for the case study; each is well under 100 lines to make real |
| No vector RAG for "knowledge files" | Would need pgvector + embeddings pipeline; explicitly deferred |
| 6-round tool-call cap | Bounds runaway loops; sensible default — most tasks complete in 1-3 rounds |
| Free-tier Gemini RPM limits | At 15 RPM (Flash) the demo is fine for one user; for many concurrent demos, a paid tier or a model swap is required |
| No light theme polish | Default is dark; light mode tokens exist but not extensively QA'd |

---

## 17. Comparison to ChatGPT Agent Builder

| Feature | ChatGPT Custom GPTs | Mini GPT |
| --- | --- | --- |
| Sign-in | OpenAI account | Google OAuth |
| Create agent (Name/Desc/Instructions) | ✅ | ✅ |
| Conversation starters | ✅ | ✅ |
| Model picker | GPT family | Gemini family |
| Knowledge files (RAG) | ✅ | ❌ (deferred) |
| Capabilities toggles (Browse, DALL·E, Code) | ✅ | ❌ (out of scope) |
| Connectors (1-click OAuth to SaaS) | ✅ (GitHub, Drive, Gmail, …) | Partial — GitHub + Notion real, 7 stubs |
| **Actions — bring-your-own tool** | ✅ via OpenAPI paste | ✅ via **OpenAPI tab** + **Form tab** |
| Actions auth (None / API Key / OAuth) | ✅ | ✅ (None / API Key); OAuth-per-skill is future work |
| Per-domain consent prompt on first call | ✅ | ❌ (future work) |
| Streaming + tool-call inspection in UI | ✅ | ✅ |
| Per-user persistence | ✅ | ✅ |
| GPT Builder conversational creation | ✅ | ❌ (deferred) |
| GPT Store / sharing | ✅ | ❌ (out of scope) |
| Free hosting / deploy as your own | ❌ | ✅ |

---

## 18. Future Roadmap

If this were to evolve past the case study:

### Short term (days)
- **Per-domain consent prompt** for custom skills — mirrors ChatGPT Actions safety UX
- **Thread management** — rename, delete, search past chats
- **Message actions** — regenerate, edit & resend, copy
- **Light-theme polish** — full QA pass
- **Live skill tester** — "Test" button next to each operation, runs the call manually before committing

### Medium term (weeks)
- **Slack as second real connector** — bot token + 2 skills (channel summary, search)
- **Knowledge files** — paste-text initially, then pgvector-backed RAG
- **Conversational GPT Builder** — chat-based agent creation that drafts the system prompt
- **Sharing an agent via URL** — read-only public mode for showing off an agent without giving access to its connections

### Long term (months)
- **OAuth flows for all stubbed connectors** — proper one-click connect for Slack/Gmail/Drive/etc.
- **Multi-tenant teams** — shared agents within a workspace
- **Long-running agents** — scheduled tasks, polling triggers
- **Audit log** — every skill call with full request/response, exportable
- **Cost dashboard** — Gemini token usage per agent per day
- **Voice + image input**

---

## 19. Appendix — Screenshots

> Screenshots are stored in `docs/screenshots/`. To regenerate:
>
> 1. Start `npm run dev`
> 2. Walk through the flow in §15
> 3. Capture each screen at 1280×800 in dark mode

Recommended captures (paste under each section after taking them):

| File | What it shows |
| --- | --- |
| `01_landing.png` | Public landing page |
| `02_signin.png` | Google sign-in screen |
| `03_app_home_empty.png` | First-time empty state |
| `04_wizard_basics.png` | Wizard step 1 (Basics + emoji tooltips) |
| `05_wizard_instructions.png` | Wizard step 2 |
| `06_wizard_starters.png` | Wizard step 3 |
| `07_wizard_connectors.png` | Wizard step 4 (with Connected badge) |
| `08_wizard_skills.png` | Wizard step 5 (Built-in + Custom sections) |
| `09_create_skill_form.png` | Create-skill dialog, Form tab |
| `10_create_skill_openapi.png` | Create-skill dialog, OpenAPI tab |
| `11_wizard_review.png` | Wizard step 6 (Review) |
| `12_connections.png` | Connections page with GitHub + Notion connected |
| `13_skills_list.png` | Skills page with multiple custom skills |
| `14_agent_home.png` | Agent home page with conversation starter chips |
| `15_chat_pr_review.png` | Chat: PR Reviewer skill execution |
| `16_chat_tool_pills_open.png` | Tool-call + tool-result pills expanded |
| `17_chat_notion.png` | Chat: Notion search + read flow |
| `18_chat_custom_skill.png` | Chat: custom skill (cat fact / pokémon) |

---

## 20. Closing

Mini GPT is intentionally narrow but deep. Rather than half-implementing 10 connectors, it has **two** that work end-to-end (GitHub, Notion), built on top of a real extensibility framework that any user can extend further — through the **upload-your-own-skill** path — without writing code. The architecture is straightforward enough to read in a single sitting, and every layer (auth, encryption, agent runtime, function-calling loop) is implemented with the same care you'd apply to a production codebase.

If anything's unclear, the README has the deploy guide and the source is annotated where the design isn't obvious from the code.
