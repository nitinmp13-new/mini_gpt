import type { SkillDef } from "./types";
import { githubSearchCode } from "../connectors/github";

export const CODE_SEARCH_SKILL: SkillDef = {
  id: "code_search",
  name: "Code Search",
  description:
    "Search code across the user's accessible GitHub repos. Returns matching files with snippets.",
  requiredConnectors: ["github"],
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Free-text or GitHub code search query, e.g. `useEffect language:tsx`.",
      },
      repo: {
        type: "string",
        description: "Optional repo to scope to, in `owner/name` form.",
      },
    },
    required: ["query"],
  },
  stub: false,
  async run(ctx, args) {
    const creds = ctx.creds.github;
    if (!creds?.token) {
      return { error: "GitHub is not connected." };
    }
    try {
      const results = await githubSearchCode(
        creds,
        String(args.query ?? ""),
        args.repo ? String(args.repo) : undefined
      );
      return { results };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  },
};
