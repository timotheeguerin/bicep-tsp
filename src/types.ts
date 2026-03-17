// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import { type Model, type Type } from "@typespec/compiler";
import { ScopeType } from "bicep-types";

/** Describes a single resource provider + api version grouping */
export interface ProviderDefinition {
  namespace: string;
  apiVersion: string;
  resources: ResourceDefinition[];
  resourceActions: ResourceActionDefinition[];
}

/** Describes a single ARM resource type */
export interface ResourceDefinition {
  /** Fully qualified type name, e.g. "Microsoft.Storage/storageAccounts" */
  fullyQualifiedType: string;
  /** The TypeSpec Model for the resource body */
  bodyModel: Model;
  /** Resource name: either a fixed string or a parameterized type */
  nameInfo: ResourceNameInfo;
  /** The scope(s) where this resource can be deployed */
  readableScopes: ScopeType;
  writableScopes: ScopeType;
  /** Parent resource definition if this is a child resource */
  parent?: ResourceDefinition;
  /** Constant name if this resource has a fixed name */
  constantName?: string;
  /** Whether the resource is read-only (GET only, no PUT) */
  readOnly: boolean;
}

/** Describes the name property of a resource */
export type ResourceNameInfo =
  | { kind: "string" }
  | { kind: "literal"; value: string }
  | { kind: "enum"; values: string[]; closed: boolean }
  | { kind: "pattern"; pattern: string; minLength?: number; maxLength?: number }
  | { kind: "type"; type: Type };

/** Describes a resource action (like listKeys) */
export interface ResourceActionDefinition {
  /** The action name (e.g. "listKeys") */
  actionName: string;
  /** Fully qualified resource type this action belongs to */
  resourceType: string;
  /** API version */
  apiVersion: string;
  /** Request body model, if any */
  requestModel?: Model;
  /** Response body model */
  responseModel: Model;
}
