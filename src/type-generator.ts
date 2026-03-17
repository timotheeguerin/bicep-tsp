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
  ScopeType,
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

  // String literal dedup is disabled to match autorest's behavior of creating
  // separate StringLiteralType entries per usage (autorest doesn't deduplicate
  // because each swagger $ref/enum creates new type entries).
  function addStringLiteral(value: string): TypeReference {
    return factory.addStringLiteralType(value);
  }

  function getResourceNameType(nameInfo: ResourceNameInfo): TypeReference {
    switch (nameInfo.kind) {
      case "string":
        return factory.addStringType();
      case "literal":
        return addStringLiteral(nameInfo.value);
      case "enum": {
        const enumTypes = nameInfo.values.map((v) =>
          addStringLiteral(v),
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
    // FQT StringLiteral created first, matching autorest line 272
    const typeRef = addStringLiteral(resource.fullyQualifiedType);

    // Property creation order matches autorest's getStandardizedResourceProperties:
    // 1. id: factory.addStringType() → creates StringType entry
    // 2. name: uses pre-created nameType
    // 3. type: uses pre-created FQT literal
    // 4. apiVersion: factory.addStringLiteralType() → creates StringLiteral entry
    // The apiVersion literal is created AFTER id's StringType (inside the return).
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
        addStringLiteral(definition.apiVersion),
        ObjectTypePropertyFlags.ReadOnly | ObjectTypePropertyFlags.DeployTimeConstant,
        "The resource api version",
      ),
    };
  }

  // ARM envelope properties that should appear after custom "properties" but
  // before "systemData", matching the ordering the autorest.bicep plugin produces.
  // systemData always comes last among envelope properties.
  const ARM_ENVELOPE_BEFORE_SYSTEM = ["properties", "tags", "location"];
  const ARM_SYSTEM_DATA = "systemData";

  function processResource(resource: ResourceDefinition): TypeReference | undefined {
    const properties = getStandardResourceProperties(resource);
    const model = resource.bodyModel;
    const discriminator = getDiscriminator(program, model);

    // Create the body ObjectType FIRST with just standard properties, then
    // populate extra properties after. This matches autorest's "register shell
    // first, fill later" pattern — the factory stores a reference to the
    // properties dict, so mutations are reflected. This ensures the body
    // ObjectType gets a lower index than its sub-types (SystemData, enums, etc.).
    let bodyType: TypeReference;
    if (discriminator) {
      bodyType = factory.addDiscriminatedObjectType(
        resource.fullyQualifiedType,
        discriminator.propertyName,
        properties,
        {},
      );
    } else {
      bodyType = factory.addObjectType(
        resource.fullyQualifiedType,
        properties,
      );
    }

    // Collect property metadata WITHOUT creating sub-types yet.
    // This lets us reorder properties before creating types, matching autorest's
    // swagger property order (properties → tags → location → custom → systemData).
    const propInfos: { name: string; prop: ModelProperty }[] = [];
    collectModelPropertyInfos(model, propInfos, new Set());

    // Determine property creation order: known envelope first, custom middle, systemData last
    const ordered: { name: string; prop: ModelProperty }[] = [];
    for (const key of ARM_ENVELOPE_BEFORE_SYSTEM) {
      const info = propInfos.find((p) => p.name === key);
      if (info && !properties[key]) ordered.push(info);
    }
    for (const info of propInfos) {
      if (
        !properties[info.name] &&
        info.name !== ARM_SYSTEM_DATA &&
        !ARM_ENVELOPE_BEFORE_SYSTEM.includes(info.name) 
      ) {
        ordered.push(info);
      }
    }
    {
      const sysInfo = propInfos.find((p) => p.name === ARM_SYSTEM_DATA);
      if (sysInfo && !properties[ARM_SYSTEM_DATA]) ordered.push(sysInfo);
    }

    // Now create types in the reordered property order
    for (const { name, prop } of ordered) {
      const typeRef = parsePropertyType(prop);
      if (typeRef === undefined) continue;

      let flags = getPropertyFlags(prop);
      if (resource.readOnly) {
        flags = flags | ObjectTypePropertyFlags.ReadOnly;
      }
      const description = getDoc(program, prop);
      properties[name] = createProperty(typeRef, flags, description);
    }

    if (discriminator) {
      handlePolymorphicType(
        factory.lookupType(bodyType) as DiscriminatedObjectType,
        model,
      );
    }

    return bodyType;
  }

  /**
   * Collect property metadata from a model hierarchy without creating types.
   * Properties are collected in base-first order (matching TypeSpec model traversal).
   */
  function collectModelPropertyInfos(
    model: Model,
    infos: { name: string; prop: ModelProperty }[],
    visited: Set<Model>,
  ): void {
    if (visited.has(model)) return;
    visited.add(model);

    if (model.baseModel) {
      collectModelPropertyInfos(model.baseModel, infos, visited);
    }

    for (const [name, prop] of model.properties) {
      // Skip if already collected (from base)
      if (infos.some((i) => i.name === name)) continue;
      // Skip discriminator
      const disc = getDiscriminator(program, model);
      if (disc && name === disc.propertyName) continue;

      infos.push({ name, prop });
    }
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

      const typeRef = parsePropertyType(prop);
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

  /** Check if a property has @secret decorator and propagate to its type.
   *  Also propagate property-level constraints (minValue, maxValue, minLength, etc.)
   */
  function parsePropertyType(prop: ModelProperty): TypeReference | undefined {
    // If the property itself is @secret, wrap the type with sensitive flag
    if (isSecret(program, prop) && prop.type.kind === "Scalar") {
      const name = getScalarBaseNameChain(prop.type);
      if (name === "string" || name === "url" || name === "armId") {
        return factory.addStringType(
          true,
          getMinLength(program, prop) ?? getMinLength(program, prop.type) ?? undefined,
          getMaxLength(program, prop) ?? getMaxLength(program, prop.type) ?? undefined,
          getPattern(program, prop) ?? getPattern(program, prop.type) ?? undefined,
        );
      }
    }

    // Check for property-level integer constraints
    if (prop.type.kind === "Scalar") {
      const name = getScalarBaseNameChain(prop.type);
      if (name === "int32" || name === "int64" || name === "safeint" || name === "integer") {
        const propMin = getMinValue(program, prop);
        const propMax = getMaxValue(program, prop);
        const scalarMin = getMinValue(program, prop.type);
        const scalarMax = getMaxValue(program, prop.type);
        const min = propMin ?? scalarMin;
        const max = propMax ?? scalarMax;
        if (min !== undefined || max !== undefined) {
          return factory.addIntegerType(
            min !== undefined ? Number(min) : undefined,
            max !== undefined ? Number(max) : undefined,
          );
        }
      }

      // Check for property-level string constraints
      if (name === "string" || name === "url" || name === "armId") {
        const propMinLen = getMinLength(program, prop);
        const propMaxLen = getMaxLength(program, prop);
        const propPattern = getPattern(program, prop);
        if (propMinLen !== undefined || propMaxLen !== undefined || propPattern) {
          const scalarSensitive = isSecret(program, prop.type) ? true : undefined;
          return factory.addStringType(
            scalarSensitive,
            propMinLen ?? getMinLength(program, prop.type) ?? undefined,
            propMaxLen ?? getMaxLength(program, prop.type) ?? undefined,
            propPattern ?? getPattern(program, prop.type) ?? undefined,
          );
        }
      }
    }
    return parseType(prop.type);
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
        return addStringLiteral(type.value);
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
      // Use the model's declared name if available.
      // ARM common-types defines tags as Record<string> which in swagger becomes
      // "TrackedResourceTags". We use that name when the Record is for string values
      // (matching the ARM convention).
      let name: string;
      if (model.name && model.name !== "Record") {
        name = model.name;
      } else {
        // Check if value type is plain string → likely ARM tags
        const isStringRecord =
          valueType?.kind === "Scalar" && getScalarBaseNameChain(valueType) === "string";
        name = isStringRecord ? "TrackedResourceTags" : "Record";
      }
      return factory.addObjectType(name, {}, valueRef ?? factory.addAnyType());
    }

    // Check for cached named definition
    const cached = namedDefinitions.get(model);
    if (cached !== undefined) {
      return cached;
    }

    const name = model.name || "anonymous";

    // If the model has no properties and no base model with properties, use AnyType
    if (!model.baseModel && model.properties.size === 0 && !model.indexer) {
      return factory.addAnyType();
    }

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
        addStringLiteral(key),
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
        if (minExcl !== undefined) min = Math.max(min ?? -Infinity, Number(minExcl) + 1);
        if (maxExcl !== undefined) max = Math.min(max ?? Infinity, Number(maxExcl) - 1);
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

    const enumTypes = stringValues.map((v) => addStringLiteral(v));
    if (enumTypes.length === 1) {
      return enumTypes[0];
    }
    return factory.addUnionType(enumTypes);
  }

  function parseUnionType(union: Union): TypeReference {
    // Flatten nested unions and collect all concrete elements.
    // In swagger/autorest, open unions (with `string` variant) put string values
    // first and the open `string` type last. We replicate that ordering here.
    const concreteElements: TypeReference[] = [];
    let hasStringType = false;

    function collect(u: Union): void {
      for (const variant of u.variants.values()) {
        if (variant.type.kind === "Union") {
          collect(variant.type);
        } else if (variant.type.kind === "Scalar") {
          const baseName = getScalarBaseNameChain(variant.type);
          if (baseName === "string") {
            hasStringType = true;
          } else {
            const ref = parseType(variant.type);
            if (ref !== undefined) concreteElements.push(ref);
          }
        } else {
          const ref = parseType(variant.type);
          if (ref !== undefined) concreteElements.push(ref);
        }
      }
    }

    collect(union);

    // String type goes at end (autorest puts open-enum string last)
    if (hasStringType) {
      concreteElements.push(factory.addStringType());
    }

    if (concreteElements.length === 0) {
      return factory.addAnyType();
    }
    if (concreteElements.length === 1) {
      return concreteElements[0];
    }
    return factory.addUnionType(concreteElements);
  }

  function createProperty(
    type: TypeReference,
    flags: ObjectTypePropertyFlags,
    description?: string,
  ): ObjectTypeProperty {
    return { type, flags, description: description?.trim() || undefined };
  }

  /**
   * Compute a sort key that matches autorest's swagger path ordering.
   * Autorest processes resources in alphabetical swagger path order, with
   * writable (PUT) resources before read-only (GET-only) resources.
   * Swagger paths follow: /[scope-prefix]/providers/{ns}/{type}/{name}...
   */
  function getSwaggerPathSortKey(resource: ResourceDefinition): string {
    const isReadOnly = resource.writableScopes === ScopeType.None;
    const prefix = isReadOnly ? "1" : "0";

    const scopes = resource.readableScopes | resource.writableScopes;
    let scopePrefix: string;
    if (scopes & ScopeType.Tenant) {
      scopePrefix = "/providers/";
    } else if (scopes & ScopeType.Subscription) {
      scopePrefix = "/subscriptions/{subscriptionid}/providers/";
    } else {
      scopePrefix =
        "/subscriptions/{subscriptionid}/resourcegroups/{resourcegroupname}/providers/";
    }

    const segments = resource.fullyQualifiedType.toLowerCase().split("/");
    const ns = segments[0];
    const types = segments.slice(1);
    let path = scopePrefix + ns;
    for (const t of types) {
      path += "/" + t + "/{name}";
    }

    return prefix + path;
  }

  // Sort resources to match autorest processing order: autorest iterates
  // swagger paths alphabetically, with PUT-capable paths before GET-only paths
  // (because it builds a Set from [...putPaths, ...getPaths]).
  const sortedResources = [...definition.resources]
    .filter((r) => r.readableScopes !== ScopeType.None || r.writableScopes !== ScopeType.None)
    .sort((a, b) => {
      const keyA = getSwaggerPathSortKey(a);
      const keyB = getSwaggerPathSortKey(b);
      return keyA.localeCompare(keyB);
    });

  // Main generation logic
  for (const resource of sortedResources) {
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
