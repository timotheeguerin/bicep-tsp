import { resolvePath } from "@typespec/compiler";
import { createTestLibrary, TypeSpecTestLibrary } from "@typespec/compiler/testing";
import { fileURLToPath } from "url";

export const BicepTspTestLibrary: TypeSpecTestLibrary = createTestLibrary({
  name: "bicep-tsp",
  packageRoot: resolvePath(fileURLToPath(import.meta.url), "../../../../"),
});
