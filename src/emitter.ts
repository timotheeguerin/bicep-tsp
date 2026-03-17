// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import { EmitContext, emitFile, resolvePath } from "@typespec/compiler";
import { discoverResources } from "./resource-discovery.js";
import { generateTypes } from "./type-generator.js";
import { generateSchema } from "./schema-generator.js";
import { reportDiagnostic, type BicepEmitterOptions } from "./lib.js";

export async function $onEmit(context: EmitContext<BicepEmitterOptions>) {
  const { program } = context;
  const outputMode = context.options["output-mode"] ?? "types";

  const providerDefinitions = discoverResources(program);

  if (providerDefinitions.length === 0) {
    reportDiagnostic(program, {
      code: "no-arm-resources",
      target: program.getGlobalNamespaceType(),
    });
    return;
  }

  for (const definition of providerDefinitions) {
    const { namespace, apiVersion } = definition;
    const outFolder = `${namespace}/${apiVersion}`.toLowerCase();

    if (outputMode === "types" || outputMode === "both") {
      const { typesJson, typesMd } = generateTypes(program, definition);

      await emitFile(program, {
        path: resolvePath(context.emitterOutputDir, outFolder, "types.json"),
        content: typesJson,
      });

      await emitFile(program, {
        path: resolvePath(context.emitterOutputDir, outFolder, "types.md"),
        content: typesMd,
      });
    }

    if (outputMode === "schema" || outputMode === "both") {
      const schema = generateSchema(program, definition);

      await emitFile(program, {
        path: resolvePath(context.emitterOutputDir, outFolder, "schema.json"),
        content: JSON.stringify(schema, null, 2),
      });
    }
  }
}
