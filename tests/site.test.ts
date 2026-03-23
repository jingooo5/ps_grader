import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateSite } from "../src/scripts/generate-site";

const tempDirs: string[] = [];

async function makeTempWorkspace(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cpg-site-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })));
  tempDirs.splice(0, tempDirs.length);
});

describe("site generation", () => {
  it("builds static pages from problem markdown", async () => {
    const cwd = await makeTempWorkspace();
    const problemDir = path.join(cwd, "problems", "delta");
    await fs.mkdir(problemDir, { recursive: true });
    await fs.writeFile(path.join(problemDir, "delta.md"), "# Delta\n\nDetails\n", "utf8");

    const count = await generateSite(cwd);
    expect(count).toBe(1);

    const indexHtml = await fs.readFile(path.join(cwd, "site-dist", "index.html"), "utf8");
    const detailHtml = await fs.readFile(path.join(cwd, "site-dist", "problems", "delta.html"), "utf8");

    expect(indexHtml).toContain("delta");
    expect(detailHtml).toContain("<h1>Delta</h1>");
  });

  it("only publishes the canonical problem markdown file", async () => {
    const cwd = await makeTempWorkspace();
    const problemDir = path.join(cwd, "problems", "zeta");
    await fs.mkdir(problemDir, { recursive: true });
    await fs.writeFile(path.join(problemDir, "zeta.md"), "# Zeta\n\nCanonical\n", "utf8");
    await fs.writeFile(path.join(problemDir, "notes.md"), "# Notes\n\nIgnored\n", "utf8");

    const count = await generateSite(cwd);
    const detailHtml = await fs.readFile(path.join(cwd, "site-dist", "problems", "zeta.html"), "utf8");

    expect(count).toBe(1);
    expect(detailHtml).toContain("Canonical");
    expect(detailHtml).not.toContain("Ignored");
  });
});
