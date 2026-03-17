# Comprehensive TypeSpec Emitter and Azure ARM Resources Guide

## 1. TypeSpec Compiler: EmitContext and Core APIs

### 1.1 EmitContext Interface

The `EmitContext` is the main interface passed to emitters. It provides access to the TypeSpec program and configuration:

```typescript
export interface EmitContext<TOptions extends object = Record<string, never>> {
  /**
   * TypeSpec Program - contains all type information
   */
  program: Program;

  /**
   * Configured output directory for the emitter
   * All output should be emitted under this directory
   */
  emitterOutputDir: string;

  /**
   * Custom options defined in createTypeSpecLibrary
   */
  options: TOptions;

  /**
   * Performance measurement utilities
   * Use to report performance of specific areas
   * Displayed when compiler is run with --stats flag
   */
  readonly perf: PerfReporter;
}
```

### 1.2 Program Interface

The `Program` is the root of the TypeSpec type system. Key methods:

```typescript
interface Program {
  // Global namespace containing all top-level types
  getGlobalNamespaceType(): Namespace;
  
  // State management for tracking custom data during compilation
  stateMap(key: symbol): Map<any, any>;
  
  // Get all diagnostics collected during compilation
  diagnostics: Diagnostic[];
}
```

### 1.3 Core Type System

**Main Type Kinds:**
- **Model**: Object/class type with properties
- **Namespace**: Organizational unit containing types
- **Scalar**: Primitive type (string, int, boolean, etc.)
- **Enum**: Enumeration with named values
- **Union**: Union of multiple types
- **Operation**: Service operation/method
- **Interface**: Group of operations
- **ModelProperty**: Property of a model

### 1.4 Type Graph Navigation

TypeSpec provides semantic walker APIs for traversing the type graph:

```typescript
// Navigate all types in program
navigateProgram(program, listeners, options);

// Navigate a specific type and its dependencies
navigateType(type, listeners, options);

// Navigate types scoped to a namespace
navigateTypesInNamespace(namespace, listeners, options);

// Navigate the entire type graph
interface SemanticNodeListener {
  root?: (program: Program) => void;
  namespace?: (namespace: Namespace) => ListenerFlow | void;
  model?: (model: Model) => ListenerFlow | void;
  modelProperty?: (property: ModelProperty) => ListenerFlow | void;
  enum?: (enumType: Enum) => ListenerFlow | void;
  operation?: (operation: Operation) => ListenerFlow | void;
  scalar?: (scalar: Scalar) => ListenerFlow | void;
  union?: (union: Union) => ListenerFlow | void;
  interface?: (iface: Interface) => ListenerFlow | void;
  // ... other type callbacks
}
```

### 1.5 Accessing Decorators

Decorators are attached to types and can be accessed via `decorators` array:

```typescript
// Model with decorators
interface Model extends BaseType, DecoratedType {
  decorators: DecoratorApplication[];
}

interface DecoratorApplication {
  definition?: Decorator;
  decorator: DecoratorFunction;
  args: DecoratorArgument[];  // Decorator arguments
}

// Get decorator value
interface DecoratorArgument {
  value: Type | Value;
  jsValue: Type | Value | Record<string, unknown> | unknown[];
}

// Helper functions for common decorators
getDoc(program, type);           // @doc decorator
getTags(program, type);          // @tag decorators
getFormat(program, type);        // @format decorator
```

### 1.6 Working with Model Properties

```typescript
interface Model {
  properties: RekeyableMap<string, ModelProperty>;
  baseModel?: Model;  // Extended model
  derivedModels: Model[];  // Models extending this
}

interface ModelProperty {
  name: string;
  type: Type;
  optional?: boolean;
  readonly?: boolean;
  decorators: DecoratorApplication[];
}

// Iterate properties including inherited
walkPropertiesInherited(model, (prop) => {
  // Includes properties from baseModel chain
});
```

### 1.7 Scalar and Enum Types

