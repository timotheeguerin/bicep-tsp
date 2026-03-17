// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Scenario-based integration tests matching the autorest.bicep test structure.
 * Each spec is compiled using the real NodeHost (not the test host),
 * and the output is compared to checked-in baselines using vitest file snapshots.
 *
 * To update baselines: pnpm run update-baselines
 *
 * Reference: https://github.com/Azure/bicep-types-az/tree/main/src/autorest.bicep/test/integration
 */
import path from "path";
import { statSync } from "fs";
import { describe, it, expect, beforeAll } from "vitest";
import { compileScenario, type ScenarioOutput } from "./compile-scenario.js";

const PROJECT_ROOT = path.resolve(__dirname, "../../..");
const SPECS_DIR = path.resolve(PROJECT_ROOT, "test/integration/specs");
const GENERATED_DIR = path.resolve(PROJECT_ROOT, "test/integration/generated");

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

    beforeAll(async () => {
      output = await compileScenario(resolveSpecPath(spec));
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
