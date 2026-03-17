// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Integration tests ported from autorest.bicep basic spec.
 * Verifies that the TypeSpec emitter generates equivalent bicep types
 * to what the autorest.bicep plugin produces from the same logical resource definitions.
 *
 * Reference: https://github.com/Azure/bicep-types-az/tree/main/src/autorest.bicep/test/integration
 */
import path from "path";
import { mkdirSync, writeFileSync } from "fs";
import { describe, it, expect, beforeAll } from "vitest";
import { emit, emitBothModes } from "../test-host.js";

// Write output to test/generated/ in the project root (not dist/)
const PROJECT_ROOT = path.resolve(__dirname, "../../..");
const OUTPUT_DIR = path.resolve(PROJECT_ROOT, "test/generated/basic");

const armPrelude = `
import "@typespec/http";
import "@typespec/rest";
import "@typespec/versioning";
import "@azure-tools/typespec-azure-core";
import "@azure-tools/typespec-azure-resource-manager";

using TypeSpec.Http;
using TypeSpec.Rest;
using TypeSpec.Versioning;
using Azure.Core;
using Azure.ResourceManager;
`;

/**
 * TypeSpec equivalent of the basic spec's Test.Rp1 provider.
 * Models the same resources as the Swagger spec.json at:
 * specs/basic/resource-manager/Test.Rp1/stable/2021-10-31/spec.json
 */
