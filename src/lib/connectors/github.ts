import type { ConnectorDef, ConnectorCredentials } from "./types";

export const GITHUB_CONNECTOR: ConnectorDef = {
  id: "github",
  name: "GitHub",
  brand: "github",
  description:
    "Read repos, PRs, issues, and file contents. Required by PR Reviewer and Code Search.",
  category: "code",
  authType: "pat",
  authFields: [
    {
      name: "token",
      label: "Personal access token (classic or fine-grained)",
      type: "password",
      placeholder: "ghp_...",
      required: true,
      helpText: "Needs `repo` scope (or read-only equivalent for private repos).",
      helpUrl: "https://github.com/settings/tokens",
    },
  ],
  stub: false,
};

const GITHUB_API = "https://api.github.com";

function authHeaders(creds: ConnectorCredentials): HeadersInit {
  return {
    Authorization: `Bearer ${creds.token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "mini-gpt",
  };
}

export async function githubVerify(creds: ConnectorCredentials): Promise<{
  login: string;
  avatar: string;
}> {
  const res = await fetch(`${GITHUB_API}/user`, { headers: authHeaders(creds) });
  if (!res.ok) {
    throw new Error(`GitHub token check failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as { login: string; avatar_url: string };
  return { login: data.login, avatar: data.avatar_url };
}

export type PullRequestRef = {
  owner: string;
  repo: string;
  number: number;
};

export function parsePullRequestUrl(url: string): PullRequestRef | null {
  const m = url.match(/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/i);
  if (!m) return null;
  return { owner: m[1], repo: m[2].replace(/\.git$/, ""), number: Number(m[3]) };
}

export async function githubGetPullRequest(
  creds: ConnectorCredentials,
  ref: PullRequestRef
): Promise<{
  title: string;
  body: string | null;
  state: string;
  draft: boolean;
  merged: boolean;
  user: string;
  base: string;
  head: string;
  url: string;
  changedFiles: number;
  additions: number;
  deletions: number;
  commits: number;
  comments: number;
  reviewComments: number;
  labels: string[];
  requestedReviewers: string[];
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  closedAt: string | null;
}> {
  const { owner, repo, number } = ref;
  const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/pulls/${number}`, {
    headers: authHeaders(creds),
  });
  if (!res.ok) {
    throw new Error(
      `GitHub PR fetch failed: ${res.status} ${res.statusText} — check the URL and token scopes.`
    );
  }
  const d = (await res.json()) as {
    title: string;
    body: string | null;
    state: string;
    draft?: boolean;
    merged?: boolean;
    user: { login: string };
    base: { ref: string };
    head: { ref: string };
    html_url: string;
    changed_files: number;
    additions: number;
    deletions: number;
    commits: number;
    comments: number;
    review_comments: number;
    labels: Array<{ name: string }>;
    requested_reviewers: Array<{ login: string }>;
    created_at: string;
    updated_at: string;
    merged_at: string | null;
    closed_at: string | null;
  };
  return {
    title: d.title,
    body: d.body,
    state: d.state,
    draft: Boolean(d.draft),
    merged: Boolean(d.merged),
    user: d.user.login,
    base: d.base.ref,
    head: d.head.ref,
    url: d.html_url,
    changedFiles: d.changed_files,
    additions: d.additions,
    deletions: d.deletions,
    commits: d.commits,
    comments: d.comments,
    reviewComments: d.review_comments,
    labels: (d.labels ?? []).map((l) => l.name),
    requestedReviewers: (d.requested_reviewers ?? []).map((u) => u.login),
    createdAt: d.created_at,
    updatedAt: d.updated_at,
    mergedAt: d.merged_at,
    closedAt: d.closed_at,
  };
}

export async function githubListPullRequestCommits(
  creds: ConnectorCredentials,
  ref: PullRequestRef
): Promise<Array<{ sha: string; message: string; author: string; date: string }>> {
  const { owner, repo, number } = ref;
  const res = await fetch(
    `${GITHUB_API}/repos/${owner}/${repo}/pulls/${number}/commits?per_page=100`,
    { headers: authHeaders(creds) }
  );
  if (!res.ok) {
    throw new Error(`GitHub PR commits fetch failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as Array<{
    sha: string;
    commit: { message: string; author: { name: string; date: string } };
  }>;
  return data.map((c) => ({
    sha: c.sha.slice(0, 7),
    message: c.commit.message.split("\n")[0],
    author: c.commit.author.name,
    date: c.commit.author.date,
  }));
}

export async function githubListPullRequestFiles(
  creds: ConnectorCredentials,
  ref: PullRequestRef
): Promise<
  Array<{ path: string; status: string; additions: number; deletions: number }>
> {
  const { owner, repo, number } = ref;
  const res = await fetch(
    `${GITHUB_API}/repos/${owner}/${repo}/pulls/${number}/files?per_page=100`,
    { headers: authHeaders(creds) }
  );
  if (!res.ok) {
    throw new Error(`GitHub PR files fetch failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as Array<{
    filename: string;
    status: string;
    additions: number;
    deletions: number;
  }>;
  return data.map((f) => ({
    path: f.filename,
    status: f.status,
    additions: f.additions,
    deletions: f.deletions,
  }));
}

export async function githubListPullRequestReviews(
  creds: ConnectorCredentials,
  ref: PullRequestRef
): Promise<
  Array<{ user: string; state: string; submittedAt: string | null; body: string }>
> {
  const { owner, repo, number } = ref;
  const res = await fetch(
    `${GITHUB_API}/repos/${owner}/${repo}/pulls/${number}/reviews?per_page=50`,
    { headers: authHeaders(creds) }
  );
  if (!res.ok) {
    throw new Error(`GitHub PR reviews fetch failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as Array<{
    user: { login: string };
    state: string;
    submitted_at: string | null;
    body: string;
  }>;
  return data.map((r) => ({
    user: r.user.login,
    state: r.state,
    submittedAt: r.submitted_at,
    body: r.body || "",
  }));
}

export async function githubGetPullRequestDiff(
  creds: ConnectorCredentials,
  ref: PullRequestRef
): Promise<string> {
  const { owner, repo, number } = ref;
  const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/pulls/${number}`, {
    headers: {
      ...authHeaders(creds),
      Accept: "application/vnd.github.v3.diff",
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub diff fetch failed: ${res.status} ${res.statusText}`);
  }
  return res.text();
}

export async function githubSearchCode(
  creds: ConnectorCredentials,
  query: string,
  repo?: string
): Promise<Array<{ path: string; repo: string; url: string; snippet: string }>> {
  const q = repo ? `${query} repo:${repo}` : query;
  const res = await fetch(
    `${GITHUB_API}/search/code?q=${encodeURIComponent(q)}&per_page=10`,
    { headers: authHeaders(creds) }
  );
  if (!res.ok) {
    throw new Error(`GitHub code search failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as {
    items: Array<{
      path: string;
      html_url: string;
      repository: { full_name: string };
      text_matches?: Array<{ fragment: string }>;
    }>;
  };
  return data.items.map((i) => ({
    path: i.path,
    repo: i.repository.full_name,
    url: i.html_url,
    snippet: i.text_matches?.[0]?.fragment ?? "",
  }));
}
