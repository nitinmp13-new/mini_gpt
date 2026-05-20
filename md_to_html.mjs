// Renders DESIGN.md → polished HTML with a cover page, a generated
// table of contents, and refined typography for print.
//
// Usage: node md_to_html.mjs <input.md> <output.html>
// Or via npm script: npm run docs:pdf  (also runs Chrome headless to print to PDF)
//
// Requires the project's node_modules (uses unified + remark-* + hast-util-to-html).
import { readFileSync, writeFileSync } from "fs";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import { toHtml } from "hast-util-to-html";

const inPath = process.argv[2];
const outPath = process.argv[3];
const md = readFileSync(inPath, "utf8");

// ── 1. Parse markdown into HAST ──────────────────────────────────
const hast = await unified()
  .use(remarkRehype, { allowDangerousHtml: true })
  .run(await unified().use(remarkParse).use(remarkGfm).parse(md));

// ── 2. Strip the original H1 + metadata block (we'll replace with a cover page) ──
const firstH2 = hast.children.findIndex(
  (n) => n.type === "element" && n.tagName === "h2"
);
if (firstH2 > 0) hast.children = hast.children.slice(firstH2);

// ── 3. Walk HAST: add IDs to headings and collect TOC entries ──────
const toc = [];
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const textOf = (n) =>
  n.type === "text"
    ? n.value
    : (n.children || []).map(textOf).join("");

function walk(node) {
  if (node.type === "element" && /^h[2-3]$/.test(node.tagName)) {
    const text = textOf(node);
    const id = slug(text);
    node.properties = node.properties || {};
    node.properties.id = id;
    toc.push({ level: node.tagName, text, id });
  }
  for (const c of node.children || []) walk(c);
}
walk(hast);

