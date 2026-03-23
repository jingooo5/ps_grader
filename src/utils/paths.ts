import path from "node:path";

export const MANIFEST_FILE = ".cpg-manifest.json";
export const PROBLEMS_DIR = "problems";

export function problemsRoot(cwd: string): string {
  return path.join(cwd, PROBLEMS_DIR);
}

export function problemRoot(cwd: string, name: string): string {
  return path.join(problemsRoot(cwd), name);
}

export function manifestPath(cwd: string): string {
  return path.join(cwd, MANIFEST_FILE);
}
