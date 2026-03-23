import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { CommandContext } from "../types";
import { resolveProblemName, pickMainSource, fileExists } from "../utils/problem";

interface RunOptions {
  file?: string;
}

const CPP_COMPILERS = ["g++", "clang++"];
const C_COMPILERS = ["gcc", "clang", "cc"];

export async function runCommand(
  problemArg: string | undefined,
  options: RunOptions,
  context: CommandContext
): Promise<void> {
  const problem = await resolveProblemName(context.cwd, problemArg, { mustHaveSource: true });
  const source = await pickMainSource(context.cwd, problem);
  const isCpp = source.endsWith(".cpp");

  const compiler = await findCompiler(
    isCpp ? CPP_COMPILERS : C_COMPILERS,
    context.spawnSyncImpl
  );
  if (!compiler) {
    throw new Error(`No compiler found. Tried: ${(isCpp ? CPP_COMPILERS : C_COMPILERS).join(", ")}`);
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cpg-run-"));
  const binaryPath = path.join(tempDir, os.platform() === "win32" ? "program.exe" : "program");

  try {
    const compileArgs = isCpp
      ? [source, "-std=c++17", "-O2", "-o", binaryPath]
      : [source, "-std=c17", "-O2", "-o", binaryPath];

    context.stdout.write(`Compiling ${source} with ${compiler}...\n`);
    const compileResult = context.spawnSyncImpl(compiler, compileArgs, {
      stdio: "inherit"
    });
    if (compileResult.status !== 0) {
      throw new Error("Compilation failed.");
    }

    let inputBuffer: Buffer | undefined;
    if (options.file) {
      const inputPath = path.isAbsolute(options.file)
        ? options.file
        : path.join(context.cwd, options.file);
      const hasInput = await fileExists(inputPath);
      if (!hasInput) {
        throw new Error(`Input file not found: ${inputPath}`);
      }
      inputBuffer = await fs.readFile(inputPath);
    }

    context.stdout.write("Running program...\n");
    const runResult = inputBuffer
      ? context.spawnSyncImpl(binaryPath, [], {
          stdio: ["pipe", "inherit", "inherit"],
          input: inputBuffer
        })
      : context.spawnSyncImpl(binaryPath, [], {
          stdio: "inherit"
        });

    if (runResult.error) {
      throw runResult.error;
    }
    if (runResult.status !== 0) {
      throw new Error(`Program exited with status ${runResult.status}.`);
    }
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

async function findCompiler(
  candidates: string[],
  spawnSyncImpl: CommandContext["spawnSyncImpl"]
): Promise<string | null> {
  for (const compiler of candidates) {
    const check = spawnSyncImpl(compiler, ["--version"], { stdio: "ignore" });
    if (check.status === 0) {
      return compiler;
    }
  }
  return null;
}
