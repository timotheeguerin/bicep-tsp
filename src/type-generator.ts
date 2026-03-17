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
  getMinValueExclusive,
  getMaxValueExclusive,
  isSecret,
  getDiscriminator,
  getDiscriminatedUnionFromInheritance,
  isArrayModelType,
  isRecordModelType,
  getMinItems,
  getMaxItems,
  getLifecycleVisibilityEnum,
  getVisibilityForClass,
} from "@typespec/compiler";
import {
  ObjectTypeProperty,
  ObjectTypePropertyFlags,
  TypeFactory,
  TypeReference,
  type DiscriminatedObjectType,
  writeTypesJson,
  writeMarkdown,
} from "bicep-types";
import type {
  ProviderDefinition,
  ResourceDefinition,
  ResourceNameInfo,
} from "./types.js";

export interface TypeGenerationResult {
  typesJson: string;
  typesMd: string;
}

/**
 * Generate bicep types (types.json + types.md) for a provider definition.
 */
export function generateTypes(
  program: Program,
  definition: ProviderDefinition,
): TypeGenerationResult {
  const factory = new TypeFactory();
  const namedDefinitions = new Map<Model, TypeReference>();

  function getResourceNameType(nameInfo: ResourceNameInfo): TypeReference {
    switch (nameInfo.kind) {
      case "string":
        return factory.addStringType();
      case "literal":
        return factory.addStringLiteralType(nameInfo.value);
      case "enum": {
        const enumTypes = nameInfo.values.map((v) =>
          factory.addStringLiteralType(v),
        );
        if (!nameInfo.closed) {
          enumTypes.push(factory.addStringType());
        }
        if (enumTypes.length === 1) {
          return enumTypes[0];
        }
        return factory.addUnionType(enumTypes);
      }
      case "pattern":
        return factory.addStringType(undefined, nameInfo.minLength, nameInfo.maxLength, nameInfo.pattern || undefined);
      case "type":
        return parseType(nameInfo.type) ?? factory.addStringType();
    }
  }

  function getStandardResourceProperties(
    resource: ResourceDefinition,
  ): Record<string, ObjectTypeProperty> {
    const nameType = getResourceNameType(resource.nameInfo);
    const typeRef = factory.addStringLiteralType(resource.fullyQualifiedType);
    const apiVersionRef = factory.addStringLiteralType(definition.apiVersion);

    return {
      id: createProperty(
        factory.addStringType(),
        ObjectTypePropertyFlags.ReadOnly | ObjectTypePropertyFlags.DeployTimeConstant,
        "The resource id",
      ),
      name: createProperty(
        nameType,
        ObjectTypePropertyFlags.Required | ObjectTypePropertyFlags.DeployTimeConstant,
        "The resource name",
      ),
      type: createProperty(
        typeRef,
        ObjectTypePropertyFlags.ReadOnly | ObjectTypePropertyFlags.DeployTimeConstant,
        "The resource type",
      ),
      apiVersion: createProperty(
        apiVersionRef,
        ObjectTypePropertyFlags.ReadOnly | ObjectTypePropertyFlags.DeployTimeConstant,
        "The resource api version",
      ),
    };
  }

  function processResource(resource: ResourceDefinition): TypeReference | undefined {
    const properties = getStandardResourceProperties(resource);
    const model = resource.bodyModel;
    const discriminator = getDiscriminator(program, model);

    let bodyType: TypeReference;
    if (discriminator) {
      bodyType = factory.addDiscriminatedObjectType(
        resource.fullyQualifiedType,
        discriminator.propertyName,
        properties,
        {},
      );
      addModelProperties(model, properties, new Set());
      handlePolymorphicType(
        factory.lookupType(bodyType) as DiscriminatedObjectType,
        model,
      );
    } else {
      bodyType = factory.addObjectType(
        resource.fullyQualifiedType,
        properties,
      );
      addModelProperties(model, properties, new Set());
    }

    return bodyType;
  }

  function addModelProperties(
    model: Model,
    properties: Record<string, ObjectTypeProperty>,
    visited: Set<Model>,
  ): void {
    if (visited.has(model)) return;
    visited.add(model);

    // Process base model properties first
    if (model.baseModel) {
      addModelProperties(model.baseModel, properties, visited);
    }

    // Process own properties
    for (const [name, prop] of model.properties) {
      // Skip standard ARM envelope properties already added
      if (properties[name]) continue;
      // Skip the discriminator property — it's handled separately
      const disc = getDiscriminator(program, model);
      if (disc && name === disc.propertyName) continue;

      const typeRef = parseType(prop.type);
      if (typeRef === undefined) continue;

      const flags = getPropertyFlags(prop);
      const description = getDoc(program, prop);
      properties[name] = createProperty(typeRef, flags, description);
    }
  }

  function getPropertyFlags(prop: ModelProperty): ObjectTypePropertyFlags {
    let flags = ObjectTypePropertyFlags.None;

    if (!prop.optional) {
      flags |= ObjectTypePropertyFlags.Required;
    }

    // Check visibility
    const lifecycleEnum = getLifecycleVisibilityEnum(program);
    const visibility = getVisibilityForClass(program, prop, lifecycleEnum);
    if (visibility && visibility.size > 0) {
      const visNames = [...visibility].map((v) => v.name);

      const hasRead = visNames.includes("Read");
      const hasCreate = visNames.includes("Create");
      const hasUpdate = visNames.includes("Update");
      const writable = hasCreate || hasUpdate;

      if (hasRead && !writable) {
        flags |= ObjectTypePropertyFlags.ReadOnly;
      }
      if (writable && !hasRead) {
        flags |= ObjectTypePropertyFlags.WriteOnly;
      }
    }

    return flags;
  }

  function parseType(type: Type): TypeReference | undefined {
    switch (type.kind) {
      case "Model":
        return parseModelType(type);
      case "Scalar":
        return parseScalarType(type);
      case "Enum":
        return parseEnumType(type);
      case "Union":
        return parseUnionType(type);
      case "String":
        return factory.addStringLiteralType(type.value);
      case "Number":
        return factory.addIntegerType();
      case "Boolean":
        return factory.addBooleanType();
      case "Intrinsic":
        if (type.name === "null") return factory.addNullType();
        if (type.name === "unknown") return factory.addAnyType();
        return factory.addAnyType();
      default:
        return factory.addAnyType();
    }
  }

  function parseModelType(model: Model): TypeReference | undefined {
    // Handle array types
    if (isArrayModelType(program, model)) {
      const itemType = model.indexer?.value;
      const itemRef = itemType ? parseType(itemType) : factory.addAnyType();
      return factory.addArrayType(
        itemRef ?? factory.addAnyType(),
        getMinItems(program, model) ?? undefined,
        getMaxItems(program, model) ?? undefined,
      );
    }

    // Handle Record<T> (dictionary types)
    if (isRecordModelType(program, model)) {
      const valueType = model.indexer?.value;
      const valueRef = valueType ? parseType(valueType) : factory.addAnyType();
      const name = model.name || "Record";
      return factory.addObjectType(name, {}, valueRef ?? factory.addAnyType());
    }

    // Check for cached named definition
    const cached = namedDefinitions.get(model);
    if (cached !== undefined) {
      return cached;
    }

    const name = model.name || "anonymous";
    const discriminator = getDiscriminator(program, model);
    const properties: Record<string, ObjectTypeProperty> = {};

    let ref: TypeReference;
    if (discriminator) {
      ref = factory.addDiscriminatedObjectType(
        name,
        discriminator.propertyName,
        properties,
        {},
      );
      namedDefinitions.set(model, ref);
      addModelProperties(model, properties, new Set());
      handlePolymorphicType(
        factory.lookupType(ref) as DiscriminatedObjectType,
        model,
      );
    } else {
      // Check for additional properties via indexer
      const additionalProps = model.indexer?.value
        ? parseType(model.indexer.value)
        : undefined;
      const isSensitive = isSecret(program, model) || undefined;
      ref = factory.addObjectType(name, properties, additionalProps, isSensitive);
      namedDefinitions.set(model, ref);
      addModelProperties(model, properties, new Set());
    }

    return ref;
  }

  function handlePolymorphicType(
    discriminatedType: DiscriminatedObjectType,
    model: Model,
  ): void {
    const discriminator = getDiscriminator(program, model);
    if (!discriminator) return;

    const [discUnion] = getDiscriminatedUnionFromInheritance(model, discriminator);
    if (!discUnion) return;

    for (const [key, variantModel] of discUnion.variants) {
      const variantProperties: Record<string, ObjectTypeProperty> = {};
      addModelProperties(variantModel, variantProperties, new Set());

      // Add discriminator property
      variantProperties[discriminatedType.discriminator] = createProperty(
        factory.addStringLiteralType(key),
        ObjectTypePropertyFlags.Required,
        undefined,
      );

      const variantRef = factory.addObjectType(
        variantModel.name || key,
        variantProperties,
      );
      discriminatedType.elements[key] = variantRef;
    }
  }

  function parseScalarType(scalar: Scalar): TypeReference {
    const name = getScalarBaseNameChain(scalar);

    switch (name) {
      case "string":
      case "url":
      case "armId": {
        const sensitive = isSecret(program, scalar) ? true : undefined;
        const minLen = getMinLength(program, scalar) ?? undefined;
        const maxLen = getMaxLength(program, scalar) ?? undefined;
        const pat = getPattern(program, scalar);
        return factory.addStringType(sensitive, minLen, maxLen, pat ?? undefined);
      }
      case "int32":
      case "int64":
      case "safeint":
      case "integer": {
        let min = getMinValue(program, scalar) ?? undefined;
        let max = getMaxValue(program, scalar) ?? undefined;
        const minExcl = getMinValueExclusive(program, scalar);
        const maxExcl = getMaxValueExclusive(program, scalar);
        if (minExcl !== undefined) min = (Number(minExcl) + 1);
        if (maxExcl !== undefined) max = (Number(maxExcl) - 1);
        return factory.addIntegerType(min, max);
      }
      case "float32":
      case "float64":
      case "numeric":
      case "decimal":
      case "decimal128":
      case "float":
        return factory.addIntegerType();
      case "boolean":
        return factory.addBooleanType();
      case "bytes":
        return factory.addStringType();
      case "plainDate":
      case "plainTime":
      case "utcDateTime":
      case "offsetDateTime":
      case "duration":
        return factory.addStringType();
      default:
        return factory.addAnyType();
    }
  }

  /** Walk the scalar inheritance chain to find the base built-in type name */
  function getScalarBaseNameChain(scalar: Scalar): string {
    let current: Scalar | undefined = scalar;
    while (current) {
      if (current.namespace?.name === "TypeSpec") {
        return current.name;
      }
      current = current.baseScalar;
    }
    return scalar.name;
  }

  function parseEnumType(enumType: Enum): TypeReference {
    const values = [...enumType.members.values()];
    const stringValues = values
      .filter((m) => typeof m.value === "string" || m.value === undefined)
      .map((m) => (typeof m.value === "string" ? m.value : m.name));

    if (stringValues.length === 0) {
      return factory.addAnyType();
    }

    const enumTypes = stringValues.map((v) => factory.addStringLiteralType(v));
    if (enumTypes.length === 1) {
      return enumTypes[0];
    }
    return factory.addUnionType(enumTypes);
  }

  function parseUnionType(union: Union): TypeReference {
    const elements: TypeReference[] = [];
    for (const variant of union.variants.values()) {
      const ref = parseType(variant.type);
      if (ref !== undefined) {
        elements.push(ref);
      }
    }
    if (elements.length === 0) {
      return factory.addAnyType();
    }
    if (elements.length === 1) {
      return elements[0];
    }
    return factory.addUnionType(elements);
  }

  function createProperty(
    type: TypeReference,
    flags: ObjectTypePropertyFlags,
    description?: string,
  ): ObjectTypeProperty {
    return { type, flags, description: description?.trim() || undefined };
  }

  // Main generation logic
  for (const resource of definition.resources) {
    const bodyType = processResource(resource);
    if (!bodyType) continue;

    factory.addResourceType(
      `${resource.fullyQualifiedType}@${definition.apiVersion}`,
      bodyType,
      resource.readableScopes,
      resource.writableScopes,
    );
  }

  // Process resource actions
  for (const action of definition.resourceActions) {
    const response = action.responseModel ? parseType(action.responseModel) : undefined;
    if (!response) continue;

    const request = action.requestModel ? parseType(action.requestModel) : undefined;

    factory.addResourceFunctionType(
      action.actionName,
      action.resourceType,
      action.apiVersion,
      response,
      request,
    );
  }

  return {
    typesJson: writeTypesJson(factory.types),
    typesMd: writeMarkdown(
      factory.types,
      `${definition.namespace} @ ${definition.apiVersion}`,
    ),
  };
}
