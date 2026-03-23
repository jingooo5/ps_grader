import fs from "node:fs/promises";
import { Manifest } from "../types";
import { manifestPath } from "./paths";

export async function readManifest(cwd: string): Promise<Manifest | null> {
  const file = manifestPath(cwd);
  try {
    const raw = await fs.readFile(file, "utf8");
    const parsed = JSON.parse(raw) as Partial<Manifest>;
    if (typeof parsed.updatedAt !== "string") {
      return null;
    }
    if (parsed.latestProblem !== undefined && typeof parsed.latestProblem !== "string") {
      return null;
    }
    return {
      latestProblem: parsed.latestProblem,
      updatedAt: parsed.updatedAt
    };
  } catch (error) {
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

export async function writeManifest(cwd: string, latestProblem: string): Promise<void> {
  const file = manifestPath(cwd);
  const data: Manifest = {
    latestProblem,
    updatedAt: new Date().toISOString()
  };
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}
