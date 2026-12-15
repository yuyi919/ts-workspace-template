import { defineConfig } from "vite-plus"

export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    platform: "neutral",
    target: "es2023",
    format: "esm",
    fixedExtension: true,
    unbundle: true,
    dts: true,
    exports: { enabled: true },
  },
})
