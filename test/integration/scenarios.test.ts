// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Scenario-based integration tests matching the autorest.bicep test structure.
 * Each spec is compiled using the real NodeHost (not the test host),
 * and the output is compared to checked-in baselines using vitest file snapshots.
 *
 * Additionally, each spec is emitted as OpenAPI via typespec-autorest, and if
 * the autorest bicep plugin is available (AUTOREST_BICEP_PLUGIN_DIR env var),
 * the test also runs autorest to produce bicep types and compares them with
 * our direct emitter output.
 *
 * To update baselines: pnpm run update-baselines
 *
 * Reference: https://github.com/Azure/bicep-types-az/tree/main/src/autorest.bicep/test/integration
 */
import path from "path";
import { statSync, rmSync, mkdirSync } from "fs";
import { describe, it, expect, beforeAll } from "vitest";
import {
  compileScenario,
  emitOpenApi,
  emitOpenApiToDisk,
  runAutorestBicep,
  getAutorestBicepPluginDir,
  type ScenarioOutput,
} from "./compile-scenario.js";

const PROJECT_ROOT = path.resolve(__dirname, "../../..");
const SPECS_DIR = path.resolve(PROJECT_ROOT, "test/integration/specs");
const GENERATED_DIR = path.resolve(PROJECT_ROOT, "test/integration/generated");

const hasAutorestBicep = !!getAutorestBicepPluginDir();

// Add any new spec names under ./specs to this list
const specs = ["basic", "firewalls"];

function resolveSpecPath(spec: string): string {
  const dirPath = path.join(SPECS_DIR, spec);
  if (statSync(dirPath, { throwIfNoEntry: false })?.isDirectory()) {
    return dirPath;
  }
  return dirPath + ".tsp";
}

for (const spec of specs) {
  describe(`scenario: ${spec}`, () => {
    let output: ScenarioOutput;
    let openApiFiles: Record<string, string>;

    beforeAll(async () => {
      const specPath = resolveSpecPath(spec);
      output = await compileScenario(specPath);
      openApiFiles = await emitOpenApi(specPath);
    });

    it("bicep", async () => {
      expect(Object.keys(output.typesFiles).length).toBeGreaterThan(0);
      for (const [filePath, content] of Object.entries(output.typesFiles)) {
        await expect(content).toMatchFileSnapshot(
          path.resolve(GENERATED_DIR, "bicep", spec, filePath),
        );
      }
    });

    it("arm-schema", async () => {
      expect(Object.keys(output.schemaFiles).length).toBeGreaterThan(0);
      for (const [filePath, content] of Object.entries(output.schemaFiles)) {
        await expect(content).toMatchFileSnapshot(
          path.resolve(GENERATED_DIR, "arm-schema", spec, filePath),
        );
      }
    });

    it("emits openapi", () => {
      const jsonFiles = Object.keys(openApiFiles).filter((k) =>
        k.endsWith(".json"),
      );
      expect(jsonFiles.length).toBeGreaterThan(0);

      // Verify each OpenAPI file is valid JSON with swagger or openapi version
      for (const f of jsonFiles) {
        const doc = JSON.parse(openApiFiles[f]);
        expect(doc.swagger === "2.0" || doc.openapi?.startsWith("3.")).toBe(
          true,
        );
      }
    });

    // Snapshot the OpenAPI output for reference
    it("openapi snapshot", async () => {
      for (const [filePath, content] of Object.entries(openApiFiles)) {
        if (filePath.endsWith(".json")) {
          await expect(content).toMatchFileSnapshot(
            path.resolve(GENERATED_DIR, "openapi", spec, filePath),
          );
        }
      }
    });

    it.skipIf(!hasAutorestBicep)(
      "autorest bicep comparison (bicep types)",
      async () => {
        const stagingDir = path.resolve(
          GENERATED_DIR,
          "_autorest_staging",
          spec,
        );
        const autorestOutputDir = path.resolve(
          GENERATED_DIR,
          "_autorest_bicep",
          spec,
        );
        rmSync(stagingDir, { recursive: true, force: true });
        rmSync(autorestOutputDir, { recursive: true, force: true });
        mkdirSync(autorestOutputDir, { recursive: true });

        const specPath = resolveSpecPath(spec);
        const swaggerFiles = await emitOpenApiToDisk(specPath, stagingDir);

        const autorestOutput = runAutorestBicep(
          swaggerFiles,
          autorestOutputDir,
          false,
        );
        expect(autorestOutput).not.toBeNull();

        // Compare types.json files between our emitter and autorest
        const ourTypesJson = Object.entries(output.typesFiles).find(([k]) =>
          k.endsWith("types.json"),
        );
        const autorestTypesJson = Object.entries(autorestOutput!).find(([k]) =>
          k.endsWith("types.json"),
        );

        if (ourTypesJson && autorestTypesJson) {
          const ourTypes = JSON.parse(ourTypesJson[1]);
          const autorestTypes = JSON.parse(autorestTypesJson[1]);

          // Compare resource type counts
          const ourResourceTypes = ourTypes.filter(
            (t: any) => t.$type === "ResourceType",
          );
          const autorestResourceTypes = autorestTypes.filter(
            (t: any) => t.$type === "ResourceType",
          );

          expect(ourResourceTypes.length).toBe(autorestResourceTypes.length);

          // Compare resource type names
          const ourNames = ourResourceTypes
            .map((t: any) => t.name)
            .sort();
          const autorestNames = autorestResourceTypes
            .map((t: any) => t.name)
            .sort();
          expect(ourNames).toEqual(autorestNames);
        }

        // Clean up
        rmSync(stagingDir, { recursive: true, force: true });
        rmSync(autorestOutputDir, { recursive: true, force: true });
      },
    );

    it.skipIf(!hasAutorestBicep)(
      "autorest bicep comparison (arm-schema)",
      async () => {
        const stagingDir = path.resolve(
          GENERATED_DIR,
          "_autorest_staging_schema",
          spec,
        );
        const autorestOutputDir = path.resolve(
          GENERATED_DIR,
          "_autorest_schema",
          spec,
        );
        rmSync(stagingDir, { recursive: true, force: true });
        rmSync(autorestOutputDir, { recursive: true, force: true });
        mkdirSync(autorestOutputDir, { recursive: true });

        const specPath = resolveSpecPath(spec);
        const swaggerFiles = await emitOpenApiToDisk(specPath, stagingDir);

        const autorestOutput = runAutorestBicep(
          swaggerFiles,
          autorestOutputDir,
          true,
        );
        expect(autorestOutput).not.toBeNull();

        // Compare schema.json structure
        const ourSchemaJson = Object.entries(output.schemaFiles).find(([k]) =>
          k.endsWith("schema.json"),
        );
        const autorestSchemaJson = Object.entries(autorestOutput!).find(
          ([k]) => k.endsWith("schema.json"),
        );

        if (ourSchemaJson && autorestSchemaJson) {
          const ourSchema = JSON.parse(ourSchemaJson[1]);
          const autorestSchema = JSON.parse(autorestSchemaJson[1]);

          // Both should have the same top-level structure
          expect(ourSchema.$schema).toBe(autorestSchema.$schema);

          // Compare resource definition keys
          const ourRgKeys = Object.keys(
            ourSchema.resourceDefinitions || {},
          ).sort();
          const autorestRgKeys = Object.keys(
            autorestSchema.resourceDefinitions || {},
          ).sort();
          expect(ourRgKeys).toEqual(autorestRgKeys);
        }

        // Clean up
        rmSync(stagingDir, { recursive: true, force: true });
        rmSync(autorestOutputDir, { recursive: true, force: true });
      },
    );
  });
}

