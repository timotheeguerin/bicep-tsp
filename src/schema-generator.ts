// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import {
  type Program,
  type Model,
  type ModelProperty,
  type Enum,
  type Union,
  type Scalar,
  type Type,
  getDoc,
  getPattern,
  getMinLength,
  getMaxLength,
  getMinValue,
  getMaxValue,
  getDiscriminator,
  getDiscriminatedUnionFromInheritance,
  isArrayModelType,
  isRecordModelType,
  getLifecycleVisibilityEnum,
  getVisibilityForClass,
} from "@typespec/compiler";
import { ScopeType } from "bicep-types";
import type { JSONSchema4 } from "json-schema";
import type {
  ProviderDefinition,
  ResourceDefinition,
  ResourceNameInfo,
} from "./types.js";

interface SchemaData {
  definitions: Record<string, JSONSchema4>;
  rgResources: Record<string, JSONSchema4>;
  subResources: Record<string, JSONSchema4>;
  mgResources: Record<string, JSONSchema4>;
  tenantResources: Record<string, JSONSchema4>;
  extensionResources: Record<string, JSONSchema4>;
  unknownResources: Record<string, JSONSchema4>;
}

/**
 * Generate ARM JSON Schema for a provider definition.
 */
export function generateSchema(
  program: Program,
  definition: ProviderDefinition,
): JSONSchema4 {
  const schemaData: SchemaData = {
    definitions: {},
    rgResources: {},
    subResources: {},
    mgResources: {},
    tenantResources: {},
    extensionResources: {},
    unknownResources: {},
  };

  const namedDefinitions = new Map<Model, string>();

  function getResourceNameSchema(nameInfo: ResourceNameInfo): JSONSchema4 {
    switch (nameInfo.kind) {
      case "literal":
        return addExpressionOneOf({ type: "string", enum: [nameInfo.value] });
      case "string":
        return { type: "string" };
      case "enum":
        return addExpressionOneOf({
          type: "string",
          enum: nameInfo.values.length > 0 ? nameInfo.values : undefined,
        });
      case "pattern":
        return addExpressionOneOf({
          type: "string",
          pattern: nameInfo.pattern,
        });
      case "type":
        return parseType(nameInfo.type) ?? { type: "string" };
    }
  }

  function addExpressionOneOf(schema: JSONSchema4): JSONSchema4 {
    return {
      oneOf: [
        schema,
        {
          $ref: "https://schema.management.azure.com/schemas/common/definitions.json#/definitions/expression",
        },
      ],
    };
  }

  function processResourceBody(resource: ResourceDefinition): JSONSchema4 | undefined {
    if (resource.readOnly) return undefined;

    const name = getResourceNameSchema(resource.nameInfo);
    const schema: JSONSchema4 = {
      type: "object",
      properties: { name },
      required: ["name"],
    };

    const model = resource.bodyModel;
    addModelPropertiesToSchema(model, schema, new Set());

    // Require "properties" if present (matching autorest.bicep behavior)
    if (schema.properties?.["properties"]) {
      schema.required = Array.isArray(schema.required) ? schema.required : [];
      if (!schema.required.includes("properties")) {
        schema.required.push("properties");
      }
    }

    return schema;
  }

  function addModelPropertiesToSchema(
    model: Model,
    schema: JSONSchema4,
    visited: Set<Model>,
  ): void {
    if (visited.has(model)) return;
    visited.add(model);

    if (model.baseModel) {
      addModelPropertiesToSchema(model.baseModel, schema, visited);
    }

    for (const [name, prop] of model.properties) {
      if (schema.properties![name]) continue;
      if (isReadOnly(program, prop)) continue;

      const disc = getDiscriminator(program, model);
      if (disc && name === disc.propertyName) continue;

      const propSchema = parseType(prop.type);
      if (propSchema !== undefined) {
        const description = getDoc(program, prop);
        schema.properties![name] = { ...propSchema, description };

        if (!prop.optional) {
          schema.required = Array.isArray(schema.required)
            ? schema.required
            : [];
          if (!schema.required.includes(name)) {
            schema.required.push(name);
          }
        }
      }
    }

    // Handle polymorphic types
    const discriminator = getDiscriminator(program, model);
    if (discriminator) {
      handlePolymorphicType(schema, model, discriminator.propertyName);
    }
  }

  function handlePolymorphicType(
    schema: JSONSchema4,
    model: Model,
    discriminatorName: string,
  ): void {
    const discriminator = getDiscriminator(program, model);
    if (!discriminator) return;

    const [discUnion] = getDiscriminatedUnionFromInheritance(model, discriminator);
    if (!discUnion) return;

    const oneOf: JSONSchema4[] = [];
    for (const [key, variantModel] of discUnion.variants) {
      const childSchema = parseObjectType(variantModel, new Set());

      if (childSchema.type !== "object") continue;

      childSchema.properties ??= {};
      childSchema.properties[discriminatorName] = {
        type: "string",
        enum: [key],
      };

      childSchema.required = Array.isArray(childSchema.required)
        ? childSchema.required
        : [];
      childSchema.required.push(discriminatorName);

      oneOf.push(childSchema);
    }

    if (oneOf.length > 0) {
      schema.oneOf = oneOf;
    }
  }

  function addResourceTypeAndApiVersion(
    resource: ResourceDefinition,
    schema: JSONSchema4,
  ): JSONSchema4 {
    schema.description ??= resource.fullyQualifiedType;
    schema.properties ??= {};
    schema.required ??= [];

    schema.properties["apiVersion"] = {
      type: "string",
      enum: [definition.apiVersion],
    };

    schema.properties["type"] = {
      type: "string",
      enum: [resource.fullyQualifiedType],
    };

    const required = new Set(schema.required as string[]);
    required.add("apiVersion");
    required.add("type");
    schema.required = [...required];

    return schema;
  }

  function processResource(
    resource: ResourceDefinition,
  ): { schema: JSONSchema4 } | undefined {
    const schema = processResourceBody(resource);
    if (!schema) return undefined;

    return { schema: addResourceTypeAndApiVersion(resource, schema) };
  }

  function parseType(type: Type): JSONSchema4 | undefined {
    switch (type.kind) {
      case "Model":
        return parseModelTypeSchema(type);
      case "Scalar":
        return parseScalarSchema(type);
      case "Enum":
        return parseEnumSchema(type);
      case "Union":
        return parseUnionSchema(type);
      case "String":
        return { type: "string", enum: [type.value] };
      case "Number":
        return { type: "integer" };
      case "Boolean":
        return { type: "boolean" };
      case "Intrinsic":
        if (type.name === "null") return {};
        return {};
      default:
        return {};
    }
  }

  function parseModelTypeSchema(model: Model): JSONSchema4 | undefined {
    if (isArrayModelType(program, model)) {
      const itemType = model.indexer?.value;
      const itemSchema = itemType ? parseType(itemType) : undefined;
      return { type: "array", items: itemSchema };
    }

    if (isRecordModelType(program, model)) {
      const valueType = model.indexer?.value;
      const valueSchema = valueType ? parseType(valueType) : undefined;
      return { type: "object", properties: {}, additionalProperties: valueSchema };
    }

    return parseObjectType(model);
  }

  function parseObjectType(
    model: Model,
    ancestorsToExclude?: Set<Model>,
  ): JSONSchema4 {
    const definitionName = model.name || "anonymous";

    // Return $ref if already cached (unless building discriminated subtype)
    if (!ancestorsToExclude && namedDefinitions.has(model)) {
      return { $ref: `#/definitions/${namedDefinitions.get(model)}` };
    }

    const definition: JSONSchema4 = {
      type: "object",
      properties: {},
      description: getDoc(program, model),
    };

    if (!ancestorsToExclude && model.name) {
      namedDefinitions.set(model, definitionName);
      schemaData.definitions[definitionName] = definition;
    }

    // Add model properties
    const visited = new Set<Model>();
    if (ancestorsToExclude) {
      for (const exc of ancestorsToExclude) visited.add(exc);
    }
    addObjectProperties(model, definition, visited);

    // Handle discriminated types
    const discriminator = getDiscriminator(program, model);
    if (discriminator) {
      handlePolymorphicType(definition, model, discriminator.propertyName);
    }

    if (!ancestorsToExclude && model.name) {
      return { $ref: `#/definitions/${definitionName}` };
    }

    return definition;
  }

  function addObjectProperties(
    model: Model,
    schema: JSONSchema4,
    visited: Set<Model>,
  ): void {
    if (visited.has(model)) return;
    visited.add(model);

    if (model.baseModel) {
      addObjectProperties(model.baseModel, schema, visited);
    }

    for (const [name, prop] of model.properties) {
      if (schema.properties![name]) continue;
      if (isReadOnly(program, prop)) continue;

      const disc = getDiscriminator(program, model);
      if (disc && name === disc.propertyName) continue;

      const propSchema = parseType(prop.type);
      if (propSchema !== undefined) {
        const description = getDoc(program, prop);
        schema.properties![name] = { ...propSchema, description };

        if (!prop.optional) {
          schema.required = Array.isArray(schema.required)
            ? schema.required
            : [];
          if (!schema.required.includes(name)) {
            schema.required.push(name);
          }
        }
      }
    }
  }

  function parseScalarSchema(scalar: Scalar): JSONSchema4 {
    const name = getScalarBaseName(scalar);
    switch (name) {
      case "string":
      case "url":
      case "armId": {
        const result: JSONSchema4 = { type: "string" };
        const pat = getPattern(program, scalar);
        if (pat) result.pattern = pat;
        const minLen = getMinLength(program, scalar);
        if (minLen !== undefined) result.minLength = Number(minLen);
        const maxLen = getMaxLength(program, scalar);
        if (maxLen !== undefined) result.maxLength = Number(maxLen);
        return result;
      }
      case "int32":
      case "int64":
      case "safeint":
      case "integer": {
        const result: JSONSchema4 = { type: "integer" };
        const min = getMinValue(program, scalar);
        if (min !== undefined) result.minimum = Number(min);
        const max = getMaxValue(program, scalar);
        if (max !== undefined) result.maximum = Number(max);
        return result;
      }
      case "float32":
      case "float64":
      case "numeric":
      case "decimal":
      case "decimal128":
      case "float":
        return { type: "number" };
      case "boolean":
        return { type: "boolean" };
      case "bytes":
        return { type: "string" };
      case "plainDate":
      case "plainTime":
      case "utcDateTime":
      case "offsetDateTime":
      case "duration":
        return { type: "string" };
      default:
        return {};
    }
  }

  function getScalarBaseName(scalar: Scalar): string {
    let current: Scalar | undefined = scalar;
    while (current) {
      if (current.namespace?.name === "TypeSpec") {
        return current.name;
      }
      current = current.baseScalar;
    }
    return scalar.name;
  }

  function parseEnumSchema(enumType: Enum): JSONSchema4 {
    const values = [...enumType.members.values()]
      .filter((m) => typeof m.value === "string" || m.value === undefined)
      .map((m) => (typeof m.value === "string" ? m.value : m.name));

    return {
      type: "string",
      enum: values.length > 0 ? values : undefined,
    };
  }

  function parseUnionSchema(union: Union): JSONSchema4 {
    const schemas: JSONSchema4[] = [];
    for (const variant of union.variants.values()) {
      const schema = parseType(variant.type);
      if (schema) schemas.push(schema);
    }

    if (schemas.length === 0) return {};
    if (schemas.length === 1) return schemas[0];

    // If all are string enums, merge them
    if (schemas.every((s) => s.type === "string" && s.enum)) {
      const allValues = schemas.flatMap((s) => s.enum ?? []);
      return { type: "string", enum: allValues };
    }

    return { oneOf: schemas };
  }

  function sortObjByKey(value: unknown): unknown {
    if (typeof value !== "object" || value === null) return value;
    if (Array.isArray(value)) return value.map(sortObjByKey);
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce(
        (o, key) => {
          o[key] = sortObjByKey((value as Record<string, unknown>)[key]);
          return o;
        },
        {} as Record<string, unknown>,
      );
  }

  function isEmpty(obj: Record<string, unknown>): boolean {
    return Object.keys(obj).length === 0;
  }

  // Main generation logic
  const generated = new Map<string, JSONSchema4>();

  // Sort resources to process parents before children
  const sortedResources = [...definition.resources].sort(
    (a, b) => a.fullyQualifiedType.split("/").length - b.fullyQualifiedType.split("/").length,
  );

  for (const resource of sortedResources) {
    const result = processResource(resource);
    if (!result) continue;

    const { schema } = result;
    const lcType = resource.fullyQualifiedType.toLowerCase();
    generated.set(lcType, schema);

    const typeSegments = resource.fullyQualifiedType.split("/").slice(1);
    const definitionName = typeSegments.join("_");
    const writableScopes = resource.writableScopes;

    if (writableScopes & ScopeType.Tenant) {
      schemaData.tenantResources[definitionName] = schema;
    }
    if (writableScopes & ScopeType.ManagementGroup) {
      schemaData.mgResources[definitionName] = schema;
    }
    if (writableScopes & ScopeType.Subscription) {
      schemaData.subResources[definitionName] = schema;
    }
    if (writableScopes & ScopeType.ResourceGroup) {
      schemaData.rgResources[definitionName] = schema;
    }
    if (writableScopes & ScopeType.Extension) {
      schemaData.extensionResources[definitionName] = schema;
    }
    if (writableScopes === ScopeType.None) {
      schemaData.unknownResources[definitionName] = schema;
    }

    // Handle child resource nesting
    if (resource.parent) {
      const parentType = resource.parent.fullyQualifiedType.toLowerCase();
      const parentSchema = generated.get(parentType);
      if (parentSchema) {
        parentSchema.properties!["resources"] ??= {
          type: "array",
          items: { oneOf: [] },
        };
        const items = parentSchema.properties!["resources"].items as JSONSchema4;
        const childDefName = `${definitionName}_childResource`;
        schemaData.definitions[childDefName] = schema;
        items.oneOf = [
          ...(items.oneOf ?? []),
          { $ref: `#/definitions/${childDefName}` },
        ];
      }
    }
  }

  return {
    id: `https://schema.management.azure.com/schemas/${definition.apiVersion}/${definition.namespace}.json#`,
    title: definition.namespace,
    description: `${definition.namespace.replace(".", " ")} Resource Types`,
    $schema: "http://json-schema.org/draft-04/schema#",
    resourceDefinitions: isEmpty(schemaData.rgResources)
      ? undefined
      : (sortObjByKey(schemaData.rgResources) as JSONSchema4),
    subscription_resourceDefinitions: isEmpty(schemaData.subResources)
      ? undefined
      : (sortObjByKey(schemaData.subResources) as JSONSchema4),
    managementGroup_resourceDefinitions: isEmpty(schemaData.mgResources)
      ? undefined
      : (sortObjByKey(schemaData.mgResources) as JSONSchema4),
    tenant_resourceDefinitions: isEmpty(schemaData.tenantResources)
      ? undefined
      : (sortObjByKey(schemaData.tenantResources) as JSONSchema4),
    extension_resourceDefinitions: isEmpty(schemaData.extensionResources)
      ? undefined
      : (sortObjByKey(schemaData.extensionResources) as JSONSchema4),
    unknown_resourceDefinitions: isEmpty(schemaData.unknownResources)
      ? undefined
      : (sortObjByKey(schemaData.unknownResources) as JSONSchema4),
    definitions: sortObjByKey(schemaData.definitions) as JSONSchema4,
  } as JSONSchema4;
}

function isReadOnly(program: Program, prop: ModelProperty): boolean {
  const lifecycleEnum = getLifecycleVisibilityEnum(program);
  const visibility = getVisibilityForClass(program, prop, lifecycleEnum);
  if (visibility && visibility.size > 0) {
    const visNames = [...visibility].map((v) => v.name);

    const hasRead = visNames.includes("Read");
    const hasCreate = visNames.includes("Create");
    const hasUpdate = visNames.includes("Update");

    if (hasRead && !hasCreate && !hasUpdate) {
      return true;
    }
  }

  return false;
}
