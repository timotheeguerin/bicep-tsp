# Bicep Types Format Reference

## Overview

Bicep Types is a JSON-based format for defining Azure Resource Manager (ARM) resource types. It's used by the Bicep compiler to provide type information for resource validation and IntelliSense.

## Type Structure

All types follow this base structure:

```typescript
type TypeBase = {
  type: TypeBaseKind;  // Enum indicating type kind
  // Type-specific fields
}
```

---

## Core Type Kinds

### 1. BuiltInType

Primitive types provided by the type system.

```json
{
  "type": "BuiltInType",
  "kind": 5  // BuiltInTypeKind.String
}
```

**BuiltInTypeKind values:**
- 1: Any
- 2: Null
- 3: Bool
- 4: Int
- 5: String
- 6: Object
- 7: Array
- 8: ResourceRef

### 2. ObjectType

Named object type with properties (models).

```json
{
  "type": "ObjectType",
  "name": "StorageAccountProperties",
  "properties": {
    "accountName": {
      "type": { "index": 1 },
      "description": "Name of the storage account",
      "flags": 1  // Required
    },
    "location": {
      "type": { "index": 2 },
      "description": "Azure location",
      "flags": 5  // Required | ReadOnly
    },
    "tags": {
      "type": { "index": 3 },
      "description": "Resource tags",
      "flags": 0  // Not required
    }
  },
  "sensitive": false
}
```

**ObjectTypePropertyFlags:**
- 1: Required
- 2: ReadOnly
- 4: WriteOnly
- 8: DeployTimeConstant
- 16: Identifier

Combine flags with bitwise OR:
- `1 | 2` = Required AND ReadOnly
- `1 | 16` = Required AND Identifier

### 3. ResourceType

Azure Resource Manager resource definition.

```json
{
  "type": "ResourceType",
  "name": "Microsoft.Storage/storageAccounts",
  "body": { "index": 5 },
  "readableScopes": 7,  // ResourceGroup | Subscription | Tenant
  "writableScopes": 3,  // ResourceGroup | Subscription
  "functions": {
    "read": {
      "name": "read",
      "resourceType": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2021-04-01",
      "output": { "index": 5 }
    },
    "list": {
      "name": "list",
      "resourceType": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2021-04-01",
      "output": {
        "type": "ArrayType",
        "itemType": { "index": 5 }
      }
    }
  }
}
```

**ScopeType enum flags:**
- 1: Tenant
- 2: ManagementGroup
- 4: Subscription
- 8: ResourceGroup
- 16: Extension

Common combinations:
- 3 = Subscription | Tenant (can deploy at sub or tenant level)
- 7 = ResourceGroup | Subscription | Tenant (all scopes except extension)
- 31 = All scopes

### 4. ArrayType

Array/List of another type.

```json
{
  "type": "ArrayType",
  "itemType": { "index": 2 }
}
```

### 5. UnionType

Union of multiple types.

```json
{
  "type": "UnionType",
  "elements": [
    { "index": 1 },
    { "index": 2 },
    { "index": 3 }
  ]
}
```

### 6. StringLiteralType

Literal string value (for string unions/enums).

```json
{
  "type": "StringLiteralType",
  "value": "BlobStorage"
}
```

### 7. DiscriminatedObjectType

Discriminated union of object types.

```json
{
  "type": "DiscriminatedObjectType",
  "discriminator": "kind",
  "mapping": {
    "blob": { "index": 1 },
    "file": { "index": 2 },
    "queue": { "index": 3 }
  }
}
```

### 8. ResourceFunctionType

Function available on a resource type.

```json
{
  "type": "ResourceFunctionType",
  "name": "listKeys",
  "resourceType": "Microsoft.Storage/storageAccounts",
  "apiVersion": "2021-04-01",
  "output": { "index": 10 },
  "input": { "index": 11 }
}
```

### 9. FunctionType

Custom function type.

```json
{
  "type": "FunctionType",
  "parameters": [
    {
      "name": "input",
      "type": { "index": 1 },
      "description": "Input parameter"
    }
  ],
  "returnType": { "index": 2 },
  "description": "Custom function"
}
```

### 10. NamespaceFunctionType

Namespace-level function (not tied to resources).

```json
{
  "type": "NamespaceFunctionType",
  "name": "environment",
  "parameters": [],
  "returnType": {
    "type": "ObjectType",
    "name": "EnvironmentInfo",
    "properties": {
      "name": { "type": { "index": 1 } }
    }
  }
}
```

---

## Type References

Types reference each other via indices into the types array.

```typescript
// TypeReference for types in same file
{ "index": 5 }

// CrossFileTypeReference for types in different files
{
  "relativePath": "Azure.Storage/stable/2021-04-01.json",
  "index": 3
}
```

---

## Complete Example: Storage Account

