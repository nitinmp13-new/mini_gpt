import type { SkillDef } from "./types";
import { notionReadPage, parsePageId } from "../connectors/notion";

export const NOTION_READ_PAGE_SKILL: SkillDef = {
  id: "notion_read_page",
  name: "Notion Read Page",
  description:
    "Read the title and full text content of a Notion page. Accepts either a Notion " +
    "page URL or a raw page id. Use this when the user asks to summarize, quote from, " +
    "or answer questions about a specific Notion page.",
  requiredConnectors: ["notion"],
  parameters: {
    type: "object",
    properties: {
      page: {
        type: "string",
        description:
          "Either a Notion page URL (https://www.notion.so/...) or a page id.",
      },
    },
    required: ["page"],
  },
  stub: false,
  async run(ctx, args) {
    const creds = ctx.creds.notion;
    if (!creds?.token) {
      return { error: "Notion is not connected." };
    }
    const pageId = parsePageId(String(args.page ?? ""));
    if (!pageId) {
      return {
        error:
          "Could not extract a Notion page id from the input. Pass a notion.so URL or a 32-char hex id.",
      };
    }
    try {
      return { page: await notionReadPage(creds, pageId) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  },
};
