import type { SkillDef } from "./types";
import { notionSearch } from "../connectors/notion";

export const NOTION_SEARCH_SKILL: SkillDef = {
  id: "notion_search",
  name: "Notion Search",
  description:
    "Search the user's Notion workspace for pages and databases by keywords. " +
    "Returns up to 10 results with id, title, url, type, and last edited time. " +
    "Use this when the user asks about content in their Notion (e.g. 'find my notes about X').",
  requiredConnectors: ["notion"],
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Free-text search query, e.g. 'project plan' or 'meeting notes'.",
      },
      limit: {
        type: "number",
        description: "Max number of results to return (1–50, default 10).",
      },
    },
    required: ["query"],
  },
  stub: false,
  async run(ctx, args) {
    const creds = ctx.creds.notion;
    if (!creds?.token) {
      return {
        error:
          "Notion is not connected. Ask the user to add a Notion connection on the Connections page.",
      };
    }
    try {
      const results = await notionSearch(
        creds,
        String(args.query ?? ""),
        typeof args.limit === "number" ? args.limit : 10
      );
      if (results.length === 0) {
        return {
          results: [],
          note:
            "No results. Reminder: Notion integrations can only see pages that have explicitly been shared with them. Check that the user has shared their pages with the integration via the ··· menu → Connections.",
        };
      }
      return { results };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  },
};