const basicSpec = `
${armPrelude}

@armProviderNamespace
@service(#{ title: "Test.Rp1 spec" })
@versioned(Versions)
namespace Test.Rp1;

enum Versions {
  @useDependency(Azure.ResourceManager.CommonTypes.Versions.v5)
  v2021_10_31: "2021-10-31",
}

// --- String enum used by testType1 properties ---
union StringEnum {
  string,
  Foo: "Foo",
  Bar: "Bar",
}

// --- Encryption properties (mirroring common-types encryptionProperties) ---
model EncryptionProperties {
  @doc("Indicates whether or not the encryption is enabled for container registry.")
  status?: "enabled" | "disabled";

  @doc("Key vault properties.")
  keyVaultProperties?: KeyVaultProperties;
}

model KeyVaultProperties {
  @doc("Key vault uri to access the encryption key.")
  keyIdentifier?: string;

  @doc("The client ID of the identity which will be used to access key vault.")
  identity?: string;
}

// --- LocationData (mirroring common-types locationData) ---
model LocationData {
  @doc("A canonical name for the geographic or physical location.")
  name: string;

  @doc("The city or locality where the resource is located.")
  city?: string;

  @doc("The district, state, or province where the resource is located.")
  district?: string;

  @doc("The country or region where the resource is located.")
  countryOrRegion?: string;
}

// =============================================
// testType1 — basic tracked resource (RG scope)
// =============================================
model TestType1 is TrackedResource<TestType1Properties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("testType1")
  @path
  @minLength(1)
  @maxLength(12)
  @pattern("^[a-z][a-z0-9]*$")
  name: string;
}

model TestType1Properties {
  basicString?: string;
  stringEnum?: StringEnum;
  skuTier?: string;
  encryptionProperties?: EncryptionProperties;
  @secret
  password?: string;
  uuidProperty?: string;
  @visibility(Lifecycle.Read)
  locationData?: LocationData;
  @visibility(Lifecycle.Read)
  base64EncodedBytes?: string;
  @visibility(Lifecycle.Read)
  binaryBuffer?: string;
  @visibility(Lifecycle.Read)
  subnetId?: string;
  @visibility(Lifecycle.Read)
  percentageProperty?: int32;
}

// --- Resource actions (listFoos, listArrayOfFoos) ---
model FoosRequest {
  someString: string;
  locationData?: LocationData;
}

model FoosResponse {
  someString?: string;
}

@armResourceOperations
interface TestType1Operations {
  get is ArmResourceRead<TestType1>;
  createOrUpdate is ArmResourceCreateOrReplaceSync<TestType1>;
  listFoos is ArmResourceActionSync<TestType1, FoosRequest, FoosResponse>;
  listArrayOfFoos is ArmResourceActionSync<TestType1, {}, FoosResponse[]>;
}

// =============================================
// readOnlyTestType — GET only (no PUT)
// =============================================
model ReadOnlyTestType is TrackedResource<ReadOnlyTestTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("readOnlyTestType")
  @path
  name: string;
}

model ReadOnlyTestTypeProperties {
  plan?: string;
}

@armResourceOperations
interface ReadOnlyTestTypeOperations {
  get is ArmResourceRead<ReadOnlyTestType>;
}

// =============================================
// discriminatedUnionTestType — polymorphic properties
// =============================================
model DiscriminatedUnionTestType is TrackedResource<DiscriminatedUnionTestTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("discriminatedUnionTestType")
  @path
  name: string;
}

@discriminator("type")
model DiscriminatedUnionTestTypeProperties {
  foo?: string;
  bar?: string;
}

model DiscriminatedUnionTestTypePropertiesBranchWithInheritedProps extends DiscriminatedUnionTestTypeProperties {
  type: "inherited";
  baz?: string;
  quux?: string;
}

model DiscriminatedUnionTestTypePropertiesBranchWithAllInlineProps extends DiscriminatedUnionTestTypeProperties {
  type: "inline";
  fizz?: string;
  buzz?: string;
  pop?: string;
}

// Note: In Swagger, this variant overrides foo:string with foo:int32.
// TypeSpec doesn't allow property type overrides in derived models,
// so we use a different additional property name instead.
model DiscriminatedUnionTestTypePropertiesBranchWithOverride extends DiscriminatedUnionTestTypeProperties {
  type: "override";
  fooOverride?: int32;
}

@armResourceOperations
interface DiscriminatedUnionTestTypeOperations {
  get is ArmResourceRead<DiscriminatedUnionTestType>;
  createOrUpdate is ArmResourceCreateOrReplaceSync<DiscriminatedUnionTestType>;
}

// =============================================
// writeOnlyTestType — PUT only (no GET)
// =============================================
model WriteOnlyTestType is TrackedResource<WriteOnlyTestTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("writeOnlyTestType")
  @path
  name: string;
}

model WriteOnlyTestTypeProperties {
  basicString?: string;
  stringEnum?: StringEnum;
  skuTier?: string;
  encryptionProperties?: EncryptionProperties;
  @secret
  password?: string;
  uuidProperty?: string;
}

@armResourceOperations
interface WriteOnlyTestTypeOperations {
  createOrUpdate is ArmResourceCreateOrReplaceSync<WriteOnlyTestType>;
}

// =============================================
// tenantScopeType — tenant scope
// =============================================
model TenantScopeType is TrackedResource<TenantScopeTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("tenantScopeType")
  @path
  name: string;
}

model TenantScopeTypeProperties {}

@armResourceOperations
interface TenantScopeTypeOperations {
  get is ArmResourceRead<TenantScopeType>;
  createOrUpdate is ArmResourceCreateOrReplaceSync<TenantScopeType>;
}

// =============================================
// subscriptionScopeType — subscription scope
// =============================================
model SubscriptionScopeType is TrackedResource<SubscriptionScopeTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("subscriptionScopeType")
  @path
  name: string;
}

model SubscriptionScopeTypeProperties {}

@armResourceOperations
interface SubscriptionScopeTypeOperations {
  get is ArmResourceRead<SubscriptionScopeType>;
  createOrUpdate is ArmResourceCreateOrReplaceSync<SubscriptionScopeType>;
}
`;

/** Persisted output for inspection */
let typesOutput: Record<string, string> = {};
let bothOutput: { typesFiles: Record<string, string>; schemaFiles: Record<string, string> } = {
  typesFiles: {},
  schemaFiles: {},
};

