import { Diagnostic, resolvePath } from "@typespec/compiler";
import {
  createTestHost,
  createTestWrapper,
  expectDiagnosticEmpty,
} from "@typespec/compiler/testing";
import { BicepTspTestLibrary } from "../src/testing/index.js";
import { HttpTestLibrary } from "@typespec/http/testing";
import { RestTestLibrary } from "@typespec/rest/testing";
import { OpenAPITestLibrary } from "@typespec/openapi/testing";
import { VersioningTestLibrary } from "@typespec/versioning/testing";
import { AzureResourceManagerTestLibrary } from "@azure-tools/typespec-azure-resource-manager/testing";
import { AzureCoreTestLibrary } from "@azure-tools/typespec-azure-core/testing";

export async function createBicepTspTestHost() {
  return createTestHost({
    libraries: [
      BicepTspTestLibrary,
      HttpTestLibrary,
      RestTestLibrary,
      OpenAPITestLibrary,
      VersioningTestLibrary,
      AzureCoreTestLibrary,
      AzureResourceManagerTestLibrary,
    ],
  });
}

export async function createBicepTspTestRunner(
  options: Record<string, unknown> = {},
) {
  const host = await createBicepTspTestHost();

  return createTestWrapper(host, {
    compilerOptions: {
      noEmit: false,
      emit: ["bicep-tsp"],
      options: {
        "bicep-tsp": options,
      },
    },
  });
}

export async function emitWithDiagnostics(
  code: string,
  options: Record<string, unknown> = {},
): Promise<[Record<string, string>, readonly Diagnostic[]]> {
  const runner = await createBicepTspTestRunner(options);
  await runner.compileAndDiagnose(code, {
    outputDir: "tsp-output",
  });
  const emitterOutputDir = "./tsp-output/bicep-tsp";

  const result: Record<string, string> = {};
  try {
    await collectFiles(runner.program.host, emitterOutputDir, "", result);
  } catch {
    // No output directory — that's ok for some tests
  }
  return [result, runner.program.diagnostics];
}

async function collectFiles(
  host: import("@typespec/compiler").CompilerHost,
  basePath: string,
  prefix: string,
  result: Record<string, string>,
): Promise<void> {
  const entries = await host.readDir(basePath);
  for (const entry of entries) {
    const fullPath = resolvePath(basePath, entry);
    try {
      const content = await host.readFile(fullPath);
      result[prefix ? `${prefix}/${entry}` : entry] = content.text;
    } catch {
      // Might be a directory, try recursing
      await collectFiles(host, fullPath, prefix ? `${prefix}/${entry}` : entry, result);
    }
  }
}

export async function emit(code: string): Promise<Record<string, string>> {
  const [result, diagnostics] = await emitWithDiagnostics(code);
  expectDiagnosticEmpty(diagnostics.filter((d) => d.severity === "error"));
  return result;
}

export async function emitBothModes(
  code: string,
): Promise<{
  typesFiles: Record<string, string>;
  schemaFiles: Record<string, string>;
}> {
  const [result, diagnostics] = await emitWithDiagnostics(code, {
    "output-mode": "both",
  });
  expectDiagnosticEmpty(diagnostics.filter((d) => d.severity === "error"));

  const typesFiles: Record<string, string> = {};
  const schemaFiles: Record<string, string> = {};

  for (const [key, value] of Object.entries(result)) {
    if (key.endsWith("types.json") || key.endsWith("types.md")) {
      typesFiles[key] = value;
    }
    if (key.endsWith("schema.json")) {
      schemaFiles[key] = value;
    }
  }

  return { typesFiles, schemaFiles };
}
