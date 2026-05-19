import {
  pgTable,
  text,
  timestamp,
  primaryKey,
  integer,
  jsonb,
  boolean,
  uuid,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import { relations } from "drizzle-orm";

// ---------------------------------------------------------------
// Auth.js tables (NextAuth v5 Drizzle adapter)
// ---------------------------------------------------------------

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique().notNull(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (a) => ({
    pk: primaryKey({ columns: [a.provider, a.providerAccountId] }),
  })
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (vt) => ({
    pk: primaryKey({ columns: [vt.identifier, vt.token] }),
  })
);

// ---------------------------------------------------------------
// App tables
// ---------------------------------------------------------------

export const agents = pgTable("agent", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  systemPrompt: text("system_prompt").default("").notNull(),
  model: text("model").default("gemini-2.5-flash").notNull(),
  // connector ids enabled, e.g. ["github"]
  connectors: jsonb("connectors").$type<string[]>().default([]).notNull(),
  // built-in skill ids enabled, e.g. ["pr_reviewer"]
  skills: jsonb("skills").$type<string[]>().default([]).notNull(),
  // user-uploaded custom skill ids enabled (FK-by-id to custom_skill.id)
  customSkills: jsonb("custom_skills").$type<string[]>().default([]).notNull(),
  // ChatGPT-style suggested prompts shown on the agent home screen
  conversationStarters: jsonb("conversation_starters")
    .$type<string[]>()
    .default([])
    .notNull(),
  emoji: text("emoji").default("🤖").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------
// Custom skills (the "Actions" equivalent — user-uploaded tools)
// ---------------------------------------------------------------

export type NormalizedOperation = {
  /** Function name exposed to the LLM. Must be a valid identifier. */
  name: string;
  description: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Base URL — may contain {path_params} placeholders. */
  urlTemplate: string;
  /** Parameter shape exposed to the LLM as JSON Schema. */
  parameters: {
    type: "object";
    properties: Record<
      string,
      {
        type: "string" | "number" | "boolean" | "array";
        description?: string;
        in: "query" | "path" | "header" | "body";
        items?: { type: "string" | "number" };
      }
    >;
    required: string[];
  };
  /** Static headers attached to every call (e.g. Accept: application/json). */
  staticHeaders: Record<string, string>;
};

export type CustomSkillAuth =
  | { type: "none" }
  | {
      type: "api_key";
      headerName: string; // e.g. "Authorization"
      prefix?: string; // e.g. "Bearer "
      value: string; // the secret itself (decrypted)
    };

export const customSkills = pgTable("custom_skill", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").default("").notNull(),
  source: text("source").$type<"form" | "openapi">().notNull(),
  /** Raw spec — OpenAPI JSON/YAML for openapi, form JSON for form. */
  rawSpec: text("raw_spec").default("").notNull(),
  /** Normalized operations parsed at save time. */
  operations: jsonb("operations").$type<NormalizedOperation[]>().default([]).notNull(),
  /** Domain extracted from the first operation's URL — used for display + future consent. */
  domain: text("domain").default("").notNull(),
  /** Encrypted CustomSkillAuth JSON (AES-GCM). */
  authEnc: text("auth_enc").default("").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const connections = pgTable("connection", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  // connector id, e.g. "github"
  connectorId: text("connector_id").notNull(),
  // user-visible label (e.g. "Personal GitHub")
  label: text("label").default("").notNull(),
  // encrypted JSON of credentials (PAT, OAuth tokens, etc.)
  credentialsEnc: text("credentials_enc").notNull(),
  // optional non-secret metadata (e.g. login name)
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  isStub: boolean("is_stub").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const threads = pgTable("thread", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  agentId: uuid("agent_id")
    .notNull()
    .references(() => agents.id, { onDelete: "cascade" }),
  title: text("title").default("New chat").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type MessageRole = "user" | "assistant" | "system" | "tool";

export type ToolCallPart = {
  kind: "tool_call";
  toolCallId: string;
  name: string;
  args: Record<string, unknown>;
};

export type ToolResultPart = {
  kind: "tool_result";
  toolCallId: string;
  name: string;
  result: unknown;
  isError?: boolean;
};

export type TextPart = { kind: "text"; text: string };

export type MessagePart = TextPart | ToolCallPart | ToolResultPart;

export const messages = pgTable("message", {
  id: uuid("id").primaryKey().defaultRandom(),
  threadId: uuid("thread_id")
    .notNull()
    .references(() => threads.id, { onDelete: "cascade" }),
  role: text("role").$type<MessageRole>().notNull(),
  parts: jsonb("parts").$type<MessagePart[]>().default([]).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------
// Relations
// ---------------------------------------------------------------

export const usersRelations = relations(users, ({ many }) => ({
  agents: many(agents),
  connections: many(connections),
  threads: many(threads),
}));

export const agentsRelations = relations(agents, ({ one, many }) => ({
  user: one(users, { fields: [agents.userId], references: [users.id] }),
  threads: many(threads),
}));

export const threadsRelations = relations(threads, ({ one, many }) => ({
  user: one(users, { fields: [threads.userId], references: [users.id] }),
  agent: one(agents, { fields: [threads.agentId], references: [agents.id] }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  thread: one(threads, { fields: [messages.threadId], references: [threads.id] }),
}));

// ---------------------------------------------------------------
// Inferred types
// ---------------------------------------------------------------

export type User = typeof users.$inferSelect;
export type Agent = typeof agents.$inferSelect;
export type AgentInsert = typeof agents.$inferInsert;
export type Connection = typeof connections.$inferSelect;
export type ConnectionInsert = typeof connections.$inferInsert;
export type Thread = typeof threads.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type CustomSkill = typeof customSkills.$inferSelect;
export type CustomSkillInsert = typeof customSkills.$inferInsert;
