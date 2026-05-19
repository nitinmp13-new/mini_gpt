import type { ConnectorDef, ConnectorCredentials } from "./types";

export const NOTION_CONNECTOR: ConnectorDef = {
  id: "notion",
  name: "Notion",
  brand: "notion",
  description:
    "Search pages and databases and read page content. Uses an internal integration token.",
  category: "docs",
  authType: "pat",
  authFields: [
    {
      name: "token",
      label: "Internal Integration Token",
      type: "password",
      placeholder: "secret_... or ntn_...",
      required: true,
      helpText:
        "Create at notion.so/my-integrations. After creating the integration, you must also share each page or database with it (page → ··· menu → Connections → Add).",
      helpUrl: "https://www.notion.so/my-integrations",
    },
  ],
  stub: false,
};

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

function notionHeaders(creds: ConnectorCredentials): HeadersInit {
  return {
    Authorization: `Bearer ${creds.token}`,
    "Notion-Version": NOTION_VERSION,
    "Content-Type": "application/json",
  };
}

export async function notionVerify(creds: ConnectorCredentials): Promise<{
  name: string;
  workspaceName: string;
}> {
  const res = await fetch(`${NOTION_API}/users/me`, {
    headers: notionHeaders(creds),
  });
  if (!res.ok) {
    throw new Error(
      `Notion token check failed: ${res.status} ${res.statusText}. ` +
        `Make sure the token is a valid internal-integration secret.`
    );
  }
  const data = (await res.json()) as {
    name?: string;
    bot?: {
      workspace_name?: string;
      owner?: { user?: { name?: string } };
    };
  };
  return {
    name: data.name ?? "Notion Integration",
    workspaceName: data.bot?.workspace_name ?? "",
  };
}

// ---------------------------------------------------------------
// Page ID extraction — accepts either a raw ID or a notion.so URL.
// ---------------------------------------------------------------

function formatUuid(hex32: string): string {
  return (
    hex32.slice(0, 8) +
    "-" +
    hex32.slice(8, 12) +
    "-" +
    hex32.slice(12, 16) +
    "-" +
    hex32.slice(16, 20) +
    "-" +
    hex32.slice(20, 32)
  );
}

export function parsePageId(input: string): string | null {
  // Strip dashes/spaces, find 32 hex chars somewhere in the string.
  const stripped = input.replace(/[-\s]/g, "");
  const m = stripped.match(/[0-9a-f]{32}/i);
  if (!m) return null;
  return formatUuid(m[0].toLowerCase());
}

// ---------------------------------------------------------------
// Search
// ---------------------------------------------------------------

type SearchResult = {
  id: string;
  type: "page" | "database";
  title: string;
  url: string;
  lastEditedTime: string;
};

export async function notionSearch(
  creds: ConnectorCredentials,
  query: string,
  limit = 10
): Promise<SearchResult[]> {
  const res = await fetch(`${NOTION_API}/search`, {
    method: "POST",
    headers: notionHeaders(creds),
    body: JSON.stringify({ query, page_size: Math.min(Math.max(limit, 1), 50) }),
  });
  if (!res.ok) {
    throw new Error(`Notion search failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as {
    results: Array<{
      id: string;
      object: "page" | "database";
      url: string;
      last_edited_time: string;
      properties?: Record<string, { title?: Array<{ plain_text: string }> }>;
      title?: Array<{ plain_text: string }>;
    }>;
  };
  return data.results.map((r) => ({
    id: r.id,
    type: r.object,
    url: r.url,
    lastEditedTime: r.last_edited_time,
    title: extractTitle(r),
  }));
}

function extractTitle(r: {
  properties?: Record<string, { title?: Array<{ plain_text: string }> }>;
  title?: Array<{ plain_text: string }>;
}): string {
  // Databases put title at top-level; pages put it under properties.<name>.title
  if (Array.isArray(r.title) && r.title.length > 0) {
    return r.title.map((t) => t.plain_text).join("");
  }
  if (r.properties) {
    for (const prop of Object.values(r.properties)) {
      if (Array.isArray(prop.title) && prop.title.length > 0) {
        return prop.title.map((t) => t.plain_text).join("");
      }
    }
  }
  return "(untitled)";
}

// ---------------------------------------------------------------
// Read page (metadata + flattened text content)
// ---------------------------------------------------------------

const MAX_BLOCKS = 80;
const MAX_TEXT_CHARS = 30_000;

export async function notionReadPage(
  creds: ConnectorCredentials,
  pageId: string
): Promise<{ id: string; title: string; url: string; text: string; truncated: boolean }> {
  const [pageRes, blocksRes] = await Promise.all([
    fetch(`${NOTION_API}/pages/${pageId}`, { headers: notionHeaders(creds) }),
    fetch(
      `${NOTION_API}/blocks/${pageId}/children?page_size=${MAX_BLOCKS}`,
      { headers: notionHeaders(creds) }
    ),
  ]);
  if (!pageRes.ok) {
    throw new Error(`Notion page fetch failed: ${pageRes.status} ${pageRes.statusText}`);
  }
  if (!blocksRes.ok) {
    throw new Error(`Notion blocks fetch failed: ${blocksRes.status} ${blocksRes.statusText}`);
  }
  const page = (await pageRes.json()) as {
    id: string;
    url: string;
    properties?: Record<string, { title?: Array<{ plain_text: string }> }>;
  };
  const blocks = (await blocksRes.json()) as {
    results: NotionBlock[];
  };
  const title = extractTitle(page);
  const text = blocks.results.map(blockToPlainText).filter(Boolean).join("\n");
  const truncated = text.length > MAX_TEXT_CHARS;
  return {
    id: page.id,
    title,
    url: page.url,
    text: truncated ? text.slice(0, MAX_TEXT_CHARS) : text,
    truncated,
  };
}

type RichText = { plain_text: string };
type NotionBlock = {
  type: string;
  paragraph?: { rich_text: RichText[] };
  heading_1?: { rich_text: RichText[] };
  heading_2?: { rich_text: RichText[] };
  heading_3?: { rich_text: RichText[] };
  bulleted_list_item?: { rich_text: RichText[] };
  numbered_list_item?: { rich_text: RichText[] };
  to_do?: { rich_text: RichText[]; checked: boolean };
  quote?: { rich_text: RichText[] };
  code?: { rich_text: RichText[]; language: string };
  callout?: { rich_text: RichText[] };
};

function blockToPlainText(b: NotionBlock): string {
  const rich = (arr?: RichText[]) =>
    (arr ?? []).map((t) => t.plain_text).join("");
  switch (b.type) {
    case "paragraph":
      return rich(b.paragraph?.rich_text);
    case "heading_1":
      return "# " + rich(b.heading_1?.rich_text);
    case "heading_2":
      return "## " + rich(b.heading_2?.rich_text);
    case "heading_3":
      return "### " + rich(b.heading_3?.rich_text);
    case "bulleted_list_item":
      return "- " + rich(b.bulleted_list_item?.rich_text);
    case "numbered_list_item":
      return "1. " + rich(b.numbered_list_item?.rich_text);
    case "to_do":
      return `[${b.to_do?.checked ? "x" : " "}] ${rich(b.to_do?.rich_text)}`;
    case "quote":
      return "> " + rich(b.quote?.rich_text);
    case "code":
      return "```" + (b.code?.language ?? "") + "\n" + rich(b.code?.rich_text) + "\n```";
    case "callout":
      return "💡 " + rich(b.callout?.rich_text);
    default:
      return "";
  }
}
