# 工程协作约定

先读 [README](README.md)、[CONTRIBUTING](CONTRIBUTING.md)、[架构](docs/ARCHITECTURE.md) 与相关 ADR。改 Vite+、构建或 CI 前必须读 [仓内 Vite+ Skill](.agents/skills/vite-plus-workflow/SKILL.md)。仓库固定 Node、pnpm 与锁文件；下方是 Vite+ 自动生成的通用说明。本项目以 `pnpm install --frozen-lockfile` 和项目本地 `pnpm exec vp` 为准。

- 所有 workspace 都有自己的 `tsconfig.json` 并继承根基础配置。区分浏览器、Node 与宿主无关源码；不要把 Node/DOM 全局顺手加进共享包。
- 跨包只用显式 `workspace:*` 和公开导出，禁止相对跨包、深导入和循环；`apps` 可以消费 `packages`，不能反向依赖。HTTP 契约放 `packages/contract`，宿主无关纯工具放 `packages/shared`，I/O 由宿主入口持有。
- 应用区分 Web 的 `vp build` 与 Node 的 `vp pack`。共享包统一用自身 `vite.config.ts` 的 `pack` 与 `vp pack`，默认 `unbundle: true`。由 `exports.enabled: true` 生成导出；不要手填产物路径或为未公开的内部模块开出口。改制品必须从产物本身验证。
- 先写可重现的失败测试；架构改动说明候选、验证、未验证项与回滚条件。只在出现真实边界时增包。
- 示例只用本机和合成数据。未经授权不推送现有项目主分支、不部署、不发布，不写入凭据或真实用户数据。

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
