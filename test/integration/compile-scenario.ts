// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

/**
 * Compiles a TypeSpec scenario (single file or multi-file directory)
 * using the real NodeHost, intercepting writeFile to capture emitter output.
 */
import {
  compile,
  NodeHost,
  resolvePath,
  type CompilerHost,
  type Program,
} from "@typespec/compiler";
import { $onEmit } from "../../src/emitter.js";
import type { BicepEmitterOptions } from "../../src/lib.js";

const VIRTUAL_OUTPUT_DIR = resolvePath("/virtual/tsp-output");

function createCaptureHost(): {
  host: CompilerHost;
  files: Record<string, string>;
} {
  const files: Record<string, string> = {};
  const host: CompilerHost = {
    ...NodeHost,
    mkdirp: async () => undefined,
    writeFile: async (path: string, content: string) => {
      files[path] = content;
    },
  };
  return { host, files };
}

export interface ScenarioOutput {
  typesFiles: Record<string, string>;
  schemaFiles: Record<string, string>;
  program: Program;
}

/**
 * Compile a TypeSpec spec and run our emitter, capturing all output in memory.
 *
 * @param specPath - Path to a .tsp file or a directory containing main.tsp
 * @param emitterOptions - Options passed to the bicep-tsp emitter
 */
export async function compileScenario(
  specPath: string,
  emitterOptions: Partial<BicepEmitterOptions> = { "output-mode": "both" },
): Promise<ScenarioOutput> {
  const resolvedPath = resolvePath(specPath);
  const stat = await NodeHost.stat(resolvedPath);
  const mainFile = stat.isDirectory()
    ? resolvePath(resolvedPath, "main.tsp")
    : resolvedPath;

  const { host, files } = createCaptureHost();

  const program = await compile(host, mainFile, {
    noEmit: true,
  });

  // Only fail on core compilation errors (syntax/import failures), not library-level decorator validation
  const fatalErrors = program.diagnostics.filter(
    (d) =>
      d.severity === "error" &&
      !d.code?.includes("/"),  // Library diagnostics have "library-name/code" format
  );
  if (fatalErrors.length > 0) {
    const messages = fatalErrors
      .map((d) => `${d.code ?? "unknown"}: ${d.message}`)
      .join("\n");
    throw new Error(`TypeSpec compilation failed:\n${messages}`);
  }

  // Call our emitter directly with a minimal EmitContext
  await $onEmit({
    program,
    emitterOutputDir: VIRTUAL_OUTPUT_DIR,
    options: {
      "output-mode": "both",
      ...emitterOptions,
    },
  } as import("@typespec/compiler").EmitContext<BicepEmitterOptions>);

  // Partition captured files by type, stripping the virtual prefix
  const typesFiles: Record<string, string> = {};
  const schemaFiles: Record<string, string> = {};
  const prefix = VIRTUAL_OUTPUT_DIR + "/";

  for (const [filePath, content] of Object.entries(files)) {
    const rel = filePath.startsWith(prefix)
      ? filePath.slice(prefix.length)
      : filePath;
    if (rel.endsWith("types.json") || rel.endsWith("types.md")) {
      typesFiles[rel] = content;
    }
    if (rel.endsWith("schema.json")) {
      schemaFiles[rel] = content;
    }
  }

  return { typesFiles, schemaFiles, program };
}
