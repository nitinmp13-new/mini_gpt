import type { SkillDef } from "./types";
import {
  githubGetPullRequest,
  githubGetPullRequestDiff,
  githubListPullRequestCommits,
  githubListPullRequestFiles,
  githubListPullRequestReviews,
  parsePullRequestUrl,
} from "../connectors/github";

const MAX_DIFF_CHARS = 60_000;

export const PR_REVIEWER_SKILL: SkillDef = {
  id: "pr_reviewer",
  name: "PR Reviewer",
  description:
    "Fetch comprehensive data about a GitHub pull request — title, body, status, " +
    "labels, reviewers, full commit list, changed files, reviews, and the full diff. " +
    "Use this whenever the user asks ANYTHING about a specific PR URL: reviewing it, " +
    "summarizing it, counting commits, listing changed files, asking who reviewed, etc.",
  requiredConnectors: ["github"],
  parameters: {
    type: "object",
    properties: {
      pr_url: {
        type: "string",
        description:
          "Full GitHub pull request URL, e.g. https://github.com/owner/repo/pull/123",
      },
    },
    required: ["pr_url"],
  },
  stub: false,
  async run(ctx, args) {
    const url = String(args.pr_url ?? "");
    const ref = parsePullRequestUrl(url);
    if (!ref) {
      return {
        error: `Could not parse "${url}" as a GitHub pull request URL.`,
      };
    }
    const creds = ctx.creds.github;
    if (!creds?.token) {
      return {
        error:
          "GitHub is not connected. Ask the user to add a GitHub connection on the Connections page.",
      };
    }
    try {
      // Fetch everything in parallel.
      const [meta, commits, files, reviews, diff] = await Promise.all([
        githubGetPullRequest(creds, ref),
        githubListPullRequestCommits(creds, ref).catch(() => []),
        githubListPullRequestFiles(creds, ref).catch(() => []),
        githubListPullRequestReviews(creds, ref).catch(() => []),
        githubGetPullRequestDiff(creds, ref),
      ]);
      const truncated = diff.length > MAX_DIFF_CHARS;
      return {
        pr: meta,
        commits,
        commit_count: commits.length,
        files,
        file_count: files.length,
        reviews,
        review_count: reviews.length,
        diff: truncated ? diff.slice(0, MAX_DIFF_CHARS) : diff,
        diff_truncated: truncated,
        instructions:
          "You now have the full PR context. Answer the user's question concisely. " +
          "If they asked for a review, give a verdict (approve/request changes/comment) " +
          "plus 3 specific findings. If they asked something more specific (commit count, " +
          "file list, who reviewed), answer that directly using the fields above.",
      };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  },
};
