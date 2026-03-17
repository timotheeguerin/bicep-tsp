import { createTypeSpecLibrary, paramMessage } from "@typespec/compiler";

export type OutputMode = "types" | "schema" | "both";

export interface BicepEmitterOptions {
  "output-mode": OutputMode;
}

export const $lib = createTypeSpecLibrary({
  name: "bicep-tsp",
  diagnostics: {
    "skipped-resource": {
      severity: "warning",
      messages: {
        default: paramMessage`Skipping resource type ${"resourceType"}: ${"reason"}`,
      },
    },
    "skipped-action": {
      severity: "warning",
      messages: {
        default: paramMessage`Skipping resource action ${"actionName"}: ${"reason"}`,
      },
    },
    "unrecognized-type": {
      severity: "warning",
      messages: {
        default: paramMessage`Unrecognized type ${"typeName"}. Returning 'any'.`,
      },
    },
    "no-arm-resources": {
      severity: "warning",
      messages: {
        default: "No ARM resources found in the TypeSpec program.",
      },
    },
  },
  emitter: {
    options: {
      type: "object",
      additionalProperties: false,
      properties: {
        "output-mode": {
          type: "string",
          nullable: true,
          enum: ["types", "schema", "both"],
          default: "types",
          description:
            "Which output to generate: 'types' for bicep types.json/types.md, 'schema' for ARM JSON schema, 'both' for all.",
        },
      },
      required: [],
    } as const,
  },
} as const);

export const { reportDiagnostic, createDiagnostic } = $lib;
