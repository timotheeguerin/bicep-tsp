# bicep-tsp

A [TypeSpec](https://typespec.io) emitter that generates [Bicep type definitions](https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/overview) and ARM JSON schemas from Azure Resource Manager (ARM) resource definitions.

This project is the TypeSpec-native equivalent of the legacy [autorest.bicep](https://github.com/Azure/bicep-types-az) generator — producing the same `types.json`, `types.md`, and `schema.json` outputs directly from TypeSpec specs instead of going through an OpenAPI/Swagger intermediary.

## Overview

```
TypeSpec ARM Spec (input)
        │
        ▼
  Resource Discovery ─── extracts ARM resources, actions, scopes, versioning
        │
        ├──▶ Type Generator ──▶ types.json + types.md  (Bicep IDE support)
        │
        └──▶ Schema Generator ──▶ schema.json          (ARM template validation)
        │
        ▼
  Output: {namespace}/{apiVersion}/
    ├── types.json
    ├── types.md
    └── schema.json
```

### Output Formats

| File | Format | Purpose |
|------|--------|---------|
| `types.json` | [Bicep types](https://github.com/Azure/bicep-types) | Powers IntelliSense, validation, and completions in the Bicep VS Code extension |
| `types.md` | Markdown | Human-readable documentation of the generated types |
| `schema.json` | [ARM JSON Schema](https://learn.microsoft.com/en-us/azure/azure-resource-manager/templates/syntax) | Validates ARM templates with resource-specific schemas per scope (resourceGroup, subscription, tenant, managementGroup, extension) |

## Prerequisites

- [Node.js](https://nodejs.org) >= 18
- [pnpm](https://pnpm.io) (see `packageManager` in `package.json` for the exact version)

## Setup

```bash
# Install dependencies
pnpm install

# Build the legacy autorest.bicep plugin (required for comparison tests)
pnpm run build:autorest-bicep

# Build the project
pnpm run build
```

## Usage

### As a TypeSpec Emitter

Add `bicep-tsp` to your TypeSpec project's emitter configuration:

```yaml
# tspconfig.yaml
emit:
  - bicep-tsp
options:
  bicep-tsp:
    output-mode: both   # "types" | "schema" | "both"
```

### Emitter Options

| Option | Values | Default | Description |
|--------|--------|---------|-------------|
| `output-mode` | `"types"`, `"schema"`, `"both"` | `"both"` | Controls which output files are generated |

- **`types`** — Generates `types.json` and `types.md` (Bicep type definitions)
- **`schema`** — Generates `schema.json` (ARM JSON Schema)
- **`both`** — Generates all three files

### Programmatic API

```typescript
import { discoverResources, generateTypes, generateSchema } from "bicep-tsp";

// Discover ARM resources from a compiled TypeSpec program
const providers = discoverResources(program);

// Generate bicep types for each provider
for (const provider of providers) {
  const { typesJson, typesMd } = generateTypes(program, provider);
  const schema = generateSchema(program, provider);
}
```

## Development

### Commands

```bash
pnpm run build            # Compile TypeScript
pnpm run watch            # Compile in watch mode
pnpm run test             # Run all tests
pnpm run update-baselines # Update snapshot baselines
pnpm run lint             # Run ESLint
pnpm run lint:fix         # Auto-fix lint issues
pnpm run format           # Format with Prettier
pnpm run format:check     # Check formatting
```

### Project Structure

```
src/
├── index.ts               # Public API exports
├── lib.ts                 # TypeSpec library definition, emitter options, diagnostics
├── emitter.ts             # $onEmit entry point — orchestrates resource discovery and generation
├── resource-discovery.ts  # Extracts ARM resources from the TypeSpec program
├── type-generator.ts      # Generates types.json and types.md (Bicep type definitions)
├── schema-generator.ts    # Generates schema.json (ARM JSON Schema)
├── types.ts               # Core type definitions (ProviderDefinition, ResourceDefinition, etc.)
├── utils.ts               # Result type utility
└── testing/
    └── index.ts           # Test library for consumers

test/
├── hello.test.ts          # Unit tests for type generation
├── test-host.ts           # Test utilities (compile + emit helpers)
├── common-types/          # ARM common type definitions (v3, v4, v5)
└── integration/
    ├── scenarios.test.ts  # Integration tests across multiple specs
    ├── compile-scenario.ts # Scenario compilation utilities
    ├── specs/             # TypeSpec test specifications
    │   ├── basic.tsp
    │   ├── firewalls/
    │   ├── playwright/
    │   └── standbypool/
    └── generated/         # Snapshot baselines
        ├── bicep/         # bicep-tsp emitter output
        ├── arm-schema/    # ARM schema output
        ├── openapi/       # OpenAPI output
        ├── autorest-bicep/ # Legacy autorest output (for comparison)
        └── autorest-arm-schema/

extern/
└── bicep-types-az/        # Git submodule: legacy autorest.bicep generator
```

### Testing

Tests use [Vitest](https://vitest.dev) with file-based snapshots.

- **Unit tests** (`hello.test.ts`) — Verify type generation for simple resources and enums
- **Integration tests** (`scenarios.test.ts`) — Compile real TypeSpec specs and compare against checked-in baselines for:
  - Bicep types output
  - ARM schema output
  - OpenAPI emission
  - Side-by-side comparison with legacy autorest.bicep (when the plugin is built)

To update baselines after intentional output changes:

```bash
pnpm run build && pnpm run update-baselines
```

### Legacy Comparison

The project includes the [bicep-types-az](https://github.com/Azure/bicep-types-az) repository as a git submodule (`extern/bicep-types-az`). Integration tests optionally compare this emitter's output against the legacy autorest.bicep plugin to ensure equivalent behavior.

To enable comparison tests:

```bash
# Build the legacy autorest.bicep plugin
pnpm run build:autorest-bicep

# Or point to an external build
export AUTOREST_BICEP_PLUGIN_DIR=/path/to/autorest.bicep/dist
```

## Key Concepts

| Concept | Description |
|---------|-------------|
| **ProviderDefinition** | Groups resources by Azure namespace + API version (e.g., `Microsoft.Storage / 2021-04-01`) |
| **ResourceDefinition** | A single ARM resource with its body model, name validation, scopes, and parent chain |
| **ResourceNameInfo** | How a resource name is validated: `string`, `literal`, `enum`, `pattern`, or complex `type` |
| **ResourceActionDefinition** | Custom actions on resources (e.g., `listKeys`) with request/response models |
| **ScopeType** | Azure deployment scope: Tenant (1), ManagementGroup (2), Subscription (4), ResourceGroup (8), Extension (16) |
| **ObjectTypePropertyFlags** | Bitfield: Required (1), ReadOnly (2), WriteOnly (4), DeployTimeConstant (8), Identifier (16) |

## Dependencies

| Package | Role |
|---------|------|
| `@typespec/compiler` | TypeSpec type system, program navigation, emit context |
| `@azure-tools/typespec-azure-resource-manager` | ARM resource decorators, resource resolution |
| `@typespec/versioning` | API version handling |
| `bicep-types` | Type factory, JSON/Markdown serialization |
| `@types/json-schema` | JSON Schema type definitions |

## License

See [LICENSE](LICENSE) for details.
