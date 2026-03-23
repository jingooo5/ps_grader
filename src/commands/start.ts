import fs from "node:fs/promises";
import path from "node:path";
import { Language, CommandContext } from "../types";
import { writeManifest } from "../utils/manifest";
import { validateProblemName } from "../utils/problem";
import { problemRoot } from "../utils/paths";

interface StartOptions {
  lang: Language;
}

function sourceTemplate(problemName: string, lang: Language): string {
  if (lang === "c") {
    return [
      "#include <stdio.h>",
      "",
      "int main(void) {",
      `    // ${problemName}`,
      '    printf("Hello from C!\\n");',
      "    return 0;",
      "}",
      ""
    ].join("\n");
  }

  return [
    "#include <iostream>",
    "using std::cin;",
    "using std::cout;",
    "",
    "int main() {",
    `    // ${problemName}`,
    '    cout << "Hello from C++!\\n";',
    "    return 0;",
    "}",
    ""
  ].join("\n");
}

export async function startCommand(
  problemArg: string,
  options: StartOptions,
  context: CommandContext
): Promise<void> {
  const problem = validateProblemName(problemArg);
  const dir = problemRoot(context.cwd, problem);
  await fs.mkdir(dir, { recursive: true });

  const extension = options.lang === "c" ? "c" : "cpp";
  const oppositeExtension = options.lang === "c" ? "cpp" : "c";
  const sourcePath = path.join(dir, `main.${extension}`);
  const oppositeSourcePath = path.join(dir, `main.${oppositeExtension}`);

  try {
    await fs.access(oppositeSourcePath);
    throw new Error(
      `Problem '${problem}' already has main.${oppositeExtension}. Use --lang ${oppositeExtension} or remove the existing source file.`
    );
  } catch (error) {
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code !== "ENOENT") {
      throw error;
    }
  }

  try {
    await fs.access(sourcePath);
  } catch {
    await fs.writeFile(sourcePath, sourceTemplate(problem, options.lang), "utf8");
  }

  await writeManifest(context.cwd, problem);
  await context.openPath(sourcePath);
  context.stdout.write(`Started problem '${problem}' (${options.lang}) at ${sourcePath}\n`);
}
