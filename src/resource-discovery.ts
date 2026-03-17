// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import {
  type Program,
  type Model,
  type ModelProperty,
  type Namespace,
  type Type,
  getKeyName,
  getPattern,
  getMinLength,
  getMaxLength,
} from "@typespec/compiler";
import {
  type ResolvedResource,
  resolveArmResources,
  getResourceBaseType,
  ResourceBaseType,
  getSingletonResourceKey,
} from "@azure-tools/typespec-azure-resource-manager";
import {
  getVersion,
  resolveVersions,
} from "@typespec/versioning";
import { ScopeType } from "bicep-types";
import type {
  ProviderDefinition,
  ResourceDefinition,
  ResourceNameInfo,
  ResourceActionDefinition,
} from "./types.js";

/**
 * Discover all ARM resource definitions from a TypeSpec program.
 * Returns provider definitions grouped by namespace + apiVersion.
 */
export function discoverResources(program: Program): ProviderDefinition[] {
  const provider = resolveArmResources(program);
  if (!provider.resources || provider.resources.length === 0) {
    return [];
  }

  // Group resolved resources by namespace + apiVersion
  const byNamespaceVersion = new Map<string, ProviderDefinition>();

  for (const resolved of provider.resources) {
    const namespace = resolved.providerNamespace;
    const apiVersions = getApiVersionsForResource(program, resolved);

    for (const apiVersion of apiVersions) {
      const key = `${namespace.toLowerCase()}/${apiVersion}`;
      let providerDef = byNamespaceVersion.get(key);
      if (!providerDef) {
        providerDef = {
          namespace,
          apiVersion,
          resources: [],
          resourceActions: [],
        };
        byNamespaceVersion.set(key, providerDef);
      }

      const resourceDef = resolvedResourceToDefinition(program, resolved, apiVersion);
      if (resourceDef) {
        providerDef.resources.push(resourceDef);
      }

      // Extract actions
      for (const action of resolved.operations.actions) {
        const actionDef = resolvedActionToDefinition(program, resolved, action, apiVersion);
        if (actionDef) {
          providerDef.resourceActions.push(actionDef);
        }
      }
    }
  }

  return [...byNamespaceVersion.values()];
}

function getApiVersionsForResource(program: Program, resource: ResolvedResource): string[] {
  const model = resource.type;
  // Walk up to find the versioned namespace
  let ns: Namespace | undefined = model.namespace;
  while (ns) {
    const versionMap = getVersion(program, ns);
    if (versionMap) {
      return [...versionMap.getVersions()].map((v) => v.value);
    }
    ns = ns.namespace;
  }

  // Fallback: check the service-level versions
  if (!model.namespace) return [];
  const resolutions = resolveVersions(program, model.namespace);
  if (resolutions.length > 0) {
    return resolutions
      .filter((r) => r.rootVersion)
      .map((r) => r.rootVersion!.value);
  }

  return [];
}

function resolvedResourceToDefinition(
  program: Program,
  resolved: ResolvedResource,
  apiVersion: string,
): ResourceDefinition | undefined {
  const model = resolved.type;
  const fullyQualifiedType = getFullyQualifiedResourceType(resolved);
  const nameInfo = getResourceNameInfo(program, model);
  const scopes = getResourceScopes(program, model);

  const hasWrite = resolved.operations.lifecycle.createOrUpdate !== undefined &&
    resolved.operations.lifecycle.createOrUpdate.length > 0;
  const hasRead = resolved.operations.lifecycle.read !== undefined &&
    resolved.operations.lifecycle.read.length > 0;

  return {
    fullyQualifiedType,
    bodyModel: model,
    nameInfo,
    readableScopes: hasRead ? scopes : ScopeType.None,
    writableScopes: hasWrite ? scopes : ScopeType.None,
    constantName: getSingletonResourceKey(program, model) ?? undefined,
    readOnly: !hasWrite && hasRead,
    parent: resolved.parent
      ? resolvedResourceToDefinition(program, resolved.parent, apiVersion)
      : undefined,
  };
}

function getFullyQualifiedResourceType(resolved: ResolvedResource): string {
  const { provider, types } = resolved.resourceType;
  return [provider, ...types].join("/");
}

function getResourceNameInfo(
  program: Program,
  model: Model,
): ResourceNameInfo {
  // Check for singleton
  const singletonKey = getSingletonResourceKey(program, model);
  if (singletonKey) {
    return { kind: "literal", value: singletonKey };
  }

  // Look for the key property on the model
  const keyProp = findKeyProperty(program, model);
  if (!keyProp) {
    return { kind: "string" };
  }

  return getNameInfoFromType(program, keyProp.type, keyProp);
}

