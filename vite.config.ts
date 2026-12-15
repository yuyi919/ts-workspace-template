import { defineConfig } from "vite-plus"

export default defineConfig({
  defaultPackage: {
    dev: "./apps/web",
    build: "./apps/web",
    preview: "./apps/web",
    pack: "./apps/server",
  },
  lint: { options: { typeAware: true, typeCheck: true } },
  fmt: { semi: false, singleQuote: false, ignorePatterns: [".agents/skills/**", "AGENTS.md"] },
  test: { include: ["{apps,packages}/*/tests/**/*.test.ts", "tests/**/*.test.ts"] },
})
