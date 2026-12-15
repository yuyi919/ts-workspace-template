import { defineConfig } from "vite-plus"

export default defineConfig({
  lint: { options: { typeAware: true, typeCheck: true } },
  fmt: { semi: false, singleQuote: false, endOfLine: "lf" },
  test: { include: ["{apps,packages}/*/tests/**/*.test.ts"] },
})