// Scope modernization tests — verify modern scope properties in generated output
describe("scope modernization", () => {
  let typesData: any[];

  beforeAll(async () => {
    const output = await compileScenario(resolveSpecPath("basic"));
    const typesJsonKey = Object.keys(output.typesFiles).find((k) =>
      k.endsWith("types.json"),
    )!;
    typesData = JSON.parse(output.typesFiles[typesJsonKey]);
  });

  it("all resource types use modern readableScopes/writableScopes", () => {
    const resourceTypes = typesData.filter(
      (item: any) => item.$type === "ResourceType",
    );
    expect(resourceTypes.length).toBeGreaterThan(0);

    for (const rt of resourceTypes) {
      expect(rt).toHaveProperty("readableScopes");
      expect(rt).toHaveProperty("writableScopes");
      expect(typeof rt.readableScopes).toBe("number");
      expect(typeof rt.writableScopes).toBe("number");
      expect(rt.readableScopes).toBeGreaterThanOrEqual(0);
      expect(rt.writableScopes).toBeGreaterThanOrEqual(0);
    }
  });

  it("testType1: readable=8, writable=8 (ResourceGroup)", () => {
    const rt = typesData.find(
      (item: any) =>
        item.$type === "ResourceType" &&
        item.name === "Test.Rp1/testType1@2021-10-31",
    );
    expect(rt).toBeDefined();
    expect(rt.readableScopes).toBe(8);
    expect(rt.writableScopes).toBe(8);
  });

  it("readOnlyTestType: readable=8, writable=0", () => {
    const rt = typesData.find(
      (item: any) =>
        item.$type === "ResourceType" &&
        item.name === "Test.Rp1/readOnlyTestType@2021-10-31",
    );
    expect(rt).toBeDefined();
    expect(rt.readableScopes).toBe(8);
    expect(rt.writableScopes).toBe(0);
  });

  it("writeOnlyTestType: readable=0, writable=8", () => {
    const rt = typesData.find(
      (item: any) =>
        item.$type === "ResourceType" &&
        item.name === "Test.Rp1/writeOnlyTestType@2021-10-31",
    );
    expect(rt).toBeDefined();
    expect(rt.readableScopes).toBe(0);
    expect(rt.writableScopes).toBe(8);
  });

  it("tenantScopeType: readable=1, writable=1 (Tenant)", () => {
    const rt = typesData.find(
      (item: any) =>
        item.$type === "ResourceType" &&
        item.name === "Test.Rp1/tenantScopeType@2021-10-31",
    );
    if (rt) {
      expect(rt.readableScopes).toBe(1);
      expect(rt.writableScopes).toBe(1);
    }
  });

  it("subscriptionScopeType: readable=4, writable=4 (Subscription)", () => {
    const rt = typesData.find(
      (item: any) =>
        item.$type === "ResourceType" &&
        item.name === "Test.Rp1/subscriptionScopeType@2021-10-31",
    );
    if (rt) {
      expect(rt.readableScopes).toBe(4);
      expect(rt.writableScopes).toBe(4);
    }
  });
});
