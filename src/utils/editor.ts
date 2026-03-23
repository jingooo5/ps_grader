import { spawnSync } from "node:child_process";
import os from "node:os";

export async function openInEditor(
  filePath: string,
  env: NodeJS.ProcessEnv,
  spawnSyncImpl: typeof spawnSync = spawnSync
): Promise<void> {
  const preferredEditor = env.VISUAL || env.EDITOR;
  if (preferredEditor) {
    const result = spawnSyncImpl(preferredEditor, [filePath], {
      stdio: "inherit",
      shell: true
    });
    if (result.status === 0) {
      return;
    }
  }

  const platform = os.platform();
  if (platform === "darwin") {
    spawnSyncImpl("open", [filePath], { stdio: "inherit" });
    return;
  }

  if (platform === "win32") {
    spawnSyncImpl("cmd", ["/c", "start", "", filePath], { stdio: "inherit" });
    return;
  }

  spawnSyncImpl("xdg-open", [filePath], { stdio: "inherit" });
}
