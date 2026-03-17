# Azure Resource Manager Decorators Quick Reference

## Resource Scope Decorators

Used on **models** to specify where a resource can be deployed.

| Decorator | Purpose | Example |
|-----------|---------|---------|
| `@resourceGroupResource` | Resource at resource group scope (default) | `@resourceGroupResource model StorageAccount {...}` |
| `@subscriptionResource` | Resource at subscription scope | `@subscriptionResource model ResourceGroup {...}` |
| `@tenantResource` | Tenant/Root level resource | `@tenantResource model Tenant {...}` |
| `@locationResource` | Location-based resource | `@locationResource model RegionalResource {...}` |
| `@extensionResource` | Extends other resources | `@extensionResource model Policy {...}` |
| `@singleton` | Single instance resource | `@singleton model Config {}` |

## Resource Namespace Decorators

Used on **namespaces** to configure ARM provider information.

| Decorator | Purpose | Syntax |
|-----------|---------|--------|
| `@armProviderNamespace` | Set ARM provider namespace | `@armProviderNamespace("Microsoft.Storage") namespace ...` |
| `@armLibraryNamespace` | Mark as ARM library namespace | `@armLibraryNamespace namespace ...` |
| `@useLibraryNamespace` | Use library namespaces | `@useLibraryNamespace(Azure.ResourceManager.CommonTypes)` |

## Resource Operation Decorators

Used on **operations** to mark CRUD operations.

| Decorator | HTTP Method | Purpose |
|-----------|------------|---------|
| `@armResourceRead` | GET | Read single resource |
| `@armResourceCreateOrUpdate` | PUT | Create or update resource |
| `@armResourceUpdate` | PATCH | Partial update resource |
| `@armResourceDelete` | DELETE | Delete resource |
| `@armResourceList` | GET | List resources |
| `@armResourceCheckExistence` | HEAD | Check if resource exists |
| `@armResourceAction` | POST | Custom action on resource |
| `@armResourceCollectionAction` | POST | Action on collection |

All take the resource model as first parameter:
```typescript
@armResourceRead(StorageAccount)
get(@path accountName: string): StorageAccount;
```

## Interface Decorators

| Decorator | Purpose | Usage |
|-----------|---------|-------|
| `@armResourceOperations` | Mark interface as resource operations | Applied to operation interfaces |

Options:
```typescript
@armResourceOperations({
  resourceType: StorageAccount,  // Associated resource
  allowStaticRoutes: false,      // Disable auto-routing
  omitTags: false                // Skip auto-tagging
})
```

## Utility Decorators

| Decorator | Purpose | Example |
|-----------|---------|---------|
| `@armCommonTypesVersion` | Specify common-types version | `@armCommonTypesVersion("v5")` |
| `@armVirtualResource` | Non-standard resource type | `@armVirtualResource` |
| `@identifiers` | Mark identifying properties | `@identifiers(["id", "name"])` |
| `@resourceBaseType` | Set base resource type | `@resourceBaseType(ResourceGroup)` |

---

## Common Patterns

### Standard CRUD Operations

```typescript
@armProviderNamespace("Microsoft.Storage")
@armResourceOperations
interface StorageAccountOperations {
  @get
  @armResourceRead(StorageAccount)
  read(@path accountName: string): StorageAccount;
  
  @put
  @armResourceCreateOrUpdate(StorageAccount)
  createOrUpdate(@path accountName: string, resource: StorageAccount): StorageAccount;
  
  @patch
  @armResourceUpdate(StorageAccount)
  update(@path accountName: string, resource: Partial<StorageAccount>): StorageAccount;
  
  @delete
  @armResourceDelete(StorageAccount)
  delete(@path accountName: string): void;
  
  @get
  @armResourceList(StorageAccount)
  list(): StorageAccount[];
}
```

### Singleton Resource

```typescript
@singleton
@resourceGroupResource
model Configuration {
  @key("config")
  name: string;
  
  value: string;
}
```

### Extension Resource

```typescript
@extensionResource
model AccessPolicy {
  @key("policyName")
  name: string;
  
  permissions: string[];
}
```

### Subscription-level Resource

```typescript
@subscriptionResource
model Subscription {
  @key("subscriptionName")
  name: string;
  
  quota: integer;
}
```

---

## Scope Type Values

Used with resource scope decorators:

- **ResourceGroup** (default): `/subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Provider/resources/{name}`
- **Subscription**: `/subscriptions/{id}/providers/Microsoft.Provider/resources/{name}`
- **Tenant**: `/providers/Microsoft.Provider/resources/{name}`
- **Location**: `/subscriptions/{id}/locations/{location}/providers/Microsoft.Provider/resources/{name}`
- **Extension**: `{resourceUri}/providers/Microsoft.Provider/resources/{name}`

---

## Common Types Version

Specify which version of Azure Resource Manager common types to reference:

```typescript
@armProviderNamespace("Microsoft.Storage")
@armCommonTypesVersion("v5")
namespace Microsoft.Storage;
```

Common versions: `v3`, `v4`, `v5`

---

## Key Decorator

Mark properties as part of the resource identifier:

```typescript
model Resource {
  @key("resourceName")  // Used in URL path
  name: string;
  
  version: string;
  
  properties: Properties;
}
```

---

## Related TypeSpec Decorators

These TypeSpec decorators are commonly used with ARM resources:

| Decorator | Purpose |
|-----------|---------|
| `@doc(text)` | Documentation |
| `@summary(text)` | Short summary |
| `@visibility(...)` | Visibility filter (read, create, query, etc.) |
| `@readOnly` | Cannot be modified (maps to readOnly in API) |
| `@example(value)` | Example value |
| `@pattern(regex)` | Validation pattern |
| `@minLength(n)`, `@maxLength(n)` | String length constraints |
| `@minValue(n)`, `@maxValue(n)` | Numeric constraints |

---

## Resources for Bicep Types Integration

When emitting to bicep-types format:

1. **ResourceType**: Generated from `@resourceGroupResource`, `@subscriptionResource`, etc.
   - Maps scope decorators to `readableScopes` and `writableScopes`
   - Includes functions from CRUD operations

2. **ObjectType**: Generated from models
   - Properties map to ObjectTypeProperty array
   - Flags set based on `@readOnly`, required status, etc.

3. **ResourceFunctionType**: Generated from operations
   - `@armResourceRead` → read function
   - `@armResourceCreateOrUpdate` → create/update
   - `@armResourceList` → list function

