import fs from "node:fs/promises";
import path from "node:path";
import { marked } from "marked";

interface DocEntry {
  problem: string;
  sourcePath: string;
  markdownRelPath: string;
  outputHtmlPath: string;
  title: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function collectProblemMarkdownFiles(root: string): Promise<string[]> {
  const entries = await fs.readdir(root, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const markdownPath = path.join(root, entry.name, `${entry.name}.md`);
    try {
      const stats = await fs.stat(markdownPath);
      if (stats.isFile()) {
        files.push(markdownPath);
      }
    } catch (error) {
      const nodeError = error as NodeJS.ErrnoException;
      if (nodeError.code !== "ENOENT") {
        throw error;
      }
    }
  }
  return files;
}

function renderPage(title: string, bodyHtml: string): string {
  const escaped = escapeHtml(title);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escaped}</title>
  <link rel="stylesheet" href="../styles.css" />
</head>
<body>
  <main class="container">
    <nav><a href="../index.html">← Back to index</a></nav>
    <article class="markdown-body">
      ${bodyHtml}
    </article>
  </main>
</body>
</html>
`;
}

function renderIndex(entries: DocEntry[]): string {
  const links = entries
    .map((entry) => `<li><a href="${entry.outputHtmlPath}">${escapeHtml(entry.problem)}</a></li>`)
    .join("\n      ");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>CPG Problem Docs</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="container">
    <h1>CPG Problem Docs</h1>
    <p>Generated from markdown files under <code>problems/</code>.</p>
    <ul>
      ${links}
    </ul>
  </main>
</body>
</html>
`;
}

const STYLE_CSS = `
:root {
  color-scheme: light dark;
  --bg: #0b1020;
  --fg: #f4f7ff;
  --muted: #9aa4c3;
  --accent: #8ea6ff;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif;
  line-height: 1.6;
  background: var(--bg);
  color: var(--fg);
}

.container {
  max-width: 960px;
  margin: 0 auto;
  padding: 2rem 1rem 4rem;
}

a {
  color: var(--accent);
}

code, pre {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

pre {
  background: rgba(255, 255, 255, 0.08);
  padding: 1rem;
  border-radius: 8px;
  overflow-x: auto;
}

.markdown-body h1, .markdown-body h2, .markdown-body h3 {
  line-height: 1.25;
}
`;

function titleFromMarkdown(markdown: string, fallback: string): string {
  const firstLine = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);

  if (firstLine && firstLine.startsWith("# ")) {
    return firstLine.slice(2).trim() || fallback;
  }
  return fallback;
}

export async function generateSite(cwd: string): Promise<number> {
  const problemsDir = path.join(cwd, "problems");
  const outDir = path.join(cwd, "site-dist");
  const pagesDir = path.join(outDir, "problems");

  await fs.rm(outDir, { recursive: true, force: true });
  await fs.mkdir(pagesDir, { recursive: true });

  let markdownFiles: string[] = [];
  try {
      markdownFiles = await collectProblemMarkdownFiles(problemsDir);
  } catch (error) {
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code !== "ENOENT") {
      throw error;
    }
  }

  const entries: DocEntry[] = [];
  for (const markdownPath of markdownFiles) {
    const rel = path.relative(problemsDir, markdownPath);
    const segments = rel.split(path.sep);
    const problem = segments[0] ?? path.basename(markdownPath, ".md");
    const outputHtmlPath = `problems/${problem}.html`;
    const md = await fs.readFile(markdownPath, "utf8");
    const html = await marked.parse(md);
    const title = titleFromMarkdown(md, problem);
    const fullHtml = renderPage(title, html);

    await fs.writeFile(path.join(outDir, outputHtmlPath), fullHtml, "utf8");
    entries.push({
      problem,
      sourcePath: markdownPath,
      markdownRelPath: rel,
      outputHtmlPath,
      title
    });
  }

  entries.sort((a, b) => a.problem.localeCompare(b.problem));

  const indexHtml = renderIndex(entries);
  await fs.writeFile(path.join(outDir, "index.html"), indexHtml, "utf8");
  await fs.writeFile(path.join(outDir, "styles.css"), STYLE_CSS.trimStart(), "utf8");

  return entries.length;
}

if (require.main === module) {
  generateSite(process.cwd())
    .then((count) => {
      process.stdout.write(`Generated ${count} documentation page(s) in site-dist/\n`);
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Failed to build site: ${message}\n`);
      process.exitCode = 1;
    });
}
