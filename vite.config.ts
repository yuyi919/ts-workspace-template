import { defineConfig } from "vite-plus"

export default defineConfig({
  defaultPackage: {
    dev: "./apps/web",
    build: "./apps/web",
    preview: "./apps/web",
    pack: "./apps/server",
  },
  run: {
    tasks: {
      "dev:stack": {
        command: "vp run -r --parallel watch:workspace",
        dependsOn: ["dev:prepare-libraries"],
        cache: false,
      },
      "dev:prepare-libraries": { command: "pnpm run build:packages", cache: false },
    },
  },
  lint: { options: { typeAware: true, typeCheck: true } },
  fmt: {
    semi: false,
    singleQuote: false,
    ignorePatterns: [".agents/skills/**", "AGENTS.md", "backlog/**"],
  },
  test: { include: ["{apps,packages}/*/tests/**/*.test.ts", "tests/**/*.test.ts"] },
})
