import fs from "node:fs/promises";
import path from "node:path";
import { CommandContext } from "../types";
import { resolveProblemName } from "../utils/problem";
import { problemRoot } from "../utils/paths";

function markdownTemplate(name: string): string {
  return [
    `# ${name}`,
    "",
    "## Idea",
    "",
    "- ",
    "",
    "## Complexity",
    "",
    "- Time:",
    "- Space:",
    "",
    "## Notes",
    "",
    ""
  ].join("\n");
}

export async function documentCommand(problemArg: string | undefined, context: CommandContext): Promise<void> {
  const problem = await resolveProblemName(context.cwd, problemArg, { mustHaveSource: false });
  const dir = problemRoot(context.cwd, problem);
  await fs.mkdir(dir, { recursive: true });

  const markdownPath = path.join(dir, `${problem}.md`);
  try {
    await fs.access(markdownPath);
  } catch {
    await fs.writeFile(markdownPath, markdownTemplate(problem), "utf8");
  }

  await context.openPath(markdownPath);
  context.stdout.write(`Opened documentation for '${problem}' at ${markdownPath}\n`);
}
