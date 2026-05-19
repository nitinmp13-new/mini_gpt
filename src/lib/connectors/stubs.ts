import type { ConnectorDef } from "./types";

const tokenField = (placeholder: string, helpUrl?: string) => ({
  name: "token",
  label: "API token",
  type: "password" as const,
  placeholder,
  required: true,
  helpUrl,
});

export const STUB_CONNECTORS: ConnectorDef[] = [
  {
    id: "slack",
    name: "Slack",
    brand: "slack",
    description:
      "Summarize channels, search messages, and post replies. Bot token required.",
    category: "comms",
    authType: "pat",
    authFields: [tokenField("xoxb-...", "https://api.slack.com/apps")],
    stub: true,
  },
  {
    id: "gmail",
    name: "Gmail",
    brand: "gmail",
    description:
      "Triage inbox, search threads, draft replies. Uses your Google sign-in.",
    category: "email",
    authType: "oauth",
    authFields: [],
    stub: true,
  },
  {
    id: "gdrive",
    name: "Google Drive",
    brand: "gdrive",
    description:
      "Search Docs/Sheets/Slides, answer questions over your files.",
    category: "docs",
    authType: "oauth",
    authFields: [],
    stub: true,
  },
  {
    id: "teams",
    name: "Microsoft Teams",
    brand: "teams",
    description:
      "Read channels, summarize meetings, post messages via Microsoft Graph.",
    category: "comms",
    authType: "oauth",
    authFields: [],
    stub: true,
  },
  {
    id: "linear",
    name: "Linear",
    brand: "linear",
    description: "Triage issues, post comments, create tickets.",
    category: "tickets",
    authType: "pat",
    authFields: [tokenField("lin_api_...", "https://linear.app/settings/api")],
    stub: true,
  },
  {
    id: "jira",
    name: "Jira",
    brand: "jira",
    description: "Search and update Jira issues, summarize sprints.",
    category: "tickets",
    authType: "pat",
    authFields: [
      {
        name: "host",
        label: "Jira host",
        type: "text",
        placeholder: "your-org.atlassian.net",
        required: true,
      },
      {
        name: "email",
        label: "Email",
        type: "text",
        placeholder: "you@example.com",
        required: true,
      },
      tokenField("API token", "https://id.atlassian.com/manage-profile/security/api-tokens"),
    ],
    stub: true,
  },
  {
    id: "confluence",
    name: "Confluence",
    brand: "confluence",
    description: "Search and summarize Confluence pages.",
    category: "docs",
    authType: "pat",
    authFields: [
      {
        name: "host",
        label: "Confluence host",
        type: "text",
        placeholder: "your-org.atlassian.net",
        required: true,
      },
      {
        name: "email",
        label: "Email",
        type: "text",
        placeholder: "you@example.com",
        required: true,
      },
      tokenField("API token"),
    ],
    stub: true,
  },
];
