// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

/**
 * Compiles a TypeSpec scenario (single file or multi-file directory)
 * using the real NodeHost, intercepting writeFile to capture emitter output.
 *
 * Also supports emitting OpenAPI via typespec-autorest and running the
 * autorest bicep plugin for output comparison.
 */
import path from "path";
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from "fs";
import { execSync } from "child_process";
import {
  compile,
  NodeHost,
  resolvePath,
  type CompilerHost,
  type Program,
} from "@typespec/compiler";
import { $onEmit } from "../../src/emitter.js";
import { $onEmit as autorestOnEmit } from "@azure-tools/typespec-autorest";
import type { BicepEmitterOptions } from "../../src/lib.js";

const VIRTUAL_OUTPUT_DIR = resolvePath("/virtual/tsp-output");
const VIRTUAL_OPENAPI_DIR = resolvePath("/virtual/openapi-output");

// Location of common-types JSON files downloaded from azure-rest-api-specs.
// These are needed when emitting OpenAPI to disk for autorest consumption.
const COMMON_TYPES_DIR = path.resolve(
  import.meta.dirname ?? __dirname,
  "../../..",
  "test/common-types/resource-management",
);

function createCaptureHost(): {
  host: CompilerHost;
  files: Record<string, string>;
} {
  const files: Record<string, string> = {};
  const host: CompilerHost = {
    ...NodeHost,
    mkdirp: async () => undefined,
    writeFile: async (p: string, content: string) => {
      files[p] = content;
    },
  };
  return { host, files };
}

export interface ScenarioOutput {
  typesFiles: Record<string, string>;
  schemaFiles: Record<string, string>;
  program: Program;
}

function resolveMainFile(specPath: string): string {
  const resolvedPath = resolvePath(specPath);
  try {
    const s = statSync(resolvedPath);
    return s.isDirectory() ? resolvePath(resolvedPath, "main.tsp") : resolvedPath;
  } catch {
    return resolvedPath;
  }
}

function compileSpec(mainFile: string): Promise<{ program: Program; files: Record<string, string> }> {
  const { host, files } = createCaptureHost();
  return compile(host, mainFile, { noEmit: true }).then((program) => {
    const fatalErrors = program.diagnostics.filter(
      (d) =>
        d.severity === "error" &&
        !d.code?.includes("/"),
    );
    if (fatalErrors.length > 0) {
      const messages = fatalErrors
        .map((d) => `${d.code ?? "unknown"}: ${d.message}`)
        .join("\n");
      throw new Error(`TypeSpec compilation failed:\n${messages}`);
    }
    return { program, files };
  });
}

function stripPrefix(files: Record<string, string>, prefix: string): Record<string, string> {
  const result: Record<string, string> = {};
  const p = prefix.endsWith("/") ? prefix : prefix + "/";
  for (const [filePath, content] of Object.entries(files)) {
    result[filePath.startsWith(p) ? filePath.slice(p.length) : filePath] = content;
  }
  return result;
}

/**
 * Compile a TypeSpec spec and run our bicep-tsp emitter, capturing all output in memory.
 */
export async function compileScenario(
  specPath: string,
  emitterOptions: Partial<BicepEmitterOptions> = { "output-mode": "both" },
): Promise<ScenarioOutput> {
  const mainFile = resolveMainFile(specPath);
  const { program, files } = await compileSpec(mainFile);

  await $onEmit({
    program,
    emitterOutputDir: VIRTUAL_OUTPUT_DIR,
    options: { "output-mode": "both", ...emitterOptions },
  } as import("@typespec/compiler").EmitContext<BicepEmitterOptions>);

  const stripped = stripPrefix(files, VIRTUAL_OUTPUT_DIR);
  const typesFiles: Record<string, string> = {};
  const schemaFiles: Record<string, string> = {};
  for (const [rel, content] of Object.entries(stripped)) {
    if (rel.endsWith("types.json") || rel.endsWith("types.md")) {
      typesFiles[rel] = content;
    }
    if (rel.endsWith("schema.json")) {
      schemaFiles[rel] = content;
    }
  }

  return { typesFiles, schemaFiles, program };
}

/**
 * Compile a TypeSpec spec and emit OpenAPI via @azure-tools/typespec-autorest.
 * Returns ALL captured files (swagger + common-types refs).
 */
export async function emitOpenApi(
  specPath: string,
): Promise<Record<string, string>> {
  const mainFile = resolveMainFile(specPath);
  const { program, files } = await compileSpec(mainFile);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (autorestOnEmit as any)({
    program,
    emitterOutputDir: VIRTUAL_OPENAPI_DIR,
    options: {
      "omit-unreachable-types": true,
    },
  });

  return stripPrefix(files, VIRTUAL_OPENAPI_DIR);
}

