import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    include: ["lib/**/*.test.ts", "components/**/*.test.tsx"],
    // material-color-utilities 0.4.0 ships ESM with extensionless relative imports that
    // Node's loader rejects; Vite's resolver (like the Next bundler) accepts them.
    server: { deps: { inline: [/material-color-utilities/] } },
  },
});
