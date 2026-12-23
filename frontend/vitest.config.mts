import { defineConfig } from "vitest/config";
import path from "node:path";

/** Unit tests for the OfficialCare clinical tools in src/oc (copied with their golden fixtures). */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { environment: "node", include: ["tests/unit/**/*.test.ts"] },
});