function writeRawFiles(files: Record<string, string>, baseDir: string) {
  for (const [relativePath, content] of Object.entries(files)) {
    const fullPath = path.join(baseDir, relativePath);
    mkdirSync(path.dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content, "utf-8");
  }
}

describe("integration: basic spec", () => {
  beforeAll(async () => {
    typesOutput = await emit(basicSpec);
    bothOutput = await emitBothModes(basicSpec);

    // Write raw output files for inspection
    writeRawFiles(typesOutput, path.join(OUTPUT_DIR, "bicep"));
    writeRawFiles(bothOutput.schemaFiles, path.join(OUTPUT_DIR, "arm-schema"));
  });

  describe("bicep types", () => {
    it("generates types.json with correct resource types", () => {
      const typesJsonPath = "test.rp1/2021-10-31/types.json";
      expect(typesOutput[typesJsonPath]).toBeDefined();

      const types = JSON.parse(typesOutput[typesJsonPath]);
      expect(Array.isArray(types)).toBe(true);

      const resourceTypes = types.filter((t: any) => t.$type === "ResourceType");
      expect(resourceTypes.length).toBeGreaterThan(0);

      const testType1 = resourceTypes.find((rt: any) =>
        rt.name === "Test.Rp1/testType1@2021-10-31",
      );
      expect(testType1).toBeDefined();
    });

    it("testType1 has correct scopes (readable=8, writable=8)", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);
      const resourceTypes = types.filter((t: any) => t.$type === "ResourceType");

      const testType1 = resourceTypes.find((rt: any) =>
        rt.name === "Test.Rp1/testType1@2021-10-31",
      );
      expect(testType1).toBeDefined();
      expect(testType1.readableScopes).toBe(8);
      expect(testType1.writableScopes).toBe(8);
    });

    it("testType1 has name constraint with pattern and min/max length", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);

      const nameStringType = types.find(
        (t: any) =>
          t.$type === "StringType" &&
          t.pattern === "^[a-z][a-z0-9]*$" &&
          t.minLength === 1 &&
          t.maxLength === 12,
      );
      expect(nameStringType).toBeDefined();
    });

    it("readOnlyTestType has correct scopes (readable=8, writable=0)", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);
      const resourceTypes = types.filter((t: any) => t.$type === "ResourceType");

      const readOnly = resourceTypes.find((rt: any) =>
        rt.name === "Test.Rp1/readOnlyTestType@2021-10-31",
      );
      expect(readOnly).toBeDefined();
      expect(readOnly.readableScopes).toBe(8);
      expect(readOnly.writableScopes).toBe(0);
    });

    it("writeOnlyTestType has correct scopes (readable=0, writable=8)", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);
      const resourceTypes = types.filter((t: any) => t.$type === "ResourceType");

      const writeOnly = resourceTypes.find((rt: any) =>
        rt.name === "Test.Rp1/writeOnlyTestType@2021-10-31",
      );
      expect(writeOnly).toBeDefined();
      expect(writeOnly.readableScopes).toBe(0);
      expect(writeOnly.writableScopes).toBe(8);
    });

    it("discriminatedUnionTestType produces DiscriminatedObjectType for properties", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);

      const discriminatedObjTypes = types.filter(
        (t: any) => t.$type === "DiscriminatedObjectType",
      );
      expect(discriminatedObjTypes.length).toBeGreaterThan(0);

      const discType = discriminatedObjTypes.find(
        (t: any) => t.discriminator === "type",
      );
      expect(discType).toBeDefined();

      const elementKeys = Object.keys(discType.elements || {});
      expect(elementKeys.length).toBeGreaterThanOrEqual(3);
    });

    it("generates ResourceFunctionType for listFoos", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);

      const funcTypes = types.filter(
        (t: any) => t.$type === "ResourceFunctionType",
      );
      expect(funcTypes.length).toBeGreaterThan(0);

      const listFoos = funcTypes.find(
        (t: any) => t.name === "listFoos",
      );
      expect(listFoos).toBeDefined();
      expect(listFoos.resourceType).toBe("Test.Rp1/testType1");
    });

    it("generates ResourceFunctionType for listArrayOfFoos", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);

      const funcTypes = types.filter(
        (t: any) => t.$type === "ResourceFunctionType",
      );

      const listArrayOfFoos = funcTypes.find(
        (t: any) => t.name === "listArrayOfFoos",
      );
      expect(listArrayOfFoos).toBeDefined();
    });

    it("testType1 has password property with sensitive flag", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);

      const objectTypes = types.filter((t: any) => t.$type === "ObjectType");
      const propsType = objectTypes.find(
        (t: any) => t.properties?.password !== undefined,
      );
      expect(propsType).toBeDefined();

      const passwordProp = propsType.properties.password;
      expect(passwordProp).toBeDefined();

      const passwordType = types[passwordProp.type.index ?? passwordProp.type];
      if (passwordType && passwordType.$type === "StringType") {
        expect(passwordType.sensitive).toBe(true);
      }
    });

    it("testType1 has read-only properties with ReadOnly flag", () => {
      const types = JSON.parse(typesOutput["test.rp1/2021-10-31/types.json"]);

      const objectTypes = types.filter((t: any) => t.$type === "ObjectType");
      const propsType = objectTypes.find(
        (t: any) => t.properties?.locationData !== undefined,
      );
      expect(propsType).toBeDefined();

      const locationDataProp = propsType.properties.locationData;
      // ObjectTypePropertyFlags.ReadOnly = 2
      expect(locationDataProp.flags & 2).not.toBe(0);
    });

    it("types.md is generated alongside types.json", () => {
      const typesMdPath = "test.rp1/2021-10-31/types.md";
      expect(typesOutput[typesMdPath]).toBeDefined();
      expect(typesOutput[typesMdPath].length).toBeGreaterThan(0);
    });
  });

  describe("arm-schema", () => {
    it("generates schema.json with correct structure", () => {
      const schemaPath = "test.rp1/2021-10-31/schema.json";
      expect(bothOutput.schemaFiles[schemaPath]).toBeDefined();

      const schema = JSON.parse(bothOutput.schemaFiles[schemaPath]);
      expect(schema.$schema).toBe("http://json-schema.org/draft-04/schema#");
      expect(schema.title).toBeDefined();
    });

    it("schema.json has resourceDefinitions for RG-scoped resources", () => {
      const schema = JSON.parse(bothOutput.schemaFiles["test.rp1/2021-10-31/schema.json"]);

      expect(schema.resourceDefinitions).toBeDefined();
      const rgResourceKeys = Object.keys(schema.resourceDefinitions);
      expect(rgResourceKeys.length).toBeGreaterThan(0);
    });

    it("read-only resources are excluded from schema", () => {
      const schema = JSON.parse(bothOutput.schemaFiles["test.rp1/2021-10-31/schema.json"]);

      const allDefKeys = [
        ...Object.keys(schema.resourceDefinitions || {}),
        ...Object.keys(schema.subscription_resourceDefinitions || {}),
        ...Object.keys(schema.tenant_resourceDefinitions || {}),
        ...Object.keys(schema.managementGroup_resourceDefinitions || {}),
      ];
      const readOnlyKey = allDefKeys.find((k) =>
        k.toLowerCase().includes("readonlytesttype"),
      );
      expect(readOnlyKey).toBeUndefined();
    });

    it("write-only resources are in schema", () => {
      const schema = JSON.parse(bothOutput.schemaFiles["test.rp1/2021-10-31/schema.json"]);

      const rgResourceKeys = Object.keys(schema.resourceDefinitions || {});
      const writeOnlyKey = rgResourceKeys.find((k) =>
        k.toLowerCase().includes("writeonlytesttype"),
      );
      expect(writeOnlyKey).toBeDefined();
    });
  });
});
