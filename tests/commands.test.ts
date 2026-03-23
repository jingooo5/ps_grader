import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync, SpawnSyncReturns } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { startCommand } from "../src/commands/start";
import { documentCommand } from "../src/commands/document";
import { runCommand } from "../src/commands/run";
import { resolveProblemName } from "../src/utils/problem";
import { CommandContext } from "../src/types";

const tempDirs: string[] = [];

async function makeTempWorkspace(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cpg-test-"));
  tempDirs.push(dir);
  return dir;
}

function okResult(): SpawnSyncReturns<Buffer> {
  return {
    pid: 1,
    output: [null, null, null],
    stdout: null,
    stderr: null,
    status: 0,
    signal: null
  };
}

function baseContext(cwd: string): CommandContext {
  return {
    cwd,
    env: {},
    openPath: async () => {},
    spawnSyncImpl: spawnSync,
    stdout: process.stdout,
    stderr: process.stderr
  };
}

afterEach(async () => {
  await Promise.all(tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })));
  tempDirs.splice(0, tempDirs.length);
});

describe("start/document commands", () => {
  it("creates source file and manifest on start", async () => {
    const cwd = await makeTempWorkspace();
    const opened: string[] = [];
    const context: CommandContext = {
      ...baseContext(cwd),
      openPath: async (filePath) => {
        opened.push(filePath);
      }
    };

    await startCommand("alpha", { lang: "cpp" }, context);

    const sourcePath = path.join(cwd, "problems", "alpha", "main.cpp");
    const manifestPath = path.join(cwd, ".cpg-manifest.json");
    expect(await fs.readFile(sourcePath, "utf8")).toContain("int main()");
    const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8")) as { latestProblem?: string };
    expect(manifest.latestProblem).toBe("alpha");
    expect(opened[0]).toBe(sourcePath);
  });

  it("document without argument resolves latest manifest problem", async () => {
    const cwd = await makeTempWorkspace();
    const context = baseContext(cwd);

    await startCommand("beta", { lang: "c" }, context);
    await documentCommand(undefined, context);

    const mdPath = path.join(cwd, "problems", "beta", "beta.md");
    expect(await fs.readFile(mdPath, "utf8")).toContain("# beta");
  });

  it("does not allow both C and C++ entry files for one problem", async () => {
    const cwd = await makeTempWorkspace();
    const context = baseContext(cwd);

    await startCommand("mixed", { lang: "c" }, context);

    await expect(startCommand("mixed", { lang: "cpp" }, context)).rejects.toThrow(
      "already has main.c"
    );
  });
});

describe("run command", () => {
  it("uses temporary compile output and cleans it", async () => {
    const cwd = await makeTempWorkspace();
    await fs.mkdir(path.join(cwd, "problems", "gamma"), { recursive: true });
    await fs.writeFile(path.join(cwd, "problems", "gamma", "main.cpp"), "int main(){return 0;}\n", "utf8");
    await fs.writeFile(
      path.join(cwd, ".cpg-manifest.json"),
      JSON.stringify({ latestProblem: "gamma", updatedAt: new Date().toISOString() }),
      "utf8"
    );

    let compiledBinaryPath = "";
    const calls: Array<{ command: string; args: readonly string[] }> = [];
    const context: CommandContext = {
      ...baseContext(cwd),
      spawnSyncImpl: (command, args = []) => {
        calls.push({ command, args });
        if (args.includes("--version")) {
          return okResult();
        }
        if (args.includes("-o")) {
          const outputIndex = args.indexOf("-o");
          compiledBinaryPath = args[outputIndex + 1] ?? "";
          return okResult();
        }
        return okResult();
      }
    };

    await runCommand(undefined, {}, context);

    expect(calls.length).toBeGreaterThanOrEqual(3);
    expect(compiledBinaryPath).toContain("cpg-run-");
    let exists = true;
    try {
      await fs.access(path.dirname(compiledBinaryPath));
    } catch {
      exists = false;
    }
    expect(exists).toBe(false);
  });

  it("passes sample input through stdin when -f is used", async () => {
    const cwd = await makeTempWorkspace();
    const problemDir = path.join(cwd, "problems", "epsilon");
    await fs.mkdir(problemDir, { recursive: true });
    await fs.writeFile(path.join(problemDir, "main.cpp"), "int main(){return 0;}\n", "utf8");
    await fs.writeFile(
      path.join(cwd, ".cpg-manifest.json"),
      JSON.stringify({ latestProblem: "epsilon", updatedAt: new Date().toISOString() }),
      "utf8"
    );
    const samplePath = path.join(cwd, "sample.in");
    await fs.writeFile(samplePath, "42\n", "utf8");

    let runtimeInput: Buffer | undefined;
    const context: CommandContext = {
      ...baseContext(cwd),
      spawnSyncImpl: (command, args = [], options) => {
        if (args.includes("--version")) {
          return okResult();
        }
        if (args.includes("-o")) {
          return okResult();
        }
        runtimeInput = Buffer.isBuffer(options?.input) ? options.input : undefined;
        return okResult();
      }
    };

    await runCommand(undefined, { file: samplePath }, context);

    expect(runtimeInput?.toString("utf8")).toBe("42\n");
  });

  it("falls back when manifest points to a deleted problem", async () => {
    const cwd = await makeTempWorkspace();
    const oldDir = path.join(cwd, "problems", "old-problem");
    const recentDir = path.join(cwd, "problems", "recent-problem");
    await fs.mkdir(oldDir, { recursive: true });
    await fs.mkdir(recentDir, { recursive: true });
    await fs.writeFile(path.join(oldDir, "main.cpp"), "int main(){return 0;}\n", "utf8");
    await fs.writeFile(path.join(recentDir, "main.cpp"), "int main(){return 0;}\n", "utf8");
    await fs.rm(oldDir, { recursive: true, force: true });
    await fs.writeFile(
      path.join(cwd, ".cpg-manifest.json"),
      JSON.stringify({ latestProblem: "old-problem", updatedAt: new Date().toISOString() }),
      "utf8"
    );

    const resolved = await resolveProblemName(cwd, undefined, { mustHaveSource: true });

    expect(resolved).toBe("recent-problem");
  });
});