function findKeyProperty(program: Program, model: Model): ModelProperty | undefined {
  for (const [, prop] of model.properties) {
    if (getKeyName(program, prop) !== undefined) {
      return prop;
    }
  }
  // Check parent models
  if (model.baseModel) {
    return findKeyProperty(program, model.baseModel);
  }
  return undefined;
}

function getNameInfoFromType(
  program: Program,
  type: Type,
  property?: ModelProperty,
): ResourceNameInfo {
  switch (type.kind) {
    case "Scalar": {
      const pattern = property ? getPattern(program, property) : undefined;
      const minLength = property ? getMinLength(program, property) : undefined;
      const maxLength = property ? getMaxLength(program, property) : undefined;
      if (pattern || minLength !== undefined || maxLength !== undefined) {
        return {
          kind: "pattern",
          pattern: pattern ?? "",
          minLength: minLength !== undefined ? Number(minLength) : undefined,
          maxLength: maxLength !== undefined ? Number(maxLength) : undefined,
        };
      }
      return { kind: "string" };
    }
    case "String":
      return { kind: "literal", value: type.value };
    case "Enum": {
      const values = [...type.members.values()].map((m) =>
        typeof m.value === "string" ? m.value : m.name,
      );
      return { kind: "enum", values, closed: true };
    }
    case "Union": {
      const literals: string[] = [];
      let hasNonLiteral = false;
      for (const variant of type.variants.values()) {
        if (variant.type.kind === "String") {
          literals.push(variant.type.value);
        } else {
          hasNonLiteral = true;
        }
      }
      if (literals.length > 0) {
        return { kind: "enum", values: literals, closed: !hasNonLiteral };
      }
      return { kind: "string" };
    }
    default:
      return { kind: "type", type };
  }
}

function getResourceScopes(program: Program, model: Model): ScopeType {
  const baseType = getResourceBaseType(program, model);
  switch (baseType) {
    case ResourceBaseType.Tenant:
      return ScopeType.Tenant;
    case ResourceBaseType.Subscription:
    case ResourceBaseType.BuiltInSubscription:
      return ScopeType.Subscription;
    case ResourceBaseType.ResourceGroup:
    case ResourceBaseType.BuiltInResourceGroup:
      return ScopeType.ResourceGroup;
    case ResourceBaseType.Extension:
      return ScopeType.Extension;
    default:
      return ScopeType.ResourceGroup;
  }
}

function resolvedActionToDefinition(
  program: Program,
  resource: ResolvedResource,
  action: import("@azure-tools/typespec-azure-resource-manager").ArmResourceOperation,
  apiVersion: string,
): ResourceActionDefinition | undefined {
  const op = action.operation;
  const responseModel = getResponseModel(program, op);
  if (!responseModel) {
    return undefined;
  }

  const requestModel = getRequestModel(program, op);
  const fullyQualifiedType = getFullyQualifiedResourceType(resource);

  return {
    actionName: action.name,
    resourceType: fullyQualifiedType,
    apiVersion,
    requestModel,
    responseModel,
  };
}

function getResponseModel(
  _program: Program,
  op: import("@typespec/compiler").Operation,
): Model | undefined {
  const returnType = op.returnType;

  // Direct Model
  if (returnType.kind === "Model") {
    return unwrapEnvelopeModel(returnType);
  }

  // Union (e.g., T | ErrorResponse) — find the success model
  if (returnType.kind === "Union") {
    for (const variant of returnType.variants.values()) {
      if (variant.type.kind === "Model") {
        const unwrapped = unwrapEnvelopeModel(variant.type);
        if (unwrapped) return unwrapped;
      }
    }
  }

  return undefined;
}

function unwrapEnvelopeModel(model: Model): Model | undefined {
  // Unwrap envelope types - look for the body property
  const bodyProp = model.properties.get("body");
  if (bodyProp && bodyProp.type.kind === "Model") {
    return bodyProp.type;
  }
  // If the model itself looks like a response envelope with statusCode, try body
  if (model.properties.has("statusCode")) {
    const body = model.properties.get("body");
    if (body && body.type.kind === "Model") {
      return body.type;
    }
  }
  return model;
}

function getRequestModel(
  _program: Program,
  op: import("@typespec/compiler").Operation,
): Model | undefined {
  // Look for body parameter in the operation parameters
  const params = op.parameters;
  if (params.kind === "Model") {
    const bodyProp = params.properties.get("body");
    if (bodyProp && bodyProp.type.kind === "Model") {
      return bodyProp.type;
    }
  }
  return undefined;
}
