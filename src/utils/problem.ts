import fs from "node:fs/promises";
import path from "node:path";
import { readManifest } from "./manifest";
import { problemRoot, problemsRoot } from "./paths";

interface ResolveProblemOptions {
  mustHaveSource?: boolean;
}

export function validateProblemName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Problem name cannot be empty.");
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    throw new Error("Problem name must match [a-zA-Z0-9_-]+.");
  }
  return trimmed;
}

export async function resolveProblemName(
  cwd: string,
  provided?: string,
  options: ResolveProblemOptions = {}
): Promise<string> {
  const mustHaveSource = options.mustHaveSource ?? true;
  if (provided) {
    return validateProblemName(provided);
  }

  const manifest = await readManifest(cwd);
  if (manifest?.latestProblem && (await isUsableProblem(cwd, manifest.latestProblem, mustHaveSource))) {
    return manifest.latestProblem;
  }

  const fallback = await latestProblemByRecency(cwd, mustHaveSource);
  if (fallback) {
    return fallback;
  }

  throw new Error("No problem specified and no previous problem found. Use `cpg start <problem>`. ");
}

async function latestProblemByRecency(cwd: string, mustHaveSource: boolean): Promise<string | null> {
  const root = problemsRoot(cwd);
  try {
    const entries = await fs.readdir(root, { withFileTypes: true });
    const dirs = entries.filter((entry) => entry.isDirectory());

    const candidates: Array<{ name: string; mtimeMs: number }> = [];
    for (const dir of dirs) {
      const dirPath = path.join(root, dir.name);
      const timestamps = await candidateTimestamps(dirPath, dir.name, mustHaveSource);
      if (timestamps.length === 0) {
        continue;
      }
      candidates.push({ name: dir.name, mtimeMs: Math.max(...timestamps) });
    }

    candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
    return candidates[0]?.name ?? null;
  } catch (error) {
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

async function isUsableProblem(cwd: string, name: string, mustHaveSource: boolean): Promise<boolean> {
  const dirPath = problemRoot(cwd, name);
  const timestamps = await candidateTimestamps(dirPath, name, mustHaveSource);
  return timestamps.length > 0;
}

async function candidateTimestamps(
  dirPath: string,
  name: string,
  mustHaveSource: boolean
): Promise<number[]> {
  const candidatePaths = mustHaveSource
    ? [path.join(dirPath, "main.c"), path.join(dirPath, "main.cpp")]
    : [path.join(dirPath, "main.c"), path.join(dirPath, "main.cpp"), path.join(dirPath, `${name}.md`)];

  const timestamps: number[] = [];
  for (const candidatePath of candidatePaths) {
    try {
      const stats = await fs.stat(candidatePath);
      if (stats.isFile()) {
        timestamps.push(stats.mtimeMs);
      }
    } catch (error) {
      const nodeError = error as NodeJS.ErrnoException;
      if (nodeError.code !== "ENOENT") {
        throw error;
      }
    }
  }

  return timestamps;
}

export async function pickMainSource(cwd: string, name: string): Promise<string> {
  const root = problemRoot(cwd, name);
  const cFile = path.join(root, "main.c");
  const cppFile = path.join(root, "main.cpp");
  const [hasC, hasCpp] = await Promise.all([fileExists(cFile), fileExists(cppFile)]);

  if (hasCpp) {
    return cppFile;
  }
  if (hasC) {
    return cFile;
  }
  throw new Error(`No main source found for problem '${name}'. Expected main.c or main.cpp.`);
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