```typescript
interface Scalar extends BaseType, DecoratedType {
  name: string;
  baseScalar?: Scalar;  // Extended scalar
  constructors: Map<string, ScalarConstructor>;
}

interface Enum {
  name: string;
  members: RekeyableMap<string, EnumMember>;
  decorators: DecoratorApplication[];
}

interface EnumMember {
  name: string;
  value?: string | number;
}
```

---

## 2. @azure-tools/typespec-autorest Emitter

### 2.1 Purpose

Converts TypeSpec specifications into OpenAPI/Swagger documents for Azure services.

### 2.2 Key Outputs

- **openapi.yaml**: Main OpenAPI specification
- **examples/**: Example request/response files
- **x-internal-metadata**: Internal type mapping for code generation

### 2.3 What It Produces

The autorest emitter generates:
- **Paths**: REST API endpoints with operations
- **Schemas**: Type definitions for request/response bodies
- **Parameters**: Query, header, path parameters
- **Responses**: HTTP responses with schemas
- **Security**: Authentication schemes

### 2.4 Input Requirements

- TypeSpec specifications with HTTP routing decorators
- @service decorator defining the service name
- @http decorators on operations
- @route decorators for URL paths
- Request/response models

### 2.5 Extension Points

The autorest output includes custom extensions:
- `x-ms-examples`: Example payloads
- `x-ms-enum`: Enum metadata
- `x-ms-mutability`: Read/Write/Create metadata
- `x-ms-discriminator`: Discriminator information

---

## 3. @azure-tools/typespec-azure-resource-manager

### 3.1 Overview

Provides decorators and utilities for Azure Resource Manager (ARM) resource definitions in TypeSpec.

### 3.2 Key Decorators

#### Resource Scope Decorators

```typescript
@armProviderNamespace              // Sets provider namespace (e.g., Microsoft.Contoso)
@armLibraryNamespace              // Designates namespace as ARM library
@useLibraryNamespace              // Declares library namespaces used

@resourceGroupResource            // Resource scoped to resource group (default)
@subscriptionResource             // Resource scoped to subscription
@tenantResource                   // Tenant/Root level resource
@locationResource                 // Location-based resource
@extensionResource                // Extends other resources
@singleton                        // Singleton resource (single instance)
```

#### Resource Operation Decorators

```typescript
@armResourceRead                  // GET operation for reading resource
@armResourceCreateOrUpdate        // PUT operation for create/update
@armResourceUpdate                // PATCH operation for partial update
@armResourceDelete                // DELETE operation
@armResourceList                  // GET operation listing resources
@armResourceAction                // Custom action operation
@armResourceCheckExistence        // HEAD operation
@armResourceOperations            // Marks interface as containing resource operations
@armResourceCollectionAction      // Collection-level action
```

#### Utility Decorators

```typescript
@armCommonTypesVersion            // Specifies common-types version (v3, v4, v5, etc.)
@armVirtualResource               // Resource not based on common types
@identifiers                      // Marks identifying properties in arrays
@resourceBaseType                 // Sets base type: Tenant, Subscription, ResourceGroup, Location, Extension
```

### 3.3 Common Type Patterns

**Tracked Resource** (inherits from common types):
```typescript
@armResourceOperations
interface Operations {
  @get
  @armResourceRead(TrackedResource)
  get(...): TrackedResource | ErrorResponse;
  
  @put
  @armResourceCreateOrUpdate(TrackedResource)
  createOrUpdate(...): TrackedResource | ErrorResponse;
}
```

**Proxy Resource** (smaller resource type):
```typescript
@armResourceOperations
interface ProxyOperations {
  @armResourceRead(ProxyResource)
  get(...): ProxyResource | ErrorResponse;
}
```

**Extension Resource** (extends other resources):
```typescript
@extensionResource
model CustomPolicy {
  @key("policyName")
  name: string;
  ...
}
```

### 3.4 How ARM Decorators Work

1. **Decorator Processing**: Decorators modify the generated REST API paths
2. **Operation Mapping**: `@armResourceRead`, etc. generate standard REST methods
3. **Path Generation**: ARM provider + resource name + API version construct paths
4. **Scope Validation**: Scope decorators validate resource can exist at specified levels
5. **Common Types**: References common ARM types from specified version

---

## 4. bicep-types: Type Definition Format and API

### 4.1 Overview

bicep-types is a library for generating and consuming Bicep type definitions. It provides:
- Type serialization format (JSON)
- Type indexing for quick lookups
- APIs for reading/writing type definitions

### 4.2 Core Type Kinds (TypeBaseKind)

```typescript
export enum TypeBaseKind {
  BuiltInType = 'BuiltInType',         // Any, Null, Bool, Int, String, Object, Array
  ObjectType = 'ObjectType',           // Named object with properties
  ArrayType = 'ArrayType',             // Array of another type
  ResourceType = 'ResourceType',       // Azure resource with body, functions
  UnionType = 'UnionType',             // Union of multiple types
  StringLiteralType = 'StringLiteralType',  // Literal string value
  DiscriminatedObjectType = 'DiscriminatedObjectType',  // Discriminated union
  ResourceFunctionType = 'ResourceFunctionType',  // List, read, create functions
  FunctionType = 'FunctionType',       // Custom function
  NamespaceFunctionType = 'NamespaceFunctionType',  // Namespace-level function
  AnyType, NullType, BooleanType, IntegerType, StringType  // Built-in scalars
}
```

### 4.3 Built-in Type Kinds

```typescript
export enum BuiltInTypeKind {
  Any = 1,
  Null = 2,
  Bool = 3,
  Int = 4,
  String = 5,
  Object = 6,
  Array = 7,
  ResourceRef = 8
}
```

### 4.4 Scope Types

Resources can exist at different Azure management scopes:

```typescript
export enum ScopeType {
  None = 0,
  Tenant = 1 << 0,           // /.../Microsoft.Provider/resources
  ManagementGroup = 1 << 1,  // /providers/Microsoft.Management/...
  Subscription = 1 << 2,     // /subscriptions/{id}/providers/...
  ResourceGroup = 1 << 3,    // /subscriptions/{id}/resourceGroups/{rg}/providers/...
  Extension = 1 << 4         // {resourceUri}/providers/...
}
```

### 4.5 Object Type Property Flags

```typescript
export enum ObjectTypePropertyFlags {
  None = 0,
  Required = 1 << 0,         // Property is required
  ReadOnly = 1 << 1,         // Cannot be set during create/update
  WriteOnly = 1 << 2,        // Cannot be read
  DeployTimeConstant = 1 << 3,  // Set at deployment time
  Identifier = 1 << 4        // Part of resource identifier
}
```

### 4.6 Core Type Definitions

```typescript
// Type reference using index
export class TypeReference {
  constructor(public readonly index: number) {}
}

// Cross-file type reference
export class CrossFileTypeReference {
  constructor(
    public readonly relativePath: string,
    public readonly index: number
  ) {}
}

// Resource type with body and functions
export type ResourceType = {
  type: TypeBaseKind.ResourceType;
  name: string;              // Full resource name (e.g., "Microsoft.Storage/storageAccounts")
  body: TypeReference;       // Reference to resource properties object
  functions?: Record<string, ResourceTypeFunction>;  // Available functions
  readableScopes: ScopeType; // Where resource can be read
  writableScopes: ScopeType; // Where resource can be created/updated
}

// Object type (models)
export type ObjectType = {
  type: TypeBaseKind.ObjectType;
  name: string;
  properties: Record<string, ObjectTypeProperty>;
  additionalProperties?: TypeReference;
  sensitive?: boolean;       // Marks sensitive data (passwords, keys, etc.)
}

export interface ObjectTypeProperty {
  type: TypeReference;
  description?: string;
  flags?: ObjectTypePropertyFlags;
}

// Resource function type (list, read, etc.)
export type ResourceFunctionType = {
  type: TypeBaseKind.ResourceFunctionType;
  name: string;              // Function name
  resourceType: string;      // Applies to resource type
  apiVersion: string;        // API version (e.g., "2021-07-01")
  output: TypeReference;     // Return type
  input?: TypeReference;     // Parameter type
}

// Array type
export type ArrayType = {
  type: TypeBaseKind.ArrayType;
  itemType: TypeReference;
}

// Union type
export type UnionType = {
  type: TypeBaseKind.UnionType;
  elements: TypeReference[];
}

// String literal type
export type StringLiteralType = {
  type: TypeBaseKind.StringLiteralType;
  value: string;
}
```

### 4.7 Type File Structure

```typescript
export interface TypeFile {
  relativePath: string;      // Path within type directory (e.g., "Azure.Storage/stable/2021-04-01.json")
  types: TypeBase[];         // Array of types in this file
}

export type TypeBase = 
  | BuiltInType
  | ObjectType
  | ArrayType
  | ResourceType
  | UnionType
  | StringLiteralType
  | DiscriminatedObjectType
  | ResourceFunctionType
  | FunctionType
  | NamespaceFunctionType;
```

### 4.8 Type Index

The indexer builds efficient lookup structures:

```typescript
export interface TypeIndex {
  resources: Record<string, CrossFileTypeReference>;        // resourceName -> file+index
  resourceFunctions: Record<string, Record<string, CrossFileTypeReference[]>>;
                                    // resourceName -> apiVersion -> [function references]
  namespaceFunctions: CrossFileTypeReference[];  // Global functions
  settings?: TypeSettings;
  fallbackResourceType?: CrossFileTypeReference;
}

export function buildIndex(
  typeFiles: TypeFile[],
  logFunc: (val: string) => void,
  settings?: TypeSettings,
  fallbackResourceType?: CrossFileTypeReference
): TypeIndex
```

### 4.9 Namespace Functions

Namespace-level functions (not tied to specific resources):

```typescript
export type NamespaceFunctionType = {
  type: TypeBaseKind.NamespaceFunctionType;
  name: string;
  functions?: Record<string, FunctionParameter[]>;
  returnType?: TypeReference;
  parameters?: FunctionParameter[];
}

export type FunctionParameter = {
  name: string;
  type: TypeReference;
  description?: string;
  flags?: NamespaceFunctionParameterFlags;
}

export enum NamespaceFunctionParameterFlags {
  None = 0,
  Required = 1 << 0,
  CompileTimeConstant = 1 << 1,
  DeployTimeConstant = 1 << 2,
}
```

### 4.10 Type Settings

```typescript
export interface TypeSettings {
  providerName?: string;           // Provider namespace (Microsoft.Compute)
  providerDisplayName?: string;    // Display name
  sourceUrl?: string;              // URL to provider definition
  isPreview?: boolean;
}
```

### 4.11 Writing Types

bicep-types provides writers for different formats:

```typescript
// JSON writer
export * from "./writers/json";    // Outputs JSON type definitions

// Markdown writer  
export * from "./writers/markdown"; // Generates markdown documentation
```

---

## 5. Integration Pattern: TypeSpec → Bicep Types

### 5.1 Transformation Flow

```
TypeSpec Source (.tsp)
    ↓
TypeSpec Compiler (parses, validates)
    ↓
EmitContext + Program (type system)
    ↓
Custom Emitter
    ↓
bicep-types JSON format
    ↓
Bicep Compiler (consumes for validation)
```

### 5.2 Key Mapping

| TypeSpec | bicep-types |
|----------|------------|
| Model | ObjectType |
| Scalar (built-in) | BuiltInType |
| Enum | ObjectType (with string literals) |
| Union | UnionType / DiscriminatedObjectType |
| Operation | ResourceFunctionType |
| @resource decorator | ResourceType |
| @doc decorator | description |
| Optional property | ObjectTypePropertyFlags (not Required) |
| @readOnly decorator | ObjectTypePropertyFlags.ReadOnly |

### 5.3 Example: Resource Definition

**TypeSpec:**
```typespec
@armProviderNamespace("Microsoft.Storage")
@armResourceOperations
interface StorageAccountOperations {
  @armResourceRead(StorageAccount)
  get(...): StorageAccount | ErrorResponse;
}

model StorageAccount {
  @key("accountName")
  name: string;
  
  kind: "BlobStorage" | "StorageV2" | "FileStorage";
  
  @readOnly
  @visibility("read")
  id: string;
}
```

**Produces bicep-types:**
```json
{
  "type": "ResourceType",
  "name": "Microsoft.Storage/storageAccounts",
  "body": {"index": 1},
  "readableScopes": 3,
  "writableScopes": 3,
  "functions": {
    "read": {
      "name": "read",
      "resourceType": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2021-04-01",
      "output": {"index": 1}
    }
  }
}
```

---

## 6. Decorator Context and Introspection

### 6.1 DecoratorContext

All decorators receive this context:

```typescript
interface DecoratorContext {
  program: Program;
  type: Type;              // The type being decorated
  decoratorTarget: Node;   // AST node
  // Additional properties for validation
}
```

### 6.2 Accessing Decorator Information

```typescript
// Get specific decorator application
function getDecorator(program, type, name): DecoratorApplication | undefined;

// Get all decorator applications
type.decorators: DecoratorApplication[];

// Access decorator arguments
app.args.map(arg => arg.jsValue);  // JavaScript representation

// Check if type has decorator
type.decorators.some(d => d.decorator.name === "@doc")
```

### 6.3 Common Decorators in TypeSpec

- **@doc(text)**: Documentation
- **@summary(text)**: Short description
- **@example(value)**: Example value
- **@format(format)**: Format hint (uri, date-time, etc.)
- **@pattern(pattern)**: Regex pattern
- **@minLength(n)**, **@maxLength(n)**: String constraints
- **@minValue(n)**, **@maxValue(n)**: Numeric constraints
- **@visibility(...)**: Visibility filter
- **@encode(encoding)**: Encoding hint
- **@secret**: Marks as sensitive
- **@key(name)**: Identifier property

---

## 7. Practical Example: Building a TypeSpec Emitter

```typescript
import {
  EmitContext,
  Program,
  Model,
  ModelProperty,
  Namespace,
  navigateProgram,
  getDoc,
  getTags,
} from "@typespec/compiler";

export async function onEmit(context: EmitContext) {
  const { program, emitterOutputDir } = context;
  const result: Record<string, any> = {};

  // Navigate type system
  navigateProgram(program, {
    namespace(ns: Namespace) {
      if (ns.name === "TypeSpec") return; // Skip standard library
      console.log(`Namespace: ${ns.name}`);
    },
    model(model: Model) {
      const doc = getDoc(program, model);
      result[model.name] = {
        doc,
        properties: {},
      };
      
      // Iterate properties
      for (const [propName, prop] of model.properties) {
        result[model.name].properties[propName] = {
          type: prop.type.kind,
          optional: prop.optional,
          doc: getDoc(program, prop),
        };
      }
    },
  });

  // Write output
  await emitOutput(emitterOutputDir, result);
}

async function emitOutput(dir: string, data: any) {
  const output = JSON.stringify(data, null, 2);
  await fs.promises.writeFile(`${dir}/output.json`, output);
}
```

---

## Summary

1. **EmitContext** provides access to Program and configuration
2. **Program** contains type graph with Models, Scalars, Enums, Operations, etc.
3. **Navigation APIs** traverse the type system using listener pattern
4. **Decorators** provide metadata and customization
5. **ARM Decorators** define Azure resource structure and operations
6. **bicep-types** is the standard format for ARM resource type definitions
7. **Integration** happens by reading TypeSpec program and emitting bicep-types JSON

