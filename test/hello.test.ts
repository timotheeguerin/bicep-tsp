import { describe, it, expect } from "vitest";
import { emit } from "./test-host.js";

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

describe("type-generator", () => {
  it("generates types.json for a simple tracked resource", async () => {
    const results = await emit(`
      ${armPrelude}

      @armProviderNamespace
      @service(#{ title: "Test Service" })
      @versioned(Versions)
      namespace Microsoft.Test;

      enum Versions {
        @useDependency(Azure.ResourceManager.CommonTypes.Versions.v5)
        v2024_01_01: "2024-01-01",
      }

      model Widget is TrackedResource<WidgetProperties> {
        @doc("The name of the widget")
        @key("widgetName")
        @segment("widgets")
        @path
        name: string;
      }

      model WidgetProperties {
        @doc("The color of the widget")
        color: string;
        @doc("The size of the widget")
        size?: int32;
      }

      @armResourceOperations
      interface Widgets {
        get is ArmResourceRead<Widget>;
        createOrUpdate is ArmResourceCreateOrReplaceSync<Widget>;
        delete is ArmResourceDeleteSync<Widget>;
      }
    `);

    // Should have types.json in the output
    const typesJsonPath = "microsoft.test/2024-01-01/types.json";
    expect(results[typesJsonPath]).toBeDefined();

    const types = JSON.parse(results[typesJsonPath]);
    expect(Array.isArray(types)).toBe(true);
    expect(types.length).toBeGreaterThan(0);

    // Should have a ResourceType entry
    const resourceType = types.find(
      (t: { $type: string }) => t.$type === "ResourceType",
    );
    expect(resourceType).toBeDefined();
    expect(resourceType.name).toContain("Microsoft.Test/widgets");

    // Should also have types.md
    const typesMdPath = "microsoft.test/2024-01-01/types.md";
    expect(results[typesMdPath]).toBeDefined();
  });

  it("generates types.json with enum name types", async () => {
    const results = await emit(`
      ${armPrelude}

      @armProviderNamespace
      @service(#{ title: "Test Service" })
      @versioned(Versions)
      namespace Microsoft.Test;

      enum Versions {
        @useDependency(Azure.ResourceManager.CommonTypes.Versions.v5)
        v2024_01_01: "2024-01-01",
      }

      model Gadget is TrackedResource<GadgetProperties> {
        @doc("The name of the gadget")
        @key("gadgetName")
        @segment("gadgets")
        @path
        name: string;
      }

      model GadgetProperties {
        @doc("The kind of gadget")
        kind: GadgetKind;
      }

      enum GadgetKind {
        Small,
        Medium,
        Large,
      }

      @armResourceOperations
      interface Gadgets {
        get is ArmResourceRead<Gadget>;
        createOrUpdate is ArmResourceCreateOrReplaceSync<Gadget>;
      }
    `);

    const typesJsonPath = "microsoft.test/2024-01-01/types.json";
    expect(results[typesJsonPath]).toBeDefined();

    const types = JSON.parse(results[typesJsonPath]);
    // Enum should be represented as a UnionType of StringLiteralTypes
    const stringLiterals = types.filter((t: { $type: string }) => t.$type === "StringLiteralType");

    // We should have string literal types for the enum values
    expect(stringLiterals.length).toBeGreaterThan(0);
  });
});