/**
 * Compile a TypeSpec spec and emit OpenAPI to a real directory on disk.
 * Unlike emitOpenApi(), this writes real files so that relative $ref paths
 * (e.g., to common-types) resolve correctly for autorest consumption.
 *
 * Returns the list of swagger JSON files written.
 */
export async function emitOpenApiToDisk(
  specPath: string,
  outputDir: string,
): Promise<string[]> {
  const mainFile = resolveMainFile(specPath);
  const writtenFiles: string[] = [];

  const host: CompilerHost = {
    ...NodeHost,
    writeFile: async (p: string, content: string) => {
      mkdirSync(path.dirname(p), { recursive: true });
      writeFileSync(p, content, "utf-8");
      writtenFiles.push(p);
    },
  };

  const program = await compile(host, mainFile, { noEmit: true });

  const fatalErrors = program.diagnostics.filter(
    (d) => d.severity === "error" && !d.code?.includes("/"),
  );
  if (fatalErrors.length > 0) {
    const messages = fatalErrors
      .map((d) => `${d.code ?? "unknown"}: ${d.message}`)
      .join("\n");
    throw new Error(`TypeSpec compilation failed:\n${messages}`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (autorestOnEmit as any)({
    program,
    emitterOutputDir: outputDir,
    options: {
      "omit-unreachable-types": true,
      "arm-types-dir": COMMON_TYPES_DIR,
    },
  });

  // Return only the swagger JSON files (not other files like common-types)
  return writtenFiles.filter(
    (f) => f.endsWith(".json") && f.startsWith(outputDir),
  );
}

/**
 * Run the autorest bicep plugin on OpenAPI files to produce bicep types.
 *
 * Uses the @autorest/bicep plugin from the extern/bicep-types-az submodule.
 * Falls back to the AUTOREST_BICEP_PLUGIN_DIR env var if set.
 *
 * Returns null if the plugin is not built/available.
 */
const SUBMODULE_PLUGIN_DIR = path.resolve(
  import.meta.dirname ?? __dirname,
  "../../..",
  "extern/bicep-types-az/src/autorest.bicep",
);

export function getAutorestBicepPluginDir(): string | null {
  const envDir = process.env["AUTOREST_BICEP_PLUGIN_DIR"];
  if (envDir) return envDir;

  // Check if the submodule plugin is built
  try {
    statSync(path.join(SUBMODULE_PLUGIN_DIR, "dist/src/main.js"));
    return SUBMODULE_PLUGIN_DIR;
  } catch {
    return null;
  }
}

export function runAutorestBicep(
  inputFiles: string[],
  outputDir: string,
  armSchema: boolean,
): Record<string, string> | null {
  const pluginDir = getAutorestBicepPluginDir();
  if (!pluginDir) {
    return null;
  }

  if (inputFiles.length === 0) {
    return null;
  }

  // Build autorest command
  const autorestArgs = [
    "--use=@autorest/modelerfour",
    `--use=${pluginDir}`,
    "--bicep",
    `--output-folder=${outputDir}`,
    "--multiapi",
    "--title=none",
    "--skip-semantics-validation",
    ...inputFiles.map((f) => `--input-file=${f}`),
  ];

  if (armSchema) {
    autorestArgs.push("--arm-schema=true");
  }

  try {
    execSync(`npx autorest ${autorestArgs.join(" ")}`, {
      cwd: path.dirname(inputFiles[0]),
      stdio: "pipe",
      timeout: 120_000,
    });
  } catch (e) {
    const err = e as { stderr?: Buffer; stdout?: Buffer };
    const stderr = err.stderr?.toString() ?? "";
    const stdout = err.stdout?.toString() ?? "";
    throw new Error(
      `autorest failed:\nstdout: ${stdout}\nstderr: ${stderr}`,
    );
  }

  // Read output files
  const result: Record<string, string> = {};
  readDirRecursive(outputDir, outputDir, result);

  return result;
}

function readDirRecursive(
  basePath: string,
  currentPath: string,
  result: Record<string, string>,
): void {
  for (const entry of readdirSync(currentPath)) {
    const fullPath = path.join(currentPath, entry);
    const s = statSync(fullPath);
    if (s.isDirectory()) {
      readDirRecursive(basePath, fullPath, result);
    } else if (s.isFile()) {
      const rel = path.relative(basePath, fullPath);
      result[rel] = readFileSync(fullPath, "utf-8");
    }
  }
}
