import { defineConfig } from "vite-plus"

export default defineConfig({
  pack: {
    entry: { server: "./src/server.ts" },
    platform: "node",
    target: "node26",
    format: "esm",
    fixedExtension: true,
    outDir: "dist",
    clean: true,
    dts: false,
    sourcemap: true,
    deps: {
      alwaysBundle: [/^@starter\//, "sirv"],
      onlyBundle: ["sirv", "@polka/url", "mrmime", "totalist"],
    },
  },
})
