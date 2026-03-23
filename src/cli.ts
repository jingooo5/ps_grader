#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { startCommand } from "./commands/start";
import { runCommand } from "./commands/run";
import { documentCommand } from "./commands/document";
import { openInEditor } from "./utils/editor";
import { CommandContext, Language } from "./types";

interface ParsedArgs {
  command?: string;
  positional: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const tokens = [...argv];
  const command = tokens.shift();
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = tokens[i + 1];
      if (next && !next.startsWith("-")) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else if (token.startsWith("-")) {
      const key = token.slice(1);
      const next = tokens[i + 1];
      if (next && !next.startsWith("-")) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(token);
    }
  }

  return { command, positional, flags };
}

function normalizeLang(value: string | boolean | undefined): Language {
  const normalized = String(value ?? "cpp").toLowerCase();
  if (normalized === "c") {
    return "c";
  }
  if (normalized === "cpp") {
    return "cpp";
  }
  throw new Error(`Invalid language '${normalized}'. Use c or cpp.`);
}

function helpText(): string {
  return [
    "cpg - C/C++ problem solving helper",
    "",
    "Usage:",
    "  cpg start <problem> [-l|--lang c|cpp]",
    "  cpg run [problem] [-f|--file <input-path>]",
    "  cpg document [problem]",
    "  cpg d [problem]",
    ""
  ].join("\n");
}

async function main(argv: string[]): Promise<void> {
  const parsed = parseArgs(argv);

  const context: CommandContext = {
    cwd: process.cwd(),
    env: process.env,
    openPath: (filePath) => openInEditor(filePath, process.env, spawnSync),
    spawnSyncImpl: spawnSync,
    stdout: process.stdout,
    stderr: process.stderr
  };

  const command = parsed.command;
  if (!command || command === "-h" || command === "--help" || command === "help") {
    context.stdout.write(helpText());
    return;
  }

  if (command === "start") {
    const problem = parsed.positional[0];
    if (!problem) {
      throw new Error("Missing problem name. Usage: cpg start <problem> [-l|--lang c|cpp]");
    }
    const lang = normalizeLang(parsed.flags.l ?? parsed.flags.lang);
    await startCommand(problem, { lang }, context);
    return;
  }

  if (command === "run") {
    const problem = parsed.positional[0];
    const file = parsed.flags.f ?? parsed.flags.file;
    await runCommand(problem, { file: typeof file === "string" ? file : undefined }, context);
    return;
  }

  if (command === "document" || command === "d") {
    const problem = parsed.positional[0];
    await documentCommand(problem, context);
    return;
  }

  throw new Error(`Unknown command '${command}'.\n\n${helpText()}`);
}

main(process.argv.slice(2)).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Error: ${message}\n`);
  process.exitCode = 1;
});