```json
[
  {
    "type": "ResourceType",
    "name": "Microsoft.Storage/storageAccounts",
    "body": { "index": 1 },
    "readableScopes": 7,
    "writableScopes": 3,
    "functions": {
      "read": {
        "name": "read",
        "resourceType": "Microsoft.Storage/storageAccounts",
        "apiVersion": "2021-04-01",
        "output": { "index": 1 }
      },
      "list": {
        "name": "list",
        "resourceType": "Microsoft.Storage/storageAccounts",
        "apiVersion": "2021-04-01",
        "output": { "type": "ArrayType", "itemType": { "index": 1 } }
      }
    }
  },
  {
    "type": "ObjectType",
    "name": "StorageAccount",
    "properties": {
      "id": {
        "type": { "index": 13 },
        "description": "Resource ID",
        "flags": 2  // ReadOnly
      },
      "name": {
        "type": { "index": 13 },
        "description": "Resource name",
        "flags": 3  // Required | ReadOnly
      },
      "type": {
        "type": { "index": 13 },
        "description": "Resource type",
        "flags": 2  // ReadOnly
      },
      "location": {
        "type": { "index": 13 },
        "description": "Azure region",
        "flags": 1  // Required
      },
      "tags": {
        "type": { "type": "ArrayType", "itemType": { "index": 13 } },
        "description": "Resource tags",
        "flags": 0
      },
      "kind": {
        "type": { "index": 2 },
        "description": "Storage account kind",
        "flags": 1  // Required
      },
      "sku": {
        "type": { "index": 3 },
        "description": "Storage account SKU",
        "flags": 1  // Required
      },
      "properties": {
        "type": { "index": 4 },
        "description": "Storage account properties",
        "flags": 1  // Required
      }
    }
  },
  {
    "type": "UnionType",
    "elements": [
      { "type": "StringLiteralType", "value": "BlobStorage" },
      { "type": "StringLiteralType", "value": "StorageV2" },
      { "type": "StringLiteralType", "value": "FileStorage" }
    ]
  },
  {
    "type": "ObjectType",
    "name": "StorageAccountSku",
    "properties": {
      "name": {
        "type": { "index": 5 },
        "description": "SKU name",
        "flags": 1
      },
      "tier": {
        "type": { "index": 6 },
        "description": "SKU tier",
        "flags": 1
      }
    }
  },
  {
    "type": "ObjectType",
    "name": "StorageAccountProperties",
    "properties": {
      "accessTier": {
        "type": { "index": 7 },
        "description": "Access tier",
        "flags": 0
      },
      "allowBlobPublicAccess": {
        "type": { "index": 8 },
        "description": "Allow blob public access",
        "flags": 0
      }
    }
  },
  {
    "type": "UnionType",
    "elements": [
      { "type": "StringLiteralType", "value": "Standard_LRS" },
      { "type": "StringLiteralType", "value": "Standard_GRS" },
      { "type": "StringLiteralType", "value": "Premium_LRS" }
    ]
  },
  {
    "type": "UnionType",
    "elements": [
      { "type": "StringLiteralType", "value": "Hot" },
      { "type": "StringLiteralType", "value": "Cool" },
      { "type": "StringLiteralType", "value": "Archive" }
    ]
  },
  {
    "type": "BuiltInType",
    "kind": 3  // Bool
  },
  {
    "type": "BuiltInType",
    "kind": 5  // String
  },
  {
    "type": "BuiltInType",
    "kind": 4  // Int
  },
  {
    "type": "BuiltInType",
    "kind": 2  // Null
  },
  {
    "type": "BuiltInType",
    "kind": 1  // Any
  },
  {
    "type": "BuiltInType",
    "kind": 6  // Object
  },
  {
    "type": "BuiltInType",
    "kind": 5  // String (for built-in properties)
  }
]
```

---

## Type File Structure

Type files are organized as:

```typescript
interface TypeFile {
  relativePath: string;     // e.g., "Microsoft.Storage/stable/2021-04-01.json"
  types: TypeBase[];        // Array of type definitions
  settings?: TypeSettings;  // Optional provider settings
}

interface TypeSettings {
  providerName?: string;
  providerDisplayName?: string;
  sourceUrl?: string;
  isPreview?: boolean;
}
```

---

## Type Index

The type indexer builds efficient lookups:

```json
{
  "resources": {
    "Microsoft.Storage/storageAccounts": {
      "relativePath": "Microsoft.Storage/stable/2021-04-01.json",
      "index": 0
    }
  },
  "resourceFunctions": {
    "microsoft.storage/storageaccounts": {
      "2021-04-01": [
        {
          "relativePath": "Microsoft.Storage/stable/2021-04-01.json",
          "index": 15  // listKeys function
        }
      ]
    }
  },
  "namespaceFunctions": [
    {
      "relativePath": "providers/common/functions.json",
      "index": 0
    }
  ]
}
```

---

## Common Patterns

### Required String Property
```json
{
  "type": { "index": 5 },  // String type
  "description": "Name",
  "flags": 1  // Required
}
```

### Optional Read-Only Property
```json
{
  "type": { "index": 6 },  // Another type
  "description": "Resource ID",
  "flags": 2  // ReadOnly (not required, can't be set)
}
```

### Identifier Property
```json
{
  "type": { "index": 5 },
  "description": "Subnet name",
  "flags": 17  // Required (1) | Identifier (16)
}
```

### Array Property
```json
{
  "type": {
    "type": "ArrayType",
    "itemType": { "index": 10 }
  },
  "description": "List of items",
  "flags": 0
}
```

---

## Building Bicep Types from TypeSpec

When building an emitter to convert TypeSpec to bicep-types:

1. **Models** → **ObjectType**: properties map to object properties
2. **Unions** → **UnionType** or **DiscriminatedObjectType**: literals become StringLiteralType
3. **Scalars** → **BuiltInType**: map TypeSpec scalars to built-in kinds
4. **@resource Models** → **ResourceType**: include operations as functions
5. **Operations** → **ResourceFunctionType**: include in ResourceType.functions
6. **@readOnly** → **ObjectTypePropertyFlags.ReadOnly**: set flags on properties
7. **Optional properties** → flags without Required bit set
8. **@doc** → description field