// ── 4. Build cover + TOC + body HTML ───────────────────────────────
const today = new Date().toLocaleDateString("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

const body = toHtml(hast, { allowDangerousHtml: true });

const cover = `
  <section class="cover">
    <div class="cover-mark">
      <div class="cover-mark-bg"></div>
      <div class="cover-mark-fg">MG</div>
    </div>
    <div class="cover-eyebrow">Design Document</div>
    <h1 class="cover-title">Mini GPT</h1>
    <div class="cover-subtitle">An AI Agent Builder, ChatGPT-style</div>
    <div class="cover-meta">
      <div class="cover-row"><span class="k">Author</span><span class="v">Nitin Arora</span></div>
      <div class="cover-row"><span class="k">Status</span><span class="v">Working prototype · case study</span></div>
      <div class="cover-row"><span class="k">Repository</span><span class="v">github.com/nitinmp13-new/mini_gpt</span></div>
      <div class="cover-row"><span class="k">Live demo</span><span class="v">mini-gpt-lilac.vercel.app</span></div>
      <div class="cover-row"><span class="k">Date</span><span class="v">${today}</span></div>
    </div>
    <div class="cover-footer">Prepared for the Sarvam team</div>
  </section>
`;

const tocHtml = `
  <section class="toc">
    <div class="toc-header">
      <div class="toc-eyebrow">Contents</div>
      <h2 class="toc-title">Table of Contents</h2>
    </div>
    <ol class="toc-list">
      ${toc
        .filter((t) => t.level === "h2")
        .map(
          (t) => `<li><a href="#${t.id}"><span class="toc-text">${t.text}</span></a></li>`
        )
        .join("")}
    </ol>
  </section>
`;

// ── 5. CSS — professional polish ──────────────────────────────────
const css = `
  @page { size: A4; margin: 22mm 20mm 22mm 20mm; }

  :root {
    --ink: #111827;
    --ink-soft: #374151;
    --ink-muted: #6b7280;
    --rule: #e5e7eb;
    --rule-soft: #f1f3f7;
    --accent: #6d28d9;
    --accent-soft: #ede9fe;
    --accent-ink: #5b21b6;
    --code-bg: #0f172a;
    --code-fg: #e5e7eb;
    --code-inline-bg: #f3f4f6;
    --code-inline-fg: #a21caf;
    --row-stripe: #fafafa;
  }

  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    font-size: 10.5pt;
    line-height: 1.62;
    color: var(--ink);
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  /* ── Cover page ────────────────────────────────────────────── */
  .cover {
    min-height: calc(297mm - 44mm);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: flex-start;
    padding: 0;
    page-break-after: always;
    break-after: page;
    position: relative;
  }
  .cover-mark {
    position: relative;
    width: 64px; height: 64px;
    margin-bottom: 28px;
  }
  .cover-mark-bg {
    position: absolute; inset: 0;
    background: linear-gradient(135deg, var(--accent) 0%, #9333ea 100%);
    border-radius: 16px;
    box-shadow: 0 8px 24px rgba(109, 40, 217, 0.25);
  }
  .cover-mark-fg {
    position: absolute; inset: 0;
    display: flex; align-items: center; justify-content: center;
    color: #fff;
    font-weight: 700;
    font-size: 22pt;
    letter-spacing: -0.5pt;
  }
  .cover-eyebrow {
    text-transform: uppercase;
    letter-spacing: 2.5pt;
    font-size: 8.5pt;
    color: var(--accent-ink);
    font-weight: 600;
    margin-bottom: 18px;
  }
  .cover-title {
    font-size: 56pt;
    line-height: 1.05;
    margin: 0 0 8px;
    color: var(--ink);
    font-weight: 700;
    letter-spacing: -1.5pt;
  }
  .cover-subtitle {
    font-size: 18pt;
    color: var(--ink-soft);
    font-weight: 400;
    margin-bottom: 56px;
    letter-spacing: -0.3pt;
  }
  .cover-meta {
    display: flex;
    flex-direction: column;
    gap: 10px;
    border-top: 1px solid var(--rule);
    border-bottom: 1px solid var(--rule);
    padding: 20px 0;
    width: 100%;
  }
  .cover-row {
    display: flex;
    gap: 28px;
    align-items: baseline;
    font-size: 10.5pt;
  }
  .cover-row .k {
    text-transform: uppercase;
    letter-spacing: 1.5pt;
    font-size: 8pt;
    color: var(--ink-muted);
    font-weight: 600;
    width: 110px;
    flex-shrink: 0;
  }
  .cover-row .v { color: var(--ink); }
  .cover-footer {
    margin-top: 56px;
    color: var(--ink-muted);
    font-size: 9.5pt;
    font-style: italic;
  }

  /* ── Table of Contents ─────────────────────────────────────── */
  .toc {
    page-break-after: always;
    break-after: page;
    padding-top: 12mm;
  }
  .toc-header { margin-bottom: 32px; }
  .toc-eyebrow {
    text-transform: uppercase;
    letter-spacing: 2.5pt;
    font-size: 8.5pt;
    color: var(--accent-ink);
    font-weight: 600;
    margin-bottom: 8px;
  }
  .toc-title {
    font-size: 28pt;
    margin: 0;
    color: var(--ink);
    font-weight: 700;
    letter-spacing: -0.5pt;
    border: none;
    padding: 0;
  }
  .toc-list {
    list-style: none;
    padding: 0;
    margin: 0;
    counter-reset: tocitem;
  }
  .toc-list li {
    counter-increment: tocitem;
    border-bottom: 1px dotted var(--rule);
    padding: 11px 0;
  }
  .toc-list li:last-child { border-bottom: none; }
  .toc-list a {
    display: flex;
    color: var(--ink);
    text-decoration: none;
    font-size: 11pt;
    align-items: baseline;
  }
  .toc-list a::before {
    content: counter(tocitem, decimal-leading-zero);
    color: var(--accent);
    font-weight: 700;
    width: 42px;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
    font-size: 9.5pt;
  }
  .toc-text { flex: 1; }

  /* ── Article body ──────────────────────────────────────────── */
  .content { max-width: 100%; }

  h1, h2, h3, h4, h5, h6 {
    color: var(--ink);
    font-weight: 600;
    letter-spacing: -0.25pt;
    page-break-after: avoid;
    break-after: avoid;
  }
  h1 { font-size: 22pt; margin: 36px 0 14px; }
  h2 {
    font-size: 18pt;
    margin: 36px 0 14px;
    padding-bottom: 8px;
    border-bottom: 2px solid var(--accent);
    font-weight: 700;
  }
  h2:first-child { margin-top: 0; }
  h3 {
    font-size: 13pt;
    margin: 26px 0 10px;
    color: var(--accent-ink);
    font-weight: 600;
  }
  h4 {
    font-size: 11pt;
    margin: 18px 0 6px;
    text-transform: uppercase;
    letter-spacing: 1pt;
    color: var(--ink-soft);
  }

  p { margin: 8px 0 12px; }
  p, li { hyphens: auto; }

  ul, ol { margin: 8px 0 12px; padding-left: 22px; }
  li { margin: 4px 0; }
  li > p { margin: 4px 0; }
  ul li::marker { color: var(--accent); }
  ol li::marker { color: var(--accent); font-weight: 600; }

  strong { color: var(--ink); font-weight: 600; }
  em { color: var(--ink-soft); }

  /* ── Links ────────────────────────────────────────────────── */
  a {
    color: var(--accent);
    text-decoration: none;
    border-bottom: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  }
  a:hover { border-bottom-color: var(--accent); }

  /* ── Inline code ──────────────────────────────────────────── */
  code {
    font-family: "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
    font-size: 9pt;
    background: var(--code-inline-bg);
    color: var(--code-inline-fg);
    padding: 1.5px 5px;
    border-radius: 4px;
    border: 1px solid color-mix(in srgb, var(--code-inline-fg) 12%, transparent);
  }

  /* ── Code blocks ──────────────────────────────────────────── */
  pre {
    background: var(--code-bg);
    color: var(--code-fg);
    padding: 14px 16px;
    border-radius: 8px;
    overflow-x: auto;
    font-size: 8.5pt;
    line-height: 1.55;
    margin: 12px 0;
    page-break-inside: avoid;
    break-inside: avoid;
    border: 1px solid #1e293b;
  }
  pre code {
    background: transparent;
    color: inherit;
    padding: 0;
    border: none;
    font-size: 8.5pt;
  }

  /* ── Tables ───────────────────────────────────────────────── */
  table {
    border-collapse: collapse;
    width: 100%;
    margin: 14px 0;
    font-size: 9.5pt;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  th {
    background: var(--rule-soft);
    color: var(--ink);
    font-weight: 600;
    text-align: left;
    padding: 8px 10px;
    border-bottom: 2px solid var(--rule);
    text-transform: uppercase;
    letter-spacing: 0.5pt;
    font-size: 8.5pt;
  }
  td {
    padding: 8px 10px;
    border-bottom: 1px solid var(--rule);
    vertical-align: top;
    color: var(--ink-soft);
  }
  tr:nth-child(even) td { background: var(--row-stripe); }
  tr:last-child td { border-bottom: none; }
  td code { font-size: 8.5pt; }

  /* ── Blockquotes / callouts ───────────────────────────────── */
  blockquote {
    margin: 14px 0;
    padding: 12px 18px;
    background: var(--accent-soft);
    border-left: 3px solid var(--accent);
    border-radius: 0 6px 6px 0;
    color: var(--ink-soft);
    page-break-inside: avoid;
    break-inside: avoid;
  }
  blockquote p { margin: 4px 0; }
  blockquote strong { color: var(--accent-ink); }

  /* ── Horizontal rules ─────────────────────────────────────── */
  hr {
    border: 0;
    border-top: 1px solid var(--rule);
    margin: 28px 0;
  }

  /* ── Print refinements ────────────────────────────────────── */
  @media print {
    body { background: #fff; }
    /* keep headings with their first paragraph */
    h2, h3 { page-break-after: avoid; break-after: avoid; }
    /* don't orphan a heading on the previous page */
    p, li { orphans: 3; widows: 3; }
  }
`;

// ── 6. Final document ─────────────────────────────────────────────
const doc = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Mini GPT — Design Document</title>
  <style>${css}</style>
</head>
<body>
  ${cover}
  ${tocHtml}
  <article class="content">${body}</article>
</body>
</html>`;

writeFileSync(outPath, doc);
console.log(`Wrote ${outPath} (${doc.length} chars, ${toc.filter((t) => t.level === "h2").length} TOC entries)`);
