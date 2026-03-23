import { SpawnSyncReturns } from "node:child_process";

export type Language = "c" | "cpp";

export interface Manifest {
  latestProblem?: string;
  updatedAt: string;
}

export interface CommandContext {
  cwd: string;
  env: NodeJS.ProcessEnv;
  openPath: (filePath: string) => Promise<void>;
  spawnSyncImpl: (
    command: string,
    args?: readonly string[],
    options?: Parameters<typeof import("node:child_process").spawnSync>[2]
  ) => SpawnSyncReturns<Buffer>;
  stdout: NodeJS.WriteStream;
  stderr: NodeJS.WriteStream;
}
